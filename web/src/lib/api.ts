import type {
  AppNotification,
  AuthResponse,
  AuthTokens,
  Comment,
  Conversation,
  CreatePostInput,
  FeedTab,
  Media,
  MediaUploadSignature,
  Message,
  OnboardingInput,
  Page,
  Post,
  Problem,
  RewardsSummary,
  SearchResults,
  Story,
  StoryRing,
  Topic,
  TrendingTopic,
  UpdateProfileInput,
  User,
  UserSummary,
} from '@contract/api-types';

/**
 * The website's API client. Same endpoints as the app (api/contract/api-types.ts), same behaviour:
 * the access token goes in Authorization; on a 401 it swaps the refresh token for a new pair once.
 */
/**
 * The API. Without VITE_API_URL it's the computer serving this page, port 8800: http://localhost:8800 on
 * your Mac, http://192.168.x.x:8800 when you open the site from your phone on the same Wi-Fi.
 */
export const API_URL = (
  import.meta.env.VITE_API_URL || `${location.protocol}//${location.hostname}:8800`
).replace(/\/$/, '');

const TOKEN_KEY = 'tea.accessToken';
const REFRESH_KEY = 'tea.refreshToken';

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode: tokens just live for this tab */
  }
};

let accessToken = read(TOKEN_KEY);
let refreshToken = read(REFRESH_KEY);
let onExpired: (() => void) | null = null;

export const session = {
  token: () => accessToken,
  hasSession: () => Boolean(accessToken),
  save(tokens: AuthTokens) {
    accessToken = tokens.accessToken;
    refreshToken = tokens.refreshToken;
    write(TOKEN_KEY, accessToken);
    write(REFRESH_KEY, refreshToken);
  },
  clear() {
    accessToken = null;
    refreshToken = null;
    write(TOKEN_KEY, null);
    write(REFRESH_KEY, null);
  },
  refreshToken: () => refreshToken,
  onExpired(fn: (() => void) | null) {
    onExpired = fn;
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | null | undefined>;
const url = (path: string, query?: Query) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  const s = qs.toString();
  return `${API_URL}/api/v1${path}${s ? `?${s}` : ''}`;
};

let refreshing: Promise<boolean> | null = null;
function refresh() {
  refreshing ??= (async () => {
    if (!refreshToken) return false;
    try {
      const res = await fetch(url('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      session.save((await res.json()) as AuthTokens);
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
  if (res.status === 401 && !retried && refreshToken && !path.startsWith('/auth/')) {
    if (await refresh()) return send<T>(method, path, body, query, true);
    session.clear();
    onExpired?.();
  }
  if (!res.ok) {
    const p = (await res.json().catch(() => null)) as Problem | null;
    throw new ApiError(
      res.status,
      p?.detail ?? p?.title ?? 'Something went wrong. Please try again.',
      p?.code
    );
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const get = <T>(path: string, query?: Query) => send<T>('GET', path, undefined, query);
const post = <T>(path: string, body?: unknown) => send<T>('POST', path, body ?? {});
const put = <T>(path: string, body?: unknown) => send<T>('PUT', path, body);
const patch = <T>(path: string, body?: unknown) => send<T>('PATCH', path, body);
const del = <T>(path: string) => send<T>('DELETE', path);

/** Upload one file straight to Cloudinary (signed by the API), then register it. */
async function upload(file: File): Promise<Media> {
  const type = file.type.startsWith('video/') ? 'video' : 'image';
  const ticket = await post<MediaUploadSignature>('/media/sign', { type });
  const form = new FormData();
  form.append('file', file);
  for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));
  const res = await fetch(ticket.uploadUrl, { method: 'POST', body: form }).catch(() => null);
  if (!res?.ok)
    throw new ApiError(res?.status ?? 0, 'The upload failed. Try again.', 'upload_failed');
  const r = (await res.json()) as {
    public_id: string;
    version: number;
    signature: string;
    width?: number;
    height?: number;
    duration?: number;
  };
  return post<Media>('/media', {
    publicId: r.public_id,
    version: r.version,
    signature: r.signature,
    type,
    width: Math.round(r.width ?? 0),
    height: Math.round(r.height ?? 0),
    durationSec: type === 'video' ? (r.duration ?? null) : null,
  });
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      post<AuthResponse>('/auth/login', { email, password }),
    register: (email: string, password: string) =>
      post<{ otpSentTo: string }>('/auth/register', { email, password }),
    sendCode: (email: string, purpose: 'verify' | 'login' | 'reset') =>
      post<void>('/auth/otp/send', { destination: email, purpose }),
    verifyCode: (email: string, code: string, purpose: 'verify' | 'login') =>
      post<AuthResponse>('/auth/otp/verify', { destination: email, code, purpose }),
    forgot: (email: string) => post<void>('/auth/password/forgot', { email }),
    verifyReset: (email: string, code: string) =>
      post<{ resetToken: string }>('/auth/password/verify-otp', { email, code }),
    reset: (resetToken: string, newPassword: string) =>
      post<void>('/auth/password/reset', { resetToken, newPassword }),
    logout: () => post<void>('/auth/logout', { refreshToken: session.refreshToken() ?? undefined }),
  },
  users: {
    me: () => get<User>('/users/me'),
    get: (id: string) => get<User>(`/users/${id}`),
    onboard: (input: OnboardingInput) => post<User>('/users/me/onboarding', input),
    update: (input: UpdateProfileInput) => patch<User>('/users/me', input),
    remove: () => del<void>('/users/me'),
    follow: (id: string, on: boolean) =>
      on ? post<void>(`/users/${id}/follow`) : del<void>(`/users/${id}/follow`),
    suggested: () => get<(UserSummary & { isFollowing: boolean })[]>('/users/suggested'),
    posts: (id: string, tab: 'posts' | 'tagged' | 'wishlist', cursor?: string | null) =>
      get<Page<Post>>(`/users/${id}/posts`, { tab, cursor }),
    interests: () => get<number[]>('/users/me/interests'),
    setInterests: (topicIds: number[]) => put<void>('/users/me/interests', { topicIds }),
  },
  posts: {
    feed: (tab: FeedTab, cursor?: string | null, topic?: string | null) =>
      get<Page<Post>>('/feed', { tab, cursor, topic }),
    get: (id: string) => get<Post>(`/posts/${id}`),
    create: (input: CreatePostInput) => post<Post>('/posts', input),
    remove: (id: string) => del<void>(`/posts/${id}`),
    like: (id: string, on: boolean) =>
      on ? post<void>(`/posts/${id}/like`) : del<void>(`/posts/${id}/like`),
    save: (id: string, on: boolean) =>
      on ? post<void>(`/posts/${id}/save`) : del<void>(`/posts/${id}/save`),
    view: (id: string) => post<void>(`/posts/${id}/view`),
    share: (id: string) => post<void>(`/posts/${id}/share`),
    comments: (id: string, cursor?: string | null) =>
      get<Page<Comment>>(`/posts/${id}/comments`, { cursor }),
    replies: (commentId: string) => get<Comment[]>(`/comments/${commentId}/replies`),
    comment: (id: string, body: string, parentId: string | null = null) =>
      post<Comment>(`/posts/${id}/comments`, { body, parentId }),
    likeComment: (id: string, on: boolean) =>
      on ? post<void>(`/comments/${id}/like`) : del<void>(`/comments/${id}/like`),
    removeComment: (id: string) => del<void>(`/comments/${id}`),
  },
  topics: () => get<Topic[]>('/topics'),
  trending: () => get<TrendingTopic[]>('/trending'),
  search: (q: string) => get<SearchResults>('/search', { q }),
  recentSearches: () => get<string[]>('/search/recent'),
  rememberSearch: (q: string) => post<void>('/search/recent', { q }),
  notifications: {
    list: (cursor?: string | null) => get<Page<AppNotification>>('/notifications', { cursor }),
    unread: () => get<{ count: number }>('/notifications/unread-count'),
    readAll: () => post<void>('/notifications/read-all'),
  },
  stories: {
    rings: () => get<StoryRing[]>('/stories'),
    forUser: (userId: string) => get<Story[]>(`/stories/${userId}`),
    create: (mediaId: string, caption: string) => post<Story>('/stories', { mediaId, caption }),
  },
  chat: {
    list: () => get<Conversation[]>('/conversations'),
    get: (id: string) => get<Conversation>(`/conversations/${id}`),
    open: (userId: string) => post<Conversation>('/conversations', { userId }),
    messages: (id: string, before?: string | null) =>
      get<Page<Message>>(`/conversations/${id}/messages`, { before }),
    send: (id: string, body: string) => post<Message>(`/conversations/${id}/messages`, { body }),
    read: (id: string) => post<void>(`/conversations/${id}/read`),
  },
  rewards: () => get<RewardsSummary>('/rewards/me'),
  upload,
};

export type * from '@contract/api-types';
