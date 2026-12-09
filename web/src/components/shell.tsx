import { useQuery } from '@tanstack/react-query';
import { Bell, Compass, House, MessageCircle, Plus, Settings, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { Wordmark } from './brand';
import { Composer } from './compose';
import { Avatar, Button, CountBadge, IconButton } from './ui';

function useUnread() {
  const conversations = useQuery({ queryKey: ['conversations'], queryFn: api.chat.list });
  const notifications = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: api.notifications.unread,
  });
  return {
    chats: conversations.data?.reduce((n, c) => n + c.unreadCount, 0) ?? 0,
    notifications: notifications.data?.count ?? 0,
  };
}

function RailLink({
  to,
  icon: Icon,
  label,
  badge,
  end,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  badge?: number;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'group relative flex h-12 items-center gap-4 rounded-2xl px-4 text-[16px] transition',
          isActive
            ? 'bg-secondary font-medium text-foreground'
            : 'text-foreground/75 hover:bg-secondary/60 hover:text-foreground'
        )
      }>
      {({ isActive }) => (
        <>
          <span className="relative">
            <Icon className="size-[22px]" strokeWidth={isActive ? 1.8 : 1.45} />
            {badge ? <CountBadge count={badge} className="-right-2 -top-1.5" /> : null}
          </span>
          {label}
          {isActive ? (
            <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-rose" />
          ) : null}
        </>
      )}
    </NavLink>
  );
}

/** Desktop: Tea's three columns (nav · feed · people). Phone: header + the app's bottom bar. */
export function AppShell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const unread = useUnread();
  const [composing, setComposing] = useState(false);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1240px] gap-8 px-0 lg:px-6">
      {/* left rail */}
      <aside className="sticky top-0 hidden h-dvh w-[250px] shrink-0 flex-col gap-6 py-7 md:flex">
        <Link to="/" className="px-4">
          <Wordmark size={30} />
        </Link>
        <nav className="flex flex-col gap-1">
          <RailLink to="/" end icon={House} label="Home" />
          <RailLink to="/discover" icon={Compass} label="Discover" />
          <RailLink to="/messages" icon={MessageCircle} label="Messages" badge={unread.chats} />
          <RailLink to="/notifications" icon={Bell} label="Activity" badge={unread.notifications} />
          <RailLink to="/settings" icon={Settings} label="Settings" />
        </nav>
        <Button
          variant="brand"
          size="lg"
          icon={Plus}
          onClick={() => setComposing(true)}
          className="mx-1">
          Create post
        </Button>
        <Link
          to="/me"
          className="mt-auto flex items-center gap-3 rounded-2xl p-3 transition hover:bg-secondary">
          <Avatar user={user} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium">{user?.displayName}</span>
            <span className="block truncate text-[13px] text-muted-foreground">
              @{user?.username}
            </span>
          </span>
        </Link>
      </aside>

      {/* centre */}
      <main className="min-w-0 flex-1 pb-24 md:border-x md:border-border md:pb-10">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 px-5 backdrop-blur-xl md:hidden">
          <Link to="/">
            <Wordmark size={26} />
          </Link>
          <IconButton
            icon={Bell}
            label="Activity"
            badge={unread.notifications}
            onClick={() => navigate('/notifications')}
          />
        </header>
        {children}
      </main>

      {/* right rail */}
      {aside ? (
        <aside className="sticky top-0 hidden h-dvh w-[320px] shrink-0 flex-col gap-6 overflow-y-auto py-7 xl:flex">
          {aside}
        </aside>
      ) : null}

      {/* phone tab bar, as in the app */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-[64px] items-center border-t border-border bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {[
          { to: '/', icon: House, label: 'Home', end: true },
          { to: '/discover', icon: Compass, label: 'Discover' },
        ].map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            aria-label={t.label}
            className="flex flex-1 justify-center">
            {({ isActive }) => (
              <t.icon
                className={cn(
                  'size-[23px]',
                  isActive ? 'text-foreground' : 'text-muted-foreground'
                )}
                strokeWidth={isActive ? 1.8 : 1.4}
              />
            )}
          </NavLink>
        ))}
        <div className="flex flex-1 justify-center">
          <button
            aria-label="Create a post"
            onClick={() => setComposing(true)}
            className="flex h-10 w-12 items-center justify-center rounded-full bg-brand-deep active:scale-95">
            <Plus className="size-5 text-white" strokeWidth={2} />
          </button>
        </div>
        <NavLink
          to="/messages"
          aria-label="Messages"
          className="relative flex flex-1 justify-center">
          {({ isActive }) => (
            <span className="relative">
              <MessageCircle
                className={cn(
                  'size-[23px]',
                  isActive ? 'text-foreground' : 'text-muted-foreground'
                )}
                strokeWidth={isActive ? 1.8 : 1.4}
              />
              <CountBadge count={unread.chats} className="-right-2 -top-1.5" />
            </span>
          )}
        </NavLink>
        <NavLink to="/me" aria-label="Profile" className="flex flex-1 justify-center">
          {({ isActive }) => (
            <span
              className={cn(
                'rounded-full border p-[2px]',
                isActive ? 'border-foreground' : 'border-transparent'
              )}>
              <Avatar user={user} size="xs" />
            </span>
          )}
        </NavLink>
      </nav>

      <Composer open={composing} onClose={() => setComposing(false)} />
    </div>
  );
}

/** Right rail: people to follow + what's trending. */
export function DiscoverAside() {
  const suggested = useQuery({ queryKey: ['users', 'suggested'], queryFn: api.users.suggested });
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending });
  return (
    <>
      <section className="surface flex flex-col gap-4 p-5">
        <h3 className="font-display text-[22px]">People to follow</h3>
        {suggested.data?.length ? (
          suggested.data.slice(0, 5).map((u) => (
            <Link key={u.id} to={`/u/${u.id}`} className="flex items-center gap-3">
              <Avatar user={u} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{u.displayName}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  @{u.username}
                </span>
              </span>
            </Link>
          ))
        ) : (
          <p className="text-[14px] text-muted-foreground">New people show up here as Tea grows.</p>
        )}
      </section>
      <section className="surface flex flex-col gap-3 p-5">
        <h3 className="font-display text-[22px]">Trending</h3>
        {trending.data?.length ? (
          trending.data.slice(0, 6).map((t, i) => (
            <Link key={t.id} to={`/?topic=${t.id}`} className="flex items-baseline gap-3 py-1">
              <span className="font-display text-[20px] text-muted-foreground">{i + 1}</span>
              <span>
                <span className="block text-[15px] font-medium">{t.title}</span>
                <span className="block text-[13px] text-muted-foreground">{t.subtitle}</span>
              </span>
            </Link>
          ))
        ) : (
          <p className="text-[14px] text-muted-foreground">
            Nothing trending yet. Start the conversation.
          </p>
        )}
      </section>
      <p className="px-2 text-[12px] text-muted-foreground">Tea · {new Date().getFullYear()}</p>
    </>
  );
}
