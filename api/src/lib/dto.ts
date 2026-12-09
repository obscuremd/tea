import type { Types } from 'mongoose';
import type {
  AppNotification,
  Comment as CommentDto,
  Media,
  Message as MessageDto,
  Post as PostDto,
  User as UserDto,
  UserSummary,
} from '@contract/api-types';
import {
  CommentLike,
  Follow,
  Like,
  Post,
  Save,
  type CommentDoc,
  type NotificationDoc,
  type PostDoc,
} from '../models/Social';
import { User, type UserDoc } from '../models/User';
import type { MessageDoc } from '../models/Chat';
import { rankFor, topicById } from './topics';

/**
 * Turns database rows into the JSON the app expects (contract/api-types.ts). Lists are mapped in batches:
 * one query for all authors, one for "did I like these", instead of one query per post.
 */

type Id = Types.ObjectId | string;
const key = (id: Id) => String(id);

/** Name shown everywhere; falls back to the username, then the email's first part. */
export function nameOf(u: Pick<UserDoc, 'displayName' | 'username' | 'email'>) {
  return u.displayName || u.username || u.email.split('@')[0] || 'Tea user';
}

export function toSummary(u: UserDoc): UserSummary {
  return {
    id: key(u._id),
    displayName: nameOf(u),
    username: u.username ?? '',
    avatarUrl: u.avatarUrl ?? null,
    isVerified: u.isVerified,
  };
}

/** Placeholder for content whose author deleted their account. */
export const ghost = (id: Id): UserSummary => ({
  id: key(id),
  displayName: 'Deleted account',
  username: '',
  avatarUrl: null,
  isVerified: false,
});

export async function summariesById(ids: Id[]) {
  const unique = [...new Set(ids.map(key))];
  const users = unique.length ? await User.find({ _id: { $in: unique } }) : [];
  const map = new Map(users.map((u) => [key(u._id), toSummary(u)]));
  return (id: Id) => map.get(key(id)) ?? ghost(id);
}

export async function toUser(u: UserDoc, viewerId: string | null): Promise<UserDto> {
  const isMe = viewerId === key(u._id);
  const [isFollowing, taggedCount, wishlistCount] = await Promise.all([
    viewerId && !isMe ? Follow.exists({ follower: viewerId, following: u._id }) : null,
    Post.countDocuments({ taggedUsers: u._id }),
    isMe ? Save.countDocuments({ user: u._id }) : 0,
  ]);
  return {
    ...toSummary(u),
    email: isMe ? u.email : '',
    phone: isMe ? (u.phone ?? null) : null,
    bio: u.bio ?? null,
    location: u.location ?? null,
    website: u.website ?? null,
    coverUrl: u.coverUrl ?? null,
    followersCount: u.followersCount,
    followingCount: u.followingCount,
    postsCount: u.postsCount,
    taggedCount,
    wishlistCount,
    isFollowing: Boolean(isFollowing),
    points: u.points,
    rank: rankFor(u.points),
  };
}

type MediaLike = {
  _id?: unknown;
  url: string;
  type: string;
  width?: number | null;
  height?: number | null;
  thumbnailUrl?: string | null;
  durationSec?: number | null;
};

export function toMedia(m: MediaLike): Media {
  return {
    id: String(m._id),
    url: m.url,
    type: m.type as Media['type'],
    width: m.width ?? 0,
    height: m.height ?? 0,
    thumbnailUrl: m.thumbnailUrl ?? null,
    durationSec: m.durationSec ?? null,
    status: 'ready',
  };
}

export async function toPosts(posts: PostDoc[], viewerId: string | null): Promise<PostDto[]> {
  if (!posts.length) return [];
  const postIds = posts.map((p) => p._id);
  const [author, likes, saves] = await Promise.all([
    summariesById(posts.flatMap((p) => [p.author, ...p.taggedUsers])),
    viewerId ? Like.find({ user: viewerId, post: { $in: postIds } }, { post: 1 }) : [],
    viewerId ? Save.find({ user: viewerId, post: { $in: postIds } }, { post: 1 }) : [],
  ]);
  const liked = new Set(likes.map((l) => key(l.get('post'))));
  const saved = new Set(saves.map((s) => key(s.get('post'))));
  return posts.map((p) => ({
    id: key(p._id),
    author: author(p.author),
    caption: p.caption,
    media: p.media.map(toMedia),
    taggedUsers: p.taggedUsers.map(author),
    topics: p.topicIds.map((t) => topicById.get(t)).filter((t) => t !== undefined),
    location: p.location ?? null,
    likesCount: p.likesCount,
    commentsCount: p.commentsCount,
    likedByMe: liked.has(key(p._id)),
    savedByMe: saved.has(key(p._id)),
    viewsCount: p.isShort ? p.viewsCount : undefined,
    createdAt: p.createdAt.toISOString(),
  }));
}

export async function toComments(
  comments: CommentDoc[],
  viewerId: string | null
): Promise<CommentDto[]> {
  if (!comments.length) return [];
  const [author, likes] = await Promise.all([
    summariesById(comments.map((c) => c.author)),
    viewerId
      ? CommentLike.find({ user: viewerId, comment: { $in: comments.map((c) => c._id) } })
      : [],
  ]);
  const liked = new Set(likes.map((l) => key(l.get('comment'))));
  return comments.map((c) => ({
    id: key(c._id),
    postId: key(c.post),
    parentId: c.parent ? key(c.parent) : null,
    author: author(c.author),
    body: c.body,
    likesCount: c.likesCount,
    repliesCount: c.repliesCount,
    likedByMe: liked.has(key(c._id)),
    createdAt: c.createdAt.toISOString(),
  }));
}

export function toMessage(m: MessageDoc): MessageDto {
  return {
    id: key(m._id),
    conversationId: key(m.conversation),
    senderId: key(m.sender),
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt ? m.readAt.toISOString() : null,
  };
}

export async function toNotifications(rows: NotificationDoc[]): Promise<AppNotification[]> {
  const actor = await summariesById(rows.flatMap((n) => (n.actor ? [n.actor] : [])));
  return rows.map((n) => ({
    id: key(n._id),
    type: n.type as AppNotification['type'],
    actor: n.actor ? actor(n.actor) : null,
    title: n.title,
    body: n.body,
    thumbnailUrl: n.thumbnailUrl ?? null,
    postId: n.post ? key(n.post) : null,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }));
}
