import { Loader2, X, type LucideIcon } from 'lucide-react';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import type { UserSummary } from '@contract/api-types';
import { cn } from '@/lib/cn';

/*
 * The website's building blocks, drawn to match the app (client/components): the one main action is an
 * ivory pill, quiet actions are soft filled pills, brand moments use Tea's gradient.
 */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'brand' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: LucideIcon;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon: Icon, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-full font-medium transition duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'h-9 px-4 text-[14px]',
        size === 'md' && 'h-12 px-6 text-[15.5px]',
        size === 'lg' && 'h-14 px-7 text-[16.5px]',
        variant === 'primary' && 'bg-foreground text-background hover:bg-white',
        variant === 'secondary' && 'bg-secondary text-foreground hover:bg-input',
        variant === 'ghost' && 'text-foreground hover:bg-secondary',
        variant === 'brand' &&
          'bg-brand-deep text-white shadow-[0_8px_30px_-12px_rgba(214,73,117,0.6)] hover:brightness-110',
        variant === 'danger' && 'bg-destructive/15 text-destructive hover:bg-destructive/25',
        className
      )}
      {...rest}>
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : Icon ? (
        <Icon className="size-[18px]" strokeWidth={1.6} />
      ) : null}
      {children}
    </button>
  );
});

export function IconButton({
  icon: Icon,
  label,
  className,
  badge,
  dot,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  badge?: number;
  dot?: boolean;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        // positioned so the badge can sit on it; callers may place it absolutely instead
        className?.includes('absolute') ? '' : 'relative',
        'inline-flex size-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95',
        className
      )}
      {...rest}>
      <Icon className="size-[21px]" strokeWidth={1.5} />
      {badge ? (
        <CountBadge count={badge} className="right-0.5 top-0.5" />
      ) : dot ? (
        <span className="absolute right-2 top-2 size-1.5 rounded-full bg-rose" />
      ) : null}
    </button>
  );
}

export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-rose px-1 text-[9.5px] font-semibold leading-none text-white',
        className
      )}>
      {count > 9 ? '9+' : count}
    </span>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'h-[52px] w-full rounded-xl border border-transparent bg-card px-4 text-[16px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-rose/70',
          className
        )}
        {...rest}
      />
    );
  }
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full resize-none rounded-xl border border-transparent bg-card px-4 py-3 text-[16px] leading-6 text-foreground outline-none transition placeholder:text-muted-foreground focus:border-rose/70',
        className
      )}
      {...rest}
    />
  );
});

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="eyebrow">{label}</span>
      {children}
      {hint ? <span className="text-[13.5px] text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

const SIZES = {
  xs: 'size-7 text-[10px]',
  sm: 'size-9 text-[11px]',
  md: 'size-11 text-[13px]',
  lg: 'size-14 text-[15px]',
  xl: 'size-24 text-[22px]',
};

export function Avatar({
  user,
  size = 'md',
  className,
}: {
  user: Pick<UserSummary, 'displayName' | 'avatarUrl'> | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const initials =
    user?.displayName
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase() || '?';
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-medium text-muted-foreground',
        SIZES[size],
        className
      )}>
      {initials}
      {user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </span>
  );
}

/** Avatar in a ring: Tea's gradient for an unseen story, a hairline once seen. */
export function RingAvatar({
  user,
  seen,
  size = 64,
}: {
  user: Pick<UserSummary, 'displayName' | 'avatarUrl'> | null | undefined;
  seen?: boolean;
  size?: number;
}) {
  return (
    <span
      className={cn('inline-flex rounded-full p-[1.75px]', seen ? 'bg-input' : 'bg-brand')}
      style={{ width: size, height: size }}>
      <span className="flex size-full rounded-full bg-background p-[2px]">
        <Avatar user={user} className="size-full" />
      </span>
    </span>
  );
}

/** Text tabs over a hairline with a rose underline (For you · Following · Shorts). */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div role="tablist" className={cn('flex border-b border-border', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative h-12 flex-1 text-[15px] transition',
              active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}>
            {o.label}
            <span
              className={cn(
                'absolute bottom-0 left-1/2 h-[2px] w-1/2 -translate-x-1/2 rounded-full bg-rose transition-opacity duration-300',
                active ? 'opacity-100' : 'opacity-0'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

/** Filled chip; ivory when on (topics, filters). */
export function Chip({
  active,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      className={cn(
        'inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] transition active:scale-[0.97]',
        active ? 'bg-foreground text-background' : 'bg-secondary text-foreground/85 hover:bg-input',
        className
      )}
      {...rest}>
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-muted-foreground', className)} />;
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center animate-fade-in">
      {Icon ? (
        <span className="mb-1 flex size-14 items-center justify-center rounded-full bg-secondary">
          <Icon className="size-6 text-muted-foreground" strokeWidth={1.4} />
        </span>
      ) : null}
      <p className="font-display text-[26px] leading-8">{title}</p>
      {body ? <p className="max-w-sm text-[15px] leading-6 text-muted-foreground">{body}</p> : null}
      {action}
    </div>
  );
}

/** Centered dialog on desktop, bottom sheet on phones. Closes on Escape and backdrop click. */
export function Dialog({
  open,
  onClose,
  children,
  className,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          'relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] border border-white/[0.05] bg-popover p-6 animate-fade-in sm:rounded-[28px]',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
          className
        )}>
        <IconButton
          icon={X}
          label="Close"
          onClick={onClose}
          className="absolute right-3 top-3 size-9"
        />
        {children}
      </div>
    </div>,
    document.body
  );
}

// ---------- toasts ----------

type Toast = { id: number; title: string; body?: string; tone?: 'error' };
const ToastContext = createContext<(t: Omit<Toast, 'id'>) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all, { ...t, id }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              'pointer-events-auto w-full max-w-sm rounded-2xl border bg-popover/95 px-4 py-3 shadow-2xl backdrop-blur animate-fade-in',
              t.tone === 'error' ? 'border-destructive/40' : 'border-white/[0.06]'
            )}>
            <p className={cn('text-[15px] font-medium', t.tone === 'error' && 'text-destructive')}>
              {t.title}
            </p>
            {t.body ? <p className="mt-0.5 text-[13.5px] text-muted-foreground">{t.body}</p> : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
