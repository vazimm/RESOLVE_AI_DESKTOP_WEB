import { getUserByEmail } from '@/test/mocks/users';
import type { AuthContextType, User } from '@/interfaces';
import { generateUserId } from '@/utils/eventFactory';
import { UserStorage } from '@/utils/userStorage';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { AuthContext } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState(() => {
    try {
      return { user: UserStorage.loadSession(), error: null };
    } catch (error) {
      console.error('Erro ao restaurar sessão:', error);
      return {
        user: null,
        error:
          'Não foi possível restaurar a sessão. Os dados armazenados foram preservados.',
      };
    }
  });
  const [user, setUser] = useState<User | null>(initialSession.user);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialSession.error);

  const login = async (email: string, _password: string): Promise<User> => {
    setIsLoading(true);
    setError(null);

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      const normalizedEmail = email.trim().toLowerCase();
      const foundUser =
        getUserByEmail(normalizedEmail) ??
        UserStorage.loadUsers().find(
          (u) => u.email.toLowerCase() === normalizedEmail
        );

      if (!foundUser) {
        throw new Error('Email ou senha inválidos');
      }

      UserStorage.saveSession(foundUser);
      setUser(foundUser);
      return foundUser;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao fazer login';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (
    name: string,
    email: string,
    _password: string,
    role: 'user' | 'admin' = 'user'
  ): Promise<void> => {
    setIsLoading(true);
    setError(null);

    try {
      await new Promise((resolve) => setTimeout(resolve, 500));

      const normalizedEmail = email.trim().toLowerCase();
      const registeredUsers = UserStorage.loadUsers();
      if (
        getUserByEmail(normalizedEmail) ||
        registeredUsers.some((u) => u.email.toLowerCase() === normalizedEmail)
      ) {
        throw new Error('Email já cadastrado');
      }

      const newUser: User = {
        id: generateUserId(),
        name,
        email: normalizedEmail,
        role,
        createdAt: new Date(),
      };

      UserStorage.saveUsers([...registeredUsers, newUser]);
      try {
        UserStorage.saveSession(newUser);
      } catch (err) {
        console.error('Erro ao iniciar sessão após cadastro:', err);
        throw new Error(
          'Cadastro salvo, mas não foi possível iniciar a sessão. Tente entrar novamente.'
        );
      }
      setUser(newUser);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao cadastrar';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (): void => {
    try {
      if (user && !getUserByEmail(user.email.toLowerCase())) {
        const registeredUsers = UserStorage.loadUsers();
        const existing = registeredUsers.find(
          (u) => u.email.toLowerCase() === user.email.toLowerCase()
        );
        if (existing && existing.id !== user.id) {
          throw new Error(
            'O cadastro salvo possui um identificador diferente da sessão.'
          );
        }
        if (!existing) UserStorage.saveUsers([...registeredUsers, user]);
      }
      UserStorage.clearSession();
    } catch (error) {
      console.error('Erro ao encerrar sessão:', error);
      const message =
        'Não foi possível encerrar a sessão preservando o cadastro.';
      setError(message);
      throw new Error(message);
    }
    setUser(null);
    setError(null);
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: user !== null,
    isLoading,
    login,
    signup,
    logout,
    error,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
