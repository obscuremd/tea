import { PostCard } from '@/components/feed/post-card';
import { SearchField } from '@/components/form';
import { AppHeader, HeaderIconButton } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { EmptyState, SectionTitle } from '@/components/list';
import { FadeInItem, PressableScale, Shimmer } from '@/components/motion';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { ShortTile } from '@/components/shorts/short-tile';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { FollowButton, UserCard } from '@/components/user-card';
import { api, type Topic, type UserSummary } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowUpRight, Bell, Clock, SearchX } from 'lucide-react-native';
import * as React from 'react';
import { ScrollView, View } from 'react-native';

/** Discover: search as you type, trending, topics, people (s25–s27), v3. */
export default function DiscoverScreen() {
  const [input, setInput] = React.useState('');
  const [query, setQuery] = React.useState('');

  // Search as you type, but wait until the user pauses for 300 ms.
  React.useEffect(() => {
    const t = setTimeout(() => setQuery(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  return (
    <Screen contentClassName="gap-9">
      <AppHeader
        title="Discover"
        right={
          <>
            <HeaderIconButton
              icon={Bell}
              label="Notifications"
              onPress={() => router.push('/notifications')}
            />
          </>
        }
      />
      <View className="-mt-4">
        <SearchField
          value={input}
          onChangeText={setInput}
          onSubmit={() => {
            setQuery(input.trim());
            api.search
              .remember(input)
              .then(() => queryClient.invalidateQueries({ queryKey: ['search', 'recent'] }));
          }}
          placeholder="Search people, posts, topics"
        />
      </View>
      {query ? <Results query={query} /> : <Browse onPick={setInput} />}
    </Screen>
  );
}

function Browse({ onPick }: { onPick: (q: string) => void }) {
  const recent = useQuery({ queryKey: ['search', 'recent'], queryFn: api.search.recent });
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.search.trending });
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics.list, staleTime: Infinity });
  const suggested = useQuery({ queryKey: ['users', 'suggested'], queryFn: api.users.suggested });
  const shorts = useQuery({
    queryKey: ['discover', 'shorts'],
    queryFn: () => api.posts.feed('shorts', null, null),
  });
  const [allTopics, setAllTopics] = React.useState(false);

  const items = trending.data ?? [];
  const featured = items.find((t) => t.thumbnailUrl) ?? null;
  const ranked = items.filter((t) => t !== featured);

  return (
    <>
      {recent.data?.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-5 -mt-3"
          contentContainerClassName="gap-2 px-5">
          {recent.data.map((term) => (
            <PressableScale
              key={term}
              onPress={() => onPick(term)}
              scaleTo={0.96}
              className="h-9 flex-row items-center gap-2 rounded-full bg-secondary px-4">
              <Icon as={Clock} size={14} strokeWidth={1.5} className="text-muted-foreground" />
              <Text className="text-[14px] text-foreground/85">{term}</Text>
            </PressableScale>
          ))}
        </ScrollView>
      ) : null}

      {/* featured story */}
      {featured ? (
        <FadeInItem>
          <PressableScale
            onPress={() => onPick(featured.title)}
            scaleTo={0.99}
            className="h-[300px] overflow-hidden rounded-3xl bg-card">
            <Image
              source={{ uri: featured.thumbnailUrl! }}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
              contentFit="cover"
              transition={300}
            />
            <LinearGradient
              colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.82)']}
              locations={[0, 0.45, 1]}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            />
            <View className="flex-1 justify-between p-5">
              <View className="self-start rounded-full bg-black/40 px-3 py-1.5">
                <Text className="text-[11px] uppercase tracking-[1.4px] text-white font-medium">
                  Trending now
                </Text>
              </View>
              <View className="gap-1.5">
                <Text className="text-[32px] leading-[36px] text-white font-display">
                  {featured.title}
                </Text>
                <Text className="text-[14px] text-white/75">{featured.subtitle}</Text>
              </View>
            </View>
          </PressableScale>
        </FadeInItem>
      ) : trending.isLoading ? (
        <Shimmer className="h-[300px] w-full rounded-3xl" />
      ) : null}

      {/* shorts */}
      {shorts.data?.items.length ? (
        <View className="gap-4">
          <SectionTitle
            title="Shorts"
            action={{
              label: 'See all',
              onPress: () => router.push({ pathname: '/', params: { tab: 'shorts' } }),
            }}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-5"
            contentContainerClassName="gap-2.5 px-5">
            {shorts.data.items.map((p, i) => (
              <View key={p.id} style={{ width: 132 }}>
                <ShortTile post={p} index={i} />
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* most talked about: a numbered list, like a magazine's "most read" */}
      {ranked.length ? (
        <View className="gap-2">
          <SectionTitle title="Most talked about" />
          <View>
            {ranked.map((t, i) => (
              <FadeInItem key={t.id} index={i}>
                <PressableScale
                  onPress={() => onPick(t.title)}
                  scaleTo={1}
                  className={cn(
                    'flex-row items-center gap-4 py-4',
                    i < ranked.length - 1 && 'border-b border-border'
                  )}>
                  <Text className="w-8 text-[26px] leading-[30px] text-muted-foreground font-display">
                    {i + 1}
                  </Text>
                  <View className="flex-1 gap-1">
                    <Text className="text-[17px] font-medium" numberOfLines={1}>
                      {t.title}
                    </Text>
                    <Text className="text-[13px] text-muted-foreground">{t.subtitle}</Text>
                  </View>
                  <Icon
                    as={ArrowUpRight}
                    size={17}
                    strokeWidth={1.5}
                    className="text-muted-foreground"
                  />
                </PressableScale>
              </FadeInItem>
            ))}
          </View>
        </View>
      ) : null}

      {/* topics */}
      <View className="gap-4">
        <SectionTitle
          title="Topics"
          action={{
            label: allTopics ? 'Show less' : 'See all',
            onPress: () => setAllTopics((a) => !a),
          }}
        />
        <View className="flex-row flex-wrap justify-between gap-y-2.5">
          {(topics.data ?? []).slice(0, allTopics ? undefined : 8).map((t, i) => (
            <TopicTile key={t.id} topic={t} index={i} />
          ))}
        </View>
      </View>

      {/* people */}
      <View className="gap-4">
        <SectionTitle title="People to follow" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-5"
          contentContainerClassName="gap-2.5 px-5">
          {suggested.isLoading
            ? [0, 1, 2].map((i) => <Shimmer key={i} className="h-56 w-[156px] rounded-3xl" />)
            : suggested.data?.map((u, i) => (
                <FadeInItem key={u.id} index={i}>
                  <PersonCard user={u} />
                </FadeInItem>
              ))}
        </ScrollView>
      </View>
    </>
  );
}

/** Typographic topic tile (serif name on a soft surface); opens Home filtered to that topic. */
function TopicTile({ topic, index }: { topic: Topic; index: number }) {
  return (
    <FadeInItem index={index} style={{ width: '48.6%' }}>
      <PressableScale
        onPress={() => router.push({ pathname: '/', params: { topic: topic.slug } })}
        className="h-[88px] justify-between rounded-2xl bg-card p-4">
        <Icon
          as={ArrowUpRight}
          size={15}
          strokeWidth={1.5}
          className="self-end text-muted-foreground"
        />
        <Text className="text-[21px] leading-[24px] font-display" numberOfLines={1}>
          {topic.name}
        </Text>
      </PressableScale>
    </FadeInItem>
  );
}

function PersonCard({ user }: { user: UserSummary & { isFollowing: boolean } }) {
  return (
    <PressableScale
      onPress={() => router.push(`/users/${user.id}`)}
      scaleTo={0.99}
      className="w-[156px] items-center gap-3 rounded-3xl bg-card px-3 pb-4 pt-5">
      <UserAvatar user={user} size="xl" />
      <View className="w-full items-center gap-0.5">
        <Text className="text-[16px] font-medium" numberOfLines={1}>
          {user.displayName}
        </Text>
        <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
          @{user.username}
        </Text>
      </View>
      <FollowButton userId={user.id} initial={user.isFollowing} />
    </PressableScale>
  );
}

function Results({ query }: { query: string }) {
  const [tab, setTab] = React.useState<'top' | 'people' | 'posts'>('top');
  const { data, isLoading } = useQuery({
    queryKey: ['search', query],
    queryFn: () => api.search.search(query),
  });

  return (
    <View className="-mt-2 gap-4">
      <SegmentedTabs
        stretch
        value={tab}
        onChange={setTab}
        options={[
          { value: 'top', label: 'Top' },
          { value: 'people', label: 'People' },
          { value: 'posts', label: 'Posts' },
        ]}
      />
      {isLoading || !data ? (
        <View className="gap-3">
          <Shimmer className="h-16 w-full rounded-2xl" />
          <Shimmer className="h-16 w-full rounded-2xl" />
          <Shimmer className="h-48 w-full rounded-2xl" />
        </View>
      ) : data.users.length === 0 && data.posts.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No results"
          description={`Nothing matches "${query}" yet.`}
        />
      ) : (
        <>
          {tab !== 'posts' ? (
            <View className="gap-2.5">
              {tab === 'top' ? <SectionTitle title="People" count={data.users.length} /> : null}
              {(tab === 'top' ? data.users.slice(0, 3) : data.users).map((u, i) => (
                <FadeInItem key={u.id} index={i}>
                  <UserCard user={u} />
                </FadeInItem>
              ))}
            </View>
          ) : null}
          {tab !== 'people' ? (
            <View>
              {tab === 'top' ? (
                <SectionTitle title="Posts" count={data.posts.length} className="mt-4" />
              ) : null}
              {data.posts.map((p, i) => (
                <PostCard key={p.id} post={p} index={i} />
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}
