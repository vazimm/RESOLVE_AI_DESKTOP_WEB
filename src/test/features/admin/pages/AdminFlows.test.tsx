import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import AttendanceForm from '@/features/admin/pages/AttendanceForm';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import Reports from '@/features/admin/pages/Reports';
import OccurrenceDetails from '@/features/occurrences/pages/OccurrenceDetails';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { statusLabels } from '@/utils/statusTransitions';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <OccurrenceProvider>
          <Routes>
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboard />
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
              path="/admin/occurrences/:id/attendance"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AttendanceForm />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute requiredRole="admin">
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/occurrences/:id"
              element={
                <ProtectedRoute requiredRole="user">
                  <OccurrenceDetails />
                </ProtectedRoute>
              }
            />
          </Routes>
        </OccurrenceProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

const otherAdmin = {
  ...mockUsers[1],
  id: 'admin-002',
  name: 'Outro Admin',
  email: 'outro@example.com',
};

beforeEach(() => {
  localStorage.clear();
  UserStorage.saveUsers([
    otherAdmin,
    { ...mockUsers[0], id: 'user-002', email: 'outro-user@example.com' },
  ]);
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1]));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  localStorage.clear();
});

it('aplica a variante visual de cada status na listagem administrativa', () => {
  const pending = {
    ...mockInitialOccurrences[1],
    id: 'pending-status',
    title: 'Ocorrência pendente',
    status: 'analise_pendente' as const,
    history: [],
  };
  const records = [...mockInitialOccurrences, pending];
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
  renderApp('/admin/occurrences');
  for (const occurrence of records) {
    const row = screen.getByText(occurrence.title).closest('tr')!;
    const badge = within(row).getByText(statusLabels[occurrence.status]);
    expect(badge).toHaveClass(
      'status-badge',
      `status-badge--${occurrence.status}`
    );
    expect(badge.style.backgroundColor).toBe('');
  }
});

it.each([
  'analise_pendente',
  'em_analise',
  'em_atendimento',
  'concluido',
  'cancelado',
] as const)(
  'usa a badge compartilhada no dashboard e atendimento para %s',
  (status) => {
    const occurrence = { ...mockInitialOccurrences[0], status, history: [] };
    localStorage.setItem(
      'resolve-ai-occurrences',
      JSON.stringify([occurrence])
    );
    for (const path of [
      '/admin/dashboard',
      `/admin/occurrences/${occurrence.id}/attendance`,
    ]) {
      const view = renderApp(path);
      const badge = view.container.querySelector('.status-badge');
      expect(badge).toHaveClass(`status-badge--${status}`);
      expect(badge).toHaveTextContent(statusLabels[status]);
      expect(badge).not.toHaveAttribute('style');
      view.unmount();
    }
  }
);

it('abre o atendimento correto e salva alterações conjuntas, sem duplicar eventos', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[1], responsableId: undefined };
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([
      mockInitialOccurrences[0],
      original,
      ...mockInitialOccurrences.slice(2),
    ])
  );
  const view = renderApp('/admin/occurrences');
  const row = screen.getByText(original.title).closest('tr')!;
  await user.click(
    within(row).getByRole('button', { name: 'Abrir atendimento' })
  );
  expect(
    screen.getByRole('heading', { name: `Atendimento #${original.id}` })
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Prioridade')).toHaveValue(original.priority);
  expect(screen.getByLabelText('Prioridade')).toBeEnabled();
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_analise');
  expect(
    within(screen.getByLabelText(/Status/))
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['em_analise', 'em_atendimento', 'cancelado']);
  await user.selectOptions(screen.getByLabelText('Responsável'), 'admin-001');
  await user.selectOptions(screen.getByLabelText(/Status/), 'em_atendimento');
  await user.type(
    screen.getByLabelText('Solução Aplicada'),
    'Troca da luminária'
  );
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent(
    'Atendimento salvo com sucesso'
  );

  const updated = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(updated).toMatchObject({
    responsableId: 'admin-001',
    status: 'em_atendimento',
    solutionApplied: 'Troca da luminária',
  });
  const events = updated.history.slice(original.history.length);
  expect(events.map((event) => event.type)).toEqual([
    'assignee_assigned',
    'status_changed',
    'solution_updated',
  ]);
  expect(
    events.every(
      (event) =>
        event.author.id === mockUsers[1].id && event.timestamp instanceof Date
    )
  ).toBe(true);
  expect(events[0].metadata).toMatchObject({
    assigneeId: 'admin-001',
    assigneeName: 'Maria Santos',
  });
  expect(events[1].metadata).toMatchObject({
    previousStatus: 'em_analise',
    newStatus: 'em_atendimento',
  });
  expect(events[2].metadata).toMatchObject({
    newSolution: 'Troca da luminária',
  });
  expect(OccurrenceStorage.load()![0]).toEqual(mockInitialOccurrences[0]);

  jest.useFakeTimers();
  act(() => {
    jest.advanceTimersByTime(2500);
  });
  jest.useRealTimers();
  expect(
    screen.getByRole('heading', { name: `Atendimento #${original.id}` })
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent('Nenhuma alteração');
  expect(
    OccurrenceStorage.load()!.find((item) => item.id === original.id)!.history
  ).toHaveLength(updated.history.length);

  await user.selectOptions(screen.getByLabelText('Responsável'), 'admin-002');
  await user.clear(screen.getByLabelText('Solução Aplicada'));
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  const cleared = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(cleared.solutionApplied).toBe('');
  expect(cleared.history.slice(-2).map((event) => event.type)).toEqual([
    'assignee_changed',
    'solution_updated',
  ]);
  expect(cleared.history.at(-2)?.metadata).toMatchObject({
    previousAssigneeId: 'admin-001',
    newAssigneeId: 'admin-002',
  });
  expect(cleared.history.at(-1)?.metadata).toMatchObject({
    previousSolution: 'Troca da luminária',
    newSolution: '',
  });
  view.unmount();

  const refreshed = renderApp(`/admin/occurrences/${original.id}/attendance`);
  expect(screen.getByLabelText('Responsável')).toHaveValue('admin-002');
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue('');
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_atendimento');
  await user.click(screen.getByRole('button', { name: /Voltar/ }));
  expect(
    screen.getByRole('heading', { name: 'Ocorrências' })
  ).toBeInTheDocument();
  refreshed.unmount();

  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0]));
  renderApp(`/app/occurrences/${original.id}`);
  expect(screen.getByText('Ocorrência em atendimento')).toBeInTheDocument();
  expect(
    screen.getByText(/Responsável alterado de Maria Santos para Outro Admin/)
  ).toBeInTheDocument();
  expect(screen.getByText(/Antes: Troca da luminária/)).toBeInTheDocument();
});

it('lista apenas ADMINs e mantém os dados ao exigir seleção explícita', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[1], responsableId: undefined };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
  renderApp('/admin/occurrences/occ-002/attendance');
  const responsible = screen.getByLabelText('Responsável');
  expect(responsible).toHaveValue('');
  expect(
    within(responsible)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['', 'admin-001', 'admin-002']);
  await user.selectOptions(screen.getByLabelText(/Status/), 'em_atendimento');
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'alta');
  await user.type(
    screen.getByLabelText('Solução Aplicada'),
    'Reparo necessário'
  );
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Selecione um responsável administrativo'
  );
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_atendimento');
  expect(screen.getByLabelText('Prioridade')).toHaveValue('alta');
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
    'Reparo necessário'
  );
  expect(OccurrenceStorage.load()).toEqual([original]);
  await user.selectOptions(responsible, 'admin-001');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent('Atendimento salvo');
});

it('altera a prioridade, preserva o histórico e apresenta a mudança ao usuário', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[1], responsableId: 'admin-001' };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
  const view = renderApp(`/admin/occurrences/${original.id}/attendance`);
  const priority = screen.getByLabelText('Prioridade');
  expect(
    within(priority)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['baixa', 'media', 'alta', 'critica']);
  await user.selectOptions(priority, 'critica');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Atendimento salvo com sucesso'
  );
  const saved = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(saved.priority).toBe('critica');
  expect(saved.history).toHaveLength(original.history.length + 1);
  expect(saved.history.at(-1)).toMatchObject({
    type: 'priority_changed',
    author: { id: mockUsers[1].id },
    metadata: { previousPriority: 'media', newPriority: 'critica' },
  });
  expect(saved.history.at(-1)?.timestamp).toBeInstanceOf(Date);
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent('Nenhuma alteração');
  expect(
    OccurrenceStorage.load()!.find((item) => item.id === original.id)!.history
  ).toHaveLength(saved.history.length);
  view.unmount();

  const refreshed = renderApp(`/admin/occurrences/${original.id}/attendance`);
  expect(screen.getByLabelText('Prioridade')).toHaveValue('critica');
  refreshed.unmount();
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0]));
  renderApp(`/app/occurrences/${original.id}`);
  expect(screen.getByText('Alteração de prioridade')).toBeInTheDocument();
  expect(screen.getByText('Média → Crítica')).toBeInTheDocument();
});

it('exibe no histórico do usuário as quatro alterações salvas juntas pelo administrador', async () => {
  const user = userEvent.setup();
  const original = mockInitialOccurrences[0];
  const view = renderApp(`/admin/occurrences/${original.id}/attendance`);
  await user.selectOptions(screen.getByLabelText('Responsável'), 'admin-002');
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'critica');
  await user.selectOptions(screen.getByLabelText(/Status/), 'concluido');
  await user.clear(screen.getByLabelText('Solução Aplicada'));
  await user.type(screen.getByLabelText('Solução Aplicada'), 'Reparo final');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));

  const saved = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(saved.history.slice(0, original.history.length)).toEqual(
    original.history
  );
  expect(
    saved.history.slice(original.history.length).map((event) => event.type)
  ).toEqual([
    'assignee_changed',
    'status_changed',
    'priority_changed',
    'solution_updated',
  ]);
  view.unmount();
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0]));
  renderApp(`/app/occurrences/${original.id}`);
  const history = screen
    .getByRole('heading', { name: 'Histórico' })
    .closest<HTMLElement>('.card')!;
  const displayed = within(history).getAllByRole('listitem');
  expect(displayed).toHaveLength(original.history.length + 4);
  const last = displayed.slice(-4);
  expect(last[0]).toHaveTextContent(
    'Responsável alterado de Maria Santos para Outro Admin'
  );
  expect(last[1]).toHaveTextContent('Em atendimento → Concluído');
  expect(last[2]).toHaveTextContent('Alta → Crítica');
  expect(last[3]).toHaveTextContent(
    'Antes: Válvula de entrada substituída • Depois: Reparo final'
  );
  for (const [index, item] of last.entries()) {
    expect(item).toHaveTextContent('[ADMIN] Maria Santos');
    expect(item).toHaveTextContent(
      saved.history[
        original.history.length + index
      ].timestamp.toLocaleDateString('pt-BR')
    );
    expect(item).toHaveTextContent(
      saved.history[
        original.history.length + index
      ].timestamp.toLocaleTimeString('pt-BR')
    );
  }
});

it('exige motivo não vazio ao cancelar e mostra o atendimento cancelado somente para leitura', async () => {
  const user = userEvent.setup();
  const view = renderApp('/admin/occurrences/occ-002/attendance');
  await user.selectOptions(screen.getByLabelText(/Status/), 'cancelado');
  await user.type(screen.getByLabelText(/Motivo do Cancelamento/), '   ');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Motivo é obrigatório');
  expect(OccurrenceStorage.load()).toBeNull();
  await user.clear(screen.getByLabelText(/Motivo do Cancelamento/));
  await user.type(
    screen.getByLabelText(/Motivo do Cancelamento/),
    '  Solicitação duplicada  '
  );
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  const saved = OccurrenceStorage.load()!.find(
    (item) => item.id === 'occ-002'
  )!;
  const event = saved.history.at(-1)!;
  expect(event.type).toBe('status_changed');
  expect(event.description).toBe('Ocorrência cancelada: Solicitação duplicada');
  expect(event.metadata).toMatchObject({
    previousStatus: 'em_analise',
    newStatus: 'cancelado',
    reason: 'Solicitação duplicada',
  });

  expect(screen.getByLabelText(/Status/)).toBeDisabled();
  expect(screen.getByLabelText(/Motivo do Cancelamento/)).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Salvar Alterações' })
  ).not.toBeInTheDocument();
  view.unmount();
  renderApp('/admin/occurrences/occ-002/attendance');
  expect(screen.getByLabelText(/Motivo do Cancelamento/)).toHaveValue(
    'Solicitação duplicada'
  );
  expect(screen.getByLabelText(/Motivo do Cancelamento/)).toBeDisabled();
});

it('descarta edições operacionais ao cancelar e restaura valores exibidos', async () => {
  const original = mockInitialOccurrences[1];
  const user = userEvent.setup();
  renderApp(`/admin/occurrences/${original.id}/attendance`);
  await user.selectOptions(screen.getByLabelText(/Prioridade/), 'critica');
  await user.type(
    screen.getByLabelText(/Solução Aplicada/),
    'Solução descartada'
  );
  await user.selectOptions(screen.getByLabelText(/Status/), 'cancelado');
  expect(screen.getByLabelText(/Prioridade/)).toBeDisabled();
  expect(screen.getByLabelText(/Solução Aplicada/)).toBeDisabled();
  await user.type(screen.getByLabelText(/Motivo do Cancelamento/), 'Duplicada');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  const saved = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(saved.priority).toBe(original.priority);
  expect(saved.solutionApplied).toBe(original.solutionApplied);
  expect(screen.getByLabelText(/Prioridade/)).toHaveValue(original.priority);
  expect(screen.getByLabelText(/Solução Aplicada/)).toHaveValue(
    original.solutionApplied ?? ''
  );
  expect(saved.history.slice(original.history.length)).toHaveLength(1);
});

it('conclui uma ocorrência em atendimento e registra uma única transição', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[0], responsableId: 'admin-001' };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
  const view = renderApp(`/admin/occurrences/${original.id}/attendance`);
  await user.selectOptions(screen.getByLabelText(/Status/), 'concluido');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  const saved = OccurrenceStorage.load()!.find(
    (item) => item.id === original.id
  )!;
  expect(saved.history).toHaveLength(original.history.length + 1);
  expect(saved.history.at(-1)).toMatchObject({
    type: 'status_changed',
    description: 'Ocorrência concluída',
    metadata: { previousStatus: 'em_atendimento', newStatus: 'concluido' },
  });
  expect(screen.getByLabelText(/Status/)).toBeDisabled();
  expect(screen.getByLabelText('Solução Aplicada')).toBeDisabled();
  view.unmount();
  renderApp(`/admin/occurrences/${original.id}/attendance`);
  expect(screen.getByLabelText(/Status/)).toHaveValue('concluido');
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
    original.solutionApplied
  );
  expect(
    screen.queryByRole('button', { name: 'Salvar Alterações' })
  ).not.toBeInTheDocument();
});

it.each(['occ-003', 'occ-004'])(
  'exibe ocorrência final %s sem permitir alterações',
  (id) => {
    renderApp(`/admin/occurrences/${id}/attendance`);
    expect(screen.getByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByLabelText('Responsável')).toBeDisabled();
    expect(screen.getByLabelText('Prioridade')).toBeDisabled();
    expect(screen.getByLabelText(/Status/)).toBeDisabled();
    expect(screen.getByLabelText('Solução Aplicada')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Salvar Alterações' })
    ).not.toBeInTheDocument();
    if (id === 'occ-004') {
      expect(screen.getByLabelText(/Motivo do Cancelamento/)).toHaveValue(
        'Problema resolvido pelo próprio usuário'
      );
    }
  }
);

it('informa falha de gravação sem alterar os dados nem descartar o formulário', async () => {
  const original = JSON.stringify(mockInitialOccurrences);
  localStorage.setItem('resolve-ai-occurrences', original);
  const user = userEvent.setup();
  renderApp('/admin/occurrences/occ-002/attendance');
  await user.selectOptions(screen.getByLabelText('Responsável'), 'admin-001');
  await user.type(
    screen.getByLabelText('Solução Aplicada'),
    'Reparo necessário'
  );
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'alta');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Sem espaço');
  });
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Sem espaço');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
    'Reparo necessário'
  );
  expect(screen.getByLabelText('Prioridade')).toHaveValue('alta');
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(original);
});

it('mantém indicadores do dashboard e relatórios consistentes após alteração', async () => {
  const user = userEvent.setup();
  renderApp('/admin/occurrences/occ-002/attendance');
  await user.selectOptions(screen.getByLabelText('Responsável'), 'admin-001');
  await user.selectOptions(screen.getByLabelText(/Status/), 'em_atendimento');
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  await user.click(screen.getByRole('link', { name: /Visão geral/i }));
  const stat = screen.getByRole('heading', {
    name: 'Em andamento',
  }).parentElement!;
  expect(stat).toHaveTextContent('2');
  expect(
    screen.getByRole('heading', { name: 'Abertas' }).parentElement
  ).toHaveTextContent('0');
  expect(
    screen.getByRole('heading', { name: 'Total' }).parentElement
  ).toHaveTextContent('4');
  await user.click(screen.getByRole('button', { name: 'Ver Relatórios' }));
  const reportRow = screen.getByText('Em Atendimento:').parentElement!;
  expect(reportRow).toHaveTextContent('2');
  expect(
    screen.getByText('Total de Ocorrências:').parentElement
  ).toHaveTextContent('4');
  expect(
    screen.getByText('Taxa de Conclusão:').parentElement
  ).toHaveTextContent('25%');
});

it('mostra as duas ocorrências mais recentes e seus dados no dashboard', () => {
  const first = {
    ...mockInitialOccurrences[0],
    createdAt: new Date('2024-01-03T00:00:00Z'),
  };
  const second = {
    ...mockInitialOccurrences[1],
    createdAt: new Date('2024-01-02T00:00:00Z'),
  };
  const older = {
    ...mockInitialOccurrences[2],
    createdAt: new Date('2024-01-01T00:00:00Z'),
  };
  localStorage.setItem(
    'resolve-ai-occurrences',
    JSON.stringify([older, second, first])
  );
  renderApp('/admin/dashboard');
  const recent = screen.getByRole('region', { name: 'Ocorrências recentes' });
  const cards = within(recent).getAllByRole('article');
  expect(cards).toHaveLength(2);
  expect(cards[0]).toHaveTextContent(first.title);
  expect(cards[0]).toHaveTextContent(`#${first.id}`);
  expect(cards[0]).toHaveTextContent('Prioridade alta');
  expect(cards[0]).toHaveTextContent('Em atendimento');
  expect(cards[1]).toHaveTextContent(second.title);
  expect(within(recent).queryByText(older.title)).not.toBeInTheDocument();
});

it('apresenta estado vazio no dashboard quando não há ocorrências', () => {
  localStorage.setItem('resolve-ai-occurrences', '[]');
  renderApp('/admin/dashboard');
  expect(
    screen.getByText('Nenhuma ocorrência registrada.')
  ).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: 'Total' }).parentElement
  ).toHaveTextContent('0');
});

it('calcula média apenas com notas disponíveis, incluindo avaliações legadas', () => {
  const records = [
    { ...mockInitialOccurrences[2], evaluated: false, rating: 4 },
    { ...mockInitialOccurrences[0], evaluated: true, rating: undefined },
  ];
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
  renderApp('/admin/reports');
  expect(
    screen.getByText('Avaliações Registradas:').parentElement
  ).toHaveTextContent('2');
  expect(
    screen.getByText('Média de Avaliação:').parentElement
  ).toHaveTextContent('4.0 / 5.0');
  expect(screen.queryByText('undefined★')).not.toBeInTheDocument();
  const table = screen.getByRole('table');
  const rows = within(table).getAllByRole('row');
  expect(rows[1]).toHaveTextContent(
    mockInitialOccurrences[0].title.substring(0, 30)
  );
});

it('permite apenas o próximo status ou cancelamento para uma ocorrência pendente', () => {
  const pending = { ...mockInitialOccurrences[1], status: 'analise_pendente' };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([pending]));
  renderApp(`/admin/occurrences/${pending.id}/attendance`);
  const status = screen.getByLabelText(/Status/);
  expect(status).toHaveValue('analise_pendente');
  expect(
    within(status)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['analise_pendente', 'em_analise', 'cancelado']);
});

it('informa quando o atendimento não existe', () => {
  renderApp('/admin/occurrences/inexistente/attendance');
  expect(
    screen.getByRole('heading', { name: 'Ocorrência não encontrada' })
  ).toBeInTheDocument();
});
