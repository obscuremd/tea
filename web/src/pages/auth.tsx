import { useMutation, useQuery } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Wordmark } from '@/components/brand';
import {
  Avatar,
  Button,
  Chip,
  Dialog,
  Field,
  Input,
  Spinner,
  Tabs,
  useToast,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

/** Split layout on desktop: Tea's illustration on a rose glow, the form on the right. */
function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_30%_35%,rgba(214,73,117,0.28),transparent_70%),radial-gradient(55%_45%_at_75%_80%,rgba(74,83,169,0.3),transparent_70%)]" />
        <Wordmark size={34} className="relative" />
        <div className="relative mx-auto flex aspect-square w-[min(440px,80%)] items-center justify-center rounded-full bg-foreground/95 shadow-[0_40px_120px_-40px_rgba(214,73,117,0.55)]">
          <img src="/tea-gathering.svg" alt="" className="w-[82%]" />
        </div>
        <div className="relative max-w-md">
          <p className="font-display text-[44px] leading-[48px]">
            What’s the <em className="text-gradient not-italic">tea</em>?
          </p>
          <p className="mt-3 text-[17px] leading-7 text-muted-foreground">
            Your people, your interests and everything worth talking about, in one quiet place.
          </p>
        </div>
      </section>
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-[420px]">
          <Wordmark size={28} className="mb-12 lg:hidden" />
          {children}
        </div>
      </section>
    </div>
  );
}

function CodeDialog({
  email,
  title,
  open,
  onClose,
  onSubmit,
  onResend,
  busy,
  error,
}: {
  email: string;
  title: string;
  open: boolean;
  onClose: () => void;
  onSubmit: (code: string) => void;
  onResend: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(30);
  useEffect(() => {
    if (!open) return setCode('');
    setWait(30);
    const t = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(t);
  }, [open]);
  return (
    <Dialog open={open} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) onSubmit(code);
        }}
        className="flex flex-col gap-5 pt-4">
        <h2 className="font-display text-[30px] leading-9">{title}</h2>
        <p className="-mt-3 text-[15px] text-muted-foreground">
          Enter the 6-digit code we sent to <span className="text-foreground">{email}</span>
        </p>
        <Input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          className="h-16 text-center text-[28px] tracking-[0.5em]"
          placeholder="••••••"
        />
        {error ? <p className="text-[14px] text-destructive">{error}</p> : null}
        <Button loading={busy} disabled={code.length !== 6}>
          Continue
        </Button>
        <p className="text-center text-[14px] text-muted-foreground">
          Didn’t get it?{' '}
          {wait > 0 ? (
            `Resend in 0:${String(wait).padStart(2, '0')}`
          ) : (
            <button
              type="button"
              onClick={() => (onResend(), setWait(30))}
              className="font-medium text-rose-soft">
              Send again
            </button>
          )}
        </p>
      </form>
    </Dialog>
  );
}

export function SignInPage() {
  const { signIn } = useAuth();
  const toast = useToast();
  const [method, setMethod] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<null | 'login' | 'signup' | 'code' | 'verify'>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<null | { purpose: 'verify' | 'login' }>(null);
  const cleanEmail = email.trim().toLowerCase();
  const emailOk = /\S+@\S+\.\S+/.test(cleanEmail);

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  const login = (e?: FormEvent) => {
    e?.preventDefault();
    void run('login', async () => {
      try {
        signIn(await api.auth.login(cleanEmail, password));
      } catch (err) {
        if (err instanceof ApiError && err.code === 'email_unverified')
          return setPending({ purpose: 'verify' });
        throw err;
      }
    });
  };
  const signUp = () =>
    run('signup', async () => {
      await api.auth.register(cleanEmail, password);
      setPending({ purpose: 'verify' });
    });
  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    void run('code', async () => {
      await api.auth.sendCode(cleanEmail, 'login');
      setPending({ purpose: 'login' });
    });
  };
  const verify = (code: string) =>
    run('verify', async () => {
      const res = await api.auth.verifyCode(cleanEmail, code, pending!.purpose);
      setPending(null);
      signIn(res);
    });

  return (
    <AuthLayout>
      <p className="eyebrow">Sign in</p>
      <h1 className="mt-3 font-display text-[48px] leading-[52px]">
        Welcome
        <br />
        back.
      </h1>
      <p className="mt-3 text-[16px] text-muted-foreground">
        Pull up a chair. Log in, or join in under a minute.
      </p>

      <div className="mt-10 flex flex-col gap-4">
        <Tabs
          value={method}
          onChange={(m) => (setMethod(m), setError(null))}
          options={[
            { value: 'password', label: 'Password' },
            { value: 'code', label: 'Email code' },
          ]}
        />
        {method === 'password' ? (
          <form onSubmit={login} className="flex flex-col gap-3 animate-fade-in">
            <Input
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Link
              to="/forgot-password"
              className="self-end py-1 text-[14px] text-muted-foreground hover:text-foreground">
              Forgot password?
            </Link>
            <Button size="lg" loading={busy === 'login'} disabled={!emailOk || !password}>
              Log in
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={busy === 'signup'}
              disabled={!emailOk || password.length < 8 || busy !== null}
              onClick={signUp}>
              Create an account
            </Button>
            {email && password && password.length < 8 ? (
              <p className="text-center text-[13px] text-muted-foreground">
                New accounts need a password of at least 8 characters.
              </p>
            ) : null}
          </form>
        ) : (
          <form onSubmit={sendCode} className="flex flex-col gap-3 animate-fade-in">
            <Input
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <p className="px-1 text-[14px] text-muted-foreground">
              We’ll email you a 6-digit code. No password needed.
            </p>
            <Button size="lg" loading={busy === 'code'} disabled={!emailOk}>
              Send code
            </Button>
          </form>
        )}
        {error && !pending ? (
          <p className="text-center text-[14px] text-destructive">{error}</p>
        ) : null}
      </div>

      <CodeDialog
        open={pending !== null}
        email={cleanEmail}
        title="Check your email"
        busy={busy === 'verify'}
        error={pending ? error : null}
        onClose={() => setPending(null)}
        onSubmit={verify}
        onResend={() =>
          api.auth
            .sendCode(cleanEmail, pending?.purpose ?? 'verify')
            .then(() => toast({ title: 'Code sent' }))
            .catch((e: Error) =>
              toast({ title: 'Could not resend', body: e.message, tone: 'error' })
            )
        }
      />
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };
  const clean = email.trim().toLowerCase();
  return (
    <AuthLayout>
      <Link to="/sign-in" className="text-[14px] text-muted-foreground hover:text-foreground">
        ← Back to sign in
      </Link>
      <h1 className="mt-6 font-display text-[42px] leading-[46px]">
        {step === 'password' ? 'New password' : 'Reset password'}
      </h1>
      <p className="mt-3 text-[16px] text-muted-foreground">
        {step === 'password'
          ? 'Choose a new password for your account.'
          : 'Enter your email and we’ll send a six-digit code.'}
      </p>
      {step !== 'password' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api.auth.forgot(clean);
              setStep('code');
            });
          }}
          className="mt-8 flex flex-col gap-3">
          <Field label="Email">
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Button loading={busy && step === 'email'} disabled={!/\S+@\S+\.\S+/.test(clean)}>
            Send code
          </Button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api.auth.reset(token, password);
              toast({ title: 'Password updated', body: 'Log in with your new password.' });
              navigate('/sign-in');
            });
          }}
          className="mt-8 flex flex-col gap-3">
          <Field label="New password" hint="At least 8 characters">
            <Input
              type="password"
              autoComplete="new-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button loading={busy} disabled={password.length < 8}>
            Save password
          </Button>
        </form>
      )}
      {error && step !== 'code' ? (
        <p className="mt-3 text-[14px] text-destructive">{error}</p>
      ) : null}
      <CodeDialog
        open={step === 'code'}
        email={clean}
        title="Check your email"
        busy={busy}
        error={error}
        onClose={() => setStep('email')}
        onResend={() => void api.auth.forgot(clean)}
        onSubmit={(code) =>
          void run(async () => {
            setToken((await api.auth.verifyReset(clean, code)).resetToken);
            setStep('password');
          })
        }
      />
    </AuthLayout>
  );
}

/** After sign-up: "About you", then interests. */
export function OnboardingPage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<'about' | 'interests'>('about');
  const [form, setForm] = useState({ username: '', firstName: '', lastName: '' });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics, staleTime: Infinity });

  const about = useMutation({
    mutationFn: () => api.users.onboard({ ...form, phone: '', address: '', avatarUrl }),
    onSuccess: (u) => {
      setStep('interests');
      // stays on this page until interests are saved (setUser would leave onboarding)
      sessionStorage.setItem('tea.onboarded', JSON.stringify(u));
    },
    onError: (e: Error) => toast({ title: 'Could not save', body: e.message, tone: 'error' }),
  });
  const finish = useMutation({
    mutationFn: async (save: boolean) => {
      if (save) await api.users.setInterests(picked);
    },
    onSettled: () => {
      const saved = sessionStorage.getItem('tea.onboarded');
      sessionStorage.removeItem('tea.onboarded');
      if (saved) setUser(JSON.parse(saved));
    },
  });

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      setAvatarUrl((await api.upload(file)).url);
    } catch (e) {
      toast({ title: 'Could not upload', body: (e as Error).message, tone: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const valid = form.username.trim().length >= 3 && form.firstName.trim();

  return (
    <AuthLayout>
      <div className="mb-8 flex gap-1.5">
        <span className="h-[2px] w-10 rounded-full bg-rose" />
        <span
          className={cn('h-[2px] w-10 rounded-full', step === 'interests' ? 'bg-rose' : 'bg-input')}
        />
      </div>
      {step === 'about' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) about.mutate();
          }}
          className="flex flex-col gap-6 animate-fade-in">
          <div>
            <p className="eyebrow">Step 1 of 2</p>
            <h1 className="mt-3 font-display text-[42px] leading-[46px]">About you</h1>
            <p className="mt-2 text-[16px] text-muted-foreground">
              A few details so people know who they’re talking to.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="relative mx-auto flex size-24 items-center justify-center rounded-full bg-secondary">
            {uploading ? (
              <Spinner />
            ) : avatarUrl ? (
              <Avatar user={{ displayName: form.firstName || 'You', avatarUrl }} size="xl" />
            ) : (
              <Camera className="size-7 text-muted-foreground" strokeWidth={1.3} />
            )}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => void upload(e.target.files?.[0])}
          />
          <Input
            placeholder="Username"
            autoComplete="username"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s/g, '') })}
          />
          <div className="flex gap-3">
            <Input
              placeholder="First name"
              autoComplete="given-name"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <Input
              placeholder="Last name"
              autoComplete="family-name"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>
          <Button size="lg" loading={about.isPending} disabled={!valid || uploading}>
            Continue
          </Button>
          <p className="text-center text-[13px] text-muted-foreground">
            Signed in as {user?.email}
          </p>
        </form>
      ) : (
        <div className="flex flex-col gap-6 animate-fade-in">
          <div>
            <p className="eyebrow">Step 2 of 2</p>
            <h1 className="mt-3 font-display text-[42px] leading-[46px]">Your interests</h1>
            <p className="mt-2 text-[16px] text-muted-foreground">
              Choose at least 3. They shape your For You feed.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {topics.data?.map((t) => (
              <Chip
                key={t.id}
                active={picked.includes(t.id)}
                onClick={() =>
                  setPicked((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))
                }>
                {t.name}
              </Chip>
            ))}
          </div>
          <Button
            size="lg"
            loading={finish.isPending}
            disabled={picked.length < 3}
            onClick={() => finish.mutate(true)}>
            {picked.length < 3 ? `Choose ${3 - picked.length} more` : 'Continue'}
          </Button>
          <button
            onClick={() => finish.mutate(false)}
            className="text-[14px] text-muted-foreground hover:text-foreground">
            Skip for now
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
