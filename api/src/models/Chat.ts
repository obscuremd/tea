import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const { ObjectId } = Schema.Types;

/** A one-to-one chat. `key` is the two user ids sorted and joined, so each pair has one conversation. */
const ConversationSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    members: { type: [ObjectId], ref: 'User', required: true },
    lastMessage: { type: String, default: null },
    lastMessageAt: { type: Date, default: null },
    /** userId → when they last read this conversation */
    readAt: { type: Map, of: Date, default: {} },
  },
  { timestamps: true }
);
ConversationSchema.index({ members: 1, lastMessageAt: -1 });
export type ConversationDoc = HydratedDocument<InferSchemaType<typeof ConversationSchema>>;
export const Conversation = model('Conversation', ConversationSchema);

const MessageSchema = new Schema(
  {
    conversation: { type: ObjectId, ref: 'Conversation', required: true },
    sender: { type: ObjectId, ref: 'User', required: true },
    body: { type: String, required: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);
MessageSchema.index({ conversation: 1, createdAt: -1 });
export type MessageDoc = HydratedDocument<InferSchemaType<typeof MessageSchema>>;
export const Message = model('Message', MessageSchema);
