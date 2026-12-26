import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth, useOccurrence } from '@/app/providers';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { prioritySchema } from '@/schemas';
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
  const { user } = useAuth();
  const { occurrences, assumeOccurrence, saveAttendance } = useOccurrence();
  const [priority, setPriority] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const occurrence = occurrences.find(
    (item) => item.id === parseOccurrenceId(id)
  );
  const back = () =>
    navigate({ pathname: '/admin/occurrences/review', search });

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

  const assume = async () => {
    const parsed = prioritySchema.safeParse(priority);
    if (!parsed.success) {
      setError('Selecione uma prioridade válida.');
      return;
    }
    setIsSubmitting(true);
    const result = await assumeOccurrence(occurrence.id, parsed.data);
    setIsSubmitting(false);
    if (!result.success)
      setError(result.error ?? 'Não foi possível assumir a ocorrência.');
    else
      navigate(
        { pathname: '/admin/occurrences/review', search },
        { replace: true }
      );
  };
  const cancel = async () => {
    if (!user) {
      setError('Usuário não autenticado.');
      return;
    }
    setIsSubmitting(true);
    const result = await saveAttendance(
      occurrence.id,
      { status: 'cancelado', cancellationReason: reason },
      user
    );
    setIsSubmitting(false);
    if (!result.success)
      setError(result.error ?? 'Não foi possível cancelar a ocorrência.');
    else
      navigate(
        { pathname: '/admin/occurrences/review', search },
        { replace: true }
      );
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
      <div className="admin-review-history">
        <HistoryTimeline history={occurrence.history} />
      </div>
      <button type="button" className="btn btn-secondary mobile-detail-back" onClick={back}>
        Voltar para revisão
      </button>
    </div>
  );
}
