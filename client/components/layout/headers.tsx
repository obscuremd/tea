import { IconButton } from '@/components/buttons';
import { CountBadge, Dot, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/** The logo lives in components/brand.tsx; re-exported so headers keep one import. */
export { Wordmark } from '@/components/brand';

/** Header icon (bell), with an optional unread dot or count. */
export function HeaderIconButton({
  icon,
  onPress,
  label,
  className,
  badge,
  dot,
}: {
  icon: LucideIcon;
  onPress?: () => void;
  label: string;
  className?: string;
  badge?: number;
  dot?: boolean;
}) {
  return (
    <IconButton icon={icon} label={label} onPress={onPress} variant="ghost" className={className}>
      {badge ? <CountBadge count={badge} className="right-1 top-1" /> : dot ? <Dot /> : null}
    </IconButton>
  );
}

/** Serif page title on the left, icons on the right. Used on Discover, Market, Messages. */
export function AppHeader({
  title,
  right,
}: {
  title: string;
  right?: React.ReactNode;
  /** @deprecated v3 headers don't show the logo */
  logo?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between pb-2 pt-3">
      <Text className="text-[34px] leading-[40px] font-display" accessibilityRole="header">
        {title}
      </Text>
      <View className="-mr-2 flex-row items-center">{right}</View>
    </View>
  );
}

/** Back chevron, then a large serif page title (Sales orders, Transactions, …). */
export function BackHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  return (
    <View className="gap-4 pb-4 pt-1">
      <PressableScale
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="-ml-2 size-10 items-center justify-center self-start">
        <Icon as={ChevronLeft} size={24} strokeWidth={1.5} />
      </PressableScale>
      {title ? (
        <View className="flex-row items-end justify-between gap-3">
          <View className="flex-1 gap-1.5">
            <Text className="text-[34px] leading-[38px] font-display" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text className="text-[15px] leading-5 text-muted-foreground">{subtitle}</Text>
            ) : null}
          </View>
          {right}
        </View>
      ) : null}
    </View>
  );
}

/** Compact bar for full-screen flows: back chevron, centred small title, optional right action. */
export function TopBar({
  title,
  right,
  onBack,
}: {
  title?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  return (
    <View className="h-12 flex-row items-center justify-between">
      <PressableScale
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="-ml-2 size-10 items-center justify-center">
        <Icon as={ChevronLeft} size={24} strokeWidth={1.5} />
      </PressableScale>
      {title ? (
        <Text className="absolute inset-x-12 text-center text-[16px] font-medium" numberOfLines={1}>
          {title}
        </Text>
      ) : null}
      <View className="-mr-2 min-w-10 flex-row items-center justify-end">{right}</View>
    </View>
  );
}
