import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { AuthStory, Brand } from './Harvest';
import { Icon, type IconName } from './Icon';

type NavItem = { to: string; label: string; short: string; icon: IconName; end?: boolean };

const NAV: Record<string, NavItem[]> = {
  BUYER: [
    { to: '/market', label: 'Marketplace', short: 'Market', icon: 'market' },
    { to: '/orders', label: 'My orders', short: 'My orders', icon: 'orders' },
    { to: '/account', label: 'Account', short: 'Account', icon: 'account' },
  ],
  SUPPLIER: [
    { to: '/supplier', label: 'My batches', short: 'Batches', icon: 'market', end: true },
    { to: '/supplier/post', label: 'Post produce', short: 'Post', icon: 'plus' },
    { to: '/account', label: 'Account', short: 'Account', icon: 'account' },
  ],
  COORDINATOR: [
    { to: '/coordinator', label: 'Batches', short: 'Batches', icon: 'market', end: true },
    { to: '/coordinator/issues', label: 'Alerts and issues', short: 'Issues', icon: 'alert' },
    { to: '/coordinator/users', label: 'Buyers and suppliers', short: 'People', icon: 'account' },
    { to: '/coordinator/batches', label: 'Listings', short: 'Listings', icon: 'orders' },
    { to: '/coordinator/invites', label: 'Invites', short: 'Invites', icon: 'plus' },
    { to: '/account', label: 'Account', short: 'Account', icon: 'account' },
  ],
};

const MOBILE: Record<string, string[]> = {
  COORDINATOR: ['/coordinator', '/coordinator/issues', '/account'],
};

const cls = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');

function AppHeader({ items, home }: { items: NavItem[]; home: string }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const name = user?.businessName || user?.fullName || 'HarvestLink user';
  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand to={home} />
        <nav className="desktop-nav" aria-label="Main navigation">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={cls}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <span className="user-chip">
            <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
            <span>{name}</span>
          </span>
          <button className="icon-button signout" type="button" onClick={() => void signOut()} aria-label="Sign out">
            <Icon name="close" size={18} />
          </button>
        </div>
        <button className="menu-button" type="button" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <Icon name={menu ? 'close' : 'menu'} />
        </button>
      </div>
      {menu && (
        <nav className="mobile-menu" aria-label="Menu">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} onClick={() => setMenu(false)}>
              {i.label}
            </NavLink>
          ))}
          <button type="button" onClick={() => void signOut()}>
            Log out
          </button>
        </nav>
      )}
    </header>
  );
}

function MobileNav({ items }: { items: NavItem[] }) {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={cls}>
          <Icon name={i.icon} size={19} />
          <span>{i.short}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function CoordinatorShell({ items, children }: { items: NavItem[]; children: ReactNode }) {
  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <Brand light to="/coordinator" />
        <nav aria-label="Coordinator navigation">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={cls}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          Signed in as coordinator.
          <br />
          Your HarvestLink workspace.
        </div>
      </aside>
      <section className="dashboard-content">{children}</section>
    </div>
  );
}

const HIDE_MOBILE_NAV = [/^\/market\/[^/]+/];

export function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const items = user ? (NAV[user.role] ?? []) : [];
  const home = items[0]?.to ?? '/';
  const coordinator = user?.role === 'COORDINATOR';
  const mobileItems = MOBILE[user?.role ?? ''] ? items.filter((i) => MOBILE[user!.role]!.includes(i.to)) : items;
  const showMobileNav = !HIDE_MOBILE_NAV.some((r) => r.test(location.pathname));

  const page = (
    <ErrorBoundary resetKey={location.pathname}>
      <Outlet />
    </ErrorBoundary>
  );

  return (
    <div className="app-shell">
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      {!coordinator && <AppHeader items={items} home={home} />}
      <main id="main" className={`page-area${coordinator ? ' page-dashboard' : ''}`}>
        {coordinator ? <CoordinatorShell items={items}>{page}</CoordinatorShell> : page}
      </main>
      {showMobileNav && <MobileNav items={mobileItems} />}
    </div>
  );
}

export function DashboardHead({ role, title, subtitle, actions }: { role: string; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="dashboard-head">
      <div>
        <span className="eyebrow">{role.toUpperCase()} WORKSPACE</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="title-action">{actions}</div>}
    </div>
  );
}

export function AuthFrame({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`auth-layout auth-flow-layout ${className}`}>
      <AuthStory />
      <section className="auth-form-panel">
        <div className="auth-form-wrap auth-flow-content">
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
      </section>
    </div>
  );
}


export function AuthLayout() {
  return <Outlet />;
}
