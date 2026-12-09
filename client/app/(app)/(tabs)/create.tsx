import { Redirect } from 'expo-router';

/** Placeholder so the "Create" tab exists. Pressing the tab opens /upload instead (see (tabs)/_layout.tsx). */
export default function CreateTab() {
  return <Redirect href="/upload" />;
}
