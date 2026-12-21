import type { Types } from 'mongoose';
import { badRequest } from './errors';

/**
 * Cursor pagination, newest first. A cursor is the (createdAt, _id) of the last item on the previous
 * page, base64-encoded so clients treat it as an opaque string. Unlike ?page=3 it never skips or repeats
 * items when new ones arrive while someone is scrolling.
 */
export type CursorPoint = { at: Date; id: Types.ObjectId | string };

export function encodeCursor(point: { createdAt: Date; _id: Types.ObjectId | string }) {
  return Buffer.from(`${point.createdAt.toISOString()}|${String(point._id)}`).toString('base64url');
}

export function decodeCursor(cursor: string | null | undefined): CursorPoint | null {
  if (!cursor) return null;
  const [at, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const date = new Date(at ?? '');
  if (!id || Number.isNaN(date.getTime()) || !/^[0-9a-f]{24}$/i.test(id)) {
    throw badRequest('Invalid cursor', 'invalid_cursor');
  }
  return { at: date, id };
}

/** Mongo filter for "older than the cursor" (ties on createdAt broken by _id). */
export function olderThan(point: CursorPoint | null) {
  if (!point) return {};
  return {
    $or: [{ createdAt: { $lt: point.at } }, { createdAt: point.at, _id: { $lt: point.id } }],
  };
}

/** Fetch limit+1 rows; if there's an extra one there is a next page. */
export function pageOf<T extends { createdAt: Date; _id: Types.ObjectId }>(
  rows: T[],
  limit: number
) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return { items, nextCursor: hasMore && last ? encodeCursor(last) : null };
}

/** Offset cursors, for ranked lists (For You) where "older than" makes no sense. */
export const encodeOffset = (n: number) => Buffer.from(`o:${n}`).toString('base64url');
export function decodeOffset(cursor: string | null | undefined) {
  if (!cursor) return 0;
  const raw = Buffer.from(cursor, 'base64url').toString('utf8');
  const n = Number(raw.startsWith('o:') ? raw.slice(2) : NaN);
  if (!Number.isInteger(n) || n < 0) throw badRequest('Invalid cursor', 'invalid_cursor');
  return n;
}
