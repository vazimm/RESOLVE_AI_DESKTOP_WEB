import { storageKeys } from './storageKeys';

const DEV_SESSION_KEY = 'resolve-ai-dev-session';

export function resetStorageForDevSession(sessionId: string | null): void {
  if (
    sessionId === null ||
    localStorage.getItem(DEV_SESSION_KEY) === sessionId
  ) {
    return;
  }

  for (const key of Object.values(storageKeys)) {
    localStorage.removeItem(key);
  }
  localStorage.setItem(DEV_SESSION_KEY, sessionId);
}
