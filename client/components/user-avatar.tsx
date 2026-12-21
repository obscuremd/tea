import { Text } from '@/components/ui/text';
import type { UserSummary } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

const SIZES = { xs: 'size-7', sm: 'size-9', md: 'size-11', lg: 'size-14', xl: 'size-20' } as const;
const INITIALS_TEXT = {
  xs: 'text-[10px]',
  sm: 'text-[11px]',
  md: 'text-[13px]',
  lg: 'text-[15px]',
  xl: 'text-[20px]',
} as const;

/**
 * Round photo with the person's initials underneath while it loads (or if there is none).
 * Uses expo-image rather than the Reusables Avatar: on Android the RN <Image> inside it never
 * painted, and expo-image also caches avatars across the feed.
 */
export function UserAvatar({
  user,
  size = 'md',
  className,
}: {
  user: Pick<UserSummary, 'displayName' | 'avatarUrl'> | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const initials =
    user?.displayName
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() ?? '?';
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={user?.displayName ?? 'User'}
      className={cn(
        'shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary',
        SIZES[size],
        className
      )}>
      <Text className={cn('text-muted-foreground font-medium', INITIALS_TEXT[size])}>
        {initials}
      </Text>
      {user?.avatarUrl ? (
        <Image
          source={{ uri: user.avatarUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
        />
      ) : null}
    </View>
  );
}
