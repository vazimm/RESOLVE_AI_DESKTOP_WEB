import { useState } from 'react';
import type { OccurrenceFilterValues } from '@/interfaces';
import type { OccurrenceFilterField } from '@/types';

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
