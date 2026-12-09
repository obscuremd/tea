import { FadeInItem, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import type { StoryRing, UserSummary } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { COLORS, GRADIENT } from '@/lib/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

/** Avatar inside a ring: Tea's rose → indigo gradient for an unseen story, a hairline once seen. */
export function RingAvatar({
  user,
  seen,
  size = 64,
}: {
  user: Pick<UserSummary, 'displayName' | 'avatarUrl'> | null | undefined;
  seen?: boolean;
  size?: number;
}) {
  if (seen) {
    return (
      <View
        style={{ width: size, height: size, borderRadius: size / 2, padding: 3 }}
        className="border border-input">
        <UserAvatar user={user} className="size-full" />
      </View>
    );
  }
  return (
    <LinearGradient
      colors={GRADIENT.brand}
      start={GRADIENT.start}
      end={GRADIENT.end}
      style={{ width: size, height: size, borderRadius: size / 2, padding: 1.75 }}>
      {/* the gap between ring and photo is the page colour */}
      <View
        style={{ flex: 1, borderRadius: size / 2, padding: 2, backgroundColor: COLORS.background }}>
        <UserAvatar user={user} className="size-full" />
      </View>
    </LinearGradient>
  );
}

/** Home stories (s12): "Your story" first, then people with active stories. */
export function StoriesRow({ rings }: { rings: StoryRing[] }) {
  const { user } = useAuth();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-4 px-5 py-1">
      <PressableScale
        onPress={() => router.push('/stories/new')}
        className="w-[64px] items-center gap-2"
        accessibilityLabel="Add to your story">
        <View>
          <RingAvatar user={user} seen size={62} />
          <View className="absolute -bottom-0.5 -right-0.5 size-5 items-center justify-center rounded-full border-2 border-background bg-foreground">
            <Icon as={Plus} size={11} color="#0A0A0C" strokeWidth={2.5} />
          </View>
        </View>
        <Text className="text-[11.5px] text-muted-foreground" numberOfLines={1}>
          Your story
        </Text>
      </PressableScale>
      {rings.map((r, i) => (
        <FadeInItem key={r.user.id} index={i}>
          <PressableScale
            onPress={() => router.push(`/stories/${r.user.id}`)}
            className="w-[64px] items-center gap-2"
            accessibilityLabel={`${r.user.displayName}'s story`}>
            <RingAvatar user={r.user} seen={!r.hasUnseen} size={62} />
            <Text className="text-[11.5px] text-foreground/80" numberOfLines={1}>
              {r.user.displayName.split(' ')[0]}
            </Text>
          </PressableScale>
        </FadeInItem>
      ))}
    </ScrollView>
  );
}

/** Horizontal avatars with an online dot (Chat list "online now" s31). */
export function AvatarRow({
  users,
  onPress,
  isOnline,
}: {
  users: UserSummary[];
  onPress?: (user: UserSummary) => void;
  isOnline?: (user: UserSummary) => boolean;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-4 py-1">
      {users.map((u, i) => (
        <FadeInItem key={u.id} index={i}>
          <PressableScale
            onPress={() => onPress?.(u)}
            className="w-[60px] items-center gap-1.5"
            accessibilityLabel={u.displayName}>
            <View>
              <UserAvatar user={u} size="lg" />
              {isOnline?.(u) ? (
                <View className="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-background bg-success" />
              ) : null}
            </View>
            <Text className="text-[11.5px] text-foreground/80" numberOfLines={1}>
              {u.displayName.split(' ')[0]}
            </Text>
          </PressableScale>
        </FadeInItem>
      ))}
    </ScrollView>
  );
}
