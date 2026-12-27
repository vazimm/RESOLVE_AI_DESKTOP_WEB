import { z } from 'zod';
import { isOccurrenceCategory } from '@/utils/categories';
import { MAX_DOMAIN_ID } from '@/utils/domainId';

// O site publicado não permite gerar código no navegador (ver vercel.json).
z.config({ jitless: true });

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
});

export const signupSchema = z
  .object({
    name: z.string().min(3, 'Nome deve ter no mínimo 3 caracteres').max(100),
    email: z.string().email('Email inválido'),
    password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Senhas não conferem',
    path: ['confirmPassword'],
  });

export const occurrenceStatusSchema = z.enum([
  'analise_pendente',
  'em_analise',
  'em_atendimento',
  'concluido',
  'cancelado',
]);

export const prioritySchema = z.enum(['baixa', 'media', 'alta', 'critica']);

export const createOccurrenceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Título deve ter no mínimo 5 caracteres')
    .max(200),
  description: z
    .string()
    .trim()
    .min(10, 'Descrição deve ter no mínimo 10 caracteres')
    .max(2000),
  category: z
    .string()
    .trim()
    .min(1, 'Categoria é obrigatória')
    .refine(isOccurrenceCategory, 'Selecione uma categoria válida'),
  location: z.string().trim().min(1, 'Local é obrigatório'),
  photoDataUrl: z.string().startsWith('data:image/').optional(),
});

export const updateOccurrenceSchema = z
  .object({
    responsable: z.number().int().positive().max(MAX_DOMAIN_ID).optional(),
    priority: prioritySchema.optional(),
    status: occurrenceStatusSchema.optional(),
    solutionApplied: z.string().optional(),
    cancellationReason: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'cancelado' && !data.cancellationReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['cancellationReason'],
        message: 'Motivo é obrigatório para cancelar',
      });
    }
  });

export const evaluationSchema = z.object({
  rating: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  comment: z.string().optional(),
});

export const commentSchema = z.object({
  text: z.string().trim().min(1, 'Comentário não pode estar vazio').max(1000),
});
