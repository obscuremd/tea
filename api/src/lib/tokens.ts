import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import type { AuthTokens } from '@contract/api-types';
import { config } from '../config';
import { RefreshToken } from '../models/Auth';
import { unauthorized } from './errors';

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

type AccessClaims = { sub: string; typ: 'access' };

/** Short-lived token sent as `Authorization: Bearer …` on every request. */
export function signAccessToken(userId: string) {
  return jwt.sign({ typ: 'access' }, config.jwtSecret, {
    subject: userId,
    expiresIn: config.accessTokenSeconds,
  });
}

export function verifyAccessToken(token: string): string {
  try {
    const claims = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload & AccessClaims;
    if (claims.typ !== 'access' || !claims.sub) throw new Error('wrong token type');
    return claims.sub;
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.', 'token_invalid');
  }
}

/** Creates an access token plus a fresh refresh token (stored as a hash, so a database leak can't be replayed). */
export async function issueTokens(userId: Types.ObjectId | string): Promise<AuthTokens> {
  const refreshToken = randomBytes(32).toString('base64url');
  await RefreshToken.create({
    user: userId,
    tokenHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + config.refreshTokenDays * 86_400_000),
  });
  return {
    accessToken: signAccessToken(String(userId)),
    refreshToken,
    expiresIn: config.accessTokenSeconds,
  };
}

/** Swaps a refresh token for a new pair. The old one stops working (rotation). */
export async function rotateRefreshToken(refreshToken: string): Promise<AuthTokens> {
  const row = await RefreshToken.findOneAndDelete({ tokenHash: sha256(refreshToken) });
  if (!row || row.expiresAt < new Date()) {
    throw unauthorized('Your session has expired. Please sign in again.', 'refresh_invalid');
  }
  return issueTokens(row.user);
}

/**
 * Password-reset token: proves the user typed the emailed code. It embeds a fingerprint of the current
 * password hash, so it stops working the moment the password changes (single use).
 */
export function signResetToken(userId: string, passwordHash: string | null | undefined) {
  return jwt.sign({ typ: 'reset', ph: sha256(passwordHash ?? '').slice(0, 16) }, config.jwtSecret, {
    subject: userId,
    expiresIn: 15 * 60,
  });
}

export function verifyResetToken(token: string): { userId: string; ph: string } {
  try {
    const claims = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload & {
      typ: string;
      ph: string;
    };
    if (claims.typ !== 'reset' || !claims.sub) throw new Error('wrong token type');
    return { userId: claims.sub, ph: claims.ph };
  } catch {
    throw unauthorized('This reset link has expired. Ask for a new code.', 'reset_invalid');
  }
}
