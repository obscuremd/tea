import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AuthResponse } from '@contract/api-types';
import { config } from '../config';
import { toUser } from '../lib/dto';
import { badRequest, conflict, forbidden, HttpError, unauthorized } from '../lib/errors';
import { checkCode, sendCode } from '../lib/otp';
import {
  issueTokens,
  rotateRefreshToken,
  sha256,
  signResetToken,
  verifyResetToken,
} from '../lib/tokens';
import { parse } from '../lib/validate';
import { RefreshToken } from '../models/Auth';
import { User, type UserDoc } from '../models/User';

export const authRouter = Router();

// Slows down password guessing and code spamming. Off in tests.
const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: config.isTest ? 10_000 : 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      title: 'Too many requests',
      status: 429,
      detail: 'Too many attempts. Wait a few minutes and try again.',
    }),
});
authRouter.use(limiter);

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));
const password = z.string().min(8, 'Use at least 8 characters').max(128);
const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'The code is 6 digits');

async function authResponse(user: UserDoc): Promise<AuthResponse> {
  const tokens = await issueTokens(user._id);
  return { ...tokens, user: await toUser(user, String(user._id)), needsOnboarding: !user.username };
}

/** What each route accepts. The routes validate with these, and src/docs builds the API docs from them. */
export const authInputs = {
  register: z.object({ email, password }),
  login: z.object({ email, password: z.string().min(1, 'Enter your password') }),
  otpSend: z.object({
    destination: z.string().trim().toLowerCase(),
    purpose: z.enum(['verify', 'login', 'reset']),
  }),
  otpVerify: z.object({ destination: email, code, purpose: z.enum(['verify', 'login']) }),
  refresh: z.object({ refreshToken: z.string().min(10) }),
  logout: z.object({ refreshToken: z.string().optional() }),
  passwordForgot: z.object({ email }),
  passwordVerifyOtp: z.object({ email, code }),
  passwordReset: z.object({ resetToken: z.string(), newPassword: password }),
};

/** POST /auth/register { email, password } → emails a code; the account is usable after /auth/otp/verify */
authRouter.post('/register', async (req, res) => {
  const body = parse(authInputs.register, req.body);
  const existing = await User.findOne({ email: body.email });
  if (existing?.emailVerified) {
    throw conflict('An account with this email already exists. Log in instead.', 'email_taken');
  }
  const passwordHash = await bcrypt.hash(body.password, 12);
  if (existing) {
    existing.passwordHash = passwordHash; // signing up again before verifying: keep the newest password
    await existing.save();
  } else {
    await User.create({ email: body.email, passwordHash });
  }
  await sendCode(body.email, 'verify');
  res.status(201).json({ otpSentTo: body.email });
});

/** POST /auth/login { email, password } */
authRouter.post('/login', async (req, res) => {
  const body = parse(authInputs.login, req.body);
  const user = await User.findOne({ email: body.email });
  // same message whether the email or the password is wrong, so emails can't be probed
  const wrong = unauthorized('That email and password don’t match.', 'bad_credentials');
  if (!user) throw wrong;
  if (!user.passwordHash) {
    throw badRequest(
      'This account has no password yet. Use “Forgot password?” to set one.',
      'no_password'
    );
  }
  if (!(await bcrypt.compare(body.password, user.passwordHash))) throw wrong;
  if (!user.emailVerified) {
    await sendCode(user.email, 'verify').catch(() => undefined);
    throw forbidden('Confirm your email first. We just sent you a new code.', 'email_unverified');
  }
  res.json(await authResponse(user));
});

/** POST /auth/otp/send { destination, purpose }: (re)send a code. Email only for now. */
authRouter.post('/otp/send', async (req, res) => {
  const body = parse(authInputs.otpSend, req.body);
  if (!body.destination.includes('@')) {
    throw new HttpError(
      501,
      'Phone codes aren’t available yet. Use your email instead.',
      'sms_unavailable'
    );
  }
  const target = parse(email, body.destination);
  const user = await User.findOne({ email: target });
  // only send when it makes sense, but always answer the same way (don't reveal who has an account)
  const ok =
    user &&
    (body.purpose === 'verify'
      ? !user.emailVerified
      : body.purpose === 'login'
        ? user.emailVerified
        : true);
  if (ok) await sendCode(target, body.purpose);
  res.status(204).end();
});

/** POST /auth/otp/verify { destination, code, purpose: verify | login } → signed in */
authRouter.post('/otp/verify', async (req, res) => {
  const body = parse(authInputs.otpVerify, req.body);
  await checkCode(body.destination, body.purpose, body.code);
  const user = await User.findOne({ email: body.destination });
  if (!user) throw unauthorized('No account for that email.', 'no_account');
  if (!user.emailVerified) {
    user.emailVerified = true;
    await user.save();
  }
  res.json(await authResponse(user));
});

/** POST /auth/refresh { refreshToken } → a new token pair (the old refresh token stops working) */
authRouter.post('/refresh', async (req, res) => {
  const body = parse(authInputs.refresh, req.body);
  res.json(await rotateRefreshToken(body.refreshToken));
});

/** POST /auth/logout { refreshToken? }: signs this device out */
authRouter.post('/logout', async (req, res) => {
  const body = parse(authInputs.logout, req.body ?? {});
  if (body.refreshToken) await RefreshToken.deleteOne({ tokenHash: sha256(body.refreshToken) });
  res.status(204).end();
});

/** POST /auth/password/forgot { email }: emails a reset code if the account exists */
authRouter.post('/password/forgot', async (req, res) => {
  const body = parse(authInputs.passwordForgot, req.body);
  if (await User.exists({ email: body.email })) await sendCode(body.email, 'reset');
  res.status(204).end();
});

/** POST /auth/password/verify-otp { email, code } → { resetToken } (valid 15 minutes, single use) */
authRouter.post('/password/verify-otp', async (req, res) => {
  const body = parse(authInputs.passwordVerifyOtp, req.body);
  await checkCode(body.email, 'reset', body.code);
  const user = await User.findOne({ email: body.email });
  if (!user) throw unauthorized('No account for that email.', 'no_account');
  res.json({ resetToken: signResetToken(String(user._id), user.passwordHash) });
});

/** POST /auth/password/reset { resetToken, newPassword }: sets the password and signs out other devices */
authRouter.post('/password/reset', async (req, res) => {
  const body = parse(authInputs.passwordReset, req.body);
  const { userId, ph } = verifyResetToken(body.resetToken);
  const user = await User.findById(userId);
  if (!user || sha256(user.passwordHash ?? '').slice(0, 16) !== ph) {
    throw unauthorized(
      'This reset link has already been used. Ask for a new code.',
      'reset_invalid'
    );
  }
  user.passwordHash = await bcrypt.hash(body.newPassword, 12);
  user.emailVerified = true; // they proved they own the inbox
  await user.save();
  await RefreshToken.deleteMany({ user: user._id });
  res.status(204).end();
});

/** POST /auth/external/:provider (Google / Apple / Facebook): needs provider client ids first */
authRouter.post('/external/:provider', () => {
  throw new HttpError(
    501,
    'Social sign-in isn’t set up yet. Use your email.',
    'external_unavailable'
  );
});
