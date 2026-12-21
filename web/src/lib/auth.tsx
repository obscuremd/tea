import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthResponse, User } from '@contract/api-types';
import { api, session } from './api';
import { queryClient } from './query';
import { connectRealtime, disconnectRealtime } from './realtime';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthValue = {
  status: Status;
  user: User | null;
  /** signed up but hasn't finished "About you" yet */
  needsOnboarding: boolean;
  signIn: (res: AuthResponse) => void;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(session.hasSession() ? 'loading' : 'signedOut');
  const [user, setUser] = useState<User | null>(null);

  // a saved session: check it still works
  useEffect(() => {
    if (!session.hasSession()) return;
    api.users
      .me()
      .then((me) => {
        setUser(me);
        setStatus('signedIn');
      })
      .catch(() => {
        session.clear();
        setStatus('signedOut');
      });
  }, []);

  useEffect(() => {
    session.onExpired(() => {
      queryClient.clear();
      setUser(null);
      setStatus('signedOut');
    });
    return () => session.onExpired(null);
  }, []);

  useEffect(() => {
    if (status === 'signedIn') connectRealtime();
    else disconnectRealtime();
  }, [status]);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      needsOnboarding: Boolean(user && !user.username),
      signIn: (res) => {
        session.save(res);
        setUser(res.user);
        setStatus('signedIn');
      },
      setUser,
      signOut: async () => {
        await api.auth.logout().catch(() => undefined);
        session.clear();
        queryClient.clear();
        setUser(null);
        setStatus('signedOut');
      },
    }),
    [status, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
