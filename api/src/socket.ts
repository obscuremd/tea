import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { ServerToClientEvents } from '@contract/api-types';
import { corsOptions } from './app';
import { setRealtime, userRoom } from './lib/realtime';
import { verifyAccessToken } from './lib/tokens';
import { User } from './models/User';

/**
 * Real-time chat and notifications. Clients connect with their access token; each user joins a room
 * named after their id, and the REST routes push events into those rooms (lib/realtime.ts).
 * Sending messages still goes through REST (POST /conversations/:id/messages), which is easier to
 * secure and retry; the socket only delivers.
 */
export function attachSocket(server: HttpServer) {
  const io = new Server<Record<string, never>, ServerToClientEvents>(server, {
    cors: { origin: corsOptions.origin as never, methods: ['GET', 'POST'] },
  });

  io.use((socket, next) => {
    try {
      const token = String(socket.handshake.auth?.token ?? '');
      socket.data.userId = verifyAccessToken(token);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    void socket.join(userRoom(userId));
    void User.updateOne({ _id: userId }, { lastSeenAt: new Date() }).catch(() => undefined);
    socket.on('disconnect', () => {
      void User.updateOne({ _id: userId }, { lastSeenAt: new Date() }).catch(() => undefined);
    });
  });

  setRealtime(io);
  return io;
}
