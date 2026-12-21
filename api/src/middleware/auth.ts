import type { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../lib/errors';
import { verifyAccessToken } from '../lib/tokens';
import { User } from '../models/User';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** set by requireAuth / optionalAuth when a valid access token was sent */
      userId?: string;
    }
  }
}

function tokenFrom(req: Request) {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

// "last seen" (chat) is written at most once a minute per user
const lastSeenWritten = new Map<string, number>();
function touchLastSeen(userId: string) {
  const now = Date.now();
  if (now - (lastSeenWritten.get(userId) ?? 0) < 60_000) return;
  lastSeenWritten.set(userId, now);
  void User.updateOne({ _id: userId }, { lastSeenAt: new Date(now) }).catch(() => undefined);
}

/** The route needs a signed-in user: 401 otherwise. Sets req.userId. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = tokenFrom(req);
  if (!token) throw unauthorized('Please sign in first.', 'no_token');
  req.userId = verifyAccessToken(token);
  touchLastSeen(req.userId);
  next();
}

/** Signed-in is optional (public pages that show "liked by me" when they can). */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = tokenFrom(req);
  if (token) {
    try {
      req.userId = verifyAccessToken(token);
    } catch {
      req.userId = undefined;
    }
  }
  next();
}

/** req.userId with the type narrowed, for routes behind requireAuth. */
export const me = (req: Request) => req.userId as string;
