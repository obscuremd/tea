import { IconButton } from '@/components/buttons';
import { CommentCard } from '@/components/feed/comment-card';
import { EmptyState, Loading, SectionTitle } from '@/components/list';
import { FadeInItem, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { api, type Comment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { queryClient } from '@/lib/query';
import { COLORS, EASE, INPUT_COLORS } from '@/lib/theme';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowUp, MessageCircle, X } from 'lucide-react-native';
import * as React from 'react';
import { FlatList, Platform, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/** A multiline TextInput renders as a 2-row textarea on web; start it at one row like on phones. */
const WEB_ONE_ROW = (Platform.OS === 'web' ? { rows: 1 } : {}) as object;

/** Comments sheet (s19) with expandable replies (s20). Also used for stories (s24). v3 */
export default function CommentsScreen() {
  const { id: postId } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [text, setText] = React.useState('');
  const [replyTo, setReplyTo] = React.useState<Comment | null>(null);
  const inputRef = React.useRef<TextInputInstance>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['comments', postId],
    queryFn: () => api.posts.comments(postId),
  });
  const comments = data?.items ?? [];

  const add = useMutation({
    mutationFn: () => api.posts.addComment(postId, text.trim(), replyTo?.id ?? null),
    onSuccess: (c) => {
      setText('');
      setReplyTo(null);
      queryClient.invalidateQueries({ queryKey: ['comments', postId] });
      if (c.parentId) queryClient.invalidateQueries({ queryKey: ['replies', c.parentId] });
    },
  });

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-popover">
      <KeyboardAvoider className="flex-1">
        {/* drag handle: only iOS presents this as a swipe-down sheet */}
        {Platform.OS === 'ios' ? (
          <View className="items-center pt-2">
            <View className="h-1 w-9 rounded-full bg-foreground/15" />
          </View>
        ) : null}
        <View className="flex-row items-center justify-between border-b border-border px-5 pb-3 pt-3">
          <SectionTitle title="Comments" count={comments.length} />
          <IconButton
            icon={X}
            label="Close"
            size="sm"
            variant="ghost"
            onPress={() => router.back()}
          />
        </View>

        <FlatList
          data={comments}
          keyExtractor={(c) => c.id}
          contentContainerClassName="gap-6 px-5 py-5"
          ListEmptyComponent={
            isLoading ? (
              <Loading />
            ) : (
              <EmptyState
                icon={MessageCircle}
                title="No comments yet"
                description="Start the conversation."
              />
            )
          }
          renderItem={({ item, index }) => (
            <FadeInItem index={index}>
              <CommentThread
                comment={item}
                onReply={(c) => {
                  setReplyTo(c);
                  inputRef.current?.focus();
                }}
              />
            </FadeInItem>
          )}
        />

        <View className="border-t border-border">
          {replyTo ? (
            <Animated.View
              entering={FadeIn.duration(180).easing(EASE)}
              exiting={FadeOut.duration(140)}
              className="flex-row items-center justify-between px-5 pt-3">
              <Text className="text-[13px] text-muted-foreground">
                Replying to{' '}
                <Text className="text-[13px] text-foreground font-medium">
                  @{replyTo.author.username}
                </Text>
              </Text>
              <PressableScale onPress={() => setReplyTo(null)} accessibilityLabel="Cancel reply">
                <Icon as={X} size={14} strokeWidth={1.5} className="text-muted-foreground" />
              </PressableScale>
            </Animated.View>
          ) : null}
          <View className="flex-row items-end gap-3 px-4 pb-2 pt-3">
            <View className="pb-1">
              <UserAvatar user={user} size="sm" />
            </View>
            <View className="min-h-11 flex-1 flex-row items-end rounded-[22px] bg-secondary pl-4 pr-1">
              <TextInput
                {...INPUT_COLORS}
                ref={inputRef}
                value={text}
                onChangeText={setText}
                placeholder={replyTo ? 'Write a reply' : 'Add a comment'}
                placeholderTextColor={COLORS.mutedForeground}
                multiline
                {...WEB_ONE_ROW}
                className="max-h-28 min-h-11 flex-1 py-3 text-[16px] text-foreground font-normal"
              />
              {text.trim() ? (
                <Animated.View
                  entering={FadeIn.duration(180).easing(EASE)}
                  exiting={FadeOut.duration(120)}
                  className="pb-1">
                  <PressableScale
                    disabled={add.isPending}
                    onPress={() => add.mutate()}
                    haptic="tap"
                    scaleTo={0.92}
                    accessibilityLabel="Post comment"
                    className="size-9 items-center justify-center rounded-full bg-foreground">
                    <Icon as={ArrowUp} size={18} color={COLORS.background} strokeWidth={2} />
                  </PressableScale>
                </Animated.View>
              ) : null}
            </View>
          </View>
        </View>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function CommentThread({
  comment,
  onReply,
  depth = 0,
}: {
  comment: Comment;
  onReply: (c: Comment) => void;
  depth?: number;
}) {
  const [open, setOpen] = React.useState(false);
  const replies = useQuery({
    queryKey: ['replies', comment.id],
    queryFn: () => api.posts.replies(comment.id),
    enabled: open,
  });

  return (
    <View className="gap-4">
      <CommentCard
        comment={comment}
        compact={depth > 0}
        onReply={() => onReply(comment)}
        repliesOpen={open}
        onToggleReplies={() => setOpen((o) => !o)}
      />
      {open ? (
        <View className="gap-5 pl-12">
          {replies.isLoading ? <Loading /> : null}
          {replies.data?.map((r, i) => (
            <FadeInItem key={r.id} index={i}>
              <CommentThread comment={r} onReply={onReply} depth={depth + 1} />
            </FadeInItem>
          ))}
        </View>
      ) : null}
    </View>
  );
}
