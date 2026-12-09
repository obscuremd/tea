import { PrimaryButton } from '@/components/buttons';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import * as React from 'react';
import {
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputInstance,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

/**
 * One box per digit; the box to fill next gets a rose border and each digit fades in.
 * 6-digit OTP (s07) or 4-digit PIN (s55). One hidden TextInput holds the real value.
 */
export function CodeInput({
  length = 6,
  value,
  onChange,
  secure,
  autoFocus = true,
}: {
  length?: number;
  value: string;
  onChange: (v: string) => void;
  secure?: boolean;
  autoFocus?: boolean;
}) {
  const ref = React.useRef<TextInputInstance>(null);
  const [focused, setFocused] = React.useState(autoFocus);

  return (
    <Pressable
      onPress={() => ref.current?.focus()}
      className="relative flex-row justify-center gap-1.5">
      {Array.from({ length }, (_, i) => {
        const char = value[i];
        const current = focused && i === Math.min(value.length, length - 1);
        return (
          <View
            key={i}
            className={cn(
              'h-14 items-center justify-center rounded-xl border bg-card',
              length > 4 ? 'w-[40px]' : 'w-14',
              current ? 'border-rose' : 'border-transparent'
            )}>
            {char ? (
              <Animated.Text
                key={char + i}
                entering={FadeIn.duration(180)}
                className="text-[26px] text-foreground font-display">
                {secure ? '•' : char}
              </Animated.Text>
            ) : null}
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => {
          const next = t.replace(/\D/g, '').slice(0, length);
          if (next.length > value.length) haptics.selection();
          onChange(next);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        maxLength={length}
        caretHidden
        className="absolute inset-0 text-transparent opacity-0"
      />
    </Pressable>
  );
}

const RESEND_SECONDS = 30;

/** "Verify OTP" / "Confirm PIN" dialog (s07, s10, s55), with a resend countdown. */
export function CodeDialog({
  open,
  onOpenChange,
  title,
  description,
  destination,
  length = 6,
  secure,
  submitLabel = 'Verify',
  onSubmit,
  onResend,
  loading,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** where the code went (email / phone), shown on its own line so it never wraps mid-address */
  destination?: string;
  length?: number;
  secure?: boolean;
  submitLabel?: string;
  onSubmit: (code: string) => void;
  onResend?: () => void;
  loading?: boolean;
  error?: string | null;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const [code, setCode] = React.useState('');
  const [wait, setWait] = React.useState(RESEND_SECONDS);

  React.useEffect(() => {
    if (!open) {
      setCode('');
      setWait(RESEND_SECONDS);
      return;
    }
    const t = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(t);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // a fixed width: on native the dialog otherwise shrinks to fit its text
        style={{ width: Math.min(screenWidth - 32, 480) }}
        className="gap-6 rounded-3xl border-input bg-popover p-6 pt-12">
        <DialogHeader className="items-start gap-2">
          <DialogTitle className="text-[30px] leading-[34px] font-normal font-display">
            {title}
          </DialogTitle>
          <View>
            <DialogDescription className="text-left text-[15px] leading-[21px]">
              {description}
            </DialogDescription>
            {destination ? (
              <Text className="text-[15px] leading-[21px] text-foreground" numberOfLines={1}>
                {destination}
              </Text>
            ) : null}
          </View>
        </DialogHeader>
        <CodeInput length={length} value={code} onChange={setCode} secure={secure} />
        {error ? <Text className="text-center text-sm text-destructive">{error}</Text> : null}
        {onResend ? (
          <Text className="text-center text-[14px] text-muted-foreground">
            Didn't get it?{' '}
            {wait > 0 ? (
              <Text className="text-[14px] text-muted-foreground">
                Resend in 0:{String(wait).padStart(2, '0')}
              </Text>
            ) : (
              <Text
                className="text-[14px] text-rose-soft font-medium"
                onPress={() => {
                  onResend();
                  setWait(RESEND_SECONDS);
                }}>
                Send again
              </Text>
            )}
          </Text>
        ) : null}
        <PrimaryButton
          disabled={code.length < length}
          loading={loading}
          onPress={() => onSubmit(code)}>
          {submitLabel}
        </PrimaryButton>
      </DialogContent>
    </Dialog>
  );
}
