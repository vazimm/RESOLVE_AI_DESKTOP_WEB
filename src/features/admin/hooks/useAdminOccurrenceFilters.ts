import { useSearchParams } from 'react-router-dom';
import type { OccurrenceFilterField } from '@/types';

export function useAdminOccurrenceFilters() {
  const [params, setParams] = useSearchParams();
  const values = {
    search: params.get('search') ?? '',
    status: params.get('status') ?? '',
    priority: params.get('priority') ?? '',
    period: { days: params.get('period') ?? '' },
  };
  const onChange = (field: OccurrenceFilterField, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value);
    else next.delete(field);
    setParams(next, { replace: true });
  };
  const onClear = () => {
    const next = new URLSearchParams(params);
    for (const field of ['search', 'status', 'priority', 'period']) {
      next.delete(field);
    }
    setParams(next, { replace: true });
  };
  return { values, onChange, onClear };
}
