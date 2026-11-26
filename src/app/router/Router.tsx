import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from '@/features/dashboard/pages/Home';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Home />,
  },
]);

export function Router() {
  return <RouterProvider router={router} />;
}
