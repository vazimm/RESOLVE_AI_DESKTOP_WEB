import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useOccurrence } from '@/app/providers';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { filterOccurrences } from '@/hooks/useOccurrenceFilters';
import { isStatusFinal } from '@/utils/statusTransitions';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function ManageOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { user } = useAuth();
  const { occurrences } = useOccurrence();
  const filters = useAdminOccurrenceFilters();
  const filtered = filterOccurrences(
    occurrences.filter(
      (occurrence) =>
        user?.role === 'admin' &&
        occurrence.responsableId === user.id &&
        !isStatusFinal(occurrence.status)
    ),
    filters.values
  );

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Minhas ocorrências administrativas</h1>
          <p>Gerencie seus atendimentos.</p>
        </div>
      </header>
      <OccurrenceFilters {...filters} />
      <OccurrenceTable
        occurrences={filtered}
        actionLabel="Abrir atendimento"
        onSelect={(occurrence) =>
          navigate({
            pathname: `/admin/occurrences/${occurrence.id}/attendance`,
            search,
          })
        }
      />
    </div>
  );
}
