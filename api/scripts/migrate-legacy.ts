/**
 * Upgrades the first Tea site's data to the new models, in place, in the database MONGODB_URI points at
 * (the "social" database). Every user, post, comment, chat and message keeps its id, so old links work.
 *
 *   npm run migrate:legacy                          # dry run: reports what would change, writes nothing
 *   npm run migrate:legacy -- --apply               # backs everything up to ../.backups/, then upgrades
 *   npm run migrate:legacy -- --restore=<file>      # puts a backup back exactly as it was
 *
 * Safe to run twice: it only touches documents still in the old shape.
 *
 * What changes:
 *   - users: fullName → displayName, profilePicture → avatarUrl, coverPicture → coverUrl; follower /
 *     following email lists → `follows`; gender dropped; counts and points recomputed. Old accounts have
 *     no password (the old site used Clerk): people sign in with an email code or "Forgot password?".
 *   - posts: email → author id, desc → caption, image → media; liker emails → `likes`
 *   - comments: postId/email/text → post/author/body, dated from their id; comments on deleted posts go
 *   - conversations / messages: usernames → user ids; everything old counts as read
 *   - indexes: the old unique indexes on users.username and users.fullName are dropped (they would block
 *     new sign-ups) and the new models' indexes are built
 */
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose, { Types } from 'mongoose';
import { config } from '../src/config';
import { POINTS } from '../src/lib/topics';
import { Conversation, Message } from '../src/models/Chat';
import { Comment, Follow, Like, Post } from '../src/models/Social';
import { User } from '../src/models/User';
import '../src/models/Auth';

const { EJSON } = mongoose.mongo.BSON;
const args = process.argv.slice(2);
const apply = args.includes('--apply');
const restoreFrom = args.find((a) => a.startsWith('--restore='))?.split('=')[1];
const BACKUPS = fileURLToPath(new URL('../../.backups/', import.meta.url));

type LegacyUser = {
  _id: Types.ObjectId;
  username: string;
  fullName?: string;
  email: string;
  bio?: string;
  profilePicture?: string;
  coverPicture?: string;
  followers?: string[];
  following?: string[];
  location?: string;
  createdAt?: Date;
  updatedAt?: Date;
};
type LegacyPost = {
  _id: Types.ObjectId;
  email: string;
  location?: string;
  desc?: string;
  image?: string;
  likes?: string[];
  createdAt?: Date;
  updatedAt?: Date;
};
type LegacyComment = { _id: Types.ObjectId; postId: string; text: string; email: string };
type LegacyConversation = {
  _id: Types.ObjectId;
  members: string[];
  createdAt?: Date;
  updatedAt?: Date;
};
type LegacyMessage = {
  _id: Types.ObjectId;
  conversationId: string;
  sender: string;
  text: string;
  createdAt?: Date;
  updatedAt?: Date;
};

/** Documents still in the old shape (new ones always have these fields) */
const OLD = {
  users: { usernameKey: { $exists: false } },
  posts: { author: { $exists: false } },
  comments: { author: { $exists: false } },
  conversations: { key: { $exists: false } },
  messages: { conversation: { $exists: false } },
};
const LEGACY_USER_INDEXES = ['username_1', 'fullName_1'];

const cleanUsername = (name: string) => name.replace(/[^A-Za-z0-9_.]/g, '').slice(0, 20) || 'user';
const orNull = (v?: string | null) => (v && v.trim() ? v.trim() : null);
const db = () => mongoose.connection.db!;

/** Builds the new document with the model (defaults, casting, unknown fields dropped) and swaps it in. */
async function replace(model: mongoose.Model<any>, data: Record<string, unknown>) {
  const doc = new model(data);
  await doc.validate();
  await model.collection.replaceOne(
    { _id: doc._id },
    doc.toObject({ depopulate: true, flattenMaps: true })
  );
}

async function backup() {
  const collections: Record<string, unknown[]> = {};
  const indexes: Record<string, unknown[]> = {};
  for (const { name } of await db().listCollections().toArray()) {
    collections[name] = await db().collection(name).find().toArray();
    indexes[name] = await db().collection(name).indexes();
  }
  mkdirSync(BACKUPS, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = `${BACKUPS}mongo-${db().databaseName}-${stamp}.json`;
  const body = { database: db().databaseName, takenAt: new Date(), collections, indexes };
  writeFileSync(file, EJSON.stringify(body, undefined, 0, { relaxed: false }));
  chmodSync(file, 0o600); // it holds people's emails
  return file;
}

async function restore(file: string) {
  const saved = EJSON.parse(readFileSync(file, 'utf8'), { relaxed: false }) as {
    database: string;
    collections: Record<string, Record<string, unknown>[]>;
    indexes: Record<string, { name: string; key: Record<string, number>; [k: string]: unknown }[]>;
  };
  if (saved.database !== db().databaseName) {
    throw new Error(
      `That backup is of "${saved.database}", but MONGODB_URI points at "${db().databaseName}".`
    );
  }
  for (const { name } of await db().listCollections().toArray()) {
    if (!(name in saved.collections)) await db().dropCollection(name); // made by the migration
  }
  for (const [name, docs] of Object.entries(saved.collections)) {
    const collection = db().collection(name);
    await collection.deleteMany({});
    await collection.dropIndexes().catch(() => undefined);
    if (docs.length) await collection.insertMany(docs);
    for (const { key, name: indexName, v: _v, ns: _ns, ...options } of saved.indexes[name] ?? []) {
      if (indexName !== '_id_') await collection.createIndex(key, { name: indexName, ...options });
    }
  }
  console.log(`Restored "${saved.database}" from ${file}.`);
}

async function main() {
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 15_000,
    autoIndex: false,
    autoCreate: false,
  });
  console.log(`Database "${db().databaseName}"`);
  if (restoreFrom) return restore(restoreFrom);

  const [users, posts, comments, conversations, messages] = await Promise.all([
    db().collection<LegacyUser>('users').find(OLD.users).toArray(),
    db().collection<LegacyPost>('posts').find(OLD.posts).toArray(),
    db().collection<LegacyComment>('comments').find(OLD.comments).toArray(),
    db().collection<LegacyConversation>('conversations').find(OLD.conversations).toArray(),
    db().collection<LegacyMessage>('messages').find(OLD.messages).toArray(),
  ]);
  const userIndexes = await db()
    .collection('users')
    .indexes()
    .catch(() => []);
  const oldIndexes = userIndexes.map((i) => i.name!).filter((n) => LEGACY_USER_INDEXES.includes(n));

  // everyone, old and new, so links can point at accounts made since
  const everyone = await User.collection
    .find({}, { projection: { email: 1, username: 1 } })
    .toArray();
  const idByEmail = new Map(everyone.map((u) => [String(u.email).toLowerCase(), u._id]));
  const idByUsername = new Map(everyone.map((u) => [String(u.username), u._id]));
  const postIds = new Set(
    (await Post.collection.find({}, { projection: { _id: 1 } }).toArray()).map((p) => String(p._id))
  );
  const orphanComments = comments.filter(
    (c) => !postIds.has(c.postId) || !idByEmail.has(c.email.toLowerCase())
  );

  console.log(
    `Old-shape documents: ${users.length} users, ${posts.length} posts, ${comments.length} comments ` +
      `(${orphanComments.length} on deleted posts, to be removed), ${conversations.length} conversations, ` +
      `${messages.length} messages. Old indexes to drop: ${oldIndexes.join(', ') || 'none'}.`
  );
  if (
    !users.length &&
    !posts.length &&
    !comments.length &&
    !conversations.length &&
    !messages.length &&
    !oldIndexes.length
  ) {
    console.log('Everything is already in the new shape. Nothing to do.');
    return;
  }
  if (!apply) {
    console.log('Dry run: nothing written. Add --apply to back up and upgrade.');
    return;
  }

  console.log(`Backed up to ${await backup()}`);

  // the old unique indexes on username and fullName would reject the second new sign-up
  for (const name of oldIndexes) await db().collection('users').dropIndex(name);

  // users
  const taken = new Set(
    everyone
      .filter((u) => u.username && !users.some((l) => l._id.equals(u._id)))
      .map((u) => String(u.username).toLowerCase())
  );
  for (const u of users) {
    let username = cleanUsername(u.username);
    while (taken.has(username.toLowerCase()))
      username = `${username.slice(0, 16)}${Math.floor(Math.random() * 999)}`;
    taken.add(username.toLowerCase());
    await replace(User, {
      _id: u._id,
      email: u.email.toLowerCase(),
      emailVerified: true,
      username,
      usernameKey: username.toLowerCase(),
      displayName: orNull(u.fullName) ?? username,
      bio: orNull(u.bio),
      avatarUrl: orNull(u.profilePicture),
      coverUrl: orNull(u.coverPicture),
      location: orNull(u.location),
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    });
  }

  // follows: the old data kept both sides as email lists; either side counts
  const pairs = new Set<string>();
  for (const u of users) {
    for (const email of u.following ?? []) pairs.add(`${u.email}→${email}`);
    for (const email of u.followers ?? []) pairs.add(`${email}→${u.email}`);
  }
  for (const pair of pairs) {
    const [a, b] = pair.split('→').map((e) => idByEmail.get(e!.toLowerCase()));
    if (!a || !b || a.equals(b)) continue;
    await Follow.updateOne(
      { follower: a, following: b },
      { $setOnInsert: { follower: a, following: b } },
      { upsert: true }
    );
  }

  // posts and their likes
  for (const p of posts) {
    const author = idByEmail.get(p.email.toLowerCase());
    if (!author) continue;
    await replace(Post, {
      _id: p._id,
      author,
      caption: p.desc ?? '',
      media: p.image ? [{ url: p.image, type: 'image' }] : [],
      location: orNull(p.location),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    });
    for (const email of p.likes ?? []) {
      const liker = idByEmail.get(email.toLowerCase());
      if (liker)
        await Like.updateOne(
          { user: liker, post: p._id },
          { $setOnInsert: { user: liker, post: p._id } },
          { upsert: true }
        );
    }
  }

  // comments (they had no dates; the id says when each was made)
  await Comment.collection.deleteMany({ _id: { $in: orphanComments.map((c) => c._id) } });
  for (const c of comments.filter((c) => !orphanComments.includes(c))) {
    const at = c._id.getTimestamp();
    await replace(Comment, {
      _id: c._id,
      post: new Types.ObjectId(c.postId),
      author: idByEmail.get(c.email.toLowerCase()),
      body: c.text,
      createdAt: at,
      updatedAt: at,
    });
  }

  // conversations and messages: everything already there counts as read
  for (const c of conversations) {
    const members = c.members
      .map((m) => idByUsername.get(m))
      .filter((m): m is Types.ObjectId => Boolean(m));
    const own = messages
      .filter((m) => m.conversationId === String(c._id))
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
    const last = own.at(-1);
    const lastAt = last?.createdAt ?? c.updatedAt ?? null;
    await replace(Conversation, {
      _id: c._id,
      key: members.map(String).sort().join('_'),
      members,
      lastMessage: last ? last.text.slice(0, 200) : null,
      lastMessageAt: lastAt,
      readAt: lastAt ? Object.fromEntries(members.map((m) => [String(m), lastAt])) : {},
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    });
  }
  for (const m of messages) {
    await replace(Message, {
      _id: m._id,
      conversation: new Types.ObjectId(m.conversationId),
      sender: idByUsername.get(m.sender),
      body: m.text,
      readAt: m.createdAt ?? null,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    });
  }

  // recount the numbers the app shows, and give old accounts the points their history earns
  for (const { _id } of await User.collection.find({}, { projection: { _id: 1 } }).toArray()) {
    const [followers, following, postCount, commentCount, likeCount] = await Promise.all([
      Follow.countDocuments({ following: _id }),
      Follow.countDocuments({ follower: _id }),
      Post.countDocuments({ author: _id }),
      Comment.countDocuments({ author: _id }),
      Like.countDocuments({ user: _id }),
    ]);
    const isOld = users.some((u) => u._id.equals(_id));
    await User.collection.updateOne(
      { _id },
      {
        $set: {
          followersCount: followers,
          followingCount: following,
          postsCount: postCount,
          ...(isOld && {
            points:
              POINTS.start +
              postCount * POINTS.post +
              commentCount * POINTS.comment +
              likeCount * POINTS.like,
          }),
        },
      }
    );
  }
  for (const { _id } of await Post.collection.find({}, { projection: { _id: 1 } }).toArray()) {
    await Post.collection.updateOne(
      { _id },
      {
        $set: {
          likesCount: await Like.countDocuments({ post: _id }),
          commentsCount: await Comment.countDocuments({ post: _id }),
        },
      }
    );
  }

  // build every model's indexes (and drop any the models don't define)
  await mongoose.connection.syncIndexes();

  // check: every document now loads and validates with the new models
  let invalid = 0;
  for (const model of [User, Post, Comment, Conversation, Message, Follow, Like]) {
    for (const doc of await (model as mongoose.Model<any>).find()) {
      const error = doc.validateSync();
      if (error) {
        invalid++;
        console.log(`  ${model.modelName} ${doc._id}: ${error.message}`);
      }
    }
  }
  console.log(
    invalid
      ? `Done, but ${invalid} documents don't fit the new models (see above).`
      : 'Done. Every document fits the new models.'
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
