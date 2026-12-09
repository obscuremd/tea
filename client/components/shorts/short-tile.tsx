import { FadeInItem, PressableScale } from '@/components/motion';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import type { Post } from '@/lib/api';
import { formatCount } from '@/lib/format';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { View } from 'react-native';

/** Opens the full-screen Shorts viewer at this post. */
export const openShort = (post: Pick<Post, 'id'>) =>
  router.push({ pathname: '/shorts', params: { start: post.id } });

/** 9:16 poster with the play count, for the Shorts grid on Home and profiles. */
export function ShortTile({ post, index = 0 }: { post: Post; index?: number }) {
  const video = post.media[0];
  return (
    <FadeInItem index={index} className="flex-1">
      <PressableScale
        onPress={() => openShort(post)}
        scaleTo={0.985}
        accessibilityLabel={`Play short by ${post.author.displayName}`}
        className="overflow-hidden rounded-xl bg-card"
        style={{ aspectRatio: 9 / 16 }}>
        {video?.thumbnailUrl ? (
          <Image
            source={{ uri: video.thumbnailUrl }}
            style={{ position: 'absolute', inset: 0 }}
            contentFit="cover"
            transition={300}
          />
        ) : (
          <View className="absolute inset-0 items-center justify-center">
            <Icon as={Play} size={22} strokeWidth={1.25} className="text-muted-foreground" />
          </View>
        )}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.7)']}
          locations={[0.55, 1]}
          style={{ position: 'absolute', inset: 0 }}
        />
        <View className="flex-1 justify-end gap-1 p-3">
          <Text className="text-[13.5px] leading-[17px] text-white/90" numberOfLines={2}>
            {post.caption}
          </Text>
          <View className="flex-row items-center gap-1">
            <Icon as={Play} size={10} color="#fff" fill="#fff" />
            <Text className="text-[11.5px] text-white/85 font-medium">
              {formatCount(post.viewsCount ?? 0)}
            </Text>
          </View>
        </View>
      </PressableScale>
    </FadeInItem>
  );
}
