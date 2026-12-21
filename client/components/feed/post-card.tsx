import {
  ActionButton,
  HeartBurst,
  LikeButton,
  useOptimisticToggle,
} from '@/components/feed/like-button';
import { FadeInItem, Shimmer } from '@/components/motion';
import { openShort } from '@/components/shorts/short-tile';
import { useToast } from '@/components/toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api, type Post, type Topic, type UserSummary } from '@/lib/api';
import { API_URL } from '@/lib/api/client';
import { formatCount, timeShort } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import {
  BadgeCheck,
  Bookmark,
  EyeOff,
  Flag,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Play,
  Send,
} from 'lucide-react-native';
import * as React from 'react';
import { Pressable, Share, View } from 'react-native';

/** Avatar + name (+ verified tick) + subtitle. Tapping opens the profile. */
export function AuthorRow({
  user,
  subtitle,
  size = 'sm',
}: {
  user: UserSummary;
  subtitle?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <Pressable
      onPress={() => router.push(`/users/${user.id}`)}
      className="shrink flex-row items-center gap-3 self-start active:opacity-70">
      <UserAvatar user={user} size={size} />
      <View className="shrink">
        <View className="flex-row items-center gap-1">
          <Text className="shrink text-[15px] font-medium" numberOfLines={1}>
            {user.displayName}
          </Text>
          {user.isVerified ? (
            <Icon as={BadgeCheck} size={14} strokeWidth={1.75} className="text-rose-soft" />
          ) : null}
        </View>
        {subtitle !== '' ? (
          <Text className="text-[13px] text-muted-foreground" numberOfLines={1}>
            {subtitle ?? `@${user.username}`}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Like · comment · share row used by comments and stories. Likes are optimistic. */
export function EngagementBar({
  liked,
  likes,
  onLike,
  onComment,
  onShare,
}: {
  liked: boolean;
  likes: number;
  onLike: (liked: boolean) => Promise<unknown>;
  onComment?: () => void;
  onShare?: () => void;
}) {
  const like = useOptimisticToggle(liked, likes, onLike);
  return (
    <View className="-ml-1 flex-row items-center">
      <LikeButton liked={like.on} count={like.count} onPress={like.toggle} size={19} />
      {onComment ? <ActionButton icon={MessageCircle} label="Reply" onPress={onComment} /> : null}
      {onShare ? <ActionButton icon={Send} label="Share" onPress={onShare} /> : null}
    </View>
  );
}

/**
 * Links open the post on the website (web/). Without EXPO_PUBLIC_WEB_URL they point at the website's dev
 * server on the same computer as the API (port 5173), e.g. http://192.168.100.53:5173.
 */
const WEB_URL = (
  process.env.EXPO_PUBLIC_WEB_URL ||
  (/:\d+$/.test(API_URL) ? API_URL.replace(/:\d+$/, ':5173') : '')
).replace(/\/$/, '');
export const postLink = (id: string) => `${WEB_URL}/p/${id}`;

export function sharePost(post: Pick<Post, 'id' | 'caption'>) {
  Share.share({ message: `${post.caption.slice(0, 80)}… on Tea: ${postLink(post.id)}` })
    .then((r) => {
      if (r.action === Share.sharedAction) api.topics.shared(post.id).catch(() => {});
    })
    .catch(() => {});
}

/** Small soft-filled topic tags under a post; each opens that topic when `onPress` is given. */
export function TopicLine({
  topics,
  onPress,
  className,
}: {
  topics: Topic[];
  onPress?: (t: Topic) => void;
  className?: string;
}) {
  if (!topics.length) return null;
  return (
    <View className={cn('flex-row flex-wrap gap-2', className)}>
      {topics.map((t) => (
        <Pressable
          key={t.id}
          onPress={onPress ? () => onPress(t) : undefined}
          disabled={!onPress}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={onPress ? `More about ${t.name}` : t.name}
          className="h-7 justify-center rounded-full bg-secondary px-3 active:opacity-70">
          <Text className="text-[12.5px] text-foreground/75">{t.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const CAPTION_PREVIEW = 140;

/**
 * Feed post, v3 (editorial): author, full-width photo, thin actions, then the caption and topics.
 * Text-only posts put the caption first in a larger size. Posts are separated by a hairline, not boxed.
 */
export function PostCard({
  post,
  index = 0,
  onTopicPress,
  onHide,
  className,
}: {
  post: Post;
  /** position in the list, for the staggered fade-in */
  index?: number;
  onTopicPress?: (topic: Topic) => void;
  /** called after "Not interested" so the list can remove the post */
  onHide?: (post: Post) => void;
  className?: string;
}) {
  const toast = useToast();
  const like = useOptimisticToggle(post.likedByMe, post.likesCount, (next) =>
    api.posts.setLiked(post.id, next)
  );
  const save = useOptimisticToggle(post.savedByMe, 0, (next) => api.posts.setSaved(post.id, next));
  const [burst, setBurst] = React.useState(0);
  const [expanded, setExpanded] = React.useState(false);
  const lastTap = React.useRef(0);

  const image = post.media[0];
  const long = post.caption.length > CAPTION_PREVIEW;

  const onMediaPress = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      setBurst((b) => b + 1);
      haptics.tap();
      like.set(true);
    }
    lastTap.current = now;
  };

  const notInterested = () => {
    api.topics.notInterested(post.id).catch(() => {});
    onHide?.(post);
    toast({ title: 'Got it', description: "You'll see fewer posts like this." });
  };

  const caption = post.caption ? (
    <Text
      className={cn(
        'text-foreground/90',
        image ? 'text-[15.5px] leading-[22px]' : 'text-[17px] leading-[26px]'
      )}>
      {long && !expanded ? `${post.caption.slice(0, CAPTION_PREVIEW).trimEnd()}… ` : post.caption}
      {long && !expanded ? (
        <Text
          className={cn('text-muted-foreground', image ? 'text-[15.5px]' : 'text-[17px]')}
          onPress={() => setExpanded(true)}
          suppressHighlighting>
          more
        </Text>
      ) : null}
    </Text>
  ) : null;

  const actions = (
    <View className="-mx-1 flex-row items-center">
      <LikeButton liked={like.on} count={like.count} onPress={like.toggle} />
      <ActionButton
        icon={MessageCircle}
        label="Comments"
        count={post.commentsCount}
        onPress={() => router.push(`/posts/${post.id}/comments`)}
      />
      <ActionButton icon={Send} label="Share" onPress={() => sharePost(post)} />
      <View className="flex-1" />
      <ActionButton
        icon={Bookmark}
        label={save.on ? 'Remove from saved' : 'Save'}
        active={save.on}
        onPress={() => {
          haptics.tap();
          save.toggle();
        }}
      />
    </View>
  );

  return (
    <FadeInItem index={index} className={cn('gap-3.5 border-b border-border py-6', className)}>
      {/* header */}
      <View className="flex-row items-center justify-between gap-3">
        <AuthorRow
          user={post.author}
          subtitle={[post.location ?? `@${post.author.username}`, timeShort(post.createdAt)].join(
            '  ·  '
          )}
        />
        <DropdownMenu>
          <DropdownMenuTrigger
            accessibilityLabel="Post options"
            className="-mr-2 size-9 items-center justify-center rounded-full">
            <Icon
              as={MoreHorizontal}
              size={19}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 rounded-2xl border-input bg-popover p-1.5">
            <DropdownMenuItem onPress={notInterested} className="gap-3 rounded-xl px-3 py-3">
              <Icon as={EyeOff} size={17} strokeWidth={1.5} />
              <Text className="text-[15px]">Not interested</Text>
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={async () => {
                await Clipboard.setStringAsync(postLink(post.id));
                toast({ title: 'Link copied' });
              }}
              className="gap-3 rounded-xl px-3 py-3">
              <Icon as={Link2} size={17} strokeWidth={1.5} />
              <Text className="text-[15px]">Copy link</Text>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem
              // TODO(backend Stage 11): POST /posts/{id}/report
              onPress={() =>
                toast({ title: 'Reported', description: 'Thanks, our team will take a look.' })
              }
              className="gap-3 rounded-xl px-3 py-3">
              <Icon as={Flag} size={17} strokeWidth={1.5} className="text-destructive" />
              <Text className="text-[15px] text-destructive">Report</Text>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </View>

      {image ? (
        <>
          {image.type === 'video' ? (
            // a Short: poster that opens the full-screen viewer
            <Pressable onPress={() => openShort(post)} accessibilityLabel="Play short">
              <View className="overflow-hidden rounded-[14px] bg-card">
                <Image
                  source={image.thumbnailUrl ? { uri: image.thumbnailUrl } : undefined}
                  style={{ width: '100%', aspectRatio: 4 / 5 }}
                  contentFit="cover"
                  transition={300}
                />
              </View>
              <View className="absolute left-3 top-3 flex-row items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1">
                <Icon as={Play} size={10} color="#fff" fill="#fff" />
                <Text className="text-[10.5px] uppercase tracking-[1.2px] text-white font-medium">
                  Short · {formatCount(post.viewsCount ?? 0)}
                </Text>
              </View>
              <View className="absolute inset-0 items-center justify-center">
                <View className="size-14 items-center justify-center rounded-full border border-white/70 bg-black/20">
                  <Icon as={Play} size={20} strokeWidth={1.25} color="#fff" />
                </View>
              </View>
            </Pressable>
          ) : (
            /* media: double-tap to like */
            <Pressable onPress={onMediaPress} accessibilityHint="Double-tap to like">
              <Image
                source={{ uri: image.url }}
                style={{
                  width: '100%',
                  // older posts don't know their size: show them 4:5
                  aspectRatio:
                    image.width && image.height ? Math.max(0.8, image.width / image.height) : 4 / 5,
                  borderRadius: 14,
                }}
                contentFit="cover"
                transition={300}
              />
              <HeartBurst trigger={burst} />
            </Pressable>
          )}
          {actions}
          {caption}
          <TopicLine topics={post.topics} onPress={onTopicPress} />
        </>
      ) : (
        <>
          {caption}
          <TopicLine topics={post.topics} onPress={onTopicPress} />
          {actions}
        </>
      )}
    </FadeInItem>
  );
}

/** Placeholder shown while the feed loads. */
export function PostCardSkeleton() {
  return (
    <View className="gap-3.5 border-b border-border py-6">
      <View className="flex-row items-center gap-3">
        <Shimmer className="size-9 rounded-full" />
        <View className="gap-1.5">
          <Shimmer className="h-3 w-28" />
          <Shimmer className="h-2.5 w-20" />
        </View>
      </View>
      <Shimmer className="h-64 w-full rounded-[14px]" />
      <Shimmer className="h-3 w-3/4" />
    </View>
  );
}
