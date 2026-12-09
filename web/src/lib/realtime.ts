import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ServerToClientEvents } from '@contract/api-types';
import { API_URL, session } from './api';
import { queryClient } from './query';

/** One Socket.IO connection while signed in: new messages, read receipts, notifications. */
let socket: Socket<ServerToClientEvents> | null = null;

export function connectRealtime() {
  if (socket) return;
  socket = io(API_URL, {
    transports: ['websocket'],
    auth: (cb) => cb({ token: session.token() }),
  });
  socket.on(
    'message:new',
    () => void queryClient.invalidateQueries({ queryKey: ['conversations'] })
  );
  socket.on(
    'conversation:read',
    () => void queryClient.invalidateQueries({ queryKey: ['conversations'] })
  );
  socket.on('notification:new', () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}

export function useRealtime<E extends keyof ServerToClientEvents>(
  event: E,
  handler: ServerToClientEvents[E]
) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const s = socket;
    if (!s) return;
    const listener = ((...args: unknown[]) =>
      (ref.current as (...a: unknown[]) => void)(...args)) as never;
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event]);
}
