import { occurrenceReservationPrefix, storageKeys } from './storageKeys';

const DEV_SESSION_KEY = 'resolve-ai-dev-session';
const STORAGE_VERSION_KEY = 'resolve-ai-storage-version';
const STORAGE_VERSION = '2';

function clearApplicationStorage(): void {
  const reservations: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(occurrenceReservationPrefix)) reservations.push(key);
  }
  for (const key of [...Object.values(storageKeys), ...reservations]) {
    localStorage.removeItem(key);
  }
}

export function resetStorageForDevSession(sessionId: string | null): void {
  if (
    sessionId === null ||
    localStorage.getItem(DEV_SESSION_KEY) === sessionId
  ) {
    return;
  }
  clearApplicationStorage();
  localStorage.setItem(DEV_SESSION_KEY, sessionId);
}

export function initializeStorage(sessionId: string | null): void {
  if (localStorage.getItem(STORAGE_VERSION_KEY) !== STORAGE_VERSION) {
    clearApplicationStorage();
    localStorage.setItem(STORAGE_VERSION_KEY, STORAGE_VERSION);
  }
  resetStorageForDevSession(sessionId);
}
