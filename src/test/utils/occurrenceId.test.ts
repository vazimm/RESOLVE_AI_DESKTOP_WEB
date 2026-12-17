import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';

it.each([
  '',
  '0',
  '-1',
  '1.5',
  'abc',
  'OCC-1',
  '01',
  '2147483648',
  '9007199254740992',
])('rejeita parâmetro de rota inválido: %s', (value) => {
  expect(parseOccurrenceId(value)).toBeUndefined();
});

it('interpreta somente o ID numérico na rota e formata na apresentação', () => {
  expect(parseOccurrenceId('128')).toBe(128);
  expect(parseOccurrenceId('2147483647')).toBe(2147483647);
  expect(parseOccurrenceId(undefined)).toBeUndefined();
  expect(formatOccurrenceId(128)).toBe('OCC-128');
});
