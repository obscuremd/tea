import { Router } from 'express';
import { z } from 'zod';
import type { Conversation as ConversationDto } from '@contract/api-types';
import { summariesById, toMessage } from '../lib/dto';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { decodeCursor, olderThan, pageOf } from '../lib/pagination';
import { emitTo } from '../lib/realtime';
import { cursor, objectId, parse } from '../lib/validate';
import { me, requireAuth } from '../middleware/auth';
import { Conversation, Message, type ConversationDoc } from '../models/Chat';
import { User } from '../models/User';

export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

const pairKey = (a: string, b: string) => [a, b].sort().join('_');
const otherOf = (c: ConversationDoc, myId: string) =>
  String(c.members.find((m) => String(m) !== myId) ?? myId);

async function toConversations(rows: ConversationDoc[], myId: string): Promise<ConversationDto[]> {
  const others = rows.map((c) => otherOf(c, myId));
  const [summary, lastSeen, unread] = await Promise.all([
    summariesById(others),
    User.find({ _id: { $in: others } }, { lastSeenAt: 1 }),
    // unread = messages from the other person newer than when I last read the conversation
    Promise.all(
      rows.map((c) =>
        Message.countDocuments({
          conversation: c._id,
          sender: { $ne: myId },
          createdAt: { $gt: c.readAt.get(myId) ?? new Date(0) },
        })
      )
    ),
  ]);
  const seen = new Map(lastSeen.map((u) => [String(u._id), u.lastSeenAt]));
  return rows.map((c, i) => {
    const other = others[i]!;
    return {
      id: String(c._id),
      otherUser: summary(other),
      lastMessage: c.lastMessage ?? null,
      lastSeenAt: seen.get(other)?.toISOString() ?? null,
      unreadCount: unread[i] ?? 0,
      updatedAt: (c.lastMessageAt ?? c.updatedAt).toISOString(),
    };
  });
}

async function loadMine(id: string, myId: string) {
  const conversation = await Conversation.findById(parse(objectId, id));
  if (!conversation) throw notFound('This conversation doesn’t exist.');
  if (!conversation.members.some((m) => String(m) === myId))
    throw forbidden('This isn’t your conversation.');
  return conversation;
}

/** What each route accepts. The routes validate with these, and src/docs builds the API docs from them. */
export const chatInputs = {
  openConversation: z.object({ userId: objectId }),
  messagesQuery: z.object({ before: cursor }),
  sendMessage: z.object({
    body: z
      .string()
      .trim()
      .min(1, 'Write a message')
      .max(4000, 'Messages are up to 4,000 characters'),
  }),
};

/** GET /conversations: newest activity first */
conversationsRouter.get('/', async (req, res) => {
  const rows = await Conversation.find({ members: me(req) })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .limit(100);
  res.json(await toConversations(rows, me(req)));
});

/** POST /conversations { userId }: open the chat with someone (reuses the existing one) */
conversationsRouter.post('/', async (req, res) => {
  const { userId } = parse(chatInputs.openConversation, req.body);
  if (userId === me(req)) throw badRequest('You can’t message yourself.', 'self_chat');
  if (!(await User.exists({ _id: userId }))) throw notFound('This account doesn’t exist.');
  const key = pairKey(me(req), userId);
  const conversation = await Conversation.findOneAndUpdate(
    { key },
    { $setOnInsert: { key, members: [me(req), userId] } },
    { upsert: true, new: true }
  );
  const [dto] = await toConversations([conversation], me(req));
  res.json(dto);
});

/** GET /conversations/:id */
conversationsRouter.get('/:id', async (req, res) => {
  const [dto] = await toConversations([await loadMine(req.params.id, me(req))], me(req));
  res.json(dto);
});

/** GET /conversations/:id/messages?before=  → a page, oldest → newest; `before` loads older messages */
conversationsRouter.get('/:id/messages', async (req, res) => {
  const conversation = await loadMine(req.params.id, me(req));
  const q = parse(chatInputs.messagesQuery, req.query);
  const rows = await Message.find({
    conversation: conversation._id,
    ...olderThan(decodeCursor(q.before)),
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(51);
  const page = pageOf(rows, 50);
  res.json({ items: page.items.reverse().map(toMessage), nextCursor: page.nextCursor });
});

/** POST /conversations/:id/messages { body }: saves it and pushes it to both people live */
conversationsRouter.post('/:id/messages', async (req, res) => {
  const conversation = await loadMine(req.params.id, me(req));
  const { body } = parse(chatInputs.sendMessage, req.body);
  const message = await Message.create({ conversation: conversation._id, sender: me(req), body });
  conversation.lastMessage = body.slice(0, 200);
  conversation.lastMessageAt = message.createdAt;
  conversation.readAt.set(me(req), message.createdAt); // you've obviously read up to your own message
  await conversation.save();
  const dto = toMessage(message);
  emitTo(conversation.members.map(String), 'message:new', dto);
  res.status(201).json(dto);
});

/** POST /conversations/:id/read: I've seen everything up to now */
conversationsRouter.post('/:id/read', async (req, res) => {
  const conversation = await loadMine(req.params.id, me(req));
  const now = new Date();
  conversation.readAt.set(me(req), now);
  await conversation.save();
  await Message.updateMany(
    { conversation: conversation._id, sender: { $ne: me(req) }, readAt: null },
    { readAt: now }
  );
  emitTo(conversation.members.map(String), 'conversation:read', {
    conversationId: String(conversation._id),
    readerId: me(req),
    readAt: now.toISOString(),
  });
  res.status(204).end();
});
