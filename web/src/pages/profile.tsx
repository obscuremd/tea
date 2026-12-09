import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Camera, Globe, MapPin, MessageCircle, Settings } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Post } from '@contract/api-types';
import { CommentsDialog, PostCard, PostSkeleton } from '@/components/post';
import { AppShell, DiscoverAside } from '@/components/shell';
import { Avatar, Button, EmptyState, IconButton, Spinner, Tabs, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { count } from '@/lib/format';
import { useEndReached } from './home';

type Tab = 'posts' | 'tagged' | 'wishlist';

/** /me and /u/:id: cover dissolving into the page, serif name, stats between hairlines, tabs. */
export function ProfilePage() {
  const params = useParams();
  const { user: me, setUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const id = params.id ?? 'me';
  const isMe = id === 'me' || id === me?.id;
  const [tab, setTab] = useState<Tab>('posts');
  const [commentsFor, setCommentsFor] = useState<Post | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);

  const user = useQuery({
    queryKey: ['user', isMe ? 'me' : id],
    queryFn: () => api.users.get(isMe ? 'me' : id),
  });
  const u = user.data;
  const posts = useInfiniteQuery({
    queryKey: ['user-posts', u?.id, tab],
    queryFn: ({ pageParam }) => api.users.posts(u!.id, tab, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled: !!u,
  });
  const items = posts.data?.pages.flatMap((p) => p.items) ?? [];
  const end = useEndReached(
    () => posts.hasNextPage && !posts.isFetchingNextPage && void posts.fetchNextPage()
  );

  const follow = useMutation({
    mutationFn: () => api.users.follow(u!.id, !u!.isFollowing),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['user', id] }),
  });
  const message = useMutation({
    mutationFn: () => api.chat.open(u!.id),
    onSuccess: (c) => navigate(`/messages/${c.id}`),
    onError: (e: Error) =>
      toast({ title: 'Could not open the chat', body: e.message, tone: 'error' }),
  });
  const changeImage = useMutation({
    mutationFn: async ({ file, field }: { file: File; field: 'avatarUrl' | 'coverUrl' }) =>
      api.users.update({ [field]: (await api.upload(file)).url }),
    onSuccess: (updated) => {
      setUser(updated);
      void qc.invalidateQueries({ queryKey: ['user', 'me'] });
    },
    onError: (e: Error) => toast({ title: 'Could not update', body: e.message, tone: 'error' }),
  });

  if (user.isLoading) {
    return (
      <AppShell>
        <Spinner className="mx-auto mt-24" />
      </AppShell>
    );
  }
  if (!u) {
    return (
      <AppShell>
        <EmptyState title="This account doesn’t exist" body="It may have been deleted." />
      </AppShell>
    );
  }

  return (
    <AppShell aside={<DiscoverAside />}>
      <div className="relative h-48 overflow-hidden bg-card sm:h-56">
        {u.coverUrl ? (
          <img
            src={u.coverUrl}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-85"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(70%_80%_at_20%_20%,rgba(214,73,117,0.35),transparent),radial-gradient(60%_70%_at_85%_60%,rgba(74,83,169,0.35),transparent)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/40 to-background" />
        {isMe ? (
          <IconButton
            icon={Camera}
            label="Change cover"
            onClick={() => coverInput.current?.click()}
            className="absolute right-4 top-4 bg-black/35 hover:bg-black/50"
          />
        ) : null}
      </div>
      <div className="-mt-14 flex flex-col gap-5 px-5 sm:px-8">
        <div className="flex items-end justify-between">
          <button
            disabled={!isMe}
            onClick={() => avatarInput.current?.click()}
            className="relative rounded-full bg-background p-1"
            aria-label={isMe ? 'Change photo' : undefined}>
            <Avatar user={u} size="xl" />
            {changeImage.isPending ? <Spinner className="absolute inset-0 m-auto" /> : null}
          </button>
          <div className="flex gap-2 pb-2">
            {isMe ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => navigate('/settings')}>
                  Edit profile
                </Button>
                <IconButton
                  icon={Settings}
                  label="Settings"
                  onClick={() => navigate('/settings')}
                  className="bg-secondary"
                />
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant={u.isFollowing ? 'secondary' : 'primary'}
                  loading={follow.isPending}
                  onClick={() => follow.mutate()}>
                  {u.isFollowing ? 'Following' : 'Follow'}
                </Button>
                <IconButton
                  icon={MessageCircle}
                  label="Message"
                  onClick={() => message.mutate()}
                  className="bg-secondary"
                />
              </>
            )}
          </div>
        </div>
        <input
          ref={coverInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) =>
            e.target.files?.[0] &&
            changeImage.mutate({ file: e.target.files[0], field: 'coverUrl' })
          }
        />
        <input
          ref={avatarInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) =>
            e.target.files?.[0] &&
            changeImage.mutate({ file: e.target.files[0], field: 'avatarUrl' })
          }
        />

        <div className="animate-fade-in">
          <h1 className="font-display text-[34px] leading-10">{u.displayName}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-muted-foreground">
            @{u.username}
            {u.isVerified ? (
              <BadgeCheck className="size-4 text-rose-soft" strokeWidth={1.75} />
            ) : null}
            <Link
              to={isMe ? '/rewards' : '#'}
              className="rounded-full bg-secondary px-3 py-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-foreground/80">
              {u.rank}
            </Link>
          </p>
        </div>
        {u.bio ? (
          <p className="whitespace-pre-line text-[15.5px] leading-6 text-foreground/90">{u.bio}</p>
        ) : null}
        {u.location || u.website ? (
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            {u.location ? (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="size-3.5" strokeWidth={1.5} /> {u.location}
              </span>
            ) : null}
            {u.website ? (
              <a
                href={`https://${u.website}`}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-1.5 text-rose-soft">
                <Globe className="size-3.5" strokeWidth={1.5} /> {u.website}
              </a>
            ) : null}
          </div>
        ) : null}
        <div className="grid grid-cols-3 border-y border-border py-4 text-center">
          {[
            [u.postsCount, 'Posts'],
            [u.followersCount, 'Followers'],
            [u.followingCount, 'Following'],
          ].map(([n, label], i) => (
            <div key={label} className={i ? 'border-l border-border' : ''}>
              <p className="font-display text-[28px] leading-8">{count(Number(n))}</p>
              <p className="eyebrow mt-1 text-[10.5px]">{label}</p>
            </div>
          ))}
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'posts', label: 'Posts' },
            { value: 'tagged', label: 'Tagged' },
            ...(isMe ? [{ value: 'wishlist' as const, label: 'Saved' }] : []),
          ]}
        />
      </div>
      <div className="px-5 sm:px-8">
        {posts.isLoading ? (
          <PostSkeleton />
        ) : items.length ? (
          items.map((p) => <PostCard key={p.id} post={p} onOpenComments={setCommentsFor} />)
        ) : (
          <EmptyState
            title={
              tab === 'wishlist'
                ? 'Nothing saved'
                : tab === 'tagged'
                  ? 'No tags yet'
                  : 'No posts yet'
            }
            body={
              tab === 'wishlist'
                ? 'Tap the bookmark on any post to keep it here.'
                : isMe
                  ? 'Your posts will live here.'
                  : undefined
            }
          />
        )}
        <div ref={end} />
      </div>
      <CommentsDialog post={commentsFor} onClose={() => setCommentsFor(null)} />
    </AppShell>
  );
}
