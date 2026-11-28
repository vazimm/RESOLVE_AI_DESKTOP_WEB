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
import { mockUsers } from '@/test/mocks/users';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it.each([7, 30, 90])(
  'inclui limites e exclui datas futuras em %s dias',
  (days) => {
    const now = new Date('2026-03-15T12:00:00.000Z').getTime();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const start = now - days * 24 * 60 * 60 * 1000;
    const base = mockInitialOccurrences[0];
    const records = [
      { ...base, id: 'antes', createdAt: new Date(start - 1) },
      { ...base, id: 'limite', createdAt: new Date(start) },
      { ...base, id: 'agora', createdAt: new Date(now) },
      { ...base, id: 'futuro', createdAt: new Date(now + 1) },
    ];
    const filters = {
      search: '',
      status: '',
      priority: '',
      period: { days: String(days) },
    };
    expect(
      filterOccurrences(records, filters).map((record) => record.id)
    ).toEqual(['limite', 'agora']);
    jest.spyOn(Date, 'now').mockReturnValue(now + 1);
    expect(
      filterOccurrences(records, filters).map((record) => record.id)
    ).toEqual(['agora', 'futuro']);
  }
);

it('encontra categoria legada pelo identificador canônico e rótulo', () => {
  const record = { ...mockInitialOccurrences[0], category: 'outro' };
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
  for (const [days, ids] of [
    [7, ['occ-001']],
    [30, ['occ-001', 'occ-002']],
    [90, ['occ-001', 'occ-002', 'occ-003']],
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
      { ...base, id: 'target', title: 'Alvo principal' },
      { ...base, id: 'wrong-search', title: 'Outro registro' },
      {
        ...base,
        id: 'wrong-status',
        title: 'Alvo outro status',
        status: 'concluido' as const,
      },
      {
        ...base,
        id: 'wrong-period',
        title: 'Alvo antigo',
        createdAt: new Date(now - 60 * 24 * 60 * 60 * 1000),
      },
      {
        ...base,
        id: 'wrong-priority',
        title: 'Alvo baixa prioridade',
        priority: 'baixa' as const,
      },
      {
        ...base,
        id: 'other-user',
        title: 'Alvo outro usuário',
        createdBy: { ...mockUsers[0], id: 'outro-usuario' },
      },
    ];
    localStorage.setItem('resolve-ai-occurrences', JSON.stringify(records));
    localStorage.setItem(
      'resolve-ai-auth-user',
      JSON.stringify(role === 'user' ? mockUsers[0] : mockUsers[1])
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

it.each(['id', 'title', 'description', 'category', 'location'] as const)(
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
