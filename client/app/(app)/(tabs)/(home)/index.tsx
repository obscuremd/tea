import { Eyebrow, ToggleChip } from '@/components/buttons';
import { PostCard, PostCardSkeleton } from '@/components/feed/post-card';
import { StoriesRow } from '@/components/feed/stories-row';
import { ShortTile } from '@/components/shorts/short-tile';
import { HeaderIconButton, Wordmark } from '@/components/layout/headers';
import { HidingHeader, useHidingHeader } from '@/components/layout/hiding-header';
import { EmptyState, Loading } from '@/components/list';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Text } from '@/components/ui/text';
import { api, type FeedTab, type Post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { greeting } from '@/lib/format';
import { EASE, REFRESH_COLORS } from '@/lib/theme';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Bell, Clapperboard, Sparkles } from 'lucide-react-native';
import * as React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

const HEADER_HEIGHT = 56;

/**
 * Home feed (s12, s13, s18), v3: hiding header with the serif wordmark, a quiet greeting, stories,
 * underline tabs, topic chips (your interests first) and editorial posts separated by hairlines.
 * Reference example of an infinite, cursor-paged list.
 */
export default function HomeScreen() {
  const { user } = useAuth();
  const header = useHidingHeader(HEADER_HEIGHT);
  const [tab, setTab] = React.useState<FeedTab>('for-you');
  const [topic, setTopic] = React.useState<string | null>(null);
  const [hidden, setHidden] = React.useState<Set<string>>(new Set());

  // Discover opens Home with ?topic=slug (topic tiles) or ?tab=shorts ("See all" on Shorts)
  const params = useLocalSearchParams<{ topic?: string; tab?: FeedTab }>();
  React.useEffect(() => {
    if (params.topic) {
      setTab('for-you');
      setTopic(params.topic);
    }
  }, [params.topic]);
  React.useEffect(() => {
    if (params.tab) {
      setTab(params.tab);
      setTopic(null);
    }
  }, [params.tab]);

  const stories = useQuery({ queryKey: ['stories'], queryFn: api.stories.rings });
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics.list, staleTime: Infinity });
  const interests = useQuery({ queryKey: ['interests'], queryFn: api.topics.myInterests });
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.notifications.list(),
  });

  const feedTopic = tab === 'for-you' ? topic : null;
  const feed = useInfiniteQuery({
    queryKey: ['feed', tab, feedTopic],
    queryFn: ({ pageParam }) => api.posts.feed(tab, pageParam, feedTopic),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const posts = (feed.data?.pages.flatMap((p) => p.items) ?? []).filter((p) => !hidden.has(p.id));
  // Shorts show as a 2-column grid of posters; tapping one opens the full-screen viewer.
  const shortsTab = tab === 'shorts';
  const rows: (Post | Post[])[] = shortsTab
    ? Array.from({ length: Math.ceil(posts.length / 2) }, (_, i) => posts.slice(i * 2, i * 2 + 2))
    : posts;

  // Chips: the topics you picked first, then a few popular ones to explore.
  const picked = new Set(interests.data ?? []);
  const chipTopics = [
    ...(topics.data ?? []).filter((t) => picked.has(t.id)),
    ...(topics.data ?? []).filter((t) => !picked.has(t.id)),
  ].slice(0, 10);

  const unreadNotifications = notifications.data?.items.some((n) => !n.read) ?? false;
  const hide = (p: Post) => setHidden((s) => new Set(s).add(p.id));

  return (
    <View className="flex-1 bg-background">
      <Animated.FlatList
        data={rows}
        keyExtractor={(item) => (Array.isArray(item) ? item.map((p) => p.id).join('+') : item.id)}
        onScroll={header.onScroll}
        scrollEventThrottle={16}
        itemLayoutAnimation={LinearTransition.duration(380).easing(EASE)}
        contentContainerStyle={{ paddingTop: header.offset, paddingBottom: 32 }}
        renderItem={({ item, index }) =>
          Array.isArray(item) ? (
            <View className="flex-row gap-2.5 px-5 pb-2.5">
              {item.map((p, i) => (
                <ShortTile key={p.id} post={p} index={index * 2 + i} />
              ))}
              {item.length === 1 ? <View className="flex-1" /> : null}
            </View>
          ) : (
            <View className="px-5">
              <PostCard
                post={item}
                index={index}
                onHide={hide}
                onTopicPress={(t) => {
                  setTab('for-you');
                  setTopic(t.slug);
                }}
              />
            </View>
          )
        }
        onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && feed.fetchNextPage()}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            {...REFRESH_COLORS}
            progressViewOffset={header.offset}
            refreshing={feed.isRefetching && !feed.isFetchingNextPage}
            onRefresh={() => {
              setHidden(new Set());
              feed.refetch();
              stories.refetch();
            }}
          />
        }
        ListHeaderComponent={
          <View className={shortsTab ? 'gap-6 pb-5' : 'gap-6 pb-1'}>
            <View className="gap-1.5 px-5 pt-2">
              <Eyebrow>{greeting()}</Eyebrow>
              <Text className="text-[42px] leading-[46px] font-display">
                {user?.displayName.split(' ')[0] ?? 'Welcome'}
              </Text>
              {/* Tea's old greeting, in the serif's italic */}
              <Text className="text-[19px] leading-[24px] text-muted-foreground font-display-italic">
                What’s the tea today?
              </Text>
            </View>
            {/* always shown: "Your story" is how you post one */}
            <StoriesRow rings={stories.data ?? []} />
            <View className="gap-4 px-5">
              <SegmentedTabs
                value={tab}
                onChange={(t) => {
                  setTab(t);
                  setTopic(null);
                }}
                stretch
                options={[
                  { value: 'for-you', label: 'For you' },
                  { value: 'friends', label: 'Following' },
                  { value: 'shorts', label: 'Shorts' },
                ]}
              />
            </View>
            {tab === 'for-you' && chipTopics.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="-mt-1"
                contentContainerClassName="gap-2 px-5">
                <ToggleChip
                  size="sm"
                  label="All"
                  active={topic === null}
                  onPress={() => setTopic(null)}
                />
                {chipTopics.map((t) => (
                  <ToggleChip
                    key={t.id}
                    size="sm"
                    label={t.name}
                    active={topic === t.slug}
                    onPress={() => setTopic(topic === t.slug ? null : t.slug)}
                  />
                ))}
              </ScrollView>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          feed.isLoading ? (
            <View className="px-5">
              <PostCardSkeleton />
              <PostCardSkeleton />
            </View>
          ) : shortsTab ? (
            <EmptyState
              icon={Clapperboard}
              title="No shorts yet"
              description="Short videos from people you follow will appear here."
            />
          ) : topic ? (
            <EmptyState
              icon={Sparkles}
              title="Nothing here yet"
              description="Be the first to post about this topic."
            />
          ) : (
            <EmptyState title="Nothing here yet" description="Follow people to fill your feed." />
          )
        }
        ListFooterComponent={feed.isFetchingNextPage ? <Loading /> : undefined}
      />

      <HidingHeader header={header}>
        <View className="flex-row items-center justify-between">
          <Wordmark />
          <View className="-mr-2 flex-row items-center">
            <HeaderIconButton
              icon={Bell}
              label="Notifications"
              dot={unreadNotifications}
              onPress={() => router.push('/notifications')}
            />
          </View>
        </View>
      </HidingHeader>
    </View>
  );
}
