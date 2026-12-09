import { AnimatedBox, TIMING } from '@/components/motion';
import { COLORS } from '@/lib/theme';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import * as React from 'react';
import { Pressable, View, type LayoutRectangle } from 'react-native';
import { LinearTransition } from 'react-native-reanimated';

const GLIDE = LinearTransition.duration(TIMING.move.duration).easing(TIMING.move.easing);

/**
 * Tabs with an indicator that glides to the selected option
 * ("For You | Following | Shorts", "Email | Phone", "My cart | Ongoing | Completed").
 * The screen renders the matching content itself based on `value`.
 *
 * variant "underline" (default): text tabs over a hairline, thin rose indicator.
 * variant "pill": quiet bordered track with a raised segment, for forms.
 */
export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  className,
  variant = 'underline',
  stretch = false,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
  variant?: 'pill' | 'underline';
  /** fill the full width with equal segments */
  stretch?: boolean;
}) {
  const layouts = React.useRef<Record<string, LayoutRectangle>>({});
  const pill = variant === 'pill';
  // The indicator's place lives in React state, so it always renders where it should, and a
  // layout transition glides it between tabs. (Driving it from shared values alone sometimes
  // left the underline invisible on Android after the first layout.)
  const [geom, setGeom] = React.useState<{ x: number; w: number } | null>(null);

  const place = React.useCallback(
    (key: string) => {
      const l = layouts.current[key];
      if (!l) return;
      // the underline sits under the label only, not the whole tap area
      const inset = pill ? 0 : stretch ? l.width * 0.25 : 12;
      setGeom({ x: l.x + inset, w: l.width - inset * 2 });
    },
    [pill, stretch]
  );

  React.useEffect(() => {
    place(value);
  }, [value, place]);

  return (
    <View
      accessibilityRole="tablist"
      className={cn(
        'flex-row',
        pill ? 'rounded-full bg-card p-1' : 'border-b border-border',
        stretch ? 'self-stretch' : 'self-start',
        className
      )}>
      <AnimatedBox
        pointerEvents="none"
        layout={GLIDE}
        style={[
          { position: 'absolute', left: geom?.x ?? 0, width: geom?.w ?? 0, opacity: geom ? 1 : 0 },
          pill
            ? { top: 4, bottom: 4, borderRadius: 999, backgroundColor: COLORS.secondary }
            : // fully inside the row (over its hairline): Android clips anything that pokes out
              { bottom: 0, height: 2, backgroundColor: COLORS.rose },
        ]}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => {
              layouts.current[o.value] = e.nativeEvent.layout;
              if (o.value === value) place(o.value);
            }}
            onPress={() => {
              if (!active) haptics.selection();
              onChange(o.value);
            }}
            className={cn(
              'items-center justify-center',
              pill ? 'h-10 px-5' : 'h-12 px-3',
              stretch && 'flex-1'
            )}>
            <Text
              className={cn(
                'text-[15px]',
                active ? 'text-foreground font-medium' : 'text-muted-foreground'
              )}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
