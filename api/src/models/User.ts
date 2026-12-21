import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { POINTS } from '../lib/topics';

const UserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    /** bcrypt hash; empty for accounts that only ever signed in with an email code */
    passwordHash: { type: String, default: null },
    emailVerified: { type: Boolean, default: false },
    /** as the user typed it (shown); usernameKey is the lowercase copy that must be unique */
    username: { type: String, default: null, trim: true },
    usernameKey: { type: String, default: null },
    displayName: { type: String, default: '', trim: true },
    avatarUrl: { type: String, default: null },
    coverUrl: { type: String, default: null },
    bio: { type: String, default: null },
    location: { type: String, default: null },
    website: { type: String, default: null },
    phone: { type: String, default: null },
    address: { type: String, default: null },
    isVerified: { type: Boolean, default: false },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    postsCount: { type: Number, default: 0 },
    points: { type: Number, default: POINTS.start },
    /** topic ids picked in the interests screen */
    interests: { type: [Number], default: [] },
    /** topic id → interest score, learnt from likes, comments, shares (For You ranking) */
    topicScores: { type: Map, of: Number, default: {} },
    recentSearches: { type: [String], default: [] },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// unique only when set (users pick a username during onboarding)
UserSchema.index(
  { usernameKey: 1 },
  { unique: true, partialFilterExpression: { usernameKey: { $type: 'string' } } }
);
UserSchema.index({ followersCount: -1 });

export type UserDoc = HydratedDocument<InferSchemaType<typeof UserSchema>>;
export const User = model('User', UserSchema);
