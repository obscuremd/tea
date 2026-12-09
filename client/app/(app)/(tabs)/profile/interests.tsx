import { PrimaryButton } from '@/components/buttons';
import { InterestsPicker } from '@/components/interests-picker';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { useToast } from '@/components/toast';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as React from 'react';

/** Edit interests from settings (same picker as onboarding). */
export default function InterestsSettingsScreen() {
  const toast = useToast();
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics.list, staleTime: Infinity });
  const mine = useQuery({ queryKey: ['interests'], queryFn: api.topics.myInterests });
  const [selected, setSelected] = React.useState<Set<number> | null>(null);
  const current = selected ?? new Set(mine.data ?? []);

  const save = useMutation({
    mutationFn: () => api.topics.setInterests([...current]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['interests'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      toast({ title: 'Interests saved', description: 'Your For You feed will update.' });
      router.back();
    },
  });

  const toggle = (id: number) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  return (
    <Screen
      contentClassName="gap-6"
      footer={
        <PrimaryButton
          disabled={selected === null}
          loading={save.isPending}
          onPress={() => save.mutate()}>
          Save
        </PrimaryButton>
      }>
      <BackHeader
        title="Your interests"
        subtitle="These shape your For You feed, along with what you like and comment on."
      />
      <Text className="-mt-4 text-[14px] text-rose-soft">{current.size} selected</Text>
      <InterestsPicker
        topics={mine.isLoading ? undefined : topics.data}
        selected={current}
        onToggle={toggle}
      />
    </Screen>
  );
}
