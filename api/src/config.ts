import dotenv from 'dotenv';
import { z } from 'zod';

// .env is read once, here. Everything else imports `config` instead of touching process.env.
dotenv.config({ quiet: true });

const csv = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8800),
  // MONGO_URL was the old name in this repo; both work
  MONGODB_URI: z.string().optional(),
  MONGO_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8081'),
  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM: z.string().default(''),
  // the logo at the top of emails: a public https address (npm run email:logo makes one)
  EMAIL_LOGO_URL: z.union([z.url({ protocol: /^https$/ }), z.literal('')]).default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  throw new Error(`The API's settings are incomplete (check api/.env):\n${problems}`);
}
const env = parsed.data;
const mongoUri = env.MONGODB_URI || env.MONGO_URL;
if (!mongoUri && env.NODE_ENV !== 'test') {
  throw new Error('MONGODB_URI is missing (check api/.env)');
}

export const config = {
  env: env.NODE_ENV,
  isTest: env.NODE_ENV === 'test',
  isProduction: env.NODE_ENV === 'production',
  port: env.PORT,
  mongoUri: mongoUri ?? '',
  jwtSecret: env.JWT_SECRET,
  /** access tokens are short-lived; the app swaps its refresh token for a new pair when one expires */
  accessTokenSeconds: 15 * 60,
  refreshTokenDays: 30,
  corsOrigins: csv(env.CORS_ORIGINS),
  cloudinary: {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
    enabled: Boolean(
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
    ),
    folder: 'tea',
  },
  mail: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    // MAIL_FROM can be a full "Name <address>" or just a name (then it is sent from SMTP_USER)
    from:
      env.MAIL_FROM && env.MAIL_FROM.includes('@')
        ? env.MAIL_FROM
        : `${env.MAIL_FROM?.trim() || 'Tea'} <${env.SMTP_USER || 'no-reply@localhost'}>`,
    enabled: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
    logoUrl: env.EMAIL_LOGO_URL || null,
  },
};
