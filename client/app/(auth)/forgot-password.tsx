import { PrimaryButton } from '@/components/buttons';
import { CodeDialog } from '@/components/code-input';
import { Field, PasswordField, TextField } from '@/components/form';
import { BackHeader } from '@/components/layout/headers';
import { Screen } from '@/components/layout/screen';
import { useToast } from '@/components/toast';
import { api } from '@/lib/api';
import { router } from 'expo-router';
import * as React from 'react';

/** Forgot password: email (s09) → OTP dialog (s10) → new password (s11). */
export default function ForgotPasswordScreen() {
  const toast = useToast();
  const [step, setStep] = React.useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = React.useState('');
  const [resetToken, setResetToken] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen contentClassName="gap-7">
      <BackHeader
        title={step === 'password' ? 'New password' : 'Reset password'}
        subtitle={
          step === 'password'
            ? 'Choose a new password for your account.'
            : "Enter your email and we'll send a six-digit code to confirm it's you."
        }
      />

      {step === 'password' ? (
        <Field label="New password" error={error} hint="At least 8 characters">
          <PasswordField
            placeholder="New password"
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
          />
        </Field>
      ) : (
        <Field label="Email" error={step === 'email' ? error : null}>
          <TextField
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </Field>
      )}

      <PrimaryButton
        loading={busy && step !== 'otp'}
        disabled={step === 'password' ? password.length < 8 : !/\S+@\S+\.\S+/.test(email)}
        onPress={() =>
          step === 'password'
            ? run(async () => {
                await api.auth.resetPassword(resetToken, password);
                toast({ title: 'Password updated', description: 'Log in with your new password' });
                router.replace('/sign-in');
              })
            : run(async () => {
                await api.auth.forgotPassword(email.trim());
                setStep('otp');
              })
        }>
        {step === 'password' ? 'Save password' : 'Send code'}
      </PrimaryButton>

      <CodeDialog
        open={step === 'otp'}
        onOpenChange={(o) => !o && setStep('email')}
        title="Check your email"
        description="Enter the 6-digit code we sent to"
        destination={email.trim() || 'your email'}
        submitLabel="Recover"
        loading={busy}
        error={error}
        onResend={() => api.auth.forgotPassword(email.trim())}
        onSubmit={(code) =>
          run(async () => {
            const res = await api.auth.verifyResetOtp(email.trim(), code);
            setResetToken(res.resetToken);
            setStep('password');
          })
        }
      />
    </Screen>
  );
}
