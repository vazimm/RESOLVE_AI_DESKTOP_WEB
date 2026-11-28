import type { HistoryEvent, User } from '@/interfaces';
import type { OccurrenceStatus, Priority } from '@/types';
import { generateStatusChangeDescription } from './statusTransitions';

export function generateEventId(): string {
  return `evt-${generateId()}`;
}

export function generateOccurrenceId(): string {
  return `occ-${generateId()}`;
}

export function generateUserId(): string {
  return `user-${generateId()}`;
}

function generateId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

export function createOccurrenceCreatedEvent(
  occurrenceId: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'occurrence_created',
    timestamp: new Date(),
    author,
    description: 'Solicitação registrada',
    metadata: { initialStatus: 'analise_pendente' },
  };
}

export function createStatusChangeEvent(
  occurrenceId: string,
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
    author,
    description: generateStatusChangeDescription(newStatus, reason),
    metadata: {
      previousStatus,
      newStatus,
      ...(reason && { reason }),
    },
  };
}

export function createPriorityChangeEvent(
  occurrenceId: string,
  previousPriority: Priority,
  newPriority: Priority,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'priority_changed',
    timestamp: new Date(),
    author,
    description: 'Prioridade alterada',
    metadata: { previousPriority, newPriority },
  };
}

export function createAssigneeAssignedEvent(
  occurrenceId: string,
  assigneeId: string | number,
  assigneeName: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'assignee_assigned',
    timestamp: new Date(),
    author,
    description: `Responsável designado: ${assigneeName}`,
    metadata: {
      assigneeId,
      assigneeName,
    },
  };
}

export function createAssigneeChangedEvent(
  occurrenceId: string,
  previousAssigneeId: string | number,
  previousAssigneeName: string,
  newAssigneeId: string | number,
  newAssigneeName: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'assignee_changed',
    timestamp: new Date(),
    author,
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
  occurrenceId: string,
  previousSolution: string | undefined,
  newSolution: string | undefined,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'solution_updated',
    timestamp: new Date(),
    author,
    description: 'Solução aplicada atualizada',
    metadata: {
      previousSolution,
      newSolution,
    },
  };
}

export function createCommentEvent(
  occurrenceId: string,
  text: string,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'comment_added',
    timestamp: new Date(),
    author,
    description: `[${author.role.toUpperCase()}] ${text}`,
    metadata: {
      comment: text,
    },
  };
}

export function createEvaluatedEvent(
  occurrenceId: string,
  rating: 1 | 2 | 3 | 4 | 5,
  comment: string | undefined,
  author: User
): HistoryEvent {
  return {
    id: generateEventId(),
    occurrenceId,
    type: 'evaluated',
    timestamp: new Date(),
    author,
    description: `Avaliação: ${rating} estrelas${comment ? ` - ${comment}` : ''}`,
    metadata: {
      rating,
      ...(comment && { comment }),
    },
  };
}
