import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { buildOpenApiDocument } from './docs/openapi';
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

/** Pages served from this computer or your home network: localhost, 192.168.x.x, 10.x.x.x, 172.16–31.x.x */
const LOCAL_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d+)?$/;

/**
 * Browsers may only call the API from the sites in CORS_ORIGINS, plus (outside production) any page on
 * this computer or your Wi-Fi, so the website also works when you open it from your phone. Requests
 * without an Origin header (the phone app, curl, server-to-server) are allowed; the login token
 * protects those instead.
 */
export const isAllowedOrigin = (origin: string | undefined) =>
  !origin ||
  config.corsOrigins.includes(origin) ||
  (!config.isProduction && LOCAL_ORIGIN.test(origin));

export const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
};

/** Everything under /api/v1, and where it's mounted (test/docs.test.ts checks each route is documented). */
export const v1Routers = [
  ['/auth', authRouter],
  ['/users', usersRouter],
  ['/feed', feedRouter],
  ['/posts', postsRouter],
  ['/comments', commentsRouter],
  ['/topics', topicsRouter],
  ['/search', searchRouter],
  ['/trending', trendingRouter],
  ['/notifications', notificationsRouter],
  ['/stories', storiesRouter],
  ['/media', mediaRouter],
  ['/rewards', rewardsRouter],
  ['/conversations', conversationsRouter],
] as const;

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Render/Railway's proxy, so rate limits see the real IP
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '200kb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'Tea API',
      version: 2,
      docs: '/docs',
      openapi: '/openapi.json',
      health: '/health',
    });
  });
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // API docs: Swagger UI at /docs, the raw OpenAPI file at /openapi.json (for Postman, code generators…)
  const openApi = buildOpenApiDocument();
  app.get('/openapi.json', (_req, res) => {
    res.json(openApi);
  });
  app.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApi, {
      customSiteTitle: 'Tea API docs',
      customCss: '.swagger-ui .topbar { display: none }',
      swaggerOptions: {
        persistAuthorization: true, // keep the pasted token across reloads
        displayRequestDuration: true,
        docExpansion: 'list',
        filter: true,
      },
    })
  );

  const v1 = express.Router();
  for (const [path, router] of v1Routers) v1.use(path, router);
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
