Tea

What's the tea? A social app: feed, Shorts, stories, live chat, notifications and rewards. One design ("Rosé Noir") across the phone app and the website, both talking to the same API.

What lives where (four folders)

- client/ is the phone app (Expo / React Native, Reusables + NativeWind). Run it in Expo Go. client/docs/SCREENS.md describes every screen and the design system; client/design/ has the logo and app icon sources.
- web/ is the website (Vite + React + Tailwind). Same design and the same API as the app.
- api/ is the TypeScript backend (Express + MongoDB) the app and website use today, with live chat (Socket.IO), email codes and Cloudinary uploads. api/contract/api-types.ts is the API contract: the app, the website and this API all use these types, so they can't drift apart, and the C# API must return the same JSON.
- server/ is the C# / ASP.NET Core backend you are building by following server/docs/. It will replace api/ when it's ready.

Run it locally (three terminals)

```bash
cd api && npm install && npm run dev
```

```bash
cd web && npm install && npm run dev
```

```bash
cd client && npm install && npx expo start
```

- api/.env holds the server secrets (MongoDB, JWT, Cloudinary, Gmail SMTP). It is git-ignored. Copy api/.env.example to start.
- client/.env.local points the app at the API. On a phone use your Mac's Wi-Fi address, e.g. http://192.168.100.53:8800, not localhost.
- web/.env.local can point the website at the API; left empty it uses port 8800 on the same computer, which is what you want locally.
- API docs (Swagger) are at http://localhost:8800/docs while the API runs.

Try it without touching your database

```bash
cd api && npm run dev:demo
```

That starts the real API on a throwaway in-memory database with sample people, posts and a chat. Sign in as demo@tea.app with password tea-demo-pass.

Checks

```bash
cd api && npm test
```

```bash
cd client && npm run typecheck
```

```bash
cd web && npm run typecheck
```

The old Tea data

The API uses the "social" database, which holds the first Tea site's data. The migration below upgrades it to the new models in place (every id kept, so old links still work). It does a dry run unless you add --apply, backs everything up to .backups/ first, and only touches documents still in the old shape, so running it twice is harmless.

```bash
cd api && npm run migrate:legacy
```

Old accounts have no password (the old site used Clerk). Those people sign in with "Email code", or set a password with "Forgot password?".
