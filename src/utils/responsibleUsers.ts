import { mockUsers } from '@/test/mocks/users';
import type { Occurrence, User } from '@/interfaces';
import { UserStorage } from './userStorage';

export function getAssignableUsers(): User[] {
  const users = [...mockUsers, ...UserStorage.loadUsers()];
  return users.filter(
    (user, index) =>
      user.role === 'admin' &&
      users.findIndex((candidate) => candidate.id === user.id) === index
  );
}

export function getCurrentResponsible(
  occurrence: Occurrence
): { id: string | number; name: string } | undefined {
  const id = occurrence.responsableId;
  if (!id) return undefined;
  const user = mockUsers.find((candidate) => candidate.id === id);
  if (user) return user;
  for (const event of [...occurrence.history].reverse()) {
    const metadata = event.metadata;
    if (
      event.type === 'assignee_assigned' &&
      (typeof metadata?.assigneeId === 'string' ||
        typeof metadata?.assigneeId === 'number') &&
      String(metadata.assigneeId) === id &&
      typeof metadata.assigneeName === 'string'
    ) {
      return { id: metadata.assigneeId, name: metadata.assigneeName };
    }
    if (
      event.type === 'assignee_changed' &&
      (typeof metadata?.newAssigneeId === 'string' ||
        typeof metadata?.newAssigneeId === 'number') &&
      String(metadata.newAssigneeId) === id &&
      typeof metadata.newAssigneeName === 'string'
    ) {
      return { id: metadata.newAssigneeId, name: metadata.newAssigneeName };
    }
  }
  return UserStorage.loadUsers().find((candidate) => candidate.id === id);
}
