import { IconButton, Pill } from '@/components/buttons';
import { useToast } from '@/components/toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { api, type Message } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dayLabel, formatTime, isOnline, timeAgo } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { queryClient } from '@/lib/query';
import { useRealtime } from '@/lib/realtime';
import { COLORS, EASE, INPUT_COLORS } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowUp,
  BellOff,
  CheckCheck,
  ChevronLeft,
  EllipsisVertical,
  Flag,
  UserRound,
} from 'lucide-react-native';
import * as React from 'react';
import { FlatList, Platform, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/** A multiline TextInput renders as a 2-row textarea on web; start it at one row like on phones. */
const WEB_ONE_ROW = (Platform.OS === 'web' ? { rows: 1 } : {}) as object;

const QUICK_REPLIES = ['Hello', 'How are you?', 'What’s the tea?'];

/**
 * Direct message: ivory bubbles for you, soft grey for them, quiet day separators, quick replies on an
 * empty chat, a send button that fades in. History loads over REST; new messages and read ticks
 * arrive live over the socket (lib/realtime.ts).
 */
export default function DirectMessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [text, setText] = React.useState('');
  const [justSent, setJustSent] = React.useState<Set<string>>(new Set());
  const listRef = React.useRef<FlatList<Message>>(null);

  const conv = useQuery({
    queryKey: ['conversation', id],
    queryFn: () => api.chat.conversation(id),
  });
  const messages = useQuery({ queryKey: ['messages', id], queryFn: () => api.chat.messages(id) });

  // opening the chat marks it read, so the badge on Home and the bold row in the list clear
  React.useEffect(() => {
    api.chat
      .markRead(id)
      .then(() => queryClient.invalidateQueries({ queryKey: ['conversations'] }))
      .catch(() => {});
  }, [id]);

  // add a message to this chat's cached list (the socket also echoes our own sends: skip duplicates)
  const append = React.useCallback(
    (msg: Message) =>
      queryClient.setQueryData(
        ['messages', id],
        (old: { items: Message[]; nextCursor: string | null } | undefined) =>
          old?.items.some((m) => m.id === msg.id)
            ? old
            : { items: [...(old?.items ?? []), msg], nextCursor: old?.nextCursor ?? null }
      ),
    [id]
  );

  useRealtime('message:new', (msg) => {
    if (msg.conversationId !== id) return;
    append(msg);
    // it arrived while the chat is open, so it's read
    if (msg.senderId !== user?.id) api.chat.markRead(id).catch(() => {});
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  });
  useRealtime('conversation:read', ({ conversationId, readerId, readAt }) => {
    if (conversationId !== id || readerId === user?.id) return;
    // they've read everything we sent: turn our ticks on
    queryClient.setQueryData(
      ['messages', id],
      (old: { items: Message[]; nextCursor: string | null } | undefined) =>
        old
          ? {
              ...old,
              items: old.items.map((m) =>
                m.senderId === user?.id && !m.readAt ? { ...m, readAt } : m
              ),
            }
          : old
    );
  });

  const send = useMutation({
    mutationFn: (body: string) => api.chat.send(id, body),
    onSuccess: (msg) => {
      haptics.tap();
      setJustSent((s) => new Set(s).add(msg.id));
      append(msg);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    },
  });

  const submit = (body: string) => {
    if (!body.trim() || send.isPending) return;
    send.mutate(body.trim());
    setText('');
  };

  const items = messages.data?.items ?? [];
  const other = conv.data?.otherUser;
  const online = isOnline(conv.data?.lastSeenAt);

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <KeyboardAvoider className="flex-1" keyboardVerticalOffset={10}>
        {/* header */}
        <View className="flex-row items-center gap-3 border-b border-border px-3 pb-3 pt-1">
          <IconButton
            icon={ChevronLeft}
            label="Back"
            size="sm"
            variant="ghost"
            onPress={() => router.back()}
          />
          <PressableScale
            className="flex-1 flex-row items-center gap-3"
            scaleTo={1}
            onPress={() => other && router.push(`/users/${other.id}`)}>
            <View>
              <UserAvatar user={other} size="sm" />
              {online ? (
                <View className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-background bg-success" />
              ) : null}
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-medium" numberOfLines={1}>
                {other?.displayName ?? ' '}
              </Text>
              <Text className="text-[13px] text-muted-foreground">
                {online
                  ? 'Active now'
                  : conv.data?.lastSeenAt
                    ? `Active ${timeAgo(conv.data.lastSeenAt)}`
                    : ' '}
              </Text>
            </View>
          </PressableScale>
          <ConversationMenu userId={other?.id} />
        </View>

        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(m) => m.id}
          contentContainerClassName="flex-grow gap-1 px-5 py-4"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          // keep the newest message in view when the keyboard shrinks the list
          onLayout={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item, index }) => {
            const prev = items[index - 1];
            const next = items[index + 1];
            const mine = item.senderId === user?.id;
            const newDay = !prev || dayLabel(prev.createdAt) !== dayLabel(item.createdAt);
            const lastOfGroup = !next || next.senderId !== item.senderId;
            return (
              <>
                {newDay ? (
                  <View className="my-5 flex-row items-center gap-3">
                    <View className="h-px flex-1 bg-border" />
                    <Text className="text-[10.5px] uppercase tracking-[1.6px] text-muted-foreground font-medium">
                      {dayLabel(item.createdAt)}
                    </Text>
                    <View className="h-px flex-1 bg-border" />
                  </View>
                ) : null}
                <Bubble
                  message={item}
                  mine={mine}
                  showMeta={lastOfGroup}
                  animate={justSent.has(item.id)}
                />
              </>
            );
          }}
          ListEmptyComponent={
            messages.isLoading ? undefined : (
              <View className="flex-1 items-center justify-center gap-5 px-6">
                <UserAvatar user={other} size="xl" />
                <View className="items-center gap-1.5">
                  <Text className="text-[30px] leading-[34px] font-display">
                    {other?.displayName.split(' ')[0] ?? ' '}
                  </Text>
                  <Text className="text-center text-[15px] text-muted-foreground">
                    Start the conversation.
                  </Text>
                </View>
                <View className="flex-row flex-wrap justify-center gap-2">
                  {QUICK_REPLIES.map((r) => (
                    <Pill key={r} variant="outline" size="md" onPress={() => submit(r)}>
                      {r}
                    </Pill>
                  ))}
                </View>
              </View>
            )
          }
        />

        {/* composer */}
        <View className="flex-row items-end gap-2 border-t border-border px-3 pb-2 pt-3">
          {/* TODO(backend Stage 6): photo attachments; the + button comes back with them */}
          <View className="min-h-11 flex-1 flex-row items-end rounded-[22px] bg-secondary pl-4 pr-1">
            <TextInput
              {...INPUT_COLORS}
              value={text}
              onChangeText={setText}
              placeholder="Message"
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
                  onPress={() => submit(text)}
                  scaleTo={0.92}
                  accessibilityLabel="Send"
                  className="size-9 items-center justify-center rounded-full bg-foreground">
                  <Icon as={ArrowUp} size={18} color={COLORS.background} strokeWidth={2} />
                </PressableScale>
              </Animated.View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function Bubble({
  message,
  mine,
  showMeta,
  animate,
}: {
  message: Message;
  mine: boolean;
  showMeta: boolean;
  animate: boolean;
}) {
  return (
    <Animated.View
      entering={animate ? FadeInDown.duration(320).easing(EASE) : undefined}
      className={cn(
        'max-w-[78%] gap-1.5',
        mine ? 'items-end self-end' : 'items-start self-start',
        showMeta && 'mb-3'
      )}>
      <View
        className={cn(
          'rounded-[20px] px-4 py-2.5',
          mine ? 'bg-foreground' : 'bg-secondary',
          showMeta && (mine ? 'rounded-br-[6px]' : 'rounded-bl-[6px]')
        )}>
        <Text
          className={cn(
            'text-[15.5px] leading-[21px]',
            mine ? 'text-background' : 'text-foreground'
          )}>
          {message.body}
        </Text>
      </View>
      {showMeta ? (
        <View className="flex-row items-center gap-1 px-1">
          <Text className="text-[11.5px] text-muted-foreground">
            {formatTime(message.createdAt)}
          </Text>
          {mine ? (
            <Icon
              as={CheckCheck}
              size={13}
              strokeWidth={1.75}
              color={message.readAt ? COLORS.rose : COLORS.mutedForeground}
            />
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

/** ⋮ in the chat header: profile, mute, report. */
function ConversationMenu({ userId }: { userId?: string }) {
  const toast = useToast();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        accessibilityLabel="Conversation options"
        className="size-9 items-center justify-center rounded-full">
        <Icon as={EllipsisVertical} size={19} strokeWidth={1.5} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl border-input bg-popover p-1.5">
        <DropdownMenuItem
          onPress={() => userId && router.push(`/users/${userId}`)}
          className="gap-3 rounded-xl px-3 py-3">
          <Icon as={UserRound} size={17} strokeWidth={1.5} />
          <Text className="text-[15px]">View profile</Text>
        </DropdownMenuItem>
        {/* TODO(backend Stage 6): PATCH /conversations/{id} { muted } */}
        <DropdownMenuItem
          onPress={() =>
            toast({ title: 'Muted', description: "You won't get notifications from this chat." })
          }
          className="gap-3 rounded-xl px-3 py-3">
          <Icon as={BellOff} size={17} strokeWidth={1.5} />
          <Text className="text-[15px]">Mute</Text>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border" />
        {/* TODO(backend Stage 11): POST /users/{id}/report */}
        <DropdownMenuItem
          onPress={() =>
            toast({ title: 'Reported', description: 'Thanks, our team will take a look.' })
          }
          className="gap-3 rounded-xl px-3 py-3">
          <Icon as={Flag} size={17} strokeWidth={1.5} className="text-destructive" />
          <Text className="text-[15px] text-destructive">Report</Text>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
