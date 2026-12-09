import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Bookmark,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Comment, Post } from '@contract/api-types';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { ago, count } from '@/lib/format';
import { Avatar, Button, Dialog, Spinner, useToast } from './ui';

/** Optimistic on/off with a count (likes, saves): flips at once, rolls back if the API fails. */
function useToggle(
  initial: boolean,
  initialCount: number,
  commit: (on: boolean) => Promise<unknown>
) {
  const [on, setOn] = useState(initial);
  const [n, setN] = useState(initialCount);
  const toggle = () => {
    const next = !on;
    setOn(next);
    setN((c) => c + (next ? 1 : -1));
    commit(next).catch(() => {
      setOn(!next);
      setN((c) => c + (next ? -1 : 1));
    });
  };
  return { on, n, toggle };
}

export const postUrl = (id: string) => `${window.location.origin}/p/${id}`;

function Media({ post }: { post: Post }) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const first = post.media[0];
  if (!first) return null;
  if (first.type === 'video') {
    return (
      <div className="overflow-hidden rounded-2xl bg-card">
        <video
          src={first.url}
          poster={first.thumbnailUrl ?? undefined}
          controls
          playsInline
          preload="metadata"
          onPlay={() => api.posts.view(post.id).catch(() => undefined)}
          className="max-h-[78vh] w-full bg-black object-contain"
        />
      </div>
    );
  }
  return (
    <div className="relative">
      <div
        ref={strip}
        onScroll={(e) =>
          setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))
        }
        className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl bg-card [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {post.media.map((m) => (
          <img
            key={m.id}
            src={m.url}
            alt=""
            loading="lazy"
            className="w-full shrink-0 snap-center object-cover"
            style={{
              aspectRatio: m.width && m.height ? Math.max(0.8, m.width / m.height) : 0.8,
              maxHeight: '78vh',
            }}
          />
        ))}
      </div>
      {post.media.length > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {post.media.map((m, i) => (
            <span
              key={m.id}
              className={cn(
                'h-[3px] rounded-full transition-all',
                i === index ? 'w-5 bg-white' : 'w-2 bg-white/45'
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PostCard({
  post,
  onOpenComments,
}: {
  post: Post;
  onOpenComments?: (post: Post) => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const like = useToggle(post.likedByMe, post.likesCount, (on) => api.posts.like(post.id, on));
  const save = useToggle(post.savedByMe, 0, (on) => api.posts.save(post.id, on));
  const mine = user?.id === post.author.id;

  const remove = useMutation({
    mutationFn: () => api.posts.remove(post.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['user-posts'] });
      toast({ title: 'Post deleted' });
    },
    onError: (e: Error) => toast({ title: 'Could not delete', body: e.message, tone: 'error' }),
  });

  const share = async () => {
    await navigator.clipboard?.writeText(postUrl(post.id)).catch(() => undefined);
    api.posts.share(post.id).catch(() => undefined);
    toast({ title: 'Link copied', body: 'Paste it anywhere to share the tea.' });
  };

  return (
    <article className="flex flex-col gap-4 border-b border-border py-6 animate-fade-in">
      <header className="flex items-center gap-3">
        <Link to={`/u/${post.author.id}`} className="shrink-0">
          <Avatar user={post.author} size="md" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/u/${post.author.id}`} className="flex items-center gap-1.5">
            <span className="truncate text-[15.5px] font-medium">{post.author.displayName}</span>
            {post.author.isVerified ? (
              <BadgeCheck className="size-4 shrink-0 text-rose-soft" strokeWidth={1.75} />
            ) : null}
          </Link>
          <p className="flex items-center gap-1 truncate text-[13.5px] text-muted-foreground">
            {post.location ? (
              <>
                <MapPin className="size-3.5" strokeWidth={1.5} />
                {post.location}
              </>
            ) : (
              post.author.username && `@${post.author.username}`
            )}
            <span>·</span>
            <time dateTime={post.createdAt}>{ago(post.createdAt)}</time>
          </p>
        </div>
        <div className="relative">
          <button
            aria-label="More"
            onClick={() => setMenu((m) => !m)}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary">
            <MoreHorizontal className="size-5" strokeWidth={1.5} />
          </button>
          {menu ? (
            <div
              onMouseLeave={() => setMenu(false)}
              className="absolute right-0 top-10 z-20 w-48 rounded-2xl border border-white/[0.06] bg-popover p-1.5 shadow-2xl animate-fade-in">
              <button
                onClick={() => (setMenu(false), void share())}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] hover:bg-secondary">
                <Link2 className="size-4" strokeWidth={1.5} /> Copy link
              </button>
              {mine ? (
                <button
                  onClick={() => (setMenu(false), remove.mutate())}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] text-destructive hover:bg-secondary">
                  <Trash2 className="size-4" strokeWidth={1.5} /> Delete post
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <Media post={post} />

      <div className="-ml-2 flex items-center">
        <button
          onClick={like.toggle}
          aria-pressed={like.on}
          aria-label={like.on ? 'Unlike' : 'Like'}
          className="flex h-10 items-center gap-1.5 rounded-full px-2 transition hover:bg-secondary active:scale-95">
          <Heart
            className={cn('size-[22px] transition', like.on && 'scale-110 fill-rose text-rose')}
            strokeWidth={1.5}
          />
          {like.n > 0 ? (
            <span className="text-[14px] text-foreground/80">{count(like.n)}</span>
          ) : null}
        </button>
        <button
          onClick={() => (onOpenComments ? onOpenComments(post) : navigate(`/p/${post.id}`))}
          aria-label="Comments"
          className="flex h-10 items-center gap-1.5 rounded-full px-2 transition hover:bg-secondary">
          <MessageCircle className="size-[21px]" strokeWidth={1.5} />
          {post.commentsCount > 0 ? (
            <span className="text-[14px] text-foreground/80">{count(post.commentsCount)}</span>
          ) : null}
        </button>
        <button
          onClick={share}
          aria-label="Share"
          className="flex h-10 items-center rounded-full px-2 transition hover:bg-secondary">
          <Send className="size-[20px]" strokeWidth={1.5} />
        </button>
        <button
          onClick={save.toggle}
          aria-pressed={save.on}
          aria-label={save.on ? 'Unsave' : 'Save'}
          className="ml-auto flex h-10 items-center rounded-full px-2 transition hover:bg-secondary">
          <Bookmark className={cn('size-[21px]', save.on && 'fill-foreground')} strokeWidth={1.5} />
        </button>
      </div>

      {post.caption ? (
        <p
          className={cn(
            'whitespace-pre-line text-foreground/95',
            post.media.length
              ? 'text-[15.5px] leading-6'
              : 'font-display text-[24px] leading-[31px]'
          )}>
          {post.caption}
        </p>
      ) : null}

      {post.topics.length ? (
        <div className="flex flex-wrap gap-2">
          {post.topics.map((t) => (
            <Link
              key={t.id}
              to={`/?topic=${t.slug}`}
              className="inline-flex h-7 items-center rounded-full bg-secondary px-3 text-[13px] text-foreground/80 hover:bg-input">
              {t.name}
            </Link>
          ))}
        </div>
      ) : null}
    </article>
  );
}

export function PostSkeleton() {
  return (
    <div className="flex flex-col gap-4 border-b border-border py-6">
      <div className="flex items-center gap-3">
        <div className="skeleton size-11 rounded-full" />
        <div className="flex flex-col gap-2">
          <div className="skeleton h-3 w-32" />
          <div className="skeleton h-3 w-20" />
        </div>
      </div>
      <div className="skeleton aspect-[4/5] w-full rounded-2xl" />
      <div className="skeleton h-3 w-2/3" />
    </div>
  );
}

// ---------- comments ----------

function CommentRow({ comment, onReply }: { comment: Comment; onReply: (c: Comment) => void }) {
  const like = useToggle(comment.likedByMe, comment.likesCount, (on) =>
    api.posts.likeComment(comment.id, on)
  );
  const [open, setOpen] = useState(false);
  const replies = useQuery({
    queryKey: ['replies', comment.id],
    queryFn: () => api.posts.replies(comment.id),
    enabled: open,
  });
  return (
    <div className="flex gap-3">
      <Link to={`/u/${comment.author.id}`}>
        <Avatar user={comment.author} size="sm" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[14px]">
          <Link to={`/u/${comment.author.id}`} className="font-medium">
            {comment.author.displayName}
          </Link>{' '}
          <span className="text-muted-foreground">{ago(comment.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-line text-[15px] leading-6 text-foreground/90">
          {comment.body}
        </p>
        <div className="mt-1 flex items-center gap-4 text-[13px] text-muted-foreground">
          <button
            onClick={like.toggle}
            className={cn(
              'flex items-center gap-1 hover:text-foreground',
              like.on && 'text-rose-soft'
            )}>
            <Heart className={cn('size-3.5', like.on && 'fill-rose text-rose')} strokeWidth={1.6} />
            {like.n > 0 ? count(like.n) : 'Like'}
          </button>
          <button onClick={() => onReply(comment)} className="hover:text-foreground">
            Reply
          </button>
          {comment.repliesCount > 0 && !comment.parentId ? (
            <button onClick={() => setOpen((o) => !o)} className="hover:text-foreground">
              {open
                ? 'Hide replies'
                : `View ${comment.repliesCount} ${comment.repliesCount === 1 ? 'reply' : 'replies'}`}
            </button>
          ) : null}
        </div>
        {open ? (
          <div className="mt-3 flex flex-col gap-4">
            {replies.isLoading ? (
              <Spinner />
            ) : (
              replies.data?.map((r) => <CommentRow key={r.id} comment={r} onReply={onReply} />)
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function CommentsThread({ post }: { post: Post }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const comments = useQuery({
    queryKey: ['comments', post.id],
    queryFn: () => api.posts.comments(post.id),
  });

  useEffect(() => {
    if (replyTo) input.current?.focus();
  }, [replyTo]);

  const add = useMutation({
    mutationFn: () =>
      api.posts.comment(post.id, body.trim(), replyTo?.parentId ?? replyTo?.id ?? null),
    onSuccess: (c) => {
      setBody('');
      setReplyTo(null);
      void qc.invalidateQueries({ queryKey: ['comments', post.id] });
      if (c.parentId) void qc.invalidateQueries({ queryKey: ['replies', c.parentId] });
      void qc.invalidateQueries({ queryKey: ['feed'] });
    },
    onError: (e: Error) => toast({ title: 'Could not comment', body: e.message, tone: 'error' }),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-5">
        {comments.isLoading ? (
          <Spinner className="mx-auto" />
        ) : comments.data?.items.length ? (
          comments.data.items.map((c) => <CommentRow key={c.id} comment={c} onReply={setReplyTo} />)
        ) : (
          <p className="py-6 text-center text-[15px] text-muted-foreground">
            No comments yet. Start the conversation.
          </p>
        )}
      </div>
      {user ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate();
          }}
          className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-popover pt-4">
          {replyTo ? (
            <p className="text-[13px] text-muted-foreground">
              Replying to <span className="text-foreground">@{replyTo.author.username}</span>{' '}
              <button type="button" onClick={() => setReplyTo(null)} className="text-rose-soft">
                cancel
              </button>
            </p>
          ) : null}
          <div className="flex items-center gap-3">
            <Avatar user={user} size="sm" />
            <input
              ref={input}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={replyTo ? 'Write a reply' : 'Add a comment'}
              maxLength={1000}
              className="h-11 flex-1 rounded-full bg-secondary px-4 text-[15px] outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-rose/60"
            />
            <Button size="sm" loading={add.isPending} disabled={!body.trim()}>
              Post
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

export function CommentsDialog({ post, onClose }: { post: Post | null; onClose: () => void }) {
  return (
    <Dialog open={post !== null} onClose={onClose} wide>
      {post ? (
        <div className="flex flex-col gap-5">
          <h2 className="font-display text-[28px]">Comments</h2>
          <CommentsThread post={post} />
        </div>
      ) : null}
    </Dialog>
  );
}
