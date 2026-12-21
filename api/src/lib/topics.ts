import type { Badge, Rank, Topic } from '@contract/api-types';

/** The fixed topic list. Ids never change (users' interests and posts store them). */
export const TOPICS: Topic[] = (
  [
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
  ] as const
).map(([id, name, slug, emoji]) => ({ id, name, slug, emoji }));

export const topicById = new Map(TOPICS.map((t) => [t.id, t]));
export const topicBySlug = new Map(TOPICS.map((t) => [t.slug, t]));

/** How much each action moves a user's interest in a post's topics (For You ranking). */
export const AFFINITY = {
  picked: 10,
  like: 2,
  comment: 3,
  share: 4,
  save: 3,
  view: 1,
  notInterested: -6,
  max: 50,
} as const;

/** Points and ranks (Rewards). */
export const POINTS = { start: 1, post: 5, comment: 1, like: 1 } as const;

export const BADGES: Omit<Badge, 'achieved'>[] = [
  { rank: 'Casual', pointsRequired: 100, payPerPost: 400 },
  { rank: 'Contributor', pointsRequired: 350, payPerPost: 800 },
  { rank: 'Enthusiast', pointsRequired: 700, payPerPost: 1500 },
  { rank: 'Legend', pointsRequired: 1400, payPerPost: 2000 },
];

/** Everyone starts as Casual; each threshold reached moves you up. */
export function rankFor(points: number): Rank {
  let rank: Rank = 'Casual';
  for (const b of BADGES) if (points >= b.pointsRequired) rank = b.rank;
  return rank;
}
