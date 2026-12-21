import { randomInt } from 'node:crypto';
import type { OtpPurpose } from '@contract/api-types';
import { config } from '../config';
import { Otp } from '../models/Auth';
import { badRequest } from './errors';
import { codeEmail } from './mail';
import { sha256 } from './tokens';

const TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 30_000;

const hash = (email: string, purpose: OtpPurpose, code: string) =>
  sha256(`${config.jwtSecret}:${email}:${purpose}:${code}`);

/** Creates (or replaces) the code for this email + purpose and emails it. */
export async function sendCode(email: string, purpose: OtpPurpose) {
  const existing = await Otp.findOne({ email, purpose });
  if (existing && Date.now() - existing.updatedAt.getTime() < RESEND_GAP_MS) {
    throw badRequest(
      'We just sent a code. Wait a few seconds before asking again.',
      'otp_too_soon'
    );
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await Otp.findOneAndUpdate(
    { email, purpose },
    { codeHash: hash(email, purpose, code), attempts: 0, expiresAt: new Date(Date.now() + TTL_MS) },
    { upsert: true }
  );
  await codeEmail(email, code, purpose);
}

/** Checks a code. Wrong guesses are counted; after 5 the code is burnt and a new one is needed. */
export async function checkCode(email: string, purpose: OtpPurpose, code: string) {
  const row = await Otp.findOne({ email, purpose });
  if (!row || row.expiresAt < new Date()) {
    throw badRequest('That code has expired. Ask for a new one.', 'otp_expired');
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    await row.deleteOne();
    throw badRequest('Too many wrong codes. Ask for a new one.', 'otp_locked');
  }
  if (row.codeHash !== hash(email, purpose, code)) {
    row.attempts += 1;
    await row.save();
    throw badRequest("That code isn't right. Check the email and try again.", 'otp_invalid');
  }
  await row.deleteOne();
}
