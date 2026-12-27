import { useNavigate } from 'react-router-dom';
import { QueryStatus } from '@/components/QueryStatus';
import { useRecentOccurrences, useStatistics } from '@/hooks/useOccurrences';
import { statusLabels } from '@/utils/statusTransitions';
import { formatOccurrenceId } from '@/utils/occurrenceId';
import { getPriorityLabel } from '@/utils/priorityLabels';
import '@/styles/admin.css';

export default function Reports() {
  const navigate = useNavigate();
  const { data: stats, error, refetch } = useStatistics();
  const recent = useRecentOccurrences(10);

  if (!stats) return <QueryStatus error={error} refetch={refetch} />;

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Relatórios</h1>
          <p>Visão consolidada dos atendimentos e resultados.</p>
        </div>
        <button
          className="btn btn-secondary reports-desktop-back"
          onClick={() => navigate('/admin/dashboard')}
        >
          ← Voltar
        </button>
      </header>

      <div className="reports-grid">
        {/* Overview */}
        <div className="report-card">
          <h3>Visão Geral</h3>
          <div className="report-row">
            <span>Total de Ocorrências:</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="report-row">
            <span>Taxa de Conclusão:</span>
            <strong>{stats.completionRate}%</strong>
          </div>
          <div className="report-row">
            <span>Avaliações Registradas:</span>
            <strong>{stats.evaluated}</strong>
          </div>
          <div className="report-row">
            <span>Média de Avaliação:</span>
            <strong>{stats.averageRating} / 5.0</strong>
          </div>
        </div>

        {/* By Status */}
        <div className="report-card">
          <h3>Distribuição por Status</h3>
          <div className="report-row">
            <span>Análise Pendente:</span>
            <strong>{stats.byStatus.analise_pendente}</strong>
          </div>
          <div className="report-row">
            <span>Em Análise:</span>
            <strong>{stats.byStatus.em_analise}</strong>
          </div>
          <div className="report-row">
            <span>Em Atendimento:</span>
            <strong>{stats.byStatus.em_atendimento}</strong>
          </div>
          <div className="report-row">
            <span>Concluídas:</span>
            <strong style={{ color: '#27AE60' }}>
              {stats.byStatus.concluido}
            </strong>
          </div>
          <div className="report-row">
            <span>Canceladas:</span>
            <strong style={{ color: '#E74C3C' }}>
              {stats.byStatus.cancelado}
            </strong>
          </div>
        </div>

        {/* By Priority */}
        <div className="report-card">
          <h3>Distribuição por Prioridade</h3>
          <div className="report-row">
            <span>Baixa:</span>
            <strong>{stats.byPriority.baixa}</strong>
          </div>
          <div className="report-row">
            <span>Média:</span>
            <strong>{stats.byPriority.media}</strong>
          </div>
          <div className="report-row">
            <span>Alta:</span>
            <strong>{stats.byPriority.alta}</strong>
          </div>
          <div className="report-row">
            <span>Crítica:</span>
            <strong style={{ color: '#E74C3C' }}>
              {stats.byPriority.critica}
            </strong>
          </div>
        </div>

        {/* Summary Table */}
        <div className="report-card full-width">
          <h3>Resumo de Ocorrências Recentes</h3>
          <table style={{ width: '100%', marginTop: '12px' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>ID</th>
                <th style={{ textAlign: 'left' }}>Título</th>
                <th style={{ textAlign: 'left' }}>Prioridade</th>
                <th style={{ textAlign: 'left' }}>Status</th>
                <th style={{ textAlign: 'center' }}>Avaliação</th>
              </tr>
            </thead>
            <tbody>
              {recent.data?.map((o) => (
                <tr key={o.id} style={{ borderTop: '1px solid #ECF0F1' }}>
                  <td data-label="ID">{formatOccurrenceId(o.id)}</td>
                  <td data-label="Título">{o.title.substring(0, 30)}</td>
                  <td data-label="Prioridade">{getPriorityLabel(o.priority)}</td>
                  <td data-label="Status">{statusLabels[o.status]}</td>
                  <td data-label="Avaliação" style={{ textAlign: 'center' }}>
                    {o.rating !== undefined ? `${o.rating}★` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recent.data && (
            <QueryStatus error={recent.error} refetch={recent.refetch} />
          )}
        </div>
        <button className="btn btn-secondary reports-mobile-home" onClick={() => navigate('/admin/dashboard')}>
          Home
        </button>
      </div>
    </div>
  );
}
