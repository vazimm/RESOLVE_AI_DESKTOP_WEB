import { QueryStatus } from '@/components/QueryStatus';
import { useOccurrence, useRefreshOccurrences } from '@/hooks/useOccurrences';
import { evaluationSchema } from '@/schemas';
import { evaluateOccurrence } from '@/services/api';
import '@/styles/occurrences.css';
import { canEvaluateOccurrence, hasEvaluation } from '@/utils/occurrenceRules';
import { parseOccurrenceId } from '@/utils/occurrenceId';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';

export default function OccurrenceEvaluation() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { occurrence, notFound, error, refetch } = useOccurrence(
    parseOccurrenceId(id)
  );
  const refreshOccurrences = useRefreshOccurrences();

  const [formData, setFormData] = useState<z.infer<typeof evaluationSchema>>({
    rating: 5,
    comment: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!occurrence && !notFound) {
    return <QueryStatus error={error} refetch={refetch} />;
  }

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

  if (!isSubmitting && !canEvaluateOccurrence(occurrence)) {
    return (
      <div className="occurrences-container">
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <h2>Ocorrência não pode ser avaliada</h2>
          <p>
            {hasEvaluation(occurrence)
              ? 'Esta ocorrência já foi avaliada.'
              : 'Apenas ocorrências concluídas ou canceladas podem ser avaliadas.'}
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/app/occurrences/${id}`)}
            style={{ marginTop: '20px' }}
          >
            Voltar aos Detalhes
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
      [name]: name === 'rating' ? parseInt(value, 10) : value,
    }));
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
    setIsSubmitting(true);

    try {
      const validated = evaluationSchema.parse(formData);
      await evaluateOccurrence(
        occurrence.id,
        validated.rating,
        validated.comment
      );
      void refreshOccurrences();
      navigate('/app/history');
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        error.issues.forEach((err) => {
          const path = err.path[0] as string;
          fieldErrors[path] = err.message;
        });
        setErrors(fieldErrors);
      } else {
        setErrors({
          form:
            error instanceof Error
              ? `Erro ao enviar avaliação: ${error.message}`
              : 'Erro ao enviar avaliação',
        });
      }
      setIsSubmitting(false);
    }
  };

  return (
    <div className="occurrences-container">
      <header className="occurrences-header">
        <div>
          <h1>Avaliar atendimento</h1>
          <p>Conte como foi a resolução da ocorrência.</p>
        </div>
        <button
          className="btn btn-secondary"
          onClick={() => navigate(`/app/occurrences/${id}`)}
        >
          ← Voltar
        </button>
      </header>

      <div className="new-occurrence-form">
        <div className="card" style={{ marginBottom: '24px' }}>
          <h3>{occurrence.title}</h3>
          <p style={{ color: '#7F8C8D', marginTop: '8px' }}>
            {occurrence.description}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="rating">Avaliação *</label>
            <div
              style={{
                marginTop: '12px',
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
              }}
            >
              <select
                id="rating"
                name="rating"
                value={formData.rating}
                onChange={handleChange}
                required
                style={{ width: 'auto' }}
              >
                <option value={1}>1 - Muito insatisfeito</option>
                <option value={2}>2 - Insatisfeito</option>
                <option value={3}>3 - Neutro</option>
                <option value={4}>4 - Satisfeito</option>
                <option value={5}>5 - Muito satisfeito</option>
              </select>
              <div style={{ display: 'flex', gap: '4px' }}>
                {([1, 2, 3, 4, 5] as const).map((star) => (
                  <button
                    key={star}
                    type="button"
                    className="rating-star"
                    aria-label={`${star} ${star === 1 ? 'estrela' : 'estrelas'}`}
                    aria-pressed={star === formData.rating}
                    disabled={isSubmitting}
                    style={{
                      fontSize: '24px',
                      cursor: 'pointer',
                      color: star <= formData.rating ? '#FFD700' : '#DDD',
                      background: 'none',
                      border: 0,
                    }}
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, rating: star }))
                    }
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            {errors.rating && (
              <span className="error-message">{errors.rating}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="comment">Comentário (opcional)</label>
            <textarea
              id="comment"
              name="comment"
              value={formData.comment}
              onChange={handleChange}
              placeholder="Compartilhe sua experiência e sugestões..."
              rows={5}
            />
            {errors.comment && (
              <span className="error-message">{errors.comment}</span>
            )}
          </div>

          {errors.form && (
            <div role="alert" className="error-message form-error">
              {errors.form}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate(`/app/occurrences/${id}`)}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Enviando...' : 'Enviar Avaliação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
