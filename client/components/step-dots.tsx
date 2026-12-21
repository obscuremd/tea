import { AnimatedBox, TIMING } from '@/components/motion';
import { COLORS } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { View } from 'react-native';
import { useAnimatedStyle, withTiming } from 'react-native-reanimated';

function Segment({ active, done }: { active: boolean; done: boolean }) {
  const style = useAnimatedStyle(() => ({ width: withTiming(active ? 28 : 12, TIMING.move) }));
  return (
    <AnimatedBox
      style={[
        style,
        {
          height: 2,
          borderRadius: 999,
          backgroundColor: active || done ? COLORS.foreground : 'rgba(242,241,238,0.2)',
        },
      ]}
    />
  );
}

/** Thin progress segments for multi-step flows; the current one is longer (onboarding, sign-up). */
export function StepDots({
  step,
  total,
  className,
}: {
  step: number;
  total: number;
  className?: string;
}) {
  return (
    <View
      className={cn('flex-row items-center gap-1.5', className)}
      accessibilityLabel={`Step ${step + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <Segment key={i} active={i === step} done={i < step} />
      ))}
    </View>
  );
}
