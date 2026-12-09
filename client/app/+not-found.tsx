import { PrimaryButton } from '@/components/buttons';
import { EmptyState } from '@/components/list';
import { Screen } from '@/components/layout/screen';
import { router } from 'expo-router';
import { CircleHelp } from 'lucide-react-native';

export default function NotFoundScreen() {
  return (
    <Screen contentClassName="flex-1 justify-center">
      <EmptyState
        icon={CircleHelp}
        title="Page not found"
        description="This screen doesn't exist."
      />
      <PrimaryButton onPress={() => router.replace('/')}>Go to Home</PrimaryButton>
    </Screen>
  );
}
