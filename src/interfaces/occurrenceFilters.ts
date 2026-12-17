import type { OccurrenceFilterField, OccurrenceStatus } from '@/types';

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
  periodOptions?: readonly number[];
  statusOptions?: readonly OccurrenceStatus[];
  statusLabelsOverride?: Partial<Record<OccurrenceStatus, string>>;
  allStatusesLabel?: string;
}
