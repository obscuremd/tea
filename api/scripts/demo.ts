/**
 * Demo mode: the real API on a throwaway in-memory database, filled with sample people, posts,
 * follows and a chat. Nothing touches your MongoDB. Everything is gone when you stop it.
 *
 *   npm run dev:demo
 *
 * Sign in as demo@tea.app / tea-demo-pass (or with an email code: codes are printed here,
 * because demo mode never sends real email).
 */
export {};

process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

const { MongoMemoryServer } = await import('mongodb-memory-server');
const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('tea-demo');

const bcrypt = (await import('bcryptjs')).default;
const mongoose = (await import('mongoose')).default;
const { createServer } = await import('node:http');
const { createApp } = await import('../src/app');
const { config } = await import('../src/config');
const { attachSocket } = await import('../src/socket');
const { User } = await import('../src/models/User');
const { Follow, Post, Like, Comment } = await import('../src/models/Social');
const { Conversation, Message } = await import('../src/models/Chat');

await mongoose.connect(config.mongoUri);

const avatar = (n: number) => `https://i.pravatar.cc/300?img=${n}`;
const photo = (id: number, w = 1080, h = 1350) => `https://picsum.photos/id/${id}/${w}/${h}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const passwordHash = await bcrypt.hash('tea-demo-pass', 10);

const people = (await User.insertMany(
  [
    [
      'demo@tea.app',
      'Demo',
      'Ada Okafor',
      5,
      'Designer in Lagos. Collecting good light and better jollof.',
      'Lagos',
    ],
    [
      'jane@tea.app',
      'JaneDoe',
      'Jane Doe',
      9,
      'Food, travel and the odd recipe. Lagos ⇄ Accra.',
      'Lagos',
    ],
    [
      'kagan@tea.app',
      'KaganTech',
      'Kagan Tech',
      8,
      'Honest reviews of the gadgets you actually want.',
      null,
    ],
    ['tunde@tea.app', 'TundeBakare', 'Tunde Bakare', 11, 'Football, music, long walks.', 'Ibadan'],
    ['ajoke@tea.app', 'AjokeS', 'Ajoke Silvia', 16, 'Coffee first. Then everything else.', 'Abuja'],
    [
      'emeka@tea.app',
      'EmekaObi',
      'Emeka Obi',
      17,
      'Ten years selling vintage pieces in Lagos.',
      'Lagos',
    ],
  ].map(([email, username, displayName, img, bio, location], i) => ({
    email,
    passwordHash,
    emailVerified: true,
    username,
    usernameKey: String(username).toLowerCase(),
    displayName,
    avatarUrl: avatar(Number(img)),
    coverUrl: photo([1015, 1018, 1036, 1043, 1050, 1067][i]!, 1600, 600),
    bio,
    location,
    isVerified: i === 1,
    points: [135, 420, 260, 90, 380, 150][i],
    interests: i === 0 ? [1, 3, 14] : [],
  }))
)) as unknown as InstanceType<typeof User>[];
const [me, jane, kagan, tunde, ajoke, emeka] = people;

for (const [a, b] of [
  [me, jane],
  [me, kagan],
  [me, ajoke],
  [jane, me],
  [kagan, me],
  [tunde, me],
  [ajoke, jane],
  [emeka, jane],
  [tunde, jane],
] as const) {
  await Follow.create({ follower: a!._id, following: b!._id });
}

const seeds: [typeof me, string, number | null, number[], number][] = [
  [jane, 'Sunday lunch at the new spot in Ikoyi. Worth every minute of the wait.', 163, [1], 25],
  [kagan, 'New desk setup. Productivity not guaranteed.', 2, [4], 70],
  [ajoke, 'Golden hour hits different when the week has been long.', 65, [16], 140],
  [tunde, 'Super Eagles, what a finish. I am still shouting.', null, [2], 200],
  [me, 'Last night’s show. My ears are still ringing.', 158, [3], 260],
  [jane, 'The view from the 14th floor never gets old.', 122, [14], 420],
  [emeka, 'Weekend project: finally restored the old turntable.', 39, [3, 15], 600],
  [me, 'Jollof debate settled. You are welcome.', null, [1, 8], 900],
  [ajoke, 'Quiet mornings, strong coffee, long list.', 63, [1], 1300],
];
const posts = [];
for (const [author, caption, img, topicIds, minutes] of seeds) {
  posts.push(
    await Post.create({
      author: author!._id,
      caption,
      media: img ? [{ url: photo(img), type: 'image', width: 1080, height: 1350 }] : [],
      topicIds,
      location: author!.location,
      createdAt: ago(minutes),
      updatedAt: ago(minutes),
    })
  );
}
for (const [i, p] of posts.entries()) {
  const likers = people.filter((_, j) => (i + j) % 3 !== 0 && !p.author.equals(people[j]!._id));
  for (const u of likers) await Like.create({ user: u._id, post: p._id });
  const comments = (
    [
      [jane!, 'This is beautiful. Where was this taken?'],
      [kagan!, 'Okay, this is amazing.'],
    ] as const
  ).slice(0, i % 3);
  for (const [u, body] of comments) await Comment.create({ post: p._id, author: u._id, body });
  await Post.updateOne(
    { _id: p._id },
    { likesCount: likers.length, commentsCount: comments.length }
  );
}
for (const u of people) {
  await User.updateOne(
    { _id: u._id },
    {
      followersCount: await Follow.countDocuments({ following: u._id }),
      followingCount: await Follow.countDocuments({ follower: u._id }),
      postsCount: await Post.countDocuments({ author: u._id }),
    }
  );
}

const chat = await Conversation.create({
  key: [me, jane]
    .map((u) => String(u!._id))
    .sort()
    .join('_'),
  members: [me!._id, jane!._id],
});
const lines: [typeof me, string, number][] = [
  [jane, 'Hi! Are you coming to the show on Friday?', 50],
  [me, 'Wouldn’t miss it. Who else is coming?', 45],
  [jane, 'Tunde and Ajoke. And yes, there will be jollof.', 12],
];
for (const [u, body, minutes] of lines) {
  await Message.create({
    conversation: chat._id,
    sender: u!._id,
    body,
    createdAt: ago(minutes),
    updatedAt: ago(minutes),
  });
}
await Conversation.updateOne(
  { _id: chat._id },
  { lastMessage: lines.at(-1)![1], lastMessageAt: ago(12), readAt: { [String(me!._id)]: ago(40) } }
);

const server = createServer(createApp());
attachSocket(server);
server.listen(config.port, () => {
  console.log(`\nTea API (demo data, in memory) on http://localhost:${config.port}`);
  console.log(`API docs (Swagger): http://localhost:${config.port}/docs`);
  console.log('Sign in as demo@tea.app / tea-demo-pass\n');
});

const stop = async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
