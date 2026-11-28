import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import { resetStorageForDevSession } from '@/utils/devSession';
import { storageKeys } from '@/utils/storageKeys';

const key = 'resolve-ai-occurrences';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

it('limpa somente dados da aplicação ao iniciar uma nova sessão Vite', () => {
  for (const storageKey of Object.values(storageKeys)) {
    localStorage.setItem(storageKey, 'dado anterior');
  }
  localStorage.setItem('outra-aplicacao', 'preservado');
  resetStorageForDevSession('servidor-a');
  for (const storageKey of Object.values(storageKeys)) {
    expect(localStorage.getItem(storageKey)).toBeNull();
    localStorage.setItem(storageKey, 'dado atual');
  }
  resetStorageForDevSession('servidor-a');
  resetStorageForDevSession(null);
  for (const storageKey of Object.values(storageKeys)) {
    expect(localStorage.getItem(storageKey)).toBe('dado atual');
  }
  resetStorageForDevSession('servidor-b');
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

it('restaura datas específicas e preserva dados legados e campos adicionais', () => {
  const legacy = {
    ...mockInitialOccurrences[0],
    category: undefined,
    priority: undefined,
    solutionApplied: undefined,
    solution: 'Solução preservada',
    description: '2024-01-15T00:00:00.000Z',
    metadata: {
      category: 'Hidráulica',
      priority: 'alta',
      legacyNote: 'manter',
    },
    extra: { note: 'manter' },
  };
  localStorage.setItem(key, JSON.stringify([legacy]));

  const loaded = OccurrenceStorage.load();
  expect(loaded).not.toBeNull();
  expect(loaded![0].createdAt).toBeInstanceOf(Date);
  expect(loaded![0].history[0].timestamp).toBeInstanceOf(Date);
  expect(loaded![0].description).toBe('2024-01-15T00:00:00.000Z');
  expect(loaded![0].category).toBe('Hidráulica');
  expect(loaded![0].priority).toBe('alta');
  expect(loaded![0].responsableId).toBe('admin-001');
  expect(loaded![0].solutionApplied).toBe('Solução preservada');

  OccurrenceStorage.save(loaded!);
  const saved = JSON.parse(localStorage.getItem(key)!);
  expect(saved[0].metadata.legacyNote).toBe('manter');
  expect(saved[0].extra.note).toBe('manter');
  expect(saved[0].responsableId).toBe('admin-001');
  expect(saved[0].solution).toBe('Solução preservada');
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
