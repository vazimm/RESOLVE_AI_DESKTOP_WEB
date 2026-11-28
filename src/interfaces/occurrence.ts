import type { OccurrenceStatus, Priority, HistoryEventType } from '@/types';
import type { User } from './user';

export interface StatusChangedMetadata {
  previousStatus: OccurrenceStatus;
  newStatus: OccurrenceStatus;
  reason?: string; // Para cancelamento
}

export interface AssigneeAssignedMetadata {
  assigneeId: string | number;
  assigneeName: string;
}

export interface AssigneeChangedMetadata {
  previousAssigneeId: string | number;
  previousAssigneeName: string;
  newAssigneeId: string | number;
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

export interface HistoryEvent {
  id: string;
  occurrenceId: string;
  type: HistoryEventType;
  timestamp: Date;
  author: User;
  description: string;
  metadata?: Record<string, unknown>;
}

export interface Occurrence {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  photoDataUrl?: string;
  priority: Priority;
  status: OccurrenceStatus;
  createdBy: User;
  createdAt: Date;
  responsableId?: string;
  solutionApplied?: string;
  history: HistoryEvent[];
  evaluated?: boolean;
  rating?: 1 | 2 | 3 | 4 | 5;
  evaluationComment?: string;
  metadata?: {
    category?: string;
    priority?: Priority;
  };
}

export interface AttendanceChanges {
  responsable?: string;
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
