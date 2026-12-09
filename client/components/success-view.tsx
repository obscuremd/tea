import { Eyebrow, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { AnimatedBox, FadeInItem } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/haptics';
import { COLORS, EASE } from '@/lib/theme';
import { Check } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Full-screen "it's done" moment, v3: a hairline circle settles in with a check, then a serif title,
 * a receipt-style details block and the actions fade up. Used after placing an order or sending money.
 */
export function SuccessView({
  title,
  description,
  details,
  primary,
  secondary,
}: {
  title: string;
  description?: string;
  /** label/value rows, e.g. Amount, Reference */
  details?: { label: string; value: string }[];
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  const t = useSharedValue(0);
  React.useEffect(() => {
    haptics.success();
    t.value = withDelay(120, withTiming(1, { duration: 700, easing: EASE }));
  }, [t]);
  const circle = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ scale: 0.9 + t.value * 0.1 }],
  }));

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center gap-10 px-6">
        <View className="items-center gap-6">
          <AnimatedBox
            style={[
              circle,
              {
                width: 88,
                height: 88,
                borderRadius: 44,
                borderWidth: 1,
                borderColor: COLORS.rose,
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}>
            <Icon as={Check} size={34} color={COLORS.rose} strokeWidth={1.25} />
          </AnimatedBox>
          <FadeInItem index={4} className="items-center gap-2.5">
            <Text className="text-center text-[38px] leading-[42px] font-display">{title}</Text>
            {description ? (
              <Text className="text-center text-[16px] leading-[22px] text-muted-foreground">
                {description}
              </Text>
            ) : null}
          </FadeInItem>
        </View>
        {details?.length ? (
          <FadeInItem index={6} className="border-y border-border">
            {details.map((d, i) => (
              <View
                key={d.label}
                className={
                  i > 0
                    ? 'flex-row items-center justify-between border-t border-border py-4'
                    : 'flex-row items-center justify-between py-4'
                }>
                <Eyebrow>{d.label}</Eyebrow>
                <Text className="text-[16px] font-medium">{d.value}</Text>
              </View>
            ))}
          </FadeInItem>
        ) : null}
      </View>
      <FadeInItem index={8} className="gap-3 px-6 pb-4">
        <PrimaryButton onPress={primary.onPress}>{primary.label}</PrimaryButton>
        {secondary ? (
          <SecondaryButton onPress={secondary.onPress}>{secondary.label}</SecondaryButton>
        ) : null}
      </FadeInItem>
    </SafeAreaView>
  );
}
