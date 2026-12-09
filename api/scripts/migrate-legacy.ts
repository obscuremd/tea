/**
 * Copies the old Tea data (the "social" database the first version of the site used) into the new
 * schema, in the database MONGODB_URI points at.
 *
 *   npm run migrate:legacy                 # dry run: prints what it would copy, writes nothing
 *   npm run migrate:legacy -- --apply      # copies it (once; a second run refuses)
 *   npm run migrate:legacy -- --from=social --apply
 *
 * Old accounts have no password (the old site used Clerk). People sign in with "Forgot password?" to
 * set one, or with an email code.
 */
import mongoose, { Types } from 'mongoose';
import { config } from '../src/config';
import { Conversation, Message } from '../src/models/Chat';
import { Comment, Follow, Like, Post } from '../src/models/Social';
import { User } from '../src/models/User';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const from = args.find((a) => a.startsWith('--from='))?.split('=')[1] ?? 'social';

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
};
type LegacyPost = {
  _id: Types.ObjectId;
  email: string;
  location?: string;
  desc?: string;
  image?: string;
  likes?: string[];
  createdAt?: Date;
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
};

const cleanUsername = (name: string) => name.replace(/[^A-Za-z0-9_.]/g, '').slice(0, 20) || 'user';

async function main() {
  await mongoose.connect(config.mongoUri);
  const target = mongoose.connection.db!;
  const legacy = mongoose.connection.useDb(from, { useCache: false }).db!;
  if (from === target.databaseName) throw new Error('Source and target databases are the same.');

  const marker = target.collection('migrations');
  if (await marker.findOne({ _id: `legacy:${from}` as never })) {
    console.log(`Already migrated from "${from}". Nothing to do.`);
    return;
  }

  const [users, posts, comments, conversations, messages] = await Promise.all([
    legacy.collection<LegacyUser>('users').find().toArray(),
    legacy.collection<LegacyPost>('posts').find().toArray(),
    legacy.collection<LegacyComment>('comments').find().toArray(),
    legacy.collection<LegacyConversation>('conversations').find().toArray(),
    legacy.collection<LegacyMessage>('messages').find().toArray(),
  ]);
  console.log(
    `From "${from}" into "${target.databaseName}": ${users.length} users, ${posts.length} posts, ` +
      `${comments.length} comments, ${conversations.length} conversations, ${messages.length} messages.`
  );
  if (!apply) {
    console.log('Dry run: nothing written. Add --apply to copy.');
    return;
  }

  // users (skip emails that already have an account in the new database)
  const idByEmail = new Map<string, Types.ObjectId>();
  const idByUsername = new Map<string, Types.ObjectId>();
  for (const u of users) {
    const email = u.email.toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      let username = cleanUsername(u.username);
      while (await User.exists({ usernameKey: username.toLowerCase() }))
        username = `${username.slice(0, 16)}${Math.floor(Math.random() * 999)}`;
      user = await User.create({
        email,
        emailVerified: true,
        username,
        usernameKey: username.toLowerCase(),
        displayName: u.fullName ?? username,
        bio: u.bio || null,
        avatarUrl: u.profilePicture || null,
        coverUrl: u.coverPicture || null,
        location: u.location || null,
        createdAt: u.createdAt,
      });
    }
    idByEmail.set(email, user._id);
    idByUsername.set(u.username, user._id);
  }

  // follows (the old data stored emails)
  for (const u of users) {
    const me = idByEmail.get(u.email.toLowerCase());
    for (const email of u.following ?? []) {
      const them = idByEmail.get(email.toLowerCase());
      if (!me || !them || me.equals(them)) continue;
      await Follow.updateOne(
        { follower: me, following: them },
        { $setOnInsert: { follower: me, following: them } },
        { upsert: true }
      );
    }
  }

  // posts and their likes
  const postIdByOld = new Map<string, Types.ObjectId>();
  for (const p of posts) {
    const author = idByEmail.get(p.email.toLowerCase());
    if (!author) continue;
    const post = await Post.create({
      author,
      caption: p.desc ?? '',
      media: p.image ? [{ url: p.image, type: 'image', width: 0, height: 0 }] : [],
      location: p.location || null,
      createdAt: p.createdAt,
    });
    postIdByOld.set(String(p._id), post._id);
    for (const email of p.likes ?? []) {
      const liker = idByEmail.get(email.toLowerCase());
      if (liker)
        await Like.updateOne(
          { user: liker, post: post._id },
          { $setOnInsert: { user: liker, post: post._id } },
          { upsert: true }
        );
    }
  }

  for (const c of comments) {
    const post = postIdByOld.get(c.postId);
    const author = idByEmail.get(c.email.toLowerCase());
    if (post && author) await Comment.create({ post, author, body: c.text });
  }

  // conversations (the old data stored usernames)
  const conversationByOld = new Map<string, Types.ObjectId>();
  for (const c of conversations) {
    const members = c.members
      .map((m) => idByUsername.get(m))
      .filter((m): m is Types.ObjectId => Boolean(m));
    if (members.length !== 2) continue;
    const key = members.map(String).sort().join('_');
    const conversation = await Conversation.findOneAndUpdate(
      { key },
      { $setOnInsert: { key, members } },
      { upsert: true, new: true }
    );
    conversationByOld.set(String(c._id), conversation._id);
  }
  for (const m of messages.sort(
    (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
  )) {
    const conversation = conversationByOld.get(m.conversationId);
    const sender = idByUsername.get(m.sender);
    if (!conversation || !sender) continue;
    await Message.create({ conversation, sender, body: m.text, createdAt: m.createdAt });
    await Conversation.updateOne(
      { _id: conversation },
      { lastMessage: m.text.slice(0, 200), lastMessageAt: m.createdAt ?? new Date() }
    );
  }

  // recount everything the app shows as numbers
  for (const id of idByEmail.values()) {
    await User.updateOne(
      { _id: id },
      {
        followersCount: await Follow.countDocuments({ following: id }),
        followingCount: await Follow.countDocuments({ follower: id }),
        postsCount: await Post.countDocuments({ author: id }),
      }
    );
  }
  for (const id of postIdByOld.values()) {
    await Post.updateOne(
      { _id: id },
      {
        likesCount: await Like.countDocuments({ post: id }),
        commentsCount: await Comment.countDocuments({ post: id }),
      }
    );
  }

  await marker.insertOne({ _id: `legacy:${from}` as never, at: new Date() });
  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
