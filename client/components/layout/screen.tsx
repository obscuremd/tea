import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { cn } from '@/lib/utils';
import * as React from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ScreenProps = {
  children: React.ReactNode;
  /** Wrap content in a ScrollView (default true). Use false when the screen has its own FlatList. */
  scroll?: boolean;
  /** Add the standard 20pt side padding (default true). */
  padded?: boolean;
  className?: string;
  contentClassName?: string;
  /** Rendered outside the scroll area, pinned to the bottom (e.g. "Add To Cart"). */
  footer?: React.ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  /** Which safe-area edges to respect. Tab screens don't need the bottom one. */
  edges?: ('top' | 'bottom')[];
};

/** Base wrapper for every page: dark background, safe area, optional scroll + sticky footer. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  className,
  contentClassName,
  footer,
  refreshControl,
  edges = ['top'],
}: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName={cn(padded && 'px-5', 'pb-10', contentClassName)}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}>
      {children}
    </ScrollView>
  ) : (
    <View className={cn('flex-1', padded && 'px-5', contentClassName)}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} className={cn('flex-1 bg-background', className)}>
      <KeyboardAvoider className="flex-1">
        {body}
        {footer ? <View className="border-t border-border px-5 pb-3 pt-3">{footer}</View> : null}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
