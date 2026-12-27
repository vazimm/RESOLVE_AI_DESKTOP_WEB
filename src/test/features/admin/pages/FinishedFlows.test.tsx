import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  assignedEvent,
  createdEvent,
  historyEvent,
  manager,
  occurrence,
  page,
  renderApp,
} from '@/test/mocks/api';

const cancelled = occurrence({
  status: 'cancelado',
  responsableId: manager.id,
  evaluated: true,
  rating: 2,
  evaluationComment: 'Demorou',
});
const cancelledEvent = historyEvent('status_changed', {
  previousStatus: 'em_analise',
  newStatus: 'cancelado',
  reason: 'Registro repetido',
});

it('abre os detalhes em modo de leitura e volta com os filtros', async () => {
  const user = userEvent.setup();
  await renderApp('/admin/occurrences/finished?status=cancelado', manager, {
    'GET /admin/occurrences/finished': page([cancelled]),
    'GET /occurrences/1': cancelled,
    'GET /occurrences/1/history': [createdEvent, assignedEvent, cancelledEvent],
  });
  await user.click(await screen.findByRole('button', { name: 'Ver detalhes' }));
  expect(
    await screen.findByText('Motivo do cancelamento: Registro repetido')
  ).toBeInTheDocument();
  expect(screen.getByText('Responsável: Maria Santos')).toBeInTheDocument();
  expect(
    screen.getByText('Autor do encerramento: Maria Santos')
  ).toBeInTheDocument();
  expect(screen.getByText('Avaliação: 2 de 5 — Demorou')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).toBeNull();

  await user.click(
    screen.getAllByRole('button', { name: 'Voltar para finalizadas' })[0]
  );
  await waitFor(() =>
    expect(window.location.pathname).toBe('/admin/occurrences/finished')
  );
  expect(window.location.search).toBe('?status=cancelado');
});

it('não mostra uma ocorrência que ainda está ativa', async () => {
  await renderApp('/admin/occurrences/finished/1', manager, {
    'GET /occurrences/1': occurrence(),
    'GET /occurrences/1/history': [createdEvent],
  });
  expect(
    await screen.findByRole('heading', {
      name: 'Ocorrência finalizada não encontrada',
    })
  ).toBeInTheDocument();
});
