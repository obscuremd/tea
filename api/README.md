Tea API (Express + MongoDB)

The API the app (client/) and website (web/) use while the C# backend in server/ is being built. Every response matches contract/api-types.ts (the types the app and website import too), so swapping to the C# API later needs no screen changes.

Commands

- npm run dev: API with auto-reload on http://localhost:8800, plus the chat socket on the same port. Reads api/.env. It also prints the address your phone should use (your Mac's Wi-Fi address).
- npm run dev:demo: the same API on a throwaway in-memory database filled with sample data. Sign in as demo@tea.app / tea-demo-pass.
- npm test: 23 tests covering sign-up, login, refresh, password reset, follows, posts, comments, likes, saves, search, uploads, live chat, account deletion and the API docs. They run against an in-memory MongoDB and never touch yours.
- npm run docs:schemas: rebuilds the docs' response schemas after you change contract/api-types.ts (npm test reminds you).
- npm run build then npm start: production build (dist/).
- npm run email:logo: uploads the logo for emails to Cloudinary and prints the EMAIL_LOGO_URL line for api/.env.
- npm run email:preview: writes the sign-up, sign-in and reset emails to .email-previews/ so you can open them in a browser. Add `-- --send=you@gmail.com` to also send yourself a test email, which checks your SMTP settings.
- npm run migrate:legacy: upgrades the first Tea site's data to the new models, in place, keeping every id. Dry run unless you add --apply; --apply backs the database up to ../.backups/ first, and --restore=<backup file> puts it back exactly. Running it again on data that is already upgraded changes nothing.

API docs (Swagger)

- http://localhost:8800/docs: every endpoint with what it accepts and returns, and a "Try it out" button. Log in with POST /auth/login, copy the accessToken, press Authorize and paste it to call the locked routes.
- http://localhost:8800/openapi.json: the same description as an OpenAPI 3.1 file, for Postman, Insomnia or code generators.
- The docs are built from the code: request bodies from the zod schemas the routes validate with (the *Inputs objects in src/routes), responses from contract/api-types.ts. A test fails if a route is missing from src/docs/openapi.ts, so add an entry there whenever you add a route.

Settings (api/.env, see .env.example)

- MONGODB_URI: the database name at the end of the string decides where data goes (yours is /social, the original Tea data).
- JWT_SECRET: signs login tokens. Changing it signs everyone out.
- CLOUDINARY_*: photo and video uploads. Files go straight from the app to Cloudinary; the API only signs the upload and checks the result.
- SMTP_*: sign-up and reset codes (see "Email" below). With no SMTP set, or while developing with a login Gmail refuses, codes are printed in the terminal instead.
- MAIL_FROM: the sender name, e.g. Tea. A name alone is sent from SMTP_USER; a full "Tea <hello@yourdomain.com>" needs that address to be allowed on the account.
- CORS_ORIGINS: websites allowed to call the API from a browser. Add your deployed website's address here. While developing (NODE_ENV not production), pages on localhost or your Wi-Fi (192.168.x.x, 10.x.x.x) are allowed too, so the website also works from your phone.

Email

- The look is in src/lib/email-template.ts (the website's colours and fonts); the words of each email are in CODE_EMAILS in src/lib/mail.ts. Check changes with npm run email:preview.
- The logo is a normal web image, never an attachment (attached images show up in many inboxes as a file to download). Run npm run email:logo once to put assets/tea-mark.png on your Cloudinary account, then add the EMAIL_LOGO_URL it prints to api/.env. Without it the emails show the "tea" wordmark alone.
- Email apps don't run scripts, so no email can copy to the clipboard on a tap. Instead one tap or click selects the whole code, and the app's code field (and the website's) offers the code straight from Mail on iPhones and Macs.
- Gmail SMTP needs an app password, not your normal password:
  1. Use the Gmail account you want to send from. Turn on 2-Step Verification at https://myaccount.google.com/security.
  2. Open https://myaccount.google.com/apppasswords, type a name such as "Tea API" and press Create.
  3. Copy the 16 letters (Google shows them once). Put the Gmail address in SMTP_USER and the 16 letters in SMTP_PASS.
  4. Restart npm run dev, then run npm run email:preview -- --send=<your address>.
- Changing the Google account's password cancels every app password, so make a new one after that.
- When the API starts it logs in to the email server once and prints a line if the login is refused. During development a refused login doesn't block anyone: the code is printed in the terminal. In production the request fails with "We couldn't send the email just now".
- Gmail is fine while building (about 500 emails a day). For launch, a sending service such as Resend, Brevo or Postmark gives SMTP settings that go into the same variables and lands in fewer spam folders.

What changed from the first Tea server

- Real sign-in. The old routes trusted whatever email the caller sent, so anyone could delete anyone's posts or account. Now it's email + password (bcrypt) or a 6-digit email code, short-lived JWT access tokens, and refresh tokens that rotate on every use.
- Every input is validated (zod), errors come back as { title, status, detail, code, errors }, and there's rate limiting on sign-in.
- Likes, saves, follows and comments are their own collections with unique indexes, so counts can't double up. Users and posts reference each other by id, not by email.
- Cursor pagination everywhere, a ranked For You feed (your topics, popularity and freshness), Shorts, stories that expire after 24 hours, notifications, search, trending and rewards.
- The separate Socket.IO server is merged in. It authenticates with the same token and delivers new messages, read receipts and notifications live.
- The old server's bugs are gone with it: CORS that blocked the phone app, a removeUser that never removed anyone, conversations listed by username, delete routes that never ran (`pull` instead of `$pull`, missing `await`).

Deploying

Use a host that keeps a server running (Render, Railway, Fly.io). Vercel's serverless functions can't hold the chat socket open, which is why the old vercel.json is gone. Set the same variables as api/.env, build with npm run build and start with npm start.
