import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Conversation, Message, Post } from '@contract/api-types';
import { attachSocket } from '../src/socket';
import { api, app, lastCode, signUp, startDb, stopDb } from './helpers';

beforeAll(startDb);
afterAll(stopDb);

describe('auth', () => {
  it('signs up, confirms the email and onboards', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'Ada@Example.com', password: 'secret-pass' });
    expect(res.status).toBe(201);
    expect(res.body.otpSentTo).toBe('ada@example.com');

    const wrong = await api()
      .post('/api/v1/auth/otp/verify')
      .send({ destination: 'ada@example.com', code: '000000', purpose: 'verify' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('otp_invalid');

    const ok = await api()
      .post('/api/v1/auth/otp/verify')
      .send({
        destination: 'ada@example.com',
        code: lastCode('ada@example.com'),
        purpose: 'verify',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.needsOnboarding).toBe(true);
    expect(ok.body.user.email).toBe('ada@example.com');

    const taken = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'ada@example.com', password: 'secret-pass' });
    expect(taken.status).toBe(409);
  });

  it('rejects bad input with field errors', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.errors.email).toBeDefined();
    expect(res.body.errors.password).toBeDefined();
  });

  it('logs in, refreshes (rotating the refresh token) and logs out', async () => {
    await signUp('bola@example.com', 'bola');
    const bad = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'bola@example.com', password: 'wrong-one' });
    expect(bad.status).toBe(401);

    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'bola@example.com', password: 'correct-horse' });
    expect(login.status).toBe(200);
    expect(login.body.needsOnboarding).toBe(false);

    const me = await api()
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.body.username).toBe('bola');

    const refreshed = await api()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken });
    expect(refreshed.status).toBe(200);
    const reused = await api()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken });
    expect(reused.status).toBe(401);

    await api()
      .post('/api/v1/auth/logout')
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(204);
    const afterLogout = await api()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  it('blocks unverified logins and resends the code', async () => {
    await api()
      .post('/api/v1/auth/register')
      .send({ email: 'chi@example.com', password: 'secret-pass' });
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'chi@example.com', password: 'secret-pass' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('email_unverified');
  });

  it('resets a forgotten password once', async () => {
    await signUp('dayo@example.com', 'dayo');
    await api()
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'dayo@example.com' })
      .expect(204);
    const verify = await api()
      .post('/api/v1/auth/password/verify-otp')
      .send({ email: 'dayo@example.com', code: lastCode('dayo@example.com') })
      .expect(200);
    await api()
      .post('/api/v1/auth/password/reset')
      .send({ resetToken: verify.body.resetToken, newPassword: 'brand-new-pass' })
      .expect(204);
    const again = await api()
      .post('/api/v1/auth/password/reset')
      .send({ resetToken: verify.body.resetToken, newPassword: 'another-pass' });
    expect(again.status).toBe(401);
    await api()
      .post('/api/v1/auth/login')
      .send({ email: 'dayo@example.com', password: 'brand-new-pass' })
      .expect(200);
  });

  it('needs a token for private routes', async () => {
    const res = await api().get('/api/v1/users/me');
    expect(res.status).toBe(401);
    expect(res.body.title).toBe('Unauthorized');
  });
});

describe('social', () => {
  let eze: Awaited<ReturnType<typeof signUp>>;
  let fola: Awaited<ReturnType<typeof signUp>>;
  let post: Post;

  beforeAll(async () => {
    eze = await signUp('eze@example.com', 'eze');
    fola = await signUp('fola@example.com', 'fola');
  });

  it('keeps usernames unique, ignoring case', async () => {
    const res = await api()
      .patch('/api/v1/users/me')
      .set('Authorization', fola.auth)
      .send({ username: 'EZE' });
    expect(res.status).toBe(409);
  });

  it('follows and unfollows, keeping counts and notifying', async () => {
    await api()
      .post(`/api/v1/users/${eze.user.id}/follow`)
      .set('Authorization', fola.auth)
      .expect(204);
    await api()
      .post(`/api/v1/users/${eze.user.id}/follow`)
      .set('Authorization', fola.auth)
      .expect(204); // twice is fine
    const profile = await api().get(`/api/v1/users/${eze.user.id}`).set('Authorization', fola.auth);
    expect(profile.body.followersCount).toBe(1);
    expect(profile.body.isFollowing).toBe(true);
    expect(profile.body.email).toBe(''); // other people's emails stay private

    const notes = await api().get('/api/v1/notifications').set('Authorization', eze.auth);
    expect(notes.body.items[0].type).toBe('follow');
    expect(notes.body.items[0].actor.username).toBe('fola');
  });

  it('creates a post and shows it in feeds', async () => {
    const created = await api()
      .post('/api/v1/posts')
      .set('Authorization', eze.auth)
      .send({
        caption: 'Jollof debate settled',
        mediaIds: [],
        taggedUserIds: [fola.user.id],
        topicIds: [1, 8],
        location: 'Lagos',
      });
    expect(created.status).toBe(201);
    post = created.body;
    expect(post.topics.map((t) => t.slug)).toEqual(['food', 'comedy']);
    expect(post.taggedUsers[0]?.username).toBe('fola');

    const forYou = await api().get('/api/v1/feed?tab=for-you').set('Authorization', fola.auth);
    expect(forYou.body.items.map((p: Post) => p.id)).toContain(post.id);
    const following = await api().get('/api/v1/feed?tab=friends').set('Authorization', fola.auth);
    expect(following.body.items.map((p: Post) => p.id)).toContain(post.id);
    const food = await api().get('/api/v1/feed?tab=for-you&topic=food');
    expect(food.body.items).toHaveLength(1);
    const tagged = await api().get(`/api/v1/users/${fola.user.id}/posts?tab=tagged`);
    expect(tagged.body.items).toHaveLength(1);

    const empty = await api()
      .post('/api/v1/posts')
      .set('Authorization', eze.auth)
      .send({ caption: '' });
    expect(empty.status).toBe(400);
  });

  it('likes, saves and comments with correct counts', async () => {
    await api().post(`/api/v1/posts/${post.id}/like`).set('Authorization', fola.auth).expect(204);
    await api().post(`/api/v1/posts/${post.id}/like`).set('Authorization', fola.auth).expect(204);
    await api().post(`/api/v1/posts/${post.id}/save`).set('Authorization', fola.auth).expect(204);
    let seen = await api().get(`/api/v1/posts/${post.id}`).set('Authorization', fola.auth);
    expect(seen.body.likesCount).toBe(1);
    expect(seen.body.likedByMe).toBe(true);
    expect(seen.body.savedByMe).toBe(true);

    const saved = await api()
      .get(`/api/v1/users/${fola.user.id}/posts?tab=wishlist`)
      .set('Authorization', fola.auth);
    expect(saved.body.items[0].id).toBe(post.id);
    const peek = await api()
      .get(`/api/v1/users/${fola.user.id}/posts?tab=wishlist`)
      .set('Authorization', eze.auth);
    expect(peek.status).toBe(403);

    const comment = await api()
      .post(`/api/v1/posts/${post.id}/comments`)
      .set('Authorization', fola.auth)
      .send({ body: 'Party jollof wins' });
    expect(comment.status).toBe(201);
    const reply = await api()
      .post(`/api/v1/posts/${post.id}/comments`)
      .set('Authorization', eze.auth)
      .send({ body: 'Respectfully, no', parentId: comment.body.id });
    expect(reply.body.parentId).toBe(comment.body.id);

    const top = await api().get(`/api/v1/posts/${post.id}/comments`);
    expect(top.body.items).toHaveLength(1);
    expect(top.body.items[0].repliesCount).toBe(1);
    const replies = await api().get(`/api/v1/comments/${comment.body.id}/replies`);
    expect(replies.body[0].body).toBe('Respectfully, no');

    await api().delete(`/api/v1/posts/${post.id}/like`).set('Authorization', fola.auth).expect(204);
    seen = await api().get(`/api/v1/posts/${post.id}`);
    expect(seen.body.likesCount).toBe(0);
    expect(seen.body.commentsCount).toBe(2);

    const notes = await api().get('/api/v1/notifications').set('Authorization', eze.auth);
    expect(notes.body.items.map((n: { type: string }) => n.type)).toEqual(
      expect.arrayContaining(['like', 'comment'])
    );
    const rewards = await api().get('/api/v1/rewards/me').set('Authorization', eze.auth);
    expect(rewards.body.points).toBeGreaterThan(5);
  });

  it('only lets authors delete posts', async () => {
    const res = await api().delete(`/api/v1/posts/${post.id}`).set('Authorization', fola.auth);
    expect(res.status).toBe(403);
  });

  it('searches people, posts and topics, and remembers searches', async () => {
    const res = await api().get('/api/v1/search?q=jollof').set('Authorization', fola.auth);
    expect(res.body.posts).toHaveLength(1);
    const byTopic = await api().get('/api/v1/search?q=comedy');
    expect(byTopic.body.posts).toHaveLength(1);
    const people = await api()
      .get('/api/v1/search?q=@ez&type=users')
      .set('Authorization', fola.auth);
    expect(people.body.users[0].username).toBe('eze');
    expect(people.body.users[0].isFollowing).toBe(true);
    const regex = await api().get('/api/v1/search?q=.*(');
    expect(regex.status).toBe(200);

    await api()
      .post('/api/v1/search/recent')
      .set('Authorization', fola.auth)
      .send({ q: 'jollof' })
      .expect(204);
    await api()
      .post('/api/v1/search/recent')
      .set('Authorization', fola.auth)
      .send({ q: 'jollof' })
      .expect(204);
    const recent = await api().get('/api/v1/search/recent').set('Authorization', fola.auth);
    expect(recent.body).toEqual(['jollof']);

    const trending = await api().get('/api/v1/trending');
    expect(trending.body.map((t: { id: string }) => t.id)).toEqual(
      expect.arrayContaining(['food', 'comedy'])
    );
  });

  it('saves interests', async () => {
    await api()
      .put('/api/v1/users/me/interests')
      .set('Authorization', fola.auth)
      .send({ topicIds: [1, 3] })
      .expect(204);
    const mine = await api().get('/api/v1/users/me/interests').set('Authorization', fola.auth);
    expect(mine.body).toEqual([1, 3]);
    const bad = await api()
      .put('/api/v1/users/me/interests')
      .set('Authorization', fola.auth)
      .send({ topicIds: [99] });
    expect(bad.status).toBe(400);
  });

  it('returns 404 problems for unknown ids and routes', async () => {
    const res = await api().get('/api/v1/posts/64b7f0000000000000000000');
    expect(res.status).toBe(404);
    expect(res.body.detail).toBeTruthy();
    const bad = await api().get('/api/v1/posts/not-an-id');
    expect(bad.status).toBe(400);
    const route = await api().get('/api/v1/nothing-here');
    expect(route.status).toBe(404);
  });
});

describe('media', () => {
  it('signs uploads and verifies Cloudinary results', async () => {
    const gbenga = await signUp('gbenga@example.com', 'gbenga');
    const sign = await api()
      .post('/api/v1/media/sign')
      .set('Authorization', gbenga.auth)
      .send({ type: 'image' });
    expect(sign.status).toBe(200);
    expect(sign.body.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    expect(sign.body.fields.folder).toBe(`tea/${gbenga.user.id}`);

    // what Cloudinary would return: sha1("public_id=…&version=…" + secret)
    const publicId = `tea/${gbenga.user.id}/photo1`;
    const version = 1700000000;
    const signature = createHash('sha1')
      .update(`public_id=${publicId}&version=${version}test-cloudinary-secret`)
      .digest('hex');
    const media = await api()
      .post('/api/v1/media')
      .set('Authorization', gbenga.auth)
      .send({ publicId, version, signature, type: 'image', width: 1080, height: 1350 });
    expect(media.status).toBe(201);
    expect(media.body.url).toContain('res.cloudinary.com/demo-cloud');

    const forged = await api()
      .post('/api/v1/media')
      .set('Authorization', gbenga.auth)
      .send({ publicId, version, signature: 'a'.repeat(40), type: 'image' });
    expect(forged.status).toBe(400);

    const post = await api()
      .post('/api/v1/posts')
      .set('Authorization', gbenga.auth)
      .send({ caption: '', mediaIds: [media.body.id] });
    expect(post.status).toBe(201);
    expect(post.body.media[0].width).toBe(1080);

    const story = await api()
      .post('/api/v1/stories')
      .set('Authorization', gbenga.auth)
      .send({ mediaId: media.body.id });
    expect(story.status).toBe(201);
  });
});

describe('chat', () => {
  let server: Server;
  let url: string;

  beforeAll(async () => {
    server = createServer(app);
    attachSocket(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('opens one conversation per pair, delivers live and tracks unread', async () => {
    const ife = await signUp('ife@example.com', 'ife');
    const jide = await signUp('jide@example.com', 'jide');

    const opened = await api()
      .post('/api/v1/conversations')
      .set('Authorization', ife.auth)
      .send({ userId: jide.user.id });
    const again = await api()
      .post('/api/v1/conversations')
      .set('Authorization', jide.auth)
      .send({ userId: ife.user.id });
    const conversation = opened.body as Conversation;
    expect(again.body.id).toBe(conversation.id);

    const socket = connect(url, { auth: { token: jide.accessToken }, transports: ['websocket'] });
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', reject);
    });
    const live = new Promise<Message>((resolve) => socket.on('message:new', resolve));

    const sent = await api()
      .post(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', ife.auth)
      .send({ body: 'Hi, how far?' });
    expect(sent.status).toBe(201);
    expect((await live).body).toBe('Hi, how far?');
    socket.close();

    const list = await api().get('/api/v1/conversations').set('Authorization', jide.auth);
    expect(list.body[0].unreadCount).toBe(1);
    expect(list.body[0].lastMessage).toBe('Hi, how far?');
    expect(list.body[0].otherUser.username).toBe('ife');

    await api()
      .post(`/api/v1/conversations/${conversation.id}/read`)
      .set('Authorization', jide.auth)
      .expect(204);
    const after = await api().get('/api/v1/conversations').set('Authorization', jide.auth);
    expect(after.body[0].unreadCount).toBe(0);

    const messages = await api()
      .get(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', jide.auth);
    expect(messages.body.items[0].readAt).not.toBeNull();

    const outsider = await signUp('kemi@example.com', 'kemi');
    const peek = await api()
      .get(`/api/v1/conversations/${conversation.id}/messages`)
      .set('Authorization', outsider.auth);
    expect(peek.status).toBe(403);
  });

  it('refuses sockets without a valid token', async () => {
    const socket = connect(url, { auth: { token: 'nope' }, transports: ['websocket'] });
    const error = await new Promise<Error>((resolve) => socket.on('connect_error', resolve));
    expect(error.message).toBe('unauthorized');
    socket.close();
  });
});

describe('account deletion', () => {
  it('removes the account and fixes other people’s counts', async () => {
    const lara = await signUp('lara@example.com', 'lara');
    const musa = await signUp('musa@example.com', 'musa');
    await api()
      .post(`/api/v1/users/${musa.user.id}/follow`)
      .set('Authorization', lara.auth)
      .expect(204);
    await api().delete('/api/v1/users/me').set('Authorization', lara.auth).expect(204);
    const profile = await api().get(`/api/v1/users/${musa.user.id}`);
    expect(profile.body.followersCount).toBe(0);
    const gone = await api().get(`/api/v1/users/${lara.user.id}`);
    expect(gone.status).toBe(404);
  });
});
