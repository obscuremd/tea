import { api, type AuthResponse, type User } from '@/lib/api';
import { setSessionExpiredHandler, tokenStore } from '@/lib/api/client';
import { queryClient } from '@/lib/query';
import { connectRealtime, disconnectRealtime } from '@/lib/realtime';
import * as React from 'react';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /** true right after sign-up, until the "Tell us about yourself" form is submitted */
  needsOnboarding: boolean;
  /** Call with the response of login / verifyOtp. */
  signIn: (res: AuthResponse) => Promise<void>;
  /** Replace the cached user (e.g. after editing the profile) without changing onboarding state. */
  updateUser: (user: User) => void;
  finishOnboarding: (user: User) => void;
  signOut: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthStatus>('loading');
  const [user, setUser] = React.useState<User | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = React.useState(false);

  // On app start: if a token was saved, check it's still valid by fetching the current user.
  React.useEffect(() => {
    (async () => {
      const token = await tokenStore.load();
      if (!token) return setStatus('signedOut');
      try {
        const me = await api.auth.me();
        setUser(me);
        setNeedsOnboarding(!me.username); // signed up but never finished "About you"
        setStatus('signedIn');
      } catch {
        await tokenStore.clear();
        setStatus('signedOut');
      }
    })();
  }, []);

  // The API refused to renew the session (expired, or signed out elsewhere): back to sign-in.
  React.useEffect(() => {
    setSessionExpiredHandler(() => {
      queryClient.clear();
      setUser(null);
      setStatus('signedOut');
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  // live chat and notifications while signed in
  React.useEffect(() => {
    if (status === 'signedIn') connectRealtime();
    else disconnectRealtime();
  }, [status]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      needsOnboarding,
      signIn: async (res) => {
        await tokenStore.save(res.accessToken, res.refreshToken);
        setUser(res.user);
        setNeedsOnboarding(res.needsOnboarding);
        setStatus('signedIn');
      },
      updateUser: (u) => setUser(u),
      finishOnboarding: (u) => {
        setUser(u);
        setNeedsOnboarding(false);
      },
      signOut: async () => {
        await api.auth.logout().catch(() => {});
        await tokenStore.clear();
        queryClient.clear();
        setUser(null);
        setStatus('signedOut');
      },
    }),
    [status, user, needsOnboarding]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
