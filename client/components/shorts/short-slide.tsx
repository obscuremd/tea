import { HeartBurst, useOptimisticToggle } from '@/components/feed/like-button';
import { sharePost } from '@/components/feed/post-card';
import { AnimatedBox, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { FollowButton } from '@/components/user-card';
import { api, type Post } from '@/lib/api';
import { formatCount } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { EASE } from '@/lib/theme';
import { useEventListener } from 'expo';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Heart, MessageCircle, Play, Send, type LucideIcon } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// keeps white text legible over bright clips
const SHADOW = {
  textShadowColor: 'rgba(0,0,0,0.45)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 6,
};

/**
 * One full-screen Short. Only the `active` slide plays; neighbours are mounted (so they preload) but paused.
 * Tap to pause, double-tap to like. A hairline at the bottom shows playback progress.
 */
export function ShortSlide({
  post,
  active,
  height,
  muted,
}: {
  post: Post;
  active: boolean;
  height: number;
  muted: boolean;
}) {
  const insets = useSafeAreaInsets();
  const video = post.media[0];
  const like = useOptimisticToggle(post.likedByMe, post.likesCount, (next) =>
    api.posts.setLiked(post.id, next)
  );
  const [paused, setPaused] = React.useState(false);
  const [firstFrame, setFirstFrame] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const [burst, setBurst] = React.useState(0);

  const player = useVideoPlayer(video.url, (p) => {
    p.loop = true;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.25;
  });

  React.useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // play only the slide on screen; rewind the ones you scroll away from
  React.useEffect(() => {
    if (active && !paused) player.play();
    else player.pause();
  }, [player, active, paused]);
  React.useEffect(() => {
    if (!active) {
      setPaused(false);
      player.currentTime = 0;
    }
  }, [player, active]);

  // one view per time a short becomes active (the server de-duplicates per person per day)
  React.useEffect(() => {
    if (active) api.posts.view(post.id).catch(() => {});
  }, [active, post.id]);

  const progress = useSharedValue(0);
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    progress.value = player.duration > 0 ? currentTime / player.duration : 0;
  });
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  // single tap = pause/resume, double tap = like
  const lastTap = React.useRef(0);
  const tapTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(tapTimer.current), []);
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 260) {
      clearTimeout(tapTimer.current);
      lastTap.current = 0;
      setBurst((b) => b + 1);
      haptics.tap();
      like.set(true);
      return;
    }
    lastTap.current = now;
    tapTimer.current = setTimeout(() => setPaused((p) => !p), 260);
  };

  return (
    <View style={{ height }} className="w-full overflow-hidden bg-black">
      {video.thumbnailUrl && !firstFrame ? (
        <Image
          source={{ uri: video.thumbnailUrl }}
          style={{ position: 'absolute', inset: 0 }}
          contentFit="cover"
        />
      ) : null}
      <VideoView
        player={player}
        // explicit size: a web <video> ignores top/bottom stretching
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
        useExoShutter={false}
        onFirstFrameRender={() => setFirstFrame(true)}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[
          'rgba(0,0,0,0.45)',
          'transparent',
          'transparent',
          'rgba(0,0,0,0.5)',
          'rgba(0,0,0,0.85)',
        ]}
        locations={[0, 0.18, 0.45, 0.72, 1]}
        style={{ position: 'absolute', inset: 0 }}
      />

      <Pressable
        className="absolute inset-0"
        onPress={onTap}
        accessibilityHint="Tap to pause, double-tap to like">
        <HeartBurst trigger={burst} />
        {paused ? (
          <Animated.View
            entering={FadeIn.duration(180).easing(EASE)}
            exiting={FadeOut.duration(150)}
            className="absolute inset-0 items-center justify-center">
            <View className="size-16 items-center justify-center rounded-full border border-white/60">
              <Icon as={Play} size={24} strokeWidth={1.25} color="#fff" />
            </View>
          </Animated.View>
        ) : null}
      </Pressable>

      {/* right rail */}
      <View className="absolute right-3 items-center gap-5" style={{ bottom: insets.bottom + 108 }}>
        <RailButton
          icon={Heart}
          label={formatCount(like.count)}
          active={like.on}
          accessibilityLabel={like.on ? 'Unlike' : 'Like'}
          onPress={() => {
            haptics.tap();
            like.toggle();
          }}
        />
        <RailButton
          icon={MessageCircle}
          label={formatCount(post.commentsCount)}
          accessibilityLabel="Comments"
          onPress={() => router.push(`/posts/${post.id}/comments`)}
        />
        <RailButton
          icon={Send}
          label="Share"
          accessibilityLabel="Share"
          onPress={() => sharePost(post)}
        />
      </View>

      {/* author, caption, topics */}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 gap-3 pl-5 pr-20"
        style={{ bottom: insets.bottom + 28 }}>
        <View className="flex-row items-center gap-3" pointerEvents="box-none">
          <Pressable
            onPress={() => router.push(`/users/${post.author.id}`)}
            className="flex-row items-center gap-2.5">
            <UserAvatar user={post.author} size="sm" />
            <Text className="text-[15px] text-white font-medium">{post.author.displayName}</Text>
          </Pressable>
          <FollowButton userId={post.author.id} initial={false} />
        </View>
        {post.caption ? (
          <Text
            style={SHADOW}
            className="text-[15px] leading-[21px] text-white/90"
            numberOfLines={expanded ? undefined : 2}
            onPress={() => setExpanded((e) => !e)}
            suppressHighlighting>
            {post.caption}
          </Text>
        ) : null}
        {post.topics.length ? (
          <View className="flex-row flex-wrap gap-2" pointerEvents="box-none">
            {post.topics.map((t) => (
              <View key={t.id} className="h-7 justify-center rounded-full bg-white/15 px-3">
                <Text className="text-[12.5px] text-white/85">{t.name}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* playback progress */}
      <View
        pointerEvents="none"
        className="absolute inset-x-0 h-[2px] bg-white/15"
        style={{ bottom: insets.bottom + 8 }}>
        <AnimatedBox style={[bar, { height: '100%', backgroundColor: 'rgba(255,255,255,0.85)' }]} />
      </View>
    </View>
  );
}

function RailButton({
  icon,
  label,
  active,
  onPress,
  accessibilityLabel,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.9}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className="items-center gap-1.5">
      <Icon
        as={icon}
        size={27}
        strokeWidth={1.4}
        color="#fff"
        fill={active ? '#fff' : 'transparent'}
      />
      <Text className="text-[11.5px] text-white/90 font-medium" style={SHADOW}>
        {label}
      </Text>
    </PressableScale>
  );
}
