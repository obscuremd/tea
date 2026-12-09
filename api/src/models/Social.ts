import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const { ObjectId } = Schema.Types;

/** One row per "A follows B". Counts are kept on the users for fast profiles. */
const FollowSchema = new Schema(
  {
    follower: { type: ObjectId, ref: 'User', required: true },
    following: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
FollowSchema.index({ follower: 1, following: 1 }, { unique: true });
FollowSchema.index({ following: 1, createdAt: -1 });
export const Follow = model('Follow', FollowSchema);

const MediaSubSchema = new Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    thumbnailUrl: { type: String, default: null },
    durationSec: { type: Number, default: null },
    publicId: { type: String, default: null },
  },
  { _id: true }
);

/** An uploaded file, registered after the client uploads it to Cloudinary (POST /media). */
const MediaSchema = new Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true, index: true },
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    thumbnailUrl: { type: String, default: null },
    durationSec: { type: Number, default: null },
    publicId: { type: String, required: true },
  },
  { timestamps: true }
);
export type MediaDoc = HydratedDocument<InferSchemaType<typeof MediaSchema>>;
export const MediaFile = model('Media', MediaSchema);

const PostSchema = new Schema(
  {
    author: { type: ObjectId, ref: 'User', required: true },
    caption: { type: String, default: '' },
    media: { type: [MediaSubSchema], default: [] },
    taggedUsers: { type: [ObjectId], ref: 'User', default: [] },
    topicIds: { type: [Number], default: [] },
    location: { type: String, default: null },
    /** a Short: the post is one video */
    isShort: { type: Boolean, default: false },
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
PostSchema.index({ createdAt: -1, _id: -1 });
PostSchema.index({ author: 1, createdAt: -1 });
PostSchema.index({ isShort: 1, createdAt: -1 });
PostSchema.index({ topicIds: 1, createdAt: -1 });
PostSchema.index({ taggedUsers: 1, createdAt: -1 });
export type PostDoc = HydratedDocument<InferSchemaType<typeof PostSchema>>;
export const Post = model('Post', PostSchema);

const reactionSchema = (target: string) => {
  const s = new Schema(
    {
      user: { type: ObjectId, ref: 'User', required: true },
      [target]: { type: ObjectId, required: true },
    },
    { timestamps: true }
  );
  s.index({ user: 1, [target]: 1 }, { unique: true });
  s.index({ user: 1, createdAt: -1 });
  return s;
};
export const Like = model('Like', reactionSchema('post'));
export const Save = model('Save', reactionSchema('post'));
export const CommentLike = model('CommentLike', reactionSchema('comment'));

/** One view per person per post per day (Shorts play counts). */
const PostViewSchema = new Schema({
  user: { type: ObjectId, required: true },
  post: { type: ObjectId, required: true },
  day: { type: String, required: true },
});
PostViewSchema.index({ user: 1, post: 1, day: 1 }, { unique: true });
export const PostView = model('PostView', PostViewSchema);

const CommentSchema = new Schema(
  {
    post: { type: ObjectId, ref: 'Post', required: true },
    author: { type: ObjectId, ref: 'User', required: true },
    /** null for a top-level comment, otherwise the comment being replied to */
    parent: { type: ObjectId, ref: 'Comment', default: null },
    body: { type: String, required: true },
    likesCount: { type: Number, default: 0 },
    repliesCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
CommentSchema.index({ post: 1, parent: 1, createdAt: -1 });
export type CommentDoc = HydratedDocument<InferSchemaType<typeof CommentSchema>>;
export const Comment = model('Comment', CommentSchema);

/** Stories disappear after 24 hours (MongoDB deletes them via the TTL index on expiresAt). */
const StorySchema = new Schema(
  {
    author: { type: ObjectId, ref: 'User', required: true },
    media: { type: MediaSubSchema, required: true },
    caption: { type: String, default: '' },
    seenBy: { type: [ObjectId], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
StorySchema.index({ author: 1, createdAt: 1 });
export type StoryDoc = HydratedDocument<InferSchemaType<typeof StorySchema>>;
export const Story = model('Story', StorySchema);

const NotificationSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['like', 'reply', 'comment', 'follow', 'points', 'badge'],
      required: true,
    },
    actor: { type: ObjectId, ref: 'User', default: null },
    title: { type: String, required: true },
    body: { type: String, required: true },
    thumbnailUrl: { type: String, default: null },
    post: { type: ObjectId, ref: 'Post', default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);
NotificationSchema.index({ user: 1, createdAt: -1 });
export type NotificationDoc = HydratedDocument<InferSchemaType<typeof NotificationSchema>>;
export const Notification = model('Notification', NotificationSchema);
