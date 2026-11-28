import type { ReactNode } from 'react';
import type { NewOccurrenceData, UserRole } from '@/types';
import type {
  AttendanceChanges,
  Occurrence,
  SaveAttendanceResult,
} from './occurrence';
import type { User } from './user';

export interface OccurrenceContextType {
  occurrences: Occurrence[];
  saveAttendance: (
    occurrenceId: string,
    changes: AttendanceChanges,
    author: User
  ) => SaveAttendanceResult;
  addComment: (occurrenceId: string, text: string, author: User) => void;
  evaluateOccurrence: (
    occurrenceId: string,
    rating: 1 | 2 | 3 | 4 | 5,
    comment: string | undefined,
    author: User
  ) => void;
  createOccurrence: (occurrence: NewOccurrenceData) => void;
}

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export interface QueryProviderProps {
  children: ReactNode;
}
