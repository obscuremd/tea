Tea API (Express + MongoDB)

The API the app (client/) and website (web/) use while the C# backend in server/ is being built. Every response matches contract/api-types.ts (the types the app and website import too), so swapping to the C# API later needs no screen changes.

Commands

- npm run dev: API with auto-reload on http://localhost:8800, plus the chat socket on the same port. Reads api/.env.
- npm run dev:demo: the same API on a throwaway in-memory database filled with sample data. Sign in as demo@tea.app / tea-demo-pass.
- npm test: 18 tests covering sign-up, login, refresh, password reset, follows, posts, comments, likes, saves, search, uploads, live chat and account deletion. They run against an in-memory MongoDB and never touch yours.
- npm run build then npm start: production build (dist/).
- npm run migrate:legacy: copies the first Tea site's data from the "social" database (dry run unless you add --apply).

Settings (api/.env, see .env.example)

- MONGODB_URI: the database name at the end of the string decides where data goes. Yours currently says /socail. The old Tea data is in /social; if you meant that one, change it.
- JWT_SECRET: signs login tokens. Changing it signs everyone out.
- CLOUDINARY_*: photo and video uploads. Files go straight from the app to Cloudinary; the API only signs the upload and checks the result.
- SMTP_*: sign-up and reset codes. Gmail needs an "app password". With no SMTP set, codes are printed in the terminal instead.
- CORS_ORIGINS: websites allowed to call the API from a browser. Add your deployed website's address here.

What changed from the first Tea server

- Real sign-in. The old routes trusted whatever email the caller sent, so anyone could delete anyone's posts or account. Now it's email + password (bcrypt) or a 6-digit email code, short-lived JWT access tokens, and refresh tokens that rotate on every use.
- Every input is validated (zod), errors come back as { title, status, detail, code, errors }, and there's rate limiting on sign-in.
- Likes, saves, follows and comments are their own collections with unique indexes, so counts can't double up. Users and posts reference each other by id, not by email.
- Cursor pagination everywhere, a ranked For You feed (your topics, popularity and freshness), Shorts, stories that expire after 24 hours, notifications, search, trending and rewards.
- The separate Socket.IO server is merged in. It authenticates with the same token and delivers new messages, read receipts and notifications live.
- The old server's bugs are gone with it: CORS that blocked the phone app, a removeUser that never removed anyone, conversations listed by username, delete routes that never ran (`pull` instead of `$pull`, missing `await`).

Deploying

Use a host that keeps a server running (Render, Railway, Fly.io). Vercel's serverless functions can't hold the chat socket open, which is why the old vercel.json is gone. Set the same variables as api/.env, build with npm run build and start with npm start.
