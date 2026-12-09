import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Fixed settings so tests never use api/.env (no real database, email or Cloudinary account)
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
      MONGODB_URI: '',
      CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      CLOUDINARY_API_KEY: '1234567890',
      CLOUDINARY_API_SECRET: 'test-cloudinary-secret',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      CORS_ORIGINS: 'http://localhost:5173',
    },
    // the in-memory MongoDB takes a moment to start the first time (it downloads mongod once)
    hookTimeout: 180_000,
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
