import { IconButton, PrimaryButton } from '@/components/buttons';
import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { useToast } from '@/components/toast';
import { Image } from '@/components/ui/image';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { queryClient } from '@/lib/query';
import { INPUT_COLORS } from '@/lib/theme';
import { useMutation } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ImagePlus, X } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * New story: one photo, full screen, with an optional line of text. It's up for 24 hours.
 * Opens the photo library straight away; tap the photo to pick another.
 */
export default function NewStoryScreen() {
  const toast = useToast();
  const [uri, setUri] = React.useState<string | null>(null);
  const [caption, setCaption] = React.useState('');

  const pick = React.useCallback(async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) setUri(res.assets[0].uri);
    else if (!uri) router.back(); // closed the picker without choosing: nothing to post
  }, [uri]);

  React.useEffect(() => {
    void pick();
    // only once, on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const share = useMutation({
    mutationFn: () => api.stories.create(uri!, caption.trim()),
    onSuccess: () => {
      haptics.success();
      void queryClient.invalidateQueries({ queryKey: ['stories'] });
      router.back();
      toast({ title: 'Added to your story', description: 'It stays up for 24 hours.' });
    },
    onError: (e) => toast({ title: 'Could not share', description: e.message, variant: 'error' }),
  });

  return (
    <View className="flex-1 bg-black">
      {uri ? (
        <Pressable
          onPress={pick}
          className="absolute inset-0"
          accessibilityLabel="Choose another photo">
          <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" />
        </Pressable>
      ) : null}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.55)', 'transparent', 'transparent', 'rgba(0,0,0,0.75)']}
        locations={[0, 0.2, 0.6, 1]}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <SafeAreaView edges={['top', 'bottom']} className="flex-1" pointerEvents="box-none">
        <KeyboardAvoider className="flex-1 justify-between" pointerEvents="box-none">
          <View className="flex-row items-center justify-between px-4 pt-2">
            <IconButton
              icon={X}
              label="Close"
              size="sm"
              variant="ghost"
              onPress={() => router.back()}
            />
            <Text className="text-[16px] text-white font-medium">Your story</Text>
            <IconButton
              icon={ImagePlus}
              label="Choose another photo"
              size="sm"
              variant="ghost"
              onPress={pick}
            />
          </View>
          <View className="gap-4 px-5 pb-3">
            <TextInput
              {...INPUT_COLORS}
              value={caption}
              onChangeText={setCaption}
              placeholder="Add a line… what’s the tea?"
              maxLength={200}
              className="min-h-12 rounded-2xl bg-black/40 px-4 py-3 text-[16px] text-white font-normal"
            />
            <PrimaryButton
              size="lg"
              disabled={!uri}
              loading={share.isPending}
              onPress={() => share.mutate()}>
              Share to story
            </PrimaryButton>
          </View>
        </KeyboardAvoider>
      </SafeAreaView>
    </View>
  );
}
