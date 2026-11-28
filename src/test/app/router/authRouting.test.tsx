import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { ProtectedRoute } from '@/app/providers/ProtectedRoute';
import { Login } from '@/features/auth/pages/Login';
import { mockUsers } from '@/test/mocks/users';
import { RootRedirect } from '@/app/router/RootRedirect';

function renderRoutes(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/app/occurrences"
            element={
              <ProtectedRoute requiredRole="user">
                <p>Página USER</p>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute requiredRole="admin">
                <p>Página ADMIN</p>
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/profile"
            element={
              <ProtectedRoute>
                <p>Perfil compartilhado</p>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(() => localStorage.clear());

it('redireciona visitante da raiz para login sem sidebar', async () => {
  renderRoutes('/');
  expect(
    await screen.findByRole('heading', { name: 'Bem-vindo de volta' })
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('navigation', { name: 'Navegação principal' })
  ).not.toBeInTheDocument();
});

it.each([
  [0, 'Página USER'],
  [1, 'Página ADMIN'],
])(
  'restaura sessão e redireciona para a página do perfil %i',
  async (index, title) => {
    localStorage.setItem(
      'resolve-ai-auth-user',
      JSON.stringify(mockUsers[index])
    );
    renderRoutes('/');
    expect(await screen.findByText(title)).toBeInTheDocument();
  }
);

it('redireciona login ADMIN ao dashboard', async () => {
  const user = userEvent.setup();
  renderRoutes('/login');
  await user.clear(screen.getByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), 'maria@example.com');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByText('Página ADMIN')).toBeInTheDocument();
});

it('redireciona login USER para suas ocorrências', async () => {
  const user = userEvent.setup();
  renderRoutes('/login');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByText('Página USER')).toBeInTheDocument();
});

it('bloqueia acesso USER à rota ADMIN por URL', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0]));
  renderRoutes('/admin/dashboard');
  await waitFor(() =>
    expect(
      screen.getByRole('heading', { name: 'Bem-vindo de volta' })
    ).toBeInTheDocument()
  );
  expect(screen.queryByText('Página ADMIN')).not.toBeInTheDocument();
});

it('bloqueia acesso ADMIN à rota USER por URL', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1]));
  renderRoutes('/app/occurrences');
  expect(
    await screen.findByRole('heading', { name: 'Bem-vindo de volta' })
  ).toBeInTheDocument();
  expect(screen.queryByText('Página USER')).not.toBeInTheDocument();
});

it('permite acesso ADMIN ao perfil compartilhado após restaurar sessão', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1]));
  renderRoutes('/app/profile');
  expect(await screen.findByText('Perfil compartilhado')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Relatórios' })).toBeInTheDocument();
});
