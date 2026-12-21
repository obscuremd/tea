import { Eyebrow, PrimaryButton } from '@/components/buttons';
import { TextField } from '@/components/form';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { FadeInItem, PressableScale } from '@/components/motion';
import { useToast } from '@/components/toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { UserAvatar } from '@/components/user-avatar';
import { api, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { queryClient } from '@/lib/query';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  BadgeCheck,
  ChevronRight,
  LogOut,
  type LucideIcon,
  Mail,
  PencilLine,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import * as React from 'react';
import { Alert, View } from 'react-native';

type EditableKey = 'displayName' | 'username' | 'bio' | 'location' | 'website';
const FIELDS: { key: EditableKey; label: string }[] = [
  { key: 'displayName', label: 'Display name' },
  { key: 'username', label: 'Username' },
  { key: 'bio', label: 'Bio' },
  { key: 'location', label: 'Location' },
  { key: 'website', label: 'Website' },
];

/** Edit Profile / settings (s65), v3: hairline groups, thin icons. */
export default function EditProfileScreen() {
  const { signOut } = useAuth();
  const toast = useToast();
  const { data: user } = useQuery({ queryKey: ['user', 'me'], queryFn: () => api.users.get('me') });
  const interests = useQuery({ queryKey: ['interests'], queryFn: api.topics.myInterests });
  const [editing, setEditing] = React.useState<EditableKey | null>(null);

  if (!user) return <Screen>{null}</Screen>;

  const deleteAccount = () =>
    Alert.alert('Delete account?', 'This permanently removes your profile, posts and messages.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await api.users.deleteAccount();
          await signOut();
        },
      },
    ]);

  const resetPassword = async () => {
    await api.auth.forgotPassword(user.email);
    toast({ title: 'Check your email', description: `We sent a reset code to ${user.email}` });
  };

  return (
    <Screen contentClassName="gap-8">
      <BackHeader title="Settings" />
      <FadeInItem className="-mt-3 flex-row items-center gap-4">
        <UserAvatar user={user} size="xl" />
        <View className="flex-1 gap-1">
          <Text className="text-[28px] leading-[32px] font-display">{user.displayName}</Text>
          <Text className="text-[14px] text-muted-foreground">@{user.username}</Text>
        </View>
      </FadeInItem>

      <Group title="You" index={1}>
        <NavRow
          icon={BadgeCheck}
          title="Rewards"
          subtitle={`Rank: ${user.rank}`}
          onPress={() => router.push('/profile/badges')}
        />
        <NavRow
          icon={Sparkles}
          title="Interests"
          subtitle={
            interests.data?.length
              ? `${interests.data.length} topics shape your For You feed`
              : 'Choose topics for your For You feed'
          }
          onPress={() => router.push('/profile/interests')}
        />
      </Group>

      <Group title="Personal info" index={2}>
        {FIELDS.map((f) => (
          <EditableRow
            key={f.key}
            label={f.label}
            value={displayValue(user, f.key)}
            onEdit={() => setEditing(f.key)}
          />
        ))}
        <EditableRow label="Password" value="••••••••" onEdit={resetPassword} />
      </Group>

      <Group title="Sign-in" index={3}>
        <View className="min-h-[60px] flex-row items-center gap-4 px-4 py-3">
          <Icon as={Mail} size={19} strokeWidth={1.5} className="text-foreground" />
          <View className="flex-1 gap-0.5">
            <Text className="text-[16px]" numberOfLines={1}>
              {user.email}
            </Text>
            <Text className="text-[13px] text-muted-foreground">
              Sign-in codes and password resets go here.
            </Text>
          </View>
        </View>
      </Group>

      <Group title="Account" index={4}>
        <NavRow icon={LogOut} title="Log out" onPress={signOut} />
        <NavRow
          icon={Trash2}
          iconClassName="text-destructive"
          title="Delete account"
          titleClassName="text-destructive"
          onPress={deleteAccount}
        />
      </Group>

      <EditFieldDialog
        user={user}
        field={editing}
        onClose={() => setEditing(null)}
        label={FIELDS.find((f) => f.key === editing)?.label ?? ''}
      />
    </Screen>
  );
}

const displayValue = (u: User, key: EditableKey) =>
  key === 'username' ? `@${u.username}` : (u[key] ?? '—');

/** Titled card that groups settings rows, separated by hairlines. */
function Group({
  title,
  index,
  children,
}: {
  title: string;
  index: number;
  children: React.ReactNode;
}) {
  const rows = React.Children.toArray(children);
  return (
    <FadeInItem index={index} className="gap-3">
      <Eyebrow>{title}</Eyebrow>
      <View className="overflow-hidden rounded-3xl bg-card">
        {rows.map((row, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <Separator className="ml-4 bg-border" /> : null}
            {row}
          </React.Fragment>
        ))}
      </View>
    </FadeInItem>
  );
}

function NavRow({
  icon,
  title,
  subtitle,
  onPress,
  iconClassName,
  titleClassName,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress: () => void;
  iconClassName?: string;
  titleClassName?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={1}
      className="min-h-[60px] flex-row items-center gap-4 px-4 py-3">
      <Icon
        as={icon}
        size={19}
        strokeWidth={1.5}
        className={cn('text-foreground', iconClassName)}
      />
      <View className="flex-1 gap-0.5">
        <Text className={cn('text-[16px]', titleClassName)}>{title}</Text>
        {subtitle ? <Text className="text-[13px] text-muted-foreground">{subtitle}</Text> : null}
      </View>
      <Icon as={ChevronRight} size={16} strokeWidth={1.5} className="text-muted-foreground" />
    </PressableScale>
  );
}

function EditableRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit: () => void;
}) {
  return (
    <PressableScale
      onPress={onEdit}
      scaleTo={1}
      accessibilityLabel={`Edit ${label}`}
      className="min-h-[60px] flex-row items-center gap-4 px-4 py-3">
      <View className="flex-1 gap-1">
        <Text className="text-[10.5px] uppercase tracking-[1.4px] text-muted-foreground font-medium">
          {label}
        </Text>
        <Text className="text-[16px]" numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Icon as={PencilLine} size={15} strokeWidth={1.5} className="text-muted-foreground" />
    </PressableScale>
  );
}

function EditFieldDialog({
  user,
  field,
  label,
  onClose,
}: {
  user: User;
  field: EditableKey | null;
  label: string;
  onClose: () => void;
}) {
  const { updateUser } = useAuth();
  const [value, setValue] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (field) setValue(user[field] ?? '');
    setError(null);
  }, [field, user]);

  const save = async () => {
    if (!field) return;
    setBusy(true);
    setError(null);
    try {
      updateUser(await api.users.update({ [field]: value.trim() }));
      await queryClient.invalidateQueries({ queryKey: ['user'] });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={field !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-5 rounded-3xl border-input bg-popover p-6 pt-12">
        <DialogHeader className="items-start">
          <DialogTitle className="text-[28px] font-normal font-display">{label}</DialogTitle>
        </DialogHeader>
        <TextField
          value={value}
          onChangeText={setValue}
          autoFocus
          multiline={field === 'bio'}
          autoCapitalize={field === 'website' || field === 'username' ? 'none' : 'sentences'}
        />
        {error ? <Text className="text-[14px] text-destructive">{error}</Text> : null}
        <PrimaryButton onPress={save} loading={busy}>
          Save
        </PrimaryButton>
      </DialogContent>
    </Dialog>
  );
}
