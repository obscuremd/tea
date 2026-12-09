import { PrimaryButton, IconButton, SecondaryButton } from '@/components/buttons';
import { PostCard, PostCardSkeleton } from '@/components/feed/post-card';
import { EmptyState } from '@/components/list';
import { AnimatedBox, PressableScale } from '@/components/motion';
import { ProfileHeader, StatsLine } from '@/components/profile-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { formatCount } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { queryClient } from '@/lib/query';
import { COLORS } from '@/lib/theme';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Camera, Globe, MapPin, MessageCircle, Settings } from 'lucide-react-native';
import * as React from 'react';
import { Linking, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Tab = 'posts' | 'tagged' | 'wishlist';

/** Profile page body, shared by "my profile" (s63) and "someone else's profile" (s64), v2. */
export function SocialProfile({ userId }: { userId: string }) {
  const isMe = userId === 'me';
  const [tab, setTab] = React.useState<Tab>('posts');
  const user = useQuery({ queryKey: ['user', userId], queryFn: () => api.users.get(userId) });
  const posts = useQuery({
    queryKey: ['user-posts', userId, tab],
    queryFn: () => api.posts.byUser(user.data!.id, tab),
    enabled: !!user.data,
  });

  // the cover runs under the status bar; once it scrolls away a solid strip keeps the clock readable
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const scrim = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [80, 160], [0, 1], 'clamp'),
  }));

  if (!user.data) {
    return (
      <View className="flex-1 bg-background px-5 pt-60">
        <PostCardSkeleton />
      </View>
    );
  }
  const u = user.data;

  const follow = async () => {
    haptics.tap();
    await api.users.setFollowing(u.id, !u.isFollowing);
    queryClient.invalidateQueries({ queryKey: ['user', userId] });
  };
  const message = async () => {
    const conv = await api.chat.open(u.id);
    router.push(`/messages/${conv.id}`);
  };

  return (
    <View className="flex-1 bg-background">
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        className="flex-1"
        contentContainerClassName="pb-10">
        <ProfileHeader
          user={u}
          subtitle={`@${u.username}`}
          coverUrl={u.coverUrl}
          badge={
            <PressableScale
              onPress={() => router.push('/profile/badges')}
              disabled={!isMe}
              className="rounded-full bg-secondary px-3 py-1">
              <Text className="text-[10.5px] uppercase tracking-[1.4px] text-foreground/80 font-medium">
                {u.rank}
              </Text>
            </PressableScale>
          }
          actions={
            isMe ? (
              <>
                <SecondaryButton size="sm" onPress={() => router.push('/profile/edit')}>
                  Edit profile
                </SecondaryButton>
                <IconButton
                  icon={Settings}
                  label="Settings"
                  size="sm"
                  onPress={() => router.push('/profile/edit')}
                />
              </>
            ) : (
              <>
                {u.isFollowing ? (
                  <SecondaryButton size="sm" onPress={follow}>
                    Following
                  </SecondaryButton>
                ) : (
                  <PrimaryButton size="sm" onPress={follow}>
                    Follow
                  </PrimaryButton>
                )}
                <IconButton icon={MessageCircle} label="Message" size="sm" onPress={message} />
              </>
            )
          }>
          {u.bio ? (
            <Text className="text-[15.5px] leading-[22px] text-foreground/90">{u.bio}</Text>
          ) : null}
          <View className="flex-row flex-wrap items-center gap-x-5 gap-y-2">
            <MetaChip
              icon={MapPin}
              label={u.location ?? (isMe ? 'Add location' : null)}
              // your own empty location is a shortcut to Settings
              onPress={isMe && !u.location ? () => router.push('/profile/edit') : undefined}
            />
            {u.website ? (
              <MetaChip
                icon={Globe}
                label={u.website}
                link
                onPress={() => Linking.openURL(`https://${u.website}`)}
              />
            ) : null}
          </View>
          <StatsLine
            stats={[
              { value: formatCount(u.postsCount), label: 'Posts' },
              { value: formatCount(u.followersCount), label: 'Followers' },
              { value: formatCount(u.followingCount), label: 'Following' },
            ]}
          />
          <SegmentedTabs
            variant="underline"
            stretch
            value={tab}
            onChange={setTab}
            options={[
              { value: 'posts', label: 'Posts' },
              { value: 'tagged', label: 'Tagged' },
              ...(isMe ? [{ value: 'wishlist' as const, label: 'Saved' }] : []),
            ]}
          />
        </ProfileHeader>

        <View className="px-5">
          {posts.isLoading ? <PostCardSkeleton /> : null}
          {posts.data?.items.length === 0 ? (
            <EmptyState
              icon={Camera}
              title={tab === 'wishlist' ? 'Nothing saved yet' : 'No posts yet'}
              description={
                tab === 'wishlist' ? 'Tap the bookmark on any post to save it here.' : undefined
              }
            />
          ) : null}
          {posts.data?.items.map((p, i) => (
            <PostCard key={p.id} post={p} index={i} />
          ))}
        </View>
      </Animated.ScrollView>
      <AnimatedBox
        pointerEvents="none"
        style={[
          scrim,
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top,
            backgroundColor: COLORS.background,
          },
        ]}
      />
    </View>
  );
}

function MetaChip({
  icon,
  label,
  link,
  onPress,
}: {
  icon: typeof MapPin;
  label: string | null;
  link?: boolean;
  onPress?: () => void;
}) {
  if (!label) return null;
  return (
    <PressableScale onPress={onPress} disabled={!onPress} className="flex-row items-center gap-1.5">
      <Icon
        as={icon}
        size={14}
        strokeWidth={1.5}
        className={link ? 'text-rose-soft' : 'text-muted-foreground'}
      />
      <Text className={link ? 'text-[14px] text-rose-soft' : 'text-[14px] text-muted-foreground'}>
        {label}
      </Text>
    </PressableScale>
  );
}
