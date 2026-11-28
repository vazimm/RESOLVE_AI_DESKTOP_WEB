import type { OccurrenceFilterField } from '@/types';

export interface OccurrenceFilterValues {
  search: string;
  status: string;
  priority: string;
  period: { days: string };
}

export interface OccurrenceFiltersProps {
  values: OccurrenceFilterValues;
  onChange: (field: OccurrenceFilterField, value: string) => void;
  onClear: () => void;
}
