import { useAuth } from '@/app/providers/authContext';
import type { UserRole } from '@/types';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export function AppLayout({
  children,
  role,
}: {
  children: ReactNode;
  role: UserRole;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const links =
    role === 'admin'
      ? [
          { to: '/admin/dashboard', label: 'Visão geral' },
          { to: '/admin/occurrences/review', label: 'Revisar ocorrências' },
          { to: '/admin/occurrences', label: 'Minhas ocorrências' },
          {
            to: '/admin/occurrences/finished',
            label: 'Ocorrências finalizadas',
          },
          { to: '/admin/reports', label: 'Relatórios' },
          { to: '/app/profile', label: 'Meu perfil' },
        ]
      : [
          { to: '/app/occurrences', label: 'Minhas ocorrências' },
          { to: '/app/occurrences/new', label: 'Nova ocorrência' },
          { to: '/app/history', label: 'Histórico' },
          { to: '/app/profile', label: 'Meu perfil' },
        ];

  const isActive = (to: string) => {
    if (
      to === '/admin/occurrences' &&
      (pathname.startsWith('/admin/occurrences/review') ||
        pathname.startsWith('/admin/occurrences/finished'))
    )
      return false;
    if (to === '/app/occurrences') {
      return (
        pathname === to ||
        (pathname.startsWith(`${to}/`) && pathname !== '/app/occurrences/new')
      );
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : 'Não foi possível encerrar a sessão.'
      );
    }
  };

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <div className="app-brand">Resolve Aí</div>
        <nav aria-label="Navegação principal">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={isActive(to) ? 'app-nav-link active' : 'app-nav-link'}
              aria-current={isActive(to) ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
          <button
            type="button"
            className="app-nav-link app-logout"
            onClick={handleLogout}
          >
            Fazer Logout
          </button>
        </nav>
        {logoutError && (
          <div role="alert" className="error-banner app-logout-error">
            {logoutError}
          </div>
        )}
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}
