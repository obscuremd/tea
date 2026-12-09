# API Contract

Every request the C-Orb app makes, what it sends, and what it expects back. When you build an endpoint, this is
the checklist; when something doesn't show up in the app, this is where you compare.

**The source of truth is the app's code:** the TypeScript types in `client/lib/api/types.ts` and the calls in
`client/lib/api/*.ts`. If this table and the code ever disagree, the code wins.

---

## How to read this table

| Column | Meaning |
| --- | --- |
| **Feature** | The switch in `EXPO_PUBLIC_LIVE` that makes the app call this endpoint for real ([how the switch works](../01-the-big-picture.md#4-how-the-c-orb-app-switches-from-fake-to-real-data)) |
| **Method & path** | The HTTP method and the path, **after** `/api/v1`. So `GET /feed` means `GET http://<your server>/api/v1/feed`. `{id}` is a placeholder for a real ID. `?cursor=` lists optional query parameters |
| **🔒** | Requires login: the request carries `Authorization: Bearer <access token>`, and your action (or controller) has `[Authorize]` ([Stage 3](../07-stage-3-accounts-and-login.md#311-protecting-your-endpoints)) |
| **Request** | The JSON body the app sends. `{email,password}` means `{ "email": "…", "password": "…" }`. `–` means no body |
| **Response** | What the app expects back. A name like `Post` or `Page<Post>` refers to a type in `client/lib/api/types.ts`. `204` means "no content": success with an empty body |
| **Screens** | Where in the app it's used. The `sNN` numbers match [`SCREENS.md`](../../../client/docs/SCREENS.md) |

### Rules that apply to every endpoint

- **JSON names are camelCase.** Your C# records use PascalCase (`DisplayName`); ASP.NET Core converts them to
  camelCase (`displayName`) automatically. The **spelling** must match `types.ts` exactly.
- **Lists that can be long are paged** as `Page<T>` = `{ "items": [...], "nextCursor": "..." | null }`. The app
  sends the `nextCursor` it received back as `?cursor=` to get the next page; `null` means "no more"
  ([cursor pagination](../06-stage-2-database-and-feed.md#212-the-feed-controller)).
- **Errors are problem details**: `{ "title": "...", "detail": "...", "status": 400 }`, produced by
  `Problem(…)` and `ValidationProblem(…)`. The app shows `detail` (or `title`) to the user.
- **IDs** are strings in JSON. In C# they're `Guid`s (topics use `int`).
- **Dates** are ISO 8601 strings, e.g. `"2026-10-19T09:00:00+00:00"`. In C#, `DateTimeOffset`.

---

## The endpoints

| Feature | Method & path | Request | Response | Screens |
| --- | --- | --- | --- | --- |
| auth | `POST /auth/register` | `{email,password}` | `{otpSentTo}` | s05 |
| auth | `POST /auth/login` | `{email,password}` | `AuthResponse` | s05 |
| auth | `POST /auth/otp/send` | `{destination,purpose}` | 204 | s06, s07 |
| auth | `POST /auth/otp/verify` | `{destination,code,purpose}` | `AuthResponse` | s07 |
| auth | `POST /auth/refresh` | `{refreshToken}` | `AuthTokens` | (silent) |
| auth | 🔒 `POST /auth/logout` | – | 204 | s65 |
| auth | `POST /auth/password/forgot` | `{email}` | 204 | s09 |
| auth | `POST /auth/password/verify-otp` | `{email,code}` | `{resetToken}` | s10 |
| auth | `POST /auth/password/reset` | `{resetToken,newPassword}` | 204 | s11 |
| auth | `POST /auth/external/{provider}` | `{idToken}` | `AuthResponse` | s05 |
| auth | 🔒 `GET /users/me` | – | `User` | app start |
| auth | 🔒 `POST /users/me/onboarding` | `OnboardingInput` | `User` | s08 |
| feed | 🔒 `GET /feed?tab=for-you\|friends\|shorts&cursor=&topic=` | – | `Page<Post>` (For You: ranked, offset cursor; `topic` slug filters) | s12 |
| feed | 🔒 `POST /media` | multipart `file` | `Media` | s14 |
| feed | 🔒 `POST /media/uploads` | `{contentType,sizeBytes,durationSec}` | `UploadTicket {mediaId,uploadUrl,expiresAt}`, then the app PUTs the file to `uploadUrl` | upload (Shorts) |
| feed | 🔒 `POST /posts/{id}/view` | – | 204 (once per person per day) | Shorts viewer |
| feed | 🔒 `POST /posts` | `{caption,mediaIds,taggedUserIds,topicIds (max 3),location}` | `Post` | s16 |
| feed | 🔒 `POST/DELETE /posts/{id}/like` | – | 204 | s12 |
| feed | 🔒 `POST/DELETE /posts/{id}/save` | – | 204 (bookmarks, table `post_saves(user_id, post_id)`) | s12, s63 Wishlists |
| feed | 🔒 `GET /users/{id}/posts?tab=posts\|tagged\|wishlist` | – | `Page<Post>` | s63 |
| topics | `GET /topics` | – | `Topic[]` | interests picker, upload |
| topics | 🔒 `GET /users/me/interests` | – | `number[]` (topic ids) | interests picker |
| topics | 🔒 `PUT /users/me/interests` | `{topicIds}` | 204 | onboarding, Edit Profile |
| topics | 🔒 `POST /posts/{id}/not-interested` | – | 204 | post ⋯ menu |
| topics | 🔒 `POST /posts/{id}/share` | – | 204 | share button |
| comments | 🔒 `GET /posts/{id}/comments?cursor=` | – | `Page<Comment>` | s19 |
| comments | 🔒 `GET /comments/{id}/replies` | – | `Comment[]` | s20 |
| comments | 🔒 `POST /posts/{id}/comments` | `{body,parentId}` | `Comment` | s19 |
| comments | 🔒 `POST/DELETE /comments/{id}/like` | – | 204 | s19 |
| stories | 🔒 `GET /stories` | – | `StoryRing[]` | s12 |
| stories | 🔒 `GET /stories/{userId}` | – | `Story[]` | s21–s23 |
| users | 🔒 `GET /users/{id}` | – | `User` | s64 |
| users | 🔒 `PATCH /users/me` | partial `User` | `User` | s65 |
| users | 🔒 `POST/DELETE /users/{id}/follow` | – | 204 | s25, s64 |
| users | 🔒 `GET /users/suggested` | – | `UserSummary[]` | s25 |
| users | 🔒 `DELETE /users/me` | – | 204 | s65 |
| search | 🔒 `GET /search?q=&type=` | – | `SearchResults` | s26, s27 |
| search | 🔒 `GET /search/recent` | – | `string[]` | s25 |
| search | 🔒 `POST /search/recent` | `{q}` | 204 (keep the latest 8, newest first; called on submit, not per keystroke) | s25 |
| search | `GET /trending` | – | `TrendingTopic[]` | s25 |
| notifications | 🔒 `GET /notifications?cursor=` | – | `Page<AppNotification>` | s28 |
| notifications | 🔒 `POST /notifications/read-all` | – | 204 | s28 |
| chat | 🔒 `GET /conversations` | – | `Conversation[]` | s31 |
| chat | 🔒 `GET /conversations/{id}` | – | `Conversation` | s32 |
| chat | 🔒 `POST /conversations` | `{userId}` | `Conversation` | profile → message |
| chat | 🔒 `GET /conversations/{id}/messages?before=` | – | `Page<Message>` | s33 |
| chat | 🔒 `POST /conversations/{id}/messages` | `{body}` | `Message` | s33 |
| chat | 🔒 `POST /conversations/{id}/read` | – | 204 (sets your `last_read_at` to now) | s33, opening a chat |
| chat | 🔒 WS `/hubs/chat` | events `message`, `typing`, `read` | – | s33 |
| market | 🔒 `GET /market/home` | – | `MarketHome` | s34 |
| market | 🔒 `GET /products?q=&cursor=` | – | `Page<Product>` | s34 |
| market | 🔒 `GET /products/{id}` | – | `Product` | s35 |
| market | 🔒 `GET /products/{id}/reviews` | – | `Page<Review>` | s36 |
| market | 🔒 `POST/DELETE /wishlist/{productId}` | – | 204 | ♡ on product cards, Seller hub "My Wishlists" |
| market | 🔒 `GET /wishlist` | – | `Product[]` | Seller hub → Wishlist |
| market | 🔒 `GET /products/recent` | – | `Product[]` (last 20 opened; `GET /products/{id}` records a view) | Seller hub → Recently viewed |
| market | 🔒 `GET /cart` · `POST /cart/items` · `PATCH /cart/items/{id}` | `{productId,quantity}` / `{quantity}` | `Cart` | s37 |
| market | 🔒 `GET /orders?status=` | – | `Order[]` | s37 |
| market | 🔒 `GET /checkout/quote` | – | `CheckoutQuote` | s38 |
| market | 🔒 `POST /orders/checkout` | `{paymentMethod}` | `Order` | s38 |
| market | 🔒 `POST /payments/initialize` | `{channel}` | `{authorizationUrl,reference}` | s39 |
| seller | 🔒 `GET /seller/me` | – | `SellerDashboard` | s40 |
| seller | 🔒 `GET /seller/listings?status=&q=` | – | `Product[]` | s41 |
| seller | 🔒 `POST /seller/listings` | multipart | `Product` | Create Listing |
| seller | 🔒 `PATCH /seller/listings/{id}` | `{title,description,price,category,stock}` | `Product` | Edit listing |
| seller | 🔒 `PATCH /seller/listings/{id}/status` | `{status}` | `Product` | s41, s42 |
| seller | 🔒 `DELETE /seller/listings/{id}` | – | 204 | s42 |
| seller | 🔒 `GET /seller/listings/{id}/insights?days=7` | – | `ListingInsights` | s42 |
| seller | 🔒 `GET /seller/orders?status=&q=` · `GET /seller/orders/{id}` | – | `Order[]` / `Order` | s43, s44 |
| seller | 🔒 `GET /seller/reviews` | – | `{total,average,items}` | s45 |
| seller | 🔒 `GET /market/profiles/{userId}` · `/listings` · `/reviews` | – | `MarketProfile` … | s56–s62 |
| seller | 🔒 `PATCH /market/profiles/me` | `{businessName,slogan,bio}` | `MarketProfile` | s57 |
| wallet | 🔒 `GET /wallet` | – | `Wallet` | s46 |
| wallet | 🔒 `GET /wallet/transactions?q=&cursor=&limit=` | – | `Page<Transaction>` | s46, s47 |
| wallet | 🔒 `GET /wallet/funding-account` | – | `FundingAccount` | s49 |
| wallet | 🔒 `POST /wallet/fund/card` | `{amount}` | `{authorizationUrl,reference}` | s51 |
| wallet | 🔒 `GET /banks` | – | `Bank[]` | s53 |
| wallet | 🔒 `POST /wallet/resolve-account` | `{bankCode,accountNumber}` | `{accountName}` | s54 |
| wallet | 🔒 `POST /wallet/transfers` | `{bankCode,accountNumber,amount,pin}` | `Transaction` | s55 |
| wallet | `POST /webhooks/paystack` | Paystack event | 200 | – |
| rewards | 🔒 `GET /rewards/me` | – | `RewardsSummary` | s66 |

---

## Which stage builds what

| Feature switch | Built in |
| --- | --- |
| `search` | [Stage 1](../05-stage-1-hello-api.md) (made-up data), [Stage 4](../09-stage-4-social.md#46-real-search) (real search) |
| `feed` | [Stage 2](../06-stage-2-database-and-feed.md), extended in [3.5](../08-stage-3.5-for-you-feed.md) and [4.5](../10-stage-4.5-shorts.md) |
| `auth` | [Stage 3](../07-stage-3-accounts-and-login.md); external providers in [Stage 9](../15-stage-9-rewards-security.md) |
| `topics` | [Stage 3.5](../08-stage-3.5-for-you-feed.md) |
| `comments`, `users`, `notifications`, `stories` | [Stage 4](../09-stage-4-social.md) |
| `market`, `seller` | [Stage 5](../11-stage-5-marketplace.md) |
| `chat` | [Stage 6](../12-stage-6-realtime-chat.md) |
| `wallet` | [Stage 8](../14-stage-8-wallet-payments.md) |
| `rewards` | [Stage 9](../15-stage-9-rewards-security.md) |
