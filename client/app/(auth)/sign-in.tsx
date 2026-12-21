import { Eyebrow, PrimaryButton, SecondaryButton } from '@/components/buttons';
import { CodeDialog } from '@/components/code-input';
import { PasswordField, TextField } from '@/components/form';
import { Wordmark } from '@/components/layout/headers';
import { KeyboardAvoider } from '@/components/layout/keyboard-avoider';
import { FadeInItem } from '@/components/motion';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Text } from '@/components/ui/text';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { router } from 'expo-router';
import * as React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Method = 'password' | 'code';
type Pending = { destination: string; purpose: 'verify' | 'login' } | null;

/**
 * Sign in / sign up: email + password, or a one-time code sent to your email (handy for accounts
 * from the old Tea site, which have no password yet). Codes are typed into the OTP dialog.
 */
export default function SignInScreen() {
  const { signIn } = useAuth();
  const [method, setMethod] = React.useState<Method>('password');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState<'login' | 'signup' | 'code' | 'otp' | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<Pending>(null);

  const emailValid = /\S+@\S+\.\S+/.test(email);
  const passwordValid = password.length >= 8;

  async function run(kind: NonNullable<typeof busy>, fn: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  }

  const login = () =>
    run('login', async () => {
      try {
        const res = await api.auth.login(email.trim(), password);
        await signIn(res); // the root navigator switches to the app automatically
        if (res.needsOnboarding) router.push('/register');
      } catch (e) {
        // signed up earlier but never typed the code: the API just emailed a fresh one
        if (e instanceof ApiError && e.code === 'email_unverified') {
          setPending({ destination: email.trim().toLowerCase(), purpose: 'verify' });
          return;
        }
        throw e;
      }
    });

  const signUp = () =>
    run('signup', async () => {
      const { otpSentTo } = await api.auth.register(email.trim(), password);
      setPending({ destination: otpSentTo, purpose: 'verify' });
    });

  const codeLogin = () =>
    run('code', async () => {
      const destination = email.trim().toLowerCase();
      await api.auth.sendOtp(destination, 'login');
      setPending({ destination, purpose: 'login' });
    });

  const verify = (code: string) =>
    run('otp', async () => {
      if (!pending) return;
      const res = await api.auth.verifyOtp(pending.destination, code, pending.purpose);
      setPending(null);
      await signIn(res);
      if (res.needsOnboarding) router.push('/register');
    });

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoider className="flex-1">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-6 pb-10">
          <View className="h-14 justify-center">
            <Wordmark size={26} />
          </View>

          <FadeInItem className="gap-3 pb-9 pt-10">
            <Eyebrow>Sign in</Eyebrow>
            <Text className="text-[46px] leading-[50px] font-display">Welcome{'\n'}back.</Text>
            <Text className="text-[16px] leading-[22px] text-muted-foreground">
              Pull up a chair. Log in, or join in under a minute.
            </Text>
          </FadeInItem>

          <View className="gap-4">
            <SegmentedTabs
              variant="pill"
              stretch
              value={method}
              onChange={(m) => {
                setMethod(m);
                setError(null);
              }}
              options={[
                { value: 'password', label: 'Password' },
                { value: 'code', label: 'Email code' },
              ]}
            />

            {method === 'password' ? (
              <FadeInItem key="password" className="gap-3">
                <TextField
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
                <PasswordField placeholder="Password" value={password} onChangeText={setPassword} />
                <Text
                  className="self-end py-1 text-[14px] text-muted-foreground"
                  onPress={() => router.push('/forgot-password')}
                  suppressHighlighting>
                  Forgot password?
                </Text>
                <PrimaryButton
                  size="lg"
                  onPress={login}
                  loading={busy === 'login'}
                  disabled={!emailValid || !password}>
                  Log in
                </PrimaryButton>
                <SecondaryButton
                  onPress={signUp}
                  disabled={!emailValid || !passwordValid || busy !== null}>
                  {busy === 'signup' ? 'Please wait…' : 'Create an account'}
                </SecondaryButton>
                {email && password && !passwordValid ? (
                  <Text className="text-center text-[13px] text-muted-foreground">
                    New accounts need a password of at least 8 characters.
                  </Text>
                ) : null}
              </FadeInItem>
            ) : (
              <FadeInItem key="code" className="gap-3">
                <TextField
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
                <Text className="px-1 text-[13.5px] leading-[19px] text-muted-foreground">
                  We’ll email you a 6-digit code. No password needed.
                </Text>
                <PrimaryButton
                  size="lg"
                  onPress={codeLogin}
                  loading={busy === 'code'}
                  disabled={!emailValid}>
                  Send code
                </PrimaryButton>
              </FadeInItem>
            )}

            {error ? (
              <Text className="text-center text-[14px] text-destructive">{error}</Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoider>

      <CodeDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Check your email"
        description="Enter the 6-digit code we sent to"
        destination={pending?.destination}
        onSubmit={verify}
        onResend={() => pending && api.auth.sendOtp(pending.destination, pending.purpose)}
        loading={busy === 'otp'}
        error={busy === null ? error : null}
      />
    </SafeAreaView>
  );
}
