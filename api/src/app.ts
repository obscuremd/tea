import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { authRouter } from './routes/auth';
import { conversationsRouter } from './routes/chat';
import {
  mediaRouter,
  notificationsRouter,
  rewardsRouter,
  searchRouter,
  storiesRouter,
  topicsRouter,
  trendingRouter,
} from './routes/discover';
import { commentsRouter, feedRouter, postsRouter } from './routes/posts';
import { usersRouter } from './routes/users';

/**
 * Browsers may only call the API from these sites. Requests without an Origin header (the phone app,
 * curl, server-to-server) are allowed; they are protected by the login token instead.
 */
export const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || config.corsOrigins.includes(origin)) callback(null, true);
    else callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
};

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render/Railway's proxy, so rate limits see the real IP
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '200kb' }));

  app.get('/', (_req, res) => {
    res.json({ name: 'Tea API', version: 2, docs: 'See api/README.md', health: '/health' });
  });
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  const v1 = express.Router();
  v1.use('/auth', authRouter);
  v1.use('/users', usersRouter);
  v1.use('/feed', feedRouter);
  v1.use('/posts', postsRouter);
  v1.use('/comments', commentsRouter);
  v1.use('/topics', topicsRouter);
  v1.use('/search', searchRouter);
  v1.use('/trending', trendingRouter);
  v1.use('/notifications', notificationsRouter);
  v1.use('/stories', storiesRouter);
  v1.use('/media', mediaRouter);
  v1.use('/rewards', rewardsRouter);
  v1.use('/conversations', conversationsRouter);
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
