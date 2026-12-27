import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { QueryStatus } from '@/components/QueryStatus';
import { useOccurrence, useRefreshOccurrences } from '@/hooks/useOccurrences';
import { prioritySchema } from '@/schemas';
import { assumeOccurrence, cancelOccurrence } from '@/services/api';
import { getCategoryLabel } from '@/utils/categories';
import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';
import { priorityLabels } from '@/utils/priorityLabels';
import '@/styles/admin.css';

export default function ReviewOccurrence() {
  const { id } = useParams<{ id: string }>();
  return <ReviewOccurrenceContent key={id} id={id} />;
}

function ReviewOccurrenceContent({ id }: { id: string | undefined }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const {
    occurrence,
    notFound,
    error: loadError,
    refetch,
  } = useOccurrence(parseOccurrenceId(id));
  const refreshOccurrences = useRefreshOccurrences();
  const [priority, setPriority] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const back = () =>
    navigate({ pathname: '/admin/occurrences/review', search });

  if (!occurrence && !notFound) {
    return <QueryStatus error={loadError} refetch={refetch} />;
  }
  if (
    !occurrence ||
    (!isSubmitting &&
      (occurrence.status !== 'analise_pendente' ||
        occurrence.responsableId != null))
  ) {
    return (
      <div className="admin-container">
        <h1>Ocorrência indisponível para revisão</h1>
        <p>A ocorrência não existe ou não está mais aguardando revisão.</p>
        <button type="button" className="btn btn-secondary" onClick={back}>
          Voltar para revisão
        </button>
      </div>
    );
  }

  const submit = async (action: () => Promise<void>) => {
    setIsSubmitting(true);
    setError('');
    try {
      await action();
      navigate(
        { pathname: '/admin/occurrences/review', search },
        { replace: true }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível concluir.'
      );
      setIsSubmitting(false);
    }
    void refreshOccurrences();
  };
  const assume = async () => {
    const parsed = prioritySchema.safeParse(priority);
    if (!parsed.success) {
      setError('Selecione uma prioridade válida.');
      return;
    }
    await submit(() => assumeOccurrence(occurrence.id, parsed.data));
  };
  const cancel = async () => {
    if (!reason.trim()) {
      setError('Motivo é obrigatório para cancelar');
      return;
    }
    await submit(() => cancelOccurrence(occurrence.id, reason.trim()));
  };

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Revisão da ocorrência {formatOccurrenceId(occurrence.id)}</h1>
          <p>Analise a solicitação antes de assumir ou cancelar.</p>
        </div>
        <button type="button" className="btn btn-secondary desktop-detail-back" onClick={back}>
          Voltar para revisão
        </button>
      </header>
      <section
        className="card admin-occurrence-detail"
        aria-label="Revisão da ocorrência"
      >
        <h2>{occurrence.title}</h2>
        <p>{occurrence.description}</p>
        <p>Categoria: {getCategoryLabel(occurrence.category)}</p>
        <p>Localização: {occurrence.location}</p>
        {occurrence.photoDataUrl && (
          <img
            src={occurrence.photoDataUrl}
            alt="Foto da ocorrência"
            className="admin-occurrence-photo"
          />
        )}
        <div className="form-group">
          <label htmlFor="review-priority">Prioridade</label>
          <select
            id="review-priority"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              setError('');
            }}
          >
            <option value="">Selecione uma prioridade</option>
            {Object.entries(priorityLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          type="button"
          className="btn btn-primary"
          onClick={assume}
          disabled={isSubmitting}
        >
          Confirmar e assumir ocorrência
        </button>
        <div className="form-group">
          <label htmlFor="review-reason">Motivo do cancelamento</label>
          <textarea
            id="review-reason"
            value={reason}
            maxLength={500}
            onChange={(event) => {
              setReason(event.target.value);
              setError('');
            }}
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={cancel}
          disabled={isSubmitting}
        >
          Cancelar ocorrência
        </button>
      </section>
      <button type="button" className="btn btn-secondary mobile-detail-back" onClick={back}>
        Voltar para revisão
      </button>
    </div>
  );
}
