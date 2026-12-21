import { AnimatedBox } from '@/components/motion';
import { COLORS } from '@/lib/theme';
import { BlurView } from 'expo-blur';
import * as React from 'react';
import { Platform, View } from 'react-native';
import {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A header that slides away while you scroll down and comes back as soon as you scroll up
 * (like Instagram / X). Use with an Animated.FlatList:
 *
 *   const header = useHidingHeader(64);
 *   <Animated.FlatList onScroll={header.onScroll} scrollEventThrottle={16}
 *     contentContainerStyle={{ paddingTop: header.offset }} … />
 *   <HidingHeader header={header}>…</HidingHeader>
 */
export function useHidingHeader(height: number) {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(0);
  const lastY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    const dy = y - lastY.value;
    lastY.value = y;
    if (y <= 0) {
      translateY.value = 0;
    } else if (dy > 0) {
      translateY.value = Math.max(-height, translateY.value - dy);
    } else if (dy < -4) {
      translateY.value = withTiming(0, { duration: 180 });
    }
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  // the logo and icons fade as they slide, so nothing ghosts under the status bar
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [-height * 0.7, 0], [0, 1], 'clamp'),
  }));
  // a solid strip over the status bar while the header is (partly) hidden
  const stripStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [-8, 0], [1, 0], 'clamp'),
  }));

  return {
    onScroll,
    style,
    contentStyle,
    stripStyle,
    height,
    top: insets.top,
    offset: insets.top + height,
  };
}

export function HidingHeader({
  header,
  children,
}: {
  header: ReturnType<typeof useHidingHeader>;
  children: React.ReactNode;
}) {
  return (
    <>
      <AnimatedBox
        style={[header.style, { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }]}>
        {/* translucent glass behind the header; Android gets a solid tint (blur there is experimental) */}
        {Platform.OS === 'android' ? (
          <View className="absolute inset-0 bg-background" />
        ) : (
          <BlurView intensity={50} tint="dark" style={{ position: 'absolute', inset: 0 }}>
            <View className="flex-1 bg-background/75" />
          </BlurView>
        )}
        <View style={{ paddingTop: header.top, height: header.offset }}>
          <AnimatedBox
            style={[
              header.contentStyle,
              { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
            ]}>
            {children}
          </AnimatedBox>
        </View>
      </AnimatedBox>
      {/* the header slides up underneath a solid status-bar strip */}
      <AnimatedBox
        pointerEvents="none"
        style={[
          header.stripStyle,
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: header.top,
            zIndex: 20,
            backgroundColor: COLORS.background,
          },
        ]}
      />
    </>
  );
}
