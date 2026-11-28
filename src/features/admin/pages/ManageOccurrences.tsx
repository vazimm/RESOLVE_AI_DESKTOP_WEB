import { useNavigate } from 'react-router-dom';
import { useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import {
  filterOccurrences,
  useOccurrenceFilters,
} from '@/hooks/useOccurrenceFilters';
import '@/styles/admin.css';

export default function ManageOccurrences() {
  const navigate = useNavigate();
  const { occurrences } = useOccurrence();
  const filters = useOccurrenceFilters();
  const filteredOccurrences = filterOccurrences(occurrences, filters.values);

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Ocorrências</h1>
          <p>Gerencie os registros recebidos.</p>
        </div>
      </header>

      <OccurrenceFilters {...filters} />

      {filteredOccurrences.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#7F8C8D' }}>
          <p>Nenhuma ocorrência encontrada</p>
        </div>
      ) : (
        <div className="admin-table">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Título</th>
                <th>Usuário</th>
                <th>Status</th>
                <th>Prioridade</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredOccurrences.map((occurrence) => (
                <tr key={occurrence.id}>
                  <td>#{occurrence.id}</td>
                  <td>{occurrence.title}</td>
                  <td>{occurrence.createdBy.name}</td>
                  <td>
                    <StatusBadge status={occurrence.status} />
                  </td>
                  <td>{occurrence.priority}</td>
                  <td>
                    <button
                      className="btn btn-primary"
                      style={{ padding: '4px 12px', fontSize: '12px' }}
                      onClick={() =>
                        navigate(
                          `/admin/occurrences/${occurrence.id}/attendance`
                        )
                      }
                    >
                      Abrir atendimento
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
