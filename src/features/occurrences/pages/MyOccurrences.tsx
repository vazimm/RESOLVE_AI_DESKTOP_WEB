import { QueryStatus } from '@/components/QueryStatus';
import { StatusBadge } from '@/components/StatusBadge';
import { useRequesterSummary } from '@/hooks/useOccurrences';
import { getCategoryLabel } from '@/utils/categories';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { getPriorityLabel } from '@/utils/priorityLabels';
import { useNavigate } from 'react-router-dom';
import '@/styles/occurrences.css';

export function MyOccurrences() {
  const navigate = useNavigate();
  const { data: summary, error, refetch } = useRequesterSummary();

  if (!summary) return <QueryStatus error={error} refetch={refetch} />;

  return (
    <div className="occurrences-container">
      <header className="occurrences-header">
        <div>
          <h1>Minhas ocorrências</h1>
          <p>Acompanhe o andamento dos seus registros.</p>
        </div>
        <button
          onClick={() => navigate('/app/occurrences/new')}
          className="btn btn-primary"
        >
          + Nova ocorrência
        </button>
      </header>
      <div className="dashboard-stats">
        <div className="stat-card">
          <h3>Abertas</h3>
          <div className="stat-value">{summary.open}</div>
        </div>
        <div className="stat-card">
          <h3>Em atendimento</h3>
          <div className="stat-value">{summary.inProgress}</div>
        </div>
        <div className="stat-card">
          <h3>Concluídas</h3>
          <div className="stat-value">{summary.finished}</div>
        </div>
      </div>
      <div className="content-wrapper">
        <h2>Últimas ocorrências</h2>

        {summary.recent.length === 0 ? (
          <div className="empty-state">
            <p>Você ainda não tem nenhuma ocorrência registrada.</p>
            <button
              onClick={() => navigate('/app/occurrences/new')}
              className="btn-primary"
            >
              Registrar Primeira Ocorrência
            </button>
          </div>
        ) : (
          <div className="occurrences-list">
            {summary.recent.map((occ) => (
              <div key={occ.id} className="occurrence-card">
                <div className="occurrence-header">
                  <h3>{occ.title}</h3>
                  <StatusBadge status={occ.status} />
                </div>

                <div className="occurrence-info">
                  <p className="description">{occ.description}</p>
                  <div className="meta">
                    <span>{formatOccurrenceId(occ.id)}</span>
                    <span className="category">
                      {getCategoryLabel(occ.category)}
                    </span>
                    <span className="location">{occ.location}</span>
                    <span className={`priority priority-${occ.priority}`}>
                      {getPriorityLabel(occ.priority)}
                    </span>
                  </div>
                </div>

                <div className="occurrence-actions">
                  <button
                    onClick={() => navigate(`/app/occurrences/${occ.id}`)}
                    className="btn-secondary"
                  >
                    Visualizar detalhes da ocorrência
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
