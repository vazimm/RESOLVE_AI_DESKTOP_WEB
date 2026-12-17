import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/app/layouts/AppLayout';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { ProtectedRoute } from '@/app/providers/ProtectedRoute';
import Profile from '@/features/profile/pages/Profile';
import { mockUsers } from '@/test/mocks/users';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

describe('AppLayout', () => {
  it('exibe navegação USER e destaca a página de nova ocorrência', () => {
    render(
      <MemoryRouter initialEntries={['/app/occurrences/new']}>
        <AuthProvider>
          <AppLayout role="user">
            <p>Conteúdo</p>
          </AppLayout>
        </AuthProvider>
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

  it.each([0, 1])(
    'permite logout pela sidebar no perfil %i preservando ocorrências',
    async (index) => {
      localStorage.setItem(
        'resolve-ai-auth-user',
        JSON.stringify(mockUsers[index].id)
      );
      localStorage.setItem('resolve-ai-occurrences', 'dados preservados');
      const user = userEvent.setup();
      render(
        <MemoryRouter initialEntries={['/app/profile']}>
          <AuthProvider>
            <Routes>
              <Route
                path="/app/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<p>Página de login</p>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      );
      expect(
        screen.getByRole('heading', { name: 'Informações Pessoais' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Ações' })
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('navigation', { name: 'Navegação principal' })
      ).toContainElement(screen.getByRole('button', { name: 'Fazer Logout' }));
      await user.click(screen.getByRole('button', { name: 'Fazer Logout' }));
      expect(screen.getByText('Página de login')).toBeInTheDocument();
      expect(localStorage.getItem('resolve-ai-auth-user')).toBeNull();
      expect(localStorage.getItem('resolve-ai-occurrences')).toBe(
        'dados preservados'
      );
    }
  );

  it('informa falha de logout na sidebar e mantém a sessão', async () => {
    const session = JSON.stringify(mockUsers[0].id);
    localStorage.setItem('resolve-ai-auth-user', session);
    const user = userEvent.setup();
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Armazenamento indisponível');
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/app/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<p>Página de login</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: 'Fazer Logout' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível encerrar a sessão'
    );
    expect(
      screen.getByRole('heading', { name: 'Meu perfil' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Página de login')).not.toBeInTheDocument();
    expect(localStorage.getItem('resolve-ai-auth-user')).toBe(session);
  });

  it('mantém a navegação ADMIN no perfil compartilhado', () => {
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <AuthProvider>
          <AppLayout role="admin">
            <p>Perfil</p>
          </AppLayout>
        </AuthProvider>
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
