import type { Types } from 'mongoose';
import { Notification, type PostDoc } from '../models/Social';
import { User, type UserDoc } from '../models/User';
import { toNotifications } from './dto';
import { emitTo } from './realtime';
import { AFFINITY, rankFor } from './topics';

type Id = Types.ObjectId | string;

/** Moves the user's interest in these topics up or down (For You ranking), capped at ±AFFINITY.max. */
export async function bumpTopics(userId: Id, topicIds: number[], weight: number) {
  if (!topicIds.length || !weight) return;
  const user = await User.findById(userId, { topicScores: 1 });
  if (!user) return;
  for (const t of topicIds) {
    const current = user.topicScores.get(String(t)) ?? 0;
    user.topicScores.set(
      String(t),
      Math.max(-AFFINITY.max, Math.min(AFFINITY.max, current + weight))
    );
  }
  await user.save();
}

/** Creates a notification and pushes it to the user's open app/website straight away. */
export async function notify(input: {
  user: Id;
  type: 'like' | 'reply' | 'comment' | 'follow' | 'points' | 'badge';
  actor?: UserDoc | null;
  title: string;
  body: string;
  post?: PostDoc | null;
}) {
  if (input.actor && String(input.actor._id) === String(input.user)) return; // no "you liked your own post"
  const thumb = input.post?.media[0];
  const row = await Notification.create({
    user: input.user,
    type: input.type,
    actor: input.actor?._id ?? null,
    title: input.title,
    body: input.body,
    thumbnailUrl: thumb ? (thumb.type === 'video' ? thumb.thumbnailUrl : thumb.url) : null,
    post: input.post?._id ?? null,
  });
  const [dto] = await toNotifications([row]);
  if (dto) emitTo([String(input.user)], 'notification:new', dto);
}

/** Adds (or removes) points; tells the user when they reach a new rank. */
export async function addPoints(userId: Id, delta: number) {
  if (!delta) return;
  const before = await User.findByIdAndUpdate(userId, { $inc: { points: delta } });
  if (!before) return;
  const oldRank = rankFor(before.points);
  const newRank = rankFor(before.points + delta);
  if (newRank !== oldRank && delta > 0) {
    await notify({
      user: userId,
      type: 'badge',
      title: 'Your rank',
      body: `Has been upgraded to ${newRank}`,
    });
  }
}
