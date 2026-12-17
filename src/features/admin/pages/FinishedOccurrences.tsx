import { useLocation, useNavigate } from 'react-router-dom';
import { useOccurrence } from '@/app/providers';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';
import { getFinalizationEvent } from '@/utils/finalization';
import { getCurrentResponsible } from '@/utils/responsibleUsers';
import { isStatusFinal } from '@/utils/statusTransitions';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function FinishedOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { occurrences } = useOccurrence();
  const filters = useAdminOccurrenceFilters();
  const filtered = filterOccurrences(
    occurrences.filter((occurrence) => isStatusFinal(occurrence.status)),
    filters.values,
    {
      getPeriodDate: (occurrence) =>
        getFinalizationEvent(occurrence)?.timestamp,
      getSearchValues: (occurrence) => [
        occurrence.responsableId?.toString() ?? '',
        getCurrentResponsible(occurrence)?.name ?? '',
      ],
    }
  );
  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Ocorrências Finalizadas</h1>
          <p>Consulte ocorrências concluídas ou canceladas.</p>
        </div>
      </header>
      <OccurrenceFilters
        {...filters}
        statusOptions={['concluido', 'cancelado']}
        statusLabelsOverride={{
          concluido: 'Concluídas',
          cancelado: 'Canceladas',
        }}
        allStatusesLabel="Todas"
      />
      <OccurrenceTable
        occurrences={filtered}
        actionLabel="Ver detalhes"
        onSelect={(occurrence) =>
          navigate({
            pathname: `/admin/occurrences/finished/${occurrence.id}`,
            search,
          })
        }
      />
    </div>
  );
}
