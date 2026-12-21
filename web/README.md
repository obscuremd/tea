Tea website

The website version of Tea: Vite + React 19 + Tailwind, built to look and behave like the phone app (same tokens, Fraunces Soft + Figtree, the Tea gradient). It talks to the API in ../api through the shared contract in ../api/contract/api-types.ts.

- npm run dev: http://localhost:5173, and on your Wi-Fi address (e.g. http://192.168.100.53:5173) so links shared from the phone app open. Start the API first: cd ../api && npm run dev, or npm run dev:demo for sample data.
- npm run build: type-checks, then builds to dist/.
- .env.local can set VITE_API_URL (the API's address). Leave it empty while developing: the site then calls port 8800 on whatever computer served the page (localhost on your Mac, 192.168.x.x from your phone). Never put secrets here: VITE_ values end up in the browser.

Pages: sign in / sign up with email codes, password reset, onboarding (about you + interests), Home (stories, For you · Following · Shorts, topic chips), Discover, Messages (live), Activity, profiles (/me and /u/:id), a public post page (/p/:id, the link the app shares), Settings and Rewards.

Deploying: any static host. vercel.json and netlify.toml send every path to index.html. Set VITE_API_URL to the deployed API, and add the site's address to CORS_ORIGINS in the API's settings.
