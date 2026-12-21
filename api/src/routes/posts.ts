import { Router } from 'express';
import { z } from 'zod';
import { addPoints, bumpTopics, notify } from '../lib/activity';
import { nameOf, toComments, toPosts } from '../lib/dto';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { decodeCursor, decodeOffset, encodeOffset, olderThan, pageOf } from '../lib/pagination';
import { AFFINITY, POINTS, topicById, topicBySlug } from '../lib/topics';
import { cursor, objectId, parse } from '../lib/validate';
import { me, optionalAuth, requireAuth } from '../middleware/auth';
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
  type PostDoc,
} from '../models/Social';
import { User } from '../models/User';

export const postsRouter = Router();
export const feedRouter = Router();
export const commentsRouter = Router();

const PAGE = 15;

async function loadPost(id: unknown) {
  const post = await Post.findById(parse(objectId, id));
  if (!post) throw notFound('This post was deleted.');
  return post;
}

/**
 * For You: recent posts ranked by how much you like their topics, how popular they are and how new
 * they are (newer and more-liked rises; topics you engage with get a boost). Simple, and good enough
 * until the C# backend's ranking service takes over.
 */
function rank(
  posts: PostDoc[],
  scores: Map<string, number>,
  followingIds: Set<string>,
  myId: string | null
) {
  const now = Date.now();
  const scored = posts.map((p) => {
    const ageHours = (now - p.createdAt.getTime()) / 3_600_000;
    const affinity = p.topicIds.reduce((sum, t) => sum + (scores.get(String(t)) ?? 0), 0);
    const popularity = Math.log1p(p.likesCount + 2 * p.commentsCount + p.viewsCount / 20);
    const social = followingIds.has(String(p.author)) ? 1.5 : 1;
    const own = myId === String(p.author) ? 0.6 : 1; // don't drown your own feed in your posts
    const score =
      ((1 + Math.max(0, affinity) / 10) * (1 + popularity) * social * own) /
      Math.pow(ageHours + 2, 1.3);
    return { p, score };
  });
  return scored.sort((a, b) => b.score - a.score).map((s) => s.p);
}

/** What each route accepts. The routes validate with these, and src/docs builds the API docs from them. */
export const postInputs = {
  feedQuery: z.object({
    tab: z.enum(['for-you', 'friends', 'shorts']).default('for-you'),
    cursor,
    topic: z.string().trim().max(40).optional().nullable(),
  }),
  createPost: z.object({
    caption: z.string().trim().max(2200, 'Captions are up to 2,200 characters'),
    mediaIds: z.array(objectId).max(10, 'Up to 10 photos').default([]),
    taggedUserIds: z.array(objectId).max(15, 'Tag up to 15 people').default([]),
    topicIds: z
      .array(
        z
          .number()
          .int()
          .refine((id) => topicById.has(id), 'Unknown topic')
      )
      .max(3, 'Pick up to 3 topics')
      .default([]),
    location: z.string().trim().max(80).nullable().default(null),
  }),
  updatePost: z.object({
    caption: z.string().trim().max(2200).optional(),
    location: z.string().trim().max(80).nullable().optional(),
  }),
  commentsQuery: z.object({ cursor }),
  createComment: z.object({
    body: z
      .string()
      .trim()
      .min(1, 'Write a comment')
      .max(1000, 'Comments are up to 1,000 characters'),
    parentId: objectId.nullable().default(null),
  }),
};

/** GET /feed?tab=for-you|friends|shorts&cursor=&topic= */
feedRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(postInputs.feedQuery, req.query);
  const viewer = req.userId ?? null;
  const topic = q.topic ? topicBySlug.get(q.topic) : null;
  if (q.topic && !topic) throw badRequest('Unknown topic', 'unknown_topic');
  const topicFilter = topic ? { topicIds: topic.id } : {};

  if (q.tab === 'for-you' && !topic) {
    const [user, follows, candidates] = await Promise.all([
      viewer ? User.findById(viewer, { topicScores: 1 }) : null,
      viewer ? Follow.find({ follower: viewer }, { following: 1 }) : [],
      Post.find({}).sort({ createdAt: -1 }).limit(300),
    ]);
    const ranked = rank(
      candidates,
      user?.topicScores ?? new Map(),
      new Set(follows.map((f) => String(f.following))),
      viewer
    );
    const offset = decodeOffset(q.cursor);
    const slice = ranked.slice(offset, offset + PAGE);
    res.json({
      items: await toPosts(slice, viewer),
      nextCursor: offset + PAGE < ranked.length ? encodeOffset(offset + PAGE) : null,
    });
    return;
  }

  let filter: Record<string, unknown> = { ...topicFilter };
  if (q.tab === 'shorts') filter.isShort = true;
  if (q.tab === 'friends') {
    if (!viewer) {
      res.json({ items: [], nextCursor: null });
      return;
    }
    const follows = await Follow.find({ follower: viewer }, { following: 1 });
    filter = { ...filter, author: { $in: [viewer, ...follows.map((f) => f.following)] } };
  }
  const rows = await Post.find({ ...filter, ...olderThan(decodeCursor(q.cursor)) })
    .sort({ createdAt: -1, _id: -1 })
    .limit(PAGE + 1);
  const page = pageOf(rows, PAGE);
  res.json({ items: await toPosts(page.items, viewer), nextCursor: page.nextCursor });
});

/** POST /posts { caption, mediaIds, taggedUserIds, topicIds, location } */
postsRouter.post('/', requireAuth, async (req, res) => {
  const body = parse(postInputs.createPost, req.body);
  const files = await MediaFile.find({ _id: { $in: body.mediaIds }, owner: me(req) });
  if (files.length !== body.mediaIds.length)
    throw badRequest('Some photos didn’t finish uploading. Try again.', 'media_missing');
  const ordered = body.mediaIds.map((id) => files.find((f) => String(f._id) === id)!);
  const videos = ordered.filter((f) => f.type === 'video');
  if (videos.length && ordered.length > 1)
    throw badRequest('A Short is one video on its own.', 'short_mixed');
  if (!body.caption && !ordered.length)
    throw badRequest('Write something or add a photo.', 'empty_post');

  const tagged = await User.find({ _id: { $in: body.taggedUserIds } }, { _id: 1 });
  const post = await Post.create({
    author: me(req),
    caption: body.caption,
    media: ordered.map((f) => ({
      url: f.url,
      type: f.type,
      width: f.width,
      height: f.height,
      thumbnailUrl: f.thumbnailUrl,
      durationSec: f.durationSec,
      publicId: f.publicId,
    })),
    taggedUsers: tagged.map((u) => u._id),
    topicIds: [...new Set(body.topicIds)],
    location: body.location || null,
    isShort: videos.length === 1,
  });
  await Promise.all([
    User.updateOne({ _id: me(req) }, { $inc: { postsCount: 1 } }),
    addPoints(me(req), POINTS.post),
    bumpTopics(me(req), post.topicIds, AFFINITY.like),
  ]);
  const [dto] = await toPosts([post], me(req));
  res.status(201).json(dto);
});

/** GET /posts/:id */
postsRouter.get('/:id', optionalAuth, async (req, res) => {
  const [dto] = await toPosts([await loadPost(req.params.id)], req.userId ?? null);
  res.json(dto);
});

/** PATCH /posts/:id { caption?, location? } (author only) */
postsRouter.patch('/:id', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  if (String(post.author) !== me(req)) throw forbidden('You can only edit your own posts.');
  const body = parse(postInputs.updatePost, req.body);
  if (body.caption !== undefined) post.caption = body.caption;
  if (body.location !== undefined) post.location = body.location || null;
  await post.save();
  const [dto] = await toPosts([post], me(req));
  res.json(dto);
});

/** DELETE /posts/:id (author only) */
postsRouter.delete('/:id', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  if (String(post.author) !== me(req)) throw forbidden('You can only delete your own posts.');
  await Promise.all([
    post.deleteOne(),
    Comment.deleteMany({ post: post._id }),
    Like.deleteMany({ post: post._id }),
    Save.deleteMany({ post: post._id }),
    PostView.deleteMany({ post: post._id }),
    Notification.deleteMany({ post: post._id }),
    User.updateOne({ _id: me(req) }, { $inc: { postsCount: -1 } }),
  ]);
  res.status(204).end();
});

/** POST /posts/:id/like */
postsRouter.post('/:id/like', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const result = await Like.updateOne(
    { user: me(req), post: post._id },
    { $setOnInsert: { user: me(req), post: post._id } },
    { upsert: true }
  );
  if (result.upsertedCount) {
    const actor = await User.findById(me(req));
    await Promise.all([
      Post.updateOne({ _id: post._id }, { $inc: { likesCount: 1 } }),
      bumpTopics(me(req), post.topicIds, AFFINITY.like),
      addPoints(me(req), POINTS.like),
      notify({
        user: post.author,
        type: 'like',
        actor,
        title: actor ? nameOf(actor) : 'Someone',
        body: 'Liked your post',
        post,
      }),
    ]);
  }
  res.status(204).end();
});

/** DELETE /posts/:id/like */
postsRouter.delete('/:id/like', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const removed = await Like.deleteOne({ user: me(req), post: post._id });
  if (removed.deletedCount) {
    await Promise.all([
      Post.updateOne({ _id: post._id, likesCount: { $gt: 0 } }, { $inc: { likesCount: -1 } }),
      bumpTopics(me(req), post.topicIds, -AFFINITY.like),
      addPoints(me(req), -POINTS.like),
    ]);
  }
  res.status(204).end();
});

/** POST /posts/:id/save · DELETE /posts/:id/save (bookmarks) */
postsRouter.post('/:id/save', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const result = await Save.updateOne(
    { user: me(req), post: post._id },
    { $setOnInsert: { user: me(req), post: post._id } },
    { upsert: true }
  );
  if (result.upsertedCount) await bumpTopics(me(req), post.topicIds, AFFINITY.save);
  res.status(204).end();
});
postsRouter.delete('/:id/save', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  await Save.deleteOne({ user: me(req), post: post._id });
  res.status(204).end();
});

/** POST /posts/:id/view: a Short started playing (counted once per person per day) */
postsRouter.post('/:id/view', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const day = new Date().toISOString().slice(0, 10);
  const result = await PostView.updateOne(
    { user: me(req), post: post._id, day },
    { $setOnInsert: { user: me(req), post: post._id, day } },
    { upsert: true }
  );
  if (result.upsertedCount) {
    await Promise.all([
      Post.updateOne({ _id: post._id }, { $inc: { viewsCount: 1 } }),
      bumpTopics(me(req), post.topicIds, AFFINITY.view),
    ]);
  }
  res.status(204).end();
});

/** POST /posts/:id/share: sharing counts as strong interest */
postsRouter.post('/:id/share', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  await bumpTopics(me(req), post.topicIds, AFFINITY.share);
  res.status(204).end();
});

/** POST /posts/:id/not-interested: show less like this */
postsRouter.post('/:id/not-interested', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  await bumpTopics(me(req), post.topicIds, AFFINITY.notInterested);
  res.status(204).end();
});

/** GET /posts/:id/comments?cursor=  (top-level, newest first) */
postsRouter.get('/:id/comments', optionalAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const q = parse(postInputs.commentsQuery, req.query);
  const rows = await Comment.find({
    post: post._id,
    parent: null,
    ...olderThan(decodeCursor(q.cursor)),
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(31);
  const page = pageOf(rows, 30);
  res.json({
    items: await toComments(page.items, req.userId ?? null),
    nextCursor: page.nextCursor,
  });
});

/** POST /posts/:id/comments { body, parentId } */
postsRouter.post('/:id/comments', requireAuth, async (req, res) => {
  const post = await loadPost(req.params.id);
  const body = parse(postInputs.createComment, req.body);
  const parent = body.parentId
    ? await Comment.findOne({ _id: body.parentId, post: post._id })
    : null;
  if (body.parentId && !parent) throw notFound('That comment was deleted.');
  // replies to replies hang off the top-level comment (one level of threading, like the app shows)
  const rootId = parent ? (parent.parent ?? parent._id) : null;
  const comment = await Comment.create({
    post: post._id,
    author: me(req),
    parent: rootId,
    body: body.body,
  });
  const actor = await User.findById(me(req));
  const name = actor ? nameOf(actor) : 'Someone';
  await Promise.all([
    Post.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } }),
    rootId ? Comment.updateOne({ _id: rootId }, { $inc: { repliesCount: 1 } }) : null,
    bumpTopics(me(req), post.topicIds, AFFINITY.comment),
    addPoints(me(req), POINTS.comment),
    parent
      ? notify({
          user: parent.author,
          type: 'reply',
          actor,
          title: name,
          body: 'Replied to your comment',
          post,
        })
      : null,
    !parent || String(parent.author) !== String(post.author)
      ? notify({
          user: post.author,
          type: 'comment',
          actor,
          title: name,
          body: 'Commented on your post',
          post,
        })
      : null,
  ]);
  const [dto] = await toComments([comment], me(req));
  res.status(201).json(dto);
});

/** GET /comments/:id/replies (oldest first, so a thread reads top to bottom) */
commentsRouter.get('/:id/replies', optionalAuth, async (req, res) => {
  const id = parse(objectId, req.params.id);
  const replies = await Comment.find({ parent: id }).sort({ createdAt: 1 }).limit(200);
  res.json(await toComments(replies, req.userId ?? null));
});

/** POST /comments/:id/like · DELETE /comments/:id/like */
commentsRouter.post('/:id/like', requireAuth, async (req, res) => {
  const id = parse(objectId, req.params.id);
  if (!(await Comment.exists({ _id: id }))) throw notFound('That comment was deleted.');
  const result = await CommentLike.updateOne(
    { user: me(req), comment: id },
    { $setOnInsert: { user: me(req), comment: id } },
    { upsert: true }
  );
  if (result.upsertedCount) await Comment.updateOne({ _id: id }, { $inc: { likesCount: 1 } });
  res.status(204).end();
});
commentsRouter.delete('/:id/like', requireAuth, async (req, res) => {
  const id = parse(objectId, req.params.id);
  const removed = await CommentLike.deleteOne({ user: me(req), comment: id });
  if (removed.deletedCount)
    await Comment.updateOne({ _id: id, likesCount: { $gt: 0 } }, { $inc: { likesCount: -1 } });
  res.status(204).end();
});

/** DELETE /comments/:id (the comment's author, or the post's author) */
commentsRouter.delete('/:id', requireAuth, async (req, res) => {
  const comment = await Comment.findById(parse(objectId, req.params.id));
  if (!comment) throw notFound('That comment was already deleted.');
  const post = await Post.findById(comment.post, { author: 1 });
  const mine = String(comment.author) === me(req);
  const onMyPost = post && String(post.author) === me(req);
  if (!mine && !onMyPost) throw forbidden('You can only delete your own comments.');
  const replies = comment.parent ? 0 : await Comment.countDocuments({ parent: comment._id });
  await Promise.all([
    Comment.deleteMany({ $or: [{ _id: comment._id }, { parent: comment._id }] }),
    CommentLike.deleteMany({ comment: comment._id }),
    Post.updateOne({ _id: comment.post }, { $inc: { commentsCount: -(1 + replies) } }),
    comment.parent
      ? Comment.updateOne({ _id: comment.parent }, { $inc: { repliesCount: -1 } })
      : null,
  ]);
  res.status(204).end();
});
