import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Clock, Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Post } from '@contract/api-types';
import { CommentsDialog, PostCard } from '@/components/post';
import { AppShell } from '@/components/shell';
import { Avatar, Button, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';

function FollowButton({ id, initial }: { id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const qc = useQueryClient();
  return (
    <Button
      size="sm"
      variant={on ? 'secondary' : 'primary'}
      onClick={(e) => {
        e.preventDefault();
        const next = !on;
        setOn(next);
        api.users
          .follow(id, next)
          .then(() => qc.invalidateQueries({ queryKey: ['feed', 'friends'] }))
          .catch(() => setOn(!next));
      }}>
      {on ? 'Following' : 'Follow'}
    </Button>
  );
}

export function DiscoverPage() {
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [commentsFor, setCommentsFor] = useState<Post | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const results = useQuery({
    queryKey: ['search', q],
    queryFn: () => api.search(q),
    enabled: q.length > 0,
  });
  const recent = useQuery({ queryKey: ['search', 'recent'], queryFn: api.recentSearches });
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending });
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics, staleTime: Infinity });
  const people = useQuery({ queryKey: ['users', 'suggested'], queryFn: api.users.suggested });
  const featured = trending.data?.find((t) => t.thumbnailUrl);

  const pick = (term: string) => {
    setInput(term);
    setQ(term);
    api.rememberSearch(term).catch(() => undefined);
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-8 px-5 py-8 sm:px-8">
        <h1 className="font-display text-[40px] leading-none">Discover</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) pick(input.trim());
          }}
          className="flex h-12 items-center gap-3 rounded-full bg-card px-5 focus-within:ring-1 focus-within:ring-rose/60">
          <Search className="size-[18px] text-muted-foreground" strokeWidth={1.5} />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Find the tea: people, posts, topics"
            className="flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </form>

        {q ? (
          results.isLoading ? (
            <Spinner className="mx-auto" />
          ) : results.data && (results.data.users.length || results.data.posts.length) ? (
            <div className="flex flex-col gap-8">
              {results.data.users.length ? (
                <section className="flex flex-col gap-3">
                  <p className="eyebrow">People</p>
                  {results.data.users.map((u) => (
                    <Link
                      key={u.id}
                      to={`/u/${u.id}`}
                      className="flex items-center gap-3 rounded-2xl p-2 hover:bg-card">
                      <Avatar user={u} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{u.displayName}</span>
                        <span className="block truncate text-[14px] text-muted-foreground">
                          @{u.username}
                        </span>
                      </span>
                      <FollowButton id={u.id} initial={u.isFollowing} />
                    </Link>
                  ))}
                </section>
              ) : null}
              {results.data.posts.length ? (
                <section>
                  <p className="eyebrow">Posts</p>
                  {results.data.posts.map((p) => (
                    <PostCard key={p.id} post={p} onOpenComments={setCommentsFor} />
                  ))}
                </section>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={SearchX}
              title="No tea on that"
              body="Try another word, a name or a topic."
            />
          )
        ) : (
          <>
            {recent.data?.length ? (
              <div className="-mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
                {recent.data.map((t) => (
                  <button
                    key={t}
                    onClick={() => pick(t)}
                    className="flex h-9 shrink-0 items-center gap-2 rounded-full bg-secondary px-4 text-[14px] text-foreground/85 hover:bg-input">
                    <Clock className="size-3.5 text-muted-foreground" strokeWidth={1.5} /> {t}
                  </button>
                ))}
              </div>
            ) : null}

            {featured ? (
              <button
                onClick={() => pick(featured.title)}
                className="relative h-[300px] overflow-hidden rounded-3xl bg-card text-left">
                <img
                  src={featured.thumbnailUrl!}
                  alt=""
                  className="absolute inset-0 size-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/20 to-black/80" />
                <div className="relative flex h-full flex-col justify-between p-6">
                  <span className="self-start rounded-full bg-black/40 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur">
                    Trending now
                  </span>
                  <span>
                    <span className="block font-display text-[36px] leading-10 text-white">
                      {featured.title}
                    </span>
                    <span className="text-[14px] text-white/75">{featured.subtitle}</span>
                  </span>
                </div>
              </button>
            ) : null}

            {trending.data?.length ? (
              <section className="flex flex-col">
                <h2 className="mb-2 font-display text-[28px]">Most talked about</h2>
                {trending.data.map((t, i) => (
                  <button
                    key={t.id}
                    onClick={() => pick(t.title)}
                    className="flex items-center gap-5 border-b border-border py-4 text-left">
                    <span className="w-6 font-display text-[28px] text-muted-foreground">
                      {i + 1}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[16.5px] font-medium">{t.title}</span>
                      <span className="text-[14px] text-muted-foreground">{t.subtitle}</span>
                    </span>
                    <ArrowUpRight className="size-4 text-muted-foreground" strokeWidth={1.5} />
                  </button>
                ))}
              </section>
            ) : null}

            <section className="flex flex-col gap-4">
              <h2 className="font-display text-[28px]">Topics</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {topics.data?.slice(0, 12).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => navigate(`/?topic=${t.slug}`)}
                    className="group relative flex h-[92px] items-end overflow-hidden rounded-2xl bg-card p-4 text-left transition hover:bg-secondary">
                    <span className="absolute -right-6 -top-6 size-20 rounded-full bg-brand opacity-0 blur-2xl transition group-hover:opacity-40" />
                    <span className="relative font-display text-[22px]">{t.name}</span>
                    <ArrowUpRight
                      className="absolute right-3 top-3 size-4 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
            </section>

            {people.data?.length ? (
              <section className="flex flex-col gap-4">
                <h2 className="font-display text-[28px]">People to follow</h2>
                <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {people.data.map((u) => (
                    <Link
                      key={u.id}
                      to={`/u/${u.id}`}
                      className="flex w-[160px] shrink-0 flex-col items-center gap-3 rounded-3xl bg-card p-5 text-center">
                      <Avatar user={u} size="lg" />
                      <span className="w-full">
                        <span className="block truncate font-medium">{u.displayName}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">
                          @{u.username}
                        </span>
                      </span>
                      <FollowButton id={u.id} initial={u.isFollowing} />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
      <CommentsDialog post={commentsFor} onClose={() => setCommentsFor(null)} />
    </AppShell>
  );
}

export { FollowButton };
