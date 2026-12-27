import { useLocation, useNavigate } from 'react-router-dom';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { useOccurrenceList } from '@/hooks/useOccurrences';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function ReviewOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const filters = useAdminOccurrenceFilters();
  // Todas aguardam análise, então não há status para filtrar.
  const list = useOccurrenceList('review', { ...filters.values, status: '' });

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Revisar ocorrências</h1>
          <p>Analise solicitações sem responsável.</p>
        </div>
      </header>
      <OccurrenceFilters
        {...filters}
        periodOptions={[3, 7, 15]}
        statusOptions={[]}
      />
      <OccurrenceTable
        list={list}
        actionLabel="Revisar ocorrência"
        onSelect={(occurrence) =>
          navigate({
            pathname: `/admin/occurrences/review/${occurrence.id}`,
            search,
          })
        }
      />
    </div>
  );
}
