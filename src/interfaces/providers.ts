import type { ReactNode } from 'react';
import type { UserRole } from '@/types';

export interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: UserRole;
}

export interface QueryProviderProps {
  children: ReactNode;
}
