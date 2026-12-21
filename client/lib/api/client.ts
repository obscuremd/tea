import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AuthTokens, Problem } from './types';

/**
 * ─── How the app talks to the backend ────────────────────────────────────────────────
 *
 * Every screen calls functions in `lib/api/*.ts` (never `fetch` directly). Each function is
 * written with `request(feature, real, mock)`:
 *
 *   - when a feature is listed in EXPO_PUBLIC_LIVE (client/.env.local), its `real` function calls
 *     the API at EXPO_PUBLIC_API_URL (today the Express API in /api, later the C# one in /server);
 *   - otherwise the `mock` function runs against in-memory data (lib/api/mock-data.ts), so the app
 *     still works with no server at all.
 *
 *   # client/.env.local  (copy client/.env.example)
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:8800   # your computer's Wi-Fi address, not localhost
 *   EXPO_PUBLIC_LIVE=*                             # or a list: auth,feed,chat
 *
 * Features: auth, feed, topics, comments, stories, users, search, notifications, chat, media, rewards.
 */

export type Feature =
  | 'auth'
  | 'feed'
  | 'topics'
  | 'comments'
  | 'stories'
  | 'users'
  | 'search'
  | 'notifications'
  | 'chat'
  | 'media'
  | 'rewards';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
const LIVE = (process.env.EXPO_PUBLIC_LIVE ?? '').split(',').map((s) => s.trim());

/** true when this feature should hit the real API */
export const isLive = (feature: Feature) =>
  API_URL !== '' && (LIVE.includes('*') || LIVE.includes(feature));
export const USE_MOCKS = !LIVE.some(Boolean) || API_URL === '';

// ---------- token storage ----------

const TOKEN_KEY = 'tea.accessToken';
const REFRESH_KEY = 'tea.refreshToken';

let accessToken: string | null = null;
let refreshToken: string | null = null;

// SecureStore is native-only; fall back to localStorage on web.
const storage = {
  get: (k: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null)
      : SecureStore.getItemAsync(k),
  set: (k: string, v: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.setItem(k, v))
      : SecureStore.setItemAsync(k, v),
  remove: (k: string) =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.removeItem(k))
      : SecureStore.deleteItemAsync(k),
};

/** Called when the session can't be renewed (refresh token expired or revoked): sign the user out. */
let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: (() => void) | null) => {
  onSessionExpired = fn;
};

export const tokenStore = {
  /** Current access token (the chat socket connects with it). */
  get: () => accessToken,
  getRefresh: () => refreshToken,
  async load() {
    [accessToken, refreshToken] = await Promise.all([
      storage.get(TOKEN_KEY),
      storage.get(REFRESH_KEY),
    ]);
    return accessToken;
  },
  async save(access: string, refresh: string) {
    accessToken = access;
    refreshToken = refresh;
    await storage.set(TOKEN_KEY, access);
    await storage.set(REFRESH_KEY, refresh);
  },
  async clear() {
    accessToken = null;
    refreshToken = null;
    await storage.remove(TOKEN_KEY);
    await storage.remove(REFRESH_KEY);
  },
};

// ---------- HTTP ----------

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** machine-readable reason from the API, e.g. "email_unverified" */
    public code?: string,
    public details?: Problem
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

function url(path: string, query?: Query) {
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  return `${API_URL}/api/v1${path}${qs ? `?${qs}` : ''}`;
}

/** One refresh at a time: if several requests get a 401 together they all wait for the same refresh. */
let refreshing: Promise<boolean> | null = null;
function refreshSession() {
  refreshing ??= (async () => {
    if (!refreshToken) return false;
    try {
      const res = await fetch(url('/auth/refresh'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const tokens = (await res.json()) as AuthTokens;
      await tokenStore.save(tokens.accessToken, tokens.refreshToken);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function send<T>(
  method: string,
  path: string,
  body?: unknown,
  query?: Query,
  retried = false
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url(path, query), {
      method,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Tea right now. Check your connection.", 'network');
  }

  // access tokens last 15 minutes: swap the refresh token for a new pair and try once more
  if (res.status === 401 && !retried && refreshToken && !path.startsWith('/auth/')) {
    if (await refreshSession()) return send<T>(method, path, body, query, true);
    await tokenStore.clear();
    onSessionExpired?.();
  }

  if (!res.ok) {
    const problem = (await res.json().catch(() => null)) as Problem | null;
    throw new ApiError(
      res.status,
      problem?.detail ?? problem?.title ?? 'Something went wrong. Please try again.',
      problem?.code,
      problem ?? undefined
    );
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const http = {
  get: <T>(path: string, query?: Query) => send<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => send<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => send<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => send<T>('PATCH', path, body),
  delete: <T>(path: string) => send<T>('DELETE', path),
};

// ---------- real-or-mock switch ----------

const MOCK_LATENCY_MS = 300;

export async function request<T>(
  feature: Feature,
  real: () => Promise<T>,
  mock: () => T | Promise<T>
): Promise<T> {
  if (isLive(feature)) return real();
  await new Promise((r) => setTimeout(r, MOCK_LATENCY_MS));
  // Deep-copy so screens can't accidentally mutate the mock "database"
  const result = await mock();
  return result === undefined ? result : JSON.parse(JSON.stringify(result));
}
