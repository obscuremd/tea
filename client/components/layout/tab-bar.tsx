import { AnimatedBox, CountBadge, PressableScale, TIMING } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { COLORS, GRADIENT } from '@/lib/theme';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Plus } from 'lucide-react-native';
import * as React from 'react';
import { Keyboard, Pressable, View, type LayoutRectangle } from 'react-native';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** Screens with their own bottom bar (the chat composer) hide the tab bar. "tab/screen" */
const HIDE_ON = new Set(['messages/[id]']);

/** "tab/screen" for the screen currently shown inside the active tab's stack. */
function focusedChildName(state: BottomTabBarProps['state']) {
  const tab = state.routes[state.index] as {
    name: string;
    state?: { index?: number; routes: { name: string }[] };
  };
  const nested = tab?.state;
  const child = nested ? nested.routes[nested.index ?? nested.routes.length - 1]?.name : undefined;
  return child ? `${tab.name}/${child}` : undefined;
}

function useKeyboardVisible() {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

const DOT = 4;

/**
 * Flat bottom bar under a hairline: thin icons, the active one in ivory with a small rose dot that
 * glides under it. The centre "create" is a pill in Tea's gradient. Icons come from each screen's
 * `tabBarIcon`; Messages carries the unread count.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const keyboard = useKeyboardVisible();
  const conversations = useQuery({ queryKey: ['conversations'], queryFn: api.chat.conversations });
  const unread = conversations.data?.reduce((n, c) => n + c.unreadCount, 0) ?? 0;

  const layouts = React.useRef<Record<string, LayoutRectangle>>({});
  const x = useSharedValue(0);
  const [ready, setReady] = React.useState(false);
  const activeKey = state.routes[state.index]?.key;

  React.useEffect(() => {
    const l = activeKey ? layouts.current[activeKey] : undefined;
    if (l) x.value = withTiming(l.x + l.width / 2 - DOT / 2, TIMING.move);
  }, [activeKey, x]);

  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const child = focusedChildName(state);
  if (keyboard || (child && HIDE_ON.has(child))) return null;

  return (
    <View
      className="border-t border-border bg-background"
      style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
      <View className="h-[58px] flex-row items-center px-2">
        <AnimatedBox
          pointerEvents="none"
          style={[
            dot,
            {
              position: 'absolute',
              bottom: 7,
              left: 0,
              width: DOT,
              height: DOT,
              borderRadius: DOT,
              backgroundColor: COLORS.rose,
              opacity: ready ? 1 : 0,
            },
          ]}
        />
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];

          const onPress = () => {
            // same contract as expo-router's own tab bar (SDK 58: emitter + navigateToTab)
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              haptics.selection();
              navigateToTab(route.key);
            }
          };

          if (route.name === 'create') {
            return (
              <View key={route.key} className="flex-1 items-center">
                <PressableScale
                  onPress={onPress}
                  haptic="press"
                  scaleTo={0.92}
                  accessibilityRole="button"
                  accessibilityLabel="Create a post"
                  className="h-10 w-12 overflow-hidden rounded-full">
                  <LinearGradient
                    colors={GRADIENT.deep}
                    start={GRADIENT.start}
                    end={GRADIENT.end}
                    style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon as={Plus} size={20} color={COLORS.foreground} strokeWidth={2} />
                  </LinearGradient>
                </PressableScale>
              </View>
            );
          }

          const color = focused ? COLORS.foreground : COLORS.mutedForeground;
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.title}
              onLayout={(e) => {
                layouts.current[route.key] = e.nativeEvent.layout;
                if (focused) {
                  const l = e.nativeEvent.layout;
                  x.value = l.x + l.width / 2 - DOT / 2;
                  setReady(true);
                }
              }}
              className="h-full flex-1 items-center justify-center">
              <View className="size-11 items-center justify-center">
                {options.tabBarIcon?.({ focused, color, size: 23 })}
                {route.name === 'messages' ? (
                  <CountBadge count={unread} className="right-0.5 top-0.5" />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
