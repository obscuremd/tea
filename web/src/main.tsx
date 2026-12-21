import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { Wordmark } from '@/components/brand';
import { ToastProvider } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { queryClient } from '@/lib/query';
import { ForgotPasswordPage, OnboardingPage, SignInPage } from '@/pages/auth';
import { DiscoverPage } from '@/pages/discover';
import { HomePage } from '@/pages/home';
import { MessagesPage } from '@/pages/messages';
import { NotFoundPage, NotificationsPage, PostPage, RewardsPage, SettingsPage } from '@/pages/misc';
import { ProfilePage } from '@/pages/profile';
import './styles.css';

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="animate-pulse">
        <Wordmark size={34} />
      </div>
    </div>
  );
}

/** Signed in and onboarded, or off to sign-in / onboarding. */
function Private({ children }: { children: ReactNode }) {
  const { status, needsOnboarding } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut')
    return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  if (needsOnboarding) return <Navigate to="/welcome" replace />;
  return children;
}

function Public({ children }: { children: ReactNode }) {
  const { status, needsOnboarding } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Splash />;
  if (status === 'signedIn') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={needsOnboarding ? '/welcome' : (from ?? '/')} replace />;
  }
  return children;
}

function Onboarding() {
  const { status, needsOnboarding } = useAuth();
  if (status === 'loading') return <Splash />;
  if (status === 'signedOut') return <Navigate to="/sign-in" replace />;
  if (!needsOnboarding) return <Navigate to="/" replace />;
  return <OnboardingPage />;
}

function App() {
  return (
    <Routes>
      <Route
        path="/sign-in"
        element={
          <Public>
            <SignInPage />
          </Public>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <Public>
            <ForgotPasswordPage />
          </Public>
        }
      />
      <Route path="/welcome" element={<Onboarding />} />
      <Route path="/p/:id" element={<PostPage />} />
      <Route
        path="/"
        element={
          <Private>
            <HomePage />
          </Private>
        }
      />
      <Route
        path="/discover"
        element={
          <Private>
            <DiscoverPage />
          </Private>
        }
      />
      <Route
        path="/messages"
        element={
          <Private>
            <MessagesPage />
          </Private>
        }
      />
      <Route
        path="/messages/:id"
        element={
          <Private>
            <MessagesPage />
          </Private>
        }
      />
      <Route
        path="/notifications"
        element={
          <Private>
            <NotificationsPage />
          </Private>
        }
      />
      <Route
        path="/me"
        element={
          <Private>
            <ProfilePage />
          </Private>
        }
      />
      <Route
        path="/u/:id"
        element={
          <Private>
            <ProfilePage />
          </Private>
        }
      />
      <Route
        path="/settings"
        element={
          <Private>
            <SettingsPage />
          </Private>
        }
      />
      <Route
        path="/rewards"
        element={
          <Private>
            <RewardsPage />
          </Private>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
