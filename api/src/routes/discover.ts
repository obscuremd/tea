import { Router } from 'express';
import { z } from 'zod';
import type { RewardsSummary, StoryRing, TrendingTopic } from '@contract/api-types';
import { deliveryUrls, signUpload, verifyUpload } from '../lib/cloudinary';
import { summariesById, toMedia, toNotifications, toPosts, toSummary } from '../lib/dto';
import { badRequest, notFound } from '../lib/errors';
import { decodeCursor, olderThan, pageOf } from '../lib/pagination';
import { BADGES, rankFor, TOPICS, topicById } from '../lib/topics';
import { cursor, objectId, parse } from '../lib/validate';
import { me, optionalAuth, requireAuth } from '../middleware/auth';
import { Follow, MediaFile, Notification, Post, Story } from '../models/Social';
import { User } from '../models/User';

export const topicsRouter = Router();
export const searchRouter = Router();
export const trendingRouter = Router();
export const notificationsRouter = Router();
export const storiesRouter = Router();
export const mediaRouter = Router();
export const rewardsRouter = Router();

/** What each route accepts. The routes validate with these, and src/docs builds the API docs from them. */
export const discoverInputs = {
  searchQuery: z.object({
    q: z.string().trim().max(80).default(''),
    type: z.enum(['all', 'users', 'posts']).default('all'),
  }),
  recentSearch: z.object({ q: z.string().trim().max(80) }),
  notificationsQuery: z.object({ cursor }),
  createStory: z.object({ mediaId: objectId, caption: z.string().trim().max(200).default('') }),
  mediaSign: z.object({ type: z.enum(['image', 'video']).default('image') }),
  registerMedia: z.object({
    publicId: z.string().min(1).max(300),
    version: z.coerce.number().int().positive(),
    signature: z.string().min(10).max(100),
    type: z.enum(['image', 'video']),
    width: z.number().int().min(0).max(20_000).default(0),
    height: z.number().int().min(0).max(20_000).default(0),
    durationSec: z.number().min(0).max(3600).nullable().optional(),
  }),
};

/** GET /topics */
topicsRouter.get('/', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=86400').json(TOPICS);
});

// ---------- search ----------

/** Turns user text into a safe, case-insensitive "contains" pattern (no regex injection). */
const contains = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** GET /search?q=&type=all|users|posts */
searchRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(discoverInputs.searchQuery, req.query);
  const viewer = req.userId ?? null;
  if (!q.q) {
    res.json({ users: [], posts: [] });
    return;
  }
  const pattern = contains(q.q.replace(/^@/, ''));
  const topicIds = TOPICS.filter((t) => pattern.test(t.name) || pattern.test(t.slug)).map(
    (t) => t.id
  );
  const [users, posts, follows] = await Promise.all([
    q.type === 'posts'
      ? []
      : User.find({
          usernameKey: { $type: 'string' },
          $or: [{ username: pattern }, { displayName: pattern }],
        })
          .sort({ followersCount: -1 })
          .limit(20),
    q.type === 'users'
      ? []
      : Post.find({
          $or: [
            { caption: pattern },
            { location: pattern },
            ...(topicIds.length ? [{ topicIds: { $in: topicIds } }] : []),
          ],
        })
          .sort({ likesCount: -1, createdAt: -1 })
          .limit(30),
    viewer ? Follow.find({ follower: viewer }, { following: 1 }) : [],
  ]);
  const following = new Set(follows.map((f) => String(f.following)));
  res.json({
    users: users.map((u) => ({ ...toSummary(u), isFollowing: following.has(String(u._id)) })),
    posts: await toPosts(posts, viewer),
  });
});

/** GET /search/recent */
searchRouter.get('/recent', requireAuth, async (req, res) => {
  const user = await User.findById(me(req), { recentSearches: 1 });
  res.json(user?.recentSearches ?? []);
});

/** POST /search/recent { q }: remember a search the user committed to (keeps the newest 8) */
searchRouter.post('/recent', requireAuth, async (req, res) => {
  const { q } = parse(discoverInputs.recentSearch, req.body);
  if (q.length >= 2) {
    await User.updateOne({ _id: me(req) }, { $pull: { recentSearches: q } });
    await User.updateOne(
      { _id: me(req) },
      { $push: { recentSearches: { $each: [q], $position: 0, $slice: 8 } } }
    );
  }
  res.status(204).end();
});

/** DELETE /search/recent: clear the list */
searchRouter.delete('/recent', requireAuth, async (req, res) => {
  await User.updateOne({ _id: me(req) }, { recentSearches: [] });
  res.status(204).end();
});

/** GET /trending: the topics with the most posts in the last two weeks */
trendingRouter.get('/', async (_req, res) => {
  const since = new Date(Date.now() - 14 * 86_400_000);
  const rows = await Post.aggregate<{ _id: number; count: number; likes: number }>([
    { $match: { createdAt: { $gte: since }, topicIds: { $ne: [] } } },
    { $unwind: '$topicIds' },
    { $group: { _id: '$topicIds', count: { $sum: 1 }, likes: { $sum: '$likesCount' } } },
    { $sort: { count: -1, likes: -1 } },
    { $limit: 8 },
  ]);
  const items: TrendingTopic[] = [];
  for (const row of rows) {
    const topic = topicById.get(row._id);
    if (!topic) continue;
    const cover = await Post.findOne({ topicIds: row._id, 'media.0': { $exists: true } }).sort({
      likesCount: -1,
      createdAt: -1,
    });
    const m = cover?.media[0];
    items.push({
      id: topic.slug,
      title: topic.name,
      subtitle: `${row.count} ${row.count === 1 ? 'post' : 'posts'} this week`,
      thumbnailUrl: m ? (m.type === 'video' ? (m.thumbnailUrl ?? null) : m.url) : null,
    });
  }
  res.json(items);
});

// ---------- notifications ----------

/** GET /notifications?cursor= */
notificationsRouter.get('/', requireAuth, async (req, res) => {
  const q = parse(discoverInputs.notificationsQuery, req.query);
  const rows = await Notification.find({ user: me(req), ...olderThan(decodeCursor(q.cursor)) })
    .sort({ createdAt: -1, _id: -1 })
    .limit(41);
  const page = pageOf(rows, 40);
  res.json({ items: await toNotifications(page.items), nextCursor: page.nextCursor });
});

/** GET /notifications/unread-count */
notificationsRouter.get('/unread-count', requireAuth, async (req, res) => {
  res.json({ count: await Notification.countDocuments({ user: me(req), read: false }) });
});

/** POST /notifications/read-all */
notificationsRouter.post('/read-all', requireAuth, async (req, res) => {
  await Notification.updateMany({ user: me(req), read: false }, { read: true });
  res.status(204).end();
});

// ---------- stories ----------

const active = () => ({ expiresAt: { $gt: new Date() } });

/** GET /stories: you and the people you follow who have a story up */
storiesRouter.get('/', requireAuth, async (req, res) => {
  const follows = await Follow.find({ follower: me(req) }, { following: 1 });
  const authors = [me(req), ...follows.map((f) => String(f.following))];
  const stories = await Story.find({ author: { $in: authors }, ...active() }).sort({
    createdAt: -1,
  });
  const byAuthor = new Map<string, boolean>();
  for (const s of stories) {
    const unseen = !s.seenBy.some((id) => String(id) === me(req));
    byAuthor.set(String(s.author), (byAuthor.get(String(s.author)) ?? false) || unseen);
  }
  const summary = await summariesById([...byAuthor.keys()]);
  const rings: StoryRing[] = [...byAuthor.entries()]
    .filter(([author]) => author !== me(req))
    .map(([author, hasUnseen]) => ({ user: summary(author), hasUnseen }))
    .sort((a, b) => Number(b.hasUnseen) - Number(a.hasUnseen));
  res.json(rings);
});

/** POST /stories { mediaId, caption }: up for 24 hours */
storiesRouter.post('/', requireAuth, async (req, res) => {
  const body = parse(discoverInputs.createStory, req.body);
  const file = await MediaFile.findOne({ _id: body.mediaId, owner: me(req) });
  if (!file) throw badRequest('The photo didn’t finish uploading. Try again.', 'media_missing');
  const story = await Story.create({
    author: me(req),
    media: {
      url: file.url,
      type: file.type,
      width: file.width,
      height: file.height,
      thumbnailUrl: file.thumbnailUrl,
      durationSec: file.durationSec,
      publicId: file.publicId,
    },
    caption: body.caption,
    expiresAt: new Date(Date.now() + 86_400_000),
  });
  const author = await summariesById([me(req)]);
  res.status(201).json({
    id: String(story._id),
    author: author(me(req)),
    media: toMedia(story.media),
    caption: story.caption,
    createdAt: story.createdAt.toISOString(),
  });
});

/** GET /stories/:userId: their active stories, oldest first; marks them seen */
storiesRouter.get('/:userId', requireAuth, async (req, res) => {
  const userId = parse(objectId, req.params.userId);
  const stories = await Story.find({ author: userId, ...active() }).sort({ createdAt: 1 });
  if (stories.length) {
    await Story.updateMany(
      { _id: { $in: stories.map((s) => s._id) } },
      { $addToSet: { seenBy: me(req) } }
    );
  }
  const author = await summariesById([userId]);
  res.json(
    stories.map((s) => ({
      id: String(s._id),
      author: author(s.author),
      media: toMedia(s.media),
      caption: s.caption,
      createdAt: s.createdAt.toISOString(),
    }))
  );
});

// ---------- media ----------

/** POST /media/sign { type }: permission to upload one file straight to Cloudinary */
mediaRouter.post('/sign', requireAuth, (req, res) => {
  const body = parse(discoverInputs.mediaSign, req.body ?? {});
  res.json(signUpload(me(req), body.type));
});

/** POST /media: register what Cloudinary returned → a Media id to put in a post, story or profile */
mediaRouter.post('/', requireAuth, async (req, res) => {
  const body = parse(discoverInputs.registerMedia, req.body);
  if (!body.publicId.startsWith(`tea/${me(req)}/`))
    throw badRequest('That upload belongs to someone else.', 'media_foreign');
  if (!verifyUpload(body.publicId, body.version, body.signature)) {
    throw badRequest('We couldn’t verify that upload. Try again.', 'media_unverified');
  }
  if (body.type === 'video' && (body.durationSec ?? 0) > 60.5) {
    throw badRequest('Shorts can be up to 60 seconds.', 'video_too_long');
  }
  const urls = deliveryUrls(body.publicId, body.type);
  const file = await MediaFile.create({
    owner: me(req),
    publicId: body.publicId,
    type: body.type,
    width: body.width,
    height: body.height,
    durationSec: body.type === 'video' ? (body.durationSec ?? null) : null,
    ...urls,
  });
  res.status(201).json({
    id: String(file._id),
    url: file.url,
    type: file.type,
    width: file.width,
    height: file.height,
    thumbnailUrl: file.thumbnailUrl,
    durationSec: file.durationSec,
    status: 'ready',
  });
});

// ---------- rewards ----------

/** GET /rewards/me */
rewardsRouter.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(me(req), { points: 1 });
  if (!user) throw notFound();
  const rank = rankFor(user.points);
  const next = BADGES.find((b) => b.pointsRequired > user.points) ?? null;
  const summary: RewardsSummary = {
    points: user.points,
    rank,
    nextRank: next?.rank ?? null,
    nextRankPoints: next?.pointsRequired ?? null,
    badges: BADGES.map((b) => ({ ...b, achieved: user.points >= b.pointsRequired })),
  };
  res.json(summary);
});
