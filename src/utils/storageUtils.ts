import { occurrenceStatusSchema, prioritySchema } from '@/schemas';
import type { Occurrence } from '@/interfaces';
import { z } from 'zod';
import { storedUserSchema } from './userStorage';
import { storageKeys } from './storageKeys';

const storedDate = z
  .string()
  .datetime()
  .transform((value) => new Date(value));
const historyEventSchema = z
  .object({
    id: z.string().min(1),
    occurrenceId: z.string().min(1),
    type: z.enum([
      'occurrence_created',
      'status_changed',
      'priority_changed',
      'assignee_assigned',
      'assignee_changed',
      'solution_updated',
      'comment_added',
      'evaluated',
      'evaluation_updated',
    ]),
    timestamp: storedDate,
    author: storedUserSchema,
    description: z.string(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const occurrenceSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    description: z.string(),
    category: z.string().optional(),
    location: z.string(),
    photoDataUrl: z.string().startsWith('data:image/').optional(),
    priority: prioritySchema.optional(),
    status: occurrenceStatusSchema,
    createdBy: storedUserSchema,
    createdAt: storedDate,
    responsableId: z.string().optional(),
    solutionApplied: z.string().optional(),
    solution: z.string().optional(),
    history: z.array(historyEventSchema),
    evaluated: z.boolean().optional(),
    rating: z
      .union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
      ])
      .optional(),
    evaluationComment: z.string().optional(),
    metadata: z
      .object({
        category: z.string().optional(),
        priority: prioritySchema.optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .superRefine((occurrence, ctx) => {
    if (
      occurrence.history.some((event) => event.occurrenceId !== occurrence.id)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Histórico associado a outra ocorrência',
      });
    }
  })
  .transform((occurrence, ctx) => {
    const category = occurrence.category ?? occurrence.metadata?.category;
    const priority = occurrence.priority ?? occurrence.metadata?.priority;
    if (category === undefined || priority === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Categoria ou prioridade ausente',
      });
      return z.NEVER;
    }
    return {
      ...occurrence,
      category,
      priority,
      solutionApplied: occurrence.solutionApplied ?? occurrence.solution,
    };
  });

const occurrenceListSchema = z.array(occurrenceSchema);

export class OccurrenceStorage {
  private static readonly KEY = storageKeys.occurrences;

  static load(): Occurrence[] | null {
    const stored = localStorage.getItem(this.KEY);
    if (stored === null) return null;
    return occurrenceListSchema.parse(JSON.parse(stored));
  }

  static save(occurrences: Occurrence[]): void {
    const serialized = JSON.stringify(occurrences);
    occurrenceListSchema.parse(JSON.parse(serialized));
    localStorage.setItem(this.KEY, serialized);
  }
}
