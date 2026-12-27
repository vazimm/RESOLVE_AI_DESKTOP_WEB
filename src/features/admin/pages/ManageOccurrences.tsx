import { useLocation, useNavigate } from 'react-router-dom';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { useOccurrenceList } from '@/hooks/useOccurrences';
import { OccurrenceTable } from '../components/OccurrenceTable';
import { useAdminOccurrenceFilters } from '../hooks/useAdminOccurrenceFilters';
import '@/styles/admin.css';

export default function ManageOccurrences() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const filters = useAdminOccurrenceFilters();
  const list = useOccurrenceList('attendances', filters.values);

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Minhas ocorrências administrativas</h1>
          <p>Gerencie seus atendimentos.</p>
        </div>
      </header>
      <OccurrenceFilters
        {...filters}
        statusOptions={['em_analise', 'em_atendimento']}
      />
      <OccurrenceTable
        list={list}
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
