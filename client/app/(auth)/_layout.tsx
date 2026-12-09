import { Stack } from 'expo-router';

// the first screen of the signed-out area (SDK 58 renamed initialRouteName to anchor)
export const unstable_settings = {
  anchor: 'onboarding',
};

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
