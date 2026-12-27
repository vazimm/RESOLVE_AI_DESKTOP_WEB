import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers';
import { QueryStatus } from '@/components/QueryStatus';
import {
  useAssignableUsers,
  useOccurrence,
  useRefreshOccurrences,
} from '@/hooks/useOccurrences';
import type { AttendanceChanges, Occurrence } from '@/interfaces';
import { updateAttendance } from '@/services/api';
import { getFinalizationEvent } from '@/utils/finalization';
import { getRequesterName } from '@/utils/occurrenceRules';
import { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import {
  validTransitions,
  statusLabels,
  isStatusFinal,
} from '@/utils/statusTransitions';
import { priorityLabels } from '@/utils/priorityLabels';
import { updateOccurrenceSchema } from '@/schemas';
import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';
import '@/styles/admin.css';

function getChangedFields(
  occurrence: Occurrence,
  data: AttendanceChanges
): AttendanceChanges {
  const changes: AttendanceChanges = {};
  if (data.responsable && data.responsable !== occurrence.responsableId)
    changes.responsable = data.responsable;
  if (data.priority && data.priority !== occurrence.priority)
    changes.priority = data.priority;
  if (data.status && data.status !== occurrence.status)
    changes.status = data.status;
  if (
    data.solutionApplied !== undefined &&
    data.solutionApplied !== (occurrence.solutionApplied ?? '')
  )
    changes.solutionApplied = data.solutionApplied;
  if (data.cancellationReason)
    changes.cancellationReason = data.cancellationReason;
  return changes;
}

type Feedback = { type: 'success' | 'error'; text: string };

export default function AttendanceForm() {
  const { id } = useParams<{ id: string }>();
  return <AttendanceFormContent key={id} />;
}

function AttendanceFormContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const { user } = useAuth();
  const { occurrence, notFound, error, refetch } = useOccurrence(
    parseOccurrenceId(id)
  );
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  if (!occurrence && !notFound) {
    return <QueryStatus error={error} refetch={refetch} />;
  }

  if (!occurrence) {
    return (
      <div className="admin-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Ocorrência não encontrada</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate({ pathname: '/admin/occurrences', search })}
            style={{ marginTop: '20px' }}
          >
            Voltar para Gerenciar Ocorrências
          </button>
        </div>
      </div>
    );
  }

  if (occurrence.responsableId !== user?.id) {
    return (
      <div className="admin-container">
        <h2>Acesso negado</h2>
        <p>Somente o responsável pode acessar este atendimento.</p>
      </div>
    );
  }

  // Uma versão nova recria o formulário com os dados atuais da ocorrência.
  return (
    <AttendanceFields
      key={occurrence.version}
      occurrence={occurrence}
      feedback={feedback}
      setFeedback={setFeedback}
    />
  );
}

function AttendanceFields({
  occurrence,
  feedback,
  setFeedback,
}: {
  occurrence: Occurrence;
  feedback: Feedback | null;
  setFeedback: (feedback: Feedback | null) => void;
}) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const responsibleUsers = useAssignableUsers();
  const refreshOccurrences = useRefreshOccurrences();
  const [formData, setFormData] = useState({
    responsable: occurrence.responsableId?.toString() ?? '',
    priority: occurrence.priority ?? '',
    status: occurrence.status,
    solutionApplied: occurrence.solutionApplied ?? '',
    cancellationReason: getFinalizationEvent(occurrence)?.metadata.reason ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFeedback(null);
    if (errors[name]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFeedback(null);
    const isCancelling = formData.status === 'cancelado';
    const validation = updateOccurrenceSchema.safeParse(
      isCancelling
        ? {
            status: formData.status,
            cancellationReason: formData.cancellationReason,
          }
        : {
            responsable: Number(formData.responsable),
            priority: formData.priority,
            status: formData.status,
            solutionApplied: formData.solutionApplied,
          }
    );
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        fieldErrors[String(issue.path[0])] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const changes = getChangedFields(occurrence, validation.data);
    if (Object.keys(changes).length === 0) {
      setFeedback({ type: 'success', text: 'Nenhuma alteração foi feita' });
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAttendance(occurrence.id, occurrence.version, changes);
      if (changes.responsable) {
        // Depois da transferência, só o novo responsável acessa o atendimento.
        navigate({ pathname: '/admin/occurrences', search });
        void refreshOccurrences();
        return;
      }
      setFeedback({ type: 'success', text: 'Atendimento salvo com sucesso!' });
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof Error ? error.message : 'Erro ao salvar atendimento',
      });
    }
    await refreshOccurrences();
    setIsSubmitting(false);
  };

  const isFinal = isStatusFinal(occurrence.status);
  const assignableUsers = responsibleUsers.data ?? [];
  const knownResponsible = assignableUsers.some(
    (r) => String(r.id) === formData.responsable
  );

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Atendimento {formatOccurrenceId(occurrence.id)}</h1>
          <p>{occurrence.title}</p>
        </div>
        <button
          className="btn btn-secondary attendance-desktop-back"
          onClick={() => navigate({ pathname: '/admin/occurrences', search })}
        >
          ← Voltar
        </button>
      </header>

      <div className="attendance-form-container">
        {/* Occurrence Info */}
        <div className="card">
          <h3>{occurrence.title}</h3>
          <p>{occurrence.description}</p>
          <div
            style={{
              marginTop: '12px',
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            <StatusBadge status={occurrence.status} />
            <span style={{ color: '#7F8C8D', fontSize: '12px' }}>
              Criado por: {getRequesterName(occurrence)}
            </span>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="card">
          {feedback?.type === 'success' && (
            <div
              role="status"
              style={{
                padding: '12px',
                backgroundColor: '#D5F4E6',
                color: '#27AE60',
                borderRadius: '4px',
                marginBottom: '16px',
              }}
            >
              ✓ {feedback.text}
            </div>
          )}

          {(feedback?.type === 'error' || responsibleUsers.error) && (
            <div
              role="alert"
              style={{
                padding: '12px',
                backgroundColor: '#FADBD8',
                color: '#E74C3C',
                borderRadius: '4px',
                marginBottom: '16px',
                borderLeft: '4px solid #E74C3C',
              }}
            >
              {feedback?.type === 'error'
                ? feedback.text
                : 'Não foi possível carregar os responsáveis administrativos.'}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="responsable">Responsável</label>
            <select
              id="responsable"
              name="responsable"
              value={formData.responsable}
              onChange={handleChange}
              disabled={isFinal || formData.status === 'cancelado'}
            >
              {formData.responsable && !knownResponsible && (
                <option value={formData.responsable} disabled>
                  {occurrence.responsableName ?? formData.responsable}
                </option>
              )}
              {assignableUsers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {errors.responsable && (
              <span className="error-message">{errors.responsable}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="priority">Prioridade</label>
            <select
              id="priority"
              name="priority"
              value={formData.priority}
              onChange={handleChange}
              disabled={isFinal || formData.status === 'cancelado'}
            >
              {Object.entries(priorityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {errors.priority && (
              <span className="error-message">{errors.priority}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="status">Status *</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              disabled={isFinal}
              required
            >
              <option value={occurrence.status}>
                {statusLabels[occurrence.status]} (atual)
              </option>
              {validTransitions[occurrence.status]?.map((status) => (
                <option key={status} value={status}>
                  {statusLabels[status]}
                </option>
              ))}
            </select>
            {errors.status && (
              <span className="error-message">{errors.status}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="solutionApplied">Solução Aplicada</label>
            <textarea
              id="solutionApplied"
              name="solutionApplied"
              value={formData.solutionApplied}
              onChange={handleChange}
              placeholder="Descreva a solução aplicada..."
              maxLength={5000}
              rows={4}
              disabled={isFinal || formData.status === 'cancelado'}
            />
            {errors.solutionApplied && (
              <span className="error-message">{errors.solutionApplied}</span>
            )}
          </div>

          {formData.status === 'cancelado' && (
            <div className="form-group">
              {!isFinal && (
                <p>
                  O cancelamento não salva alterações de responsável, prioridade
                  ou solução.
                </p>
              )}
              <label htmlFor="cancellationReason">
                Motivo do Cancelamento *
              </label>
              <textarea
                id="cancellationReason"
                name="cancellationReason"
                value={formData.cancellationReason}
                onChange={handleChange}
                placeholder="Explique por que a ocorrência foi cancelada..."
                maxLength={500}
                rows={3}
                disabled={isFinal}
                required
              />
              {errors.cancellationReason && (
                <span role="alert" className="error-message">
                  {errors.cancellationReason}
                </span>
              )}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                navigate({ pathname: '/admin/occurrences', search })
              }
            >
              Cancelar
            </button>
            {!isFinal && (
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                Salvar Alterações
              </button>
            )}
            {isFinal && (
              <div style={{ padding: '12px', color: '#7F8C8D' }}>
                Ocorrência finalizada - somente leitura
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
