import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Tiny vibrations that make taps feel physical. No-ops on web.
 * Use sparingly: selections, toggles (like/save/follow) and successes, not every tap.
 */
const run = (fn: () => Promise<void>) => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

export const haptics = {
  /** chips, tabs, segmented controls */
  selection: () => run(() => Haptics.selectionAsync()),
  /** like, save, follow, add to cart */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** create button, big actions */
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
