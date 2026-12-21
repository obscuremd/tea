import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Clapperboard, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { FeedTab, Post } from '@contract/api-types';
import { StoriesRow } from '@/components/compose';
import { CommentsDialog, PostCard, PostSkeleton } from '@/components/post';
import { DiscoverAside, AppShell } from '@/components/shell';
import { Chip, EmptyState, Spinner, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { greeting } from '@/lib/format';

/** Loads the next page when the sentinel scrolls into view. */
export function useEndReached(onEnd: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && cb.current(), {
      rootMargin: '600px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function HomePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<FeedTab>('for-you');
  const topic = params.get('topic');
  const [commentsFor, setCommentsFor] = useState<Post | null>(null);
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics, staleTime: Infinity });
  const interests = useQuery({ queryKey: ['interests'], queryFn: api.users.interests });

  const feedTopic = tab === 'for-you' ? topic : null;
  const feed = useInfiniteQuery({
    queryKey: ['feed', tab, feedTopic],
    queryFn: ({ pageParam }) => api.posts.feed(tab, pageParam, feedTopic),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const posts = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const end = useEndReached(
    () => feed.hasNextPage && !feed.isFetchingNextPage && void feed.fetchNextPage()
  );

  const picked = new Set(interests.data ?? []);
  const chips = [
    ...(topics.data ?? []).filter((t) => picked.has(t.id)),
    ...(topics.data ?? []).filter((t) => !picked.has(t.id)),
  ].slice(0, 12);
  const setTopic = (slug: string | null) =>
    setParams(slug ? { topic: slug } : {}, { replace: true });

  return (
    <AppShell aside={<DiscoverAside />}>
      <div className="flex flex-col gap-7 px-5 pt-8 sm:px-8">
        <div className="animate-fade-in">
          <p className="eyebrow">{greeting()}</p>
          <h1 className="mt-2 font-display text-[44px] leading-[48px]">
            {user?.displayName.split(' ')[0]}
          </h1>
          <p className="mt-1 font-display text-[20px] italic text-muted-foreground">
            What’s the tea today?
          </p>
        </div>
        <StoriesRow />
        <Tabs
          value={tab}
          onChange={(t) => {
            setTab(t);
            setTopic(null);
          }}
          options={[
            { value: 'for-you', label: 'For you' },
            { value: 'friends', label: 'Following' },
            { value: 'shorts', label: 'Shorts' },
          ]}
        />
        {tab === 'for-you' && chips.length ? (
          <div className="-mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            <Chip active={!topic} onClick={() => setTopic(null)}>
              All
            </Chip>
            {chips.map((t) => (
              <Chip
                key={t.id}
                active={topic === t.slug}
                onClick={() => setTopic(topic === t.slug ? null : t.slug)}>
                {t.name}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      <div className="px-5 sm:px-8">
        {feed.isLoading ? (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        ) : posts.length ? (
          posts.map((p) => <PostCard key={p.id} post={p} onOpenComments={setCommentsFor} />)
        ) : tab === 'shorts' ? (
          <EmptyState
            icon={Clapperboard}
            title="No Shorts yet"
            body="Post a video of up to a minute and it shows up here."
          />
        ) : tab === 'friends' ? (
          <EmptyState
            icon={Sparkles}
            title="Quiet in here"
            body="Follow people from Discover and their posts fill this feed."
          />
        ) : (
          <EmptyState
            icon={Sparkles}
            title="Nothing here yet"
            body="Be the first to spill the tea."
          />
        )}
        <div ref={end} />
        {feed.isFetchingNextPage ? <Spinner className="mx-auto my-6" /> : null}
      </div>
      <CommentsDialog post={commentsFor} onClose={() => setCommentsFor(null)} />
    </AppShell>
  );
}
