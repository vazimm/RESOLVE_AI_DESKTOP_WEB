import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createdEvent,
  failure,
  manager,
  occurrence,
  page,
  renderApp,
} from '@/test/mocks/api';

const path = '/admin/occurrences/review/1?search=cozinha';
const routes = {
  'GET /occurrences/1': occurrence(),
  'GET /occurrences/1/history': [createdEvent],
  'GET /admin/occurrences/review': page([occurrence()]),
};
const assume = { name: 'Confirmar e assumir ocorrência' };
const cancel = { name: 'Cancelar ocorrência' };

it('mostra quem abriu cada ocorrência da fila', async () => {
  await renderApp('/admin/occurrences/review', manager, {
    'GET /admin/occurrences/review': page([
      occurrence({ createdBy: { name: 'João Silva' } }),
      occurrence({ id: 2, createdById: 12 }),
    ]),
  });
  expect(await screen.findByText('João Silva')).toBeInTheDocument();
  expect(screen.getByText('Usuário 12')).toBeInTheDocument();
});

it('exige a prioridade para assumir e volta para a fila com os filtros', async () => {
  const user = userEvent.setup();
  const requests = await renderApp(path, manager, {
    ...routes,
    'POST /occurrences/1/assumption': {},
  });
  await user.click(await screen.findByRole('button', assume));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Selecione uma prioridade válida.'
  );
  await user.selectOptions(screen.getByLabelText('Prioridade'), 'alta');
  await user.click(screen.getByRole('button', assume));
  await waitFor(() =>
    expect(window.location.pathname).toBe('/admin/occurrences/review')
  );
  expect(window.location.search).toBe('?search=cozinha');
  expect(
    requests.filter(({ route }) => route.startsWith('POST'))
  ).toMatchObject([
    { route: 'POST /occurrences/1/assumption', body: { priority: 'alta' } },
  ]);
});

it('exige o motivo para cancelar', async () => {
  const user = userEvent.setup();
  const requests = await renderApp(path, manager, {
    ...routes,
    'POST /occurrences/1/cancellation': {},
  });
  await user.type(
    await screen.findByLabelText('Motivo do cancelamento'),
    '   '
  );
  await user.click(screen.getByRole('button', cancel));
  expect(screen.getByRole('alert')).toHaveTextContent('Motivo é obrigatório');
  await user.type(
    screen.getByLabelText('Motivo do cancelamento'),
    'Registro repetido'
  );
  await user.click(screen.getByRole('button', cancel));
  await waitFor(() =>
    expect(window.location.pathname).toBe('/admin/occurrences/review')
  );
  expect(
    requests.find(({ route }) => route === 'POST /occurrences/1/cancellation')
      ?.body
  ).toEqual({ cancellationReason: 'Registro repetido' });
});

it('avisa quando outro gestor já assumiu a ocorrência', async () => {
  const user = userEvent.setup();
  let current = occurrence();
  await renderApp(path, manager, {
    ...routes,
    'GET /occurrences/1': () => current,
    'POST /occurrences/1/assumption': () => {
      current = occurrence({ status: 'em_analise', responsableId: 9 });
      return failure(409, 'A ocorrência já foi assumida.');
    },
  });
  await user.selectOptions(await screen.findByLabelText('Prioridade'), 'alta');
  await user.click(screen.getByRole('button', assume));
  expect(
    await screen.findByRole('heading', {
      name: 'Ocorrência indisponível para revisão',
    })
  ).toBeInTheDocument();
});

it('mantém a tela aberta quando falta conexão', async () => {
  const user = userEvent.setup();
  await renderApp(path, manager, {
    ...routes,
    'POST /occurrences/1/assumption': failure(),
  });
  await user.selectOptions(await screen.findByLabelText('Prioridade'), 'alta');
  await user.click(screen.getByRole('button', assume));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Não foi possível conectar ao servidor'
  );
  expect(screen.getByRole('button', assume)).toBeEnabled();
});
