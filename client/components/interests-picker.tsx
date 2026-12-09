import { ToggleChip } from '@/components/buttons';
import { FadeInItem, Shimmer } from '@/components/motion';
import type { Topic } from '@/lib/api';
import { View } from 'react-native';

export const MIN_INTERESTS = 3;

/** Wrap-around grid of topic chips. Selection is controlled by the parent. */
export function InterestsPicker({
  topics,
  selected,
  onToggle,
}: {
  topics: Topic[] | undefined;
  selected: Set<number>;
  onToggle: (id: number) => void;
}) {
  if (!topics) {
    return (
      <View className="flex-row flex-wrap gap-2.5">
        {Array.from({ length: 12 }, (_, i) => (
          <Shimmer key={i} className="h-10 rounded-full" style={{ width: 80 + ((i * 37) % 60) }} />
        ))}
      </View>
    );
  }
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {topics.map((t, i) => (
        <FadeInItem key={t.id} index={i}>
          <ToggleChip label={t.name} active={selected.has(t.id)} onPress={() => onToggle(t.id)} />
        </FadeInItem>
      ))}
    </View>
  );
}
