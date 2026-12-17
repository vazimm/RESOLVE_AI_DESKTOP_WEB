import { MAX_DOMAIN_ID } from './domainId';

export function reserveSequenceAtLeast(key: string, minimum: number): void {
  const raw = localStorage.getItem(key);
  const current = raw === null ? 0 : Number(raw);
  if (!Number.isInteger(current) || current < 0 || current > MAX_DOMAIN_ID) {
    throw new Error('Sequência de identificadores inválida.');
  }
  if (!Number.isInteger(minimum) || minimum < 0 || minimum > MAX_DOMAIN_ID) {
    throw new Error('Identificador de sequência inválido.');
  }
  if (minimum > current) localStorage.setItem(key, String(minimum));
}

export function nextSequenceId(key: string): number {
  reserveSequenceAtLeast(key, 0);
  const next = Number(localStorage.getItem(key) ?? 0) + 1;
  if (next > MAX_DOMAIN_ID)
    throw new Error('Limite de identificadores atingido.');
  localStorage.setItem(key, String(next));
  return next;
}
