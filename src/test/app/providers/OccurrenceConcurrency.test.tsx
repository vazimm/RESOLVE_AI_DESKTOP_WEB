import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  AuthProvider,
  OccurrenceProvider,
  useOccurrence,
  useAuth,
} from '@/app/providers';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <OccurrenceProvider>{children}</OccurrenceProvider>
    </AuthProvider>
  );
}

let originalLocks: PropertyDescriptor | undefined;

beforeEach(() => {
  localStorage.clear();
  originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
  let queue = Promise.resolve();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: (_name: string, operation: () => unknown) => {
        const result = queue.then(operation);
        queue = result.then(
          () => undefined,
          () => undefined
        );
        return result;
      },
    },
  });
});

afterEach(() => {
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  localStorage.clear();
});

it('preserva comentários concorrentes de providers com estados antigos', async () => {
  const occurrence = mockInitialOccurrences[0];
  OccurrenceStorage.save([occurrence]);
  UserStorage.saveSession(mockUsers[0]);
  const first = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const second = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  await act(async () => {
    await Promise.all([
      first.result.current.addComment(occurrence.id, 'Primeiro', mockUsers[0]),
      second.result.current.addComment(occurrence.id, 'Segundo', mockUsers[0]),
    ]);
  });
  expect(
    OccurrenceStorage.load()![0]
      .history.slice(-2)
      .map((event) =>
        event.type === 'comment_added' ? event.metadata.comment : undefined
      )
  ).toEqual(['Primeiro', 'Segundo']);
});

it('revalida a autoatribuição concorrente antes da segunda alteração', async () => {
  const occurrence = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    responsableId: null,
    priority: null,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([occurrence]);
  UserStorage.saveSession(mockUsers[1]);
  const first = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const second = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  let outcomes: boolean[] = [];
  await act(async () => {
    outcomes = (
      await Promise.all([
        first.result.current.assumeOccurrence(occurrence.id, 'alta'),
        second.result.current.assumeOccurrence(occurrence.id, 'baixa'),
      ])
    ).map((result) => result.success);
  });
  expect(outcomes).toEqual([true, false]);
  const saved = OccurrenceStorage.load()![0];
  expect(saved.priority).toBe('alta');
  expect(saved.history).toHaveLength(occurrence.history.length + 3);
});

it('recusa uma operação pendente quando outra aba troca a sessão', async () => {
  const occurrence = mockInitialOccurrences[0];
  OccurrenceStorage.save([occurrence]);
  UserStorage.saveSession(mockUsers[0]);
  const { result } = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const operation = result.current.addComment(
    occurrence.id,
    'Comentário',
    mockUsers[0]
  );
  UserStorage.saveSession(mockUsers[1]);
  await expect(operation).rejects.toThrow('sessão foi alterada');
  expect(OccurrenceStorage.load()![0].history).toHaveLength(
    occurrence.history.length
  );
});

it('não cria ocorrência se a sessão mudar enquanto aguarda o bloqueio', async () => {
  UserStorage.saveSession(mockUsers[0]);
  const { result } = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const operation = result.current.createOccurrence({
    title: 'Porta quebrada',
    description: 'Porta quebrada no corredor',
    category: 'manutencao',
    location: 'Corredor',
    createdBy: mockUsers[0],
  });
  UserStorage.saveSession(mockUsers[1]);
  await expect(operation).rejects.toThrow('sessão foi alterada');
  expect(OccurrenceStorage.load()).toBeNull();
});

it('coordena a leitura inicial com a criação em outra aba', async () => {
  const original = mockInitialOccurrences[0];
  const raw = JSON.stringify([original]);
  localStorage.setItem('resolve-ai-occurrences', raw);
  UserStorage.saveSession(mockUsers[0]);
  const first = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const second = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(raw);
  await act(async () => {
    await second.result.current.createOccurrence({
      title: 'Porta quebrada',
      description: 'Porta quebrada no corredor',
      category: 'manutencao',
      location: 'Corredor',
      createdBy: mockUsers[0],
    });
  });
  const saved = OccurrenceStorage.load()!;
  expect(saved.map((item) => item.id)).toEqual([1, 2]);
  expect(saved[0].history.every((event) => event.occurrenceId === 1)).toBe(
    true
  );
  expect(first.result.current.occurrences[0].id).toBe(1);
});

it('permite apenas uma avaliação quando duas abas avaliam simultaneamente', async () => {
  const occurrence = mockInitialOccurrences[2];
  OccurrenceStorage.save([occurrence]);
  UserStorage.saveSession(mockUsers[0]);
  const first = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const second = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  let outcomes: PromiseSettledResult<void>[] = [];
  await act(async () => {
    outcomes = await Promise.allSettled([
      first.result.current.evaluateOccurrence(
        occurrence.id,
        4,
        'Boa',
        mockUsers[0]
      ),
      second.result.current.evaluateOccurrence(
        occurrence.id,
        1,
        'Ruim',
        mockUsers[0]
      ),
    ]);
  });

  expect(outcomes.map((item) => item.status)).toEqual([
    'fulfilled',
    'rejected',
  ]);
  const saved = OccurrenceStorage.load()![0];
  expect(saved.rating).toBe(4);
  expect(
    saved.history.filter((event) => event.type === 'evaluated')
  ).toHaveLength(1);
});

it('preserva cadastros concorrentes de abas diferentes', async () => {
  const first = renderHook(() => useAuth(), { wrapper: Wrapper });
  const second = renderHook(() => useAuth(), { wrapper: Wrapper });
  await act(async () => {
    await Promise.all([
      first.result.current.signup(
        'Primeiro',
        'primeiro@example.com',
        'password'
      ),
      second.result.current.signup(
        'Segundo',
        'segundo@example.com',
        'password'
      ),
    ]);
  });
  expect(
    UserStorage.loadUsers()
      .map((user) => user.email)
      .sort()
  ).toEqual(['primeiro@example.com', 'segundo@example.com']);
});
