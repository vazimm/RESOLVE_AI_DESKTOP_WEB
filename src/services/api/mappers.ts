import type { HistoryEvent, Occurrence, User } from '@/interfaces';
import type { UserRole } from '@/types';

type ApiRole = 'SOLICITANTE' | 'GESTOR';

export type ApiUser = Omit<User, 'role' | 'createdAt'> & {
  role: ApiRole;
  createdAt: string;
};

export interface ApiHistoryEvent {
  id: number;
  occurrenceId: number;
  type: HistoryEvent['type'];
  timestamp: string;
  authorId: number;
  authorSnapshot: { name: string; role: ApiRole };
  description: string;
  metadata: unknown;
}

export interface ApiOccurrence {
  id: number;
  title: string;
  description: string;
  category: string;
  location: string;
  photoDataUrl: string | null;
  priority: Occurrence['priority'];
  status: Occurrence['status'];
  createdById: number;
  createdBy?: { name: string };
  createdAt: string;
  responsableId: number | null;
  responsable?: { name: string } | null;
  solutionApplied: string | null;
  evaluated: boolean;
  rating: Occurrence['rating'] | null;
  evaluationComment: string | null;
  version: number;
}

const roles: Record<ApiRole, UserRole> = {
  SOLICITANTE: 'user',
  GESTOR: 'admin',
};

export function toUser(user: ApiUser): User {
  return {
    ...user,
    role: roles[user.role],
    createdAt: new Date(user.createdAt),
  };
}

export function toHistoryEvent(event: ApiHistoryEvent): HistoryEvent {
  return {
    ...event,
    timestamp: new Date(event.timestamp),
    authorSnapshot: {
      name: event.authorSnapshot.name,
      role: roles[event.authorSnapshot.role],
    },
  } as HistoryEvent;
}

// As consultas de detalhes não trazem nomes, mas o histórico registra todos.
function getNamesFromHistory(history: HistoryEvent[]) {
  let createdByName: string | undefined;
  let responsableName: string | undefined;
  for (const event of history) {
    if (event.type === 'occurrence_created')
      createdByName = event.authorSnapshot.name;
    if (event.type === 'assignee_assigned')
      responsableName = event.metadata.assigneeName;
    if (event.type === 'assignee_changed')
      responsableName = event.metadata.newAssigneeName;
  }
  return { createdByName, responsableName };
}

export function toOccurrence(
  data: ApiOccurrence,
  history: HistoryEvent[] = []
): Occurrence {
  const names = getNamesFromHistory(history);
  return {
    id: data.id,
    title: data.title,
    description: data.description,
    category: data.category,
    location: data.location,
    photoDataUrl: data.photoDataUrl ?? undefined,
    priority: data.priority,
    status: data.status,
    createdById: data.createdById,
    createdByName: data.createdBy?.name ?? names.createdByName,
    createdAt: new Date(data.createdAt),
    responsableId: data.responsableId,
    responsableName: data.responsable?.name ?? names.responsableName,
    solutionApplied: data.solutionApplied ?? undefined,
    history,
    evaluated: data.evaluated,
    rating: data.rating ?? undefined,
    evaluationComment: data.evaluationComment ?? undefined,
    version: data.version,
  };
}
