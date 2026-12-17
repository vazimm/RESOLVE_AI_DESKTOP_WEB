import type { HistoryEvent, User } from '@/interfaces';
import type { OccurrenceStatus, Priority } from '@/types';
import { generateStatusChangeDescription } from './statusTransitions';
import { nextSequenceId } from './sequence';
import { storageKeys } from './storageKeys';

export function generateEventId(): number {
  return nextSequenceId(storageKeys.eventSequence);
}

export function createOccurrenceCreatedEvent(
  occurrenceId: number,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'occurrence_created',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: 'Solicitação registrada',
    metadata: { initialStatus: 'analise_pendente' },
  };
}

export function createStatusChangeEvent(
  occurrenceId: number,
  previousStatus: OccurrenceStatus,
  newStatus: OccurrenceStatus,
  author: User,
  reason?: string
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'status_changed',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: generateStatusChangeDescription(newStatus, reason),
    metadata: {
      previousStatus,
      newStatus,
      ...(reason && { reason }),
    },
  };
}

export function createPriorityChangeEvent(
  occurrenceId: number,
  previousPriority: Priority | null,
  newPriority: Priority,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'priority_changed',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: 'Prioridade alterada',
    metadata: { previousPriority, newPriority },
  };
}

export function createAssigneeAssignedEvent(
  occurrenceId: number,
  assigneeId: number,
  assigneeName: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'assignee_assigned',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: `Responsável designado: ${assigneeName}`,
    metadata: {
      assigneeId,
      assigneeName,
    },
  };
}

export function createAssigneeChangedEvent(
  occurrenceId: number,
  previousAssigneeId: number,
  previousAssigneeName: string,
  newAssigneeId: number,
  newAssigneeName: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'assignee_changed',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: `Responsável alterado de ${previousAssigneeName} para ${newAssigneeName}`,
    metadata: {
      previousAssigneeId,
      previousAssigneeName,
      newAssigneeId,
      newAssigneeName,
    },
  };
}

export function createSolutionUpdatedEvent(
  occurrenceId: number,
  previousSolution: string | undefined,
  newSolution: string | undefined,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'solution_updated',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: 'Solução aplicada atualizada',
    metadata: {
      previousSolution,
      newSolution,
    },
  };
}

export function createCommentEvent(
  occurrenceId: number,
  text: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'comment_added',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: `[${author.role.toUpperCase()}] ${text}`,
    metadata: {
      comment: text,
    },
  };
}

export function createEvaluatedEvent(
  occurrenceId: number,
  rating: 1 | 2 | 3 | 4 | 5,
  comment: string | undefined,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'evaluated',
    timestamp: new Date(),
    authorId: author.id,
    authorSnapshot: { name: author.name, role: author.role },
    description: `Avaliação: ${rating} estrelas${comment ? ` - ${comment}` : ''}`,
    metadata: {
      rating,
      ...(comment && { comment }),
    },
  };
}
