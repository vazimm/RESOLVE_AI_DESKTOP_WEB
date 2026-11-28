import type { User } from '@/interfaces';

export const mockUsers: User[] = [
  {
    id: 'user-001',
    name: 'João Silva',
    email: 'joao@example.com',
    role: 'user',
    createdAt: new Date('2024-01-15'),
  },
  {
    id: 'admin-001',
    name: 'Maria Santos',
    email: 'maria@example.com',
    role: 'admin',
    createdAt: new Date('2024-01-10'),
  },
];

export function getUserById(id: string): User | undefined {
  return mockUsers.find((u) => u.id === id);
}

export function getUserByEmail(email: string): User | undefined {
  return mockUsers.find((u) => u.email === email);
}
