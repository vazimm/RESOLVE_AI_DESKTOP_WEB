import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  manager,
  occurrence,
  page,
  renderApp,
  requester,
} from '@/test/mocks/api';

it.each([
  ['/app/history', requester, 'GET /occurrences', 'concluido'],
  [
    '/admin/occurrences',
    manager,
    'GET /admin/occurrences/mine',
    'em_atendimento',
  ],
  [
    '/admin/occurrences/finished',
    manager,
    'GET /admin/occurrences/finished',
    'cancelado',
  ],
])('envia e limpa os filtros em %s', async (path, account, route, status) => {
  const user = userEvent.setup();
  const requests = await renderApp(path, account, {
    [route]: page([occurrence()], 3),
  });
  await user.click(await screen.findByRole('button', { name: 'Próxima' }));
  await waitFor(() =>
    expect(requests.at(-1)?.params).toEqual({ page: 2, pageSize: 5 })
  );

  await user.type(screen.getByLabelText('Buscar ocorrência:'), ' cozinha ');
  await user.selectOptions(
    screen.getByLabelText('Filtrar por Status:'),
    status
  );
  await user.selectOptions(screen.getByLabelText('Prioridade:'), 'alta');
  await user.selectOptions(screen.getByLabelText('Período:'), '30');
  await waitFor(() =>
    expect(requests.at(-1)?.params).toEqual({
      page: 1,
      pageSize: 5,
      search: 'cozinha',
      status,
      priority: 'alta',
      period: '30',
    })
  );

  await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Buscar ocorrência:')).toHaveValue('')
  );
  expect(screen.getByLabelText('Prioridade:')).toHaveValue('');
});

it('faz uma única busca depois que a pessoa termina de digitar', async () => {
  const user = userEvent.setup();
  const requests = await renderApp('/app/history', requester, {
    'GET /occurrences': page([occurrence()]),
  });
  await screen.findByText('Vazamento na cozinha');
  await user.type(screen.getByLabelText('Buscar ocorrência:'), 'cozinha');
  await waitFor(() =>
    expect(requests.at(-1)?.params).toMatchObject({ search: 'cozinha' })
  );
  expect(requests.filter(({ params }) => params?.search)).toHaveLength(1);
});

it('não oferece filtro por status na fila de revisão', async () => {
  const requests = await renderApp(
    '/admin/occurrences/review?status=concluido',
    manager,
    { 'GET /admin/occurrences/review': page([occurrence()]) }
  );
  await screen.findByText('Vazamento na cozinha');
  expect(screen.queryByLabelText('Filtrar por Status:')).toBeNull();
  expect(requests.at(-1)?.params).toEqual({ page: 1, pageSize: 5 });
});
