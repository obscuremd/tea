import { AnimatedBox, PressableScale, RollingText, TIMING } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { formatCount } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { COLORS, EASE } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Heart, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/**
 * Optimistic on/off state with a counter (likes, saves, follows): flips instantly, calls the API,
 * and rolls back if the API fails. Share it between the like button and double-tap.
 */
export function useOptimisticToggle(
  initial: boolean,
  initialCount: number,
  commit: (next: boolean) => Promise<unknown>
) {
  const [on, setOn] = React.useState(initial);
  const [count, setCount] = React.useState(initialCount);
  const set = (next: boolean) => {
    if (next === on) return;
    setOn(next);
    setCount((c) => c + (next ? 1 : -1));
    commit(next).catch(() => {
      setOn(!next);
      setCount((c) => c + (next ? -1 : 1));
    });
  };
  return { on, count, set, toggle: () => set(!on) };
}

/** A gentle swell when something is switched on (like, save). */
function useSwell(on: boolean) {
  const scale = useSharedValue(1);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (on) {
      scale.value = withSequence(
        withTiming(1.14, { duration: 140, easing: EASE }),
        withTiming(1, TIMING.move)
      );
    }
  }, [on, scale]);
  return useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
}

/** Thin heart that fills in ivory when liked. */
export function LikeButton({
  liked,
  count,
  onPress,
  size = 22,
}: {
  liked: boolean;
  count?: number;
  onPress: () => void;
  size?: number;
}) {
  const swell = useSwell(liked);
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      scaleTo={0.92}
      accessibilityRole="button"
      accessibilityLabel={liked ? 'Unlike' : 'Like'}
      accessibilityState={{ selected: liked }}
      className="h-10 flex-row items-center gap-1.5 pr-3">
      <AnimatedBox style={swell}>
        <Icon
          as={Heart}
          size={size}
          strokeWidth={1.5}
          color={COLORS.foreground}
          fill={liked ? COLORS.foreground : 'transparent'}
        />
      </AnimatedBox>
      {count !== undefined && count > 0 ? (
        <RollingText value={formatCount(count)} className="text-[14px] text-foreground/80" />
      ) : null}
    </PressableScale>
  );
}

/** Thin icon + optional count (comment, share, save…). */
export function ActionButton({
  icon,
  label,
  count,
  onPress,
  active,
  activeColor = COLORS.foreground,
}: {
  icon: LucideIcon;
  label: string;
  count?: number;
  onPress?: () => void;
  active?: boolean;
  activeColor?: string;
}) {
  const swell = useSwell(!!active);
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.92}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn('h-10 flex-row items-center gap-1.5 px-2')}>
      <AnimatedBox style={swell}>
        <Icon
          as={icon}
          size={21}
          strokeWidth={1.5}
          color={active ? activeColor : COLORS.foreground}
          fill={active ? activeColor : 'transparent'}
        />
      </AnimatedBox>
      {count !== undefined && count > 0 ? (
        <RollingText value={formatCount(count)} className="text-[14px] text-foreground/80" />
      ) : null}
    </PressableScale>
  );
}

/** Large ivory heart that blooms over a photo on double-tap. Change `trigger` to play it. */
export function HeartBurst({ trigger }: { trigger: number }) {
  const scale = useSharedValue(0.85);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    if (trigger === 0) return;
    scale.value = 0.85;
    scale.value = withTiming(1, { duration: 420, easing: EASE });
    opacity.value = withSequence(
      withTiming(0.95, { duration: 160 }),
      withDelay(420, withTiming(0, { duration: 380, easing: EASE }))
    );
  }, [trigger, scale, opacity]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      <AnimatedBox style={style}>
        <Icon
          as={Heart}
          size={84}
          color={COLORS.foreground}
          fill={COLORS.foreground}
          strokeWidth={0}
        />
      </AnimatedBox>
    </View>
  );
}
