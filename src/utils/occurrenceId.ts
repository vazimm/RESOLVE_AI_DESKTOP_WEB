export function formatOccurrenceId(id: number): string {
  return `OCC-${id}`;
}

export function parseOccurrenceId(
  value: string | undefined
): number | undefined {
  if (!value || !/^[1-9]\d*$/.test(value)) return undefined;
  const id = Number(value);
  return isDomainId(id) ? id : undefined;
}
import { isDomainId } from './domainId';
