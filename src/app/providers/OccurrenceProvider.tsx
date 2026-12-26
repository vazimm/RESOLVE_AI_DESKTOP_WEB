import type {
  AttendanceChanges,
  HistoryEvent,
  Occurrence,
  OccurrenceContextType,
  SaveAttendanceResult,
  User,
} from '@/interfaces';
import {
  commentSchema,
  createOccurrenceSchema,
  evaluationSchema,
  prioritySchema,
  updateOccurrenceSchema,
} from '@/schemas';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import type { NewOccurrenceData, Priority } from '@/types';
import {
  createAssigneeAssignedEvent,
  createAssigneeChangedEvent,
  createCommentEvent,
  createEvaluatedEvent,
  createOccurrenceCreatedEvent,
  createPriorityChangeEvent,
  createSolutionUpdatedEvent,
  createStatusChangeEvent,
} from '@/utils/eventFactory';
import { canEvaluateOccurrence } from '@/utils/occurrenceRules';
import {
  getAssignableUsers,
  getCurrentResponsible,
} from '@/utils/responsibleUsers';
import {
  canTransitionStatus,
  isStatusFinal,
  statusLabels,
} from '@/utils/statusTransitions';
import { OccurrenceStorage, withLocalDataLock } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { OccurrenceContext } from './occurrenceContext';
import { useAuth } from './authContext';

export function OccurrenceProvider({ children }: { children: ReactNode }) {
  const { user: authenticatedUser } = useAuth();
  const [initial] = useState(() => {
    try {
      return {
        occurrences:
          OccurrenceStorage.load({ readOnly: true }) ?? mockInitialOccurrences,
        error: null,
      };
    } catch (error) {
      console.error('Erro ao carregar ocorrências:', error);
      return {
        occurrences: [] as Occurrence[],
        error:
          'Não foi possível carregar as ocorrências. Os dados armazenados foram preservados.',
      };
    }
  });
  const [occurrences, setOccurrences] = useState(initial.occurrences);
  const [storageError, setStorageError] = useState(initial.error);
  const currentOccurrences = useRef(occurrences);

  useEffect(() => {
    let active = true;
    if (!initial.error) {
      void withLocalDataLock(() => {
        if (!active) return;
        const latest = OccurrenceStorage.load();
        if (latest) {
          currentOccurrences.current = latest;
          setOccurrences(latest);
        }
      }).catch((error: unknown) => {
        if (!active) return;
        console.error('Erro ao preparar ocorrências:', error);
        setStorageError(
          'Não foi possível carregar as ocorrências. Os dados armazenados foram preservados.'
        );
      });
    }
    return () => {
      active = false;
    };
  }, [initial.error]);

  const persist = (next: Occurrence[]) => {
    OccurrenceStorage.save(next);
    currentOccurrences.current = next;
    setOccurrences(next);
  };

  const assumeOccurrenceSync = (
    occurrenceId: number,
    priority: Priority
  ): SaveAttendanceResult => {
    try {
      if (!authenticatedUser || authenticatedUser.role !== 'admin') {
        return {
          success: false,
          changed: false,
          error: 'Apenas administradores podem assumir ocorrências.',
        };
      }
      const occurrence = currentOccurrences.current.find(
        (item) => item.id === occurrenceId
      );
      if (
        !occurrence ||
        occurrence.status !== 'analise_pendente' ||
        occurrence.responsableId != null
      ) {
        return {
          success: false,
          changed: false,
          error: 'Ocorrência não está disponível para revisão.',
        };
      }
      const validation = prioritySchema.safeParse(priority);
      if (!validation.success) {
        return {
          success: false,
          changed: false,
          error: 'Selecione uma prioridade válida.',
        };
      }
      const events: HistoryEvent[] = [];
      if (occurrence.priority !== validation.data) {
        events.push(
          createPriorityChangeEvent(
            occurrenceId,
            occurrence.priority,
            validation.data,
            authenticatedUser
          )
        );
      }
      events.push(
        createAssigneeAssignedEvent(
          occurrenceId,
          authenticatedUser.id,
          authenticatedUser.name,
          authenticatedUser
        ),
        createStatusChangeEvent(
          occurrenceId,
          occurrence.status,
          'em_analise',
          authenticatedUser
        )
      );
      persist(
        currentOccurrences.current.map((item) =>
          item.id === occurrenceId
            ? {
                ...item,
                priority: validation.data,
                responsableId: authenticatedUser.id,
                status: 'em_analise',
                history: [...item.history, ...events],
              }
            : item
        )
      );
      return { success: true, changed: true };
    } catch (error) {
      return {
        success: false,
        changed: false,
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao assumir ocorrência.',
      };
    }
  };

  const saveAttendanceSync = (
    occurrenceId: number,
    changes: AttendanceChanges,
    author: User
  ): SaveAttendanceResult => {
    try {
      // Encontrar ocorrência
      const occurrence = currentOccurrences.current.find(
        (o) => o.id === occurrenceId
      );
      if (!occurrence) {
        return {
          success: false,
          error: `Ocorrência ${occurrenceId} não encontrada`,
          changed: false,
        };
      }

      if (
        !authenticatedUser ||
        authenticatedUser.role !== 'admin' ||
        author.role !== 'admin' ||
        authenticatedUser.id !== author.id
      ) {
        return {
          success: false,
          error: 'Apenas administradores podem atualizar atendimentos',
          changed: false,
        };
      }
      // Validar se editável
      if (isStatusFinal(occurrence.status)) {
        return {
          success: false,
          error: 'Ocorrência já está finalizada e não pode ser editada',
          changed: false,
        };
      }
      if (
        occurrence.responsableId !== authenticatedUser.id &&
        !(
          occurrence.status === 'analise_pendente' &&
          occurrence.responsableId == null &&
          changes.status === 'cancelado'
        )
      ) {
        return {
          success: false,
          error:
            'Somente o administrador responsável pode alterar o atendimento.',
          changed: false,
        };
      }
      author = authenticatedUser;

      const requestedChanges =
        changes.status === 'cancelado'
          ? {
              status: changes.status,
              cancellationReason: changes.cancellationReason,
            }
          : changes;
      const validation = updateOccurrenceSchema.safeParse(requestedChanges);
      if (!validation.success) {
        return {
          success: false,
          error:
            validation.error.issues[0]?.message ??
            'Dados de atendimento inválidos',
          changed: false,
        };
      }
      changes = validation.data;

      const operationalChange =
        (changes.status !== undefined &&
          changes.status !== occurrence.status &&
          changes.status !== 'cancelado') ||
        (changes.priority !== undefined &&
          changes.priority !== occurrence.priority) ||
        (changes.solutionApplied !== undefined &&
          (changes.solutionApplied || undefined) !==
            (occurrence.solutionApplied || undefined));
      if (
        operationalChange &&
        !changes.responsable &&
        !occurrence.responsableId
      ) {
        return {
          success: false,
          error:
            'Selecione um responsável administrativo para salvar o atendimento.',
          changed: false,
        };
      }
      if (
        operationalChange &&
        !getAssignableUsers().some(
          (user) =>
            user.id === (changes.responsable ?? occurrence.responsableId)
        )
      ) {
        return {
          success: false,
          error: 'Selecione um usuário administrativo válido como responsável.',
          changed: false,
        };
      }

      const events: HistoryEvent[] = [];
      let newResponsableId = occurrence.responsableId;
      let newStatus = occurrence.status;
      let newPriority = occurrence.priority;
      let newSolution = occurrence.solutionApplied;

      // 1. RESPONSÁVEL
      if (
        changes.responsable &&
        changes.responsable !== occurrence.responsableId
      ) {
        const responsible = getAssignableUsers().find(
          (r) => r.id === changes.responsable
        );
        const previous = getCurrentResponsible(occurrence);
        if (!responsible) {
          return {
            success: false,
            error:
              'Selecione um usuário administrativo válido como responsável.',
            changed: false,
          };
        }
        if (occurrence.responsableId && !previous) {
          return {
            success: false,
            error: 'Responsável não encontrado',
            changed: false,
          };
        }
        newResponsableId = changes.responsable;

        if (previous) {
          events.push(
            createAssigneeChangedEvent(
              occurrenceId,
              previous.id,
              previous.name,
              responsible.id,
              responsible.name,
              author
            )
          );
        } else {
          events.push(
            createAssigneeAssignedEvent(
              occurrenceId,
              responsible.id,
              responsible.name,
              author
            )
          );
        }
      }

      // 2. STATUS
      if (changes.status && changes.status !== occurrence.status) {
        if (!canTransitionStatus(occurrence.status, changes.status)) {
          return {
            success: false,
            error: `Transição inválida de ${statusLabels[occurrence.status]} para ${statusLabels[changes.status]}`,
            changed: false,
          };
        }

        newStatus = changes.status;
        events.push(
          createStatusChangeEvent(
            occurrenceId,
            occurrence.status,
            changes.status,
            author,
            changes.status === 'cancelado'
              ? changes.cancellationReason
              : undefined
          )
        );
      }

      if (changes.priority && changes.priority !== occurrence.priority) {
        newPriority = changes.priority;
        events.push(
          createPriorityChangeEvent(
            occurrenceId,
            occurrence.priority,
            changes.priority,
            author
          )
        );
      }

      // 3. SOLUÇÃO
      const requestedSolution = changes.solutionApplied || undefined;
      if (
        changes.solutionApplied !== undefined &&
        requestedSolution !== (occurrence.solutionApplied || undefined)
      ) {
        newSolution = changes.solutionApplied;
        events.push(
          createSolutionUpdatedEvent(
            occurrenceId,
            occurrence.solutionApplied,
            newSolution,
            author
          )
        );
      }

      // Nenhuma mudança detectada
      if (events.length === 0) {
        return { success: true, changed: false };
      }

      // Aplicar mudanças
      persist(
        currentOccurrences.current.map((o) =>
          o.id === occurrenceId
            ? {
                ...o,
                responsableId: newResponsableId,
                status: newStatus,
                priority: newPriority,
                solutionApplied: newSolution,
                history: [...o.history, ...events],
              }
            : o
        )
      );

      return { success: true, changed: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao salvar',
        changed: false,
      };
    }
  };

  const addCommentSync = (
    occurrenceId: number,
    text: string,
    author: User
  ): void => {
    if (!authenticatedUser || authenticatedUser.id !== author.id) {
      throw new Error('Usuário autenticado não autorizado a comentar.');
    }
    const occurrence =
      authenticatedUser.role === 'admin'
        ? getAssignedOccurrence(occurrenceId, authenticatedUser)
        : getUserOccurrence(occurrenceId, authenticatedUser);
    if (isStatusFinal(occurrence.status)) {
      throw new Error('Não é possível comentar em uma ocorrência finalizada.');
    }
    const validated = commentSchema.parse({ text });
    persist(
      currentOccurrences.current.map((o) =>
        o.id === occurrence.id
          ? {
              ...o,
              history: [
                ...o.history,
                createCommentEvent(
                  occurrenceId,
                  validated.text,
                  authenticatedUser
                ),
              ],
            }
          : o
      )
    );
  };

  const evaluateOccurrenceSync = (
    occurrenceId: number,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string | undefined,
    author: User
  ): void => {
    if (
      !authenticatedUser ||
      authenticatedUser.id !== author.id ||
      authenticatedUser.role !== 'user'
    ) {
      throw new Error('Usuário autenticado não autorizado a avaliar.');
    }
    const occurrence = getUserOccurrence(occurrenceId, authenticatedUser);
    if (!canEvaluateOccurrence(occurrence)) {
      throw new Error(
        'A ocorrência deve estar concluída ou cancelada e ainda não ter sido avaliada.'
      );
    }
    const validated = evaluationSchema.parse({ rating, comment });
    persist(
      currentOccurrences.current.map((o) =>
        o.id === occurrence.id
          ? {
              ...o,
              evaluated: true,
              rating: validated.rating,
              evaluationComment: validated.comment,
              history: [
                ...o.history,
                createEvaluatedEvent(
                  occurrenceId,
                  validated.rating,
                  validated.comment,
                  authenticatedUser
                ),
              ],
            }
          : o
      )
    );
  };

  const getUserOccurrence = (
    occurrenceId: number,
    author: User
  ): Occurrence => {
    const occurrence = currentOccurrences.current.find(
      (o) => o.id === occurrenceId
    );
    if (
      !occurrence ||
      author.role !== 'user' ||
      occurrence.createdById !== author.id
    ) {
      throw new Error('Ocorrência não encontrada ou acesso não permitido.');
    }
    return occurrence;
  };

  const getAssignedOccurrence = (
    occurrenceId: number,
    admin: User
  ): Occurrence => {
    const occurrence = currentOccurrences.current.find(
      (o) => o.id === occurrenceId
    );
    if (!occurrence || occurrence.responsableId !== admin.id) {
      throw new Error(
        'Somente o administrador responsável pode comentar no atendimento.'
      );
    }
    return occurrence;
  };

  const createOccurrence = async (
    occurrence: NewOccurrenceData
  ): Promise<void> => {
    if (
      !authenticatedUser ||
      authenticatedUser.role !== 'user' ||
      authenticatedUser.id !== occurrence.createdBy.id
    ) {
      throw new Error('Somente usuários podem registrar ocorrências.');
    }
    const validated = createOccurrenceSchema.parse(occurrence);
    const updated = await OccurrenceStorage.create(
      currentOccurrences.current,
      (id): Occurrence => {
        const session = UserStorage.loadSession();
        if (
          !session ||
          session.id !== authenticatedUser.id ||
          session.role !== authenticatedUser.role
        ) {
          throw new Error(
            'A sessão foi alterada. Entre novamente para continuar.'
          );
        }
        return {
          ...validated,
          createdById: authenticatedUser.id,
          id,
          status: 'analise_pendente',
          priority: null,
          responsableId: null,
          createdAt: new Date(),
          history: [createOccurrenceCreatedEvent(id, authenticatedUser)],
        };
      }
    );
    const latest =
      (await withLocalDataLock(() => OccurrenceStorage.load())) ?? updated;
    currentOccurrences.current = latest;
    setOccurrences(latest);
  };

  const runMutation = <T,>(operation: () => T): Promise<T> =>
    withLocalDataLock(() => {
      const session = UserStorage.loadSession();
      if (
        !session ||
        !authenticatedUser ||
        session.id !== authenticatedUser.id ||
        session.role !== authenticatedUser.role
      ) {
        throw new Error(
          'A sessão foi alterada. Entre novamente para continuar.'
        );
      }
      const latest = OccurrenceStorage.load();
      if (latest) currentOccurrences.current = latest;
      OccurrenceStorage.reserveEventIds(currentOccurrences.current);
      return operation();
    });

  const runAttendance = async (
    operation: () => SaveAttendanceResult
  ): Promise<SaveAttendanceResult> => {
    try {
      return await runMutation(operation);
    } catch (error) {
      return {
        success: false,
        changed: false,
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao salvar atendimento.',
      };
    }
  };

  const value: OccurrenceContextType = {
    occurrences,
    assumeOccurrence: (id, priority) =>
      runAttendance(() => assumeOccurrenceSync(id, priority)),
    saveAttendance: (id, changes, author) =>
      runAttendance(() => saveAttendanceSync(id, changes, author)),
    addComment: (id, text, author) =>
      runMutation(() => addCommentSync(id, text, author)),
    evaluateOccurrence: (id, rating, comment, author) =>
      runMutation(() => evaluateOccurrenceSync(id, rating, comment, author)),
    createOccurrence,
  };

  if (storageError) {
    return <div role="alert">{storageError}</div>;
  }

  return (
    <OccurrenceContext.Provider value={value}>
      {children}
    </OccurrenceContext.Provider>
  );
}
