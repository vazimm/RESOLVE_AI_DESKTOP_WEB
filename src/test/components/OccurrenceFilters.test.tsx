import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  AuthProvider,
  OccurrenceProvider,
  ProtectedRoute,
} from '@/app/providers';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import History from '@/features/occurrences/pages/History';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { UserStorage } from '@/utils/userStorage';
import { mockUsers } from '@/test/mocks/users';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it.each([3, 7, 15, 30, 90])(
  'inclui limites e exclui datas futuras em %s dias',
  (days) => {
    const now = new Date('2026-03-15T12:00:00.000Z').getTime();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const start = now - days * 24 * 60 * 60 * 1000;
    const base = mockInitialOccurrences[0];
    const records = [
      { ...base, id: 1, createdAt: new Date(start - 1) },
      { ...base, id: 2, createdAt: new Date(start) },
      { ...base, id: 3, createdAt: new Date(now) },
      { ...base, id: 4, createdAt: new Date(now + 1) },
    ];
    const filters = {
      search: '',
      status: '',
      priority: '',
      period: { days: String(days) },
    };
    expect(
      filterOccurrences(records, filters).map((record) => record.id)
    ).toEqual([2, 3]);
    jest.spyOn(Date, 'now').mockReturnValue(now + 1);
    expect(
      filterOccurrences(records, filters).map((record) => record.id)
    ).toEqual([3, 4]);
  }
);

it('encontra categoria pelo identificador e rótulo', () => {
  const record = { ...mockInitialOccurrences[0], category: 'outros' };
  for (const search of ['outros', 'Outro']) {
    expect(
      filterOccurrences([record], {
        search,
        status: '',
        priority: '',
        period: { days: '' },
      })
    ).toHaveLength(1);
  }
});

it('distribui os mocks entre os períodos disponíveis com histórico cronológico', () => {
  jest
    .spyOn(Date, 'now')
    .mockReturnValue(
      mockInitialOccurrences[0].createdAt.getTime() + 2 * 86400000
    );
  for (const [days, ids] of [
    [7, [1]],
    [30, [1, 2]],
    [90, [1, 2, 3]],
  ] as const) {
    const filters = {
      search: '',
      status: '',
      priority: '',
      period: { days: String(days) },
    };
    expect(
      filterOccurrences(mockInitialOccurrences, filters).map(
        (occurrence) => occurrence.id
      )
    ).toEqual(ids);
  }
  for (const occurrence of mockInitialOccurrences) {
    expect(occurrence.history[0].timestamp.getTime()).toBe(
      occurrence.createdAt.getTime()
    );
    expect(
      occurrence.history.every(
        (event, index, history) =>
          index === 0 ||
          history[index - 1].timestamp.getTime() <= event.timestamp.getTime()
      )
    ).toBe(true);
  }
});

it.each([
  ['user', '/app/history'],
  ['admin', '/admin/occurrences'],
] as const)(
  'combina e limpa filtros para %s sem alterar o acesso',
  async (role, path) => {
    const now = Date.now();
    const base = {
      ...mockInitialOccurrences[0],
      status: 'em_analise' as const,
      priority: 'alta' as const,
      createdAt: new Date(now - 24 * 60 * 60 * 1000),
      history: [],
    };
    const records = [
      { ...base, id: 1, title: 'Alvo principal' },
      { ...base, id: 2, title: 'Outro registro' },
      {
        ...base,
        id: 3,
        title: 'Alvo outro status',
        status: 'concluido' as const,
      },
      {
        ...base,
        id: 4,
        title: 'Alvo antigo',
        createdAt: new Date(now - 60 * 24 * 60 * 60 * 1000),
      },
      {
        ...base,
        id: 5,
        title: 'Alvo baixa prioridade',
        priority: 'baixa' as const,
      },
      {
        ...base,
        id: 6,
        title: 'Alvo outro usuário',
        createdById: 5,
      },
    ];
    UserStorage.saveUsers([
      { ...mockUsers[0], id: 5, email: 'outro@example.com' },
    ]);
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
    localStorage.setItem(
      'resolve-ai-auth-user',
      JSON.stringify(role === 'user' ? mockUsers[0].id : mockUsers[1].id)
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <OccurrenceProvider>
            <Routes>
              <Route
                path="/app/history"
                element={
                  <ProtectedRoute requiredRole="user">
                    <History />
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
                path="/app/occurrences/:id"
                element={<p>Detalhes selecionados</p>}
              />
              <Route
                path="/admin/occurrences/:id/attendance"
                element={<p>Atendimento selecionado</p>}
              />
            </Routes>
          </OccurrenceProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Alvo outro usuário') !== null).toBe(
      role === 'admin'
    );
    await user.type(screen.getByLabelText('Buscar ocorrência:'), '  ALVO  ');
    expect(screen.queryByText('Outro registro')).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText('Filtrar por Status:'),
      'em_analise'
    );
    expect(screen.queryByText('Alvo outro status')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Período:'), '30');
    expect(screen.queryByText('Alvo antigo')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Prioridade:'), 'alta');
    expect(screen.queryByText('Alvo baixa prioridade')).not.toBeInTheDocument();
    expect(screen.getByText('Alvo principal')).toBeInTheDocument();
    expect(screen.queryByText('Alvo outro usuário') !== null).toBe(
      role === 'admin'
    );

    await user.selectOptions(screen.getByLabelText('Prioridade:'), 'critica');
    expect(
      screen.getByText('Nenhuma ocorrência encontrada')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByLabelText('Buscar ocorrência:')).toHaveValue('');
    expect(screen.getByLabelText('Filtrar por Status:')).toHaveValue('');
    expect(screen.getByLabelText('Período:')).toHaveValue('');
    expect(screen.getByLabelText('Prioridade:')).toHaveValue('');
    expect(screen.getByText('Outro registro')).toBeInTheDocument();
    expect(screen.queryByText('Alvo outro usuário') !== null).toBe(
      role === 'admin'
    );
    await user.selectOptions(screen.getByLabelText('Período:'), '7');
    expect(screen.queryByText('Alvo antigo')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Período:'), '90');
    expect(screen.getByText('Alvo antigo')).toBeInTheDocument();

    const item = screen
      .getByText('Alvo principal')
      .closest<HTMLElement>(role === 'admin' ? 'tr' : '.card')!;
    await user.click(
      within(item).getByRole('button', {
        name:
          role === 'admin'
            ? 'Abrir atendimento'
            : 'Visualizar detalhes da ocorrência',
      })
    );
    expect(
      screen.getByText(
        role === 'admin' ? 'Atendimento selecionado' : 'Detalhes selecionados'
      )
    ).toBeInTheDocument();
  }
);

it.each(['title', 'description', 'category', 'location'] as const)(
  'pesquisa sem diferenciar maiúsculas no campo %s',
  (field) => {
    const occurrence = { ...mockInitialOccurrences[0], [field]: 'EncontrÁvel' };
    const filters = {
      search: '  encontrável ',
      status: '',
      priority: '',
      period: { days: '' },
    };
    expect(filterOccurrences([occurrence], filters)).toEqual([occurrence]);
  }
);
