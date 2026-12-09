import type { Server } from 'socket.io';
import type { ServerToClientEvents } from '@contract/api-types';

/**
 * The Socket.IO server, set once at start-up (src/socket.ts). Routes call `emitTo` after writing to the
 * database; when there's no socket server (tests) emits are simply skipped.
 */
let io: Server<Record<string, never>, ServerToClientEvents> | null = null;

export const setRealtime = (server: typeof io) => {
  io = server;
};

export const userRoom = (userId: string) => `user:${userId}`;

export function emitTo<E extends keyof ServerToClientEvents>(
  userIds: string[],
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
) {
  if (!io) return;
  io.to(userIds.map(userRoom)).emit(event, ...args);
}
