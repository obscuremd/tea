# Tea: Screen & Design Reference

> **Use this file instead of the Figma PDF.** It was produced from `mobile screen.pdf` (one Figma board titled
> **"Dark Mode"**, 67 phone frames at 390 × 844 pt, iPhone 13/14 size). Every frame was exported to
> [`client/docs/screens/`](screens/) so you can still *see* a screen when you need to, and this document describes
> what each one contains, how it maps to a route in the app, and what data it needs from the backend.
>
> The app is now Tea, styled "Rosé Noir", and the marketplace and wallet are gone (Dec 2026). §2–§4 describe the
> original C-Orb Figma, including screens that no longer exist; §7 lists the current tokens, type, motion and
> per-screen changes, and applies to the website (web/) too. Where they differ, §7 wins.

---

## 1. What the product is

C-Orb is a **community + marketplace** app aimed at Nigeria (₦ / `+234` / Paystack / Moniepoint show up in
the design). It combines five products in one:

| Area | What users do | Facebook equivalent |
| --- | --- | --- |
| **Social** | Feed (For You / Shorts / Friends), picture posts, likes, threaded comments, stories, follow | News Feed, Stories |
| **Messaging** | 1-to-1 chat with "last seen" and read ticks | Messenger |
| **Marketplace** | Browse products, cart, checkout, reviews; sellers manage listings and sales orders | Marketplace |
| **Rewards** | Earn points (post +5, like +1, comment +1, signup +1), badges/ranks, paid per post | Creator monetization |

---

## 2. Design tokens

The design is **dark mode only**. Colours were sampled directly from the rendered frames.
These are the **v1 (Figma)** values. The app now uses the v3 palette in [§7.1](#71-tokens).

### Colours

| Token | Hex | Where it's used |
| --- | --- | --- |
| `background` | `#08080B` | Every screen background, cards (cards are outlined, not filled) |
| `foreground` | `#FBFBFB` | Primary text, icons |
| `secondary` / `muted` | `#1F1F23` | Secondary buttons ("Sign Up", "Continue with Google"), like/comment pills, selected tab, chips |
| `border` / `input` | `#333337` | Card outlines, input outlines, dividers |
| `muted-foreground` | `#B0B0B8` | Sub-text ("Username example", timestamps, descriptions) |
| `primary` (solid fallback) | `#0F5E74` | Primary buttons when a gradient isn't possible |
| **Primary gradient** | `#156B77` → `#084B6F` (left → right) | All primary CTAs: Get Started, Continue, Login, Verify, Upload, Add To Cart, Checkout, Place Order, Make Payment, Confirm, Create Listing, Mark as Sold, active "10 Listings / 23 Posts" chip |
| `brand-teal` | `#2AD9D0` | Counts next to titles ("Comments • **8**"), the word "**Following**" in notifications, onboarding page indicator |
| `link` / active tab | `#0A84C1` | Active bottom-tab icon, "View Profile", "How to Get Points" |
| `success` | `#00A47C` | "Upload Successful" toast, "Delivery Requires Pin confirmation", credit amount pill, selected radio check |
| `warning` | `#F6D66A` | Log-Out icon |
| `destructive` | `#EF4444` | Delete Account icon |
| White pill | `#FFFFFF` bg / `#08080B` text | "Follow", "Add" (♡ Add), "View 20 Replies", "More Info", rating "4.5", amount pills, "Connect", "Copy", "Mark as Sold" (in grids) |

### Shape, type, spacing

- **Radius:** inputs & buttons ≈ 8 pt; cards ≈ 12 pt; avatars & pills fully round; dialogs ≈ 12 pt.
- **Screen padding:** 16 pt horizontal. Vertical gaps between sections ≈ 24–32 pt.
- **Typography:** a rounded geometric sans (looks like **Bai Jamjuree**; check in Figma). Sizes: screen titles 18–20
  semibold, section headers 16 semibold, body 14, captions 12. The app currently uses the system font; swap in the
  real font with `expo-font` when confirmed.
- **Icons:** outline style matching **Lucide**: `house`, `search`, `square-plus`, `shopping-cart`, `bell`,
  `message-circle`, `heart`, `send`, `chevron-left`, `chevron-right`, `chevron-down`, `map-pin`, `users`,
  `image-plus`, `x`, `eye`, `star`, `trophy`, `award`, `pencil-line` (edit), `sliders-horizontal` (filter), `copy`.
- **Primary button:** full width, height ≈ 48 pt, gradient fill, 1 px lighter-teal border, white medium text.
- **Inputs:** height ≈ 44–48 pt, transparent fill, 1 px `border`, placeholder in muted text, optional label above.
- **Segmented tabs** ("Email | Phone Number", "For You | Shorts | Friends", "Description | Reviews",
  "My Cart | On-Going | Completed"): outlined container, selected segment filled `#1F1F23`.
- **Bottom sheets / dialogs** (Upload a Picture, Tag People, Comments, Verify OTP, Confirm Pin): the screen behind is
  **blurred**, and the sheet is `#08080B` with a `border` outline and a round ✕ close button top-right.

### Global layout pieces

| Piece | Description |
| --- | --- |
| **App header** | Logo (white rounded square, 40 pt) + title ("Home", "Search", "Market Place") on the left; outlined square icon buttons on the right: 🔔 notifications + 💬 chats (social), or 🛒 cart + 👤 seller hub (market). |
| **Back header** | Small `<` chevron on its own row, then the page title below it, left-aligned (e.g. "Sales Orders", "Transactions"). |
| **Bottom tab bar** | 5 icons, no labels: **Home** (house) · **Search** · **Create** (square-plus) · **Market** (shopping-cart) · **Profile** (user's avatar). Active icon is `link` blue. The bar shows on almost every screen, including stacked pages. |
| **Toast** | Top of screen, bordered in `success` green, check icon + title + sub-title ("Upload Successful / your upload is now live"). |

---

## 3. Navigation map

```
Onboarding (4 slides) ─▶ Sign in / Sign up (Email | Phone) ─▶ Verify OTP ─▶ Tell us about yourself ─▶ Home
                          └─▶ Forgot password: email ─▶ OTP ─▶ new password ─▶ Sign in

Bottom tabs
├── Home ──┬─ 🔔 Notifications
│          ├─ 💬 Chat list ─▶ Direct message
│          ├─ Story circle ─▶ Story viewer ─▶ Story comments
│          └─ Post 💬 ─▶ Comments (sheet) ─▶ Replies
├── Search ─▶ Results (Users / Posts) ─▶ See more users ─▶ User profile
├── Create ─▶ Upload a Picture (sheet) ─▶ Tag People ─▶ Upload ─▶ toast on Home
├── Market ─┬─ Product page (Description | Reviews) ─▶ Add To Cart
│           ├─ 🛒 Cart (My Cart | On-Going | Completed) ─▶ Checkout ─▶ Pay Online
│           └─ 👤 Seller hub ─┬─ View Profile ─▶ Marketplace profile (All/Sold/Available/Pending) ─▶ Edit marketplace profile
│                             ├─ Balance "More Info" ─▶ Wallet ─┬─ Transactions
│                             │                                 ├─ Add Money ─▶ Bank transfer | Card ─▶ Amount
│                             │                                 └─ Transfer ─▶ Send Money ─▶ Confirm PIN
│                             ├─ My Listings ─▶ Single listing (edit / mark sold / pending / delete / insights)
│                             ├─ Sale Orders ─▶ Order detail
│                             └─ Reviews
└── Profile (Posts | Tagged | Wishlists) ─▶ Edit Profile ─▶ Badges ─▶ How points are awarded
```

---

## 4. Screen-by-screen reference

Each table row gives: **frame id** (link to the exported image) · **route** in `client/app` · **what's on it** ·
**data / API it needs** (see the [API contract](backend/reference/api-contract.md) for the endpoint list).

### 4.1 Onboarding & Auth

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s01](screens/s01-splash-1-welcome.jpg) | `(auth)/onboarding` slide 1 | Logo centred, **"C-ORB"**, "Find the perfect way to connect and grow with C-Orb.", 3-dash page indicator, **Get Started** | Static |
| [s02](screens/s02-splash-2-community.jpg) | slide 2 | Gradient card holding a phone mock-up of the feed, **"A Community for you . . ."**, "Share ideas, get feedback, and grow with C-Orb's friendly expert community.", **Continue** | Static |
| [s03](screens/s03-splash-3-business.jpg) | slide 3 | Phone mock-up of a product, **". . . And your Buisness"** *(typo)*, "C-Orb is a community marketplace where sellers showcase and buyers find what they need.", **Continue** | Static |
| [s04](screens/s04-splash-4-get-started.jpg) | slide 4 | Full-bleed photo fading to black, **"Let's get started"**, "Join C-Orb today and discover a community like no other", **Continue** → sign-in | Static |
| [s05](screens/s05-auth-email.jpg) | `(auth)/sign-in` (Email tab) | Photo header, "C-Orb", tagline, segmented **Email \| Phone Number**, Email + Password inputs, **Login** (gradient) + **Sign Up** (secondary) side by side, "Forgot Password?", "or" divider, Continue with **Google / Facebook / Apple** | `POST /auth/login`, `POST /auth/register`, `POST /auth/external/{provider}` |
| [s06](screens/s06-auth-phone.jpg) | `(auth)/sign-in` (Phone tab) | `+234` prefix + Phone Number input, **Verify**, Forgot Password?, social buttons | `POST /auth/otp/send` (purpose `login`) |
| [s07](screens/s07-auth-verify-otp.jpg) | OTP **dialog** over sign-in | "Verify OTP", "Verify the 6 Digit otp sent to your email", 3 groups of 2 boxes separated by dots, "didn't recieve otp? **Send Again**", **Verify**, ✕ close. *(Background still has leftover "Maruwa / ChopLyfe" text from another project.)* | `POST /auth/otp/verify`, resend → `POST /auth/otp/send` |
| [s08](screens/s08-registration.jpg) | `(auth)/register` | "Tell us About Yourself", "Fill out this form so we can personalize your experience…", avatar placeholder, **Choose An Avatar** (6 illustrated avatars), Username, First Name + Last Name, `+234` Phone Number, Residential Address, **Verify** | `GET /avatars` (or static), `POST /users/me/onboarding` |
| [s09](screens/s09-forgot-password-email.jpg) | `(auth)/forgot-password` step 1 | "Forgot Password ?", explanation, Email label + input, **Verify** | `POST /auth/password/forgot` |
| [s10](screens/s10-forgot-password-otp.jpg) | step 2 (OTP dialog) | Same OTP dialog as s07 | `POST /auth/otp/verify` (purpose `reset`) |
| [s11](screens/s11-forgot-password-new.jpg) | step 3 | New Password label + input, **Verify** | `POST /auth/password/reset` |

### 4.2 Home / Feed

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s12](screens/s12-home-feed.jpg) | `(tabs)/index` | App header "Home" + 🔔 💬; **stories row** (7 round avatars); segmented **For You \| Shorts \| Friends**; post cards | `GET /stories`, `GET /feed?tab=` |
| [s13](screens/s13-home-feed-no-stories.jpg) | same, scrolled | Feed only. Shows a **text-only post** (no image) between picture posts | – |
| [s18](screens/s18-upload-on-feed.jpg) | same | Feed after an upload (new post at top) | Invalidate feed after `POST /posts` |

**Post card:** outlined card (radius 12): avatar 40 + **Name** + `Username` (muted), optional image (radius 8, ~16:10),
caption (14, up to ~6 lines), action row: **♡ 143.7k** pill, **💬** pill, **➤ share** pill (all `#1F1F23`).

### 4.3 Create / Upload

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s14](screens/s14-upload-empty.jpg) | `(tabs)/create` | Sheet over blurred feed: **"Upload a Picture"**, "Share what you have with the rest of c-orb", dashed drop-zone with image-plus icon, "What's happening?" input, 👥 **Tag People** (blue), 📍 Add Location, **Upload** (disabled/grey) | Pick image (device) |
| [s15](screens/s15-upload-tag-people.jpg) | Tag People sheet | **"Tag People"**, "You can only tag up to 15 people", search input, chips of names (selected = filled) | `GET /search?type=users&q=` |
| [s16](screens/s16-upload-ready.jpg) | sheet, filled | Image carousel preview, "👥 David Ajikobi and 10 others", "📍 Ikeja, Nigeria", **Upload** (gradient, enabled) | `POST /media`, `POST /posts` |
| [s17](screens/s17-upload-success-toast.jpg) | Home + toast | Green toast **"Upload Successful – your upload is now live"** | – |

### 4.4 Comments & Stories

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s19](screens/s19-comments.jpg) | `posts/[id]/comments` | Sheet: **"Comments • 8"**, comment cards (avatar, name, text, ♡ count, 💬, ➤), white pill **"View 20 Replies"**, bottom "Add a Comment" input + send button | `GET /posts/{id}/comments`, `POST /posts/{id}/comments` |
| [s20](screens/s20-comments-replies.jpg) | same, replies open | Replies indented with an L-shaped connector line; nested twice; pill **"Close all Replies"** | `GET /comments/{id}/replies`, `POST /posts/{id}/comments {parentId}` |
| [s21](screens/s21-story-landscape.jpg) | `stories/[userId]` | Header gradient with avatar + name, 3 progress segments, landscape image centred, caption, ♡ + "Add a Comment" + send | `GET /stories/{userId}` |
| [s22](screens/s22-story-portrait.jpg) | same | Portrait image, same chrome | – |
| [s23](screens/s23-story-fullscreen.jpg) | same | Full-bleed image under the chrome | – |
| [s24](screens/s24-story-comments.jpg) | same + sheet | Comments sheet (as s19) over the blurred story | Story comments use the comments endpoints |

### 4.5 Search

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s25](screens/s25-search.jpg) | `(tabs)/search` | App header "Search"; input "Search . . ." + **Search** button; **Recent Searches** (first row highlighted) + See more ⌄; **Trending Topics** (title + "Just Watched" + thumbnail; highlighted item has blue outline) + See more; **Who to follow** cards (avatar, name, @handle, white **Follow** pill) + See more | `GET /search/recent`, `GET /trending`, `GET /users/suggested` |
| [s26](screens/s26-search-results.jpg) | same, with query | **Users** (horizontal scrolling cards) + See more; **Posts** (post cards) | `GET /search?q=` |
| [s27](screens/s27-search-more-users.jpg) | same, "See more" users | Vertical list of user cards with Follow | `GET /search?type=users&q=` |

### 4.6 Notifications

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s28](screens/s28-notifications.jpg) / [s29](screens/s29-notifications-alt.jpg) | `notifications` | *(Header shows "Search", a copy-paste slip; use "Notifications".)* Groups **Today / This Week / This Month**, each with See more. Rows: avatar or icon (🏆 trophy for points, 🏅 award for badge), title, sub-text ("Liked your post", "Replied to your comment", "Started **Following** you", "You've just earned a point", "You're Badge has been Upgraded"), post thumbnail on the right. Unread row has a blue outline + lighter fill. s28 and s29 are identical. | `GET /notifications`, `POST /notifications/read-all` |

### 4.7 Chat

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s30](screens/s30-chat-empty.jpg) | `chats/index` (empty) | Header "Home" *(should probably say "Chats")*, **Chat List**, search input + round search button, illustration, **"No Messages, yet."**, "No messages in your inbox, yet!" | – |
| [s31](screens/s31-chat-list.jpg) | `chats/index` | Online-friends avatar row, then rows: avatar, **Name**, last message, time "12:24 pm", unread count in a white pill | `GET /conversations` |
| [s32](screens/s32-dm-empty.jpg) | `chats/[id]` (empty) | Outlined header: `<`, avatar, **Name**, "Last Seen . 1h ago", 🔍 and ⋮ buttons; hand-drawn arrow + "Don't be shy, start a conversation.." in teal script; input "Type a Message" + round button | – |
| [s33](screens/s33-dm.jpg) | `chats/[id]` | Bubbles: **received** = `#1F1F23` left with time below; **sent** = white bubble with dark text, right-aligned, ✓✓ + time | `GET /conversations/{id}/messages`, `POST …/messages`, real-time via SignalR `/hubs/chat` |

### 4.8 Marketplace (buyer)

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s34](screens/s34-market-home.jpg) | `(tabs)/market` | Header "Market Place" + 🛒 + 👤; **Current Address** "19b Tunji Oluwatayo, Ogu… ⌄"; search; **Promo Deals** (horizontal: "50% off" teal badge, image, name, price, white **♡ Add**); **Today's Picks** (2-column grid, same card) | `GET /market/home`, `POST /cart/items`, `GET /addresses` |
| [s35](screens/s35-product-description.jpg) | `market/products/[id]` | Image carousel (3 segments), name, **$2500.00**, category chip "Vehicles", "20 in stock", tabs **Description \| Reviews**, long description, sticky **Add To Cart** | `GET /products/{id}` |
| [s36](screens/s36-product-reviews.jpg) | same, Reviews tab | **"Reviews • 8"**, review cards: avatar, name, time, rating pill "4.5", text | `GET /products/{id}/reviews` |
| [s37](screens/s37-cart.jpg) | `market/cart` | Tabs **My Cart \| On-Going \| Completed**; rows: round image, name, price, stepper **+ 4 −**; sticky **Checkout : $ 500,000.00** | `GET /cart`, `PATCH /cart/items/{id}`, `GET /orders?status=` |
| [s38](screens/s38-checkout.jpg) | `market/checkout` | **Delivery Information** ("Delivery Requires Pin confirmation" in green; address + contact rows with edit icons), **Payement Summary** *(typo)*: Sub Total, Delivery Fee, Service Fee, Total; **Payment Method** radios: 💳 Wallet ($275.00), 🌐 Pay Online, 👥 Pay for me ("Share payment link with friends…"); **Place Order** | `POST /orders/checkout` |
| [s39](screens/s39-pay-online.jpg) | `market/pay-online` | "Pay Online", "How Would you like to pay", radios: Card, Bank Transfer, Bank Transfer *(duplicate)*, USSD, QR Code; **Make Payment** | `POST /payments/initialize` (Paystack) |

### 4.9 Marketplace (seller), called "Market Place Settings" in Figma

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s40](screens/s40-seller-settings.jpg) | `market/seller` | `<`, avatar + name + "View Profile" (blue); **Seller Info** card: Balance $2500.00, 👁 hide toggle, white **More Info** pill; quick buttons **My Listings / Sale Orders / Reviews**; **Activities**: My Wishlists, Orders, Recently Viewed, Recently Searched; **More**: FAQs, Get Help (all with chevrons) | `GET /seller/me` |
| [s41](screens/s41-my-listings.jpg) | `market/listings` | "Your Listings", **Create Listing** (gradient, ⊞ icon), search; **All Listings ⌄** filter + search + filter icon; 3-column grid: image, name, price (strikethrough old price when discounted), status button: **Sold** (secondary), **Pending** (outline), **Mark as Sold** (white) | `GET /seller/listings?status=`, `PATCH /seller/listings/{id}/status` |
| [s42](screens/s42-single-listing.jpg) | `market/listings/[id]` | "Go Back to Listing", carousel, name, **$2500.00 ~~$3000.00~~**, category, stock; **Edit Listing**, **Mark as Sold** (gradient), **Mark as pending**, **Delete Listing**, **⋮ More**; **MarketPlace Insight – Last 7 days**: 👁 2 Clicks, ♡ 0 saves, ↗ 0 shares | `GET /seller/listings/{id}`, `GET …/insights`, `PATCH`, `DELETE` |
| [s43](screens/s43-sales-orders.jpg) | `market/sales-orders` | "Sales Orders", search, tabs **On-Going \| Completed**, rows: image, "Order No.-20138931", "2 Items" | `GET /seller/orders?status=` |
| [s44](screens/s44-sales-order-detail.jpg) | `market/sales-orders/[id]` | **Order Items**: image, "Quality Luxary Watch", $3,000.00, Qty: 2, total pill $6,000.00; **Delivery Details**: To / From / Note / Expected Delivery 25 June 2025 | `GET /seller/orders/{id}` |
| [s45](screens/s45-seller-reviews.jpg) | `market/reviews` | "Reviews", "33 Reviews", "Total Rating: 3.6 Stars", review cards | `GET /seller/reviews` |

### 4.10 Wallet

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s46](screens/s46-wallet.jpg) / [s52](screens/s52-wallet-alt.jpg) | `wallet/index` | `<`, avatar + name + View Profile; balance card: "Balance", **$2500.00**, "Hide Balance 👁" pill, white buttons **↻ Tranfer** *(typo)* and **+ Add Money**; **Transactions** + "More" link; rows: avatar, title (Deposit / E-Wallet Debit / Jane Doe), "Today - 5:26 pm", type (Credit/Debit), amount pill (green for credit, white for debit) | `GET /wallet`, `GET /wallet/transactions?limit=6` |
| [s47](screens/s47-transactions.jpg) | `wallet/transactions` | "Transactions", search, grouped **Today / Yesterday** | `GET /wallet/transactions?q=` |
| [s48](screens/s48-add-money.jpg) | `wallet/add-money` | "Add Money": ➤ **Bank Transfer** ("From bank app or internet banking"), 💳 **Card** ("Add Money with a debit card") | – |
| [s49](screens/s49-add-money-transfer.jpg) | `wallet/bank-transfer` | "Transfer", explanation, cards with **Copy** pills: Paystack-Titan (Bank), 910123456789 (Account Number), Paystack-Acc (Account Name) | `GET /wallet/funding-account` |
| [s50](screens/s50-add-money-card.jpg) | `wallet/card` step 1 | "Add By Card": Name on Card, Card Number, Expiry Date (MM/YY) + CVV, disclaimer about card PIN | Hand off to Paystack; **never** send raw card data to your own API |
| [s51](screens/s51-add-money-card-amount.jpg) | `wallet/card` step 2 | "How much would you like to add from your card?", from card "**** 1234 New Card" ⌄ to "$24,000.00 Wallet Balance", Amount input | `POST /wallet/fund/card` |
| [s53](screens/s53-send-money.jpg) | `wallet/send` | "Send Money": Bank (select with round ⌄), Account Number, Amount | `GET /banks` |
| [s54](screens/s54-send-money-filled.jpg) | same, filled | Resolved account name appears under the account number ("Erhenede Mudiaga Daniel") | `POST /wallet/resolve-account` |
| [s55](screens/s55-send-money-pin.jpg) | PIN dialog | **"Confirm Pin"**, "Enter $ digit Pin…" *(typo for 4)*, 2 + 2 boxes, **Confirm** | `POST /wallet/transfers` |

### 4.11 Marketplace profile

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s56](screens/s56-market-profile-all.jpg) | `market/profile/me` | Cover photo with avatar, name, email and **Edit Profile** button over it; "150.7k Followers \| 15 Active Listings"; bio; 📍 Warri, Delta State ★ 4.5 (23); chips **10 Listings** (active, gradient) **23 Reviews**; **All Listings ⌄** + search + filter; 3-col listing grid with status buttons | `GET /market/profiles/{userId}`, `GET /seller/listings` |
| [s57](screens/s57-market-profile-edit.jpg) | `market/profile/edit` | Cover + avatar, "Your Marketplace profile is visible to everyone on and outside C-orb", editable rows with ✎ buttons: Buisness Name, Email, Your slogan, Bio | `PATCH /market/profiles/me` |
| [s58](screens/s58-market-profile-sold.jpg) / [s59](screens/s59-market-profile-available.jpg) / [s60](screens/s60-market-profile-pending.jpg) | `market/profile/me` (filter) | Same page with the dropdown set to **Sold / Available / Pending Listings** | `status=` query param |
| [s61](screens/s61-seller-profile-listings.jpg) | `market/profile/[id]` (someone else) | **Follow** instead of Edit Profile, "Daniel's Listings", cards with **♡ Add** | Same + `POST /users/{id}/follow` |
| [s62](screens/s62-seller-profile-reviews.jpg) | same, Reviews chip | "Reviews • 23" list | `GET /market/profiles/{id}/reviews` |

### 4.12 Social profile, settings, rewards

| Frame | Route | Contents | Data / actions |
| --- | --- | --- | --- |
| [s63](screens/s63-profile.jpg) | `(tabs)/profile` | Cover, avatar with ★ badge, name, email, **Edit Profile**; "150.7k Followers \| 7,500 Following"; bio; 📍 Add Location, 🌐 obs-portfolio.com; chips **23 Posts** (active) / 10 Tagged / 24 Wishlists; post cards | `GET /users/me`, `GET /users/{id}/posts?tab=` |
| [s64](screens/s64-other-profile.jpg) | `users/[id]` | Same, but **Follow**, no Wishlists chip, website shown as a blue link | `GET /users/{id}` |
| [s65](screens/s65-edit-profile.jpg) | `settings/edit-profile` | Cover + avatar; **Personal Info**: Badges (Rank: Casual) + **View Badges**; Display Name, Username, Bio, Email, Password (each with ✎); **Authorization Settings**: Google (**Connect**), Apple (**Connected**), Two-Factor Authentication (**Connected**); **More Settings**: Log-Out (yellow icon), Delete Account (red icon) | `PATCH /users/me`, `POST /auth/logout`, `DELETE /users/me` |
| [s66](screens/s66-badges.jpg) | `rewards/badges` | Avatar with badge, **135 Points**, "Rank: Casual"; **To next Rank** progress bar 135/350; "? How to Get Points" (teal link); **C-orb Badges** blurb; list: Casual (Achieved, 100 Points, ✓), Contributor (In Progress, 350), Enthusiast (700), Legend (1400) | `GET /rewards/me`, `GET /rewards/badges` |
| [s67](screens/s67-points-details.jpg) | `rewards/points` | Static rules. **Point Allocation**: only video posts count for monetization; create post +5; like +1; comment +1; signup +1. **Payment per post**: Casual ₦400, Contributor ₦800, Enthusiast ₦1500, Legend ₦2000. **Monetization Policy**: ≥200 followers, ≥50 points, ≥2,000 engagements, content rules, age >12, original videos only. | Static (or `GET /rewards/rules`) |

---

## 5. Data model implied by the screens

These are the entities the backend has to store. Field names match `client/lib/api/types.ts`.

| Entity | Key fields |
| --- | --- |
| **User** | id, displayName, username, email, phone, avatarUrl, coverUrl, bio, location, website, followersCount, followingCount, isFollowing, points, rank, isVerified |
| **Post** | id, author (User), caption, media[] (url, type image/video, width, height), taggedUsers[], location, likesCount, commentsCount, likedByMe, createdAt |
| **Comment** | id, postId, parentId, author, body, likesCount, repliesCount, likedByMe, createdAt |
| **Story** | id, author, media, caption, createdAt, expiresAt (24h) |
| **Notification** | id, type (like / reply / comment / follow / points / badge), actor, title, body, thumbnailUrl, read, createdAt |
| **Conversation / Message** | conversation: id, otherUser, lastMessage, unreadCount, updatedAt · message: id, conversationId, senderId, body, createdAt, readAt |
| **Product / Listing** | id, seller, title, description, price, oldPrice, currency, category, stock, images[], status (available / pending / sold), rating, reviewsCount, promoLabel |
| **CartItem** | id, product, quantity |
| **Order** | id, number, items[], subTotal, deliveryFee, serviceFee, total, status (ongoing / completed / cancelled), paymentMethod (wallet / online / pay-for-me), deliveryAddress, contactPhone, expectedDelivery |
| **Review** | id, author, rating, body, createdAt |
| **MarketProfile** | userId, businessName, slogan, bio, location, rating, reviewsCount, activeListings |
| **Wallet / Transaction** | wallet: balance, currency · transaction: id, title, type (credit / debit), amount, counterparty, createdAt, reference |
| **Badge / Rank** | name (Casual / Contributor / Enthusiast / Legend), pointsRequired (100 / 350 / 700 / 1400), payPerPost |

---

## 6. Gaps & inconsistencies to confirm with the designer

1. **No light mode** designed (board is titled "Dark Mode"). The app forces dark for now.
2. **Typos:** "Buisness" (s03, s57), "Tranfer" (s46), "Payement" (s38), "recieve" (s07), "Luxary" (s44), "You're Badge" (s28),
   "Enter $ digit Pin" (s55), "Lege nd". Fixed in the app copy.
3. s07's background has leftover text from another project ("Maruwa", "ChopLyfe").
4. Notifications screen header says "Search"; Chat list header says "Home".
5. Pay Online lists **Bank Transfer twice** (s39).
6. **Currency:** prices are shown in **$** but payouts are in **₦** and banks are Nigerian. Pick one (the app uses a single
   `formatMoney()` helper so it's a one-line change).
7. Rules say "only **video** posts are considered for monetization", but only **picture** upload is designed. The
   **Shorts** tab has no design either. (The app now has both: see §7.5.)
8. **Not designed (stubbed in the app):** Create Listing form, Edit Listing, Wishlists, Orders (buyer), Recently Viewed,
   Recently Searched, FAQs, Get Help, editing a single profile field, Set PIN, Two-factor setup, Story creation.
9. The DM input's round button uses a **search** icon. It should be **send** (fixed in the app: an ivory ↑ send button).
10. A tiny bicycle icon sits top-left on onboarding/auth frames. It looks like a leftover status-bar element; ignored.

---

## 7. Design system (Tea: "Rosé Noir")

Tea's identity (the cup-and-speech-bubble logo, its rose → indigo gradient, the indigo night of the first Tea
site, its "what's the tea?" voice) set in the app's editorial manner (serif titles, ivory type, hairlines,
filled surfaces). The phone app (client/) and the website (web/) share these tokens exactly. §2–§4 still describe
*what* each screen does; this section is the source of truth for *how it looks and moves*.

**Principles**

1. **Typography leads.** Titles, names and big numbers are set in **Fraunces Soft** (Fraunces with its SOFT axis
   at 100 and WONK on), a warm old-style serif with soft, slightly wonky details, like a boutique tea-house
   menu; everything else is **Figtree**, a clean, friendly geometric sans. Small spaced-out capitals
   ("eyebrows") label groups and values.
2. **One accent, one gradient.** Ink-indigo surfaces and ivory type. Rose (#D64975) marks state: the active tab,
   unread, focus, liked hearts. Tea's rose → indigo gradient is kept for brand moments only: the logo, the Create
   button, unseen story rings and the rewards progress line. No emoji in the interface.
3. **Filled, not outlined.** Controls and cards sit on soft filled surfaces (`card`, `secondary`); outline-only
   shapes read as unfinished on near-black. Hairlines are kept only to separate list rows. Cards are quiet: no border
   on a surface one step lighter than the page.
4. **The primary action is ivory.** One ivory pill per screen. Everything else is a soft filled pill or plain text.
5. **Calm motion.** Things fade and settle on one easing curve. Nothing bounces, pops or loops.

### 7.1 Tokens

Defined in `client/global.css` (CSS variables for NativeWind), mirrored in `client/lib/theme.ts` (`COLORS`, `GRADIENT`) and in `web/src/styles.css` for the website.

| Token | Hex | Use |
| --- | --- | --- |
| `background` | `#0E0E15` | Page: Tea's indigo night, deepened |
| `card` | `#171823` | Cards, inputs, filled rows |
| `popover` | `#1D1E2B` | Sheets, menus, dialogs |
| `secondary` / `muted` | `#222333` | Soft filled pills, chips, disabled buttons |
| `border` | `#2A2B3C` | Hairlines between rows |
| `input` | `#34364A` | Dashed drop zones, focus states |
| `foreground` / `primary` | `#F4F0EB` | Warm ivory: text, primary buttons, selected chips |
| `muted-foreground` | `#8C8FAE` | Tea's lavender grey: secondary text, eyebrows |
| `rose` | `#D64975` | The accent: active tab dot/underline, focus, unread, liked |
| `rose-soft` | `#EE7FA0` | Rose for small text and links on the dark page |
| `indigo` / `indigo-deep` | `#4A53A9` / `#152046` | The other end of the Tea gradient (`brand` and `deep`) |
| `success` | `#7DB99B` | Online dot |
| `warning` | `#D9B97C` | Rare warnings |
| `destructive` | `#F2685C` | Errors, delete (coral, kept apart from rose) |

**Type scale**

| Role | Font | Size |
| --- | --- | --- |
| Screen title | Fraunces Soft | 34 (`AppHeader`, `BackHeader`) |
| Hero / onboarding | Fraunces Soft | 42–46 |
| Big numbers (points, counts) | Fraunces Soft | 28–64 |
| Section title | Fraunces Soft | 24 (`SectionTitle`) |
| Body | Figtree Regular | 15.5–16 |
| Names, buttons | Figtree Medium | 15–16 |
| Meta | Figtree Regular | 13–14, muted |
| Eyebrow | Figtree Medium, uppercase, 1.6 px tracking | 10.5–11.5, muted (`Eyebrow`) |

**Fonts on Android:** custom fonts ship one file per weight, so `tailwind.config.js` remaps the weight classes
(`font-medium` → `Figtree_500Medium`, …) and adds `font-display` / `font-display-italic`. Use the classes, not
`fontWeight`. Fonts load in `app/_layout.tsx` before the splash screen hides.

**Shape and spacing:** page padding 20 pt; cards `rounded-2xl` (16); photos 12–14; buttons and chips fully round;
primary buttons 52 pt tall. Icons are Lucide at `strokeWidth` 1.25–1.5.

### 7.2 Motion

All in `client/components/motion.tsx`, one curve (`EASE` in `lib/theme.ts`, a soft ease-out) and three timings
(`TIMING.press` 160 ms, `move` 380 ms, `enter` 520 ms). `lib/haptics.ts` adds light taps on phones.

| Piece | Behaviour |
| --- | --- |
| `PressableScale` | Settles to 98% while held (scale only, so `opacity-*` classes still work) |
| `FadeInItem` | Fades in; `index` staggers lists by 50 ms (first 8 items) |
| `RollingText` | Cross-fades a changing value (counts, totals) |
| `useCountUp` | Balance and points count up over 700 ms |
| Likes / saves | A 14% swell, no burst. Double-tap shows a large ivory heart that blooms and fades |
| Tabs, tab bar | Indicators glide (layout transition / `withTiming`), never spring |
| `Shimmer` | Very faint sweep on loading placeholders |

### 7.3 Building blocks

| Component | File | v3 behaviour |
| --- | --- | --- |
| `TabBar` | `components/layout/tab-bar.tsx` | Flat bar under a hairline; thin icons; a rose dot glides under the active tab; Create is a pill in Tea's gradient; Messages carries a rose unread count; hides on the keyboard and in an open chat |
| `HidingHeader` | `components/layout/hiding-header.tsx` | Home's header slides away on scroll down and returns on scroll up |
| `AppHeader`, `BackHeader`, `TopBar`, `Wordmark` | `components/layout/headers.tsx` | Serif titles; plain chevron back; compact centred bar for flows; "C-Orb" set in the serif |
| `PrimaryButton`, `SecondaryButton`, `Pill`, `ToggleChip`, `IconButton`, `Eyebrow`, `Hairline` | `components/buttons.tsx` | Ivory primary; soft filled secondary; chips filled → ivory when on; icon buttons `outline` (filled circle) / `ghost` / `solid` |
| `SegmentedTabs` | `components/segmented-tabs.tsx` | Default `underline` (rose line under the label); `pill` for forms |
| `UserAvatar` | `components/user-avatar.tsx` | expo-image over the person's initials (cached, works on Android) |
| `KeyboardAvoider` | `components/layout/keyboard-avoider.tsx` | Keeps inputs above the keyboard on both platforms; used by `Screen`, chat, comments, upload, sign-in |
| `ListingFilter` | `components/market/listing-filter.tsx` | Search plus All / Live / Pending / Sold chips |
| `TextField`, `PasswordField`, `PhoneField`, `SearchField`, `Field` | `components/form.tsx` | Bordered, focus turns the border rose; field labels are eyebrows |
| `ListRow`, `Group`, `RadioRow`, `SectionTitle`, `EmptyState`, `OutlineCard` | `components/list.tsx` | Thin icons without bubbles; classic radio with a rose dot; empty states are a filled circle + serif title |
| `PostCard`, `TopicLine` | `components/feed/post-card.tsx` | Editorial: author, photo, actions, caption, topics as small soft tags; separated by hairlines; video posts show a poster that opens Shorts |
| `RingAvatar`, `StoriesRow` | `components/feed/stories-row.tsx` | a ring in Tea's gradient for unseen stories, hairline once seen; "Your story" opens the story composer |
| `ProfileHeader`, `StatsLine` | `components/profile-header.tsx` | Cover dissolving into the page, serif name, rank as a soft filled label, serif stats between hairlines |
| `ProductCard`, `Price`, `WishlistButton` | `components/market/product-card.tsx` | 4:5 photos with the details underneath (no box); editorial "Selected for you" cards |
| `SuccessView` | `components/success-view.tsx` | Hairline rose circle with a check, serif title, receipt-style details |
| `ShortTile`, `ShortSlide` | `components/shorts/*` | 9:16 posters; full-screen player (see 7.5) |

### 7.4 What changed per screen

| Area | v3 |
| --- | --- |
| **Onboarding** | Full-bleed photos that cross-fade as you swipe, numbered eyebrow ("02 — Community"), serif headline, thin progress lines, ivory "Continue", "Already a member? Log in" |
| **Sign in / Register / Interests** | Typographic: wordmark, eyebrow, large serif title ("Welcome back."), pill switch Password / Email code (a 6-digit code, no password needed). Unconfirmed accounts get the code box instead of an error. Register (avatar upload or a ready-made one) and Interests are "Step 1 of 2 / 2 of 2" |
| **Home** | Tea mark + serif "tea" wordmark, eyebrow greeting + serif first name + an italic "What's the tea today?", stories (always shown, "Your story" first), underline tabs **For you · Following · Shorts**, soft filled topic chips ("All" first), editorial posts |
| **Shorts** *(new, real)* | Home tab shows a 2-column grid of posters with play counts; tapping opens a full-screen vertical viewer (7.5). Video posts in For You show a "Short" poster |
| **Create** | "New post" composer: photos *or* one video (≤ 60 s, becomes a Short), up to 3 topics, tag people, location |
| **Discover** | Serif title, pill search, recent searches (saved on submit only), a featured "Trending now" story, a Shorts row, a numbered "Most talked about" list, serif topic tiles (8, "See all" for the rest), people to follow |
| **Notifications / Messages / DM** | Messages is its own tab. Hairline-separated rows, monochrome type badges, rose unread; DM has ivory bubbles for you and soft grey bubbles for them, live delivery and read ticks (rose when read), plus a ⋮ menu (profile, mute, report) |
| **Profile / Rewards / Settings** | Serif name and stats, filled rank label, verified tick beside the handle; Rewards shows points at 64 pt with a thin rose progress line and a monochrome rank ladder; Settings rows with thin icons and eyebrow field labels (name, username, bio, location, website), your sign-in email, log out and delete |
| **App icon** | The Tea mark (gradient cup and speech bubble) on ink with a soft rose glow. Sources in `client/design/tea-*.svg`; PNGs in `client/assets/images` (`icon`, `adaptive-icon`, `favicon`, `splash-mark`) and `web/public` |
| **Stories** | "Your story" opens a full-screen composer: one photo, an optional line, shared for 24 hours |

### 7.5 Shorts

`app/(app)/shorts/index.tsx` + `components/shorts/short-slide.tsx`, built on **`expo-video`**.

- One video per screen height, snapping (`pagingEnabled`). Only the visible slide plays; one slide above and
  below stay mounted so they preload; the rest are unmounted (`windowSize={3}`).
- Tap to pause/resume (a hairline play button appears), double-tap to like. Right rail: like, comments, share.
  Bottom: author + Follow, caption (tap to expand), topics. A 2 px progress line runs along the bottom.
- Starts muted on web (browsers block autoplay with sound); a speaker button in the top bar toggles it.
- Pauses when another screen opens on top (comments, a profile).
- A Short is a post whose media is one vertical video (`Media.type === 'video'`, with `thumbnailUrl`,
  `durationSec`, `status`). The mock uses free sample clips from Mixkit; the backend side is
  `server/docs/10-stage-4.5-shorts.md`.

### 7.6 Checklist for a new screen

1. Wrap it in `Screen` (or `SafeAreaView` with the right `edges` if it hides the tab bar; add the route to
   `HIDE_ON` in `tab-bar.tsx`). A screen with a `footer` and no tab bar needs `edges={['top', 'bottom']}`, or
   the button sits under Android's gesture bar.
2. Title with `AppHeader` (top level), `BackHeader` (pushed) or `TopBar` (flows).
3. Label groups with `Eyebrow`; separate rows with hairlines or a `Group`. Don't nest cards.
4. One `PrimaryButton`. Everything else `SecondaryButton`, `Pill` or a text link.
5. Rose only for state (active, unread, focus, liked); Tea's gradient only for brand moments (logo, Create, unseen stories). No emoji in the UI.
6. Big numbers in `font-display`. Tappables are `PressableScale`; lists fade in with `FadeInItem`.
7. Finish flows that move money or create something with a `SuccessView`.
8. Test it on Android (see 7.7), not only on web.

### 7.7 Android pitfalls (found on the emulator)

Web renders real CSS, so these only show up on a phone. Each one has a fix in the code; follow the pattern.

| Symptom | Cause | Fix |
| --- | --- | --- |
| Buttons, dots or photos invisible; a header at the bottom; squeezed rows | NativeWind flattens `className` styles into a Reanimated component's animated style, and Reanimated then drops them | Never mix `className` and `useAnimatedStyle` on one component. Use `AnimatedBox` with plain `style` objects (`components/motion.tsx`) |
| Avatars blank | The Reusables `Avatar` (plain RN `Image`) never painted | `UserAvatar` uses expo-image |
| Input hidden by the keyboard, or a gap left after it closes | Edge-to-edge: the window no longer shrinks, and RN's padding is recomputed from the hide event | `KeyboardAvoider` |
| Footer button under the gesture bar | `Screen` only respects the top edge by default | `edges={['top', 'bottom']}` |
| Content scrolling under the clock | Edge-to-edge again | A solid strip over the status bar (`HidingHeader`, profiles) or a dark gradient over photos (product page) |
| `opacity` on a photo ignored | expo-image ignores it in `style` | Put a scrim `View` on top |
| `bg-background/55` renders nothing on top of a photo | NativeWind's alpha on this token | Use an explicit `rgba(...)` for scrims |
| Something poking 1 px outside its parent disappears | Android clips children to the parent's bounds | Keep indicators inside the row (`bottom: 0`, not `-1`) |
