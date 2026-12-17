import type { User } from '@/interfaces';
import { z } from 'zod';
import { storageKeys } from './storageKeys';
import { mockUsers } from '@/test/mocks/users';
import { MAX_DOMAIN_ID } from './domainId';
import { nextSequenceId, reserveSequenceAtLeast } from './sequence';

export const storedUserSchema = z
  .object({
    id: z.number().int().positive().max(MAX_DOMAIN_ID),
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
const storedUsersSchema = z
  .array(storedUserSchema)
  .superRefine((users, ctx) => {
    const ids = new Set(mockUsers.map((user) => user.id));
    const emails = new Set(mockUsers.map((user) => user.email.toLowerCase()));
    users.forEach((user, index) => {
      if (ids.has(user.id)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: 'Identificadores de usuários duplicados.',
        });
      }
      ids.add(user.id);
      const email = user.email.toLowerCase();
      if (emails.has(email)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'email'],
          message: 'Emails de usuários duplicados.',
        });
      }
      emails.add(email);
    });
  });

function read(key: string): unknown | undefined {
  const raw = localStorage.getItem(key);
  return raw === null ? undefined : JSON.parse(raw);
}

export const UserStorage = {
  getAllUsers(): User[] {
    return [...mockUsers, ...this.loadUsers()];
  },
  getUserById(id: number): User | undefined {
    return this.getAllUsers().find((user) => user.id === id);
  },
  nextUserId(users: User[]): number {
    reserveSequenceAtLeast(
      storageKeys.userSequence,
      Math.max(
        0,
        ...mockUsers.map((user) => user.id),
        ...users.map((user) => user.id)
      )
    );
    return nextSequenceId(storageKeys.userSequence);
  },
  loadSession(): User | null {
    const stored = read(SESSION_KEY);
    if (stored === undefined) return null;
    const id = z.number().int().positive().max(MAX_DOMAIN_ID).parse(stored);
    const user = this.getUserById(id);
    if (!user) throw new Error('Usuário da sessão não encontrado.');
    return user;
  },
  saveSession(user: User): void {
    const stored = this.getUserById(user.id);
    if (!stored || stored.role !== user.role) {
      throw new Error('Usuário da sessão inválido.');
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(stored.id));
  },
  clearSession(): void {
    localStorage.removeItem(SESSION_KEY);
  },
  loadUsers(): User[] {
    const stored = read(USERS_KEY);
    return stored === undefined ? [] : storedUsersSchema.parse(stored);
  },
  saveUsers(users: User[]): void {
    const serialized = JSON.stringify(users);
    storedUsersSchema.parse(JSON.parse(serialized));
    const previous = this.loadUsers();
    reserveSequenceAtLeast(
      storageKeys.userSequence,
      Math.max(
        0,
        ...mockUsers.map((user) => user.id),
        ...previous.map((user) => user.id),
        ...users.map((user) => user.id)
      )
    );
    localStorage.setItem(USERS_KEY, serialized);
  },
};
