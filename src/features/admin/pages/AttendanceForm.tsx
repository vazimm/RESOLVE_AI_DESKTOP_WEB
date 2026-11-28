import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers';
import { useOccurrence } from '@/app/providers';
import { useState } from 'react';
import {
  getAssignableUsers,
  getCurrentResponsible,
} from '@/utils/responsibleUsers';
import { StatusBadge } from '@/components/StatusBadge';
import {
  validTransitions,
  statusLabels,
  isStatusFinal,
} from '@/utils/statusTransitions';
import { priorityLabels } from '@/utils/priorityLabels';
import { updateOccurrenceSchema } from '@/schemas';
import type { z } from 'zod';
import '@/styles/admin.css';

export default function AttendanceForm() {
  const { id } = useParams<{ id: string }>();
  return <AttendanceFormContent key={id} />;
}

function AttendanceFormContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { occurrences, saveAttendance } = useOccurrence();

  const occurrence = occurrences.find((o) => o.id === id);
  const [responsibleUsers] = useState(() => {
    try {
      return { users: getAssignableUsers(), error: '' };
    } catch (error) {
      console.error('Erro ao carregar responsáveis:', error);
      return {
        users: [],
        error: 'Não foi possível carregar os responsáveis administrativos.',
      };
    }
  });

  const cancellationEvent = occurrence?.history.findLast(
    (event) =>
      event.type === 'status_changed' &&
      event.metadata?.newStatus === 'cancelado'
  );
  const cancellationReason = cancellationEvent?.metadata?.reason;
  const [formData, setFormData] = useState({
    responsable: occurrence?.responsableId ?? '',
    priority: occurrence?.priority ?? 'media',
    status: occurrence?.status ?? 'analise_pendente',
    solutionApplied: occurrence?.solutionApplied ?? '',
    cancellationReason:
      typeof cancellationReason === 'string' ? cancellationReason : '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState('');

  if (!id || !occurrence) {
    return (
      <div className="admin-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Ocorrência não encontrada</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/admin/occurrences')}
            style={{ marginTop: '20px' }}
          >
            Voltar para Gerenciar Ocorrências
          </button>
        </div>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="admin-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Acesso negado</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/')}
            style={{ marginTop: '20px' }}
          >
            Voltar ao inicio
          </button>
        </div>
      </div>
    );
  }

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
    setSuccessMessage('');
    if (errors[name]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSuccessMessage('');
    const data: z.infer<typeof updateOccurrenceSchema> =
      formData.status === 'cancelado'
        ? {
            status: 'cancelado',
            cancellationReason: formData.cancellationReason,
          }
        : {
            ...formData,
            responsable: formData.responsable || undefined,
            cancellationReason: undefined,
          };
    const validation = updateOccurrenceSchema.safeParse(data);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        fieldErrors[String(issue.path[0] ?? 'form')] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const result = saveAttendance(id, validation.data, user);
    if (!result.success) {
      setErrors({ form: result.error ?? 'Erro ao salvar atendimento' });
    } else {
      setFormData((previous) => ({
        ...previous,
        ...(validation.data.status === 'cancelado'
          ? {
              responsable: occurrence.responsableId ?? '',
              priority: occurrence.priority,
              solutionApplied: occurrence.solutionApplied ?? '',
            }
          : {}),
        cancellationReason: validation.data.cancellationReason ?? '',
      }));
      setSuccessMessage(
        result.changed
          ? 'Atendimento salvo com sucesso!'
          : 'Nenhuma alteração foi feita'
      );
    }
  };

  const isFinal = isStatusFinal(occurrence.status);
  const knownResponsible = responsibleUsers.users.some(
    (r) => r.id === formData.responsable
  );

  return (
    <div className="admin-container">
      <header className="admin-header">
        <div>
          <h1>Atendimento #{occurrence.id}</h1>
          <p>{occurrence.title}</p>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => navigate('/admin/occurrences')}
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
              Criado por: {occurrence.createdBy.name}
            </span>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="card">
          {successMessage && (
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
              ✓ {successMessage}
            </div>
          )}

          {(errors.form || responsibleUsers.error) && (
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
              {errors.form || responsibleUsers.error}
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
              <option value="" disabled={Boolean(occurrence.responsableId)}>
                Selecione um responsável
              </option>
              {formData.responsable && !knownResponsible && (
                <option value={formData.responsable} disabled>
                  {(responsibleUsers.error
                    ? undefined
                    : getCurrentResponsible(occurrence)?.name) ??
                    formData.responsable}
                </option>
              )}
              {responsibleUsers.users.map((r) => (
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
              onClick={() => navigate('/admin/occurrences')}
            >
              Cancelar
            </button>
            {!isFinal && (
              <button type="submit" className="btn btn-primary">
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
