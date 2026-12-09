/**
 * The Tea API contract: the JSON shapes the API sends and receives.
 *
 * One file, used by all three projects, so they can't drift apart:
 *   - api/     (Express) builds responses that match these types
 *   - client/  (Expo app) re-exports them from client/lib/api/types.ts
 *   - web/     (website) imports them from @contract/api-types
 *
 * Types only, no code: every import of this file disappears at build time.
 * When the C# backend replaces the Express one, its DTOs must produce the same JSON (ASP.NET Core
 * serialises PascalCase properties to camelCase, so `DisplayName` becomes `displayName`).
 */

export type ID = string;
/** ISO-8601 date string, e.g. "2026-10-15T09:30:00Z" */
export type DateString = string;

/** Cursor-based page: the standard shape for every list endpoint that can grow forever. */
export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

/** Every error the API returns (RFC 7807 "problem details"). */
export type Problem = {
  title: string;
  status: number;
  detail?: string;
  /** machine-readable reason, e.g. "email_unverified" */
  code?: string;
  /** field → messages, for validation errors */
  errors?: Record<string, string[]>;
};

// ---------- Users & auth ----------

export type Rank = 'Casual' | 'Contributor' | 'Enthusiast' | 'Legend';

export type UserSummary = {
  id: ID;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  isVerified?: boolean;
};

export type User = UserSummary & {
  email: string;
  phone: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  coverUrl: string | null;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  taggedCount: number;
  /** saved posts (only counted on your own profile) */
  wishlistCount: number;
  isFollowing: boolean;
  points: number;
  rank: Rank;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  /** Seconds until accessToken expires */
  expiresIn: number;
};

export type AuthResponse = AuthTokens & { user: User; needsOnboarding: boolean };

export type OtpPurpose = 'verify' | 'login' | 'reset';

export type OnboardingInput = {
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  avatarUrl: string | null;
};

export type UpdateProfileInput = Partial<
  Pick<User, 'displayName' | 'username' | 'bio' | 'location' | 'website' | 'avatarUrl' | 'coverUrl'>
>;

// ---------- Media ----------

export type Media = {
  id: ID;
  /** image URL, or for video the playable MP4 */
  url: string;
  type: 'image' | 'video';
  width: number;
  height: number;
  /** video only: poster frame shown before playback / in grids */
  thumbnailUrl?: string | null;
  /** video only */
  durationSec?: number | null;
  /** video only. Cloudinary serves videos straight away, so this is always "ready" today. */
  status?: 'processing' | 'ready';
};

/**
 * POST /media/sign → everything needed to upload one file straight to Cloudinary (the file never
 * passes through the API). POST the file as multipart to `uploadUrl` with these fields, then register
 * the result with POST /media.
 */
export type MediaUploadSignature = {
  uploadUrl: string;
  fields: {
    api_key: string;
    timestamp: number;
    signature: string;
    folder: string;
  };
};

/** POST /media: what Cloudinary returned, so the API can verify it and store a Media record. */
export type RegisterMediaInput = {
  publicId: string;
  version: number;
  /** the `signature` field of Cloudinary's upload response */
  signature: string;
  type: 'image' | 'video';
  width: number;
  height: number;
  durationSec?: number | null;
};

// ---------- Social ----------

export type FeedTab = 'for-you' | 'shorts' | 'friends';

/** A subject like Food or Football. Fixed list from GET /topics. */
export type Topic = {
  id: number;
  name: string;
  slug: string;
  emoji: string;
};

export type Post = {
  id: ID;
  author: UserSummary;
  caption: string;
  media: Media[];
  taggedUsers: UserSummary[];
  /** 1–3 topics chosen by the author */
  topics: Topic[];
  location: string | null;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  /** bookmarked; shows up in the profile's "Saved" tab */
  savedByMe: boolean;
  /** play count, for Shorts (posts whose media is a video) */
  viewsCount?: number;
  createdAt: DateString;
};

/** POST /posts */
export type CreatePostInput = {
  caption: string;
  /** ids from POST /media; one video makes the post a Short */
  mediaIds: ID[];
  taggedUserIds: ID[];
  topicIds: number[];
  location: string | null;
};

export type Comment = {
  id: ID;
  postId: ID;
  parentId: ID | null;
  author: UserSummary;
  body: string;
  likesCount: number;
  repliesCount: number;
  likedByMe: boolean;
  createdAt: DateString;
};

export type Story = {
  id: ID;
  author: UserSummary;
  media: Media;
  caption: string;
  createdAt: DateString;
};

/** One circle in the stories row: a user with at least one active story. */
export type StoryRing = {
  user: UserSummary;
  hasUnseen: boolean;
};

export type NotificationType = 'like' | 'reply' | 'comment' | 'follow' | 'points' | 'badge';

export type AppNotification = {
  id: ID;
  type: NotificationType;
  actor: UserSummary | null;
  title: string;
  body: string;
  thumbnailUrl: string | null;
  /** the post it's about, when there is one (open it on tap) */
  postId?: ID | null;
  read: boolean;
  createdAt: DateString;
};

export type SearchResults = {
  users: (UserSummary & { isFollowing: boolean })[];
  posts: Post[];
};

export type TrendingTopic = {
  id: ID;
  title: string;
  subtitle: string;
  thumbnailUrl: string | null;
};

// ---------- Chat ----------

export type Conversation = {
  id: ID;
  otherUser: UserSummary;
  lastMessage: string | null;
  lastSeenAt: DateString | null;
  unreadCount: number;
  updatedAt: DateString;
};

export type Message = {
  id: ID;
  conversationId: ID;
  senderId: ID;
  body: string;
  createdAt: DateString;
  readAt: DateString | null;
};

/**
 * Real-time events on the Socket.IO connection (same host as the API, path /socket.io).
 * Connect with `auth: { token: accessToken }`; the server puts you in your own room.
 */
export type ServerToClientEvents = {
  'message:new': (message: Message) => void;
  'conversation:read': (payload: { conversationId: ID; readerId: ID; readAt: DateString }) => void;
  'notification:new': (notification: AppNotification) => void;
};

// ---------- Rewards ----------

export type Badge = {
  rank: Rank;
  pointsRequired: number;
  payPerPost: number;
  achieved: boolean;
};

export type RewardsSummary = {
  points: number;
  rank: Rank;
  nextRank: Rank | null;
  nextRankPoints: number | null;
  badges: Badge[];
};
