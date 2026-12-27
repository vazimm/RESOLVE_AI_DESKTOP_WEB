import { useLocation, useNavigate } from 'react-router-dom';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { useOccurrenceList } from '@/hooks/useOccurrences';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function FinishedOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const filters = useAdminOccurrenceFilters();
  const list = useOccurrenceList('finished', filters.values);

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
        list={list}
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
