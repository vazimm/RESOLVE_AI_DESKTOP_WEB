import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  failure,
  manager,
  mockApi,
  page,
  renderApp,
  requester,
} from '@/test/mocks/api';
import { storageKeys } from '@/utils/storageKeys';

const statistics = {
  total: 0,
  open: 0,
  byStatus: {
    analise_pendente: 0,
    em_analise: 0,
    em_atendimento: 0,
    concluido: 0,
    cancelado: 0,
  },
  byPriority: { baixa: 0, media: 0, alta: 0, critica: 0 },
  evaluated: 0,
  completionRate: 0,
  averageRating: '0',
};

const homeRoutes = {
  'GET /occurrences': page([]),
  'GET /admin/occurrences': page([]),
  'GET /admin/statistics': statistics,
};

const findLogin = () =>
  screen.findByRole('heading', { name: 'Bem-vindo de volta' });

async function fillLogin(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Email'), 'maria@example.com');
  await user.type(screen.getByLabelText('Senha'), 'segredo');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

async function fillSignup(
  user: ReturnType<typeof userEvent.setup>,
  confirmation: string
) {
  await user.type(await screen.findByLabelText('Nome'), 'João Silva');
  await user.type(screen.getByLabelText('Email'), 'joao@example.com');
  await user.type(screen.getByLabelText('Senha', { exact: true }), 'segredo');
  await user.type(screen.getByLabelText('Confirmar Senha'), confirmation);
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
}

afterEach(() => localStorage.clear());

it('leva o visitante da raiz para o login, com os campos vazios', async () => {
  const requests = await renderApp('/', null);
  expect(await findLogin()).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toHaveValue('');
  expect(screen.getByLabelText('Senha')).toHaveValue('');
  expect(requests).toEqual([]);
});

it.each([
  { account: requester, title: 'Minhas ocorrências' },
  { account: manager, title: 'Visão geral' },
])(
  'entra e abre a página inicial do perfil $account.role',
  async ({ account, title }) => {
    const user = userEvent.setup();
    const requests = await renderApp('/login', null, {
      ...homeRoutes,
      'POST /auth/sessions': { accessToken: 'novo-token', user: account },
    });
    await fillLogin(user);
    expect(
      await screen.findByRole('heading', { name: title, level: 1 })
    ).toBeInTheDocument();
    expect(requests[0].body).toEqual({
      email: 'maria@example.com',
      password: 'segredo',
    });
  }
);

it('mostra uma única mensagem quando a senha está errada', async () => {
  const user = userEvent.setup();
  await renderApp('/login', null, {
    'POST /auth/sessions': failure(401, 'E-mail ou senha inválidos.'),
  });
  await fillLogin(user);
  expect(await screen.findAllByText('E-mail ou senha inválidos.')).toHaveLength(
    1
  );
  expect(localStorage).toHaveLength(0);
});

it('confere a confirmação da senha e cadastra a conta', async () => {
  const user = userEvent.setup();
  const requests = await renderApp('/signup', null, {
    ...homeRoutes,
    'POST /users': { accessToken: 'novo-token', user: requester },
  });
  await fillSignup(user, 'diferente');
  expect(screen.getByText('Senhas não conferem')).toBeInTheDocument();
  expect(requests).toEqual([]);

  await user.clear(screen.getByLabelText('Confirmar Senha'));
  await user.type(screen.getByLabelText('Confirmar Senha'), 'segredo');
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
  expect(
    await screen.findByRole('heading', { name: 'Minhas ocorrências', level: 1 })
  ).toBeInTheDocument();
  expect(requests[0].body).toEqual({
    name: 'João Silva',
    email: 'joao@example.com',
    password: 'segredo',
    confirmPassword: 'segredo',
  });
});

it('informa quando o email já está cadastrado', async () => {
  const user = userEvent.setup();
  await renderApp('/signup', null, {
    'POST /users': failure(409, 'E-mail já cadastrado.'),
  });
  await fillSignup(user, 'segredo');
  expect(await screen.findAllByText('E-mail já cadastrado.')).toHaveLength(1);
});

it.each([
  { account: requester, title: 'Minhas ocorrências' },
  { account: manager, title: 'Visão geral' },
])(
  'restaura a sessão do perfil $account.role ao recarregar',
  async ({ account, title }) => {
    await renderApp('/', account, homeRoutes);
    expect(
      await screen.findByRole('heading', { name: title, level: 1 })
    ).toBeInTheDocument();
  }
);

it.each([
  { path: '/admin/dashboard', account: requester },
  { path: '/app/occurrences', account: manager },
])(
  'bloqueia o acesso a $path pelo perfil $account.role',
  async ({ path, account }) => {
    await renderApp(path, account, homeRoutes);
    expect(await findLogin()).toBeInTheDocument();
  }
);

it('permite que o gestor abra o perfil compartilhado', async () => {
  await renderApp('/app/profile', manager);
  expect(
    await screen.findByRole('heading', { name: 'Informações Pessoais' })
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Relatórios' })).toBeInTheDocument();
});

it('pede um novo login quando a sessão expira durante o uso', async () => {
  await renderApp('/app/occurrences', requester, {
    'GET /occurrences': failure(401, 'Token inválido.'),
  });
  expect(await findLogin()).toBeInTheDocument();
  expect(
    screen.getByText('Sua sessão expirou. Entre novamente.')
  ).toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
});

it('mantém a sessão guardada quando falta conexão ao recarregar', async () => {
  await renderApp('/app/occurrences', requester, { 'GET /auth/me': failure() });
  expect(await findLogin()).toBeInTheDocument();
  expect(
    screen.getByText(/Não foi possível conectar ao servidor/)
  ).toBeInTheDocument();
  expect(localStorage.getItem(storageKeys.token)).toBe('token-de-teste');
});

it('encerra a sessão no servidor e no navegador ao sair', async () => {
  const user = userEvent.setup();
  const requests = await renderApp('/app/profile', requester, {
    'DELETE /auth/sessions/current': '',
  });
  await user.click(await screen.findByRole('button', { name: 'Fazer Logout' }));
  expect(await findLogin()).toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
  expect(requests.at(-1)).toMatchObject({
    route: 'DELETE /auth/sessions/current',
    token: 'Bearer token-de-teste',
  });
});

it('sai do navegador mesmo quando o servidor não responde', async () => {
  const user = userEvent.setup();
  await renderApp('/app/profile', requester, {
    'DELETE /auth/sessions/current': failure(),
  });
  await user.click(await screen.findByRole('button', { name: 'Fazer Logout' }));
  expect(await findLogin()).toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
});

it('acompanha a troca de conta feita em outra aba', async () => {
  await renderApp('/app/profile', requester);
  expect(await screen.findByText('João Silva')).toBeInTheDocument();

  mockApi({ 'GET /auth/me': manager });
  localStorage.setItem(storageKeys.token, 'outro-token');
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: storageKeys.token })
    );
  });
  expect(await screen.findByText('Maria Santos')).toBeInTheDocument();

  localStorage.clear();
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
  });
  await waitFor(() =>
    expect(screen.queryByText('Maria Santos')).not.toBeInTheDocument()
  );
  expect(await findLogin()).toBeInTheDocument();
});
