import { useId } from 'react';
import type { OccurrenceFiltersProps } from '@/interfaces';
import { priorityLabels } from '@/utils/priorityLabels';
import { statusLabels } from '@/utils/statusTransitions';
import '@/styles/components/OccurrenceFilters.css';

export function OccurrenceFilters({
  values,
  onChange,
  onClear,
  periodOptions = [7, 30, 90],
  statusOptions,
  statusLabelsOverride,
  allStatusesLabel = 'Todos os status',
}: OccurrenceFiltersProps) {
  const id = useId();
  const selectableStatuses = statusOptions
    ? statusOptions.map((value) => ({
        value,
        label: statusLabelsOverride?.[value] ?? statusLabels[value],
      }))
    : Object.entries(statusLabels).map(([value, label]) => ({ value, label }));

  return (
    <div className="filter-bar occurrence-filters">
      <label htmlFor={`${id}-search`}>Buscar ocorrência:</label>
      <input
        id={`${id}-search`}
        type="search"
        value={values.search}
        onChange={(event) => onChange('search', event.target.value)}
        placeholder="Buscar ocorrência"
        maxLength={200}
      />
      {selectableStatuses.length > 0 && (
        <>
          <label
            htmlFor={`${id}-status`}
            className="occurrence-filters-status-label"
          >
            Filtrar por Status:
          </label>
          <select
            id={`${id}-status`}
            value={values.status}
            onChange={(event) => onChange('status', event.target.value)}
          >
            <option value="">{allStatusesLabel}</option>
            {selectableStatuses.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor={`${id}-period`}>Período:</label>
      <select
        id={`${id}-period`}
        value={values.period.days}
        onChange={(event) => onChange('period', event.target.value)}
      >
        <option value="">Todos</option>
        {periodOptions.map((days) => (
          <option key={days} value={days}>
            Últimos {days} dias
          </option>
        ))}
      </select>
      <label htmlFor={`${id}-priority`}>Prioridade:</label>
      <select
        id={`${id}-priority`}
        value={values.priority}
        onChange={(event) => onChange('priority', event.target.value)}
      >
        <option value="">Todas as prioridades</option>
        {Object.entries(priorityLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-secondary" onClick={onClear}>
        Limpar filtros
      </button>
    </div>
  );
}
