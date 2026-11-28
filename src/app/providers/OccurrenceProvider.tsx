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
  updateOccurrenceSchema,
} from '@/schemas';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import type { NewOccurrenceData } from '@/types';
import {
  createAssigneeAssignedEvent,
  createAssigneeChangedEvent,
  createCommentEvent,
  createEvaluatedEvent,
  createOccurrenceCreatedEvent,
  createPriorityChangeEvent,
  createSolutionUpdatedEvent,
  createStatusChangeEvent,
  generateOccurrenceId,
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
import { OccurrenceStorage } from '@/utils/storageUtils';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { OccurrenceContext } from './occurrenceContext';
import { useAuth } from './authContext';

export function OccurrenceProvider({ children }: { children: ReactNode }) {
  const { user: authenticatedUser } = useAuth();
  const [initial] = useState(() => {
    try {
      return {
        occurrences: OccurrenceStorage.load() ?? mockInitialOccurrences,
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
  const currentOccurrences = useRef(occurrences);

  const persist = (next: Occurrence[]) => {
    OccurrenceStorage.save(next);
    currentOccurrences.current = next;
    setOccurrences(next);
  };

  const saveAttendance = (
    occurrenceId: string,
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

      if (author.role !== 'admin') {
        return {
          success: false,
          error: 'Apenas administradores podem atualizar atendimentos',
          changed: false,
        };
      }
      if (
        changes.status === 'cancelado' &&
        (!authenticatedUser ||
          authenticatedUser.role !== 'admin' ||
          authenticatedUser.id !== author.id)
      ) {
        return {
          success: false,
          error: 'Apenas o administrador autenticado pode cancelar.',
          changed: false,
        };
      }
      if (changes.status === 'cancelado' && authenticatedUser)
        author = authenticatedUser;

      // Validar se editável
      if (isStatusFinal(occurrence.status)) {
        return {
          success: false,
          error: 'Ocorrência já está finalizada e não pode ser editada',
          changed: false,
        };
      }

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

  const addComment = (
    occurrenceId: string,
    text: string,
    author: User
  ): void => {
    const occurrence = getUserOccurrence(occurrenceId, author);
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
                createCommentEvent(occurrenceId, validated.text, author),
              ],
            }
          : o
      )
    );
  };

  const evaluateOccurrence = (
    occurrenceId: string,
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
    occurrenceId: string,
    author: User
  ): Occurrence => {
    const occurrence = currentOccurrences.current.find(
      (o) => o.id === occurrenceId
    );
    if (
      !occurrence ||
      author.role !== 'user' ||
      occurrence.createdBy.id !== author.id
    ) {
      throw new Error('Ocorrência não encontrada ou acesso não permitido.');
    }
    return occurrence;
  };

  const createOccurrence = (occurrence: NewOccurrenceData): void => {
    if (occurrence.createdBy.role !== 'user') {
      throw new Error('Somente usuários podem registrar ocorrências.');
    }
    const validated = createOccurrenceSchema.parse(occurrence);
    const id = generateOccurrenceId();

    const newOccurrence: Occurrence = {
      ...validated,
      createdBy: occurrence.createdBy,
      id,
      status: 'analise_pendente',
      createdAt: new Date(),
      history: [createOccurrenceCreatedEvent(id, occurrence.createdBy)],
    };

    persist([...currentOccurrences.current, newOccurrence]);
  };

  const value: OccurrenceContextType = {
    occurrences,
    saveAttendance,
    addComment,
    evaluateOccurrence,
    createOccurrence,
  };

  if (initial.error) {
    return <div role="alert">{initial.error}</div>;
  }

  return (
    <OccurrenceContext.Provider value={value}>
      {children}
    </OccurrenceContext.Provider>
  );
}
