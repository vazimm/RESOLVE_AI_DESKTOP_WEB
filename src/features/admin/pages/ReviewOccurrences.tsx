import { useLocation, useNavigate } from 'react-router-dom';
import { useOccurrence } from '@/app/providers';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function ReviewOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { occurrences } = useOccurrence();
  const filters = useAdminOccurrenceFilters();
  const filtered = filterOccurrences(
    occurrences.filter(
      (occurrence) =>
        occurrence.status === 'analise_pendente' &&
        occurrence.responsableId == null
    ),
    filters.values
  );
  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Revisar ocorrências</h1>
          <p>Analise solicitações sem responsável.</p>
        </div>
      </header>
      <OccurrenceFilters {...filters} periodOptions={[3, 7, 15]} />
      <OccurrenceTable
        occurrences={filtered}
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
