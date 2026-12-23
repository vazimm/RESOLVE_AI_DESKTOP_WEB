import { useAuth, useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { getCategoryLabel } from '@/utils/categories';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { useNavigate } from 'react-router-dom';
import '@/styles/occurrences.css';

export function MyOccurrences() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { occurrences } = useOccurrence();

  const userOccurrences = occurrences.filter((o) => o.createdById === user?.id);
  const recentOccurrences = [...userOccurrences]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 3);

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
          <div className="stat-value">
            {
              userOccurrences.filter(
                (o) =>
                  o.status === 'analise_pendente' || o.status === 'em_analise'
              ).length
            }
          </div>
        </div>
        <div className="stat-card">
          <h3>Em atendimento</h3>
          <div className="stat-value">
            {
              userOccurrences.filter((o) => o.status === 'em_atendimento')
                .length
            }
          </div>
        </div>
        <div className="stat-card">
          <h3>Concluídas</h3>
          <div className="stat-value">
            {userOccurrences.filter((o) => o.status === 'concluido').length}
          </div>
        </div>
      </div>
      <div className="content-wrapper">
        <h2>Últimas ocorrências</h2>

        {userOccurrences.length === 0 ? (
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
            {recentOccurrences.map((occ) => (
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
                      {occ.priority
                        ? occ.priority.charAt(0).toUpperCase() +
                          occ.priority.slice(1)
                        : 'Não definida'}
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
