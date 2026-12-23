import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from '@/components/Pagination';
import { usePagination } from '@/hooks/usePagination';
import { OccurrenceTable } from '@/features/admin/components/OccurrenceTable';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';

it('limita a página quando os resultados mudam e não retorna à página antiga', () => {
  const { result, rerender } = renderHook(
    ({ total }) => usePagination(total),
    { initialProps: { total: 12 } }
  );
  act(() => result.current.setPage(3));
  expect(result.current.isVisible(10)).toBe(true);
  rerender({ total: 2 });
  expect(result.current.page).toBe(1);
  rerender({ total: 12 });
  expect(result.current.page).toBe(1);
});

it('desabilita os limites e navega entre páginas', async () => {
  const user = userEvent.setup();
  function Example() {
    const pagination = usePagination(6);
    return <Pagination {...pagination} />;
  }
  render(<Example />);
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Próxima' }));
  expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Anterior' }));
  expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
});

it('pagina a lista administrativa e ajusta a página quando os resultados mudam', async () => {
  const user = userEvent.setup();
  const occurrences = Array.from({ length: 6 }, (_, index) => ({
    ...mockInitialOccurrences[0],
    id: index + 1,
  }));
  const { rerender } = render(
    <OccurrenceTable
      occurrences={occurrences}
      actionLabel="Abrir atendimento"
      onSelect={() => {}}
    />
  );
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows).toHaveLength(6);
  expect(rows[5]).toHaveClass('page-hidden');
  await user.click(screen.getByRole('button', { name: 'Próxima' }));
  expect(rows[0]).toHaveClass('page-hidden');
  expect(rows[5]).not.toHaveClass('page-hidden');
  rerender(
    <OccurrenceTable
      occurrences={occurrences.slice(0, 3)}
      actionLabel="Abrir atendimento"
      onSelect={() => {}}
    />
  );
  expect(screen.getByText('Página 1 de 1')).toBeInTheDocument();
  expect(screen.getAllByRole('row')[1]).not.toHaveClass('page-hidden');
  expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
});

it('apresenta estado vazio e desabilita a navegação em página única', () => {
  const { rerender } = render(
    <OccurrenceTable occurrences={[]} actionLabel="Abrir" onSelect={() => {}} />
  );
  expect(screen.getByText('Nenhuma ocorrência encontrada')).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Paginação' })).not.toBeInTheDocument();
  rerender(
    <OccurrenceTable occurrences={[mockInitialOccurrences[0]]} actionLabel="Abrir" onSelect={() => {}} />
  );
  expect(screen.getByText('Página 1 de 1')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
});
