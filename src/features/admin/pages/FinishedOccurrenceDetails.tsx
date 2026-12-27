import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { QueryStatus } from '@/components/QueryStatus';
import { StatusBadge } from '@/components/StatusBadge';
import { useOccurrence } from '@/hooks/useOccurrences';
import { getCategoryLabel } from '@/utils/categories';
import { getFinalizationEvent } from '@/utils/finalization';
import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';
import { priorityLabels } from '@/utils/priorityLabels';
import { isStatusFinal } from '@/utils/statusTransitions';
import '@/styles/admin.css';

export default function FinishedOccurrenceDetails() {
  const { id } = useParams<{ id: string }>();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { occurrence, notFound, error, refetch } = useOccurrence(
    parseOccurrenceId(id)
  );
  const back = () =>
    navigate({ pathname: '/admin/occurrences/finished', search });
  if (!occurrence && !notFound) {
    return <QueryStatus error={error} refetch={refetch} />;
  }
  if (!occurrence || !isStatusFinal(occurrence.status)) {
    return (
      <div className="admin-container">
        <h1>Ocorrência finalizada não encontrada</h1>
        <button type="button" className="btn btn-secondary" onClick={back}>
          Voltar para finalizadas
        </button>
      </div>
    );
  }
  const finalization = getFinalizationEvent(occurrence);
  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Detalhes da ocorrência finalizada</h1>
          <p>Consulta somente leitura.</p>
        </div>
        <button type="button" className="btn btn-secondary desktop-detail-back" onClick={back}>
          Voltar para finalizadas
        </button>
      </header>
      <section
        aria-label="Detalhes da ocorrência finalizada"
        className="admin-occurrence-detail"
      >
        <div className="card">
          <h2>
            {formatOccurrenceId(occurrence.id)} — {occurrence.title}
          </h2>
          <p>{occurrence.description}</p>
          <p>Categoria: {getCategoryLabel(occurrence.category)}</p>
          <p>Localização: {occurrence.location}</p>
          <p>
            Status: <StatusBadge status={occurrence.status} />
          </p>
          <p>
            Prioridade:{' '}
            {occurrence.priority
              ? priorityLabels[occurrence.priority]
              : 'Não definida'}
          </p>
          <p>
            Responsável:{' '}
            {occurrence.responsableId
              ? (occurrence.responsableName ?? occurrence.responsableId)
              : 'Não atribuído'}
          </p>
          <p>Data de criação: {occurrence.createdAt.toLocaleString('pt-BR')}</p>
          <p>
            Data de finalização:{' '}
            {finalization
              ? finalization.timestamp.toLocaleString('pt-BR')
              : 'Não disponível'}
          </p>
          <p>
            Autor do encerramento:{' '}
            {finalization?.authorSnapshot.name ?? 'Não disponível'}
          </p>
          {occurrence.status === 'cancelado' && (
            <p>
              Motivo do cancelamento:{' '}
              {typeof finalization?.metadata?.reason === 'string' &&
              finalization.metadata.reason.trim()
                ? finalization.metadata.reason
                : 'Não disponível'}
            </p>
          )}
          {occurrence.solutionApplied && (
            <p>Solução aplicada: {occurrence.solutionApplied}</p>
          )}
          {occurrence.rating !== undefined && (
            <p>
              Avaliação: {occurrence.rating} de 5
              {occurrence.evaluationComment
                ? ` — ${occurrence.evaluationComment}`
                : ''}
            </p>
          )}
          {occurrence.photoDataUrl && (
            <img
              src={occurrence.photoDataUrl}
              alt="Foto da ocorrência"
              className="admin-occurrence-photo"
            />
          )}
        </div>
        <HistoryTimeline history={occurrence.history} />
      </section>
      <button type="button" className="btn btn-secondary mobile-detail-back" onClick={back}>
        Voltar para finalizadas
      </button>
    </div>
  );
}
