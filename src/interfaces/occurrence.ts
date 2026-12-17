import type { OccurrenceStatus, Priority } from '@/types';
import type { UserRole } from '@/types';

export interface StatusChangedMetadata {
  previousStatus: OccurrenceStatus;
  newStatus: OccurrenceStatus;
  reason?: string; // Para cancelamento
}

export interface AssigneeAssignedMetadata {
  assigneeId: number;
  assigneeName: string;
}

export interface AssigneeChangedMetadata {
  previousAssigneeId: number;
  previousAssigneeName: string;
  newAssigneeId: number;
  newAssigneeName: string;
}

export interface SolutionUpdatedMetadata {
  previousSolution?: string;
  newSolution?: string;
}

export interface EvaluatedMetadata {
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;
}

interface HistoryEventBase {
  id: number;
  occurrenceId: number;
  timestamp: Date;
  authorId: number;
  authorSnapshot: { name: string; role: UserRole };
  description: string;
}

export type HistoryEvent = HistoryEventBase &
  (
    | {
        type: 'occurrence_created';
        metadata: { initialStatus: 'analise_pendente' };
      }
    | { type: 'status_changed'; metadata: StatusChangedMetadata }
    | {
        type: 'priority_changed';
        metadata: { previousPriority: Priority | null; newPriority: Priority };
      }
    | { type: 'assignee_assigned'; metadata: AssigneeAssignedMetadata }
    | { type: 'assignee_changed'; metadata: AssigneeChangedMetadata }
    | { type: 'solution_updated'; metadata: SolutionUpdatedMetadata }
    | { type: 'comment_added'; metadata: { comment: string } }
    | { type: 'evaluated'; metadata: EvaluatedMetadata }
  );
export interface Occurrence {
  id: number;
  title: string;
  description: string;
  category: string;
  location: string;
  photoDataUrl?: string;
  priority: Priority | null;
  status: OccurrenceStatus;
  createdById: number;
  createdAt: Date;
  responsableId: number | null;
  solutionApplied?: string;
  history: HistoryEvent[];
  evaluated?: boolean;
  rating?: 1 | 2 | 3 | 4 | 5;
  evaluationComment?: string;
}

export interface AttendanceChanges {
  responsable?: number;
  priority?: Priority;
  status?: OccurrenceStatus;
  solutionApplied?: string;
  cancellationReason?: string;
}

export interface SaveAttendanceResult {
  success: boolean;
  error?: string;
  changed: boolean;
}
