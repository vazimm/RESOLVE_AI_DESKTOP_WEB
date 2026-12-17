export const storageKeys = {
  occurrences: 'resolve-ai-occurrences',
  users: 'resolve-ai-registered-users',
  session: 'resolve-ai-auth-user',
  token: 'auth_token',
  occurrenceSequence: 'resolve-ai-occurrence-sequence',
  eventSequence: 'resolve-ai-event-sequence',
  userSequence: 'resolve-ai-user-sequence',
} as const;

export const occurrenceReservationPrefix = `${storageKeys.occurrenceSequence}-reserved-`;
