import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, CheckCheck, ChevronLeft, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Message, Page } from '@contract/api-types';
import { AppShell } from '@/components/shell';
import { Avatar, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { ago, clock, isOnline } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';

function ConversationList({ activeId }: { activeId?: string }) {
  const conversations = useQuery({ queryKey: ['conversations'], queryFn: api.chat.list });
  return (
    <div className="flex flex-col">
      <h1 className="px-5 pb-4 pt-8 font-display text-[40px] leading-none sm:px-6">Messages</h1>
      {conversations.isLoading ? (
        <Spinner className="mx-auto my-8" />
      ) : conversations.data?.length ? (
        conversations.data.map((c) => {
          const unread = c.unreadCount > 0;
          return (
            <Link
              key={c.id}
              to={`/messages/${c.id}`}
              className={cn(
                'flex items-center gap-3 px-5 py-3.5 transition hover:bg-card sm:px-6',
                activeId === c.id && 'bg-card'
              )}>
              <span className="relative">
                <Avatar user={c.otherUser} size="lg" />
                {isOnline(c.lastSeenAt) ? (
                  <span className="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-background bg-success" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn('truncate text-[16px]', unread && 'font-medium')}>
                    {c.otherUser.displayName}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-[13px]',
                      unread ? 'text-rose-soft' : 'text-muted-foreground'
                    )}>
                    {ago(c.updatedAt)}
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'truncate text-[14.5px]',
                      unread ? 'text-foreground' : 'text-muted-foreground'
                    )}>
                    {c.lastMessage ?? 'Say hello'}
                  </span>
                  {unread ? (
                    <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose px-1.5 text-[11px] font-semibold text-white">
                      {c.unreadCount}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          );
        })
      ) : (
        <EmptyState
          icon={MessageCircle}
          title="No chats yet"
          body="Open someone’s profile and tap Message to start one."
        />
      )}
    </div>
  );
}

function Thread({ id }: { id: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  const conv = useQuery({ queryKey: ['conversation', id], queryFn: () => api.chat.get(id) });
  const messages = useQuery({ queryKey: ['messages', id], queryFn: () => api.chat.messages(id) });
  const key = ['messages', id];

  const append = (m: Message) =>
    qc.setQueryData<Page<Message>>(key, (old) =>
      old?.items.some((x) => x.id === m.id)
        ? old
        : { items: [...(old?.items ?? []), m], nextCursor: old?.nextCursor ?? null }
    );

  useEffect(() => {
    api.chat
      .read(id)
      .then(() => qc.invalidateQueries({ queryKey: ['conversations'] }))
      .catch(() => undefined);
  }, [id, qc]);
  // braces matter: newer browsers return a Promise from scrollIntoView, and an effect may only return a cleanup
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.data?.items.length]);

  useRealtime('message:new', (m) => {
    if (m.conversationId !== id) return;
    append(m);
    if (m.senderId !== user?.id) api.chat.read(id).catch(() => undefined);
  });
  useRealtime('conversation:read', ({ conversationId, readerId, readAt }) => {
    if (conversationId !== id || readerId === user?.id) return;
    qc.setQueryData<Page<Message>>(key, (old) =>
      old
        ? {
            ...old,
            items: old.items.map((m) =>
              m.senderId === user?.id && !m.readAt ? { ...m, readAt } : m
            ),
          }
        : old
    );
  });

  const send = useMutation({
    mutationFn: (body: string) => api.chat.send(id, body),
    onSuccess: (m) => {
      append(m);
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
  const submit = () => {
    const body = text.trim();
    if (!body || send.isPending) return;
    setText('');
    send.mutate(body);
  };

  const other = conv.data?.otherUser;
  const items = messages.data?.items ?? [];
  const online = isOnline(conv.data?.lastSeenAt);

  return (
    <div className="flex h-[calc(100dvh-8rem)] flex-col md:h-dvh">
      <header className="flex items-center gap-3 border-b border-border px-3 py-3 sm:px-5">
        <button
          aria-label="Back"
          onClick={() => navigate('/messages')}
          className="flex size-9 items-center justify-center rounded-full hover:bg-secondary lg:hidden">
          <ChevronLeft className="size-5" strokeWidth={1.5} />
        </button>
        <Link to={other ? `/u/${other.id}` : '#'} className="flex items-center gap-3">
          <Avatar user={other} size="sm" />
          <span>
            <span className="block text-[16px] font-medium">{other?.displayName ?? ' '}</span>
            <span className="block text-[13px] text-muted-foreground">
              {online
                ? 'Active now'
                : conv.data?.lastSeenAt
                  ? `Active ${ago(conv.data.lastSeenAt)} ago`
                  : ' '}
            </span>
          </span>
        </Link>
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {messages.isLoading ? (
          <Spinner className="mx-auto" />
        ) : items.length ? (
          <div className="flex flex-col gap-1.5">
            {items.map((m, i) => {
              const mine = m.senderId === user?.id;
              const last = items[i + 1]?.senderId !== m.senderId;
              return (
                <div
                  key={m.id}
                  className={cn(
                    'flex flex-col animate-fade-in',
                    mine ? 'items-end' : 'items-start'
                  )}>
                  <p
                    className={cn(
                      'max-w-[78%] whitespace-pre-line rounded-[22px] px-4 py-2.5 text-[15.5px] leading-[22px]',
                      mine ? 'bg-foreground text-background' : 'bg-secondary text-foreground',
                      last && (mine ? 'rounded-br-md' : 'rounded-bl-md')
                    )}>
                    {m.body}
                  </p>
                  {last ? (
                    <span className="mt-1 flex items-center gap-1 px-1 text-[12px] text-muted-foreground">
                      {clock(m.createdAt)}
                      {mine ? (
                        <CheckCheck
                          className={cn('size-3.5', m.readAt ? 'text-rose' : '')}
                          strokeWidth={1.6}
                        />
                      ) : null}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <Avatar user={other} size="xl" />
            <p className="font-display text-[26px]">{other?.displayName}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {['Hello', 'How are you?', 'What’s the tea?'].map((q) => (
                <button
                  key={q}
                  onClick={() => send.mutate(q)}
                  className="h-9 rounded-full bg-secondary px-4 text-[14px] hover:bg-input">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-end gap-2 border-t border-border px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Message"
          maxLength={4000}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-[22px] bg-secondary px-4 py-2.5 text-[15.5px] leading-6 outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-rose/60"
        />
        <button
          aria-label="Send"
          disabled={!text.trim()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition disabled:opacity-30">
          <ArrowUp className="size-5" strokeWidth={2} />
        </button>
      </form>
    </div>
  );
}

/** List + thread side by side on wide screens; one at a time on phones. */
export function MessagesPage() {
  const { id } = useParams();
  return (
    <AppShell>
      <div className="flex">
        <div
          className={cn(
            'min-w-0 lg:w-[340px] lg:shrink-0 lg:border-r lg:border-border',
            id ? 'hidden lg:block' : 'w-full'
          )}>
          <ConversationList activeId={id} />
        </div>
        <div className={cn('min-w-0 flex-1', id ? 'block' : 'hidden lg:block')}>
          {id ? (
            <Thread key={id} id={id} />
          ) : (
            <EmptyState
              icon={MessageCircle}
              title="Pick a chat"
              body="Your conversations show up on the left."
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}
