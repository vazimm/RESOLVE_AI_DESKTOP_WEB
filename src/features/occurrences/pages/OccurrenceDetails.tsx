import { useAuth, useOccurrence } from '@/app/providers';
import { StatusBadge } from '@/components/StatusBadge';
import { getCurrentResponsible } from '@/utils/responsibleUsers';
import { CommentForm } from '@/components/CommentForm';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { hasEvaluation } from '@/utils/occurrenceRules';
import { getCategoryLabel } from '@/utils/categories';
import { isStatusFinal } from '@/utils/statusTransitions';
import { formatOccurrenceId, parseOccurrenceId } from '@/utils/occurrenceId';
import { UserStorage } from '@/utils/userStorage';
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

  const handleComment = async (text: string) => {
    if (!user) throw new Error('Usuário não autenticado.');
    await addComment(occurrence.id, text, user);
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
              <p>{occurrence.priority ?? 'Não definida'}</p>
            </div>
          </div>
        </div>

        <HistoryTimeline history={occurrence.history} />

        {!isStatusFinal(occurrence.status) && (
          <CommentForm onSubmit={handleComment} />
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
