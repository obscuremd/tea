import { io, type Socket } from 'socket.io-client';
import { API_URL, isLive, tokenStore } from '@/lib/api/client';
import type { ServerToClientEvents } from '@/lib/api';
import { queryClient } from '@/lib/query';
import * as React from 'react';

/**
 * One Socket.IO connection to the API while you're signed in. It only *receives*: new messages,
 * read receipts and notifications. Sending still goes through REST (api.chat.send).
 *
 * The cache is updated here once, so every screen that shows conversations or notifications
 * refreshes on its own; screens that need more (the open chat) use `useRealtime`.
 */
let socket: Socket<ServerToClientEvents> | null = null;

export function connectRealtime() {
  if (socket || !isLive('chat')) return;
  socket = io(API_URL, {
    transports: ['websocket'],
    // read the token on every (re)connect, so a refreshed token is used after a drop
    auth: (cb) => cb({ token: tokenStore.get() }),
    reconnectionDelayMax: 10_000,
  });
  socket.on('message:new', () => {
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  });
  socket.on('conversation:read', () => {
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  });
  socket.on('notification:new', () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}

/** Listen to one realtime event while a screen is mounted. */
export function useRealtime<E extends keyof ServerToClientEvents>(
  event: E,
  handler: ServerToClientEvents[E]
) {
  const ref = React.useRef(handler);
  ref.current = handler;
  React.useEffect(() => {
    const s = socket;
    if (!s) return;
    const listener = ((...args: Parameters<ServerToClientEvents[E]>) =>
      (ref.current as (...a: typeof args) => void)(...args)) as never;
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event]);
}
