import { Pill } from '@/components/buttons';
import { PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api, type UserSummary } from '@/lib/api';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { BadgeCheck } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

/** Follow / Following pill with an optimistic toggle. */
export function FollowButton({
  userId,
  initial,
  size = 'sm',
  followsYou,
}: {
  userId: string;
  initial: boolean;
  size?: 'sm' | 'md';
  /** they already follow you: the button reads "Follow back" */
  followsYou?: boolean;
}) {
  const [following, setFollowing] = React.useState(initial);
  const toggle = () => {
    const next = !following;
    setFollowing(next);
    api.users.setFollowing(userId, next).catch(() => setFollowing(!next));
  };
  return (
    <Pill onPress={toggle} haptic="tap" size={size} variant={following ? 'outline' : 'white'}>
      {following ? 'Following' : followsYou ? 'Follow back' : 'Follow'}
    </Pill>
  );
}

/** Bordered row: avatar, name, @handle, Follow ("Who to follow", search results). */
export function UserCard({
  user,
  className,
}: {
  user: UserSummary & { isFollowing: boolean };
  className?: string;
}) {
  return (
    <PressableScale
      onPress={() => router.push(`/users/${user.id}`)}
      scaleTo={0.98}
      className={cn('flex-row items-center gap-3 rounded-3xl bg-card p-3.5', className)}>
      <UserAvatar user={user} size="md" />
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          <Text className="shrink text-[15px] font-medium" numberOfLines={1}>
            {user.displayName}
          </Text>
          {user.isVerified ? (
            <Icon as={BadgeCheck} size={13} strokeWidth={1.75} className="text-rose-soft" />
          ) : null}
        </View>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          @{user.username}
        </Text>
      </View>
      <FollowButton userId={user.id} initial={user.isFollowing} />
    </PressableScale>
  );
}
