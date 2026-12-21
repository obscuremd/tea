import { AnimatedBox, PressableScale, TIMING } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { COLORS, EASE } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';

/** Serif section title with an optional muted count and a right-aligned link ("See all"). */
export function SectionTitle({
  title,
  count,
  className,
  size = 'md',
  action,
}: {
  title: string;
  count?: number;
  className?: string;
  size?: 'md' | 'lg';
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className={cn('flex-row items-baseline gap-2', className)}>
      <Text className={cn('font-display', size === 'lg' ? 'text-[30px]' : 'text-[24px]')}>
        {title}
      </Text>
      {count !== undefined ? (
        <Text className="text-[14px] text-muted-foreground">{count}</Text>
      ) : null}
      {action ? (
        <Text
          className="ml-auto text-[14px] text-rose-soft font-medium"
          onPress={action.onPress}
          suppressHighlighting>
          {action.label}
        </Text>
      ) : null}
    </View>
  );
}

/** "Show more ⌄" toggle under a list; the chevron turns. */
export function SeeMore({ expanded, onPress }: { expanded?: boolean; onPress: () => void }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: withTiming(expanded ? '180deg' : '0deg', TIMING.move) }],
  }));
  return (
    <PressableScale onPress={onPress} className="flex-row items-center gap-1 self-start py-2">
      <Text className="text-[14px] text-muted-foreground font-medium">
        {expanded ? 'Show less' : 'Show more'}
      </Text>
      <AnimatedBox style={style}>
        <Icon as={ChevronDown} size={15} strokeWidth={1.5} className="text-muted-foreground" />
      </AnimatedBox>
    </PressableScale>
  );
}

/**
 * Settings-style row: thin icon, title (+ subtitle), chevron or a custom right side.
 * Stack several inside a <Group>; rows draw their own hairline divider.
 */
export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  divider = true,
  iconClassName,
  titleClassName,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string | null;
  right?: React.ReactNode;
  onPress?: () => void;
  divider?: boolean;
  iconClassName?: string;
  titleClassName?: string;
}) {
  return (
    <>
      <PressableScale
        onPress={onPress}
        disabled={!onPress}
        scaleTo={1}
        className="min-h-[56px] flex-row items-center gap-4 py-3">
        {icon ? (
          <Icon
            as={icon}
            size={20}
            strokeWidth={1.5}
            className={cn('text-foreground', iconClassName)}
          />
        ) : null}
        <View className="flex-1 gap-0.5">
          <Text className={cn('text-[16px]', titleClassName)}>{title}</Text>
          {subtitle ? <Text className="text-[14px] text-muted-foreground">{subtitle}</Text> : null}
        </View>
        {right ??
          (onPress ? (
            <Icon as={ChevronRight} size={17} strokeWidth={1.5} className="text-muted-foreground" />
          ) : null)}
      </PressableScale>
      {divider ? <View className={cn('h-px bg-border', icon && 'ml-9')} /> : null}
    </>
  );
}

/** A quiet bordered block that groups rows (settings, summaries). */
export function Group({ children, className }: { children: React.ReactNode; className?: string }) {
  return <View className={cn('rounded-3xl bg-card px-4', className)}>{children}</View>;
}

/** Selectable option with a classic radio (Checkout s38, Pay Online s39). */
export function RadioRow({
  icon,
  title,
  subtitle,
  selected,
  onPress,
  disabled,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      scaleTo={0.99}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      className={cn(
        'flex-row items-center gap-4 rounded-3xl border bg-card px-4 py-4',
        selected ? 'border-rose/60' : 'border-transparent',
        disabled && 'opacity-40'
      )}>
      <Icon
        as={icon}
        size={20}
        strokeWidth={1.5}
        color={selected ? COLORS.rose : COLORS.foreground}
      />
      <View className="flex-1 gap-0.5">
        <Text className="text-[16px]">{title}</Text>
        {subtitle ? <Text className="text-[14px] text-muted-foreground">{subtitle}</Text> : null}
      </View>
      <View
        className={cn(
          'size-5 items-center justify-center rounded-full border',
          selected ? 'border-rose' : 'border-muted-foreground/60'
        )}>
        {selected ? (
          <Animated.View
            entering={FadeIn.duration(200).easing(EASE)}
            className="size-2.5 rounded-full bg-rose"
          />
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Calm empty state: a thin icon in a hairline circle, a serif title, a hint. */
export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(TIMING.enter.duration)}
      className="items-center gap-3 px-10 py-16">
      {icon ? (
        <View className="mb-2 size-16 items-center justify-center rounded-full bg-secondary">
          <Icon as={icon} size={24} strokeWidth={1.25} className="text-foreground/80" />
        </View>
      ) : null}
      <Text className="text-center text-[26px] leading-[30px] font-display">{title}</Text>
      {description ? (
        <Text className="text-center text-[15px] leading-[21px] text-muted-foreground">
          {description}
        </Text>
      ) : null}
    </Animated.View>
  );
}

export function Loading() {
  return (
    <View className="items-center py-12">
      <ActivityIndicator color={COLORS.mutedForeground} />
    </View>
  );
}

/** Bordered surface used for list items and summaries. */
export function OutlineCard({
  children,
  className,
  onPress,
}: {
  children: React.ReactNode;
  className?: string;
  onPress?: () => void;
}) {
  const base = cn('rounded-3xl bg-card p-4', className);
  if (onPress) {
    return (
      <PressableScale onPress={onPress} scaleTo={0.99} className={base}>
        {children}
      </PressableScale>
    );
  }
  return <View className={base}>{children}</View>;
}
