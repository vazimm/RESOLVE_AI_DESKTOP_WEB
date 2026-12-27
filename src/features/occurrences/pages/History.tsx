import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '@/components/StatusBadge';
import { OccurrenceFilters } from '@/components/OccurrenceFilters';
import { Pagination } from '@/components/Pagination';
import { QueryStatus } from '@/components/QueryStatus';
import { useOccurrenceFilters } from '@/hooks/useOccurrenceFilters';
import { useOccurrenceList } from '@/hooks/useOccurrences';
import { canEvaluateOccurrence, hasEvaluation } from '@/utils/occurrenceRules';
import { isStatusFinal } from '@/utils/statusTransitions';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { getPriorityLabel } from '@/utils/priorityLabels';
import '@/styles/occurrences.css';

export default function History() {
  const navigate = useNavigate();
  const filters = useOccurrenceFilters();
  const list = useOccurrenceList('own', filters.values);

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

      {!list.occurrences ? (
        <QueryStatus error={list.error} refetch={list.refetch} />
      ) : list.occurrences.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#7F8C8D' }}>
          <p>Nenhuma ocorrência encontrada</p>
        </div>
      ) : (
        <div className="occurrences-grid">
          {list.occurrences.map((occurrence) => {
            const canEvaluate = canEvaluateOccurrence(occurrence);

            return (
              <div
                key={occurrence.id}
                className="card"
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
      {!!list.occurrences?.length && <Pagination {...list} />}
    </div>
  );
}
