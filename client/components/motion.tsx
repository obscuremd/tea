import { haptics } from '@/lib/haptics';
import { EASE } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { LinearGradient } from 'expo-linear-gradient';
import { cssInterop } from 'nativewind';
import * as React from 'react';
import {
  Easing as RNEasing,
  Animated as RNAnimated,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * Motion kit, v3. Calm and deliberate: things fade and settle, nothing bounces.
 * One easing curve (EASE in lib/theme), short presses (~160 ms), soft entrances (~500 ms).
 */

/** Timing presets. */
export const TIMING = {
  press: { duration: 160, easing: EASE },
  move: { duration: 380, easing: EASE },
  enter: { duration: 520, easing: EASE },
} as const;

/**
 * IMPORTANT (native only): never give a Reanimated component both a `className` and a
 * useAnimatedStyle() result. NativeWind merges className styles into the `style` prop by flattening the
 * array, and Reanimated then mistakes the whole flattened object for the animated style: everything
 * else (position, size, colour, layout) silently disappears on iOS/Android. Web is unaffected, which
 * is why it's easy to miss.
 *
 * So: animated styles go on `AnimatedBox` (which NativeWind leaves alone) with plain style objects only,
 * and classes go on ordinary Views around it.
 */
export const AnimatedBox = Animated.createAnimatedComponent(View);

// The press animation uses React Native's own Animated: its values survive NativeWind's style merge,
// so a PressableScale keeps both its classes and its scale.
const AnimatedPressable = RNAnimated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: 'style' });
const PRESS_EASE = RNEasing.bezier(0.22, 1, 0.36, 1);

type PressableScaleProps = PressableProps & {
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** how far to shrink while pressed (default 0.98) */
  scaleTo?: number;
  haptic?: keyof typeof haptics | false;
};

/** A Pressable that settles in a touch while held. Use it for every tappable card/button. */
export function PressableScale({
  scaleTo = 0.98,
  haptic = false,
  onPressIn,
  onPressOut,
  onPress,
  style,
  disabled,
  ...props
}: PressableScaleProps) {
  const scale = React.useRef(new RNAnimated.Value(1)).current;
  const animateTo = (to: number, duration: number) =>
    RNAnimated.timing(scale, {
      toValue: to,
      duration,
      easing: PRESS_EASE,
      useNativeDriver: true,
    }).start();

  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      // scale only: an animated opacity here would override `opacity-*` classes (e.g. disabled states)
      style={[style, scaleTo < 1 ? { transform: [{ scale }] } : null]}
      onPressIn={(e) => {
        if (scaleTo < 1) animateTo(scaleTo, TIMING.press.duration);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (scaleTo < 1) animateTo(1, TIMING.move.duration);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics[haptic]();
        onPress?.(e);
      }}
    />
  );
}

/** Fades children in when they first appear. `index` staggers lists (first 8 items only). */
export function FadeInItem({
  index = 0,
  children,
  className,
  style,
}: {
  index?: number;
  children: React.ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      entering={FadeIn.delay(Math.min(index, 8) * 50)
        .duration(TIMING.enter.duration)
        .easing(EASE)}
      className={className}
      style={style}>
      {children}
    </Animated.View>
  );
}

/** A value that cross-fades when it changes (like counts, totals). */
export function RollingText({ value, className }: { value: string | number; className?: string }) {
  const first = React.useRef(true);
  React.useEffect(() => {
    first.current = false;
  }, []);
  return (
    <Animated.Text
      key={String(value)}
      entering={first.current ? undefined : FadeIn.duration(240)}
      exiting={FadeOut.duration(120)}
      className={cn('text-foreground font-normal', className)}>
      {value}
    </Animated.Text>
  );
}

/** Loading placeholder with a faint light sweep. Compose these into skeletons. */
export function Shimmer({
  className,
  style,
}: {
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = React.useState(0);
  const progress = useSharedValue(0);

  React.useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: 1600, easing: EASE }), -1);
  }, [progress]);

  const sweep = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-width, width]) }],
  }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className={cn('overflow-hidden rounded-lg bg-card', className)}
      style={style}>
      <AnimatedBox style={[{ position: 'absolute', top: 0, bottom: 0, width }, sweep]}>
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.035)', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </AnimatedBox>
    </View>
  );
}

/** Small rose count for icons (unread chats). */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <Animated.View
      key={count}
      entering={FadeIn.duration(200)}
      className={cn(
        'absolute -right-1 -top-1 h-4 min-w-4 items-center justify-center rounded-full bg-rose px-1',
        className
      )}>
      <Animated.Text className="text-[9px] leading-[11px] text-white font-semibold">
        {count > 9 ? '9+' : count}
      </Animated.Text>
    </Animated.View>
  );
}

/** Small rose unread dot. */
export function Dot({ className }: { className?: string }) {
  return <View className={cn('absolute right-2 top-2 size-1.5 rounded-full bg-rose', className)} />;
}

/** Counts a number up from 0 (or its last value) when it changes, e.g. wallet balance, points. */
export function useCountUp(target: number, duration = 700) {
  const [value, setValue] = React.useState(0);
  const from = React.useRef(0);
  React.useEffect(() => {
    const start = Date.now();
    const begin = from.current;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4); // ease-out quart
      setValue(begin + (target - begin) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
