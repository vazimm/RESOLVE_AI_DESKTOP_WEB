import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers';
import { useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import {
  filterOccurrences,
  useOccurrenceFilters,
} from '@/hooks/useOccurrenceFilters';
import { canEvaluateOccurrence, hasEvaluation } from '@/utils/occurrenceRules';
import { isStatusFinal } from '@/utils/statusTransitions';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { getPriorityLabel } from '@/utils/priorityLabels';
import { Pagination } from '@/components/Pagination';
import { usePagination } from '@/hooks/usePagination';
import '@/styles/occurrences.css';

export default function History() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { occurrences } = useOccurrence();

  const filters = useOccurrenceFilters();
  const userOccurrences = filterOccurrences(
    occurrences.filter((occ) => occ.createdById === user?.id),
    filters.values
  );
  const pagination = usePagination(userOccurrences.length);

  if (!user) {
    return (
      <div className="occurrences-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Usuário não autenticado</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/login')}
            style={{ marginTop: '20px' }}
          >
            Ir para Login
          </button>
        </div>
      </div>
    );
  }

  const handleViewDetails = (id: number) => {
    navigate(`/app/occurrences/${id}`);
  };

  const handleEvaluate = (id: number) => {
    navigate(`/app/occurrences/${id}/evaluate`);
  };

  return (
    <div className="occurrences-container">
      <header className="occurrences-header">
        <div>
          <h1>Histórico de ocorrências</h1>
          <p>Consulte os registros e a evolução dos atendimentos.</p>
        </div>
      </header>

      <OccurrenceFilters {...filters} />

      {userOccurrences.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#7F8C8D' }}>
          <p>Nenhuma ocorrência encontrada</p>
        </div>
      ) : (
        <div className="occurrences-grid">
          {userOccurrences.map((occurrence, index) => {
            const canEvaluate = canEvaluateOccurrence(occurrence);

            return (
              <div
                key={occurrence.id}
                className={`card${pagination.isVisible(index) ? '' : ' page-hidden'}`}
                style={{ padding: '16px' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h4 style={{ marginTop: 0 }}>
                      {formatOccurrenceId(occurrence.id)}
                    </h4>
                    <p
                      style={{
                        marginTop: '8px',
                        marginBottom: '8px',
                        fontWeight: 'bold',
                      }}
                    >
                      {occurrence.title}
                    </p>
                    <p style={{ color: '#7F8C8D', fontSize: '14px' }}>
                      {occurrence.description.substring(0, 80)}
                      {occurrence.description.length > 80 ? '...' : ''}
                    </p>
                    <div
                      style={{
                        marginTop: '12px',
                        display: 'flex',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <StatusBadge status={occurrence.status} />
                      <span
                        style={{
                          padding: '4px 8px',
                          backgroundColor: '#E8F4F8',
                          borderRadius: '4px',
                          fontSize: '12px',
                          color: '#2C3E50',
                        }}
                      >
                        {getPriorityLabel(occurrence.priority)}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: '16px',
                    display: 'flex',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    className="btn btn-primary"
                    onClick={() => handleViewDetails(occurrence.id)}
                    style={{ fontSize: '12px', padding: '6px 12px' }}
                  >
                    Visualizar detalhes da ocorrência
                  </button>
                  {canEvaluate && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleEvaluate(occurrence.id)}
                      style={{ fontSize: '12px', padding: '6px 12px' }}
                    >
                      Avaliar
                    </button>
                  )}
                  {isStatusFinal(occurrence.status) &&
                    hasEvaluation(occurrence) && (
                      <span
                        style={{
                          fontSize: '12px',
                          color: '#27AE60',
                          alignSelf: 'center',
                        }}
                      >
                        ✓ Avaliada
                      </span>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {userOccurrences.length > 0 && <Pagination {...pagination} />}
    </div>
  );
}
