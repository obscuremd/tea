/** Display helpers shared by every screen. Change the currency in one place. */

const CURRENCY = 'USD'; // the design shows "$"; switch to 'NGN' for ₦
const LOCALE = 'en-US';

export function formatMoney(amount: number, opts: { decimals?: boolean } = {}) {
  // default: cents only when there are some ("$2,199", "$12.50"); true/false force them on/off
  const cents = opts.decimals ?? !Number.isInteger(amount);
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(amount);
}

/** 143700 → "143.7k", 1_250_000 → "1.3m" */
export function formatCount(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${+(n / 1000).toFixed(1)}k`;
  return `${+(n / 1_000_000).toFixed(1)}m`;
}

/** "12:24 pm" */
export function formatTime(iso: string) {
  return new Date(iso)
    .toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })
    .toLowerCase();
}

/** "Today · 5:26 pm" / "Yesterday · 5:26 pm" / "Oct 3 · 5:26 pm" */
export function formatDayTime(iso: string) {
  return `${dayLabel(iso)} · ${formatTime(iso)}`;
}

/** "25 June 2025" */
export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function dayLabel(iso: string) {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
}

/** Notifications grouping: Today / Yesterday / This Week / This Month / Earlier */
export function periodLabel(iso: string) {
  const days = (Date.now() - new Date(iso).getTime()) / 86_400_000;
  const day = dayLabel(iso);
  if (day === 'Today' || day === 'Yesterday') return day;
  if (days < 7) return 'This Week';
  if (days < 31) return 'This Month';
  return 'Earlier';
}

/** Group a list into ordered sections using a label function. */
export function groupBy<T>(items: T[], label: (item: T) => string) {
  const groups: { title: string; items: T[] }[] = [];
  for (const item of items) {
    const title = label(item);
    const group = groups.find((g) => g.title === title);
    if (group) group.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}

/** "Good morning" / "Good afternoon" / "Good evening" */
export function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Compact age for feeds: "now", "5m", "3h", "2d", "4w" */
export function timeShort(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  if (mins < 60 * 24 * 7) return `${Math.round(mins / 1440)}d`;
  return `${Math.round(mins / 10080)}w`;
}

/** "Active now" = seen in the last 5 minutes. */
export const isOnline = (lastSeenAt: string | null | undefined) =>
  !!lastSeenAt && Date.now() - Date.parse(lastSeenAt) < 5 * 60_000;

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}
