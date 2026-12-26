import {
  AuthProvider,
  OccurrenceProvider,
  useOccurrence,
} from '@/app/providers';
import { createOccurrenceSchema, updateOccurrenceSchema } from '@/schemas';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
const otherAdmin = {
  ...mockUsers[1],
  id: 3,
  name: 'Outro Admin',
  email: 'outro@example.com',
};
function OccurrenceWrapper({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <OccurrenceProvider>{children}</OccurrenceProvider>
    </AuthProvider>
  );
}
describe('OccurrenceProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    UserStorage.saveUsers([otherAdmin]);
    UserStorage.saveSession(mockUsers[1]);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });
  it('deve carregar ocorrências dos mocks inicialmente', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(result.current.occurrences.length).toBeGreaterThan(0);
    expect(result.current.occurrences[0].id).toBe(1);
  });
  it('prefere ocorrências persistidas aos mocks sem regravá-las', () => {
    const stored = JSON.stringify([mockInitialOccurrences[2]]);
    localStorage.setItem('resolve-ai-occurrences', stored);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(result.current.occurrences).toEqual([mockInitialOccurrences[2]]);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
  });
  it.each(['sem sessão', 'administrador', 'outro usuário'] as const)(
    'recusa criação e comentário com identidade alheia: %s',
    async (session) => {
      if (session === 'sem sessão') UserStorage.clearSession();
      if (session === 'outro usuário') {
        const other = {
          ...mockUsers[0],
          id: 5,
          email: 'outro-user@example.com',
        };
        UserStorage.saveUsers([other]);
        UserStorage.saveSession(other);
      }
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      const occurrence = result.current.occurrences[0];
      const before = localStorage.getItem('resolve-ai-occurrences');
      await expect(
        result.current.addComment(occurrence.id, 'Mensagem', mockUsers[0])
      ).rejects.toThrow();
      await expect(
        result.current.createOccurrence({
          title: 'Porta quebrada',
          description: 'Porta quebrada no corredor',
          category: 'manutencao',
          location: 'Corredor',
          createdBy: mockUsers[0],
        })
      ).rejects.toThrow();
      expect(result.current.occurrences[0]).toEqual(occurrence);
      expect(localStorage.getItem('resolve-ai-occurrences')).toBe(before);
    }
  );
  it('usa os dados da sessão como autor mesmo quando a entrada diverge', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const forgedAuthor = { ...mockUsers[0], name: 'Nome divergente' };
    await act(async () => {
      await result.current.addComment(1, 'Mensagem', forgedAuthor);
      await result.current.createOccurrence({
        title: 'Porta quebrada',
        description: 'Porta quebrada no corredor',
        category: 'manutencao',
        location: 'Corredor',
        createdBy: forgedAuthor,
      });
    });
    const saved = OccurrenceStorage.load()!;
    expect(saved.find((item) => item.id === 1)?.history.at(-1)?.authorId).toBe(
      mockUsers[0].id
    );
    expect(saved.at(-1)?.createdById).toBe(mockUsers[0].id);
    expect(saved.at(-1)?.history[0].authorSnapshot.name).toBe(
      mockUsers[0].name
    );
  });
  it('deve ter ocorrências com diferentes status', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const statuses = new Set(result.current.occurrences.map((o) => o.status));
    expect(statuses.size).toBeGreaterThan(1); // Mais de um status
  });
  it('usa responsáveis ADMIN válidos nos mocks de atendimento e histórico', () => {
    for (const occurrence of mockInitialOccurrences.filter(
      (o) => o.status !== 'cancelado'
    )) {
      const responsible = mockUsers.find(
        (user) => user.id === occurrence.responsableId
      );
      expect(responsible?.role).toBe('admin');
      const assignmentIndex = occurrence.history.findIndex(
        (event) => event.type === 'assignee_assigned'
      );
      const analysisIndex = occurrence.history.findIndex(
        (event) =>
          event.type === 'status_changed' &&
          event.metadata.newStatus === 'em_analise'
      );
      expect(assignmentIndex).toBeGreaterThanOrEqual(0);
      expect(assignmentIndex).toBeLessThan(analysisIndex);
      expect(occurrence.history[assignmentIndex].metadata).toMatchObject({
        assigneeId: responsible?.id,
        assigneeName: responsible?.name,
      });
    }
  });
  it('deve ter histórico de eventos', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occ = result.current.occurrences[0];
    expect(occ.history.length).toBeGreaterThan(0);
    expect(occ.history[0].type).toBe('occurrence_created');
  });
  it('deve adicionar comentário', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occ = result.current.occurrences[0];
    const historyBefore = occ.history.length;
    const user = mockUsers.find((u) => u.role === 'user')!;
    await act(async () => {
      await result.current.addComment(
        occ.id,
        'Este é um comentário de teste',
        user
      );
    });
    const updated = result.current.occurrences.find((o) => o.id === occ.id)!;
    expect(updated.history.length).toBe(historyBefore + 1);
    const comment = updated.history[updated.history.length - 1];
    expect(comment.type).toBe('comment_added');
    expect(comment.description).toContain('USER');
  });
  it('deve avaliar ocorrência concluída', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const concluded = {
      ...mockInitialOccurrences[2],
      evaluated: false,
      rating: undefined,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([concluded]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const concludedOcc = result.current.occurrences.find(
      (o) => o.status === 'concluido'
    )!;
    const user = mockUsers.find((u) => u.role === 'user')!;
    await act(async () => {
      await result.current.evaluateOccurrence(
        concludedOcc.id,
        5,
        'Excelente trabalho!',
        user
      );
    });
    const updated = result.current.occurrences.find(
      (o) => o.id === concludedOcc.id
    )!;
    expect(updated.evaluated).toBe(true);
    expect(updated.rating).toBe(5);
  });
  it('deve bloquear salvamento em ocorrência finalizada', async () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const concludedOcc = result.current.occurrences.find(
      (o) => o.status === 'concluido'
    )!;
    const admin = mockUsers.find((u) => u.role === 'admin')!;
    const saveResult = await result.current.saveAttendance(
      concludedOcc.id,
      { status: 'em_analise' },
      admin
    );
    expect(saveResult.success).toBe(false);
    expect(saveResult.error).toContain('finalizada');
  });
  it('deve retornar changed: false sem alterações', async () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occ = result.current.occurrences[0];
    const admin = mockUsers.find((u) => u.role === 'admin')!;
    const saveResult = await result.current.saveAttendance(
      occ.id,
      { status: occ.status }, // Mesmo status
      admin
    );
    expect(saveResult.success).toBe(true);
    expect(saveResult.changed).toBe(false);
  });
  it('não registra alteração ao salvar solução vazia que ainda não existe', async () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences.find((o) => o.id === 2)!;
    const saved = await result.current.saveAttendance(
      occurrence.id,
      { solutionApplied: '' },
      mockUsers[1]
    );
    expect(saved).toEqual({ success: true, changed: false });
    expect(
      result.current.occurrences.find((o) => o.id === occurrence.id)!.history
    ).toHaveLength(occurrence.history.length);
  });
  it('valida a prioridade e bloqueia alteração por USER ou em estado final', async () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      updateOccurrenceSchema.safeParse({ priority: 'urgente' }).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          2,
          { priority: 'alta' },
          mockUsers[0]
        )
      ).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          3,
          { priority: 'alta' },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          4,
          { priority: 'alta' },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });
  it('mantém a solução apagada após recarregar', async () => {
    const occurrence = {
      ...mockInitialOccurrences[0],
      responsableId: 2,
      solutionApplied: 'Solução antiga',
    };
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([occurrence])
    );
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(result.current.occurrences[0].solutionApplied).toBe(
      'Solução antiga'
    );
    await act(async () => {
      expect(
        (
          await result.current.saveAttendance(
            occurrence.id,
            { solutionApplied: '' },
            mockUsers[1]
          )
        ).success
      ).toBe(true);
    });
    unmount();
    const restored = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(restored.result.current.occurrences[0].solutionApplied).toBe('');
    expect(
      JSON.parse(localStorage.getItem('resolve-ai-occurrences')!)[0]
        .solutionApplied
    ).toBe('');
  });
  it('deve persistir em localStorage', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occ = result.current.occurrences[0];
    const user = mockUsers.find((u) => u.role === 'user')!;
    await act(async () => {
      await result.current.addComment(occ.id, 'Teste persistência', user);
    });
    const stored = localStorage.getItem('resolve-ai-occurrences');
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored!);
    expect(parsed).toBeInstanceOf(Array);
  });
  it('não informa sucesso nem altera estado quando a gravação falha', async () => {
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([{ ...mockInitialOccurrences[0], responsableId: 2 }])
    );
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences[0];
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Armazenamento indisponível');
      });
    const saved = await result.current.saveAttendance(
      occurrence.id,
      { solutionApplied: 'Nova solução' },
      mockUsers[1]
    );
    expect(saved.success).toBe(false);
    expect(saved.error).toContain('Armazenamento indisponível');
    expect(result.current.occurrences[0].solutionApplied).toBe(
      occurrence.solutionApplied
    );
    setItem.mockRestore();
  });
  it('exibe erro e preserva dados inválidos sem substituí-los por mocks', () => {
    const raw = '[{"id":"incompleto"}]';
    localStorage.setItem('resolve-ai-occurrences', raw);
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <OccurrenceWrapper>
        <p>Aplicação</p>
      </OccurrenceWrapper>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'dados armazenados foram preservados'
    );
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(raw);
    error.mockRestore();
  });
  it('persiste operações consecutivas sem perder alterações anteriores', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences[0];
    await act(async () => {
      await result.current.addComment(occurrence.id, 'Primeiro', mockUsers[0]);
      await result.current.addComment(occurrence.id, 'Segundo', mockUsers[0]);
    });
    const saved = JSON.parse(localStorage.getItem('resolve-ai-occurrences')!);
    const history = saved.find(
      (o: { id: number }) => o.id === occurrence.id
    ).history;
    expect(
      history.slice(-2).map(
        (event: {
          metadata: {
            comment: string;
          };
        }) => event.metadata.comment
      )
    ).toEqual(['Primeiro', 'Segundo']);
  });
  it('registra responsável selecionado com identificador e nome reais', async () => {
    const original = {
      ...mockInitialOccurrences[1],
      status: 'analise_pendente' as const,
      responsableId: null,
      priority: null,
      history: mockInitialOccurrences[1].history.slice(0, 1),
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    let response:
      Awaited<ReturnType<typeof result.current.assumeOccurrence>> | undefined;
    await act(async () => {
      response = await result.current.assumeOccurrence(2, 'media');
    });
    expect(response?.success).toBe(true);
    const updated = result.current.occurrences.find((o) => o.id === 2)!;
    expect(updated.responsableId).toBe(2);
    expect(updated.history.at(-2)?.metadata).toMatchObject({
      assigneeId: 2,
      assigneeName: 'Maria Santos',
    });
  });
  it('exige responsável em alterações operacionais e rejeita identificadores inválidos', async () => {
    const original = {
      ...mockInitialOccurrences[1],
      status: 'analise_pendente' as const,
      responsableId: null,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const stored = localStorage.getItem('resolve-ai-occurrences');
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    for (const changes of [
      { status: 'em_analise' as const },
      { priority: 'alta' as const },
      { solutionApplied: 'Reparo' },
    ]) {
      expect(
        await result.current.saveAttendance(original.id, changes, mockUsers[1])
      ).toMatchObject({
        success: false,
        error: expect.stringContaining('responsável'),
      });
    }
    for (const responsable of [1, 101, 0, -1, 1.5]) {
      expect(
        (
          await result.current.saveAttendance(
            original.id,
            { responsable },
            mockUsers[1]
          )
        ).success
      ).toBe(false);
    }
    expect(
      await result.current.saveAttendance(
        original.id,
        { status: original.status },
        mockUsers[1]
      )
    ).toMatchObject({ success: false });
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
    expect(result.current.occurrences[0]).toEqual(original);
  });
  it('cancela ocorrência pendente sem responsável quando há motivo', async () => {
    UserStorage.saveSession(mockUsers[1]);
    const original = {
      ...mockInitialOccurrences[1],
      status: 'analise_pendente' as const,
      responsableId: null,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { status: 'cancelado' },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    await act(async () => {
      expect(
        await result.current.saveAttendance(
          original.id,
          {
            status: 'cancelado',
            cancellationReason: 'Solicitação duplicada',
          },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: true });
    });
    const updated = result.current.occurrences[0];
    expect(updated.responsableId).toBeNull();
    expect(updated.history.slice(original.history.length)).toMatchObject([
      {
        type: 'status_changed',
        metadata: { reason: 'Solicitação duplicada' },
        authorId: mockUsers[1].id,
        authorSnapshot: { name: mockUsers[1].name, role: mockUsers[1].role },
      },
    ]);
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { responsable: 2 },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(OccurrenceStorage.load()).toEqual([updated]);
  });
  it('rejeita ocorrência com responsável inexistente', () => {
    const original = {
      ...mockInitialOccurrences[0],
      responsableId: 101,
      history: mockInitialOccurrences[0].history.map((event) =>
        event.type === 'assignee_assigned'
          ? {
              ...event,
              description: 'Responsável designado: João Silva',
              metadata: { assigneeId: 101, assigneeName: 'João Silva' },
            }
          : event
      ),
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    expect(() => OccurrenceStorage.load()).toThrow(
      'Responsável da ocorrência não encontrado.'
    );
  });
  it.each([
    ['analise_pendente', 'em_analise'],
    ['em_analise', 'em_atendimento'],
    ['em_atendimento', 'concluido'],
  ] as const)(
    'impede transição de %s para %s sem responsável',
    async (status, nextStatus) => {
      const original = {
        ...mockInitialOccurrences[1],
        status,
        responsableId: null,
      };
      localStorage.setItem(
        'resolve-ai-occurrences',
        JSON.stringify([original])
      );
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      expect(
        await result.current.saveAttendance(
          original.id,
          { status: nextStatus },
          mockUsers[1]
        )
      ).toMatchObject({
        success: false,
        error: expect.stringContaining('responsável'),
      });
      expect(result.current.occurrences[0]).toEqual(original);
    }
  );
  it('não remove ou substitui responsável ao salvar outros campos', async () => {
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 2,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { responsable: 0 },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { responsable: 1 },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    await act(async () => {
      expect(
        await result.current.saveAttendance(
          original.id,
          {
            responsable: 2,
            priority: 'alta',
            solutionApplied: 'Reparo',
          },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: true });
    });
    const updated = result.current.occurrences[0];
    expect(updated.responsableId).toBe(2);
    expect(
      updated.history.slice(original.history.length).map((event) => event.type)
    ).toEqual(['priority_changed', 'solution_updated']);
  });
  it('salva alterações de atendimento juntas e não repete eventos sem mudança', async () => {
    const initial = {
      ...mockInitialOccurrences[1],
      responsableId: 2,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([initial]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const changes = {
      responsable: 2,
      status: 'em_atendimento' as const,
      solutionApplied: 'Reparo',
    };
    const original = result.current.occurrences.find((o) => o.id === 2)!;
    let response:
      Awaited<ReturnType<typeof result.current.saveAttendance>> | undefined;
    await act(async () => {
      response = await result.current.saveAttendance(
        original.id,
        changes,
        mockUsers[1]
      );
    });
    expect(response).toEqual({ success: true, changed: true });
    const updated = result.current.occurrences.find(
      (o) => o.id === original.id
    )!;
    expect(
      updated.history.slice(original.history.length).map((event) => event.type)
    ).toEqual(['status_changed', 'solution_updated']);
    await act(async () => {
      response = await result.current.saveAttendance(
        original.id,
        changes,
        mockUsers[1]
      );
    });
    expect(response).toEqual({ success: true, changed: false });
    expect(
      result.current.occurrences.find((o) => o.id === original.id)!.history
    ).toHaveLength(updated.history.length);
  });
  it('persiste quatro alterações simultâneas com eventos independentes e histórico cumulativo', async () => {
    UserStorage.saveSession(otherAdmin);
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 3,
      solutionApplied: 'Solução anterior',
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const before = Date.now();
    let response:
      Awaited<ReturnType<typeof result.current.saveAttendance>> | undefined;
    await act(async () => {
      response = await result.current.saveAttendance(
        original.id,
        {
          responsable: 2,
          status: 'em_atendimento',
          priority: 'alta',
          solutionApplied: 'Nova solução',
        },
        otherAdmin
      );
    });
    const after = Date.now();
    expect(response).toEqual({ success: true, changed: true });
    const updated = result.current.occurrences[0];
    expect(updated).toMatchObject({
      responsableId: 2,
      status: 'em_atendimento',
      priority: 'alta',
      solutionApplied: 'Nova solução',
    });
    expect(updated.history.slice(0, original.history.length)).toEqual(
      original.history
    );
    const events = updated.history.slice(original.history.length);
    expect(events).toHaveLength(4);
    expect(events.map((event) => event.type)).toEqual([
      'assignee_changed',
      'status_changed',
      'priority_changed',
      'solution_updated',
    ]);
    expect(events[0].metadata).toEqual({
      previousAssigneeId: 3,
      previousAssigneeName: 'Outro Admin',
      newAssigneeId: 2,
      newAssigneeName: 'Maria Santos',
    });
    expect(events[1].metadata).toEqual({
      previousStatus: 'em_analise',
      newStatus: 'em_atendimento',
    });
    expect(events[2].metadata).toEqual({
      previousPriority: 'media',
      newPriority: 'alta',
    });
    expect(events[3].metadata).toEqual({
      previousSolution: 'Solução anterior',
      newSolution: 'Nova solução',
    });
    expect(new Set(updated.history.map((event) => event.id)).size).toBe(
      updated.history.length
    );
    for (const event of events) {
      expect(event.occurrenceId).toBe(original.id);
      expect(event.authorId).toBe(otherAdmin.id);
      expect(event.authorSnapshot.name).toBe(otherAdmin.name);
      expect(event.timestamp).toBeInstanceOf(Date);
      expect(event.timestamp.getTime()).toBeGreaterThanOrEqual(before);
      expect(event.timestamp.getTime()).toBeLessThanOrEqual(after);
    }
    expect(
      updated.history.every(
        (event, index, history) =>
          index === 0 ||
          history[index - 1].timestamp.getTime() <= event.timestamp.getTime()
      )
    ).toBe(true);
    expect(OccurrenceStorage.load()).toEqual([updated]);
    const stored = localStorage.getItem('resolve-ai-occurrences');
    expect(
      await result.current.saveAttendance(
        original.id,
        {
          responsable: 2,
          status: 'em_atendimento',
          priority: 'alta',
          solutionApplied: 'Nova solução',
        },
        otherAdmin
      )
    ).toMatchObject({ success: false, changed: false });
    expect(result.current.occurrences[0]).toEqual(updated);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
    unmount();
    const restored = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(restored.result.current.occurrences).toEqual([updated]);
  });
  it.each([
    {
      field: 'status',
      changes: { status: 'em_atendimento' },
      expected: {
        responsableId: 3,
        status: 'em_atendimento',
        priority: 'media',
        solutionApplied: 'Solução anterior',
      },
      type: 'status_changed',
      metadata: { previousStatus: 'em_analise', newStatus: 'em_atendimento' },
    },
    {
      field: 'prioridade',
      changes: { priority: 'alta' },
      expected: {
        responsableId: 3,
        status: 'em_analise',
        priority: 'alta',
        solutionApplied: 'Solução anterior',
      },
      type: 'priority_changed',
      metadata: { previousPriority: 'media', newPriority: 'alta' },
    },
    {
      field: 'responsável',
      changes: { responsable: 2 },
      expected: {
        responsableId: 2,
        status: 'em_analise',
        priority: 'media',
        solutionApplied: 'Solução anterior',
      },
      type: 'assignee_changed',
      metadata: {
        previousAssigneeId: 3,
        previousAssigneeName: 'Outro Admin',
        newAssigneeId: 2,
        newAssigneeName: 'Maria Santos',
      },
    },
    {
      field: 'solução',
      changes: { solutionApplied: 'Nova solução' },
      expected: {
        responsableId: 3,
        status: 'em_analise',
        priority: 'media',
        solutionApplied: 'Nova solução',
      },
      type: 'solution_updated',
      metadata: {
        previousSolution: 'Solução anterior',
        newSolution: 'Nova solução',
      },
    },
  ] as const)(
    'altera somente $field e preserva os demais campos e eventos',
    async ({ changes, expected, type, metadata }) => {
      UserStorage.saveSession(otherAdmin);
      const original = {
        ...mockInitialOccurrences[1],
        responsableId: 3,
        solutionApplied: 'Solução anterior',
      };
      localStorage.setItem(
        'resolve-ai-occurrences',
        JSON.stringify([original])
      );
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      await act(async () => {
        expect(
          await result.current.saveAttendance(original.id, changes, otherAdmin)
        ).toEqual({ success: true, changed: true });
      });
      const updated = result.current.occurrences[0];
      expect(updated).toMatchObject(expected);
      expect(updated.history.slice(0, original.history.length)).toEqual(
        original.history
      );
      expect(updated.history).toHaveLength(original.history.length + 1);
      expect(updated.history.at(-1)).toMatchObject({
        type,
        metadata,
        authorId: otherAdmin.id,
        authorSnapshot: { name: otherAdmin.name, role: otherAdmin.role },
      });
      expect(OccurrenceStorage.load()).toEqual([updated]);
    }
  );
  it('não registra nova solução ao reenviar o valor persistido após reiniciar', async () => {
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 2,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await act(async () => {
      expect(
        await result.current.saveAttendance(
          original.id,
          { solutionApplied: 'Reparo concluído' },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: true });
    });
    const stored = localStorage.getItem('resolve-ai-occurrences');
    const updated = result.current.occurrences.find(
      (occurrence) => occurrence.id === original.id
    )!;
    unmount();
    const restored = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      await restored.result.current.saveAttendance(
        original.id,
        { solutionApplied: 'Reparo concluído' },
        mockUsers[1]
      )
    ).toEqual({ success: true, changed: false });
    expect(
      restored.result.current.occurrences.find(
        (occurrence) => occurrence.id === original.id
      )
    ).toEqual(updated);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
  });
  it.each([
    { existing: undefined, submitted: '' },
    { existing: '', submitted: undefined },
    { existing: '', submitted: '' },
  ])(
    'trata solução $existing e entrada $submitted como equivalentes',
    async ({ existing, submitted }) => {
      const original = {
        ...mockInitialOccurrences[1],
        solutionApplied: existing,
      };
      const stored = JSON.stringify([original]);
      localStorage.setItem('resolve-ai-occurrences', stored);
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      expect(
        await result.current.saveAttendance(
          original.id,
          {
            responsable: original.responsableId ?? undefined,
            status: original.status,
            priority: original.priority ?? undefined,
            solutionApplied: submitted,
          },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: false });
      expect(result.current.occurrences[0].history).toEqual(original.history);
      expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
    }
  );
  it('recusa operações administrativas inválidas sem persistir alterações parciais', async () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const original = result.current.occurrences.find((o) => o.id === 2)!;
    const invalidTransition = await result.current.saveAttendance(
      original.id,
      {
        responsable: 2,
        status: 'concluido',
        solutionApplied: 'Reparo',
      },
      mockUsers[1]
    );
    expect(invalidTransition.success).toBe(false);
    expect(invalidTransition.error).toContain('Transição inválida');
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { status: 'cancelado', cancellationReason: '   ' },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          original.id,
          { solutionApplied: 'Reparo' },
          mockUsers[0]
        )
      ).success
    ).toBe(false);
    expect(
      (
        await result.current.saveAttendance(
          4,
          { solutionApplied: 'Reparo' },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(
      result.current.occurrences.find((o) => o.id === original.id)
    ).toEqual(original);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });
  it('permite que o ADMIN responsável comente no atendimento', async () => {
    const occurrence = mockInitialOccurrences[0];
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await act(async () => {
      await result.current.addComment(
        occurrence.id,
        '  Equipe a caminho  ',
        mockUsers[1]
      );
    });
    const saved = OccurrenceStorage.load()![0];
    expect(saved.history).toHaveLength(occurrence.history.length + 1);
    expect(saved.history.at(-1)).toMatchObject({
      type: 'comment_added',
      authorId: mockUsers[1].id,
      authorSnapshot: { name: mockUsers[1].name, role: 'admin' },
      metadata: { comment: 'Equipe a caminho' },
    });
  });
  it.each([
    ['atribuída a outro ADMIN', { responsableId: otherAdmin.id }],
    [
      'sem responsável',
      { responsableId: null, status: 'analise_pendente' as const },
    ],
    ['finalizada', { status: 'concluido' as const }],
  ])(
    'recusa comentário de ADMIN em ocorrência %s',
    async (_description, changes) => {
      const occurrence = { ...mockInitialOccurrences[0], ...changes };
      OccurrenceStorage.save([occurrence]);
      const before = localStorage.getItem('resolve-ai-occurrences');
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      await expect(
        result.current.addComment(occurrence.id, 'Mensagem', mockUsers[1])
      ).rejects.toThrow();
      expect(localStorage.getItem('resolve-ai-occurrences')).toBe(before);
    }
  );
  it('recusa comentários vazios e com autor diferente da sessão', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences[0];
    await expect(
      result.current.addComment(occurrence.id, '   ', mockUsers[0])
    ).rejects.toThrow();
    await expect(
      result.current.addComment(occurrence.id, 'Mensagem', mockUsers[1])
    ).rejects.toThrow();
    await expect(
      result.current.addComment(occurrence.id, 'Mensagem', {
        ...mockUsers[0],
        id: 6,
      })
    ).rejects.toThrow();
    await expect(
      result.current.addComment(999, 'Mensagem', mockUsers[0])
    ).rejects.toThrow();
    expect(result.current.occurrences[0].history).toHaveLength(
      occurrence.history.length
    );
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });
  it('bloqueia avaliação duplicada e de outra pessoa', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const concluded = {
      ...mockInitialOccurrences[2],
      evaluated: false,
      rating: undefined,
    };
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([concluded, mockInitialOccurrences[3]])
    );
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await expect(
      result.current.evaluateOccurrence(concluded.id, 4, undefined, {
        ...mockUsers[0],
        id: 6,
      })
    ).rejects.toThrow();
    await act(
      async () =>
        await result.current.evaluateOccurrence(
          concluded.id,
          4,
          'Bom',
          mockUsers[0]
        )
    );
    await expect(
      result.current.evaluateOccurrence(
        concluded.id,
        5,
        undefined,
        mockUsers[0]
      )
    ).rejects.toThrow();
    const updated = result.current.occurrences.find(
      (o) => o.id === concluded.id
    )!;
    expect(updated.rating).toBe(4);
    expect(
      updated.history.filter((event) => event.type === 'evaluated')
    ).toHaveLength(1);
  });
  it('rejeita nota fora do intervalo sem persistir avaliação', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const concluded = mockInitialOccurrences[2];
    OccurrenceStorage.save([concluded]);
    const before = localStorage.getItem('resolve-ai-occurrences');
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await expect(
      result.current.evaluateOccurrence(
        concluded.id,
        0 as 1,
        undefined,
        mockUsers[0]
      )
    ).rejects.toThrow();
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(before);
    expect(result.current.occurrences[0]).toEqual(concluded);
  });
  it.each(['concluido', 'cancelado'] as const)(
    'permite avaliar %s uma única vez e bloqueia comentários comuns',
    async (status) => {
      UserStorage.saveSession(mockUsers[0]);
      const occurrence = {
        ...mockInitialOccurrences[0],
        status,
        evaluated: false,
        rating: undefined,
      };
      OccurrenceStorage.save([occurrence]);
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      await expect(
        result.current.addComment(occurrence.id, 'Mensagem', mockUsers[0])
      ).rejects.toThrow();
      await act(
        async () =>
          await result.current.evaluateOccurrence(
            occurrence.id,
            4,
            'Avaliação',
            mockUsers[0]
          )
      );
      await expect(
        result.current.evaluateOccurrence(
          occurrence.id,
          5,
          undefined,
          mockUsers[0]
        )
      ).rejects.toThrow();
      const saved = OccurrenceStorage.load()![0];
      expect(saved.status).toBe(status);
      expect(saved.responsableId).toBe(occurrence.responsableId);
      expect(saved).toMatchObject({
        evaluated: true,
        rating: 4,
        evaluationComment: 'Avaliação',
      });
      expect(saved.history.slice(occurrence.history.length)).toMatchObject([
        {
          type: 'evaluated',
          occurrenceId: occurrence.id,
          authorId: mockUsers[0].id,
          authorSnapshot: { name: mockUsers[0].name, role: mockUsers[0].role },
          timestamp: expect.any(Date),
          metadata: { rating: 4, comment: 'Avaliação' },
        },
      ]);
    }
  );
  it('cancela com exclusividade e registra o administrador autenticado', async () => {
    UserStorage.saveSession(otherAdmin);
    const occurrence = {
      ...mockInitialOccurrences[0],
      responsableId: otherAdmin.id,
    };
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await act(async () => {
      expect(
        await result.current.saveAttendance(
          occurrence.id,
          {
            status: 'cancelado',
            cancellationReason: 'Duplicada',
            responsable: 999,
            priority: 'critica',
            solutionApplied: 'Não salvar',
          },
          otherAdmin
        )
      ).toEqual({ success: true, changed: true });
    });
    const saved = OccurrenceStorage.load()![0];
    expect(saved).toMatchObject({
      status: 'cancelado',
      responsableId: occurrence.responsableId,
      priority: occurrence.priority,
    });
    expect(saved.solutionApplied).toEqual(occurrence.solutionApplied);
    expect(saved.history.slice(occurrence.history.length)).toMatchObject([
      {
        type: 'status_changed',
        authorId: otherAdmin.id,
        metadata: { reason: 'Duplicada' },
      },
    ]);
  });
  it('recusa avaliação em andamento e identidade divergente da sessão', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const active = mockInitialOccurrences[0];
    const final = {
      ...active,
      id: 99,
      status: 'cancelado' as const,
      history: [],
    };
    OccurrenceStorage.save([active, final]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await expect(
      result.current.evaluateOccurrence(active.id, 4, undefined, mockUsers[0])
    ).rejects.toThrow();
    await expect(
      result.current.evaluateOccurrence(final.id, 4, undefined, {
        ...mockUsers[0],
        id: 6,
      })
    ).rejects.toThrow();
    expect(OccurrenceStorage.load()![1].history).toHaveLength(
      final.history.length
    );
  });
  it('rejeita categorias inválidas ou legadas na criação', () => {
    const input = {
      title: 'Porta quebrada',
      description: 'Porta quebrada no corredor',
      category: 'outros',
      location: 'Corredor',
      priority: 'media',
    };
    expect(createOccurrenceSchema.safeParse(input).success).toBe(true);
    for (const category of ['', 'outro', 'invalida']) {
      expect(
        createOccurrenceSchema.safeParse({ ...input, category }).success
      ).toBe(false);
    }
  });
  it('recusa cancelamento por administrador diferente da sessão', async () => {
    UserStorage.saveSession(otherAdmin);
    const occurrence = mockInitialOccurrences[0];
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      (
        await result.current.saveAttendance(
          occurrence.id,
          {
            status: 'cancelado',
            cancellationReason: 'Duplicada',
          },
          mockUsers[1]
        )
      ).success
    ).toBe(false);
    expect(OccurrenceStorage.load()![0].status).toBe(occurrence.status);
  });
  it('registra avaliação sem comentário opcional', async () => {
    UserStorage.saveSession(mockUsers[0]);
    const occurrence = {
      ...mockInitialOccurrences[0],
      status: 'cancelado' as const,
    };
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    await act(
      async () =>
        await result.current.evaluateOccurrence(
          occurrence.id,
          5,
          undefined,
          mockUsers[0]
        )
    );
    const event = OccurrenceStorage.load()![0].history.at(-1)!;
    expect(event.type).toBe('evaluated');
    expect(event.timestamp).toBeInstanceOf(Date);
    expect(event.metadata).toEqual({ rating: 5 });
  });
  it('cria ocorrências com IDs e eventos distintos e status inicial', async () => {
    UserStorage.saveSession(mockUsers[0]);
    localStorage.setItem('resolve-ai-occurrences', '[]');
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const input = {
      title: 'Lâmpada apagada',
      description: 'Lâmpada apagada no corredor',
      category: 'manutencao',
      location: 'Corredor',
      priority: 'media' as const,
      createdBy: mockUsers[0],
    };
    await act(async () => {
      await result.current.createOccurrence(input);
      await result.current.createOccurrence(input);
    });
    const [first, second] = result.current.occurrences;
    expect(first.id).not.toBe(second.id);
    expect(first.id).toBe(1);
    expect(second.id).toBe(2);
    expect(first.history[0].id).not.toBe(second.history[0].id);
    expect(first.history[0]).toMatchObject({
      type: 'occurrence_created',
      metadata: { initialStatus: 'analise_pendente' },
    });
    expect(first.status).toBe('analise_pendente');
    expect(first.responsableId).toBeNull();
    expect(first.priority).toBeNull();
    expect(first.createdById).toBe(mockUsers[0].id);
    await expect(
      result.current.createOccurrence({ ...input, createdBy: mockUsers[1] })
    ).rejects.toThrow();
    await expect(
      result.current.createOccurrence({ ...input, title: '   ' })
    ).rejects.toThrow();
    expect(result.current.occurrences).toHaveLength(2);
  });
});
