import { Eyebrow, PrimaryButton } from '@/components/buttons';
import { PhoneField, TextField } from '@/components/form';
import { Screen } from '@/components/layout/screen';
import { FadeInItem, PressableScale } from '@/components/motion';
import { StepDots } from '@/components/step-dots';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Camera } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';

// Ready-made avatars for people who'd rather not upload a photo yet.
const AVATARS = [3, 7, 14, 20, 33, 52].map((n) => `https://i.pravatar.cc/200?img=${n}`);

/** Sign-up step 1 of 2: "Tell us about yourself" (s08). Step 2 is the interests picker. */
export default function RegisterScreen() {
  const { updateUser } = useAuth();
  const [form, setForm] = React.useState({
    username: '',
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
  });
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  const valid = form.username.length >= 3 && form.firstName && form.lastName;

  // your own photo: pick it, upload it (Cloudinary), use the returned URL
  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    const uri = res.canceled ? null : res.assets[0]?.uri;
    if (!uri) return;
    setUploading(true);
    setError(null);
    try {
      setAvatarUrl((await api.media.uploadImage(uri)).url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload the photo');
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const user = await api.auth.completeOnboarding({
        ...form,
        phone: form.phone ? `+234${form.phone}` : '',
        avatarUrl,
      });
      updateUser(user);
      router.push('/interests');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your details');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      contentClassName="gap-9 pt-6"
      footer={
        <PrimaryButton onPress={submit} loading={busy} disabled={!valid || uploading} size="lg">
          Continue
        </PrimaryButton>
      }>
      <StepDots step={0} total={2} />
      <FadeInItem className="gap-3">
        <Eyebrow>Step 1 of 2</Eyebrow>
        <Text className="text-[40px] leading-[44px] font-display">About you</Text>
        <Text className="text-[16px] leading-[22px] text-muted-foreground">
          A few details so people know who they're talking to.
        </Text>
      </FadeInItem>

      <FadeInItem index={1} className="items-center gap-4">
        <PressableScale
          onPress={pickPhoto}
          disabled={uploading}
          scaleTo={0.96}
          accessibilityLabel="Upload a photo"
          className="size-24 items-center justify-center rounded-full bg-secondary">
          {uploading ? (
            <ActivityIndicator color="#F4F0EB" />
          ) : avatarUrl ? (
            <UserAvatar
              user={{ displayName: form.firstName || 'You', avatarUrl }}
              className="size-24"
            />
          ) : (
            <Icon as={Camera} size={26} strokeWidth={1.25} className="text-muted-foreground" />
          )}
        </PressableScale>
        <Eyebrow className="text-[10.5px]">Tap to upload, or pick one</Eyebrow>
        <View className="flex-row justify-center gap-2">
          {AVATARS.map((uri) => (
            <PressableScale
              key={uri}
              haptic="selection"
              scaleTo={0.94}
              onPress={() => setAvatarUrl(uri)}
              className={cn(
                'rounded-full border p-[3px]',
                avatarUrl === uri ? 'border-rose' : 'border-transparent'
              )}>
              <UserAvatar user={{ displayName: 'Avatar', avatarUrl: uri }} size="md" />
            </PressableScale>
          ))}
        </View>
      </FadeInItem>

      <FadeInItem index={2} className="gap-3">
        <TextField
          placeholder="Username"
          autoCapitalize="none"
          value={form.username}
          onChangeText={set('username')}
        />
        <View className="flex-row gap-3">
          <TextField
            className="flex-1"
            placeholder="First name"
            value={form.firstName}
            onChangeText={set('firstName')}
          />
          <TextField
            className="flex-1"
            placeholder="Last name"
            value={form.lastName}
            onChangeText={set('lastName')}
          />
        </View>
        <PhoneField value={form.phone} onChangeText={set('phone')} />
        <TextField
          placeholder="Residential address"
          value={form.address}
          onChangeText={set('address')}
        />
      </FadeInItem>

      {error ? <Text className="text-[14px] text-destructive">{error}</Text> : null}
    </Screen>
  );
}
