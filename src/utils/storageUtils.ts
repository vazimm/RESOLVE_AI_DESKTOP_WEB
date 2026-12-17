import { occurrenceStatusSchema, prioritySchema } from '@/schemas';
import type { Occurrence } from '@/interfaces';
import { z } from 'zod';
import { UserStorage } from './userStorage';
import { occurrenceReservationPrefix, storageKeys } from './storageKeys';
import { isDomainId, MAX_DOMAIN_ID } from './domainId';
import { reserveSequenceAtLeast } from './sequence';
const sequenceKey = storageKeys.occurrenceSequence;
const storedId = z.number().int().positive().max(MAX_DOMAIN_ID);

export async function withLocalDataLock<T>(operation: () => T): Promise<T> {
  if (navigator.locks) return navigator.locks.request(sequenceKey, operation);
  return operation();
}

function reserveSequence(id: number): void {
  const stored = localStorage.getItem(sequenceKey);
  const previous = stored === null ? 0 : Number(stored);
  if (!Number.isInteger(previous) || previous < 0 || previous > MAX_DOMAIN_ID) {
    throw new Error('Sequência de ocorrências inválida.');
  }
  // Append-only markers cannot overwrite a newer sequence from another tab.
  const marker = `${occurrenceReservationPrefix}${id}`;
  if (id > previous && localStorage.getItem(marker) === null) {
    localStorage.setItem(marker, '1');
  }
}

function highestReservation(): number {
  let highest = 0;
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(occurrenceReservationPrefix)) continue;
    const value = Number(key.slice(occurrenceReservationPrefix.length));
    if (!isDomainId(value)) {
      throw new Error('Reserva de identificador inválida.');
    }
    highest = Math.max(highest, value);
  }
  return highest;
}

const storedDate = z
  .string()
  .datetime()
  .transform((value) => new Date(value));
const eventBase = {
  id: storedId,
  occurrenceId: storedId,
  timestamp: storedDate,
  authorId: storedId,
  authorSnapshot: z.object({
    name: z.string().min(1),
    role: z.enum(['user', 'admin']),
  }),
  description: z.string(),
};

const historyEventSchema = z.discriminatedUnion('type', [
  z.object({
    ...eventBase,
    type: z.literal('occurrence_created'),
    metadata: z.object({ initialStatus: z.literal('analise_pendente') }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('status_changed'),
    metadata: z.object({
      previousStatus: occurrenceStatusSchema,
      newStatus: occurrenceStatusSchema,
      reason: z.string().optional(),
    }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('priority_changed'),
    metadata: z.object({
      previousPriority: prioritySchema.nullable(),
      newPriority: prioritySchema,
    }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('assignee_assigned'),
    metadata: z.object({
      assigneeId: storedId,
      assigneeName: z.string().min(1),
    }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('assignee_changed'),
    metadata: z.object({
      previousAssigneeId: storedId,
      previousAssigneeName: z.string().min(1),
      newAssigneeId: storedId,
      newAssigneeName: z.string().min(1),
    }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('solution_updated'),
    metadata: z.object({
      previousSolution: z.string().optional(),
      newSolution: z.string().optional(),
    }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('comment_added'),
    metadata: z.object({ comment: z.string().min(1) }),
  }),
  z.object({
    ...eventBase,
    type: z.literal('evaluated'),
    metadata: z.object({
      rating: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
      ]),
      comment: z.string().optional(),
    }),
  }),
]);

const occurrenceSchema = z
  .object({
    id: storedId,
    title: z.string(),
    description: z.string(),
    category: z.string(),
    location: z.string(),
    photoDataUrl: z.string().startsWith('data:image/').optional(),
    priority: prioritySchema.nullable(),
    status: occurrenceStatusSchema,
    createdById: storedId,
    createdAt: storedDate,
    responsableId: storedId.nullable(),
    solutionApplied: z.string().optional(),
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
  })
  .superRefine((occurrence, ctx) => {
    if (
      occurrence.history.some((event) => event.occurrenceId !== occurrence.id)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Histórico associado a outra ocorrência',
      });
    }
  });

const occurrenceListSchema = z
  .array(occurrenceSchema)
  .superRefine((items, ctx) => {
    const occurrenceIds = new Set<number>();
    const eventIds = new Set<number>();
    for (const [index, item] of items.entries()) {
      if (occurrenceIds.has(item.id)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: 'Identificadores duplicados.',
        });
      }
      occurrenceIds.add(item.id);
      for (const [eventIndex, event] of item.history.entries()) {
        if (eventIds.has(event.id)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, 'history', eventIndex, 'id'],
            message: 'Identificadores de eventos duplicados.',
          });
        }
        eventIds.add(event.id);
      }
    }
  });

function validateRelations(occurrences: Occurrence[]): void {
  const users = new Map(
    UserStorage.getAllUsers().map((user) => [user.id, user])
  );
  for (const occurrence of occurrences) {
    if (users.get(occurrence.createdById)?.role !== 'user') {
      throw new Error('Usuário criador da ocorrência não encontrado.');
    }
    if (
      occurrence.responsableId != null &&
      users.get(occurrence.responsableId)?.role !== 'admin'
    ) {
      throw new Error('Responsável da ocorrência não encontrado.');
    }
    for (const event of occurrence.history) {
      if (!users.has(event.authorId)) {
        throw new Error('Autor do histórico não encontrado.');
      }
      if (
        (event.type === 'assignee_assigned' &&
          users.get(event.metadata.assigneeId)?.role !== 'admin') ||
        (event.type === 'assignee_changed' &&
          (users.get(event.metadata.previousAssigneeId)?.role !== 'admin' ||
            users.get(event.metadata.newAssigneeId)?.role !== 'admin'))
      ) {
        throw new Error('Responsável do histórico não encontrado.');
      }
    }
  }
}

export class OccurrenceStorage {
  private static readonly KEY = storageKeys.occurrences;

  static reserveEventIds(occurrences: Occurrence[]): void {
    const ids = occurrences.flatMap((occurrence) =>
      occurrence.history.map((event) => event.id)
    );
    reserveSequenceAtLeast(storageKeys.eventSequence, Math.max(0, ...ids));
  }

  static load(options?: { readOnly?: boolean }): Occurrence[] | null {
    const stored = localStorage.getItem(this.KEY);
    if (stored === null) return null;
    const occurrences = occurrenceListSchema.parse(JSON.parse(stored));
    validateRelations(occurrences);
    if (!options?.readOnly) {
      reserveSequence(Math.max(0, ...occurrences.map((item) => item.id)));
      this.reserveEventIds(occurrences);
    }
    return occurrences;
  }

  static save(occurrences: Occurrence[]): void {
    const serialized = JSON.stringify(occurrences);
    const parsed = occurrenceListSchema.parse(JSON.parse(serialized));
    validateRelations(parsed);
    this.load();
    reserveSequence(Math.max(0, ...occurrences.map((item) => item.id)));
    localStorage.setItem(this.KEY, JSON.stringify(parsed));
  }

  static async create(
    initial: Occurrence[],
    build: (id: number) => Occurrence
  ): Promise<Occurrence[]> {
    const create = () => {
      const existing = this.load() ?? initial;
      this.reserveEventIds(existing);
      const storedSequence = localStorage.getItem(sequenceKey);
      const sequence = storedSequence === null ? 0 : Number(storedSequence);
      if (
        !Number.isInteger(sequence) ||
        sequence < 0 ||
        sequence > MAX_DOMAIN_ID
      ) {
        throw new Error('Sequência de ocorrências inválida.');
      }
      const id =
        Math.max(
          sequence,
          highestReservation(),
          ...existing.map((item) => item.id),
          0
        ) + 1;
      if (!isDomainId(id))
        throw new Error('Limite de identificadores atingido.');
      const updated = [...existing, build(id)];
      localStorage.setItem(sequenceKey, String(id));
      this.save(updated);
      return updated;
    };
    return withLocalDataLock(create);
  }
}
