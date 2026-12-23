import { useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import '@/styles/admin.css';
import type { Priority } from '@/types';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { useNavigate } from 'react-router-dom';
import { getOccurrenceStats } from '../occurrenceStats';

const priorityLabels: Record<Priority, string> = {
  baixa: 'baixa',
  media: 'média',
  alta: 'alta',
  critica: 'crítica',
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { occurrences } = useOccurrence();

  const stats = getOccurrenceStats(occurrences);
  const recentOccurrences = [...occurrences]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 3);

  return (
    <div className="admin-container admin-dashboard">
      <header className="admin-header">
        <div>
          <h1>Visão geral</h1>
          <p>Acompanhe as solicitações e os atendimentos.</p>
        </div>
      </header>

      <div className="dashboard-stats">
        <div className="stat-card">
          <h3>Total</h3>
          <div className="stat-value">{stats.total}</div>
          <p className="dashboard-stat-detail">
            Concluídas: {stats.byStatus.concluido} · Canceladas:{' '}
            {stats.byStatus.cancelado}
          </p>
        </div>
        <div className="stat-card">
          <h3>Abertas</h3>
          <div className="stat-value">
            {stats.byStatus.analise_pendente + stats.byStatus.em_analise}
          </div>
          <p className="dashboard-stat-detail">
            Análise pendente: {stats.byStatus.analise_pendente} · Em análise:{' '}
            {stats.byStatus.em_analise}
          </p>
        </div>
        <div className="stat-card">
          <h3>Em andamento</h3>
          <div className="stat-value">{stats.byStatus.em_atendimento}</div>
          <p className="dashboard-stat-detail">
            Em atendimento: {stats.byStatus.em_atendimento}
          </p>
        </div>
      </div>

      <section
        className="dashboard-recent"
        aria-labelledby="dashboard-recent-title"
      >
        <h2 id="dashboard-recent-title">Ocorrências recentes</h2>
        {recentOccurrences.length === 0 ? (
          <p>Nenhuma ocorrência registrada.</p>
        ) : (
          <div className="dashboard-recent-list">
            {recentOccurrences.map((occurrence) => (
              <article className="dashboard-recent-item" key={occurrence.id}>
                <div>
                  <h3>{occurrence.title}</h3>
                  <p>
                    {formatOccurrenceId(occurrence.id)} &nbsp;•&nbsp; Prioridade{' '}
                    {occurrence.priority
                      ? priorityLabels[occurrence.priority]
                      : 'não definida'}
                  </p>
                </div>
                <StatusBadge status={occurrence.status} />
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="dashboard-actions">
        <button
          className="btn btn-primary"
          onClick={() => navigate('/admin/occurrences')}
        >
          Ver minhas ocorrências
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => navigate('/admin/reports')}
        >
          Ver Relatórios
        </button>
      </div>
    </div>
  );
}
