import { filterOccurrences } from '@/hooks/useOccurrenceFilters';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';
import { parseOccurrenceSearch } from '@/utils/occurrenceSearch';

it.each([
  ['2', 2, ''],
  ['OCC-2', 2, ''],
  ['occ-2', 2, ''],
  ['OCC 2', 2, ''],
  ['Ocorrência 2', 2, ''],
  ['ocorrencia 2', 2, ''],
  ['ID 2', 2, ''],
  ['chamado 2', 2, ''],
  ['protocolo 2', 2, ''],
  ['registro 2', 2, ''],
  ['cozinha 2 andar', undefined, 'cozinha 2 andar'],
  ['sala 15', undefined, 'sala 15'],
  ['problema no bloco 3', undefined, 'problema no bloco 3'],
  ['vazamento no 2º andar', undefined, 'vazamento no 2º andar'],
  ['lâmpada 220V', undefined, 'lampada 220v'],
  ['2º andar', undefined, '2º andar'],
  ['220V', undefined, '220v'],
  ['2 cozinha', 2, 'cozinha'],
  ['OCC-2 cozinha', 2, 'cozinha'],
  ['cozinha ocorrência 2', 2, 'cozinha'],
  ['OCC-2 bloco 3', 2, 'bloco 3'],
  ['  OcOrRÊnCiA :  2   cozinha  ', 2, 'cozinha'],
  ['id 0', undefined, 'id 0'],
  ['id 2kg', undefined, 'id 2kg'],
  ['id 2.5', undefined, 'id 2.5'],
  ['id 2147483647', 2147483647, ''],
  ['id 2147483648', undefined, 'id 2147483648'],
  ['id 9007199254740991', undefined, 'id 9007199254740991'],
  ['id 9007199254740992', undefined, 'id 9007199254740992'],
] as const)(
  'interpreta %s sem confundir texto e identificador',
  (query, id, text) => {
    expect(parseOccurrenceSearch(query)).toEqual(
      id === undefined ? { text } : { id, text }
    );
  }
);

it('combina ID exato e texto normalizado com os filtros existentes', () => {
  const records = [2, 12, 20, 25].map((id) => ({
    ...mockInitialOccurrences[0],
    id,
    title: 'Vazamento na cozinha',
    history: [],
  }));
  const filters = {
    search: 'OCC-2 COZÍNHA',
    status: '',
    priority: '',
    period: { days: '' },
  };
  expect(
    filterOccurrences(records, filters).map((record) => record.id)
  ).toEqual([2]);
  expect(
    filterOccurrences(records, { ...filters, search: 'OCC-2 jardim' })
  ).toEqual([]);
});
