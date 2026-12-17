import type { ReactNode } from 'react';
import type { NewOccurrenceData, UserRole, Priority } from '@/types';
import type {
  AttendanceChanges,
  Occurrence,
  SaveAttendanceResult,
} from './occurrence';
import type { User } from './user';

export interface OccurrenceContextType {
  occurrences: Occurrence[];
  assumeOccurrence: (
    occurrenceId: number,
    priority: Priority
  ) => Promise<SaveAttendanceResult>;
  saveAttendance: (
    occurrenceId: number,
    changes: AttendanceChanges,
    author: User
  ) => Promise<SaveAttendanceResult>;
  addComment: (
    occurrenceId: number,
    text: string,
    author: User
  ) => Promise<void>;
  evaluateOccurrence: (
    occurrenceId: number,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string | undefined,
    author: User
  ) => Promise<void>;
  createOccurrence: (occurrence: NewOccurrenceData) => Promise<void>;
}

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export interface QueryProviderProps {
  children: ReactNode;
}
