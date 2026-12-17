import { useState } from 'react';
import type { Occurrence, OccurrenceFilterValues } from '@/interfaces';
import type { OccurrenceFilterField } from '@/types';
import { getCategoryLabel } from '@/utils/categories';
import {
  normalizeSearch,
  parseOccurrenceSearch,
} from '@/utils/occurrenceSearch';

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
  filters: OccurrenceFilterValues,
  options?: {
    getPeriodDate?: (occurrence: Occurrence) => Date | undefined;
    getSearchValues?: (occurrence: Occurrence) => string[];
  }
): Occurrence[] {
  const query = parseOccurrenceSearch(filters.search);
  const now = Date.now();
  const since = filters.period.days
    ? now - Number(filters.period.days) * 24 * 60 * 60 * 1000
    : null;
  return occurrences.filter((occurrence) => {
    const date = options?.getPeriodDate
      ? options.getPeriodDate(occurrence)
      : occurrence.createdAt;
    return (
      (!filters.status || occurrence.status === filters.status) &&
      (!filters.priority || occurrence.priority === filters.priority) &&
      (since === null ||
        (date !== undefined &&
          date.getTime() >= since &&
          date.getTime() <= now)) &&
      (query.id === undefined || occurrence.id === query.id) &&
      (!query.text ||
        [
          occurrence.title,
          occurrence.description,
          occurrence.category,
          getCategoryLabel(occurrence.category),
          occurrence.location,
          ...(options?.getSearchValues?.(occurrence) ?? []),
        ].some((value) => normalizeSearch(value).includes(query.text)))
    );
  });
}
