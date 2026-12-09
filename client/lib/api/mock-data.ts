import type {
  AppNotification,
  Badge,
  Comment,
  Conversation,
  Message,
  Post,
  StoryRing,
  Story,
  Topic,
  TrendingTopic,
  User,
  UserSummary,
} from './types';

/**
 * In-memory fake database used while EXPO_PUBLIC_API_URL is empty (offline design work).
 * Mutations (likes, comments, …) change these arrays so the UI behaves realistically until the app
 * restarts. With the API running and EXPO_PUBLIC_LIVE=*, none of this is used.
 *
 * The copy below is written to read like a real app (no lorem ipsum on screen), and photos are fixed
 * Picsum images chosen to match each caption.
 */

const avatar = (n: number) => `https://i.pravatar.cc/200?img=${n}`;
const photo = (seed: string, w = 800, h = 600) => `https://picsum.photos/seed/${seed}/${w}/${h}`;
/** A specific Picsum image (so a photo always matches its caption). */
const picsum = (id: number, w = 800, h = 600) => `https://picsum.photos/id/${id}/${w}/${h}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

// ---------- users ----------

const summary = (u: User): UserSummary => ({
  id: u.id,
  displayName: u.displayName,
  username: u.username,
  avatarUrl: u.avatarUrl,
  isVerified: u.isVerified,
});

function makeUser(
  id: string,
  displayName: string,
  username: string,
  img: number,
  extra: Partial<User> = {}
): User {
  return {
    id,
    displayName,
    username,
    avatarUrl: avatar(img),
    isVerified: false,
    email: `${username.toLowerCase()}@example.com`,
    phone: null,
    bio: null,
    location: null,
    website: null,
    coverUrl: photo(`cover-${id}`, 800, 400),
    followersCount: 1_200,
    followingCount: 300,
    postsCount: 0, // filled in from `posts` below
    taggedCount: 3,
    wishlistCount: 0,
    isFollowing: false,
    points: 40,
    rank: 'Casual',
    ...extra,
  };
}

export const me: User = makeUser('u-me', 'Erhenede Mudiaga Daniel', 'Obscure', 12, {
  email: 'you@example.com',
  isVerified: true,
  points: 135,
  bio: 'Content Creator | Affiliate Marketer | I talk about design and how to make money.',
  website: 'obs-portfolio.com',
  followersCount: 150_700,
  followingCount: 7_500,
});

export const users: User[] = [
  me,
  makeUser('u-1', 'Jane Doe', 'JaneDoe', 5, {
    location: 'Lagos',
    isVerified: true,
    bio: 'Food, travel and the odd recipe. Lagos ⇄ Accra.',
    website: 'janedoe.blog',
    followersCount: 48_300,
    followingCount: 612,
  }),
  makeUser('u-2', 'Kagan Tech', 'KaganTechTips', 8, {
    bio: 'Honest reviews of the gadgets you actually want.',
    followersCount: 21_900,
    followingCount: 154,
  }),
  makeUser('u-3', 'Jakylin Frank', 'Jakylin', 9, {
    location: 'Abuja',
    bio: 'Photographer. Golden hour is my whole personality.',
    followersCount: 9_840,
    followingCount: 410,
  }),
  makeUser('u-4', 'Tunde Bakare', 'TundeBakare', 11, {
    bio: 'Football, music, long walks.',
    followersCount: 3_120,
    followingCount: 890,
  }),
  makeUser('u-5', 'David Ajikobi', 'DavidA', 13, {
    location: 'Ibadan',
    followersCount: 1_870,
    followingCount: 233,
  }),
  makeUser('u-6', 'Ajoke Silvia', 'AjokeS', 16, {
    bio: 'Coffee first. Then everything else.',
    followersCount: 5_460,
    followingCount: 702,
  }),
  makeUser('u-7', 'Bayo Lawal', 'BayoLawal', 15, {
    location: 'Lekki, Lagos',
    bio: 'Restored cars and good tailoring.',
    followersCount: 12_400,
    followingCount: 98,
  }),
  makeUser('u-8', 'Emeka Obi', 'EmekaObi', 17, {
    bio: 'Ten years selling vintage pieces in Lagos.',
    followersCount: 7_730,
    followingCount: 301,
  }),
  makeUser('u-9', 'Seun Adeyemi', 'SeunAdeyemi', 18, {
    location: 'Ikeja, Lagos',
    followersCount: 2_640,
    followingCount: 515,
  }),
];

export const userSummaries = users.map(summary);
export const byId = (id: string) => users.find((u) => u.id === id) ?? users[1];
export const sum = (id: string) => summary(byId(id));

// ---------- topics (keep identical to api/src/lib/topics.ts) ----------

export const topics: Topic[] = [
  [1, 'Food', 'food', '🍲'],
  [2, 'Football', 'football', '⚽'],
  [3, 'Music', 'music', '🎵'],
  [4, 'Tech', 'tech', '💻'],
  [5, 'Fashion', 'fashion', '👗'],
  [6, 'Beauty', 'beauty', '💄'],
  [7, 'Cars', 'cars', '🚗'],
  [8, 'Comedy', 'comedy', '😂'],
  [9, 'Movies & TV', 'movies', '🎬'],
  [10, 'Gaming', 'gaming', '🎮'],
  [11, 'Fitness', 'fitness', '💪'],
  [12, 'Business', 'business', '💼'],
  [13, 'Money', 'money', '💰'],
  [14, 'Travel', 'travel', '✈️'],
  [15, 'Art & Design', 'art', '🎨'],
  [16, 'Photography', 'photography', '📷'],
  [17, 'Education', 'education', '📚'],
  [18, 'Faith', 'faith', '🙏'],
  [19, 'Relationships', 'relationships', '❤️'],
  [20, 'News', 'news', '📰'],
  [21, 'Pets', 'pets', '🐾'],
  [22, 'Real Estate', 'real-estate', '🏠'],
  [23, 'Parenting', 'parenting', '👶'],
  [24, 'Nature', 'nature', '🌿'],
].map(([id, name, slug, emoji]) => ({ id, name, slug, emoji }) as Topic);

/** Mock of the user_topic_scores table for the signed-in user: topicId → score. */
export const topicScores = new Map<number, number>();
/** Topic ids the user picked in the interests picker. */
export const pickedTopics = new Set<number>();

export const WEIGHTS = { picked: 10, like: 1, comment: 2, share: 3, notInterested: -5, max: 100 };

export function bumpTopics(post: { topics: Topic[] }, points: number) {
  for (const t of post.topics) {
    const next = Math.min(WEIGHTS.max, Math.max(0, (topicScores.get(t.id) ?? 0) + points));
    topicScores.set(t.id, next);
  }
}

/** Same idea as the server's ForYouRanker (Backend Stage 3.5): affinity × popularity ÷ age, 4 mine : 1 discovery. */
export function rankForYou(list: Post[]) {
  const now = Date.now();
  const affinity = (p: Post) => p.topics.reduce((sum, t) => sum + (topicScores.get(t.id) ?? 0), 0);
  const popularity = (p: Post) =>
    (1 + Math.log(1 + p.likesCount / 1000 + 2 * p.commentsCount)) /
    Math.pow((now - Date.parse(p.createdAt)) / 3_600_000 + 2, 1.5);
  // your own posts from the last 10 minutes go first (so you see what you just shared); older ones are left out
  const own = (p: Post) => p.author.id === me.id;
  const justPosted = list.filter((p) => own(p) && now - Date.parse(p.createdAt) < 10 * 60_000);
  const others = list.filter((p) => !own(p));
  const mine = others
    .filter((p) => affinity(p) > 0)
    .sort((a, b) => (1 + affinity(b)) * popularity(b) - (1 + affinity(a)) * popularity(a));
  const discover = others
    .filter((p) => affinity(p) === 0)
    .sort((a, b) => popularity(b) - popularity(a));
  const out: Post[] = [...justPosted];
  while (mine.length || discover.length) {
    out.push(...mine.splice(0, 4));
    if (discover.length) out.push(discover.shift()!);
  }
  return out;
}

// ---------- feed ----------

// Each caption has a photo picked to match it (Picsum id) or none for text posts, plus its topics.
type PostSeed = {
  by: string;
  caption: string;
  image?: number;
  topics: string[];
  location?: string;
};

const POST_SEED: PostSeed[] = [
  {
    by: 'u-1',
    caption: 'Sunday lunch at the new spot in Ikoyi. Worth every minute of the wait.',
    image: 163,
    topics: ['food'],
    location: 'Ikoyi, Lagos',
  },
  {
    by: 'u-2',
    caption: 'New desk setup. Productivity not guaranteed.',
    image: 2,
    topics: ['tech'],
  },
  {
    by: 'u-3',
    caption: 'Golden hour in Lekki never misses.',
    image: 108,
    topics: ['travel', 'nature'],
    location: 'Lekki, Lagos',
  },
  { by: 'u-4', caption: 'Super Eagles, what a finish. I am still shouting.', topics: ['football'] },
  {
    by: 'u-5',
    caption: 'Packed light for Accra this time: one bag, everything I need.',
    image: 26,
    topics: ['travel', 'fashion'],
  },
  { by: 'u-6', caption: 'Quiet mornings, strong coffee, long list.', image: 63, topics: ['food'] },
  {
    by: 'me',
    caption: "Last night's show. My ears are still ringing.",
    image: 158,
    topics: ['music'],
    location: 'Eko Hotel, Lagos',
  },
  {
    by: 'u-7',
    caption: 'If you know a good tailor on the Island, I am listening.',
    topics: ['fashion'],
  },
  {
    by: 'u-8',
    caption: 'Weekend project: finally restored the old turntable.',
    image: 39,
    topics: ['music', 'art'],
  },
  {
    by: 'u-9',
    caption: 'Small business owners, how are you handling delivery this month?',
    topics: ['business'],
  },
  {
    by: 'u-1',
    caption: 'The view from the 14th floor never gets old.',
    image: 122,
    topics: ['travel'],
    location: 'Victoria Island, Lagos',
  },
  { by: 'me', caption: 'Jollof debate settled. You are welcome.', topics: ['food', 'comedy'] },
  {
    by: 'u-2',
    caption: 'Third Mainland Bridge at 7am. Pray for me.',
    image: 88,
    topics: ['cars', 'comedy'],
  },
  { by: 'u-3', caption: 'New season, new shades.', image: 64, topics: ['fashion', 'beauty'] },
  {
    by: 'u-5',
    caption: 'Five years today. Still my favourite person.',
    image: 129,
    topics: ['relationships'],
  },
  {
    by: 'me',
    caption: 'Found a little night market off Allen. Lagos keeps surprising me.',
    image: 195,
    topics: ['food', 'travel'],
    location: 'Ikeja, Lagos',
  },
  {
    by: 'u-6',
    caption: 'Golden hour hits different when the week has been long.',
    image: 65,
    topics: ['photography'],
  },
  { by: 'u-9', caption: 'Night drives with the windows down.', image: 96, topics: ['cars'] },
  {
    by: 'u-4',
    caption: 'Morning walk before the city wakes up.',
    image: 17,
    topics: ['nature', 'fitness'],
  },
  {
    by: 'me',
    caption: 'Design tip: if everything is bold, nothing is.',
    topics: ['art', 'business'],
  },
  {
    by: 'u-7',
    caption: 'Took the long way home and found this.',
    image: 77,
    topics: ['nature', 'photography'],
  },
  {
    by: 'u-8',
    caption: 'Ten years in business this month. Thank you for every order.',
    topics: ['business', 'money'],
  },
];

const topicBySlug = (slug: string) => topics.find((t) => t.slug === slug)!;

export const posts: Post[] = POST_SEED.map((seed, i) => ({
  id: `p-${i + 1}`,
  author: sum(seed.by === 'me' ? me.id : seed.by),
  caption: seed.caption,
  media:
    seed.image !== undefined
      ? [{ id: `m-${i}`, url: picsum(seed.image), type: 'image', width: 800, height: 600 }]
      : [],
  taggedUsers: [],
  topics: seed.topics.map(topicBySlug),
  location: seed.location ?? null,
  likesCount: Math.round(12_400 / (i + 1)) + i * 37,
  commentsCount: 3 + ((i * 7) % 40),
  likedByMe: false,
  savedByMe: i % 6 === 2,
  createdAt: ago(i * 47 + 20),
}));

const COMMENT_BODIES = [
  'This is beautiful. Where was this taken?',
  'This made my whole day.',
  'Saving this for my trip in December.',
  'Okay, this is amazing.',
  'The colours here are unreal.',
  'You always find the best spots.',
  'Haha, I was there too. What a day.',
  'Following for more like this.',
];

export const comments: Comment[] = [
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `c-${i + 1}`,
    postId: '*', // mock: every post shares these
    parentId: null,
    author: sum(users[(i % 6) + 1].id),
    body: COMMENT_BODIES[i],
    likesCount: [128, 47, 19, 9, 6, 3, 2, 1][i],
    repliesCount: i === 1 ? 2 : 0,
    likedByMe: false,
    createdAt: ago(i * 30),
  })),
  ...[1, 2].map((n) => ({
    id: `c-2-r${n}`,
    postId: '*',
    parentId: 'c-2',
    author: sum(users[n + 3].id),
    body: n === 1 ? 'Agreed, the light here is something else.' : 'Same! Adding it to my list.',
    likesCount: 12 * n,
    repliesCount: 0,
    likedByMe: false,
    createdAt: ago(5 * n),
  })),
];

export const storyRings: StoryRing[] = users
  .slice(1, 8)
  .map((u) => ({ user: summary(u), hasUnseen: true }));

const STORY_CAPTIONS = ['Worth the early start.', 'Out tonight.', 'Best view in town.'];

// portrait photos (stories fill the screen), a slightly different set per person
const STORY_PHOTOS = [
  [17, 28, 15],
  [158, 39, 96],
  [122, 188, 164],
];

export const storiesFor = (userId: string): Story[] =>
  [0, 1, 2].map((i) => ({
    id: `s-${userId}-${i}`,
    author: sum(userId),
    media: {
      id: `sm-${userId}-${i}`,
      url: picsum(STORY_PHOTOS[i][(Number(userId.replace(/\D/g, '')) || 0) % 3], 720, 1280),
      type: 'image',
      width: 720,
      height: 1280,
    },
    caption: STORY_CAPTIONS[i],
    createdAt: ago(60 * (i + 1)),
  }));

// ---------- search ----------

export const recentSearches = ['Jollof rice', 'Afrobeats', 'Lagos traffic', 'Vintage watches'];

export const trending: TrendingTopic[] = [
  {
    id: 't-1',
    title: 'Detty December plans',
    subtitle: 'Travel · 5.6k posts',
    // poster frame from a Mixkit clip (free licence)
    thumbnailUrl: 'https://assets.mixkit.co/videos/1170/1170-thumb-720-0.jpg',
  },
  { id: 't-2', title: 'Lagos Fashion Week', subtitle: 'Fashion · 12.4k posts', thumbnailUrl: null },
  { id: 't-3', title: 'Super Eagles', subtitle: 'Football · 8.1k posts', thumbnailUrl: null },
  { id: 't-4', title: 'Jollof Rice Recipe', subtitle: 'Food · 4.2k posts', thumbnailUrl: null },
  { id: 't-5', title: 'Afrobeats Fridays', subtitle: 'Music · 3.9k posts', thumbnailUrl: null },
];

// ---------- notifications ----------

export const notifications: AppNotification[] = [
  {
    id: 'n-1',
    type: 'like',
    actor: sum('u-4'),
    title: 'Tunde Bakare',
    body: 'Liked your post',
    thumbnailUrl: picsum(158, 100, 100),
    read: false,
    createdAt: ago(20),
  },
  {
    id: 'n-2',
    type: 'reply',
    actor: sum('u-3'),
    title: 'Jakylin Frank',
    body: 'Replied to your comment',
    thumbnailUrl: picsum(195, 100, 100),
    read: true,
    createdAt: ago(90),
  },
  {
    id: 'n-3',
    type: 'points',
    actor: null,
    title: 'You',
    body: 'Earned 5 points for your post',
    thumbnailUrl: null,
    read: true,
    createdAt: ago(200),
  },
  {
    id: 'n-4',
    type: 'follow',
    actor: sum('u-3'),
    title: 'Jakylin Frank',
    body: 'Started following you',
    thumbnailUrl: null,
    read: true,
    createdAt: ago(60 * 24 * 2),
  },
  {
    id: 'n-5',
    type: 'badge',
    actor: null,
    title: 'Your rank',
    body: 'Has been upgraded to Casual',
    thumbnailUrl: null,
    read: true,
    createdAt: ago(60 * 24 * 3),
  },
  {
    id: 'n-6',
    type: 'points',
    actor: null,
    title: 'You',
    body: 'Earned a point for your activity',
    thumbnailUrl: null,
    read: true,
    createdAt: ago(60 * 24 * 4),
  },
  {
    id: 'n-7',
    type: 'follow',
    actor: sum('u-6'),
    title: 'Ajoke Silvia',
    body: 'Started following you',
    thumbnailUrl: null,
    read: true,
    createdAt: ago(60 * 24 * 12),
  },
  {
    id: 'n-8',
    type: 'comment',
    actor: sum('u-5'),
    title: 'David Ajikobi',
    body: 'Commented on your post',
    thumbnailUrl: picsum(158, 100, 100),
    read: true,
    createdAt: ago(60 * 24 * 15),
  },
];

// ---------- chat ----------

const PREVIEWS = [
  'Na to just persevere and pray, I dey for you bro',
  'Is the camper still available?',
  'Sent you the photos from Saturday',
  'Thanks for the follow!',
  'Can we move the call to 4?',
  'That jollof was unreal 😂',
  'Payment sent, check your wallet',
  'See you at the show tonight',
  'Love the new collection',
];

export const conversations: Conversation[] = users.slice(1, 10).map((u, i) => ({
  id: `conv-${u.id}`,
  otherUser: summary(u),
  lastMessage: PREVIEWS[i % PREVIEWS.length],
  lastSeenAt: ago(i % 3 === 2 ? 90 : i),
  unreadCount: [3, 1, 2][i] ?? 0,
  updatedAt: ago(i * 15),
}));

export const messages: Message[] = [
  {
    id: 'msg-1',
    conversationId: 'conv-u-1',
    senderId: 'u-1',
    body: 'Hi, Whats up',
    createdAt: ago(30),
    readAt: ago(29),
  },
  {
    id: 'msg-2',
    conversationId: 'conv-u-1',
    senderId: me.id,
    body: "I'm Good Hby\nHow's The Family",
    createdAt: ago(29),
    readAt: ago(28),
  },
  {
    id: 'msg-3',
    conversationId: 'conv-u-1',
    senderId: 'u-1',
    body: 'Omo Mehn,\nThings hard for me ooo, but we move',
    createdAt: ago(25),
    readAt: ago(24),
  },
  {
    id: 'msg-4',
    conversationId: 'conv-u-1',
    senderId: me.id,
    body: 'Ahh That one Go far oo\nEvery body dey go through alot oo',
    createdAt: ago(24),
    readAt: ago(23),
  },
  {
    id: 'msg-5',
    conversationId: 'conv-u-1',
    senderId: me.id,
    body: 'Na to just persevere and pray, we go all dey alright las las. I dey for you bro',
    createdAt: ago(23),
    readAt: null,
  },
];

// ---------- rewards ----------

export const badges: Omit<Badge, 'achieved'>[] = [
  { rank: 'Casual', pointsRequired: 100, payPerPost: 400 },
  { rank: 'Contributor', pointsRequired: 350, payPerPost: 800 },
  { rank: 'Enthusiast', pointsRequired: 700, payPerPost: 1500 },
  { rank: 'Legend', pointsRequired: 1400, payPerPost: 2000 },
];

// ---------- shorts: posts whose media is a vertical video ----------
// Sample clips from Mixkit (free licence, https://mixkit.co/license/). Fine for a demo; in production
// Shorts come from your users' uploads (see server/docs/10-stage-4.5-shorts.md).

const SHORT_SEED: [clipId: number, caption: string, authorId: string, topicIds: number[]][] = [
  [1214, 'Golden hour on the shore. Nothing else on the agenda.', 'u-1', [14, 24]],
  [51506, 'Atlantic swell against the rocks this morning.', 'u-2', [24, 16]],
  [51501, 'Flying low over the mangroves.', 'u-3', [14, 24]],
  [1280, 'Light, water, silence.', 'u-4', [15, 16]],
  [1197, 'The pier at first light.', 'u-5', [16, 14]],
  [1170, 'Sunset through the palms.', 'u-6', [14]],
  [1168, 'Spring, in slow motion.', 'u-1', [24]],
  [1968, 'Studio test: smoke and shadow.', 'u-3', [15, 16]],
];

export const shorts: Post[] = SHORT_SEED.map(([clip, caption, authorId, topicIds], i) => ({
  id: `sh-${i + 1}`,
  author: sum(authorId),
  caption,
  media: [
    {
      id: `sh-m-${i + 1}`,
      type: 'video',
      url: `https://assets.mixkit.co/videos/${clip}/${clip}-720.mp4`,
      thumbnailUrl: `https://assets.mixkit.co/videos/${clip}/${clip}-thumb-720-0.jpg`,
      width: 720,
      height: 1280,
      durationSec: 10 + ((i * 7) % 20),
      status: 'ready',
    },
  ],
  taggedUsers: [],
  topics: topicIds.map((id) => topics[id - 1]),
  location: null,
  likesCount: 48_200 - i * 3_910,
  commentsCount: 120 - i * 9,
  viewsCount: 1_240_000 - i * 97_000,
  likedByMe: false,
  savedByMe: false,
  createdAt: ago(35 + i * 95),
}));
posts.push(...shorts);

// profile post counts match what each profile actually shows
for (const u of users) {
  u.postsCount = posts.filter((p) => p.author.id === u.id).length;
}
me.wishlistCount = posts.filter((p) => p.savedByMe).length;

/** Simple cursor pagination over an array, to mimic the real API's Page<T>. */
export function paginate<T>(items: T[], cursor: string | null | undefined, size = 6) {
  const start = cursor ? Number(cursor) : 0;
  const end = start + size;
  return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
}

let idCounter = 1000;
export const newId = (prefix: string) => `${prefix}-${idCounter++}`;
