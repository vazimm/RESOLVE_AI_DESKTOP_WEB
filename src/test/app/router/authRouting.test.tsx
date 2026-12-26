import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { ProtectedRoute } from '@/app/providers/ProtectedRoute';
import { Login } from '@/features/auth/pages/Login';
import { Signup } from '@/features/auth/pages/Signup';
import { mockUsers } from '@/test/mocks/users';
import { RootRedirect } from '@/app/router/RootRedirect';

function renderRoutes(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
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
      JSON.stringify(mockUsers[index].id)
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

it('exibe uma única mensagem quando o login falha', async () => {
  const user = userEvent.setup();
  renderRoutes('/login');
  await user.clear(screen.getByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), 'naoexiste@example.com');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findAllByText('Email ou senha inválidos');
  expect(screen.getAllByText('Email ou senha inválidos')).toHaveLength(1);
});

it('exibe uma única mensagem quando o email já está cadastrado', async () => {
  const user = userEvent.setup();
  renderRoutes('/signup');
  await user.type(screen.getByLabelText('Nome'), 'João Silva');
  await user.type(screen.getByLabelText('Email'), mockUsers[0].email);
  await user.type(screen.getByLabelText('Senha', { exact: true }), 'password');
  await user.type(screen.getByLabelText('Confirmar Senha'), 'password');
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
  await screen.findAllByText('Email já cadastrado');
  expect(screen.getAllByText('Email já cadastrado')).toHaveLength(1);
});

it('valida confirmação e cadastra USER com sessão persistida', async () => {
  const user = userEvent.setup();
  renderRoutes('/signup');
  await user.type(screen.getByLabelText('Nome'), 'Pessoa Nova');
  await user.type(screen.getByLabelText('Email'), 'nova@example.com');
  await user.type(screen.getByLabelText('Senha', { exact: true }), 'password');
  await user.type(screen.getByLabelText('Confirmar Senha'), 'diferente');
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
  expect(screen.getByText('Senhas não conferem')).toBeInTheDocument();
  expect(localStorage.getItem('resolve-ai-registered-users')).toBeNull();
  await user.clear(screen.getByLabelText('Confirmar Senha'));
  await user.type(screen.getByLabelText('Confirmar Senha'), 'password');
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
  expect(await screen.findByText('Página USER')).toBeInTheDocument();
  const session = JSON.parse(localStorage.getItem('resolve-ai-auth-user')!);
  const users = JSON.parse(
    localStorage.getItem('resolve-ai-registered-users')!
  );
  expect(session).toBe(3);
  expect(users).toContainEqual(
    expect.objectContaining({
      id: session,
      name: 'Pessoa Nova',
      email: 'nova@example.com',
      role: 'user',
    })
  );
  expect(users[0]).not.toHaveProperty('password');
});

it('bloqueia acesso USER à rota ADMIN por URL', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[0].id));
  renderRoutes('/admin/dashboard');
  await waitFor(() =>
    expect(
      screen.getByRole('heading', { name: 'Bem-vindo de volta' })
    ).toBeInTheDocument()
  );
  expect(screen.queryByText('Página ADMIN')).not.toBeInTheDocument();
});

it('bloqueia acesso ADMIN à rota USER por URL', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1].id));
  renderRoutes('/app/occurrences');
  expect(
    await screen.findByRole('heading', { name: 'Bem-vindo de volta' })
  ).toBeInTheDocument();
  expect(screen.queryByText('Página USER')).not.toBeInTheDocument();
});

it('permite acesso ADMIN ao perfil compartilhado após restaurar sessão', async () => {
  localStorage.setItem('resolve-ai-auth-user', JSON.stringify(mockUsers[1].id));
  renderRoutes('/app/profile');
  expect(await screen.findByText('Perfil compartilhado')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Relatórios' })).toBeInTheDocument();
});
