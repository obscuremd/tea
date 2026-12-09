import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { COLORS, INPUT_COLORS } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Eye, EyeOff, Search, X } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

/** Filled input on the card surface; a rose border appears while focused (Email, Password, Amount…). */
export function TextField({
  className,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { className?: string }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <Input
      className={cn(
        'h-[52px] rounded-xl border bg-card px-4 text-[16px] shadow-none font-normal dark:bg-card',
        focused ? 'border-rose/70' : 'border-transparent',
        className
      )}
      placeholderTextColor={COLORS.mutedForeground}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      {...props}
    />
  );
}

/** Label above an input, optional hint/error below. */
export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label?: string;
  error?: string | null;
  hint?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={cn('gap-2', className)}>
      {label ? (
        <Label className="text-[11.5px] uppercase tracking-[1.6px] text-muted-foreground font-medium">
          {label}
        </Label>
      ) : null}
      {children}
      {hint ? <Text className="text-[14px] text-rose-soft">{hint}</Text> : null}
      {error ? <Text className="text-[14px] text-destructive">{error}</Text> : null}
    </View>
  );
}

export function PasswordField(props: TextInputProps & { className?: string }) {
  const [visible, setVisible] = React.useState(false);
  return (
    <View className="justify-center">
      <TextField
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoComplete="password"
        className="pr-12"
        {...props}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        hitSlop={8}
        className="absolute right-4"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
        <Icon
          as={visible ? EyeOff : Eye}
          size={18}
          strokeWidth={1.5}
          className="text-muted-foreground"
        />
      </Pressable>
    </View>
  );
}

/** "NG +234 | Phone number" (s06, s08). Value is the local number without the country code. */
export function PhoneField({ value, onChangeText, ...props }: TextInputProps) {
  return (
    <View className="flex-row items-center gap-2">
      <View className="h-[52px] flex-row items-center gap-2 rounded-xl bg-card px-4">
        <Text className="text-[11.5px] tracking-[1.2px] text-muted-foreground font-medium">NG</Text>
        <Text className="text-[16px]">+234</Text>
      </View>
      <TextField
        className="flex-1"
        placeholder="Phone number"
        keyboardType="phone-pad"
        autoComplete="tel"
        value={value}
        onChangeText={onChangeText}
        {...props}
      />
    </View>
  );
}

/** Pill search bar with the icon inside and a clear button (Chats, Listings, Transactions…). */
export function SearchField({
  value,
  onChangeText,
  onSubmit,
  placeholder = 'Search',
  right,
  autoFocus,
}: {
  value: string;
  onChangeText: (t: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  /** Extra control on the right (e.g. a filter button). */
  right?: React.ReactNode;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View className="flex-row items-center gap-2">
      <View
        className={cn(
          'h-11 flex-1 flex-row items-center gap-2.5 rounded-full border bg-card px-4',
          focused ? 'border-rose/70' : 'border-transparent'
        )}>
        <Icon as={Search} size={17} strokeWidth={1.5} className="text-muted-foreground" />
        <TextInput
          {...INPUT_COLORS}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          returnKeyType="search"
          autoFocus={autoFocus}
          placeholderTextColor={COLORS.mutedForeground}
          className="h-full flex-1 text-[16px] text-foreground font-normal"
        />
        {value ? (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            className="size-5 items-center justify-center rounded-full bg-muted-foreground/30">
            <Icon as={X} size={11} color={COLORS.foreground} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      {right}
    </View>
  );
}
