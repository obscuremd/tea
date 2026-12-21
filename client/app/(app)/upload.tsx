import { Eyebrow, IconButton, PrimaryButton, ToggleChip } from '@/components/buttons';
import { TextField } from '@/components/form';
import { FadeInItem, PressableScale } from '@/components/motion';
import { useToast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { api, type CreatePostInput, type UserSummary } from '@/lib/api';
import { tooLargeReason } from '@/lib/api/media';
import { useAuth } from '@/lib/auth';
import { haptics } from '@/lib/haptics';
import { queryClient } from '@/lib/query';
import { COLORS, EASE, INPUT_COLORS } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Check, ChevronRight, ImagePlus, MapPin, Users, X } from 'lucide-react-native';
import * as React from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const MAX_TAGS = 15;
const MAX_TOPICS = 3;
const MAX_CAPTION = 2200;
/** Shorts are capped at a minute (the server checks this too) */
const MAX_SHORT_SECONDS = 60;

/**
 * New post composer (s14 empty, s15 tag people, s16 ready → toast on Home s17), v2.
 * Caption-first like modern apps; photos optional; pick up to 3 topics (they drive For You).
 */
export default function UploadScreen() {
  const toast = useToast();
  const { user } = useAuth();
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics.list, staleTime: Infinity });
  const interests = useQuery({ queryKey: ['interests'], queryFn: api.topics.myInterests });

  const [images, setImages] = React.useState<string[]>([]);
  const [video, setVideo] = React.useState<CreatePostInput['video']>(null);
  const [caption, setCaption] = React.useState('');
  const [location, setLocation] = React.useState('');
  const [tagged, setTagged] = React.useState<UserSummary[]>([]);
  const [topicIds, setTopicIds] = React.useState<number[]>([]);
  const [tagging, setTagging] = React.useState(false);

  /** Photos (up to 10), or one video, which makes the post a Short. */
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: images.length ? ['images'] : ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
      videoMaxDuration: MAX_SHORT_SECONDS,
    });
    if (res.canceled) return;
    // the free Cloudinary plan cuts off big files mid-upload, so say so now instead of failing later
    const tooBig = res.assets.map(tooLargeReason).find(Boolean);
    if (tooBig) {
      toast({ title: 'File too large', description: tooBig, variant: 'error' });
      return;
    }
    const clip = res.assets.find((a) => a.type === 'video');
    if (clip) {
      const seconds = Math.round((clip.duration ?? 0) / 1000); // the picker reports milliseconds
      if (seconds > MAX_SHORT_SECONDS) {
        toast({
          title: 'Video too long',
          description: `Shorts can be up to ${MAX_SHORT_SECONDS} seconds.`,
          variant: 'error',
        });
        return;
      }
      setImages([]);
      setVideo({ uri: clip.uri, width: clip.width, height: clip.height, durationSec: seconds });
      return;
    }
    setImages((cur) => [...cur, ...res.assets.map((a) => a.uri)]);
  };

  const toggleTopic = (id: number) =>
    setTopicIds((cur) =>
      cur.includes(id) ? cur.filter((t) => t !== id) : cur.length >= MAX_TOPICS ? cur : [...cur, id]
    );

  const upload = useMutation({
    mutationFn: () =>
      api.posts.create({
        caption: caption.trim(),
        imageUris: video ? [] : images,
        video,
        taggedUserIds: tagged.map((u) => u.id),
        topicIds,
        location: location.trim() || null,
      }),
    onSuccess: () => {
      haptics.success();
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      router.back();
      toast(
        video
          ? { title: 'Short posted', description: 'Find it under Shorts on Home.' }
          : { title: 'Posted', description: 'Your post is now live.' }
      );
    },
    onError: (e) => toast({ title: 'Upload failed', description: e.message, variant: 'error' }),
  });

  if (tagging) {
    return (
      <TagPeople selected={tagged} onDone={(users) => (setTagged(users), setTagging(false))} />
    );
  }

  // Your interests first, then the rest.
  const picked = new Set(interests.data ?? []);
  const topicList = [
    ...(topics.data ?? []).filter((t) => picked.has(t.id)),
    ...(topics.data ?? []).filter((t) => !picked.has(t.id)),
  ];
  const canPost =
    (images.length > 0 || !!video || caption.trim().length > 0) && caption.length <= MAX_CAPTION;

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <KeyboardAvoider className="flex-1">
        <View className="flex-row items-center justify-between border-b border-border px-4 pb-3 pt-1">
          <IconButton
            icon={X}
            label="Close"
            size="sm"
            variant="ghost"
            onPress={() => router.back()}
          />
          <View
            pointerEvents="none"
            className="absolute inset-x-24 bottom-3 top-1 items-center justify-center">
            <Text className="text-[16px] font-medium">New post</Text>
          </View>
          <PrimaryButton
            size="sm"
            disabled={!canPost}
            loading={upload.isPending}
            onPress={() => upload.mutate()}>
            Post
          </PrimaryButton>
        </View>

        <ScrollView
          contentContainerClassName="gap-7 px-5 pb-8 pt-5"
          keyboardShouldPersistTaps="handled">
          <View className="flex-row gap-3">
            <UserAvatar user={user} size="md" />
            <TextInput
              {...INPUT_COLORS}
              value={caption}
              onChangeText={setCaption}
              placeholder="Share something…"
              placeholderTextColor={COLORS.mutedForeground}
              multiline
              autoFocus
              className="min-h-24 flex-1 pt-2.5 text-[17px] leading-[26px] text-foreground font-normal"
            />
          </View>
          {caption.length > MAX_CAPTION - 200 ? (
            <Text
              className={cn(
                '-mt-5 self-end text-[13px]',
                caption.length > MAX_CAPTION ? 'text-destructive' : 'text-muted-foreground'
              )}>
              {caption.length}/{MAX_CAPTION}
            </Text>
          ) : null}

          {/* media: a full-width drop zone until something is picked, then a video preview or photo scroller */}
          {video ? (
            <VideoPreview uri={video.uri} onRemove={() => setVideo(null)} />
          ) : images.length === 0 ? (
            <AddPhotosTile label="Add photos or a short video" onPress={pick} className="h-44" />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2.5">
              {images.map((uri) => (
                <Animated.View
                  key={uri}
                  entering={FadeIn.duration(300).easing(EASE)}
                  exiting={FadeOut.duration(150)}>
                  <Image
                    source={{ uri }}
                    style={{ width: 200, height: 250, borderRadius: 12 }}
                    contentFit="cover"
                  />
                  <PressableScale
                    onPress={() => setImages((cur) => cur.filter((u) => u !== uri))}
                    accessibilityLabel="Remove photo"
                    className="absolute right-2 top-2 size-7 items-center justify-center rounded-full bg-black/60">
                    <Icon as={X} size={14} strokeWidth={1.75} color="#fff" />
                  </PressableScale>
                </Animated.View>
              ))}
              <AddPhotosTile label="Add more" onPress={pick} className="h-[250px] w-28" />
            </ScrollView>
          )}

          {/* topics */}
          <View className="gap-3">
            <View className="flex-row items-baseline justify-between">
              <Eyebrow>Topics</Eyebrow>
              <Text className="text-[13px] text-muted-foreground">
                {topicIds.length} of {MAX_TOPICS}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5"
              contentContainerClassName="gap-2 px-5">
              {topicList.map((t) => (
                <ToggleChip
                  key={t.id}
                  size="sm"
                  label={t.name}
                  active={topicIds.includes(t.id)}
                  onPress={() => toggleTopic(t.id)}
                />
              ))}
            </ScrollView>
          </View>

          {/* tag people + location */}
          <View className="overflow-hidden rounded-3xl bg-card">
            <PressableScale
              scaleTo={1}
              onPress={() => setTagging(true)}
              className="h-14 flex-row items-center gap-4 px-4">
              <Icon as={Users} size={19} strokeWidth={1.5} className="text-foreground" />
              <Text className="flex-1 text-[16px]">
                {tagged.length === 0
                  ? 'Tag people'
                  : tagged.length === 1
                    ? tagged[0].displayName
                    : `${tagged[0].displayName} and ${tagged.length - 1} others`}
              </Text>
              <Icon
                as={ChevronRight}
                size={17}
                strokeWidth={1.5}
                className="text-muted-foreground"
              />
            </PressableScale>
            <View className="ml-[51px] h-px bg-border" />
            <View className="flex-row items-center gap-4 px-4">
              <Icon as={MapPin} size={19} strokeWidth={1.5} className="text-foreground" />
              <TextField
                placeholder="Add location"
                value={location}
                onChangeText={setLocation}
                className="h-14 flex-1 border-0 bg-transparent px-0 dark:bg-transparent"
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

/** Muted looping preview of the picked clip, 9:16, with a remove button. */
function VideoPreview({ uri, onRemove }: { uri: string; onRemove: () => void }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <Animated.View
      entering={FadeIn.duration(300).easing(EASE)}
      className="w-[200px] overflow-hidden rounded-xl bg-card"
      style={{ aspectRatio: 9 / 16 }}>
      <VideoView
        player={player}
        // explicit size: a web <video> ignores top/bottom stretching
        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
        contentFit="cover"
        nativeControls={false}
      />
      <View className="absolute left-2 top-2 rounded-full bg-black/50 px-2.5 py-1">
        <Text className="text-[10.5px] uppercase tracking-[1.2px] text-white font-medium">
          Short
        </Text>
      </View>
      <PressableScale
        onPress={onRemove}
        accessibilityLabel="Remove video"
        className="absolute right-2 top-2 size-7 items-center justify-center rounded-full bg-black/60">
        <Icon as={X} size={14} strokeWidth={1.75} color="#fff" />
      </PressableScale>
    </Animated.View>
  );
}

function AddPhotosTile({
  label,
  onPress,
  className,
}: {
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      className={cn(
        'items-center justify-center gap-2.5 rounded-2xl border border-dashed border-input bg-card',
        className
      )}>
      <Icon as={ImagePlus} size={24} strokeWidth={1.25} className="text-foreground/80" />
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
    </PressableScale>
  );
}

/** "Tag people: you can tag up to 15" (s15). */
function TagPeople({
  selected,
  onDone,
}: {
  selected: UserSummary[];
  onDone: (users: UserSummary[]) => void;
}) {
  const [q, setQ] = React.useState('');
  const [picked, setPicked] = React.useState(selected);
  const { data } = useQuery({
    queryKey: ['search', 'users', q],
    queryFn: () => api.search.search(q, 'users'),
  });

  const toggle = (u: UserSummary) =>
    setPicked((cur) =>
      cur.some((x) => x.id === u.id)
        ? cur.filter((x) => x.id !== u.id)
        : cur.length >= MAX_TAGS
          ? cur
          : [...cur, u]
    );

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <View className="flex-1 gap-5 px-5 pt-4">
        <View className="gap-1.5">
          <Text className="text-[34px] leading-[38px] font-display">Tag people</Text>
          <Text className="text-[14px] text-muted-foreground">Up to {MAX_TAGS} people</Text>
        </View>
        <TextField
          placeholder="Search people"
          value={q}
          onChangeText={setQ}
          autoCapitalize="none"
        />
        <ScrollView>
          {data?.users.map((u, i) => {
            const on = picked.some((x) => x.id === u.id);
            return (
              <FadeInItem key={u.id} index={i}>
                <PressableScale
                  onPress={() => toggle(u)}
                  haptic="selection"
                  scaleTo={1}
                  className="flex-row items-center gap-3 border-b border-border py-3">
                  <UserAvatar user={u} size="sm" />
                  <View className="flex-1">
                    <Text className="text-[16px]">{u.displayName}</Text>
                    <Text className="text-[13px] text-muted-foreground">@{u.username}</Text>
                  </View>
                  <View
                    className={cn(
                      'size-5 items-center justify-center rounded-full border',
                      on ? 'border-foreground bg-foreground' : 'border-muted-foreground/60'
                    )}>
                    {on ? (
                      <Icon as={Check} size={12} color={COLORS.background} strokeWidth={2.5} />
                    ) : null}
                  </View>
                </PressableScale>
              </FadeInItem>
            );
          })}
        </ScrollView>
        <PrimaryButton className="mb-2" onPress={() => onDone(picked)}>
          {`Done${picked.length ? ` (${picked.length})` : ''}`}
        </PrimaryButton>
      </View>
    </SafeAreaView>
  );
}
