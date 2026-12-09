import { Eyebrow } from '@/components/buttons';
import { AvatarRow } from '@/components/feed/stories-row';
import { SearchField } from '@/components/form';
import { BackHeader } from '@/components/layout/headers';
import { EmptyState } from '@/components/list';
import { FadeInItem, PressableScale, Shimmer } from '@/components/motion';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api, type Conversation } from '@/lib/api';
import { isOnline, timeShort } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { MessagesSquare } from 'lucide-react-native';
import * as React from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Messages list (s30 empty, s31 with conversations), v3. */
export default function ChatListScreen() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: api.chat.conversations,
  });
  const [q, setQ] = React.useState('');
  const filtered = data.filter((c) =>
    c.otherUser.displayName.toLowerCase().includes(q.toLowerCase())
  );
  const active = data.filter((c) => isOnline(c.lastSeenAt));

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id}
        contentContainerClassName="pb-6"
        renderItem={({ item, index }) => (
          <FadeInItem index={index}>
            <ConversationRow c={item} />
          </FadeInItem>
        )}
        ListHeaderComponent={
          <View className="gap-6 px-5 pb-3">
            <BackHeader title="Messages" />
            <View className="-mt-4">
              <SearchField value={q} onChangeText={setQ} placeholder="Search messages" />
            </View>
            {active.length && !q ? (
              <View className="gap-3">
                <Eyebrow>Active now</Eyebrow>
                <AvatarRow
                  users={active.map((c) => c.otherUser)}
                  isOnline={() => true}
                  onPress={(u) => {
                    const conv = data.find((c) => c.otherUser.id === u.id);
                    if (conv) router.push(`/messages/${conv.id}`);
                  }}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View className="gap-5 px-5 pt-2">
              {Array.from({ length: 6 }, (_, i) => (
                <View key={i} className="flex-row items-center gap-3">
                  <Shimmer className="size-14 rounded-full" />
                  <View className="flex-1 gap-2">
                    <Shimmer className="h-3.5 w-1/2" />
                    <Shimmer className="h-3 w-3/4" />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState
              icon={MessagesSquare}
              title="No messages yet"
              description="Start a conversation from anyone's profile."
            />
          )
        }
      />
    </SafeAreaView>
  );
}

function ConversationRow({ c }: { c: Conversation }) {
  const unread = c.unreadCount > 0;
  return (
    <PressableScale
      onPress={() => router.push(`/messages/${c.id}`)}
      scaleTo={1}
      className="mx-5 flex-row items-center gap-4 border-b border-border py-4">
      <View>
        <UserAvatar user={c.otherUser} size="lg" />
        {isOnline(c.lastSeenAt) ? (
          <View className="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-background bg-success" />
        ) : null}
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className={cn('shrink text-[16px]', unread && 'font-medium')} numberOfLines={1}>
            {c.otherUser.displayName}
          </Text>
          <Text className={cn('text-[13px]', unread ? 'text-rose-soft' : 'text-muted-foreground')}>
            {timeShort(c.updatedAt)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between gap-3">
          <Text
            className={cn(
              'shrink text-[14.5px]',
              unread ? 'text-foreground/90' : 'text-muted-foreground'
            )}
            numberOfLines={1}>
            {c.lastMessage ?? 'Say hello'}
          </Text>
          {unread ? (
            <View className="h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose px-1.5">
              <Text className="text-[10.5px] text-background font-semibold">{c.unreadCount}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}
