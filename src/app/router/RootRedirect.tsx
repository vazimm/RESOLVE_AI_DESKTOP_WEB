import { useAuth } from '@/app/providers';
import { Loading } from '@/components/Loading';
import { Navigate } from 'react-router-dom';

export function RootRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <Loading />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'user') {
    return <Navigate to="/app/occurrences" replace />;
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <Navigate to="/login" replace />;
}
