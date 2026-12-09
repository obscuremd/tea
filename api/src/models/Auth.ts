import { Schema, model } from 'mongoose';

const { ObjectId } = Schema.Types;

/** A 6-digit code we emailed (sign-up, code login, password reset). Only its hash is stored. */
const OtpSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true },
    purpose: { type: String, enum: ['verify', 'login', 'reset'], required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
OtpSchema.index({ email: 1, purpose: 1 }, { unique: true });
OtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Otp = model('Otp', OtpSchema);

/** Long-lived sign-in. Each use swaps it for a new one (rotation); signing out deletes it. */
const RefreshTokenSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RefreshToken = model('RefreshToken', RefreshTokenSchema);
