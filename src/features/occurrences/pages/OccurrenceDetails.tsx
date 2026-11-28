import { useAuth, useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { getCurrentResponsible } from '@/utils/responsibleUsers';
import {
  commentSchema,
  occurrenceStatusSchema,
  prioritySchema,
} from '@/schemas';
import type { HistoryEvent } from '@/interfaces';
import type { HistoryEventType } from '@/types';
import { hasEvaluation } from '@/utils/occurrenceRules';
import { statusLabels } from '@/utils/statusTransitions';
import { priorityLabels } from '@/utils/priorityLabels';
import { getCategoryLabel } from '@/utils/categories';
import { isStatusFinal } from '@/utils/statusTransitions';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import '@/styles/occurrences.css';

const eventLabels: Record<HistoryEventType, string> = {
  occurrence_created: 'Criação',
  status_changed: 'Alteração de status',
  priority_changed: 'Alteração de prioridade',
  assignee_assigned: 'Atribuição de responsável',
  assignee_changed: 'Alteração de responsável',
  solution_updated: 'Atualização do atendimento',
  comment_added: 'Comentário',
  evaluated: 'Avaliação',
  evaluation_updated: 'Atualização de avaliação',
};

function eventDetails(event: HistoryEvent): string | undefined {
  if (event.type === 'priority_changed') {
    const previous = prioritySchema.safeParse(event.metadata?.previousPriority);
    const next = prioritySchema.safeParse(event.metadata?.newPriority);
    if (previous.success && next.success)
      return `${priorityLabels[previous.data]} → ${priorityLabels[next.data]}`;
  }
  if (event.type === 'status_changed') {
    const previous = occurrenceStatusSchema.safeParse(
      event.metadata?.previousStatus
    );
    const next = occurrenceStatusSchema.safeParse(event.metadata?.newStatus);
    if (previous.success && next.success)
      return `${statusLabels[previous.data]} → ${statusLabels[next.data]}`;
  }
  if (event.type === 'solution_updated') {
    const previous = event.metadata?.previousSolution;
    const next = event.metadata?.newSolution;
    return `Antes: ${typeof previous === 'string' && previous ? previous : '—'} • Depois: ${typeof next === 'string' && next ? next : '—'}`;
  }
  return undefined;
}

export default function OccurrenceDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { occurrences, addComment } = useOccurrence();

  const occurrence = occurrences.find(
    (o) => o.id === id && o.createdBy.id === user?.id
  );

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!occurrence) {
    return (
      <div className="occurrences-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Ocorrência não encontrada</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/app/occurrences')}
            style={{ marginTop: '20px' }}
          >
            Voltar para Minhas Ocorrências
          </button>
        </div>
      </div>
    );
  }

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError('');
    setIsSubmitting(true);

    try {
      if (!user || !occurrence)
        throw new Error('Usuário ou ocorrência não encontrado.');
      const validated = commentSchema.safeParse({ text: commentText });
      if (!validated.success) {
        setCommentError(
          validated.error.issues[0]?.message ?? 'Comentário inválido.'
        );
        return;
      }
      addComment(occurrence.id, validated.data.text, user);
      setCommentText('');
    } catch (error) {
      setCommentError(
        error instanceof Error
          ? `Erro ao enviar comentário: ${error.message}`
          : 'Erro ao enviar comentário'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const responsibleName = occurrence.responsableId
    ? (getCurrentResponsible(occurrence)?.name ?? occurrence.responsableId)
    : undefined;

  return (
    <div className="occurrences-container">
      <header className="occurrences-header">
        <h1>Detalhes da Ocorrência</h1>
        <button
          className="btn btn-secondary"
          onClick={() => navigate('/app/occurrences')}
        >
          ← Voltar
        </button>
      </header>

      <div className="occurrence-details">
        {/* Header Card */}
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <div>
              <h2>#{occurrence.id}</h2>
              <h3 style={{ marginTop: '8px' }}>{occurrence.title}</h3>
            </div>
            <StatusBadge status={occurrence.status} />
          </div>
        </div>

        {/* Details Card */}
        <div className="card">
          <h4>Informações</h4>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '16px',
              marginTop: '12px',
            }}
          >
            <div>
              <strong>Descrição:</strong>
              <p>{occurrence.description}</p>
            </div>
            <div>
              <strong>Localização:</strong>
              <p>{occurrence.location}</p>
            </div>
          </div>
          <p>
            Registrada em: {occurrence.createdAt.toLocaleString('pt-BR')} por{' '}
            {occurrence.createdBy.name}
          </p>
          {responsibleName && (
            <p>
              <strong>Responsável:</strong> {responsibleName}
            </p>
          )}
          {occurrence.solutionApplied && (
            <p>
              <strong>Solução aplicada:</strong> {occurrence.solutionApplied}
            </p>
          )}
          {occurrence.rating && (
            <p>
              <strong>Avaliação:</strong> {occurrence.rating} de 5
              {occurrence.evaluationComment &&
                ` — ${occurrence.evaluationComment}`}
            </p>
          )}
          {occurrence.photoDataUrl && (
            <img
              className="occurrence-photo"
              src={occurrence.photoDataUrl}
              alt="Foto da ocorrência"
            />
          )}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '16px',
              marginTop: '12px',
            }}
          >
            <div>
              <strong>Categoria:</strong>
              <p>{getCategoryLabel(occurrence.category)}</p>
            </div>
            <div>
              <strong>Prioridade:</strong>
              <p>{occurrence.priority}</p>
            </div>
          </div>
        </div>

        {/* History Card */}
        <div className="card">
          <h4>Histórico</h4>
          <div
            style={{ marginTop: '12px', maxHeight: '300px', overflowY: 'auto' }}
          >
            {occurrence.history && occurrence.history.length > 0 ? (
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {occurrence.history
                  .map((event, index) => ({ event, index }))
                  .sort(
                    (a, b) =>
                      a.event.timestamp.getTime() -
                        b.event.timestamp.getTime() || a.index - b.index
                  )
                  .map(({ event }) => (
                    <li
                      key={event.id}
                      style={{
                        padding: '12px',
                        borderLeft: '3px solid #3498DB',
                        marginBottom: '8px',
                        backgroundColor: '#F8F9FA',
                      }}
                    >
                      <div style={{ fontSize: '12px', color: '#7F8C8D' }}>
                        {new Date(event.timestamp).toLocaleDateString('pt-BR')}{' '}
                        —{' '}
                        {new Date(event.timestamp).toLocaleTimeString('pt-BR')}
                      </div>
                      <div style={{ marginTop: '4px' }}>
                        {event.description}
                      </div>
                      <div>{eventLabels[event.type]}</div>
                      {eventDetails(event) && <div>{eventDetails(event)}</div>}
                      {event.author && (
                        <div
                          style={{
                            fontSize: '12px',
                            color: '#95A5A6',
                            marginTop: '4px',
                          }}
                        >
                          {event.author.role === 'admin' ? '[ADMIN]' : '[USER]'}{' '}
                          {event.author.name}
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            ) : (
              <p style={{ color: '#95A5A6' }}>Nenhum evento registrado</p>
            )}
          </div>
        </div>

        {/* Comment Form */}
        {!isStatusFinal(occurrence.status) && (
          <div className="card">
            <h4>Adicionar Comentário</h4>
            <form onSubmit={handleCommentSubmit} style={{ marginTop: '12px' }}>
              <label htmlFor="comment-text">Adicionar comentário</label>
              <textarea
                id="comment-text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escreva seu comentário..."
                rows={3}
                style={{
                  width: '100%',
                  padding: '8px',
                  border: '1px solid #BDC3C7',
                  borderRadius: '4px',
                  fontFamily: 'inherit',
                }}
                disabled={isSubmitting}
              />
              {commentError && (
                <span
                  role="alert"
                  className="error-message"
                  style={{ display: 'block', marginTop: '8px' }}
                >
                  {commentError}
                </span>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                style={{ marginTop: '12px' }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Enviando...' : 'Enviar'}
              </button>
            </form>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
          {isStatusFinal(occurrence.status) && hasEvaluation(occurrence) && (
            <div
              style={{
                padding: '12px',
                backgroundColor: '#D5F4E6',
                borderRadius: '4px',
                color: '#27AE60',
              }}
            >
              ✓ Ocorrência já avaliada
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
