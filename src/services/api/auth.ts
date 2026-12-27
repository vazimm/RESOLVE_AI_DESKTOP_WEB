import type { SignupFormData, User } from '@/interfaces';
import { storageKeys } from '@/utils/storageKeys';
import api from './client';
import { toUser, type ApiUser } from './mappers';

interface ApiSession {
  accessToken: string;
  user: ApiUser;
}

function startSession({ accessToken, user }: ApiSession): User {
  localStorage.setItem(storageKeys.token, accessToken);
  return toUser(user);
}

export function hasSession(): boolean {
  return localStorage.getItem(storageKeys.token) !== null;
}

export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post<ApiSession>('/auth/sessions', {
    email,
    password,
  });
  return startSession(data);
}

export async function signup(form: SignupFormData): Promise<User> {
  const { data } = await api.post<ApiSession>('/users', form);
  return startSession(data);
}

export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<ApiUser>('/auth/me');
  return toUser(data);
}

export async function logout(): Promise<void> {
  const token = localStorage.getItem(storageKeys.token);
  localStorage.removeItem(storageKeys.token);
  if (!token) return;
  await api.delete('/auth/sessions/current', {
    headers: { Authorization: `Bearer ${token}` },
  });
}
