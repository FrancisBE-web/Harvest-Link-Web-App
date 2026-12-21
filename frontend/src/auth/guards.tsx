import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '../api';
import { PageSpinner } from '../components/ui';
import { useAuth } from './AuthProvider';

export const homeFor = (role: Role) =>
  role === 'BUYER' ? '/market' : role === 'SUPPLIER' ? '/supplier' : '/coordinator';

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <PageSpinner />;
  if (status === 'anonymous' || !user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageSpinner />;
  if (status === 'authenticated' && user) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

export function safeNext(next: string | null, fallback: string): string {
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
