const referenceTerms = [
  'occ',
  'ocorrencia',
  'id',
  'chamado',
  'protocolo',
  'registro',
];
const numericToken = '(\\d+)(?![\\p{L}\\p{N}_.])';
const referencePattern = new RegExp(
  `(?<![\\p{L}\\p{N}_])(?:${referenceTerms.join('|')})(?:\\s*[-:#]\\s*|\\s+)${numericToken}`,
  'u'
);
const leadingPattern = new RegExp(`^${numericToken}(?=\\s|$)`, 'u');

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function parseOccurrenceSearch(value: string): {
  id?: number;
  text: string;
} {
  const normalized = normalizeSearch(value);
  const match =
    referencePattern.exec(normalized) ?? leadingPattern.exec(normalized);
  if (!match) return { text: normalized };
  const id = Number(match[1]);
  if (!isDomainId(id)) return { text: normalized };
  return {
    id,
    text: `${normalized.slice(0, match.index)} ${normalized.slice(match.index + match[0].length)}`
      .trim()
      .replace(/\s+/g, ' '),
  };
}
import { isDomainId } from './domainId';
