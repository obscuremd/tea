Tea phone app (Expo + React Native Reusables)

Built with Expo Router, NativeWind and React Native Reusables (shadcn/ui for React Native). It talks to the Express API in ../api today and will talk to the C# API in ../server later; both return the shapes in ../api/contract/api-types.ts.

- What each screen looks like and does: docs/SCREENS.md (section 7 is the current design, "Rosé Noir"); exports of the original screens are in docs/screens/
- The C# backend course: ../server/docs/

Run it

```bash
npm install
```

```bash
npx expo start
```

Scan the QR code with Expo Go (SDK 58). Start the API first (cd ../api && npm run dev, or npm run dev:demo for sample data and the demo@tea.app / tea-demo-pass login).

.env.local settings:

- EXPO_PUBLIC_API_URL: the API's address as your phone sees it, e.g. http://192.168.100.53:8800 (your Mac's Wi-Fi address; localhost means the phone itself).
- EXPO_PUBLIC_LIVE: which features use the real API. * means all; leave it empty to run on the built-in mock data with no server.
- EXPO_PUBLIC_WEB_URL: the website, used for shared post links (/p/<id>). For now that's the website running on your Mac, e.g. http://192.168.100.53:5173 (leave it empty to use the API's address with port 5173).

Checks: npm run typecheck.

Folder map

```
app/                         screens (file = route, Expo Router)
  _layout.tsx                providers (React Query, auth, toast), fonts, signed-in/out guard
  (auth)/                    onboarding, sign-in, register, interests, forgot-password
  (app)/                     everything after login
    (tabs)/                  bottom tabs: (home) · search · create · messages · profile
      (home)/                feed, notifications
      messages/              conversations and a chat thread (live over Socket.IO)
      profile/               my profile, edit profile, badges, points rules
    upload.tsx               "Upload a picture" sheet (opened by the Create tab)
    posts/[id]/comments.tsx  comments sheet
    stories/                 story viewer and the "Your story" composer
    shorts/index.tsx         full-screen Shorts (vertical video) viewer
    users/[id].tsx           someone else's profile
components/
  ui/                        React Native Reusables primitives (button, input, dialog, tabs, select…)
  layout/                    Screen wrapper, headers, the tab bar
  feed/ shorts/              PostCard, StoriesRow, CommentCard, ShortSlide…
  brand.tsx                  the Tea mark and wordmark
  buttons.tsx form.tsx list.tsx …  shared building blocks (PrimaryButton, Pill, Eyebrow, TextField, ListRow…)
  motion.tsx                 PressableScale, FadeInItem, count-ups (one easing curve for everything)
lib/
  api/                       the only place that talks to the backend
    types.ts                 re-exports ../api/contract/api-types.ts (the contract) plus app-only types
    client.ts                fetch wrapper, tokens and refresh, mock/real switch
    auth.ts social.ts chat.ts media.ts rewards.ts  one function per endpoint
    mock-data.ts             in-memory data for running without a server
  realtime.ts                Socket.IO connection and useRealtime()
  auth.tsx                   AuthProvider / useAuth()
  theme.ts                   colours, the Tea gradient and font names for non-Tailwind places
assets/fonts/                Fraunces Soft (the display serif), baked from the variable font
global.css / tailwind.config.js  design tokens (docs/SCREENS.md section 7)
docs/                        SCREENS.md (screens + design system) and the original screen exports
design/                      logo and app icon sources (SVG)
```

Patterns to follow

- Screens never call fetch. Use api.* with TanStack Query, e.g. `useQuery({ queryKey: ['feed', tab], queryFn: () => api.posts.feed(tab) })`, and after a change `queryClient.invalidateQueries({ queryKey: [...] })`.
- New endpoint: add the type to ../api/contract/api-types.ts, add a function to the matching lib/api/*.ts with `request('<feature>', real, mock)`, then use it in the screen.
- Uploads: `api.media.uploadImage(uri)` signs with the API, sends the file straight to Cloudinary and registers it; pass the returned media id to the post or profile call.
- Styling: Tailwind classes via NativeWind, following docs/SCREENS.md section 7. Colours: bg-background, bg-card, border-border, text-foreground, text-muted-foreground, and rose (text-rose-soft, bg-rose) for the one accent. The Tea gradient (GRADIENT in lib/theme.ts) is for brand moments only.
- Type: font-display (Fraunces Soft) for titles, names and big numbers, font-display-italic for the italic; everything else is Figtree through the normal font-medium / font-semibold classes, which are remapped to the right font files.

Known notes

- The design is dark-only; the app forces dark mode (app/_layout.tsx).
- package.json has an overrides entry for react-native-screens: expo-router otherwise installs its own newer copy, and two copies crash Android with "Tried to register two views with the same name RNSScreen". After changing native dependencies, check with npm ls react-native-screens (it should list one version).
- Expo Router 58: each Stack.Protected group needs a redirectTo, or a signed-out start shows "Page not found".
- npm run typecheck hides the few remaining type errors that live inside node_modules.
