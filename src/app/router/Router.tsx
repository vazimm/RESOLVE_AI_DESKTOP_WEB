import { ProtectedRoute } from '@/app/providers';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import AttendanceForm from '@/features/admin/pages/AttendanceForm';
import ManageOccurrences from '@/features/admin/pages/ManageOccurrences';
import Reports from '@/features/admin/pages/Reports';
import { Login } from '@/features/auth/pages/Login';
import { Signup } from '@/features/auth/pages/Signup';
import History from '@/features/occurrences/pages/History';
import { MyOccurrences } from '@/features/occurrences/pages/MyOccurrences';
import NewOccurrence from '@/features/occurrences/pages/NewOccurrence';
import OccurrenceDetails from '@/features/occurrences/pages/OccurrenceDetails';
import OccurrenceEvaluation from '@/features/occurrences/pages/OccurrenceEvaluation';
import Profile from '@/features/profile/pages/Profile';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { RootRedirect } from './RootRedirect';

const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/signup',
    element: <Signup />,
  },
  {
    path: '/',
    element: <RootRedirect />,
  },

  // ROTAS USER — 5
  {
    path: '/app/occurrences',
    element: (
      <ProtectedRoute requiredRole="user">
        <MyOccurrences />
      </ProtectedRoute>
    ),
  },
  {
    path: '/app/occurrences/new',
    element: (
      <ProtectedRoute requiredRole="user">
        <NewOccurrence />
      </ProtectedRoute>
    ),
  },
  {
    path: '/app/occurrences/:id',
    element: (
      <ProtectedRoute requiredRole="user">
        <OccurrenceDetails />
      </ProtectedRoute>
    ),
  },
  {
    path: '/app/occurrences/:id/evaluate',
    element: (
      <ProtectedRoute requiredRole="user">
        <OccurrenceEvaluation />
      </ProtectedRoute>
    ),
  },
  {
    path: '/app/history',
    element: (
      <ProtectedRoute requiredRole="user">
        <History />
      </ProtectedRoute>
    ),
  },
  // ROTAS ADMIN — 4
  {
    path: '/admin/dashboard',
    element: (
      <ProtectedRoute requiredRole="admin">
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/occurrences',
    element: (
      <ProtectedRoute requiredRole="admin">
        <ManageOccurrences />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/occurrences/:id/attendance',
    element: (
      <ProtectedRoute requiredRole="admin">
        <AttendanceForm />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/reports',
    element: (
      <ProtectedRoute requiredRole="admin">
        <Reports />
      </ProtectedRoute>
    ),
  },
  // ROTA COMPARTILHADA — 1
  {
    path: '/app/profile',
    element: (
      <ProtectedRoute>
        <Profile />
      </ProtectedRoute>
    ),
  },
]);

export function Router() {
  return <RouterProvider router={router} />;
}
