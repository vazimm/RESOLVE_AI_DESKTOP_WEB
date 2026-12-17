import type { Occurrence, User } from '@/interfaces';
import { UserStorage } from './userStorage';

export function getAssignableUsers(): User[] {
  const users = UserStorage.getAllUsers();
  return users.filter(
    (user, index) =>
      user.role === 'admin' &&
      users.findIndex((candidate) => candidate.id === user.id) === index
  );
}

export function getCurrentResponsible(
  occurrence: Occurrence
): { id: number; name: string } | undefined {
  const id = occurrence.responsableId;
  if (!id) return undefined;
  return UserStorage.getUserById(id);
}
