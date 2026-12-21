import { LikeButton } from '@/components/feed/like-button';
import { RingAvatar } from '@/components/feed/stories-row';
import { AnimatedBox, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { timeShort } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const STORY_MS = 5000;

/**
 * Story viewer (s21 landscape, s22 portrait, s23 full screen), v3:
 * thin progress lines fill in real time, hold to pause, tap left/right to move.
 */
export default function StoryScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { data: stories = [] } = useQuery({
    queryKey: ['stories', userId],
    queryFn: () => api.stories.forUser(userId),
  });
  const [index, setIndex] = React.useState(0);
  const [liked, setLiked] = React.useState(false);
  const story = stories[index];

  const progress = useSharedValue(0);
  const remaining = React.useRef(STORY_MS);
  const startedAt = React.useRef(0);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const paused = React.useRef(false);

  const next = React.useCallback(
    () => (index < stories.length - 1 ? setIndex(index + 1) : router.back()),
    [index, stories.length]
  );

  const play = React.useCallback(() => {
    startedAt.current = Date.now();
    progress.value = withTiming(1, { duration: remaining.current, easing: Easing.linear });
    timer.current = setTimeout(next, remaining.current);
  }, [next, progress]);

  const pause = () => {
    paused.current = true;
    clearTimeout(timer.current);
    cancelAnimation(progress);
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
  };
  const resume = () => {
    if (!paused.current) return;
    paused.current = false;
    play();
  };

  // (Re)start the timer whenever we land on a story.
  React.useEffect(() => {
    if (!story) return;
    remaining.current = STORY_MS;
    paused.current = false;
    progress.value = 0;
    play();
    return () => clearTimeout(timer.current);
  }, [story, play, progress]);

  if (!story) return <View className="flex-1 bg-background" />;
  const portrait = story.media.height > story.media.width;

  return (
    <View className="flex-1 bg-black">
      <Animated.View
        key={story.id}
        entering={FadeIn.duration(350)}
        style={{ position: 'absolute', inset: 0 }}>
        {!portrait ? (
          // landscape photos: blurred copy fills the screen behind the real one
          <Image
            source={{ uri: story.media.url }}
            style={{ position: 'absolute', inset: 0, opacity: 0.35 }}
            contentFit="cover"
            blurRadius={30}
          />
        ) : null}
        <Image
          source={{ uri: story.media.url }}
          style={{ flex: 1 }}
          contentFit={portrait ? 'cover' : 'contain'}
        />
      </Animated.View>
      <LinearGradient
        colors={['rgba(0,0,0,0.55)', 'transparent', 'transparent', 'rgba(0,0,0,0.65)']}
        locations={[0, 0.22, 0.65, 1]}
        style={{ position: 'absolute', inset: 0 }}
      />

      {/* tap left/right to move, hold anywhere to pause */}
      <View className="absolute inset-0 flex-row">
        <Pressable
          className="flex-1"
          delayLongPress={180}
          onLongPress={pause}
          onPressOut={resume}
          onPress={() => setIndex(Math.max(0, index - 1))}
        />
        <Pressable
          className="flex-[2]"
          delayLongPress={180}
          onLongPress={pause}
          onPressOut={resume}
          onPress={next}
        />
      </View>

      <SafeAreaView className="flex-1" pointerEvents="box-none">
        <View className="flex-1 justify-between px-4" pointerEvents="box-none">
          <View className="gap-4 pt-2" pointerEvents="box-none">
            <View className="flex-row gap-1">
              {stories.map((s, i) => (
                <Segment
                  key={s.id}
                  state={i < index ? 'done' : i === index ? 'active' : 'todo'}
                  progress={progress}
                />
              ))}
            </View>
            <View className="flex-row items-center justify-between" pointerEvents="box-none">
              <View className="flex-row items-center gap-3">
                <RingAvatar user={story.author} size={38} seen />
                <Text className="text-[15px] text-white font-medium">
                  {story.author.displayName}
                </Text>
                <Text className="text-[13px] text-white/60">{timeShort(story.createdAt)}</Text>
              </View>
              <PressableScale
                onPress={() => router.back()}
                accessibilityLabel="Close"
                className="-mr-2 size-10 items-center justify-center">
                <Icon as={X} size={22} strokeWidth={1.5} color="#fff" />
              </PressableScale>
            </View>
          </View>

          <View className="gap-5 pb-2" pointerEvents="box-none">
            {story.caption ? (
              <Text className="px-1 text-[16px] leading-[23px] text-white/90">{story.caption}</Text>
            ) : null}
            <View className="flex-row items-center gap-3">
              <PressableScale
                onPress={() => router.push(`/posts/${story.id}/comments`)}
                scaleTo={1}
                className="h-12 flex-1 justify-center rounded-full border border-white/25 px-5">
                <Text className="text-[15px] text-white/65">Reply</Text>
              </PressableScale>
              <LikeButton liked={liked} onPress={() => setLiked((l) => !l)} size={24} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Segment({
  state,
  progress,
}: {
  state: 'done' | 'active' | 'todo';
  progress: SharedValue<number>;
}) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'done' ? 1 : state === 'active' ? progress.value : 0) * 100}%`,
  }));
  return (
    <View className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/25">
      <AnimatedBox style={[fill, { height: '100%', borderRadius: 999, backgroundColor: '#fff' }]} />
    </View>
  );
}
