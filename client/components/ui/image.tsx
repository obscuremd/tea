import { Image } from 'expo-image';
import { cssInterop } from 'nativewind';

/**
 * expo-image with Tailwind `className` support.
 * expo-image caches images in memory + on disk, which matters a lot for a scrolling feed.
 */
cssInterop(Image, { className: 'style' });

declare module 'expo-image' {
  interface ImageProps {
    className?: string;
  }
}

export { Image };
