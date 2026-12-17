import { mockInitialOccurrences } from './occurrences';
import { mockUsers } from './users';
import { canTransitionStatus } from '@/utils/statusTransitions';
import {
  createOccurrenceSchema,
  occurrenceStatusSchema,
  prioritySchema,
} from '@/schemas';
import type { OccurrenceStatus, Priority } from '@/types';

it('mantém os dados iniciais e seu histórico consistentes entre si', () => {
  const occurrenceIds = new Set<number>();
  const eventIds = new Set<number>();

  for (const occurrence of mockInitialOccurrences) {
    expect(occurrenceIds.has(occurrence.id)).toBe(false);
    occurrenceIds.add(occurrence.id);
    expect(Number.isSafeInteger(occurrence.id)).toBe(true);
    expect(occurrence.id).toBeGreaterThan(0);
    expect(mockUsers.some((user) => user.id === occurrence.createdById)).toBe(
      true
    );
    expect(createOccurrenceSchema.safeParse(occurrence).success).toBe(true);
    expect(occurrence.history[0]).toMatchObject({
      type: 'occurrence_created',
      occurrenceId: occurrence.id,
      authorId: occurrence.createdById,
      metadata: { initialStatus: 'analise_pendente' },
    });
    expect(occurrence.history[0].timestamp).toEqual(occurrence.createdAt);

    let status: OccurrenceStatus = 'analise_pendente';
    let priority: Priority | null = null;
    let responsible: number | null = null;
    let solution: string | undefined;
    let previousTime = occurrence.createdAt.getTime();
    for (const event of occurrence.history) {
      expect(eventIds.has(event.id)).toBe(false);
      eventIds.add(event.id);
      expect(event.occurrenceId).toBe(occurrence.id);
      expect(mockUsers.some((user) => user.id === event.authorId)).toBe(true);
      expect(event.timestamp.getTime()).toBeGreaterThanOrEqual(previousTime);
      expect(event.timestamp.getTime()).toBeLessThanOrEqual(Date.now());
      previousTime = event.timestamp.getTime();
      if (event.type === 'priority_changed') {
        expect(event.metadata?.previousPriority).toBe(priority);
        priority = prioritySchema.parse(event.metadata?.newPriority);
        expect(event.authorSnapshot.role).toBe('admin');
      }
      if (event.type === 'assignee_assigned') {
        expect(responsible).toBeNull();
        expect(typeof event.metadata?.assigneeId).toBe('number');
        if (typeof event.metadata?.assigneeId !== 'number')
          throw new Error('ID inválido');
        responsible = event.metadata.assigneeId;
        const admin = mockUsers.find((user) => user.id === responsible);
        expect(admin?.role).toBe('admin');
        expect(event.metadata?.assigneeName).toBe(admin?.name);
        expect(event.authorSnapshot.role).toBe('admin');
      }
      if (event.type === 'status_changed') {
        const next = occurrenceStatusSchema.parse(event.metadata?.newStatus);
        expect(event.metadata?.previousStatus).toBe(status);
        expect(canTransitionStatus(status, next)).toBe(true);
        if (next === 'cancelado') expect(event.metadata?.reason).toBeTruthy();
        status = next;
      }
      if (event.type === 'solution_updated') {
        expect(event.metadata?.previousSolution || undefined).toBe(solution);
        expect(typeof event.metadata?.newSolution).toBe('string');
        solution = String(event.metadata?.newSolution) || undefined;
      }
    }
    expect(status).toBe(occurrence.status);
    expect(priority).toBe(occurrence.priority);
    expect(responsible).toBe(occurrence.responsableId ?? null);
    expect(solution).toBe(occurrence.solutionApplied || undefined);
  }
});
