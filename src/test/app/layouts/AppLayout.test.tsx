import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/layouts/AppLayout';
import { AuthProvider, QueryProvider } from '@/app/providers';

afterEach(() => jest.restoreAllMocks());

function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AuthProvider>{children}</AuthProvider>
    </QueryProvider>
  );
}

describe('AppLayout', () => {
  it('fecha o painel ao retornar ao breakpoint desktop', async () => {
    let onChange: (() => void) | undefined;
    const media: MediaQueryList = {
      matches: false,
      media: '(min-width: 701px)',
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn((_event: string, handler: () => void) => {
        onChange = handler;
      }),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    };
    jest.spyOn(window, 'matchMedia').mockReturnValue(media);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Providers>
          <AppLayout role="user"><p>Conteúdo</p></AppLayout>
        </Providers>
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    act(() => {
      Object.defineProperty(media, 'matches', { value: true });
      onChange?.();
    });
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['user', '/app/occurrences'],
    ['admin', '/admin/dashboard'],
  ] as const)('leva Início ao destino do perfil %s', async (role, home) => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <Providers>
          <Routes>
            <Route path="/app/profile" element={<AppLayout role={role}><p>Perfil</p></AppLayout>} />
            <Route path={home} element={<p>Destino inicial</p>} />
          </Routes>
        </Providers>
      </MemoryRouter>
    );
    const bottom = screen.getByRole('navigation', { name: 'Navegação inferior' });
    await user.click(within(bottom).getByRole('link', { name: 'Início' }));
    expect(screen.getByText('Destino inicial')).toBeInTheDocument();
  });

  it('abre e fecha o menu com Escape preservando o conteúdo e o foco', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <Providers>
          <AppLayout role="user">
            <label>
              Rascunho
              <input />
            </label>
          </AppLayout>
        </Providers>
      </MemoryRouter>
    );
    await user.type(screen.getByLabelText('Rascunho'), 'mantido');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    expect(document.activeElement?.closest('[aria-label="Menu de navegação"]'))
      .toBe(screen.getByRole('navigation', { name: 'Menu de navegação' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
    expect(screen.getByLabelText('Rascunho')).toHaveValue('mantido');
    expect(screen.queryByRole('navigation', { name: 'Menu de navegação' }))
      .not.toBeInTheDocument();
  });

  it('exibe links administrativos no menu e fecha ao navegar', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <Providers>
          <AppLayout role="admin"><p>Página</p></AppLayout>
        </Providers>
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const panel = screen.getByRole('navigation', { name: 'Menu de navegação' });
    expect(panel).toHaveTextContent('Ocorrências finalizadas');
    expect(panel).not.toHaveTextContent('Fazer Logout');
    await user.click(screen.getAllByRole('link', { name: 'Relatórios' })[1]);
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('exibe navegação USER e destaca a página de nova ocorrência', () => {
    render(
      <MemoryRouter initialEntries={['/app/occurrences/new']}>
        <Providers>
          <AppLayout role="user">
            <p>Conteúdo</p>
          </AppLayout>
        </Providers>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('link', { name: 'Nova ocorrência' })
    ).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('link', { name: 'Minhas ocorrências' })
    ).not.toHaveAttribute('aria-current');
    expect(
      screen.queryByRole('link', { name: 'Relatórios' })
    ).not.toBeInTheDocument();
  });

  it('mantém a navegação ADMIN no perfil compartilhado', () => {
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <Providers>
          <AppLayout role="admin">
            <p>Perfil</p>
          </AppLayout>
        </Providers>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'Relatórios' })).toHaveAttribute(
      'href',
      '/admin/reports'
    );
    expect(screen.getByRole('link', { name: 'Meu perfil' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(
      screen.getByRole('link', { name: 'Minhas ocorrências' })
    ).toHaveAttribute('href', '/admin/occurrences');
    expect(
      screen.getByRole('link', { name: 'Revisar ocorrências' })
    ).toHaveAttribute('href', '/admin/occurrences/review');
  });
});
