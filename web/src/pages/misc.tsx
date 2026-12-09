import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AtSign,
  Bell,
  Heart,
  MessageCircle,
  Reply,
  Sparkles,
  Trophy,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { AppNotification, NotificationType, User } from '@contract/api-types';
import { Wordmark } from '@/components/brand';
import { CommentsThread, PostCard } from '@/components/post';
import { AppShell } from '@/components/shell';
import {
  Avatar,
  Button,
  Chip,
  EmptyState,
  Field,
  Input,
  Spinner,
  Textarea,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { ago } from '@/lib/format';

const ICONS: Record<NotificationType, LucideIcon> = {
  like: Heart,
  comment: MessageCircle,
  reply: Reply,
  follow: UserPlus,
  points: Sparkles,
  badge: Trophy,
};

function period(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const days = Math.floor(
    (today.setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000
  );
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? 'This week' : 'Earlier';
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['notifications'], queryFn: () => api.notifications.list() });
  useEffect(() => {
    api.notifications
      .readAll()
      .then(() => qc.invalidateQueries({ queryKey: ['notifications', 'unread'] }))
      .catch(() => undefined);
  }, [qc, list.data]);

  const groups: { title: string; items: AppNotification[] }[] = [];
  for (const n of list.data?.items ?? []) {
    const t = period(n.createdAt);
    const g =
      groups.find((x) => x.title === t) ??
      (groups.push({ title: t, items: [] }), groups[groups.length - 1]!);
    g.items.push(n);
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-6 px-5 py-8 sm:px-8">
        <h1 className="font-display text-[40px] leading-none">Activity</h1>
        {list.isLoading ? (
          <Spinner className="mx-auto" />
        ) : groups.length ? (
          groups.map((g) => (
            <section key={g.title} className="flex flex-col">
              <p className="eyebrow mb-2">{g.title}</p>
              {g.items.map((n) => {
                const Icon = ICONS[n.type];
                const to = n.postId ? `/p/${n.postId}` : n.actor ? `/u/${n.actor.id}` : '/rewards';
                return (
                  <Link
                    key={n.id}
                    to={to}
                    className="relative flex items-center gap-4 border-b border-border py-4">
                    {!n.read ? (
                      <span className="absolute -left-3 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-rose" />
                    ) : null}
                    <span className="relative">
                      {n.actor ? (
                        <Avatar user={n.actor} size="md" />
                      ) : (
                        <span className="flex size-11 items-center justify-center rounded-full bg-secondary">
                          <Icon className="size-5" strokeWidth={1.5} />
                        </span>
                      )}
                      {n.actor ? (
                        <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full border-2 border-background bg-secondary">
                          <Icon className="size-2.5" strokeWidth={2} />
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1 text-[15px] leading-6">
                      <span className="font-medium">{n.title}</span>{' '}
                      <span className="text-foreground/80">
                        {n.body.charAt(0).toLowerCase() + n.body.slice(1)}
                      </span>
                      <span className="block text-[13px] text-muted-foreground">
                        {ago(n.createdAt)}
                      </span>
                    </span>
                    {n.thumbnailUrl ? (
                      <img
                        src={n.thumbnailUrl}
                        alt=""
                        className="size-12 rounded-lg object-cover"
                      />
                    ) : null}
                  </Link>
                );
              })}
            </section>
          ))
        ) : (
          <EmptyState
            icon={Bell}
            title="All quiet"
            body="Likes, replies and follows show up here."
          />
        )}
      </div>
    </AppShell>
  );
}

/** /p/:id: one post with its comments. Public, so shared links work for anyone. */
export function PostPage() {
  const { id } = useParams();
  const { status } = useAuth();
  const post = useQuery({ queryKey: ['post', id], queryFn: () => api.posts.get(id!) });
  const body = post.isLoading ? (
    <Spinner className="mx-auto mt-16" />
  ) : post.data ? (
    <div className="flex flex-col gap-6 px-5 pb-10 sm:px-8">
      <PostCard post={post.data} />
      <h2 className="font-display text-[26px]">Comments</h2>
      <CommentsThread post={post.data} />
    </div>
  ) : (
    <EmptyState title="This post was deleted" body="It may have been removed by its author." />
  );
  if (status === 'signedIn') return <AppShell>{body}</AppShell>;
  return (
    <div className="mx-auto max-w-2xl">
      <header className="flex items-center justify-between px-5 py-5">
        <Link to="/">
          <Wordmark size={26} />
        </Link>
        <Link to="/sign-in">
          <Button size="sm">Join Tea</Button>
        </Link>
      </header>
      {body}
    </div>
  );
}

export function RewardsPage() {
  const rewards = useQuery({ queryKey: ['rewards'], queryFn: api.rewards });
  const r = rewards.data;
  const progress = r?.nextRankPoints ? Math.min(1, r.points / r.nextRankPoints) : 1;
  return (
    <AppShell>
      <div className="flex flex-col gap-8 px-5 py-8 sm:px-8">
        <h1 className="font-display text-[40px] leading-none">Rewards</h1>
        {!r ? (
          <Spinner className="mx-auto" />
        ) : (
          <>
            <div className="flex flex-col items-center gap-2 py-4">
              <p className="font-display text-[72px] leading-none">{r.points}</p>
              <p className="eyebrow">Points</p>
              <span className="mt-2 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em]">
                {r.rank}
              </span>
            </div>
            {r.nextRank ? (
              <div>
                <div className="flex justify-between text-[14px]">
                  <span className="eyebrow">Next: {r.nextRank}</span>
                  <span className="text-muted-foreground">
                    {r.nextRankPoints! - r.points} points to go
                  </span>
                </div>
                <div className="mt-3 h-[3px] rounded-full bg-input">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${progress * 100}%` }}
                  />
                </div>
              </div>
            ) : null}
            <p className="text-[15px] text-muted-foreground">Post +5 · Comment +1 · Like +1</p>
            <div className="flex flex-col gap-3">
              {r.badges.map((b) => (
                <div
                  key={b.rank}
                  className={cn(
                    'flex items-center gap-4 rounded-3xl p-5',
                    b.rank === r.rank ? 'border border-rose/50 bg-card' : 'bg-card/60'
                  )}>
                  <Trophy
                    className={cn(
                      'size-6',
                      b.achieved ? 'text-rose-soft' : 'text-muted-foreground'
                    )}
                    strokeWidth={1.3}
                  />
                  <div className="flex-1">
                    <p
                      className={cn(
                        'font-display text-[24px]',
                        !b.achieved && 'text-muted-foreground'
                      )}>
                      {b.rank}
                    </p>
                    <p className="text-[14px] text-muted-foreground">
                      {b.pointsRequired.toLocaleString()} points · ₦{b.payPerPost.toLocaleString()}{' '}
                      per post
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

export function SettingsPage() {
  const { user, setUser, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState(() => ({
    displayName: user?.displayName ?? '',
    username: user?.username ?? '',
    bio: user?.bio ?? '',
    location: user?.location ?? '',
    website: user?.website ?? '',
  }));
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics, staleTime: Infinity });
  const interests = useQuery({ queryKey: ['interests'], queryFn: api.users.interests });
  const [picked, setPicked] = useState<number[] | null>(null);
  const chosen = picked ?? interests.data ?? [];

  const save = useMutation({
    mutationFn: () => api.users.update(form),
    onSuccess: (u: User) => {
      setUser(u);
      void qc.invalidateQueries({ queryKey: ['user'] });
      toast({ title: 'Profile saved' });
    },
    onError: (e: Error) => toast({ title: 'Could not save', body: e.message, tone: 'error' }),
  });
  const saveInterests = useMutation({
    mutationFn: () => api.users.setInterests(chosen),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['interests'] });
      toast({ title: 'Interests saved', body: 'Your For You feed will follow them.' });
    },
  });
  const remove = useMutation({
    mutationFn: api.users.remove,
    onSuccess: async () => {
      await signOut();
      navigate('/sign-in');
    },
  });

  return (
    <AppShell>
      <div className="flex flex-col gap-10 px-5 py-8 sm:px-8">
        <h1 className="font-display text-[40px] leading-none">Settings</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="flex flex-col gap-5">
          <p className="eyebrow">Profile</p>
          <Field label="Name">
            <Input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </Field>
          <Field label="Username">
            <Input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s/g, '') })}
            />
          </Field>
          <Field label="Bio">
            <Textarea
              rows={3}
              maxLength={300}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Location">
              <Input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </Field>
            <Field label="Website">
              <Input
                value={form.website}
                placeholder="yoursite.com"
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </Field>
          </div>
          <Button loading={save.isPending} className="self-start">
            Save changes
          </Button>
        </form>

        <section className="flex flex-col gap-4">
          <p className="eyebrow">Interests</p>
          <div className="flex flex-wrap gap-2">
            {topics.data?.map((t) => (
              <Chip
                key={t.id}
                active={chosen.includes(t.id)}
                onClick={() =>
                  setPicked(
                    chosen.includes(t.id) ? chosen.filter((x) => x !== t.id) : [...chosen, t.id]
                  )
                }>
                {t.name}
              </Chip>
            ))}
          </div>
          <Button
            variant="secondary"
            loading={saveInterests.isPending}
            disabled={picked === null}
            onClick={() => saveInterests.mutate()}
            className="self-start">
            Save interests
          </Button>
        </section>

        <section className="flex flex-col gap-3">
          <p className="eyebrow">Account</p>
          <div className="flex items-center gap-3 rounded-2xl bg-card p-4">
            <AtSign className="size-5 text-muted-foreground" strokeWidth={1.5} />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{user?.email}</span>
              <span className="text-[13px] text-muted-foreground">
                Sign-in codes and password resets go here.
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/rewards">
              <Button variant="secondary" icon={Trophy}>
                Rewards
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => void signOut()}>
              Log out
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                window.confirm(
                  'Delete your account? This removes your profile, posts and messages for good.'
                ) && remove.mutate()
              }>
              Delete account
            </Button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Wordmark size={30} />
      <p className="font-display text-[34px]">No tea here.</p>
      <p className="text-muted-foreground">This page doesn’t exist.</p>
      <Link to="/">
        <Button>Go home</Button>
      </Link>
    </div>
  );
}
