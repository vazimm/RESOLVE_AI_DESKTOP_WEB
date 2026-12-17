import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { initializeStorage } from '@/utils/devSession';
import { createCommentEvent } from '@/utils/eventFactory';
import { storageKeys } from '@/utils/storageKeys';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';

afterEach(() => {
  localStorage.clear();
});

it('mantém sequências independentes e não reutiliza IDs após remoção', () => {
  const firstUserId = UserStorage.nextUserId([]);
  const user = { ...mockUsers[0], id: firstUserId, email: 'novo@example.com' };
  UserStorage.saveUsers([user]);
  const firstEvent = createCommentEvent(1, 'Primeiro', user);
  UserStorage.saveUsers([]);
  expect(UserStorage.nextUserId([])).toBe(firstUserId + 1);
  expect(createCommentEvent(1, 'Segundo', mockUsers[0]).id).toBe(
    firstEvent.id + 1
  );
});

it('invalida armazenamento experimental uma vez e preserva recargas', () => {
  localStorage.setItem(storageKeys.users, 'formato incompatível');
  localStorage.setItem(storageKeys.eventSequence, '99');
  initializeStorage(null);
  expect(localStorage.getItem(storageKeys.users)).toBeNull();
  expect(localStorage.getItem(storageKeys.eventSequence)).toBeNull();
  localStorage.setItem(storageKeys.eventSequence, '8');
  initializeStorage(null);
  expect(localStorage.getItem(storageKeys.eventSequence)).toBe('8');
});

it('rejeita autores órfãos e metadados incompatíveis sem gravar', () => {
  const occurrence = mockInitialOccurrences[0];
  const orphan = {
    ...occurrence,
    history: [{ ...occurrence.history[0], authorId: 999 }],
  };
  expect(() => OccurrenceStorage.save([orphan])).toThrow('Autor do histórico');
  const invalid = {
    ...occurrence,
    history: [
      { ...occurrence.history[0], type: 'comment_added', metadata: {} },
    ],
  };
  localStorage.setItem(storageKeys.occurrences, JSON.stringify([invalid]));
  expect(() => OccurrenceStorage.load()).toThrow();
});

it('preserva snapshot histórico quando dados atuais do usuário mudam', () => {
  const user = { ...mockUsers[0], id: 3, email: 'novo@example.com' };
  UserStorage.saveUsers([user]);
  const event = createCommentEvent(1, 'Comentário', user);
  const occurrence = {
    ...mockInitialOccurrences[0],
    createdById: user.id,
    history: [event],
  };
  OccurrenceStorage.save([occurrence]);
  UserStorage.saveUsers([{ ...user, name: 'Novo nome' }]);
  expect(UserStorage.getUserById(user.id)?.name).toBe('Novo nome');
  expect(OccurrenceStorage.load()?.[0].history[0].authorSnapshot.name).toBe(
    user.name
  );
});
