import { LikeButton, useOptimisticToggle } from '@/components/feed/like-button';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api, type Comment } from '@/lib/api';
import { timeShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

/**
 * Flat comment row (s19, s20), v2: avatar, name · time, text, ♥ count · Reply,
 * and a "View N replies" toggle with a short connector line.
 */
export function CommentCard({
  comment,
  onReply,
  repliesOpen,
  onToggleReplies,
  className,
  compact,
}: {
  comment: Comment;
  onReply?: () => void;
  repliesOpen?: boolean;
  onToggleReplies?: () => void;
  className?: string;
  /** smaller avatar for replies */
  compact?: boolean;
}) {
  const like = useOptimisticToggle(comment.likedByMe, comment.likesCount, (next) =>
    api.posts.setCommentLiked(comment.id, next)
  );

  return (
    <View className={cn('flex-row gap-3', className)}>
      <Pressable onPress={() => router.push(`/users/${comment.author.id}`)}>
        <UserAvatar user={comment.author} size={compact ? 'xs' : 'sm'} />
      </Pressable>
      <View className="flex-1 gap-1">
        <Text className="text-[13px] text-muted-foreground">
          <Text className="text-[14px] text-foreground font-medium">
            {comment.author.displayName}
          </Text>
          {'   '}
          {timeShort(comment.createdAt)}
        </Text>
        <Text className="text-[15.5px] leading-[21px] text-foreground/90">{comment.body}</Text>
        <View className="-ml-1.5 flex-row items-center gap-1">
          <LikeButton liked={like.on} count={like.count} onPress={like.toggle} size={15} />
          {onReply ? (
            <Text
              className="px-2 py-2 text-[13px] text-muted-foreground font-medium"
              onPress={onReply}>
              Reply
            </Text>
          ) : null}
        </View>
        {comment.repliesCount > 0 && onToggleReplies ? (
          <Pressable
            onPress={onToggleReplies}
            className="flex-row items-center gap-2 self-start py-1">
            <View className="h-px w-6 bg-input" />
            <Text className="text-[13px] text-muted-foreground font-medium">
              {repliesOpen
                ? 'Hide replies'
                : `View ${comment.repliesCount} ${comment.repliesCount === 1 ? 'reply' : 'replies'}`}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
