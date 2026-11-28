import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers';
import { useOccurrence } from '@/app/providers';
import { createOccurrenceSchema } from '@/schemas';
import { z } from 'zod';
import { categoryLabels } from '@/utils/categories';
import '@/styles/occurrences.css';

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Não foi possível ler a imagem.'));
        return;
      }
      const dataUrl = reader.result;
      const image = new Image();
      image.onload = () => resolve(dataUrl);
      image.onerror = () =>
        reject(new Error('A imagem está corrompida ou não pode ser lida.'));
      image.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onabort = () =>
      reject(new Error('A leitura da imagem foi interrompida.'));
    reader.readAsDataURL(file);
  });
}

export default function NewOccurrence() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { createOccurrence } = useOccurrence();

  const [formData, setFormData] = useState<
    z.infer<typeof createOccurrenceSchema>
  >({
    title: '',
    description: '',
    category: '',
    location: '',
    priority: 'media',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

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
      const validatedData = createOccurrenceSchema.parse(formData);

      if (!user) {
        setErrors({ form: 'Usuário não autenticado' });
        setIsSubmitting(false);
        return;
      }

      let photoDataUrl: string | undefined;
      if (photo) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
          setErrors({ photo: 'Selecione uma imagem JPEG, PNG ou WebP.' });
          setIsSubmitting(false);
          return;
        }
        if (photo.size === 0 || photo.size > 5 * 1024 * 1024) {
          setErrors({ photo: 'A imagem deve ter entre 1 byte e 5 MB.' });
          setIsSubmitting(false);
          return;
        }
        try {
          photoDataUrl = await readImage(photo);
        } catch (error) {
          setErrors({
            photo:
              error instanceof Error
                ? error.message
                : 'Não foi possível ler a imagem.',
          });
          setIsSubmitting(false);
          return;
        }
      }

      createOccurrence({
        ...validatedData,
        photoDataUrl,
        createdBy: user,
      });

      navigate('/app/occurrences');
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
              ? `Erro ao criar ocorrência: ${error.message}`
              : 'Erro ao criar ocorrência',
        });
      }
      setIsSubmitting(false);
    }
  };

  return (
    <div className="occurrences-container">
      <header className="occurrences-header">
        <div>
          <h1>Nova ocorrência</h1>
          <p>Informe o problema e sua localização.</p>
        </div>
      </header>

      <div className="new-occurrence-form">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Título *</label>
            <input
              id="title"
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Descreva brevemente o problema"
              required
            />
            {errors.title && (
              <span className="error-message">{errors.title}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="description">Descrição *</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Explique os detalhes da ocorrência"
              rows={5}
              required
            />
            {errors.description && (
              <span className="error-message">{errors.description}</span>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="category">Categoria *</label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              >
                <option value="">Selecione uma categoria</option>
                {Object.entries(categoryLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {errors.category && (
                <span className="error-message">{errors.category}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="priority">Prioridade *</label>
              <select
                id="priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                required
              >
                <option value="baixa">Baixa</option>
                <option value="media">Média</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica</option>
              </select>
              {errors.priority && (
                <span className="error-message">{errors.priority}</span>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="location">Localização *</label>
            <input
              id="location"
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="Onde está o problema? (ex: Sala 101, Corredor A)"
              required
            />
            {errors.location && (
              <span className="error-message">{errors.location}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="photo">Foto da ocorrência (opcional)</label>
            <input
              id="photo"
              type="file"
              ref={photoInput}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                setPhoto(e.target.files?.[0] ?? null);
                setErrors((previous) => ({ ...previous, photo: '' }));
              }}
              disabled={isSubmitting}
            />
            {photo && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setPhoto(null);
                  if (photoInput.current) photoInput.current.value = '';
                  setErrors((previous) => ({ ...previous, photo: '' }));
                }}
              >
                Remover foto
              </button>
            )}
            {errors.photo && (
              <span className="error-message" role="alert">
                {errors.photo}
              </span>
            )}
          </div>

          {errors.form && (
            <div className="error-message form-error" role="alert">
              {errors.form}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/app/occurrences')}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Criando...' : 'Criar Ocorrência'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
