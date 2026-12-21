import { Eyebrow } from '@/components/buttons';
import { RingAvatar } from '@/components/feed/stories-row';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { Loading } from '@/components/list';
import { AnimatedBox, FadeInItem, PressableScale, useCountUp } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { api, type Badge } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { COLORS, EASE } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  Check,
  ChevronRight,
  Crown,
  Flame,
  Gem,
  Lock,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const RANK_ICON: Record<Badge['rank'], LucideIcon> = {
  Casual: Sparkles,
  Contributor: Flame,
  Enthusiast: Gem,
  Legend: Crown,
};

/** Points, progress to the next rank and the rank ladder (s66), v3. */
export default function BadgesScreen() {
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: ['rewards'], queryFn: api.rewards.summary });
  const points = useCountUp(data?.points ?? 0);

  return (
    <Screen contentClassName="gap-9">
      <BackHeader title="Rewards" />
      {!data ? (
        <Loading />
      ) : (
        <>
          <FadeInItem className="-mt-4 items-center gap-3">
            <RingAvatar user={user} size={84} seen />
            <Text className="mt-2 text-[64px] leading-[66px] font-display">
              {Math.round(points)}
            </Text>
            <Eyebrow>Points</Eyebrow>
            <View className="mt-1 rounded-full bg-secondary px-3.5 py-1.5">
              <Text className="text-[10.5px] uppercase tracking-[1.6px] text-foreground/80 font-medium">
                {data.rank}
              </Text>
            </View>
          </FadeInItem>

          {data.nextRankPoints && data.nextRank ? (
            <FadeInItem index={1} className="gap-3">
              <View className="flex-row items-baseline justify-between">
                <Eyebrow>Next: {data.nextRank}</Eyebrow>
                <Text className="text-[14px] text-muted-foreground">
                  {data.nextRankPoints - data.points} points to go
                </Text>
              </View>
              <ProgressLine value={data.points / data.nextRankPoints} />
              <Text className="text-[13px] text-muted-foreground">
                {data.points} of {data.nextRankPoints}
              </Text>
            </FadeInItem>
          ) : null}

          <FadeInItem index={2}>
            <PressableScale
              onPress={() => router.push('/profile/points')}
              scaleTo={1}
              className="flex-row items-center gap-4 border-y border-border py-4">
              <View className="flex-1 gap-1">
                <Text className="text-[16px]">How points work</Text>
                <Text className="text-[13px] text-muted-foreground">
                  Post +5 · Comment +1 · Like +1
                </Text>
              </View>
              <Icon
                as={ChevronRight}
                size={17}
                strokeWidth={1.5}
                className="text-muted-foreground"
              />
            </PressableScale>
          </FadeInItem>

          <View className="gap-4">
            <Eyebrow>Ranks</Eyebrow>
            <Text className="-mt-1 text-[15px] leading-[21px] text-muted-foreground">
              Higher ranks get more coupon drops and earn more per post. Your rank shows next to
              your name.
            </Text>
            <View className="gap-2.5">
              {data.badges.map((b, i) => (
                <FadeInItem key={b.rank} index={i + 3}>
                  <RankRow badge={b} current={b.rank === data.rank} />
                </FadeInItem>
              ))}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

/** A thin rose line that draws itself in when the screen opens. */
function ProgressLine({ value }: { value: number }) {
  const w = useSharedValue(0);
  React.useEffect(() => {
    w.value = withDelay(250, withTiming(Math.min(1, value), { duration: 1200, easing: EASE }));
  }, [value, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View className="h-[2px] overflow-hidden rounded-full bg-input">
      <AnimatedBox
        style={[style, { height: '100%', borderRadius: 999, backgroundColor: COLORS.rose }]}
      />
    </View>
  );
}

function RankRow({ badge, current }: { badge: Badge; current: boolean }) {
  return (
    <View
      className={cn(
        'flex-row items-center gap-4 rounded-3xl border bg-card p-4',
        current ? 'border-rose/60' : 'border-transparent'
      )}>
      <View
        className={cn(
          'size-11 items-center justify-center rounded-full border',
          badge.achieved ? 'border-foreground/60' : 'border-input'
        )}>
        <Icon
          as={badge.achieved ? RANK_ICON[badge.rank] : Lock}
          size={18}
          strokeWidth={1.4}
          color={badge.achieved ? COLORS.foreground : COLORS.mutedForeground}
        />
      </View>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text
            className={cn(
              'text-[22px] leading-[24px] font-display',
              !badge.achieved && 'text-foreground/50'
            )}>
            {badge.rank}
          </Text>
          {current ? (
            <Text className="text-[10.5px] uppercase tracking-[1.4px] text-rose-soft font-medium">
              You
            </Text>
          ) : null}
        </View>
        <Text className="text-[13px] text-muted-foreground">
          {badge.pointsRequired.toLocaleString()} points · ₦{badge.payPerPost.toLocaleString()} per
          post
        </Text>
      </View>
      {badge.achieved ? <Icon as={Check} size={16} strokeWidth={1.75} color={COLORS.rose} /> : null}
    </View>
  );
}
