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
  id: 'admin-002',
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
    UserStorage.saveSession(mockUsers[0]);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('deve carregar ocorrências dos mocks inicialmente', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });

    expect(result.current.occurrences.length).toBeGreaterThan(0);
    expect(result.current.occurrences[0].id).toBe('occ-001');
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
        (event) => event.metadata?.newStatus === 'em_analise'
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

  it('deve adicionar comentário', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });

    const occ = result.current.occurrences[0];
    const historyBefore = occ.history.length;
    const user = mockUsers.find((u) => u.role === 'user')!;

    act(() => {
      result.current.addComment(occ.id, 'Este é um comentário de teste', user);
    });

    const updated = result.current.occurrences.find((o) => o.id === occ.id)!;
    expect(updated.history.length).toBe(historyBefore + 1);

    const comment = updated.history[updated.history.length - 1];
    expect(comment.type).toBe('comment_added');
    expect(comment.description).toContain('USER');
  });

  it('deve avaliar ocorrência concluída', () => {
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

    act(() => {
      result.current.evaluateOccurrence(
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

  it('deve bloquear salvamento em ocorrência finalizada', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });

    const concludedOcc = result.current.occurrences.find(
      (o) => o.status === 'concluido'
    )!;
    const admin = mockUsers.find((u) => u.role === 'admin')!;

    const saveResult = result.current.saveAttendance(
      concludedOcc.id,
      { status: 'em_analise' },
      admin
    );

    expect(saveResult.success).toBe(false);
    expect(saveResult.error).toContain('finalizada');
  });

  it('deve retornar changed: false sem alterações', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });

    const occ = result.current.occurrences[0];
    const admin = mockUsers.find((u) => u.role === 'admin')!;

    const saveResult = result.current.saveAttendance(
      occ.id,
      { status: occ.status }, // Mesmo status
      admin
    );

    expect(saveResult.success).toBe(true);
    expect(saveResult.changed).toBe(false);
  });

  it('não registra alteração ao salvar solução vazia que ainda não existe', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences.find(
      (o) => o.id === 'occ-002'
    )!;
    const saved = result.current.saveAttendance(
      occurrence.id,
      { solutionApplied: '' },
      mockUsers[1]
    );
    expect(saved).toEqual({ success: true, changed: false });
    expect(
      result.current.occurrences.find((o) => o.id === occurrence.id)!.history
    ).toHaveLength(occurrence.history.length);
  });

  it('valida a prioridade e bloqueia alteração por USER ou em estado final', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      updateOccurrenceSchema.safeParse({ priority: 'urgente' }).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        'occ-002',
        { priority: 'alta' },
        mockUsers[0]
      ).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        'occ-003',
        { priority: 'alta' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        'occ-004',
        { priority: 'alta' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });

  it('mantém a solução apagada após recarregar dados legados', () => {
    const legacy = {
      ...mockInitialOccurrences[0],
      responsableId: 'admin-001',
      solutionApplied: undefined,
      solution: 'Solução antiga',
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([legacy]));
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(result.current.occurrences[0].solutionApplied).toBe(
      'Solução antiga'
    );
    act(() => {
      expect(
        result.current.saveAttendance(
          legacy.id,
          { solutionApplied: '' },
          mockUsers[1]
        ).success
      ).toBe(true);
    });
    unmount();
    const restored = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(restored.result.current.occurrences[0].solutionApplied).toBe('');
    expect(
      JSON.parse(localStorage.getItem('resolve-ai-occurrences')!)[0].solution
    ).toBe('Solução antiga');
  });

  it('deve persistir em localStorage', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });

    const occ = result.current.occurrences[0];
    const user = mockUsers.find((u) => u.role === 'user')!;

    act(() => {
      result.current.addComment(occ.id, 'Teste persistência', user);
    });

    const stored = localStorage.getItem('resolve-ai-occurrences');
    expect(stored).not.toBeNull();

    const parsed = JSON.parse(stored!);
    expect(parsed).toBeInstanceOf(Array);
  });

  it('não informa sucesso nem altera estado quando a gravação falha', () => {
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([
        { ...mockInitialOccurrences[0], responsableId: 'admin-001' },
      ])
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

    const saved = result.current.saveAttendance(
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

  it('persiste operações consecutivas sem perder alterações anteriores', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences[0];
    act(() => {
      result.current.addComment(occurrence.id, 'Primeiro', mockUsers[0]);
      result.current.addComment(occurrence.id, 'Segundo', mockUsers[0]);
    });
    const saved = JSON.parse(localStorage.getItem('resolve-ai-occurrences')!);
    const history = saved.find(
      (o: { id: string }) => o.id === occurrence.id
    ).history;
    expect(
      history
        .slice(-2)
        .map(
          (event: { metadata: { comment: string } }) => event.metadata.comment
        )
    ).toEqual(['Primeiro', 'Segundo']);
  });

  it('registra responsável selecionado com identificador e nome reais', () => {
    const original = { ...mockInitialOccurrences[1], responsableId: undefined };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    let response: ReturnType<typeof result.current.saveAttendance> | undefined;
    act(() => {
      response = result.current.saveAttendance(
        'occ-002',
        { responsable: 'admin-001' },
        mockUsers[1]
      );
    });
    expect(response?.success).toBe(true);
    const updated = result.current.occurrences.find((o) => o.id === 'occ-002')!;
    expect(updated.responsableId).toBe('admin-001');
    expect(updated.history.at(-1)?.metadata).toMatchObject({
      assigneeId: 'admin-001',
      assigneeName: 'Maria Santos',
    });
  });

  it('exige responsável em alterações operacionais e rejeita identificadores inválidos', () => {
    const original = {
      ...mockInitialOccurrences[1],
      status: 'analise_pendente' as const,
      responsableId: undefined,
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
        result.current.saveAttendance(original.id, changes, mockUsers[1])
      ).toMatchObject({
        success: false,
        error: expect.stringContaining('responsável'),
      });
    }
    for (const responsable of ['user-001', 'inexistente', '101', '']) {
      expect(
        result.current.saveAttendance(
          original.id,
          { responsable },
          mockUsers[1]
        ).success
      ).toBe(false);
    }
    expect(
      result.current.saveAttendance(
        original.id,
        { status: original.status },
        mockUsers[1]
      )
    ).toEqual({ success: true, changed: false });
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
    expect(result.current.occurrences[0]).toEqual(original);
  });

  it('cancela ocorrência pendente sem responsável quando há motivo', () => {
    UserStorage.saveSession(mockUsers[1]);
    const original = {
      ...mockInitialOccurrences[1],
      status: 'analise_pendente' as const,
      responsableId: undefined,
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      result.current.saveAttendance(
        original.id,
        { status: 'cancelado' },
        mockUsers[1]
      ).success
    ).toBe(false);
    act(() => {
      expect(
        result.current.saveAttendance(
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
    expect(updated.responsableId).toBeUndefined();
    expect(updated.history.slice(original.history.length)).toMatchObject([
      {
        type: 'status_changed',
        metadata: { reason: 'Solicitação duplicada' },
        author: mockUsers[1],
      },
    ]);
    expect(
      result.current.saveAttendance(
        original.id,
        { responsable: 'admin-001' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(OccurrenceStorage.load()).toEqual([updated]);
  });

  it('exige substituição explícita de responsável antigo inválido antes de alteração operacional', () => {
    const original = {
      ...mockInitialOccurrences[0],
      responsableId: '101',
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
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      result.current.saveAttendance(
        original.id,
        { priority: 'baixa' },
        mockUsers[1]
      )
    ).toMatchObject({
      success: false,
      error: expect.stringContaining('administrativo válido'),
    });
    expect(result.current.occurrences[0]).toEqual(original);
    act(() => {
      expect(
        result.current.saveAttendance(
          original.id,
          { responsable: 'admin-001', priority: 'baixa' },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: true });
    });
    expect(
      result.current.occurrences[0].history
        .slice(original.history.length)
        .map((event) => event.type)
    ).toEqual(['assignee_changed', 'priority_changed']);
    expect(
      result.current.occurrences[0].history.at(-2)?.metadata
    ).toMatchObject({
      previousAssigneeId: 101,
      previousAssigneeName: 'João Silva',
      newAssigneeId: 'admin-001',
    });
  });

  it.each([
    ['analise_pendente', 'em_analise'],
    ['em_analise', 'em_atendimento'],
    ['em_atendimento', 'concluido'],
  ] as const)(
    'impede transição de %s para %s sem responsável',
    (status, nextStatus) => {
      const original = {
        ...mockInitialOccurrences[1],
        status,
        responsableId: undefined,
      };
      localStorage.setItem(
        'resolve-ai-occurrences',
        JSON.stringify([original])
      );
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      expect(
        result.current.saveAttendance(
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

  it('não remove ou substitui responsável ao salvar outros campos', () => {
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 'admin-001',
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      result.current.saveAttendance(
        original.id,
        { responsable: '' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        original.id,
        { responsable: 'user-001' },
        mockUsers[1]
      ).success
    ).toBe(false);
    act(() => {
      expect(
        result.current.saveAttendance(
          original.id,
          {
            responsable: 'admin-001',
            priority: 'alta',
            solutionApplied: 'Reparo',
          },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: true });
    });
    const updated = result.current.occurrences[0];
    expect(updated.responsableId).toBe('admin-001');
    expect(
      updated.history.slice(original.history.length).map((event) => event.type)
    ).toEqual(['priority_changed', 'solution_updated']);
  });

  it('salva alterações de atendimento juntas e não repete eventos sem mudança', () => {
    const initial = { ...mockInitialOccurrences[1], responsableId: undefined };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([initial]));
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const changes = {
      responsable: 'admin-001',
      status: 'em_atendimento' as const,
      solutionApplied: 'Reparo',
    };
    const original = result.current.occurrences.find(
      (o) => o.id === 'occ-002'
    )!;
    let response: ReturnType<typeof result.current.saveAttendance> | undefined;
    act(() => {
      response = result.current.saveAttendance(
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
    ).toEqual(['assignee_assigned', 'status_changed', 'solution_updated']);
    act(() => {
      response = result.current.saveAttendance(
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

  it('persiste quatro alterações simultâneas com eventos independentes e histórico cumulativo', () => {
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 'admin-002',
      solutionApplied: 'Solução anterior',
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const before = Date.now();
    let response: ReturnType<typeof result.current.saveAttendance> | undefined;
    act(() => {
      response = result.current.saveAttendance(
        original.id,
        {
          responsable: 'admin-001',
          status: 'em_atendimento',
          priority: 'alta',
          solutionApplied: 'Nova solução',
        },
        mockUsers[1]
      );
    });
    const after = Date.now();
    expect(response).toEqual({ success: true, changed: true });

    const updated = result.current.occurrences[0];
    expect(updated).toMatchObject({
      responsableId: 'admin-001',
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
      previousAssigneeId: 'admin-002',
      previousAssigneeName: 'Outro Admin',
      newAssigneeId: 'admin-001',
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
      expect(event.author).toEqual(mockUsers[1]);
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
      result.current.saveAttendance(
        original.id,
        {
          responsable: 'admin-001',
          status: 'em_atendimento',
          priority: 'alta',
          solutionApplied: 'Nova solução',
        },
        mockUsers[1]
      )
    ).toEqual({ success: true, changed: false });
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
        responsableId: 'admin-002',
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
        responsableId: 'admin-002',
        status: 'em_analise',
        priority: 'alta',
        solutionApplied: 'Solução anterior',
      },
      type: 'priority_changed',
      metadata: { previousPriority: 'media', newPriority: 'alta' },
    },
    {
      field: 'responsável',
      changes: { responsable: 'admin-001' },
      expected: {
        responsableId: 'admin-001',
        status: 'em_analise',
        priority: 'media',
        solutionApplied: 'Solução anterior',
      },
      type: 'assignee_changed',
      metadata: {
        previousAssigneeId: 'admin-002',
        previousAssigneeName: 'Outro Admin',
        newAssigneeId: 'admin-001',
        newAssigneeName: 'Maria Santos',
      },
    },
    {
      field: 'solução',
      changes: { solutionApplied: 'Nova solução' },
      expected: {
        responsableId: 'admin-002',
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
    ({ changes, expected, type, metadata }) => {
      const original = {
        ...mockInitialOccurrences[1],
        responsableId: 'admin-002',
        solutionApplied: 'Solução anterior',
      };
      localStorage.setItem(
        'resolve-ai-occurrences',
        JSON.stringify([original])
      );
      const { result } = renderHook(() => useOccurrence(), {
        wrapper: OccurrenceWrapper,
      });
      act(() => {
        expect(
          result.current.saveAttendance(original.id, changes, mockUsers[1])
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
        author: mockUsers[1],
      });
      expect(OccurrenceStorage.load()).toEqual([updated]);
    }
  );

  it('não registra nova solução ao reenviar o valor persistido após reiniciar', () => {
    const original = {
      ...mockInitialOccurrences[1],
      responsableId: 'admin-001',
    };
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
    const { result, unmount } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    act(() => {
      expect(
        result.current.saveAttendance(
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
      restored.result.current.saveAttendance(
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
    ({ existing, submitted }) => {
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
        result.current.saveAttendance(
          original.id,
          {
            responsable: original.responsableId,
            status: original.status,
            priority: original.priority,
            solutionApplied: submitted,
          },
          mockUsers[1]
        )
      ).toEqual({ success: true, changed: false });
      expect(result.current.occurrences[0].history).toEqual(original.history);
      expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
    }
  );

  it('recusa operações administrativas inválidas sem persistir alterações parciais', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const original = result.current.occurrences.find(
      (o) => o.id === 'occ-002'
    )!;
    const invalidTransition = result.current.saveAttendance(
      original.id,
      {
        responsable: 'admin-001',
        status: 'concluido',
        solutionApplied: 'Reparo',
      },
      mockUsers[1]
    );
    expect(invalidTransition.success).toBe(false);
    expect(invalidTransition.error).toContain('Transição inválida');
    expect(
      result.current.saveAttendance(
        original.id,
        { status: 'cancelado', cancellationReason: '   ' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        original.id,
        { solutionApplied: 'Reparo' },
        mockUsers[0]
      ).success
    ).toBe(false);
    expect(
      result.current.saveAttendance(
        'occ-004',
        { solutionApplied: 'Reparo' },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(
      result.current.occurrences.find((o) => o.id === original.id)
    ).toEqual(original);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });

  it('recusa comentários vazios, de ADMIN e de outro usuário', () => {
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    const occurrence = result.current.occurrences[0];
    expect(() =>
      result.current.addComment(occurrence.id, '   ', mockUsers[0])
    ).toThrow();
    expect(() =>
      result.current.addComment(occurrence.id, 'Mensagem', mockUsers[1])
    ).toThrow();
    expect(() =>
      result.current.addComment(occurrence.id, 'Mensagem', {
        ...mockUsers[0],
        id: 'outro',
      })
    ).toThrow();
    expect(() =>
      result.current.addComment('inexistente', 'Mensagem', mockUsers[0])
    ).toThrow();
    expect(result.current.occurrences[0].history).toHaveLength(
      occurrence.history.length
    );
    expect(localStorage.getItem('resolve-ai-occurrences')).toBeNull();
  });

  it('bloqueia avaliação duplicada e de outra pessoa', () => {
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

    expect(() =>
      result.current.evaluateOccurrence(concluded.id, 4, undefined, {
        ...mockUsers[0],
        id: 'outro',
      })
    ).toThrow();
    act(() =>
      result.current.evaluateOccurrence(concluded.id, 4, 'Bom', mockUsers[0])
    );
    expect(() =>
      result.current.evaluateOccurrence(
        concluded.id,
        5,
        undefined,
        mockUsers[0]
      )
    ).toThrow();
    const updated = result.current.occurrences.find(
      (o) => o.id === concluded.id
    )!;
    expect(updated.rating).toBe(4);
    expect(
      updated.history.filter((event) => event.type === 'evaluated')
    ).toHaveLength(1);
  });

  it.each(['concluido', 'cancelado'] as const)(
    'permite avaliar %s uma única vez e bloqueia comentários comuns',
    (status) => {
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
      expect(() =>
        result.current.addComment(occurrence.id, 'Mensagem', mockUsers[0])
      ).toThrow();
      act(() =>
        result.current.evaluateOccurrence(
          occurrence.id,
          4,
          'Avaliação',
          mockUsers[0]
        )
      );
      expect(() =>
        result.current.evaluateOccurrence(
          occurrence.id,
          5,
          undefined,
          mockUsers[0]
        )
      ).toThrow();
      const saved = OccurrenceStorage.load()![0];
      expect(saved.status).toBe(status);
      expect(saved.responsableId).toBe(occurrence.responsableId);
      expect(saved.history.slice(occurrence.history.length)).toMatchObject([
        {
          type: 'evaluated',
          occurrenceId: occurrence.id,
          author: { id: mockUsers[0].id },
          metadata: { rating: 4, comment: 'Avaliação' },
        },
      ]);
    }
  );

  it('cancela com exclusividade e registra o administrador autenticado', () => {
    UserStorage.saveSession(otherAdmin);
    const occurrence = mockInitialOccurrences[0];
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    act(() => {
      expect(
        result.current.saveAttendance(
          occurrence.id,
          {
            status: 'cancelado',
            cancellationReason: 'Duplicada',
            responsable: 'inexistente',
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
        author: { id: otherAdmin.id },
        metadata: { reason: 'Duplicada' },
      },
    ]);
  });

  it('recusa avaliação em andamento e identidade divergente da sessão', () => {
    const active = mockInitialOccurrences[0];
    const final = {
      ...active,
      id: 'final',
      status: 'cancelado' as const,
      history: [],
    };
    OccurrenceStorage.save([active, final]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(() =>
      result.current.evaluateOccurrence(active.id, 4, undefined, mockUsers[0])
    ).toThrow();
    expect(() =>
      result.current.evaluateOccurrence(final.id, 4, undefined, {
        ...mockUsers[0],
        id: 'outro',
      })
    ).toThrow();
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

  it('recusa cancelamento por administrador diferente da sessão', () => {
    UserStorage.saveSession(otherAdmin);
    const occurrence = mockInitialOccurrences[0];
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    expect(
      result.current.saveAttendance(
        occurrence.id,
        {
          status: 'cancelado',
          cancellationReason: 'Duplicada',
        },
        mockUsers[1]
      ).success
    ).toBe(false);
    expect(OccurrenceStorage.load()![0].status).toBe(occurrence.status);
  });

  it('registra avaliação sem comentário opcional', () => {
    const occurrence = {
      ...mockInitialOccurrences[0],
      status: 'cancelado' as const,
    };
    OccurrenceStorage.save([occurrence]);
    const { result } = renderHook(() => useOccurrence(), {
      wrapper: OccurrenceWrapper,
    });
    act(() =>
      result.current.evaluateOccurrence(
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

  it('cria ocorrências com IDs e eventos distintos e status inicial', () => {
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
    act(() => {
      result.current.createOccurrence(input);
      result.current.createOccurrence(input);
    });
    const [first, second] = result.current.occurrences;
    expect(first.id).not.toBe(second.id);
    expect(first.history[0].id).not.toBe(second.history[0].id);
    expect(first.history[0].metadata?.initialStatus).toBe('analise_pendente');
    expect(first.status).toBe('analise_pendente');
    expect(first.responsableId).toBeUndefined();
    expect(first.createdBy).toEqual(mockUsers[0]);
    expect(() =>
      result.current.createOccurrence({ ...input, createdBy: mockUsers[1] })
    ).toThrow();
    expect(() =>
      result.current.createOccurrence({ ...input, title: '   ' })
    ).toThrow();
    expect(result.current.occurrences).toHaveLength(2);
  });
});
