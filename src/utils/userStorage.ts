import type { User } from '@/interfaces';
import { z } from 'zod';
import { storageKeys } from './storageKeys';

export const storedUserSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.string().email(),
    role: z.enum(['user', 'admin']),
    createdAt: z
      .string()
      .datetime()
      .transform((value) => new Date(value)),
  })
  .passthrough();

const SESSION_KEY = storageKeys.session;
const USERS_KEY = storageKeys.users;

function read(key: string): unknown | undefined {
  const raw = localStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw);
}

export const UserStorage = {
  loadSession(): User | null {
    const stored = read(SESSION_KEY);
    return stored === undefined ? null : storedUserSchema.parse(stored);
  },
  saveSession(user: User): void {
    const serialized = JSON.stringify(user);
    storedUserSchema.parse(JSON.parse(serialized));
    localStorage.setItem(SESSION_KEY, serialized);
  },
  clearSession(): void {
    localStorage.removeItem(SESSION_KEY);
  },
  loadUsers(): User[] {
    const stored = read(USERS_KEY);
    return stored === undefined ? [] : z.array(storedUserSchema).parse(stored);
  },
  saveUsers(users: User[]): void {
    const serialized = JSON.stringify(users);
    z.array(storedUserSchema).parse(JSON.parse(serialized));
    localStorage.setItem(USERS_KEY, serialized);
  },
};
