import type { AuthContextType, SignupFormData, User } from '@/interfaces';
import * as authApi from '@/services/api';
import { storageKeys } from '@/utils/storageKeys';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { AuthContext } from './authContext';

function getMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(authApi.hasSession);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let lastRestore = 0;

    const restoreSession = async () => {
      const restore = ++lastRestore;
      let restored: User | null = null;
      let message: string | null = null;
      try {
        if (authApi.hasSession()) restored = await authApi.getCurrentUser();
      } catch (err) {
        message = getMessage(err);
      }
      if (restore !== lastRestore) return;
      setUser(restored);
      setError(message);
      setIsLoading(false);
    };

    const endSession = () => {
      lastRestore++;
      queryClient.clear();
      setUser(null);
      setIsLoading(false);
      setError('Sua sessão expirou. Entre novamente.');
    };

    // Outra aba entrou, saiu ou trocou de conta.
    const syncTabs = (event: StorageEvent) => {
      if (event.key !== storageKeys.token && event.key !== null) return;
      queryClient.clear();
      setUser(null);
      setIsLoading(true);
      void restoreSession();
    };

    if (authApi.hasSession()) void restoreSession();
    window.addEventListener(authApi.SESSION_EXPIRED_EVENT, endSession);
    window.addEventListener('storage', syncTabs);
    return () => {
      lastRestore++;
      window.removeEventListener(authApi.SESSION_EXPIRED_EVENT, endSession);
      window.removeEventListener('storage', syncTabs);
    };
  }, [queryClient]);

  const startSession = async (request: () => Promise<User>): Promise<User> => {
    setIsLoading(true);
    setError(null);
    try {
      const authenticatedUser = await request();
      // Evita mostrar dados da conta usada antes neste navegador.
      queryClient.clear();
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (err) {
      setError(getMessage(err));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (): void => {
    // Sem conexão, a sessão ainda expira sozinha no servidor.
    authApi.logout().catch(() => undefined);
    queryClient.clear();
    setUser(null);
    setError(null);
  };

  const value: AuthContextType = {
    user,
    isLoading,
    login: (email, password) =>
      startSession(() => authApi.login(email, password)),
    signup: (form: SignupFormData) => startSession(() => authApi.signup(form)),
    logout,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
