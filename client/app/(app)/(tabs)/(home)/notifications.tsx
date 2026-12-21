import { Eyebrow } from '@/components/buttons';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { EmptyState, SeeMore } from '@/components/list';
import { FadeInItem, PressableScale, Shimmer } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { FollowButton } from '@/components/user-card';
import { api, type AppNotification, type NotificationType } from '@/lib/api';
import { groupBy, periodLabel, timeShort } from '@/lib/format';
import { queryClient } from '@/lib/query';
import { COLORS } from '@/lib/theme';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  Award,
  BellOff,
  Heart,
  MessageCircle,
  Reply,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

const PREVIEW = 3;

/** Small badge on the avatar telling you what happened. */
const KIND: Record<NotificationType, LucideIcon> = {
  like: Heart,
  reply: Reply,
  comment: MessageCircle,
  follow: UserPlus,
  points: Sparkles,
  badge: Award,
};

/** Notifications grouped Today / This week / This month (s28), v3. */
export default function NotificationsScreen() {
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.notifications.list(),
  });
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});

  // Mark everything read once the screen has been seen (the unread styling stays until you leave).
  React.useEffect(() => {
    if (data?.items.some((n) => !n.read)) {
      api.notifications
        .markAllRead()
        .then(() =>
          setTimeout(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }), 4000)
        )
        .catch(() => {});
    }
  }, [data]);

  const groups = groupBy(data?.items ?? [], (n) => periodLabel(n.createdAt));
  let row = 0;

  return (
    <Screen contentClassName="gap-8">
      <BackHeader title="Activity" />
      {isLoading
        ? Array.from({ length: 5 }, (_, i) => (
            <View key={i} className="flex-row items-center gap-3">
              <Shimmer className="size-12 rounded-full" />
              <View className="flex-1 gap-2">
                <Shimmer className="h-3.5 w-2/3" />
                <Shimmer className="h-3 w-1/3" />
              </View>
            </View>
          ))
        : null}
      {!isLoading && groups.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="All caught up"
          description="New likes, replies and follows show up here."
        />
      ) : null}
      {groups.map((g) => {
        const open = expanded[g.title];
        const items = open ? g.items : g.items.slice(0, PREVIEW);
        return (
          <View key={g.title} className="gap-1">
            <Eyebrow>{g.title}</Eyebrow>
            <View>
              {items.map((n) => (
                <FadeInItem key={n.id} index={row++}>
                  <NotificationRow n={n} />
                </FadeInItem>
              ))}
            </View>
            {g.items.length > PREVIEW ? (
              <SeeMore
                expanded={open}
                onPress={() => setExpanded((e) => ({ ...e, [g.title]: !open }))}
              />
            ) : null}
          </View>
        );
      })}
    </Screen>
  );
}

function NotificationRow({ n }: { n: AppNotification }) {
  const icon = KIND[n.type];
  const onPress = () => {
    if (n.actor && n.type === 'follow') router.push(`/users/${n.actor.id}`);
    else if (n.type === 'points' || n.type === 'badge') router.push('/profile/badges');
  };
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={1}
      className="flex-row items-center gap-4 border-b border-border py-4">
      {!n.read ? (
        <View className="absolute -left-3.5 top-1/2 size-1.5 rounded-full bg-rose" />
      ) : null}
      <View>
        {n.actor ? (
          <UserAvatar user={n.actor} size="md" />
        ) : (
          <View className="size-11 items-center justify-center rounded-full bg-secondary">
            <Icon as={icon} size={18} strokeWidth={1.5} color={COLORS.foreground} />
          </View>
        )}
        {n.actor ? (
          <View className="absolute -bottom-1 -right-1 size-[22px] items-center justify-center rounded-full border-2 border-background bg-secondary">
            <Icon
              as={icon}
              size={10}
              strokeWidth={2}
              color={COLORS.foreground}
              fill={n.type === 'like' ? COLORS.foreground : 'transparent'}
            />
          </View>
        ) : null}
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-[15px] leading-[20px] text-foreground/75">
          <Text className="text-[15px] text-foreground font-medium">{n.title}</Text>{' '}
          {n.body.charAt(0).toLowerCase() + n.body.slice(1)}
        </Text>
        <Text className="text-[13px] text-muted-foreground">{timeShort(n.createdAt)}</Text>
      </View>
      {n.type === 'follow' && n.actor ? (
        <FollowButton userId={n.actor.id} initial={false} followsYou />
      ) : n.thumbnailUrl ? (
        <Image
          source={{ uri: n.thumbnailUrl }}
          style={{ width: 44, height: 44, borderRadius: 8 }}
        />
      ) : null}
    </PressableScale>
  );
}
