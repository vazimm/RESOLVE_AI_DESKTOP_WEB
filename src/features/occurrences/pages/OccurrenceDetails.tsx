import { useAuth, useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { getCurrentResponsible } from '@/utils/responsibleUsers';
import { commentSchema } from '@/schemas';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { hasEvaluation } from '@/utils/occurrenceRules';
import { getCategoryLabel } from '@/utils/categories';
import { isStatusFinal } from '@/utils/statusTransitions';
import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';
import { getPriorityLabel } from '@/utils/priorityLabels';
import { UserStorage } from '@/utils/userStorage';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import '@/styles/occurrences.css';

export default function OccurrenceDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { occurrences, addComment } = useOccurrence();

  const occurrence = occurrences.find(
    (o) => o.id === parseOccurrenceId(id) && o.createdById === user?.id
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

  const handleCommentSubmit = async (e: React.FormEvent) => {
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
      await addComment(occurrence.id, validated.data.text, user);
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
          className="btn btn-secondary desktop-detail-back"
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
              <h2>{formatOccurrenceId(occurrence.id)}</h2>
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
            {UserStorage.getUserById(occurrence.createdById)?.name ??
              'Usuário indisponível'}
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
              <p>{getPriorityLabel(occurrence.priority)}</p>
            </div>
          </div>
        </div>

        <HistoryTimeline history={occurrence.history} />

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
      <button
        className="btn btn-secondary mobile-detail-back"
        onClick={() => navigate('/app/occurrences')}
      >
        ← Voltar
      </button>
    </div>
  );
}
