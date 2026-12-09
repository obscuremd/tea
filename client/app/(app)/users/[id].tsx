import { SocialProfile } from '@/components/social-profile';
import { Icon } from '@/components/ui/icon';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Someone else's profile (s64). */
export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-background">
      <SocialProfile userId={id} />
      <Pressable
        onPress={() => router.back()}
        accessibilityLabel="Go back"
        style={{ top: insets.top + 8 }}
        className="absolute left-4 size-9 items-center justify-center rounded-full bg-black/35">
        <Icon as={ChevronLeft} size={20} strokeWidth={1.5} />
      </Pressable>
    </View>
  );
}
