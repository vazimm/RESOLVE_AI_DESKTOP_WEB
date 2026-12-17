import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  AuthProvider,
  OccurrenceProvider,
  useOccurrence,
} from '@/app/providers';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { mockUsers } from '@/test/mocks/users';
import { OccurrenceStorage } from '@/utils/storageUtils';
import { UserStorage } from '@/utils/userStorage';
import type { Priority } from '@/types';
function Wrapper({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <OccurrenceProvider>{children}</OccurrenceProvider>
    </AuthProvider>
  );
}
afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});
it('rejeita prioridade inválida e ocorrências ausentes, atribuídas ou finalizadas sem gerar eventos', async () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    priority: null,
    responsableId: null,
    solutionApplied: undefined,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  const assigned = {
    ...mockInitialOccurrences[1],
    status: 'analise_pendente' as const,
    responsableId: 2,
  };
  const cancelled = { ...mockInitialOccurrences[3], responsableId: null };
  OccurrenceStorage.save([pending, assigned, cancelled]);
  UserStorage.saveSession(mockUsers[1]);
  const { result } = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  const before = localStorage.getItem('resolve-ai-occurrences');
  expect(
    (await result.current.assumeOccurrence(pending.id, '' as Priority)).success
  ).toBe(false);
  expect((await result.current.assumeOccurrence(999, 'alta')).success).toBe(
    false
  );
  expect(
    (await result.current.assumeOccurrence(assigned.id, 'alta')).success
  ).toBe(false);
  expect(
    (await result.current.assumeOccurrence(cancelled.id, 'alta')).success
  ).toBe(false);
  expect(localStorage.getItem('resolve-ai-occurrences')).toBe(before);
});
it('revalida a atribuição consecutiva e bloqueia atendimento de outro administrador', async () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    priority: null,
    responsableId: null,
    solutionApplied: undefined,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[1]);
  const { result, unmount } = renderHook(() => useOccurrence(), {
    wrapper: Wrapper,
  });
  await act(async () => {
    expect(
      (await result.current.assumeOccurrence(pending.id, 'alta')).success
    ).toBe(true);
    expect(
      (await result.current.assumeOccurrence(pending.id, 'baixa')).success
    ).toBe(false);
  });
  const saved = OccurrenceStorage.load()![0];
  expect(saved.history).toHaveLength(pending.history.length + 3);
  const other = { ...mockUsers[1], id: 6, email: 'outro@example.com' };
  UserStorage.saveUsers([other]);
  expect(
    (
      await result.current.saveAttendance(
        pending.id,
        { priority: 'baixa' },
        other
      )
    ).success
  ).toBe(false);
  unmount();
  UserStorage.saveSession(other);
  const otherSession = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  expect(
    (
      await otherSession.result.current.saveAttendance(
        pending.id,
        { priority: 'baixa' },
        other
      )
    ).success
  ).toBe(false);
  expect(OccurrenceStorage.load()![0]).toEqual(saved);
});
it('rejeita usuário comum e preserva dados quando a gravação falha', async () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    priority: null,
    responsableId: null,
    solutionApplied: undefined,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[0]);
  const user = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  expect(
    (await user.result.current.assumeOccurrence(pending.id, 'alta')).success
  ).toBe(false);
  user.unmount();
  UserStorage.saveSession(mockUsers[1]);
  const admin = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Sem espaço');
  });
  expect(
    await admin.result.current.assumeOccurrence(pending.id, 'alta')
  ).toMatchObject({ success: false, error: 'Sem espaço' });
  expect(OccurrenceStorage.load()![0]).toEqual(pending);
  expect(admin.result.current.occurrences[0]).toEqual(pending);
});
it('permite cancelar pendente sem assumir nem atribuir prioridade', async () => {
  const pending = {
    ...mockInitialOccurrences[0],
    status: 'analise_pendente' as const,
    priority: null,
    responsableId: null,
    solutionApplied: undefined,
    history: mockInitialOccurrences[0].history.slice(0, 1),
  };
  OccurrenceStorage.save([pending]);
  UserStorage.saveSession(mockUsers[1]);
  const { result } = renderHook(() => useOccurrence(), { wrapper: Wrapper });
  await act(async () => {
    expect(
      (
        await result.current.saveAttendance(
          pending.id,
          { status: 'cancelado', cancellationReason: 'Duplicada' },
          mockUsers[1]
        )
      ).success
    ).toBe(true);
  });
  const saved = OccurrenceStorage.load()![0];
  expect(saved).toMatchObject({
    status: 'cancelado',
    priority: null,
    responsableId: null,
  });
  expect(
    saved.history.slice(pending.history.length).map((event) => event.type)
  ).toEqual(['status_changed']);
});
