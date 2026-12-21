import { Eyebrow } from '@/components/buttons';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { Text } from '@/components/ui/text';
import { View } from 'react-native';

/** "How points are awarded" (s67). Static copy for now; could come from GET /rewards/rules later. */
const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: 'Earning points',
    items: [
      'Creating a post earns 5 points.',
      'Liking a post earns 1 point.',
      'Commenting on a post earns 1 point.',
      'Everyone starts with 1 point when they sign up.',
      'Only Shorts (video posts) count toward monetisation.',
    ],
  },
  {
    title: 'Monetisation policy',
    items: [
      'At least 200 followers.',
      'At least 50 points.',
      'At least 2,000 engagements across your posts.',
      "Content must suit a broad audience, including minors. Sexual, violent, hateful, criminal or misleading content doesn't earn points, and posts with strongly derogatory language are removed.",
      'You must be over 12 years old.',
      'Videos must be your own.',
    ],
  },
];

const PAY = [
  ['Casual', '₦400'],
  ['Contributor', '₦800'],
  ['Enthusiast', '₦1,500'],
  ['Legend', '₦2,000'],
];

/** How points work (s67), v3: numbered, editorial. */
export default function PointsScreen() {
  return (
    <Screen contentClassName="gap-10">
      <BackHeader
        title="How points work"
        subtitle="How you earn points on Tea, and how they turn into income."
      />

      <NumberedList {...SECTIONS[0]} />

      <View className="gap-3">
        <Eyebrow>Paid per post, by rank</Eyebrow>
        <View className="border-t border-border">
          {PAY.map(([rank, amount]) => (
            <View
              key={rank}
              className="flex-row items-baseline justify-between border-b border-border py-3.5">
              <Text className="text-[16px]">{rank}</Text>
              <Text className="text-[22px] font-display">{amount}</Text>
            </View>
          ))}
        </View>
      </View>

      <NumberedList {...SECTIONS[1]} />
    </Screen>
  );
}

function NumberedList({ title, items }: { title: string; items: string[] }) {
  return (
    <View className="gap-4">
      <Eyebrow>{title}</Eyebrow>
      {items.map((item, i) => (
        <View key={i} className="flex-row gap-4">
          <Text className="w-7 text-[22px] leading-[24px] text-muted-foreground font-display">
            {String(i + 1).padStart(2, '0')}
          </Text>
          <Text className="flex-1 text-[15.5px] leading-[22px] text-foreground/85">{item}</Text>
        </View>
      ))}
    </View>
  );
}
