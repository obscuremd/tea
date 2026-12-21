/**
 * The OpenAPI (Swagger) description of the Tea API, served at /openapi.json and shown at /docs.
 *
 * Built from the same things the API runs on, so it can't quietly go stale:
 *   - request bodies and query strings come from the zod schemas the routes validate with
 *     (the `*Inputs` objects in src/routes)
 *   - responses come from contract/api-types.ts (see scripts/contract-schemas.ts)
 *   - test/docs.test.ts fails if a route is added without an entry here, or vice versa
 */
import { z } from 'zod';
import { authInputs } from '../routes/auth';
import { chatInputs } from '../routes/chat';
import { discoverInputs } from '../routes/discover';
import { postInputs } from '../routes/posts';
import { userInputs } from '../routes/users';
import { contractSchemas } from './contract-schemas.generated';

type Schema = Record<string, unknown>;

type Operation = {
  summary: string;
  description?: string;
  /** required (default): needs a token · optional: works signed out, personalised when signed in */
  auth?: 'required' | 'optional' | 'none';
  body?: z.ZodType;
  query?: z.ZodObject;
  /** a successful response with a body; leave it out for "204 No Content" */
  ok?: { status?: 200 | 201; schema: Schema; description?: string };
  /** errors worth knowing about, beyond the usual 400 / 401 / 404 */
  errors?: Record<number, string>;
  /** descriptions for path parameters, e.g. { id: 'A post id' } */
  params?: Record<string, string>;
};

type Group = { tag: string; description: string; operations: Record<string, Operation> };

const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const list = (name: string): Schema => ({ type: 'array', items: ref(name) });
const page = (name: string): Schema => ({
  type: 'object',
  properties: {
    items: list(name),
    nextCursor: {
      type: ['string', 'null'],
      description: 'Send it back as `cursor` for the next page; null on the last page',
    },
  },
  required: ['items', 'nextCursor'],
});
const object = (properties: Record<string, Schema>): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
});

/** zod → JSON Schema (OpenAPI 3.1 uses JSON Schema 2020-12). Shows what callers send, before defaults. */
function jsonSchema(schema: z.ZodType): Schema {
  const out = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Schema;
  delete out.$schema;
  return out;
}

const POST_ID = { id: 'A post id' };
const COMMENT_ID = { id: 'A comment id' };
const USER_ID = { id: 'A user id' };
const CHAT_ID = { id: 'A conversation id' };

const groups: Group[] = [
  {
    tag: 'Auth',
    description:
      'Accounts, sign-in and tokens. Sign-up and passwordless login use a 6-digit email code (printed in the API terminal when email isn’t set up).',
    operations: {
      'POST /auth/register': {
        summary: 'Create an account',
        description:
          'Emails a 6-digit code. The account can sign in once the code is confirmed with POST /auth/otp/verify (purpose "verify"). Signing up again before confirming re-sends the code and keeps the newest password.',
        auth: 'none',
        body: authInputs.register,
        ok: { status: 201, schema: object({ otpSentTo: { type: 'string' } }) },
        errors: { 409: 'This email already has a confirmed account (`email_taken`)' },
      },
      'POST /auth/login': {
        summary: 'Log in with email and password',
        auth: 'none',
        body: authInputs.login,
        ok: { schema: ref('AuthResponse') },
        errors: {
          400: 'Invalid input, or the account has no password yet (`no_password`)',
          401: 'Wrong email or password (`bad_credentials`)',
          403: 'Email not confirmed yet; a new code was just sent (`email_unverified`)',
        },
      },
      'POST /auth/otp/send': {
        summary: 'Send a code by email',
        description:
          'purpose: "verify" confirms a new account, "login" signs in without a password, "reset" is for password resets. Always answers 204, whether or not the email has an account.',
        auth: 'none',
        body: authInputs.otpSend,
        errors: { 501: 'A phone number was given; text codes aren’t available yet' },
      },
      'POST /auth/otp/verify': {
        summary: 'Confirm a code and sign in',
        description: 'Codes last 10 minutes and allow 5 tries.',
        auth: 'none',
        body: authInputs.otpVerify,
        ok: { schema: ref('AuthResponse') },
        errors: {
          400: 'Wrong code (`otp_invalid`), expired (`otp_expired`) or too many tries (`otp_locked`)',
        },
      },
      'POST /auth/refresh': {
        summary: 'Swap a refresh token for a new token pair',
        description:
          'Access tokens last 15 minutes, refresh tokens 30 days. Each refresh token works once: use the new one from the response.',
        auth: 'none',
        body: authInputs.refresh,
        ok: { schema: ref('AuthTokens') },
        errors: { 401: 'Unknown, used or expired refresh token: sign in again' },
      },
      'POST /auth/logout': {
        summary: 'Sign this device out',
        description: 'Revokes the refresh token, if one is sent.',
        auth: 'none',
        body: authInputs.logout,
      },
      'POST /auth/password/forgot': {
        summary: 'Email a password-reset code',
        description: 'Always answers 204, whether or not the email has an account.',
        auth: 'none',
        body: authInputs.passwordForgot,
      },
      'POST /auth/password/verify-otp': {
        summary: 'Swap a reset code for a reset token',
        description: 'The reset token lasts 15 minutes and works once.',
        auth: 'none',
        body: authInputs.passwordVerifyOtp,
        ok: { schema: object({ resetToken: { type: 'string' } }) },
        errors: { 400: 'Wrong or expired code, or invalid input' },
      },
      'POST /auth/password/reset': {
        summary: 'Set a new password',
        description: 'Also confirms the email and signs out every other device.',
        auth: 'none',
        body: authInputs.passwordReset,
        errors: { 401: 'The reset token is invalid, expired or already used' },
      },
      'POST /auth/external/:provider': {
        summary: 'Sign in with Google, Apple or Facebook (not available yet)',
        auth: 'none',
        params: { provider: 'google, apple or facebook' },
        errors: { 501: 'Social sign-in isn’t set up yet' },
      },
    },
  },
  {
    tag: 'Users',
    description: 'Profiles, onboarding, interests and follows.',
    operations: {
      'GET /users/me': { summary: 'My account', ok: { schema: ref('User') } },
      'POST /users/me/onboarding': {
        summary: 'Finish sign-up ("About you")',
        description: 'Until this is done, AuthResponse.needsOnboarding is true.',
        body: userInputs.onboarding,
        ok: { schema: ref('User') },
        errors: { 409: 'The username is taken (`username_taken`)' },
      },
      'PATCH /users/me': {
        summary: 'Edit my profile',
        description:
          'Send only the fields that change. For a new photo, upload it first (see Media) and send its URL.',
        body: userInputs.updateMe,
        ok: { schema: ref('User') },
        errors: { 409: 'The username is taken (`username_taken`)' },
      },
      'DELETE /users/me': {
        summary: 'Delete my account',
        description:
          'Deletes the account with its posts, comments, likes, follows, stories, chats and uploads.',
      },
      'GET /users/me/interests': {
        summary: 'My interests (topic ids)',
        ok: { schema: { type: 'array', items: { type: 'integer' } } },
      },
      'PUT /users/me/interests': {
        summary: 'Replace my interests',
        description: 'Topic ids from GET /topics. Picked topics get a head start in For You.',
        body: userInputs.interests,
      },
      'GET /users/suggested': {
        summary: 'People to follow',
        ok: { schema: list('UserSummary') },
      },
      'GET /users/:id': {
        summary: 'A profile',
        auth: 'optional',
        params: { id: 'A user id, or "me"' },
        ok: { schema: ref('User') },
      },
      'GET /users/:id/posts': {
        summary: 'A profile’s posts',
        description: 'tab "wishlist" is your saved posts and only works on your own profile.',
        auth: 'optional',
        params: { id: 'A user id, or "me"' },
        query: userInputs.postsQuery,
        ok: { schema: page('Post') },
        errors: { 403: 'Someone else’s saved posts' },
      },
      'POST /users/:id/follow': {
        summary: 'Follow someone',
        params: USER_ID,
        errors: { 400: 'You can’t follow yourself (`self_follow`)' },
      },
      'DELETE /users/:id/follow': { summary: 'Unfollow someone', params: USER_ID },
    },
  },
  {
    tag: 'Feed & posts',
    description: 'The home feed, posts, likes, saves and comments on a post.',
    operations: {
      'GET /feed': {
        summary: 'The home feed',
        description:
          '"for-you" is ranked by your interests, how popular a post is and how new it is; "friends" is the people you follow, newest first; "shorts" is videos only. `topic` is a topic slug from GET /topics.',
        auth: 'optional',
        query: postInputs.feedQuery,
        ok: { schema: page('Post') },
        errors: { 400: 'Unknown topic, or invalid input' },
      },
      'POST /posts': {
        summary: 'Create a post',
        description:
          'Upload the photos or video first (see Media) and send their ids. A post with one video is a Short.',
        body: postInputs.createPost,
        ok: { status: 201, schema: ref('Post') },
      },
      'GET /posts/:id': {
        summary: 'A post',
        auth: 'optional',
        params: POST_ID,
        ok: { schema: ref('Post') },
      },
      'PATCH /posts/:id': {
        summary: 'Edit my post’s caption or location',
        params: POST_ID,
        body: postInputs.updatePost,
        ok: { schema: ref('Post') },
        errors: { 403: 'Not your post' },
      },
      'DELETE /posts/:id': {
        summary: 'Delete my post',
        params: POST_ID,
        errors: { 403: 'Not your post' },
      },
      'POST /posts/:id/like': { summary: 'Like a post', params: POST_ID },
      'DELETE /posts/:id/like': { summary: 'Unlike a post', params: POST_ID },
      'POST /posts/:id/save': { summary: 'Save a post (wishlist)', params: POST_ID },
      'DELETE /posts/:id/save': { summary: 'Unsave a post', params: POST_ID },
      'POST /posts/:id/view': {
        summary: 'Count a view',
        description: 'Counts once per person per day.',
        params: POST_ID,
      },
      'POST /posts/:id/share': { summary: 'Count a share', params: POST_ID },
      'POST /posts/:id/not-interested': {
        summary: 'See less like this',
        description: 'Lowers the post’s topics in your For You ranking.',
        params: POST_ID,
      },
      'GET /posts/:id/comments': {
        summary: 'A post’s comments',
        description:
          'Top-level comments, newest first. Replies come from GET /comments/{id}/replies.',
        auth: 'optional',
        params: POST_ID,
        query: postInputs.commentsQuery,
        ok: { schema: page('Comment') },
      },
      'POST /posts/:id/comments': {
        summary: 'Comment, or reply to a comment',
        description: 'A reply to a reply is filed under the top-level comment.',
        params: POST_ID,
        body: postInputs.createComment,
        ok: { status: 201, schema: ref('Comment') },
      },
    },
  },
  {
    tag: 'Comments',
    description: 'Replies, likes and deleting comments.',
    operations: {
      'GET /comments/:id/replies': {
        summary: 'Replies to a comment',
        auth: 'optional',
        params: COMMENT_ID,
        ok: { schema: list('Comment') },
      },
      'POST /comments/:id/like': { summary: 'Like a comment', params: COMMENT_ID },
      'DELETE /comments/:id/like': { summary: 'Unlike a comment', params: COMMENT_ID },
      'DELETE /comments/:id': {
        summary: 'Delete a comment',
        description: 'Your own comments, or any comment on your post. Deletes its replies too.',
        params: COMMENT_ID,
        errors: { 403: 'Not your comment or your post' },
      },
    },
  },
  {
    tag: 'Discover',
    description: 'Topics, search and trending.',
    operations: {
      'GET /topics': { summary: 'All topics', auth: 'none', ok: { schema: list('Topic') } },
      'GET /search': {
        summary: 'Search people and posts',
        description: 'Matches names, usernames, captions and topic names. A leading @ is ignored.',
        auth: 'optional',
        query: discoverInputs.searchQuery,
        ok: { schema: ref('SearchResults') },
      },
      'GET /search/recent': {
        summary: 'My recent searches',
        ok: { schema: { type: 'array', items: { type: 'string' } } },
      },
      'POST /search/recent': {
        summary: 'Remember a search',
        description: 'Keeps the newest 8.',
        body: discoverInputs.recentSearch,
      },
      'DELETE /search/recent': { summary: 'Clear my recent searches' },
      'GET /trending': {
        summary: 'Trending topics',
        description: 'Topics with the most posts in the last two weeks.',
        auth: 'none',
        ok: { schema: list('TrendingTopic') },
      },
    },
  },
  {
    tag: 'Notifications',
    description:
      'Likes, comments, follows, points and badges. New ones also arrive live (see the top of this page).',
    operations: {
      'GET /notifications': {
        summary: 'My notifications',
        query: discoverInputs.notificationsQuery,
        ok: { schema: page('AppNotification') },
      },
      'GET /notifications/unread-count': {
        summary: 'How many are unread',
        ok: { schema: object({ count: { type: 'integer' } }) },
      },
      'POST /notifications/read-all': { summary: 'Mark all as read' },
    },
  },
  {
    tag: 'Stories',
    description: 'Photos that disappear after 24 hours.',
    operations: {
      'GET /stories': {
        summary: 'Story rings',
        description:
          'People you follow who have a story up, unseen first. Your own isn’t included.',
        ok: { schema: list('StoryRing') },
      },
      'POST /stories': {
        summary: 'Share a story',
        description: 'Upload the photo first (see Media) and send its id.',
        body: discoverInputs.createStory,
        ok: { status: 201, schema: ref('Story') },
      },
      'GET /stories/:userId': {
        summary: 'Someone’s stories',
        description: 'Their active stories, oldest first. Marks them as seen.',
        params: { userId: 'A user id' },
        ok: { schema: list('Story') },
      },
    },
  },
  {
    tag: 'Media',
    description:
      'Uploads go straight from the device to Cloudinary: 1) POST /media/sign, 2) POST the file and the returned fields to uploadUrl, 3) POST /media with what Cloudinary answered. Use the returned id in a post or story.',
    operations: {
      'POST /media/sign': {
        summary: 'Get permission to upload one file',
        body: discoverInputs.mediaSign,
        ok: { schema: ref('MediaUploadSignature') },
        errors: { 503: 'Uploads are switched off on this server (`uploads_disabled`)' },
      },
      'POST /media': {
        summary: 'Register an uploaded file',
        description:
          'Checks Cloudinary’s signature, so only files uploaded with your permission count.',
        body: discoverInputs.registerMedia,
        ok: { status: 201, schema: ref('Media') },
        errors: {
          400: 'The signature doesn’t match or the file isn’t yours, or invalid input',
          503: 'Uploads are switched off on this server (`uploads_disabled`)',
        },
      },
    },
  },
  {
    tag: 'Rewards',
    description: 'Points and badges.',
    operations: {
      'GET /rewards/me': {
        summary: 'My points, rank and badges',
        ok: { schema: ref('RewardsSummary') },
      },
    },
  },
  {
    tag: 'Chat',
    description: 'One-to-one conversations. New messages and read receipts also arrive live.',
    operations: {
      'GET /conversations': {
        summary: 'My conversations',
        description: 'Newest activity first.',
        ok: { schema: list('Conversation') },
      },
      'POST /conversations': {
        summary: 'Open a chat with someone',
        description: 'Returns the existing conversation if there is one.',
        body: chatInputs.openConversation,
        ok: { schema: ref('Conversation') },
        errors: { 400: 'You can’t message yourself (`self_chat`), or invalid input' },
      },
      'GET /conversations/:id': {
        summary: 'A conversation',
        params: CHAT_ID,
        ok: { schema: ref('Conversation') },
      },
      'GET /conversations/:id/messages': {
        summary: 'Messages',
        description:
          'The newest 50, oldest first. To load older ones, send the page’s nextCursor as `before`.',
        params: CHAT_ID,
        query: chatInputs.messagesQuery,
        ok: { schema: page('Message') },
      },
      'POST /conversations/:id/messages': {
        summary: 'Send a message',
        description: 'Also delivered live to both people (`message:new`).',
        params: CHAT_ID,
        body: chatInputs.sendMessage,
        ok: { status: 201, schema: ref('Message') },
      },
      'POST /conversations/:id/read': {
        summary: 'Mark the conversation as read',
        description: 'The other person gets `conversation:read` live.',
        params: CHAT_ID,
      },
    },
  },
];

const problem = (description: string) => ({
  description,
  content: { 'application/json': { schema: ref('Problem') } },
});

function buildOperation(tag: string, method: string, path: string, op: Operation) {
  const auth = op.auth ?? 'required';
  const pathParams = [...path.matchAll(/:(\w+)/g)].map((m) => m[1]!);

  const parameters: Schema[] = pathParams.map((name) => ({
    name,
    in: 'path',
    required: true,
    description: op.params?.[name],
    schema: { type: 'string' },
  }));
  if (op.query) {
    const q = jsonSchema(op.query) as { properties?: Record<string, Schema>; required?: string[] };
    for (const [name, schema] of Object.entries(q.properties ?? {})) {
      parameters.push({ name, in: 'query', required: q.required?.includes(name) ?? false, schema });
    }
  }

  const responses: Record<string, unknown> = op.ok
    ? {
        [op.ok.status ?? 200]: {
          description: op.ok.description ?? 'OK',
          content: { 'application/json': { schema: op.ok.schema } },
        },
      }
    : { 204: { description: 'Done (no body)' } };
  if (op.body || op.query)
    responses[400] = problem('Invalid input: `errors` says which field and why');
  if (auth === 'required')
    responses[401] = problem(
      'No access token, or it expired: refresh it (POST /auth/refresh) and retry'
    );
  if (pathParams.length) responses[404] = problem('Not found');
  for (const [status, description] of Object.entries(op.errors ?? {})) {
    responses[status] = problem(description);
  }

  return {
    tags: [tag],
    summary: op.summary,
    description: op.description,
    operationId: `${method}${path.replace(/[/:-](\w)/g, (_, c: string) => c.toUpperCase())}`,
    security:
      auth === 'required'
        ? [{ bearerAuth: [] }]
        : auth === 'optional'
          ? [{}, { bearerAuth: [] }]
          : [],
    parameters: parameters.length ? parameters : undefined,
    requestBody: op.body
      ? { required: true, content: { 'application/json': { schema: jsonSchema(op.body) } } }
      : undefined,
    responses,
  };
}

/** Every documented route as "METHOD /path" with Express-style params, e.g. "POST /posts/:id/like" */
export const documentedRoutes = groups.flatMap((g) => Object.keys(g.operations));

const DESCRIPTION = `
The API behind the Tea app and website (Express + MongoDB). The C# backend in server/ will serve the same JSON.

Trying it here: Sign in with POST /auth/login (with \`npm run dev:demo\`: demo@tea.app / tea-demo-pass), copy \`accessToken\` from the response, press Authorize and paste it. Locked routes then work from this page. Access tokens last 15 minutes; get a new pair with POST /auth/refresh.

Errors all look like \`{ "title", "status", "detail", "code", "errors" }\`. \`code\` is a stable machine-readable reason (e.g. \`email_unverified\`) and \`errors\` maps each invalid field to its messages.

Pages: lists that can grow return \`{ items, nextCursor }\`. Send \`nextCursor\` back as \`cursor\` (\`before\` for chat messages) to get the next page; it is \`null\` on the last one.

Live updates (Socket.IO): connect to this server's address with \`io(url, { auth: { token: accessToken } })\`. Events: \`message:new\` (a Message), \`conversation:read\` (\`{ conversationId, readerId, readAt }\`) and \`notification:new\` (an AppNotification).
`.trim();

export function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const group of groups) {
    for (const [key, op] of Object.entries(group.operations)) {
      const [method, path] = key.split(' ') as [string, string];
      const openApiPath = path.replace(/:(\w+)/g, '{$1}');
      (paths[openApiPath] ??= {})[method.toLowerCase()] = buildOperation(
        group.tag,
        method.toLowerCase(),
        path,
        op
      );
    }
  }
  // drop undefined fields so the JSON stays tidy
  return JSON.parse(
    JSON.stringify({
      openapi: '3.1.0',
      info: { title: 'Tea API', version: '2.0.0', description: DESCRIPTION },
      servers: [{ url: '/api/v1', description: 'This server' }],
      tags: groups.map((g) => ({ name: g.tag, description: g.description })),
      paths,
      components: {
        schemas: contractSchemas,
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'The `accessToken` from login, sign-up or refresh',
          },
        },
      },
    })
  ) as Record<string, unknown>;
}
