import { Eyebrow, PrimaryButton } from '@/components/buttons';
import { Wordmark } from '@/components/layout/headers';
import { AnimatedBox } from '@/components/motion';
import { StepDots } from '@/components/step-dots';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as React from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Onboarding s01–s04 (docs/SCREENS.md §4.1), v3: full-bleed photos that cross-fade as you swipe. */
const SLIDES = [
  {
    eyebrow: 'Welcome to Tea',
    title: 'What’s the\ntea?',
    body: 'Your people, your interests and everything worth talking about, in one quiet app.',
    image: require('@/assets/images/onboarding-people.jpg'),
  },
  {
    eyebrow: 'Community',
    title: 'Conversations\nworth having.',
    body: 'Share ideas and get thoughtful feedback from people who care about the same things.',
    // stills from Mixkit clips (free licence, https://mixkit.co/license/)
    image: require('@/assets/images/onboarding-conversations.jpg'),
  },
  {
    eyebrow: 'Live',
    title: 'Spill it,\nas it happens.',
    body: 'Chats that arrive the moment they’re sent, Shorts, stories and what’s trending.',
    image: require('@/assets/images/onboarding-community.jpg'),
  },
];

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const scrollRef = React.useRef<Animated.ScrollView>(null);
  const x = useSharedValue(0);
  const [index, setIndex] = React.useState(0);
  const last = index === SLIDES.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const goTo = (i: number) => {
    scrollRef.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };
  const next = () => (last ? router.replace('/sign-in') : goTo(index + 1));
  const sync = (offset: number) => setIndex(Math.round(offset / width));

  return (
    <View className="flex-1 bg-background">
      {SLIDES.map((s, i) => (
        <Backdrop key={i} image={s.image} index={i} x={x} width={width} />
      ))}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(10,10,12,0.55)', 'rgba(10,10,12,0.05)', 'rgba(10,10,12,0.85)', '#0A0A0C']}
        locations={[0, 0.3, 0.62, 0.82]}
        style={{ position: 'absolute', inset: 0 }}
      />

      <SafeAreaView className="flex-1">
        <View className="h-14 flex-row items-center justify-between px-6">
          <Wordmark size={26} />
          <Text
            className="text-[14px] text-foreground/80 font-medium"
            onPress={() => router.replace('/sign-in')}
            suppressHighlighting>
            Skip
          </Text>
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => sync(e.nativeEvent.contentOffset.x)}
          // web has no momentum event; keep the index in sync when a drag ends there
          onScrollEndDrag={(e) => sync(e.nativeEvent.contentOffset.x)}>
          {SLIDES.map((s, i) => (
            <Copy key={i} slide={s} index={i} x={x} width={width} />
          ))}
        </Animated.ScrollView>

        <View className="gap-7 px-6 pb-4">
          <StepDots step={index} total={SLIDES.length} />
          <View className="gap-3">
            <PrimaryButton size="lg" onPress={next}>
              {last ? 'Get started' : 'Continue'}
            </PrimaryButton>
            <Text
              className="py-2 text-center text-[14px] text-muted-foreground"
              onPress={() => router.replace('/sign-in')}
              suppressHighlighting>
              Already a member? <Text className="text-[14px] font-medium">Log in</Text>
            </Text>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Full-screen photo; fades in as its slide arrives and drifts slightly (parallax). */
function Backdrop({
  image,
  index,
  x,
  width,
}: {
  image: number;
  index: number;
  x: SharedValue<number>;
  width: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = (x.value - index * width) / width;
    return {
      opacity: interpolate(Math.abs(p), [0, 1], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(Math.abs(p), [0, 1], [1, 1.08], Extrapolation.CLAMP) }],
    };
  });
  return (
    <AnimatedBox
      pointerEvents="none"
      style={[style, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]}>
      <Image source={image} style={{ flex: 1 }} contentFit="cover" />
    </AnimatedBox>
  );
}

/** Eyebrow, serif headline and body at the bottom of each page. */
function Copy({
  slide,
  index,
  x,
  width,
}: {
  slide: (typeof SLIDES)[number];
  index: number;
  x: SharedValue<number>;
  width: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = (x.value - index * width) / width;
    return {
      opacity: interpolate(Math.abs(p), [0, 0.6], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(p, [-1, 0, 1], [width * 0.18, 0, -width * 0.18]) }],
    };
  });
  return (
    <View style={{ width }} className="flex-1 justify-end px-6 pb-8">
      <AnimatedBox style={[style, { gap: 16 }]}>
        <Eyebrow className="text-foreground/70">
          {String(index + 1).padStart(2, '0')} — {slide.eyebrow}
        </Eyebrow>
        <Text className="text-[46px] leading-[50px] font-display">{slide.title}</Text>
        <Text className="max-w-[320px] text-[16px] leading-[23px] text-foreground/70">
          {slide.body}
        </Text>
      </AnimatedBox>
    </View>
  );
}
