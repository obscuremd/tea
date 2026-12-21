import { Router } from 'express';
import { z } from 'zod';
import * as activity from '../lib/activity';
import { toPosts, toSummary, toUser } from '../lib/dto';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { decodeCursor, olderThan, pageOf } from '../lib/pagination';
import { AFFINITY, TOPICS } from '../lib/topics';
import { cursor, objectId, parse } from '../lib/validate';
import { me, optionalAuth, requireAuth } from '../middleware/auth';
import { RefreshToken } from '../models/Auth';
import { Conversation, Message } from '../models/Chat';
import {
  Comment,
  CommentLike,
  Follow,
  Like,
  MediaFile,
  Notification,
  Post,
  PostView,
  Save,
  Story,
} from '../models/Social';
import { User } from '../models/User';

export const usersRouter = Router();

const username = z
  .string()
  .trim()
  .min(3, 'Usernames are 3–20 characters')
  .max(20, 'Usernames are 3–20 characters')
  .regex(/^[A-Za-z0-9_.]+$/, 'Use letters, numbers, dots and underscores');
const shortText = (max: number) => z.string().trim().max(max);
const url = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https:\/\//.test(v), 'Must be an https:// link');

async function loadMe(req: Parameters<typeof me>[0]) {
  const user = await User.findById(me(req));
  if (!user) throw notFound('Your account no longer exists.');
  return user;
}

async function ensureUsernameFree(name: string, myId: string) {
  const taken = await User.exists({ usernameKey: name.toLowerCase(), _id: { $ne: myId } });
  if (taken) throw conflict(`@${name} is taken. Try another.`, 'username_taken');
}

const validTopicIds = new Set(TOPICS.map((t) => t.id));

/** What each route accepts. The routes validate with these, and src/docs builds the API docs from them. */
export const userInputs = {
  onboarding: z.object({
    username,
    firstName: shortText(40).min(1, 'Enter your first name'),
    lastName: shortText(40),
    phone: shortText(30),
    address: shortText(200),
    avatarUrl: url.nullable(),
  }),
  updateMe: z.object({
    displayName: shortText(60).min(1, 'Enter a name').optional(),
    username: username.optional(),
    bio: shortText(300).optional(),
    location: shortText(80).optional(),
    website: shortText(200).optional(),
    avatarUrl: url.nullable().optional(),
    coverUrl: url.nullable().optional(),
  }),
  interests: z.object({
    topicIds: z
      .array(
        z
          .number()
          .int()
          .refine((id) => validTopicIds.has(id), 'Unknown topic')
      )
      .max(24),
  }),
  postsQuery: z.object({ tab: z.enum(['posts', 'tagged', 'wishlist']).default('posts'), cursor }),
};

/** GET /users/me */
usersRouter.get('/me', requireAuth, async (req, res) => {
  res.json(await toUser(await loadMe(req), me(req)));
});

/** POST /users/me/onboarding: the "About you" step after sign-up */
usersRouter.post('/me/onboarding', requireAuth, async (req, res) => {
  const body = parse(userInputs.onboarding, req.body);
  const user = await loadMe(req);
  await ensureUsernameFree(body.username, me(req));
  user.username = body.username;
  user.usernameKey = body.username.toLowerCase();
  user.displayName = `${body.firstName} ${body.lastName}`.trim();
  user.phone = body.phone || null;
  user.address = body.address || null;
  if (body.avatarUrl) user.avatarUrl = body.avatarUrl;
  await user.save();
  res.json(await toUser(user, me(req)));
});

/** PATCH /users/me */
usersRouter.patch('/me', requireAuth, async (req, res) => {
  const body = parse(userInputs.updateMe, req.body);
  const user = await loadMe(req);
  if (body.username && body.username !== user.username) {
    await ensureUsernameFree(body.username, me(req));
    user.username = body.username;
    user.usernameKey = body.username.toLowerCase();
  }
  if (body.displayName !== undefined) user.displayName = body.displayName;
  if (body.bio !== undefined) user.bio = body.bio || null;
  if (body.location !== undefined) user.location = body.location || null;
  if (body.website !== undefined) {
    user.website = body.website.replace(/^https?:\/\//, '').replace(/\/$/, '') || null;
  }
  if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl || null;
  if (body.coverUrl !== undefined) user.coverUrl = body.coverUrl || null;
  await user.save();
  res.json(await toUser(user, me(req)));
});

/** DELETE /users/me: deletes the account and everything it made */
usersRouter.delete('/me', requireAuth, async (req, res) => {
  const id = me(req);
  const posts = await Post.find({ author: id }, { _id: 1 });
  const postIds = posts.map((p) => p._id);
  const follows = await Follow.find({ $or: [{ follower: id }, { following: id }] });
  // keep other people's follower/following counts right
  for (const f of follows) {
    if (String(f.follower) === id)
      await User.updateOne({ _id: f.following }, { $inc: { followersCount: -1 } });
    else await User.updateOne({ _id: f.follower }, { $inc: { followingCount: -1 } });
  }
  const conversations = await Conversation.find({ members: id }, { _id: 1 });
  await Promise.all([
    Follow.deleteMany({ _id: { $in: follows.map((f) => f._id) } }),
    Post.deleteMany({ author: id }),
    Comment.deleteMany({ $or: [{ author: id }, { post: { $in: postIds } }] }),
    Like.deleteMany({ $or: [{ user: id }, { post: { $in: postIds } }] }),
    Save.deleteMany({ $or: [{ user: id }, { post: { $in: postIds } }] }),
    CommentLike.deleteMany({ user: id }),
    PostView.deleteMany({ user: id }),
    Story.deleteMany({ author: id }),
    MediaFile.deleteMany({ owner: id }),
    Notification.deleteMany({ $or: [{ user: id }, { actor: id }] }),
    Message.deleteMany({ conversation: { $in: conversations.map((c) => c._id) } }),
    Conversation.deleteMany({ members: id }),
    RefreshToken.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });
  res.status(204).end();
});

/** GET /users/me/interests → topic ids */
usersRouter.get('/me/interests', requireAuth, async (req, res) => {
  res.json((await loadMe(req)).interests);
});

/** PUT /users/me/interests { topicIds } */
usersRouter.put('/me/interests', requireAuth, async (req, res) => {
  const body = parse(userInputs.interests, req.body);
  const user = await loadMe(req);
  const before = new Set(user.interests);
  const after = new Set(body.topicIds);
  // picking a topic gives it a head start in For You; un-picking takes it back
  for (const t of after)
    if (!before.has(t))
      user.topicScores.set(String(t), (user.topicScores.get(String(t)) ?? 0) + AFFINITY.picked);
  for (const t of before)
    if (!after.has(t))
      user.topicScores.set(String(t), (user.topicScores.get(String(t)) ?? 0) - AFFINITY.picked);
  user.interests = [...after];
  await user.save();
  res.status(204).end();
});

/** GET /users/suggested: "People to follow" (popular people you don't follow yet) */
usersRouter.get('/suggested', requireAuth, async (req, res) => {
  const following = await Follow.find({ follower: me(req) }, { following: 1 });
  const exclude = [me(req), ...following.map((f) => String(f.following))];
  const users = await User.find({ _id: { $nin: exclude }, usernameKey: { $type: 'string' } })
    .sort({ followersCount: -1, createdAt: -1 })
    .limit(12);
  res.json(users.map((u) => ({ ...toSummary(u), isFollowing: false })));
});

/** GET /users/:id ("me" works too) */
usersRouter.get('/:id', optionalAuth, async (req, res) => {
  const id = req.params.id === 'me' ? req.userId : parse(objectId, req.params.id);
  if (!id) throw notFound('Sign in to see your profile.');
  const user = await User.findById(id);
  if (!user) throw notFound('This account doesn’t exist.');
  res.json(await toUser(user, req.userId ?? null));
});

/** GET /users/:id/posts?tab=posts|tagged|wishlist&cursor= */
usersRouter.get('/:id/posts', optionalAuth, async (req, res) => {
  const id = req.params.id === 'me' ? req.userId : parse(objectId, req.params.id);
  if (!id) throw notFound();
  const q = parse(userInputs.postsQuery, req.query);
  const limit = 20;
  if (q.tab === 'wishlist') {
    if (id !== req.userId) throw forbidden('Saved posts are private.');
    const saves = await Save.find({ user: id, ...olderThan(decodeCursor(q.cursor)) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1);
    const page = pageOf(saves, limit);
    const posts = await Post.find({ _id: { $in: page.items.map((s) => s.get('post')) } });
    const order = new Map(page.items.map((s, i) => [String(s.get('post')), i]));
    posts.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
    res.json({ items: await toPosts(posts, req.userId ?? null), nextCursor: page.nextCursor });
    return;
  }
  const filter = q.tab === 'posts' ? { author: id } : { taggedUsers: id };
  const rows = await Post.find({ ...filter, ...olderThan(decodeCursor(q.cursor)) })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);
  const page = pageOf(rows, limit);
  res.json({ items: await toPosts(page.items, req.userId ?? null), nextCursor: page.nextCursor });
});

/** POST /users/:id/follow */
usersRouter.post('/:id/follow', requireAuth, async (req, res) => {
  const id = parse(objectId, req.params.id);
  if (id === me(req)) throw badRequest('You can’t follow yourself.', 'self_follow');
  const [target, actor] = await Promise.all([User.findById(id), User.findById(me(req))]);
  if (!target || !actor) throw notFound('This account doesn’t exist.');
  const created = await Follow.updateOne(
    { follower: me(req), following: id },
    { $setOnInsert: { follower: me(req), following: id } },
    { upsert: true }
  );
  if (created.upsertedCount) {
    await Promise.all([
      User.updateOne({ _id: id }, { $inc: { followersCount: 1 } }),
      User.updateOne({ _id: me(req) }, { $inc: { followingCount: 1 } }),
      activity.notify({
        user: id,
        type: 'follow',
        actor,
        title: actor.displayName || actor.username || 'Someone',
        body: 'Started following you',
      }),
    ]);
  }
  res.status(204).end();
});

/** DELETE /users/:id/follow */
usersRouter.delete('/:id/follow', requireAuth, async (req, res) => {
  const id = parse(objectId, req.params.id);
  const removed = await Follow.deleteOne({ follower: me(req), following: id });
  if (removed.deletedCount) {
    await Promise.all([
      User.updateOne({ _id: id }, { $inc: { followersCount: -1 } }),
      User.updateOne({ _id: me(req) }, { $inc: { followingCount: -1 } }),
    ]);
  }
  res.status(204).end();
});
