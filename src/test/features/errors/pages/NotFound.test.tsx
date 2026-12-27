import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { NotFound } from '@/features/errors/pages/NotFound';

afterEach(() => window.history.replaceState(null, '', '/'));

it('exibe a página 404 em um endereço inexistente da aplicação', async () => {
  window.history.replaceState(null, '', '/pagina-que-nao-existe');
  const { default: App } = await import('@/App');
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'Página não encontrada' })
  ).toBeInTheDocument();
});

it('permite voltar ao início', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/pagina-que-nao-existe']}>
      <Routes>
        <Route path="/" element={<p>Início</p>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </MemoryRouter>
  );
  await user.click(screen.getByRole('link', { name: 'Voltar ao início' }));
  expect(screen.getByText('Início')).toBeInTheDocument();
});
