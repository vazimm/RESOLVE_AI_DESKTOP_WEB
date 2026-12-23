import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import ReviewOccurrences from '@/features/admin/pages/ReviewOccurrences';
import ReviewOccurrence from '@/features/admin/pages/ReviewOccurrence';
import FinishedOccurrences from '@/features/admin/pages/FinishedOccurrences';
import FinishedOccurrenceDetails from '@/features/admin/pages/FinishedOccurrenceDetails';
import AttendanceForm from '@/features/admin/pages/AttendanceForm';
import OccurrenceEvaluation from '@/features/occurrences/pages/OccurrenceEvaluation';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import type { Occurrence } from '@/interfaces';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';
import { getFinalizationEvent } from '@/utils/finalization';

function renderPage(path = '/admin/occurrences/finished') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <OccurrenceProvider>
          <Routes>
            <Route path="/login" element={<p>Login</p>} />
            <Route path="/app/history" element={<p>Histórico do usuário</p>} />
            <Route
              path="/app/occurrences/:id/evaluate"
              element={
                <ProtectedRoute requiredRole="user">
                  <OccurrenceEvaluation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/finished"
              element={
                <ProtectedRoute requiredRole="admin">
                  <FinishedOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ManageOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/review"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ReviewOccurrences />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/review/:id"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ReviewOccurrence />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/finished/:id"
              element={
                <ProtectedRoute requiredRole="admin">
                  <FinishedOccurrenceDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/occurrences/:id/attendance"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AttendanceForm />
                </ProtectedRoute>
              }
            />
          </Routes>
        </OccurrenceProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

function finalized(
  id: string,
  status: 'concluido' | 'cancelado',
  finishedAt?: Date
): Occurrence {
  const base = mockInitialOccurrences[0];
  const [created, priority, assignment, analysis, attendance] = base.history;
  if (
    created.type !== 'occurrence_created' ||
    priority.type !== 'priority_changed' ||
    assignment.type !== 'assignee_assigned' ||
    analysis.type !== 'status_changed' ||
    attendance.type !== 'status_changed'
  )
    throw new Error('Histórico inicial inválido.');
  const numericId =
    [
      'antes',
      'limite',
      'agora',
      'futuro',
      'sem-data',
      'concluida',
      'cancelada',
      'outro-admin',
      'legado',
      'recente',
      'antigo',
      'final',
      'pendente',
      'avaliavel',
      'final-direta',
    ].indexOf(id) + 10;
  const createdAt = new Date('2020-01-01T00:00:00Z');
  const assigned = status === 'concluido';
  const timestamp = finishedAt?.getTime();
  return {
    ...base,
    id: numericId,
    title: `Registro ${id}`,
    status,
    responsableId: assigned ? mockUsers[1].id : null,
    priority: assigned ? 'media' : null,
    solutionApplied: undefined,
    createdAt,
    history: finishedAt
      ? [
          {
            ...created,
            id: numericId * 10 + 1,
            occurrenceId: numericId,
            timestamp: createdAt,
          },
          ...(assigned
            ? [
                {
                  ...priority,
                  id: numericId * 10 + 2,
                  occurrenceId: numericId,
                  timestamp: new Date(timestamp! - 4),
                  metadata: {
                    previousPriority: null,
                    newPriority: 'media' as const,
                  },
                },
                {
                  ...assignment,
                  id: numericId * 10 + 3,
                  occurrenceId: numericId,
                  timestamp: new Date(timestamp! - 3),
                },
                {
                  ...analysis,
                  id: numericId * 10 + 4,
                  occurrenceId: numericId,
                  timestamp: new Date(timestamp! - 2),
                },
                {
                  ...attendance,
                  id: numericId * 10 + 5,
                  occurrenceId: numericId,
                  timestamp: new Date(timestamp! - 1),
                },
              ]
            : []),
          {
            ...base.history[0],
            id: numericId * 10 + 6,
            occurrenceId: numericId,
            type: 'status_changed',
            timestamp: finishedAt,
            authorId: mockUsers[1].id,
            authorSnapshot: {
              name: mockUsers[1].name,
              role: mockUsers[1].role,
            },
            description: 'Encerrado no histórico',
            metadata: {
              previousStatus: assigned ? 'em_atendimento' : 'analise_pendente',
              newStatus: status,
              ...(status === 'cancelado'
                ? { reason: 'Solicitação duplicada' }
                : {}),
            },
          },
        ]
      : [],
  };
}

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it.each([7, 30, 90])(
  'aplica limites de %s dias à data de finalização',
  (days) => {
    const now = new Date('2026-12-03T12:00:00Z').getTime();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const start = now - days * 86400000;
    const records = [
      finalized('antes', 'cancelado', new Date(start - 1)),
      finalized('limite', 'concluido', new Date(start)),
      finalized('agora', 'cancelado', new Date(now)),
      finalized('futuro', 'cancelado', new Date(now + 1)),
      finalized('sem-data', 'concluido'),
    ];
    const values = {
      search: '',
      status: '',
      priority: '',
      period: { days: String(days) },
    };
    expect(
      filterOccurrences(records, values, {
        getPeriodDate: (record) => getFinalizationEvent(record)?.timestamp,
      }).map((record) => record.id)
    ).toEqual([11, 12]);
  }
);

it('lista globalmente finalizadas, inclusive sem responsável, sem alterar dados', async () => {
  const concluded = {
    ...finalized('concluida', 'concluido', new Date()),
    responsableId: 2,
    evaluated: false,
  };
  const cancelled = {
    ...finalized('cancelada', 'cancelado', new Date()),
    evaluated: true,
    rating: 4 as const,
    evaluationComment: 'Tudo certo',
  };
  cancelled.history.push({
    ...cancelled.history[0],
    id: cancelled.id * 10 + 7,
    type: 'evaluated',
    timestamp: new Date(),
    description: 'Avaliação: 4 estrelas - Tudo certo',
    metadata: { rating: 4, comment: 'Tudo certo' },
  });
  const secondAdmin = {
    ...mockUsers[1],
    id: 7,
    email: 'outro@example.com',
  };
  const otherAdmin = {
    ...finalized('outro-admin', 'concluido', new Date()),
    responsableId: secondAdmin.id,
  };
  otherAdmin.history = otherAdmin.history.map((event) =>
    event.type === 'assignee_assigned'
      ? {
          ...event,
          authorId: secondAdmin.id,
          authorSnapshot: { name: secondAdmin.name, role: secondAdmin.role },
          metadata: {
            assigneeId: secondAdmin.id,
            assigneeName: secondAdmin.name,
          },
        }
      : event.type === 'occurrence_created'
        ? event
        : {
            ...event,
            authorId: secondAdmin.id,
            authorSnapshot: { name: secondAdmin.name, role: secondAdmin.role },
          }
  );
  const old = finalized('legado', 'cancelado');
  const active = { ...mockInitialOccurrences[0], title: 'Em atendimento' };
  const pending = {
    ...mockInitialOccurrences[1],
    status: 'analise_pendente' as const,
    responsableId: null,
    title: 'Pendente',
  };
  UserStorage.saveUsers([secondAdmin]);
  OccurrenceStorage.save([
    concluded,
    cancelled,
    otherAdmin,
    old,
    active,
    pending,
  ]);
  OccurrenceStorage.load();
  const stored = localStorage.getItem('resolve-ai-occurrences');
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  const view = renderPage();
  for (const item of [concluded, cancelled, otherAdmin, old])
    expect(screen.getByText(item.title)).toBeInTheDocument();
  expect(screen.queryByText(active.title)).not.toBeInTheDocument();
  expect(screen.queryByText(pending.title)).not.toBeInTheDocument();
  const select = screen.getByLabelText('Filtrar por Status:');
  expect(
    within(select)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['', 'concluido', 'cancelado']);
  await user.selectOptions(select, 'concluido');
  expect(screen.getByText(concluded.title)).toBeInTheDocument();
  expect(screen.queryByText(cancelled.title)).not.toBeInTheDocument();
  await user.selectOptions(select, 'cancelado');
  expect(screen.getByText(cancelled.title)).toBeInTheDocument();
  expect(screen.queryByText(concluded.title)).not.toBeInTheDocument();
  await user.selectOptions(select, '');
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
  view.unmount();
  renderPage();
  expect(screen.getByText(cancelled.title)).toBeInTheDocument();
  expect(screen.getByText(concluded.title)).toBeInTheDocument();
});

it('usa data do encerramento para período e combina busca e prioridade', async () => {
  const now = Date.now();
  const recent = {
    ...finalized('recente', 'concluido', new Date(now - 2 * 86400000)),
  };
  const older = {
    ...finalized('antigo', 'concluido', new Date(now - 100 * 86400000)),
  };
  const absent = finalized('sem-data', 'cancelado');
  const future = finalized('futuro', 'cancelado', new Date(now + 86400000));
  OccurrenceStorage.save([recent, older, absent, future]);
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByText(absent.title)).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Período:'), '7');
  await user.selectOptions(screen.getByLabelText('Prioridade:'), 'media');
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'recente');
  expect(screen.getByText(recent.title)).toBeInTheDocument();
  for (const item of [older, absent, future])
    expect(screen.queryByText(item.title)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByText(absent.title)).toBeInTheDocument();
});

it('exibe autor e motivo do encerramento e o histórico de avaliação em somente leitura', async () => {
  const record = finalized(
    'cancelada',
    'cancelado',
    new Date(Date.now() - 1000)
  );
  record.history.splice(1, 0, {
    ...record.history[0],
    id: record.id * 10 + 7,
    type: 'comment_added',
    description: 'Comentário anterior',
    metadata: { comment: 'Comentário anterior' },
  });
  record.history.push({
    ...record.history[0],
    id: record.id * 10 + 8,
    type: 'evaluated',
    authorId: mockUsers[0].id,
    authorSnapshot: { name: mockUsers[0].name, role: mockUsers[0].role },
    timestamp: new Date(),
    description: 'Avaliação: 4 estrelas - Bom',
    metadata: { rating: 4, comment: 'Bom' },
  });
  record.rating = 4;
  record.evaluated = true;
  record.evaluationComment = 'Bom';
  OccurrenceStorage.save([record]);
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  renderPage();
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'cancelada');
  await user.selectOptions(
    screen.getByLabelText('Filtrar por Status:'),
    'cancelado'
  );
  await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Buscar ocorrência:')).not.toBeInTheDocument();
  const details = screen.getByRole('region', {
    name: 'Detalhes da ocorrência finalizada',
  });
  expect(
    within(details).getByText('Responsável: Não atribuído')
  ).toBeInTheDocument();
  expect(
    within(details).getByText(`Autor do encerramento: ${mockUsers[1].name}`)
  ).toBeInTheDocument();
  expect(
    within(details).getByText('Motivo do cancelamento: Solicitação duplicada')
  ).toBeInTheDocument();
  expect(within(details).getByText('Comentário anterior')).toBeInTheDocument();
  expect(
    within(details).getByText('Avaliação: 4 estrelas - Bom')
  ).toBeInTheDocument();
  expect(within(details).queryByRole('textbox')).not.toBeInTheDocument();
  expect(
    within(details).queryByRole('button', { name: /Salvar|Reabrir|Excluir/ })
  ).not.toBeInTheDocument();
  const mobileBack = screen
    .getAllByRole('button', { name: 'Voltar para finalizadas' })
    .find((button) => button.classList.contains('mobile-detail-back'))!;
  expect(details.parentElement?.lastElementChild).toBe(mobileBack);
  await user.click(mobileBack);
  expect(screen.getByLabelText('Buscar ocorrência:')).toHaveValue('cancelada');
  expect(screen.getByLabelText('Filtrar por Status:')).toHaveValue('cancelado');
});

it('separa atendimentos ativos e bloqueia acesso USER à página finalizada', () => {
  const done = {
    ...finalized('final', 'concluido'),
    responsableId: mockUsers[1].id,
  };
  const active = {
    ...mockInitialOccurrences[0],
    responsableId: mockUsers[1].id,
  };
  OccurrenceStorage.save([done, active]);
  UserStorage.saveSession(mockUsers[1]);
  const view = renderPage('/admin/occurrences');
  expect(screen.getByText(active.title)).toBeInTheDocument();
  expect(screen.queryByText(done.title)).not.toBeInTheDocument();
  view.unmount();
  UserStorage.saveSession(mockUsers[0]);
  renderPage();
  expect(screen.getByText('Login')).toBeInTheDocument();
  expect(screen.queryByText(done.title)).not.toBeInTheDocument();
});

it('preserva ocorrência cancelada na revisão e permite consulta após recarregar', async () => {
  const pending = {
    ...finalized('pendente', 'cancelado'),
    status: 'analise_pendente' as const,
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  const view = renderPage('/admin/occurrences/review');
  await user.click(screen.getByRole('button', { name: 'Revisar ocorrência' }));
  await user.type(screen.getByLabelText('Motivo do cancelamento'), 'Duplicada');
  await user.click(screen.getByRole('button', { name: 'Cancelar ocorrência' }));
  expect(screen.queryByText(pending.title)).not.toBeInTheDocument();
  await user.click(
    screen.getByRole('link', { name: 'Ocorrências finalizadas' })
  );
  expect(screen.getByText(pending.title)).toBeInTheDocument();
  const saved = OccurrenceStorage.load()![0];
  expect(saved.responsableId).toBeNull();
  view.unmount();
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
  expect(screen.getByText('Responsável: Não atribuído')).toBeInTheDocument();
  expect(
    screen.getByText('Motivo do cancelamento: Duplicada')
  ).toBeInTheDocument();
});

it('mantém finalizada na consulta após avaliação posterior pelo proprietário', async () => {
  const record = finalized('avaliavel', 'cancelado', new Date());
  OccurrenceStorage.save([record]);
  UserStorage.saveSession(mockUsers[0]);
  const user = userEvent.setup();
  const view = renderPage(`/app/occurrences/${record.id}/evaluate`);
  await user.type(
    screen.getByLabelText('Comentário (opcional)'),
    'Avaliação posterior'
  );
  await user.click(screen.getByRole('button', { name: 'Enviar Avaliação' }));
  expect(screen.getByText('Histórico do usuário')).toBeInTheDocument();
  view.unmount();
  UserStorage.saveSession(mockUsers[1]);
  renderPage();
  expect(screen.getByText(record.title)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
  expect(
    screen.getByText(/Avaliação: 5 estrelas - Avaliação posterior/)
  ).toBeInTheDocument();
});

it('permite acesso direto a finalizada e rejeita IDs ausentes ou ativos', () => {
  const record = finalized('final-direta', 'cancelado', new Date());
  OccurrenceStorage.save([record, mockInitialOccurrences[0]]);
  OccurrenceStorage.load();
  const before = localStorage.getItem('resolve-ai-occurrences');
  UserStorage.saveSession(mockUsers[1]);
  const direct = renderPage(
    `/admin/occurrences/finished/${record.id}?status=cancelado`
  );
  expect(
    screen.getByRole('region', { name: 'Detalhes da ocorrência finalizada' })
  ).toHaveTextContent(record.title);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(before);
  direct.unmount();
  const active = renderPage('/admin/occurrences/finished/1');
  expect(
    screen.getByRole('heading', {
      name: 'Ocorrência finalizada não encontrada',
    })
  ).toBeInTheDocument();
  active.unmount();
  renderPage('/admin/occurrences/finished/inexistente');
  expect(
    screen.getByRole('heading', {
      name: 'Ocorrência finalizada não encontrada',
    })
  ).toBeInTheDocument();
});

it('bloqueia acesso USER aos detalhes administrativos por URL direta', () => {
  UserStorage.saveSession(mockUsers[0]);
  renderPage('/admin/occurrences/finished/4');
  expect(screen.getByText('Login')).toBeInTheDocument();
  expect(
    screen.queryByRole('region', { name: 'Detalhes da ocorrência finalizada' })
  ).not.toBeInTheDocument();
});
