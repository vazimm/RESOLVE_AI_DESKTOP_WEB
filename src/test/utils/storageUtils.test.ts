import type { Occurrence } from '@/interfaces';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { resetStorageForDevSession } from '@/utils/devSession';
import { storageKeys } from '@/utils/storageKeys';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';

const key = 'resolve-ai-occurrences';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it('limpa somente dados da aplicação ao iniciar uma nova sessão Vite', () => {
  for (const storageKey of Object.values(storageKeys)) {
    localStorage.setItem(storageKey, 'dado anterior');
  }
  localStorage.setItem('resolve-ai-occurrence-sequence-reserved-8', '1');
  localStorage.setItem('outra-aplicacao', 'preservado');
  resetStorageForDevSession('servidor-a');
  expect(
    localStorage.getItem('resolve-ai-occurrence-sequence-reserved-8')
  ).toBeNull();
  localStorage.setItem('resolve-ai-occurrence-sequence-reserved-9', '1');
  for (const storageKey of Object.values(storageKeys)) {
    expect(localStorage.getItem(storageKey)).toBeNull();
    localStorage.setItem(storageKey, 'dado atual');
  }
  resetStorageForDevSession('servidor-a');
  resetStorageForDevSession(null);
  expect(
    localStorage.getItem('resolve-ai-occurrence-sequence-reserved-9')
  ).toBe('1');
  for (const storageKey of Object.values(storageKeys)) {
    expect(localStorage.getItem(storageKey)).toBe('dado atual');
  }
  resetStorageForDevSession('servidor-b');
  expect(
    localStorage.getItem('resolve-ai-occurrence-sequence-reserved-9')
  ).toBeNull();
  for (const storageKey of Object.values(storageKeys)) {
    expect(localStorage.getItem(storageKey)).toBeNull();
  }
  expect(localStorage.getItem('outra-aplicacao')).toBe('preservado');
});

it('propaga falha de limpeza sem registrar a nova sessão', () => {
  resetStorageForDevSession('servidor-a');
  localStorage.setItem(storageKeys.occurrences, 'dados');
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('Armazenamento indisponível');
  });
  expect(() => resetStorageForDevSession('servidor-b')).toThrow(
    'Armazenamento indisponível'
  );
  expect(localStorage.getItem('resolve-ai-dev-session')).toBe('servidor-a');
  expect(localStorage.getItem(storageKeys.occurrences)).toBe('dados');
});

it('restaura datas específicas e preserva os campos da ocorrência', () => {
  const occurrence = {
    ...mockInitialOccurrences[0],
    solutionApplied: 'Solução preservada',
    description: '2024-01-15T00:00:00.000Z',
  };
  localStorage.setItem(key, JSON.stringify([occurrence]));

  const loaded = OccurrenceStorage.load();
  expect(loaded).not.toBeNull();
  expect(loaded![0].createdAt).toBeInstanceOf(Date);
  expect(loaded![0].history[0].timestamp).toBeInstanceOf(Date);
  expect(loaded![0].description).toBe('2024-01-15T00:00:00.000Z');
  expect(loaded![0].category).toBe(occurrence.category);
  expect(loaded![0].priority).toBe('alta');
  expect(loaded![0].responsableId).toBe(2);
  expect(loaded![0].solutionApplied).toBe('Solução preservada');

  OccurrenceStorage.save(loaded!);
  const saved = JSON.parse(localStorage.getItem(key)!);
  expect(saved[0].responsableId).toBe(2);
  expect(saved[0].solutionApplied).toBe('Solução preservada');
});

it('rejeita dados inválidos sem removê-los', () => {
  const raw = '[{"id":"incompleto"}]';
  localStorage.setItem(key, raw);
  expect(() => OccurrenceStorage.load()).toThrow();
  expect(localStorage.getItem(key)).toBe(raw);
});

it('rejeita datas inválidas sem substituir o conteúdo armazenado', () => {
  const raw = JSON.stringify([
    { ...mockInitialOccurrences[0], createdAt: 'data inválida' },
  ]);
  localStorage.setItem(key, raw);
  expect(() => OccurrenceStorage.load()).toThrow();
  expect(localStorage.getItem(key)).toBe(raw);
});

it('distingue armazenamento ausente de lista vazia', () => {
  expect(OccurrenceStorage.load()).toBeNull();
  localStorage.setItem(key, '[]');
  expect(OccurrenceStorage.load()).toEqual([]);
});

it('rejeita geração acima do limite INTEGER sem modificar ocorrências', async () => {
  const max = { ...mockInitialOccurrences[0], id: 2147483647, history: [] };
  OccurrenceStorage.save([max]);
  const raw = localStorage.getItem(key);
  await expect(
    OccurrenceStorage.create([max], (id) => ({ ...max, id }))
  ).rejects.toThrow('Limite de identificadores atingido.');
  expect(localStorage.getItem(key)).toBe(raw);
});

it('rejeita identificadores de ocorrências duplicados sem alterar os dados', () => {
  const duplicate = {
    ...mockInitialOccurrences[1],
    id: mockInitialOccurrences[0].id,
    history: [],
  };
  const raw = JSON.stringify([mockInitialOccurrences[0], duplicate]);
  localStorage.setItem(key, raw);
  expect(() => OccurrenceStorage.load()).toThrow('Identificadores duplicados');
  expect(localStorage.getItem(key)).toBe(raw);
});

it('preserva a sequência após exclusão e troca de usuário', async () => {
  const first = mockInitialOccurrences[0];
  OccurrenceStorage.save([first]);
  const created = await OccurrenceStorage.create([first], (id) => ({
    ...first,
    id,
    history: [],
  }));
  expect(created[1].id).toBe(2);
  OccurrenceStorage.save([]);
  UserStorage.saveSession(mockUsers[0]);
  UserStorage.clearSession();
  const next = await OccurrenceStorage.create([], (id) => ({
    ...first,
    id,
    history: [],
  }));
  expect(next[0].id).toBe(3);
  expect(OccurrenceStorage.load()![0].id).toBe(3);
});

it('reserva o ID mais alto antes de excluir dados que ainda não foram carregados', async () => {
  localStorage.setItem(
    key,
    JSON.stringify([{ ...mockInitialOccurrences[0], id: 20, history: [] }])
  );
  OccurrenceStorage.save([]);
  const created = await OccurrenceStorage.create([], (id) => ({
    ...mockInitialOccurrences[0],
    id,
    history: [],
  }));
  expect(created[0].id).toBe(21);
});

it('serializa criações simultâneas usando Web Locks quando disponível', async () => {
  const first = mockInitialOccurrences[0];
  OccurrenceStorage.save([first]);
  let queue = Promise.resolve();
  const request = jest.fn((_name: string, callback: () => Occurrence[]) => {
    const operation = queue.then(callback);
    queue = operation.then(() => undefined);
    return operation;
  });
  const previous = Object.getOwnPropertyDescriptor(navigator, 'locks');
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request },
  });
  try {
    await Promise.all([
      OccurrenceStorage.create([first], (id) => ({
        ...first,
        id,
        history: [],
      })),
      OccurrenceStorage.create([first], (id) => ({
        ...first,
        id,
        history: [],
      })),
    ]);
    expect(OccurrenceStorage.load()!.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(request).toHaveBeenCalledTimes(2);
  } finally {
    if (previous) Object.defineProperty(navigator, 'locks', previous);
    else Reflect.deleteProperty(navigator, 'locks');
  }
});

it('rejeita null armazenado para usuários e sessão sem sobrescrevê-lo', () => {
  expect(UserStorage.loadUsers()).toEqual([]);
  expect(UserStorage.loadSession()).toBeNull();
  localStorage.setItem('resolve-ai-registered-users', 'null');
  localStorage.setItem('resolve-ai-auth-user', 'null');
  expect(() => UserStorage.loadUsers()).toThrow();
  expect(() => UserStorage.loadSession()).toThrow();
  expect(localStorage.getItem('resolve-ai-registered-users')).toBe('null');
  expect(localStorage.getItem('resolve-ai-auth-user')).toBe('null');
});

it('rejeita eventos duplicados sem sobrescrever o armazenamento', () => {
  const occurrence = mockInitialOccurrences[0];
  const invalid = {
    ...occurrence,
    history: [...occurrence.history, occurrence.history[0]],
  };
  const raw = JSON.stringify([invalid]);
  localStorage.setItem(key, raw);
  expect(() => OccurrenceStorage.load()).toThrow('eventos duplicados');
  expect(localStorage.getItem(key)).toBe(raw);
});

it('rejeita IDs de usuários duplicados preservando os dados originais', () => {
  const usersKey = 'resolve-ai-registered-users';
  const raw = JSON.stringify([
    mockUsers[0],
    { ...mockUsers[0], email: 'outro@example.com' },
  ]);
  localStorage.setItem(usersKey, raw);
  expect(() => UserStorage.loadUsers()).toThrow('usuários duplicados');
  expect(localStorage.getItem(usersKey)).toBe(raw);
});

it('rejeita cadastro com ID já utilizado por usuário simulado', () => {
  const duplicate = {
    ...mockUsers[0],
    email: 'outro@example.com',
  };
  expect(() => UserStorage.saveUsers([duplicate])).toThrow(
    'usuários duplicados'
  );
  expect(localStorage.getItem('resolve-ai-registered-users')).toBeNull();
});

it('rejeita cadastros com email duplicado sem diferenciar maiúsculas', () => {
  const first = {
    ...mockUsers[0],
    id: 8,
    email: 'novo@example.com',
  };
  const second = { ...first, id: 9, email: 'NOVO@example.com' };
  expect(() => UserStorage.saveUsers([first, second])).toThrow(
    'Emails de usuários duplicados'
  );
  expect(localStorage.getItem('resolve-ai-registered-users')).toBeNull();
});
