import { Eyebrow } from '@/components/buttons';
import { RingAvatar } from '@/components/feed/stories-row';
import { FadeInItem, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import type { UserSummary } from '@/lib/api';
import { COLORS } from '@/lib/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { BadgeCheck } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

const FALLBACK_COVER = require('@/assets/images/onboarding-people.jpg');

/**
 * Profile hero, v3: a cover photo that dissolves into the page, the avatar in a hairline ring,
 * the name in the serif, then actions. Used by the social profile (s63/s64) and the market profile (s56/s61).
 */
export function ProfileHeader({
  user,
  subtitle,
  coverUrl,
  actions,
  badge,
  children,
}: {
  user: UserSummary;
  subtitle?: string | null;
  coverUrl?: string | null;
  /** buttons shown next to the avatar (Edit profile / Follow / Message) */
  actions?: React.ReactNode;
  /** small label after the name, e.g. the user's rank */
  badge?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <View>
      <View className="h-44">
        <Image
          source={coverUrl ? { uri: coverUrl } : FALLBACK_COVER}
          style={{ position: 'absolute', inset: 0, opacity: 0.85 }}
          contentFit="cover"
          transition={300}
        />
        <LinearGradient
          colors={['rgba(10,10,12,0.25)', 'rgba(10,10,12,0.55)', COLORS.background]}
          locations={[0, 0.55, 1]}
          style={{ position: 'absolute', inset: 0 }}
        />
      </View>
      <View className="-mt-12 gap-4 px-5">
        <View className="flex-row items-end justify-between">
          <RingAvatar user={user} size={92} seen />
          <View className="flex-row items-center gap-2 pb-1">{actions}</View>
        </View>
        <FadeInItem className="gap-1.5">
          <Text className="text-[32px] leading-[38px] font-display">{user.displayName}</Text>
          {/* the tick sits with the handle so it never ends up alone on a line after a long name */}
          <View className="flex-row flex-wrap items-center gap-2.5">
            {subtitle ? (
              <View className="flex-row items-center gap-1.5">
                <Text className="text-[15px] text-muted-foreground">{subtitle}</Text>
                {user.isVerified ? (
                  <Icon
                    as={BadgeCheck}
                    size={16}
                    strokeWidth={1.75}
                    className="text-rose-soft"
                    accessibilityLabel="Verified"
                  />
                ) : null}
              </View>
            ) : null}
            {badge}
          </View>
        </FadeInItem>
        {children}
      </View>
    </View>
  );
}

/** Posts · Followers · Following between hairlines, numbers in the serif. */
export function StatsLine({
  stats,
}: {
  stats: { value: string; label: string; onPress?: () => void }[];
}) {
  return (
    <View className="flex-row border-y border-border py-4">
      {stats.map((s, i) => (
        <React.Fragment key={s.label}>
          {i > 0 ? <View className="my-1 w-px bg-border" /> : null}
          <PressableScale
            onPress={s.onPress}
            disabled={!s.onPress}
            className="flex-1 items-center gap-1">
            <Text className="text-[26px] leading-[30px] font-display">{s.value}</Text>
            <Eyebrow className="text-[10.5px]">{s.label}</Eyebrow>
          </PressableScale>
        </React.Fragment>
      ))}
    </View>
  );
}
