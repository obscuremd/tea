import { http, request } from './client';
import * as db from './mock-data';
import type { Conversation, Message, Page } from './types';

/**
 * REST endpoints for chat history. Live delivery (new messages appearing without refreshing,
 * typing indicators, read ticks) comes later from the SignalR hub at /hubs/chat.
 * See server/docs/12-stage-6-realtime-chat.md.
 */
export const chatApi = {
  /** GET /conversations */
  conversations: () =>
    request(
      'chat',
      () => http.get<Conversation[]>('/conversations'),
      () => db.conversations
    ),

  /** GET /conversations/{id} */
  conversation: (id: string) =>
    request(
      'chat',
      () => http.get<Conversation>(`/conversations/${id}`),
      () => db.conversations.find((c) => c.id === id) ?? db.conversations[0]
    ),

  /** POST /conversations { userId }: open (or reuse) a DM with someone */
  open: (userId: string) =>
    request(
      'chat',
      () => http.post<Conversation>('/conversations', { userId }),
      () => db.conversations.find((c) => c.otherUser.id === userId) ?? db.conversations[0]
    ),

  /** GET /conversations/{id}/messages?before=  (oldest → newest) */
  messages: (conversationId: string, before?: string | null) =>
    request(
      'chat',
      () => http.get<Page<Message>>(`/conversations/${conversationId}/messages`, { before }),
      () => ({
        items: db.messages.filter((m) => m.conversationId === conversationId),
        nextCursor: null,
      })
    ),

  /** POST /conversations/{id}/read: you've seen everything up to now (clears the unread badge) */
  markRead: (conversationId: string) =>
    request(
      'chat',
      () => http.post<void>(`/conversations/${conversationId}/read`),
      () => {
        const conv = db.conversations.find((c) => c.id === conversationId);
        if (conv) conv.unreadCount = 0;
      }
    ),

  /** POST /conversations/{id}/messages { body } */
  send: (conversationId: string, body: string) =>
    request(
      'chat',
      () => http.post<Message>(`/conversations/${conversationId}/messages`, { body }),
      () => {
        const msg: Message = {
          id: db.newId('msg'),
          conversationId,
          senderId: db.me.id,
          body,
          createdAt: new Date().toISOString(),
          readAt: null,
        };
        db.messages.push(msg);
        const conv = db.conversations.find((c) => c.id === conversationId);
        if (conv) {
          conv.lastMessage = body;
          conv.updatedAt = msg.createdAt;
        }
        return msg;
      }
    ),
};
