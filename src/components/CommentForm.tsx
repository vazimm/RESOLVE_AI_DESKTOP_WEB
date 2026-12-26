import { commentSchema } from '@/schemas';
import { useState } from 'react';

export function CommentForm({
  onSubmit,
}: {
  onSubmit: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validated = commentSchema.safeParse({ text });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? 'Comentário inválido.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(validated.data.text);
      setText('');
    } catch (err) {
      setError(
        err instanceof Error
          ? `Erro ao enviar comentário: ${err.message}`
          : 'Erro ao enviar comentário'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="card">
      <h4>Adicionar Comentário</h4>
      <form onSubmit={handleSubmit} style={{ marginTop: '12px' }}>
        <label htmlFor="comment-text">Adicionar comentário</label>
        <textarea
          id="comment-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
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
        {error && (
          <span
            role="alert"
            className="error-message"
            style={{ display: 'block', marginTop: '8px' }}
          >
            {error}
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
  );
}
