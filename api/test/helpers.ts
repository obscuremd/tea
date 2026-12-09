import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { AuthResponse } from '@contract/api-types';
import { createApp } from '../src/app';
import { outbox } from '../src/lib/mail';

let mongo: MongoMemoryServer | null = null;

export async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export const app = createApp();
export const api = () => request(app);

/** The last 6-digit code emailed to this address. */
export function lastCode(email: string) {
  const mail = [...outbox].reverse().find((m) => m.to === email);
  const code = mail?.text.match(/\b(\d{6})\b/)?.[1];
  if (!code) throw new Error(`no code emailed to ${email}`);
  return code;
}

/** Signs up, confirms the email and finishes onboarding. Returns the tokens and user. */
export async function signUp(email: string, username: string, password = 'correct-horse') {
  await api().post('/api/v1/auth/register').send({ email, password }).expect(201);
  const verified = await api()
    .post('/api/v1/auth/otp/verify')
    .send({ destination: email, code: lastCode(email), purpose: 'verify' })
    .expect(200);
  const auth = verified.body as AuthResponse;
  const onboarded = await api()
    .post('/api/v1/users/me/onboarding')
    .set('Authorization', `Bearer ${auth.accessToken}`)
    .send({
      username,
      firstName: username,
      lastName: 'Test',
      phone: '',
      address: '',
      avatarUrl: null,
    })
    .expect(200);
  return { ...auth, user: onboarded.body, auth: `Bearer ${auth.accessToken}` };
}
