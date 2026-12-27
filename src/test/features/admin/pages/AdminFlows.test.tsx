import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  assignedEvent,
  createdEvent,
  failure,
  historyEvent,
  manager,
  occurrence,
  page,
  renderApp,
  type ApiRequest,
} from '@/test/mocks/api';

const otherManager = { ...manager, id: 9, name: 'Outro Gestor' };

describe('painel e relatórios', () => {
  const statistics = {
    total: 12,
    open: 5,
    byStatus: {
      analise_pendente: 3,
      em_analise: 2,
      em_atendimento: 1,
      concluido: 4,
      cancelado: 2,
    },
    byPriority: { baixa: 1, media: 2, alta: 3, critica: 4 },
    evaluated: 2,
    completionRate: 33,
    averageRating: '4.5',
  };
  const routes = {
    'GET /admin/statistics': statistics,
    'GET /admin/occurrences': page([occurrence({ priority: 'media' })]),
  };

  it('mostra os indicadores e as ocorrências recentes no painel', async () => {
    const requests = await renderApp('/admin/dashboard', manager, routes);
    expect(await screen.findByText('Vazamento na cozinha')).toBeInTheDocument();
    const open = screen.getByRole('heading', {
      name: 'Abertas',
    }).parentElement!;
    expect(within(open).getByText('5')).toBeInTheDocument();
    expect(open).toHaveTextContent('Análise pendente: 3 · Em análise: 2');
    expect(
      requests.find(({ route }) => route === 'GET /admin/occurrences')?.params
    ).toEqual({ pageSize: 3 });
  });

  it('mostra o resumo dos relatórios e volta ao painel', async () => {
    const user = userEvent.setup();
    await renderApp('/admin/reports', manager, routes);
    const row = (await screen.findByText('OCC-1')).closest('tr')!;
    expect(within(row).getByText('Média')).toBeInTheDocument();
    expect(screen.getByText(/4\.5/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Home' }));
    expect(
      await screen.findByRole('heading', { name: 'Visão geral' })
    ).toBeInTheDocument();
  });

  it('informa quando os indicadores não podem ser carregados', async () => {
    await renderApp('/admin/dashboard', manager, {
      ...routes,
      'GET /admin/statistics': failure(500),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O servidor não conseguiu atender'
    );
  });
});

describe('atendimento', () => {
  const path = '/admin/occurrences/1/attendance?priority=alta';
  const current = occurrence({
    status: 'em_analise',
    priority: 'alta',
    responsableId: manager.id,
    version: 4,
  });
  const routes = {
    'GET /occurrences/1': current,
    'GET /occurrences/1/history': [createdEvent, assignedEvent],
    'GET /admin/assignable-users': [manager, otherManager],
    'GET /admin/occurrences/mine': page([current]),
  };
  const save = { name: 'Salvar Alterações' };
  const patches = (requests: ApiRequest[]) =>
    requests
      .filter(({ route }) => route === 'PATCH /occurrences/1/attendance')
      .map(({ body }) => body);

  it('envia só o que mudou, junto com a versão da ocorrência', async () => {
    const user = userEvent.setup();
    let saved = current;
    const requests = await renderApp(path, manager, {
      ...routes,
      'GET /occurrences/1': () => saved,
      'PATCH /occurrences/1/attendance': () => {
        saved = {
          ...current,
          status: 'em_atendimento',
          solutionApplied: 'Peça trocada',
          version: 5,
        };
        return {};
      },
    });
    await user.selectOptions(
      await screen.findByLabelText('Status *'),
      'em_atendimento'
    );
    await user.type(screen.getByLabelText('Solução Aplicada'), 'Peça trocada');
    await user.click(screen.getByRole('button', save));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Atendimento salvo com sucesso!'
    );
    expect(screen.getByLabelText('Status *')).toHaveValue('em_atendimento');
    expect(patches(requests)).toEqual([
      {
        version: 4,
        status: 'em_atendimento',
        solutionApplied: 'Peça trocada',
      },
    ]);

    await user.click(screen.getByRole('button', save));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Nenhuma alteração foi feita'
    );
    expect(patches(requests)).toHaveLength(1);
  });

  it('avisa e mostra os dados atuais quando outra pessoa alterou antes', async () => {
    const user = userEvent.setup();
    let saved = current;
    await renderApp(path, manager, {
      ...routes,
      'GET /occurrences/1': () => saved,
      'PATCH /occurrences/1/attendance': () => {
        saved = { ...current, priority: 'critica', version: 5 };
        return failure(409, 'A ocorrência foi modificada por outra operação.');
      },
    });
    await user.selectOptions(
      await screen.findByLabelText('Prioridade'),
      'baixa'
    );
    await user.click(screen.getByRole('button', save));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A ocorrência foi modificada por outra operação.'
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Prioridade')).toHaveValue('critica')
    );
  });

  it('mantém o que foi digitado quando falta conexão', async () => {
    const user = userEvent.setup();
    await renderApp(path, manager, {
      ...routes,
      'PATCH /occurrences/1/attendance': failure(),
    });
    await user.type(
      await screen.findByLabelText('Solução Aplicada'),
      'Peça trocada'
    );
    await user.click(screen.getByRole('button', save));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível conectar ao servidor'
    );
    expect(screen.getByLabelText('Solução Aplicada')).toHaveValue(
      'Peça trocada'
    );
    await waitFor(() => expect(screen.getByRole('button', save)).toBeEnabled());
  });

  it('transfere o atendimento e volta para a lista com os filtros', async () => {
    const user = userEvent.setup();
    const requests = await renderApp(path, manager, {
      ...routes,
      'PATCH /occurrences/1/attendance': {},
    });
    await screen.findByRole('option', { name: 'Outro Gestor' });
    await user.selectOptions(screen.getByLabelText('Responsável'), '9');
    await user.click(screen.getByRole('button', save));
    await waitFor(() =>
      expect(window.location.pathname).toBe('/admin/occurrences')
    );
    expect(window.location.search).toBe('?priority=alta');
    expect(patches(requests)).toEqual([{ version: 4, responsable: 9 }]);
  });

  it('exige o motivo e envia somente o cancelamento', async () => {
    const user = userEvent.setup();
    const requests = await renderApp(path, manager, {
      ...routes,
      'PATCH /occurrences/1/attendance': {},
    });
    await user.selectOptions(
      await screen.findByLabelText('Prioridade'),
      'baixa'
    );
    await user.selectOptions(screen.getByLabelText('Status *'), 'cancelado');
    const reason = screen.getByLabelText('Motivo do Cancelamento *');
    await user.type(reason, '   ');
    await user.click(screen.getByRole('button', save));
    expect(screen.getByRole('alert')).toHaveTextContent('Motivo é obrigatório');

    await user.type(reason, 'Registro repetido');
    await user.click(screen.getByRole('button', save));
    await waitFor(() =>
      expect(patches(requests)).toEqual([
        {
          version: 4,
          status: 'cancelado',
          cancellationReason: 'Registro repetido',
        },
      ])
    );
  });

  it('mostra um atendimento finalizado somente para leitura', async () => {
    await renderApp(path, manager, {
      ...routes,
      'GET /occurrences/1': { ...current, status: 'cancelado' },
      'GET /occurrences/1/history': [
        createdEvent,
        historyEvent('status_changed', {
          previousStatus: 'em_analise',
          newStatus: 'cancelado',
          reason: 'Registro repetido',
        }),
      ],
    });
    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByLabelText('Motivo do Cancelamento *')).toHaveValue(
      'Registro repetido'
    );
    expect(screen.queryByRole('button', save)).toBeNull();
  });

  it('informa quando o atendimento não está disponível para o gestor', async () => {
    await renderApp(path, manager, {
      ...routes,
      'GET /occurrences/1': failure(404, 'Ocorrência não encontrada.'),
    });
    expect(
      await screen.findByRole('heading', { name: 'Ocorrência não encontrada' })
    ).toBeInTheDocument();
  });
});
