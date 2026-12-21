import { PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text, TextClassContext } from '@/components/ui/text';
import type { haptics } from '@/lib/haptics';
import { COLORS } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, View, type PressableProps } from 'react-native';

type BaseProps = Omit<PressableProps, 'children' | 'style'> & {
  children: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
  haptic?: keyof typeof haptics | false;
};

const HEIGHT = { sm: 'h-10 px-5', default: 'h-[54px] px-7', lg: 'h-14 px-8' } as const;
const LABEL = { sm: 'text-[14px]', default: 'text-[16px]', lg: 'text-[17px]' } as const;

/**
 * The one main action on a screen (Continue, Log in, Checkout, Pay…): an ivory pill with dark text.
 * No colour, no glow; it stands out because nothing else on the screen is ivory and filled.
 */
export function PrimaryButton({
  children,
  loading,
  disabled,
  icon,
  size = 'default',
  className,
  haptic = 'tap',
  ...props
}: BaseProps & { loading?: boolean; size?: keyof typeof HEIGHT }) {
  const inactive = disabled || loading;
  return (
    <PressableScale
      disabled={inactive}
      haptic={haptic}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive }}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-full',
        HEIGHT[size],
        inactive && !loading ? 'bg-secondary' : 'bg-foreground',
        className
      )}
      {...props}>
      {loading ? (
        <ActivityIndicator color={COLORS.background} />
      ) : (
        <TextClassContext.Provider
          value={cn(
            'font-medium tracking-[0.2px]',
            LABEL[size],
            inactive ? 'text-muted-foreground' : 'text-background'
          )}>
          {icon ? (
            <Icon
              as={icon}
              size={size === 'sm' ? 15 : 17}
              strokeWidth={1.75}
              color={inactive ? COLORS.mutedForeground : COLORS.background}
            />
          ) : null}
          {typeof children === 'string' ? <Text>{children}</Text> : children}
        </TextClassContext.Provider>
      )}
    </PressableScale>
  );
}

/** Quiet filled pill for secondary actions (Sign up, Continue with Google, Edit listing…). */
export function SecondaryButton({
  children,
  icon,
  size = 'default',
  className,
  haptic = false,
  ...props
}: BaseProps & { size?: keyof typeof HEIGHT }) {
  return (
    <PressableScale
      accessibilityRole="button"
      haptic={haptic}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-full bg-secondary',
        HEIGHT[size],
        props.disabled && 'opacity-40',
        className
      )}
      {...props}>
      <TextClassContext.Provider value={cn('font-medium text-foreground', LABEL[size])}>
        {icon ? <Icon as={icon} size={size === 'sm' ? 15 : 17} strokeWidth={1.75} /> : null}
        {typeof children === 'string' ? <Text>{children}</Text> : children}
      </TextClassContext.Provider>
    </PressableScale>
  );
}

/** Small pill: Follow, Add, View replies, Copy, listing status. */
export function Pill({
  children,
  icon,
  variant = 'white',
  size = 'sm',
  className,
  haptic = false,
  ...props
}: BaseProps & {
  /** white = high emphasis (Follow); dark / outline = quiet filled (Following, Copy) */
  variant?: 'white' | 'dark' | 'outline';
  size?: 'sm' | 'md';
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      haptic={haptic}
      className={cn(
        'flex-row items-center justify-center gap-1.5 rounded-full',
        size === 'sm' ? 'h-9 px-[18px]' : 'h-11 px-6',
        variant === 'white' ? 'bg-foreground' : 'bg-secondary',
        props.disabled && 'opacity-40',
        className
      )}
      {...props}>
      <TextClassContext.Provider
        value={cn(
          'font-medium',
          size === 'sm' ? 'text-[13px]' : 'text-[14px]',
          variant === 'white' ? 'text-background' : 'text-foreground'
        )}>
        {icon ? (
          <Icon
            as={icon}
            size={size === 'sm' ? 14 : 16}
            strokeWidth={1.75}
            color={variant === 'white' ? COLORS.background : COLORS.foreground}
          />
        ) : null}
        {typeof children === 'string' ? <Text>{children}</Text> : children}
      </TextClassContext.Provider>
    </PressableScale>
  );
}

/** Selectable chip: topics, filters. Soft filled when off, ivory when on. */
export function ToggleChip({
  label,
  active,
  onPress,
  size = 'md',
  className,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={cn(
        'items-center justify-center rounded-full',
        size === 'sm' ? 'h-9 px-4' : 'h-10 px-[18px]',
        active ? 'bg-foreground' : 'bg-secondary',
        className
      )}>
      <Text
        className={cn(
          size === 'sm' ? 'text-[13.5px]' : 'text-[14.5px]',
          active ? 'text-background' : 'text-foreground/85'
        )}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Round icon-only button (header actions, close, menu). */
export function IconButton({
  icon,
  label,
  className,
  size = 'md',
  variant = 'outline',
  children,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  icon: LucideIcon;
  label: string;
  className?: string;
  size?: 'sm' | 'md';
  /** outline = soft filled circle, ghost = icon only, solid = ivory circle */
  variant?: 'outline' | 'ghost' | 'solid';
  /** overlays such as a CountBadge */
  children?: React.ReactNode;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.94}
      className={cn(
        'items-center justify-center rounded-full',
        size === 'sm' ? 'size-9' : 'size-11',
        variant === 'outline' && 'bg-secondary',
        variant === 'solid' && 'bg-foreground',
        className
      )}
      {...props}>
      <Icon
        as={icon}
        size={size === 'sm' ? 17 : 20}
        strokeWidth={1.5}
        color={variant === 'solid' ? COLORS.background : COLORS.foreground}
      />
      {children}
    </PressableScale>
  );
}

/** Small spaced-out capitals above a value or a group ("AVAILABLE BALANCE", "DELIVERY"). */
export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text
      className={cn(
        'text-[11.5px] uppercase tracking-[1.6px] text-muted-foreground font-medium',
        className
      )}>
      {children}
    </Text>
  );
}

/** Thin horizontal rule. */
export function Hairline({ className }: { className?: string }) {
  return <View className={cn('h-px bg-border', className)} />;
}
