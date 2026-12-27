import { AppLayout } from '@/app/layouts/AppLayout';
import { Loading } from '@/components/Loading';
import type { ProtectedRouteProps } from '@/interfaces';
import { Navigate } from 'react-router-dom';
import { useAuth } from './authContext';

export function ProtectedRoute({
  children,
  requiredRole,
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <Loading />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/login" replace />;
  }

  return <AppLayout role={user.role}>{children}</AppLayout>;
}
