import { useState } from 'react';
import type { Occurrence, OccurrenceFilterValues } from '@/interfaces';
import type { OccurrenceFilterField } from '@/types';
import { getCategoryLabel } from '@/utils/categories';

const emptyFilters: OccurrenceFilterValues = {
  search: '',
  status: '',
  priority: '',
  period: { days: '' },
};

export function useOccurrenceFilters() {
  const [values, setValues] = useState<OccurrenceFilterValues>(emptyFilters);

  const onChange = (field: OccurrenceFilterField, value: string) => {
    if (field === 'period') {
      setValues((previous) => ({
        ...previous,
        period: { days: value },
      }));
    } else {
      setValues((previous) => ({ ...previous, [field]: value }));
    }
  };

  const onClear = () => setValues(emptyFilters);

  return { values, onChange, onClear };
}

export function filterOccurrences(
  occurrences: Occurrence[],
  filters: OccurrenceFilterValues
): Occurrence[] {
  const query = filters.search.trim().toLocaleLowerCase('pt-BR');
  const now = Date.now();
  const since = filters.period.days
    ? now - Number(filters.period.days) * 24 * 60 * 60 * 1000
    : null;
  return occurrences.filter(
    (occurrence) =>
      (!filters.status || occurrence.status === filters.status) &&
      (!filters.priority || occurrence.priority === filters.priority) &&
      (since === null ||
        (occurrence.createdAt.getTime() >= since &&
          occurrence.createdAt.getTime() <= now)) &&
      (!query ||
        [
          occurrence.id,
          occurrence.title,
          occurrence.description,
          occurrence.category,
          getCategoryLabel(occurrence.category),
          occurrence.category === 'outro' ? 'outros' : occurrence.category,
          occurrence.location,
        ].some((value) => value.toLocaleLowerCase('pt-BR').includes(query)))
  );
}
