import { ShortSlide } from '@/components/shorts/short-slide';
import { PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { api, type Post } from '@/lib/api';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Volume2, VolumeX } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, FlatList, Platform, View, type ListViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Shorts viewer: full-screen vertical videos, one per swipe (like Reels/TikTok).
 * Opened from the Shorts grid on Home or a video post in the feed with ?start=<postId>.
 * Shares its data with the grid (same query key), so nothing reloads when you open it.
 */
export default function ShortsScreen() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = React.useState(0);
  // browsers only autoplay muted video, so start muted on web
  const [muted, setMuted] = React.useState(Platform.OS === 'web');
  const [focused, setFocused] = React.useState(true);

  const feed = useInfiniteQuery({
    queryKey: ['feed', 'shorts', null],
    queryFn: ({ pageParam }) => api.posts.feed('shorts', pageParam, null),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const startIndex = Math.max(
    0,
    items.findIndex((p) => p.id === start)
  );
  const [active, setActive] = React.useState(startIndex);

  // pause when another screen (comments, a profile) opens on top
  useFocusEffect(
    React.useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  const onViewable = React.useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) setActive(first.index);
  }).current;

  return (
    <View
      className="flex-1 bg-black"
      onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {height > 0 && items.length ? (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          renderItem={({ item, index }) => (
            <ShortSlide
              post={item}
              height={height}
              active={focused && index === active}
              muted={muted}
            />
          )}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          initialScrollIndex={startIndex}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          // keep the current slide and one either side mounted (they preload), drop the rest
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && feed.fetchNextPage()}
          onEndReachedThreshold={2}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#ffffff99" />
        </View>
      )}

      {/* top bar floats over the video */}
      <View
        pointerEvents="box-none"
        style={{ top: insets.top + 4 }}
        className="absolute inset-x-0 h-12 flex-row items-center justify-between px-3">
        <PressableScale
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityLabel="Close"
          className="size-10 items-center justify-center">
          <Icon as={ChevronLeft} size={26} strokeWidth={1.5} color="#fff" />
        </PressableScale>
        <Text className="text-[24px] text-white font-display">Shorts</Text>
        <PressableScale
          onPress={() => setMuted((m) => !m)}
          accessibilityLabel={muted ? 'Unmute' : 'Mute'}
          className="size-10 items-center justify-center">
          <Icon as={muted ? VolumeX : Volume2} size={21} strokeWidth={1.5} color="#fff" />
        </PressableScale>
      </View>
    </View>
  );
}
