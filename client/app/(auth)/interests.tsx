import { Eyebrow, PrimaryButton } from '@/components/buttons';
import { InterestsPicker, MIN_INTERESTS } from '@/components/interests-picker';
import { Screen } from '@/components/layout/screen';
import { FadeInItem, RollingText } from '@/components/motion';
import { StepDots } from '@/components/step-dots';
import { useToast } from '@/components/toast';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { haptics } from '@/lib/haptics';
import { queryClient } from '@/lib/query';
import { useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { View } from 'react-native';

/** Sign-up step 2 of 2: pick topics so the very first For You feed is already personal. */
export default function OnboardingInterestsScreen() {
  const { user, finishOnboarding } = useAuth();
  const toast = useToast();
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics.list, staleTime: Infinity });
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [busy, setBusy] = React.useState(false);

  const toggle = (id: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const finish = async (save: boolean) => {
    setBusy(true);
    try {
      if (save) await api.topics.setInterests([...selected]);
      queryClient.invalidateQueries({ queryKey: ['interests'] });
      haptics.success();
      finishOnboarding(user ?? (await api.auth.me())); // root navigator moves to Home
    } catch (e) {
      toast({
        title: 'Could not save',
        description: e instanceof Error ? e.message : undefined,
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const enough = selected.size >= MIN_INTERESTS;

  return (
    <Screen
      edges={['top', 'bottom']}
      contentClassName="gap-8 pt-6"
      footer={
        <View className="gap-3">
          <PrimaryButton size="lg" disabled={!enough} loading={busy} onPress={() => finish(true)}>
            {enough ? 'Continue' : `Choose ${MIN_INTERESTS - selected.size} more`}
          </PrimaryButton>
          <Text
            className="py-1 text-center text-[14px] text-muted-foreground"
            onPress={() => finish(false)}
            suppressHighlighting>
            Skip for now
          </Text>
        </View>
      }>
      <StepDots step={1} total={2} />
      <FadeInItem className="gap-3">
        <Eyebrow>Step 2 of 2</Eyebrow>
        <Text className="text-[40px] leading-[44px] font-display">Your interests</Text>
        <Text className="text-[16px] leading-[22px] text-muted-foreground">
          Choose at least {MIN_INTERESTS}. They shape your For You feed, which keeps learning from
          what you enjoy.
        </Text>
      </FadeInItem>
      <View className="flex-row items-center gap-1.5">
        <RollingText value={selected.size} className="text-[14px] text-rose-soft font-medium" />
        <Text className="text-[14px] text-muted-foreground">selected</Text>
      </View>
      <InterestsPicker topics={topics.data} selected={selected} onToggle={toggle} />
    </Screen>
  );
}
