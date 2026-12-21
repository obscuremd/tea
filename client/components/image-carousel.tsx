import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import * as React from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';

/**
 * Swipeable photos with thin page indicators and a "1 / 3" counter (product page s35, listing s42).
 * `inset` = horizontal screen padding (0 for full-bleed), `radius` = corner radius of each photo.
 */
export function ImageCarousel({
  images,
  height = 260,
  inset = 16,
  radius = 24,
  indicatorBottom = 16,
}: {
  images: string[];
  height?: number;
  inset?: number;
  radius?: number;
  /** distance of the dots/counter from the bottom (raise it when something overlaps the photo) */
  indicatorBottom?: number;
}) {
  const { width } = useWindowDimensions();
  const slideWidth = width - inset * 2;
  const [index, setIndex] = React.useState(0);

  return (
    <View style={{ height }}>
      <FlatList
        data={images}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(uri, i) => `${uri}-${i}`}
        scrollEventThrottle={16}
        onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / slideWidth))}
        renderItem={({ item }) => (
          <Image
            source={{ uri: item }}
            style={{ width: slideWidth, height, borderRadius: radius }}
            contentFit="cover"
            transition={200}
          />
        )}
      />
      {images.length > 1 ? (
        <View
          pointerEvents="none"
          style={{ bottom: indicatorBottom }}
          className="absolute inset-x-0 flex-row items-center justify-center gap-1.5">
          {images.map((_, i) => (
            <View
              key={i}
              className={cn(
                'h-[2px] rounded-full',
                i === index ? 'w-6 bg-white' : 'w-3 bg-white/40'
              )}
            />
          ))}
        </View>
      ) : null}
      {images.length > 1 ? (
        <View
          pointerEvents="none"
          style={{ bottom: indicatorBottom - 7 }}
          className="absolute right-5 rounded-full bg-black/45 px-2.5 py-1">
          <Text className="text-[11.5px] tracking-[1px] text-white font-medium">
            {index + 1} / {images.length}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
