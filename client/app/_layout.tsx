import '@/global.css';
import '@/lib/interop';

import { ToastProvider } from '@/components/toast';
import { AuthProvider, useAuth } from '@/lib/auth';
import { queryClient } from '@/lib/query';
import { COLORS, NAV_THEME } from '@/lib/theme';
import {
  Figtree_300Light,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useColorScheme } from 'nativewind';
import * as React from 'react';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
// The window behind every screen (seen during transitions and while the keyboard opens). Without this
// Android shows white there.
SystemUI.setBackgroundColorAsync(COLORS.background).catch(() => {});

export default function RootLayout() {
  const { setColorScheme } = useColorScheme();
  React.useEffect(() => setColorScheme('dark'), [setColorScheme]); // design is dark-only

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider value={NAV_THEME}>
          <ToastProvider>
            <StatusBar style="light" />
            <RootNavigator />
            <PortalHost />
          </ToastProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

/**
 * Stack.Protected shows a group only while its `guard` is true. When a guard turns false (you sign in
 * or out), expo-router redirects to that group's `redirectTo`. Since SDK 58 the redirect needs a real
 * page: without one it fell back to the root stack's anchor, which this layout doesn't have, and the
 * app opened on "Page not found".
 */
function RootNavigator() {
  const { status, needsOnboarding } = useAuth();
  // a font that fails to load falls back to the system font, so don't block on errors
  const [fontsLoaded, fontError] = useFonts({
    Figtree_300Light,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    // soft, wonky Fraunces baked into static files (see assets/fonts/README.md)
    FrauncesSoft_400Regular: require('../assets/fonts/FrauncesSoft_400Regular.ttf'),
    FrauncesSoft_500Medium: require('../assets/fonts/FrauncesSoft_500Medium.ttf'),
    FrauncesSoft_400Regular_Italic: require('../assets/fonts/FrauncesSoft_400Regular_Italic.ttf'),
  });
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);

  React.useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected
        guard={signedIn && !needsOnboarding}
        // signed out → the welcome slides; signed up but not finished → the profile step
        redirectTo={signedIn ? '/register' : '/onboarding'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn || needsOnboarding} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
