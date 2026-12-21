import { TabBar } from '@/components/layout/tab-bar';
import { Icon } from '@/components/ui/icon';
import { UserAvatar } from '@/components/user-avatar';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Tabs, router } from 'expo-router';
import { Compass, House, MessageCircle, SquarePlus, type LucideIcon } from 'lucide-react-native';
import { View, type ColorValue } from 'react-native';

const tabIcon =
  (as: LucideIcon) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Icon as={as} size={23} color={String(color)} strokeWidth={focused ? 1.75 : 1.4} />
  );

/** Bottom bar: Home · Discover · Create · Messages · Profile, drawn by <TabBar>. */
export default function TabsLayout() {
  const { user } = useAuth();

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="(home)" options={{ title: 'Home', tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen name="search" options={{ title: 'Discover', tabBarIcon: tabIcon(Compass) }} />
      <Tabs.Screen
        name="create"
        options={{ title: 'Create', tabBarIcon: tabIcon(SquarePlus) }}
        listeners={{
          // The Create tab never shows its own page: it opens the upload sheet over the current tab.
          tabPress: (e) => {
            e.preventDefault();
            router.push('/upload');
          },
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{ title: 'Messages', tabBarIcon: tabIcon(MessageCircle) }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => (
            <View
              className={cn(
                'rounded-full border p-[2px]',
                focused ? 'border-foreground' : 'border-transparent'
              )}>
              <UserAvatar user={user} size="xs" />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
