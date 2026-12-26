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
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';

function renderAdmin(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <OccurrenceProvider>
          <Routes>
            <Route path="/login" element={<p>Login</p>} />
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
              path="/admin/occurrences"
              element={
                <ProtectedRoute requiredRole="admin">
                  <ManageOccurrences />
                </ProtectedRoute>
              }
            />
          </Routes>
        </OccurrenceProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it('permite assumir uma pendente, exige prioridade e persiste eventos independentes', async () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    responsableId: null,
    priority: null,
    solutionApplied: undefined,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  const view = renderAdmin('/admin/occurrences/review');
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'Vazamento');
  await user.selectOptions(screen.getByLabelText('Período:'), '7');
  await user.click(screen.getByRole('button', { name: 'Revisar ocorrência' }));
  expect(screen.getByText(pending.description)).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Buscar ocorrência:')).not.toBeInTheDocument();
  const mobileBack = screen
    .getAllByRole('button', { name: 'Voltar para revisão' })
    .find((button) => button.classList.contains('mobile-detail-back'))!;
  expect(screen.getByRole('region', { name: 'Revisão da ocorrência' }).parentElement?.lastElementChild)
    .toBe(mobileBack);
  await user.click(mobileBack);
  expect(await screen.findByLabelText('Buscar ocorrência:')).toHaveValue(
    'Vazamento'
  );
  expect(screen.getByLabelText('Período:')).toHaveValue('7');
  await user.click(screen.getByRole('button', { name: 'Revisar ocorrência' }));
  await user.click(
    screen.getByRole('button', { name: 'Confirmar e assumir ocorrência' })
  );
  expect(screen.getByRole('alert')).toHaveTextContent('prioridade');
  expect(OccurrenceStorage.load()![0].history).toHaveLength(
    pending.history.length
  );
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'alta');
  await user.click(
    screen.getByRole('button', { name: 'Confirmar e assumir ocorrência' })
  );
  expect(screen.queryByText(pending.title)).not.toBeInTheDocument();
  expect(await screen.findByLabelText('Buscar ocorrência:')).toHaveValue(
    'Vazamento'
  );
  const saved = OccurrenceStorage.load()![0];
  expect(saved).toMatchObject({
    status: 'em_analise',
    priority: 'alta',
    responsableId: mockUsers[1].id,
  });
  const events = saved.history.slice(pending.history.length);
  expect(events.map((event) => event.type)).toEqual([
    'priority_changed',
    'assignee_assigned',
    'status_changed',
  ]);
  expect(events.every((event) => event.authorId === mockUsers[1].id)).toBe(
    true
  );
  view.unmount();
  renderAdmin('/admin/occurrences');
  expect(screen.getByText(pending.title)).toBeInTheDocument();
});

it('apresenta fila compartilhada e filtra por período e busca sem excluir antigos', async () => {
  const now = Date.now();
  const base = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    responsableId: null,
    priority: null,
    history: [],
  };
  OccurrenceStorage.save([
    {
      ...base,
      id: 1,
      title: 'Alvo recente',
      createdAt: new Date(now - 2 * 86400000),
    },
    {
      ...base,
      id: 2,
      title: 'Alvo antigo',
      createdAt: new Date(now - 20 * 86400000),
    },
    {
      ...base,
      id: 3,
      title: 'Alvo futuro',
      createdAt: new Date(now + 86400000),
    },
    {
      ...base,
      id: 4,
      title: 'Atribuída',
      responsableId: 2,
    },
    { ...base, id: 5, title: 'Cancelada', status: 'cancelado' },
  ]);
  UserStorage.saveSession(mockUsers[1]);
  const user = userEvent.setup();
  renderAdmin('/admin/occurrences/review');
  expect(screen.getByText('Alvo antigo')).toBeInTheDocument();
  expect(screen.queryByText('Atribuída')).not.toBeInTheDocument();
  expect(screen.queryByText('Cancelada')).not.toBeInTheDocument();
  const period = screen.getByLabelText('Período:');
  expect(
    within(period)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['', '3', '7', '15']);
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'Alvo');
  for (const days of ['3', '7', '15']) {
    await user.selectOptions(period, days);
    expect(screen.getByText('Alvo recente')).toBeInTheDocument();
    expect(screen.queryByText('Alvo antigo')).not.toBeInTheDocument();
    expect(screen.queryByText('Alvo futuro')).not.toBeInTheDocument();
  }
  await user.selectOptions(period, '');
  expect(screen.getByText('Alvo antigo')).toBeInTheDocument();
});

it('restringe a lista administrativa ao responsável autenticado', () => {
  const other = { ...mockUsers[1], id: 7, email: 'outro@example.com' };
  UserStorage.saveUsers([other]);
  const first = {
    ...mockInitialOccurrences[0],
    responsableId: mockUsers[1].id,
  };
  const second = { ...mockInitialOccurrences[1], responsableId: other.id };
  OccurrenceStorage.save([first, second]);
  UserStorage.saveSession(mockUsers[1]);
  const view = renderAdmin('/admin/occurrences');
  expect(screen.getByText(first.title)).toBeInTheDocument();
  expect(screen.queryByText(second.title)).not.toBeInTheDocument();
  view.unmount();
  UserStorage.saveSession(other);
  renderAdmin('/admin/occurrences');
  expect(screen.queryByText(first.title)).not.toBeInTheDocument();
  expect(screen.getByText(second.title)).toBeInTheDocument();
});

it('abre revisão por URL e trata registros inexistentes ou indisponíveis', () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    responsableId: null,
    priority: null,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([pending, mockInitialOccurrences[1]]);
  UserStorage.saveSession(mockUsers[1]);
  const stored = localStorage.getItem('resolve-ai-occurrences');
  const direct = renderAdmin(
    `/admin/occurrences/review/${pending.id}?search=teste`
  );
  expect(
    screen.getByRole('region', { name: 'Revisão da ocorrência' })
  ).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(stored);
  direct.unmount();
  const unavailable = renderAdmin('/admin/occurrences/review/2');
  expect(
    screen.getByRole('heading', {
      name: 'Ocorrência indisponível para revisão',
    })
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirmar e assumir ocorrência' })
  ).not.toBeInTheDocument();
  unavailable.unmount();
  renderAdmin('/admin/occurrences/review/inexistente');
  expect(
    screen.getByRole('heading', {
      name: 'Ocorrência indisponível para revisão',
    })
  ).toBeInTheDocument();
});

it('mostra na revisão os comentários enviados antes do atendimento', () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    responsableId: null,
    priority: null,
    history: [
      mockInitialOccurrences[0].history[0],
      {
        id: 900,
        occurrenceId: mockInitialOccurrences[0].id,
        type: 'comment_added' as const,
        timestamp: new Date(),
        authorId: mockUsers[0].id,
        authorSnapshot: { name: mockUsers[0].name, role: mockUsers[0].role },
        description: '[USER] A porta fica aberta',
        metadata: { comment: 'A porta fica aberta' },
      },
    ],
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[1]);
  renderAdmin(`/admin/occurrences/review/${pending.id}`);
  expect(screen.getByText('[USER] A porta fica aberta')).toBeInTheDocument();
  expect(
    screen.queryByLabelText('Adicionar comentário')
  ).not.toBeInTheDocument();
});

it('bloqueia acesso USER à rota direta de revisão', () => {
  UserStorage.saveSession(mockUsers[0]);
  renderAdmin('/admin/occurrences/review/1');
  expect(screen.getByText('Login')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirmar e assumir ocorrência' })
  ).not.toBeInTheDocument();
});

it.each(['-1', '1.5', '0', 'OCC-1'])(
  'rejeita identificador inválido na rota de revisão: %s',
  (id) => {
    UserStorage.saveSession(mockUsers[1]);
    renderAdmin(`/admin/occurrences/review/${id}`);
    expect(
      screen.getByRole('heading', {
        name: 'Ocorrência indisponível para revisão',
      })
    ).toBeInTheDocument();
  }
);
