import { AuthProvider, useAuth } from '@/app/providers';
import { mockUsers } from '@/test/mocks/users';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

function AuthWrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('deve inicializar com usuário nulo', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('sincroniza troca e remoção da sessão feitas em outra aba', () => {
    localStorage.setItem(
      'resolve-ai-auth-user',
      JSON.stringify(mockUsers[0].id)
    );
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });
    act(() => {
      localStorage.setItem(
        'resolve-ai-auth-user',
        JSON.stringify(mockUsers[1].id)
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'resolve-ai-auth-user',
          storageArea: localStorage,
        })
      );
    });
    expect(result.current.user?.id).toBe(mockUsers[1].id);
    act(() => {
      localStorage.removeItem('resolve-ai-auth-user');
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'resolve-ai-auth-user',
          storageArea: localStorage,
        })
      );
    });
    expect(result.current.user).toBeNull();
  });

  it('deve fazer login com credenciais válidas', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await result.current.login('joao@example.com', 'password');
    });

    expect(result.current.user).not.toBeNull();
    expect(result.current.user?.email).toBe('joao@example.com');
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('deve rejeitar email não registrado', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await expect(
        result.current.login('naoexiste@example.com', 'anypassword')
      ).rejects.toThrow('Email ou senha inválidos');
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('deve fazer logout', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await result.current.login('joao@example.com', 'password');
    });

    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('deve persistir usuário no localStorage', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await result.current.login('joao@example.com', 'password');
    });

    const stored = localStorage.getItem('resolve-ai-auth-user');
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored!)).toBe(mockUsers[0].id);
  });

  it('deve restaurar usuário do localStorage', async () => {
    const { result: result1 } = renderHook(() => useAuth(), {
      wrapper: AuthWrapper,
    });

    await act(async () => {
      await result1.current.login('joao@example.com', 'password');
    });

    const { result: result2 } = renderHook(() => useAuth(), {
      wrapper: AuthWrapper,
    });

    await waitFor(() => {
      expect(result2.current.user).not.toBeNull();
    });
  });

  it('deve cadastrar novo usuário', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await result.current.signup(
        'Novo Usuário',
        'novo@example.com',
        'password123',
        'user'
      );
    });

    expect(result.current.user).not.toBeNull();
    expect(result.current.user?.name).toBe('Novo Usuário');
    expect(result.current.user?.email).toBe('novo@example.com');
    expect(result.current.user?.role).toBe('user');
  });

  it('atribui um identificador numérico incremental ao cadastro', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });
    await act(async () => {
      await result.current.signup(
        'Novo Usuário',
        'outro@example.com',
        'password123'
      );
    });
    expect(result.current.user?.id).toBe(3);
  });

  it('aceita qualquer senha na simulação e não a armazena', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });
    await act(async () => {
      await result.current.login('joao@example.com', 'senha-diferente');
    });
    expect(result.current.user?.id).toBe(mockUsers[0].id);
    expect(localStorage.getItem('resolve-ai-auth-user')).not.toContain(
      'senha-diferente'
    );
  });

  it('permite entrar novamente após cadastro e logout sem apagar ocorrências', async () => {
    localStorage.setItem('resolve-ai-occurrences', 'dados preservados');
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await result.current.signup(
        'Novo Usuário',
        'novo@example.com',
        'password123'
      );
    });
    const id = result.current.user?.id;
    await act(async () => result.current.logout());
    await act(async () => {
      await result.current.login('novo@example.com', 'password123');
    });

    expect(result.current.user?.id).toBe(id);
    expect(localStorage.getItem('resolve-ai-occurrences')).toBe(
      'dados preservados'
    );
  });

  it('não autentica se não for possível persistir a sessão', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Armazenamento indisponível');
      });
    await act(async () => {
      await expect(
        result.current.login('joao@example.com', 'password')
      ).rejects.toThrow('Armazenamento indisponível');
    });
    expect(result.current.user).toBeNull();
    expect(result.current.error).toContain('Armazenamento indisponível');
    setItem.mockRestore();
  });

  it('não sobrescreve cadastro inválido durante novo cadastro', async () => {
    localStorage.setItem('resolve-ai-registered-users', 'null');
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });
    await act(async () => {
      await expect(
        result.current.signup('Novo Usuário', 'novo@example.com', 'password123')
      ).rejects.toThrow();
    });
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem('resolve-ai-registered-users')).toBe('null');
    expect(localStorage.getItem('resolve-ai-auth-user')).toBeNull();
  });

  it('deve rejeitar cadastro com email duplicado', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthWrapper });

    await act(async () => {
      await expect(
        result.current.signup('Teste', 'joao@example.com', 'password', 'user')
      ).rejects.toThrow('Email já cadastrado');
    });
    expect(result.current.user).toBeNull();
  });

  it('deve ter acesso admin do mockUsers', () => {
    expect(mockUsers.length).toBeGreaterThan(0);
    const admin = mockUsers.find((u) => u.role === 'admin');
    expect(admin).toBeDefined();
    expect(admin?.email).toBe('maria@example.com');
  });
});
