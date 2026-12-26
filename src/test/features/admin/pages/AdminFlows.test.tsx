import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import AttendanceForm from '@/features/admin/pages/AttendanceForm';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import FinishedOccurrences from '@/features/admin/pages/FinishedOccurrences';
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
  id: 3,
  name: 'Outro Admin',
  email: 'outro@example.com',
};

beforeEach(() => {
  localStorage.clear();
  UserStorage.saveUsers([
    otherAdmin,
    { ...mockUsers[0], id: 4, email: 'outro-user@example.com' },
  ]);
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1].id));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  localStorage.clear();
});

it('permite retornar ao dashboard pela ação Home dos relatórios', async () => {
  const user = userEvent.setup();
  renderApp('/admin/reports');
  await user.click(screen.getByRole('button', { name: 'Home' }));
  expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
});

it('preserva os filtros ao voltar do atendimento', async () => {
  const occurrence = {
    ...mockInitialOccurrences[0],
    responsableId: mockUsers[1].id,
  };
  OccurrenceStorage.save([occurrence]);
  const user = userEvent.setup();
  renderApp('/admin/occurrences');
  await user.type(
    screen.getByLabelText('Buscar ocorrência:'),
    occurrence.title
  );
  await user.click(screen.getByRole('button', { name: 'Abrir atendimento' }));
  await user.click(screen.getByRole('button', { name: /voltar/i }));
  expect(screen.getByLabelText('Buscar ocorrência:')).toHaveValue(
    occurrence.title
  );
  expect(screen.getByText(occurrence.title)).toBeInTheDocument();
});

it('aplica a variante visual de cada status na listagem administrativa', () => {
  const pending = {
    ...mockInitialOccurrences[1],
    id: 99,
    title: 'Ocorrência pendente',
    status: 'analise_pendente' as const,
    history: [],
  };
  const records = [...mockInitialOccurrences, pending].map((occurrence) => ({
    ...occurrence,
    responsableId: mockUsers[1].id,
  }));
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
  for (const [path, final] of [
    ['/admin/occurrences', false],
    ['/admin/occurrences/finished', true],
  ] as const) {
    const view = renderApp(path);
    for (const occurrence of records.filter(
      (item) =>
        (item.status === 'concluido' || item.status === 'cancelado') === final
    )) {
      const row = screen.getByText(occurrence.title).closest('tr')!;
      const badge = within(row).getByText(statusLabels[occurrence.status]);
      expect(badge).toHaveClass(
        'status-badge',
        `status-badge--${occurrence.status}`
      );
      expect(badge.style.backgroundColor).toBe('');
    }
    view.unmount();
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
  const original = { ...mockInitialOccurrences[1], responsableId: 2 };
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
    screen.getByRole('heading', { name: `Atendimento OCC-${original.id}` })
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Prioridade')).toHaveValue(original.priority);
  expect(screen.getByLabelText('Prioridade')).toBeEnabled();
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_analise');
  expect(
    within(screen.getByLabelText(/Status/))
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['em_analise', 'em_atendimento', 'cancelado']);
  await user.selectOptions(screen.getByLabelText('Responsável'), '2');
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
    responsableId: 2,
    status: 'em_atendimento',
    solutionApplied: 'Troca da luminária',
  });
  const events = updated.history.slice(original.history.length);
  expect(events.map((event) => event.type)).toEqual([
    'status_changed',
    'solution_updated',
  ]);
  expect(
    events.every(
      (event) =>
        event.authorId === mockUsers[1].id && event.timestamp instanceof Date
    )
  ).toBe(true);
  expect(events[0].metadata).toMatchObject({
    previousStatus: 'em_analise',
    newStatus: 'em_atendimento',
  });
  expect(events[1].metadata).toMatchObject({
    newSolution: 'Troca da luminária',
  });
  expect(OccurrenceStorage.load()![0]).toEqual(mockInitialOccurrences[0]);

  jest.useFakeTimers();
  act(() => {
    jest.advanceTimersByTime(2500);
  });
  jest.useRealTimers();
  expect(
    screen.getByRole('heading', { name: `Atendimento OCC-${original.id}` })
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent('Nenhuma alteração');
  expect(
    OccurrenceStorage.load()!.find((item) => item.id === original.id)!.history
  ).toHaveLength(updated.history.length);

  await user.selectOptions(screen.getByLabelText('Responsável'), '3');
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
    previousAssigneeId: 2,
    newAssigneeId: 3,
  });
  expect(cleared.history.at(-1)?.metadata).toMatchObject({
    previousSolution: 'Troca da luminária',
    newSolution: '',
  });
  view.unmount();

  UserStorage.saveSession(otherAdmin);
  const refreshed = renderApp(`/admin/occurrences/${original.id}/attendance`);
  expect(screen.getByLabelText('Responsável')).toHaveValue('3');
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue('');
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_atendimento');
  await user.click(screen.getByRole('button', { name: /Voltar/ }));
  expect(
    screen.getByRole('heading', { name: 'Minhas ocorrências administrativas' })
  ).toBeInTheDocument();
  refreshed.unmount();

  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0].id));
  renderApp(`/app/occurrences/${original.id}`);
  expect(screen.getByText('Ocorrência em atendimento')).toBeInTheDocument();
  expect(
    screen.getByText(/Responsável alterado de Maria Santos para Outro Admin/)
  ).toBeInTheDocument();
  expect(screen.getByText(/Antes: Troca da luminária/)).toBeInTheDocument();
});

it('lista apenas ADMINs e mantém os dados ao exigir seleção explícita', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[1], responsableId: null };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
  const denied = renderApp('/admin/occurrences/2/attendance');
  expect(
    screen.getByRole('heading', { name: 'Acesso negado' })
  ).toBeInTheDocument();
  denied.unmount();
  const assigned = { ...original, responsableId: 2 };
  OccurrenceStorage.save([assigned]);
  renderApp('/admin/occurrences/2/attendance');
  const responsible = screen.getByLabelText('Responsável');
  expect(responsible).toHaveValue('2');
  expect(
    within(responsible)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['', '2', '3']);
  await user.selectOptions(screen.getByLabelText(/Status/), 'em_atendimento');
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'alta');
  await user.type(
    screen.getByLabelText('Solução Aplicada'),
    'Reparo necessário'
  );
  await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
  expect(screen.getByRole('status')).toHaveTextContent('Atendimento salvo');
  expect(screen.getByLabelText(/Status/)).toHaveValue('em_atendimento');
  expect(screen.getByLabelText('Prioridade')).toHaveValue('alta');
  expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
    'Reparo necessário'
  );
  expect(OccurrenceStorage.load()![0].responsableId).toBe(2);
});

it('altera a prioridade, preserva o histórico e apresenta a mudança ao usuário', async () => {
  const user = userEvent.setup();
  const original = { ...mockInitialOccurrences[1], responsableId: 2 };
  localStorage.setItem('resolve-ai-occurrences', JSON.stringify([original]));
  const view = renderApp(`/admin/occurrences/${original.id}/attendance`);
  const priority = screen.getByLabelText('Prioridade');
  expect(
    within(priority)
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
  ).toEqual(['', 'baixa', 'media', 'alta', 'critica']);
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
    authorId: mockUsers[1].id,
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
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0].id));
  renderApp(`/app/occurrences/${original.id}`);
  const priorityEvent = screen.getByText('Média → Crítica').closest('li')!;
  expect(priorityEvent).toHaveTextContent('Alteração de prioridade');
  expect(priorityEvent).toHaveTextContent('[ADMIN] Maria Santos');
});

it('exibe no histórico do usuário as quatro alterações salvas juntas pelo administrador', async () => {
  const user = userEvent.setup();
  const original = mockInitialOccurrences[0];
  const view = renderApp(`/admin/occurrences/${original.id}/attendance`);
  await user.selectOptions(screen.getByLabelText('Responsável'), '3');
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
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0].id));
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
  const view = renderApp('/admin/occurrences/2/attendance');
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
  const saved = OccurrenceStorage.load()!.find((item) => item.id === 2)!;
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
  renderApp('/admin/occurrences/2/attendance');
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
  const original = { ...mockInitialOccurrences[0], responsableId: 2 };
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

it.each([3, 4])('exibe ocorrência final %s sem permitir alterações', (id) => {
  const occurrence = mockInitialOccurrences.find((item) => item.id === id)!;
  OccurrenceStorage.save([{ ...occurrence, responsableId: mockUsers[1].id }]);
  renderApp(`/admin/occurrences/${id}/attendance`);
  expect(screen.getByText(/somente leitura/)).toBeInTheDocument();
  expect(screen.getByLabelText('Responsável')).toBeDisabled();
  expect(screen.getByLabelText('Prioridade')).toBeDisabled();
  expect(screen.getByLabelText(/Status/)).toBeDisabled();
  expect(screen.getByLabelText('Solução Aplicada')).toBeDisabled();
  expect(
    screen.queryByRole('button', { name: 'Salvar Alterações' })
  ).not.toBeInTheDocument();
  if (id === 4) {
    expect(screen.getByLabelText(/Motivo do Cancelamento/)).toHaveValue(
      'Problema resolvido pelo próprio usuário'
    );
  }
});

it('informa falha de gravação sem alterar os dados nem descartar o formulário', async () => {
  const original = JSON.stringify(mockInitialOccurrences);
  localStorage.setItem('resolve-ai-occurrences', original);
  const user = userEvent.setup();
  renderApp('/admin/occurrences/2/attendance');
  await user.selectOptions(screen.getByLabelText('Responsável'), '2');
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
  renderApp('/admin/occurrences/2/attendance');
  await user.selectOptions(screen.getByLabelText('Responsável'), '2');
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
  expect(cards[0]).toHaveTextContent(`OCC-${first.id}`);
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

describe('conversa no atendimento', () => {
  const occurrence = {
    ...mockInitialOccurrences[0],
    photoDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    history: [
      ...mockInitialOccurrences[0].history,
      {
        id: 900,
        occurrenceId: mockInitialOccurrences[0].id,
        type: 'comment_added' as const,
        timestamp: new Date(),
        authorId: mockUsers[0].id,
        authorSnapshot: { name: mockUsers[0].name, role: mockUsers[0].role },
        description: '[USER] O vazamento piorou hoje',
        metadata: { comment: 'O vazamento piorou hoje' },
      },
    ],
  };
  const path = `/admin/occurrences/${occurrence.id}/attendance`;

  it('mostra ao responsável os dados da solicitação e os comentários do usuário', () => {
    OccurrenceStorage.save([occurrence]);
    renderApp(path);
    expect(screen.getByText('Categoria: Hidráulica')).toBeInTheDocument();
    expect(
      screen.getByText(`Localização: ${occurrence.location}`)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Foto da ocorrência' })
    ).toHaveAttribute('src', occurrence.photoDataUrl);
    expect(
      screen.getByText('[USER] O vazamento piorou hoje')
    ).toBeInTheDocument();
  });

  it('permite responder sem perder o formulário e mostra a resposta ao usuário', async () => {
    OccurrenceStorage.save([occurrence]);
    const user = userEvent.setup();
    const view = renderApp(path);
    await user.clear(screen.getByLabelText('Solução Aplicada'));
    await user.type(
      screen.getByLabelText('Solução Aplicada'),
      'Ainda não salva'
    );
    await user.type(
      screen.getByLabelText('Adicionar comentário'),
      'Equipe a caminho'
    );
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(
      await screen.findByText('[ADMIN] Equipe a caminho')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Adicionar comentário')).toHaveValue('');
    expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
      'Ainda não salva'
    );
    expect(OccurrenceStorage.load()![0].solutionApplied).toBe(
      occurrence.solutionApplied
    );
    view.unmount();

    UserStorage.saveSession(mockUsers[0]);
    renderApp(`/app/occurrences/${occurrence.id}`);
    expect(screen.getByText('[ADMIN] Equipe a caminho')).toBeInTheDocument();
  });

  it('mantém a conversa visível, sem permitir comentar, após a conclusão', () => {
    OccurrenceStorage.save([{ ...occurrence, status: 'concluido' }]);
    renderApp(path);
    expect(
      screen.getByText('[USER] O vazamento piorou hoje')
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Adicionar comentário')
    ).not.toBeInTheDocument();
  });
});
