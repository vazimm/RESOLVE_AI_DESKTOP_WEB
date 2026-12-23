import { useAuth } from '@/app/providers/authContext';
import type { UserRole } from '@/types';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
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
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuPath(null);
  }
  const menuOpen = menuPath === pathname;
  const closeMenu = () => setMenuPath(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const home = role === 'admin' ? '/admin/dashboard' : '/app/occurrences';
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
    closeMenu();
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

  useEffect(() => {
    const media = window.matchMedia?.('(min-width: 701px)');
    if (!media) return;
    const closeOnDesktop = () => {
      if (media.matches) setMenuPath(null);
    };
    media.addEventListener('change', closeOnDesktop);
    closeOnDesktop();
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    panel.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuPath(null);
        menuButton.current?.focus();
      }
      if (event.key !== 'Tab') return;
      const controls = document.querySelectorAll<HTMLElement>(
        '.mobile-menu a, .mobile-bottom-bar a, .mobile-bottom-bar button'
      );
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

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
      <div className="mobile-header">Resolve Aí</div>
      <main className="app-main" inert={menuOpen}>{children}</main>
      <div className="mobile-menu-viewport">
        <nav
          ref={panel}
          id="mobile-navigation"
          className={`mobile-menu${menuOpen ? ' is-open' : ''}`}
          aria-label="Menu de navegação"
          aria-hidden={!menuOpen}
          inert={!menuOpen}
        >
          <div className="mobile-menu-brand">Resolve Aí</div>
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className={isActive(to) ? 'app-nav-link active' : 'app-nav-link'}
              aria-current={isActive(to) ? 'page' : undefined}
              onClick={closeMenu}
            >
              {label}<span aria-hidden="true">›</span>
            </Link>
          ))}
        </nav>
      </div>
      <nav className="mobile-bottom-bar" aria-label="Navegação inferior">
        <Link to={home} onClick={closeMenu}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6" />
          </svg>
          Início
        </Link>
        <button
          ref={menuButton}
          type="button"
          aria-controls="mobile-navigation"
          aria-expanded={menuOpen}
          className={menuOpen ? 'active' : ''}
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            {menuOpen ? <path d="M5 5l14 14M19 5 5 19" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
          {menuOpen ? 'Fechar' : 'Menu'}
        </button>
        <button type="button" onClick={handleLogout}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M10 4H5v16h5M13 8l4 4-4 4M8 12h9" />
          </svg>
          Sair
        </button>
      </nav>
      {logoutError && (
        <div aria-live="polite" className="mobile-logout-error">{logoutError}</div>
      )}
    </div>
  );
}
