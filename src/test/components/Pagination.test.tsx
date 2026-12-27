import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Pagination } from '@/components/Pagination';

it('desabilita os limites e navega entre páginas', async () => {
  const user = userEvent.setup();
  function Example() {
    const [page, setPage] = useState(1);
    return <Pagination page={page} pages={2} setPage={setPage} />;
  }
  render(<Example />);
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Próxima' }));
  expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Anterior' }));
  expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
});
