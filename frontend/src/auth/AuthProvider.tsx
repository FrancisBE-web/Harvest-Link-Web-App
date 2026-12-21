import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, type AuthSession, type Profile } from '../api';
import { endSession, onSessionEnded, refreshSession } from '../api/client';
import { ApiError } from '../api/errors';
import { tokenStore } from '../api/tokens';

type Status = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: Status;
  user: Profile | null;
  bootError: ApiError | null;
  sessionExpired: boolean;
  acceptSession: (session: AuthSession) => void;
  setUser: (user: Profile) => void;
  logout: (opts?: { all?: boolean }) => Promise<void>;
  retryBoot: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<Profile | null>(null);
  const [bootError, setBootError] = useState<ApiError | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [bootKey, setBootKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setBootError(null);
    refreshSession()
      .then((session) => {
        if (cancelled) return;
        setUserState(session.user);
        setStatus('authenticated');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const e = ApiError.from(err);
        if (e.isNetwork || e.status >= 500) setBootError(e);
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, [bootKey]);

  useEffect(
    () =>
      onSessionEnded((reason) => {
        setUserState(null);
        setStatus('anonymous');
        setSessionExpired(reason === 'expired');
        queryClient.clear();
      }),
    [queryClient],
  );

  const acceptSession = useCallback(
    (session: AuthSession) => {
      queryClient.clear();
      tokenStore.set(session.accessToken, session.expiresIn);
      setUserState(session.user);
      setSessionExpired(false);
      setBootError(null);
      setStatus('authenticated');
    },
    [queryClient],
  );

  const setUser = useCallback((next: Profile) => setUserState(next), []);

  const logout = useCallback(async (opts?: { all?: boolean }) => {
    await authApi.logout(opts?.all ?? false).catch(() => undefined);
    endSession('signed-out');
  }, []);

  const retryBoot = useCallback(() => setBootKey((k) => k + 1), []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, bootError, sessionExpired, acceptSession, setUser, logout, retryBoot }),
    [status, user, bootError, sessionExpired, acceptSession, setUser, logout, retryBoot],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function useUser(): Profile {
  const { user } = useAuth();
  if (!user) throw new Error('useUser requires an authenticated user');
  return user;
}
