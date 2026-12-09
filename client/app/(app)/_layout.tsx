import { Stack } from 'expo-router';

// the screen underneath when a deep link opens something over the tabs (SDK 58 name: anchor)
export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Signed-in area. The tab bar lives in (tabs); the screens listed here open *over* the tabs
 * (no tab bar): stories, Shorts, comment sheet, upload sheet, other people's profiles.
 */
export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="users/[id]" />
      <Stack.Screen
        name="stories/new"
        options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="stories/[userId]"
        options={{ presentation: 'fullScreenModal', animation: 'fade' }}
      />
      <Stack.Screen
        name="shorts/index"
        options={{ presentation: 'fullScreenModal', animation: 'fade' }}
      />
      <Stack.Screen name="posts/[id]/comments" options={{ presentation: 'modal' }} />
      <Stack.Screen name="upload" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
