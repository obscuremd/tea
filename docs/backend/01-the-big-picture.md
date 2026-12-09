# Chapter 1: The Big Picture

**What this chapter gives you:** a mental map. By the end you'll be able to explain, in your own words,
what happens between tapping "Search" in the app and seeing results on the screen. There's no code to
write yet. Everything later in the guide hangs off the ideas here.

**Time:** one evening. Read slowly; come back to it whenever later chapters feel confusing.

---

## 1. A restaurant, not a computer

Computers make this sound harder than it is, so let's start with a restaurant. We'll use this comparison
all through the guide.

| In a restaurant | In C-Orb | What it really is |
| --- | --- | --- |
| The **dining room**: menus, tables, what customers see | The **app** on your phone | The *client*, or *frontend* |
| The **order slip** the waiter writes, in a fixed format the kitchen understands | A **request** like "give me the newest posts" | An *HTTP request* |
| The **kitchen** that reads slips and cooks | Your **C# server** | The *backend*, or *API* |
| The **storeroom** with labelled shelves | The **database** | *PostgreSQL*, hosted on *Neon* |
| The plate that comes back out | The **response**: the data the app shows | *JSON* |
| The **menu**: the list of things you can order and what each comes with | The list of URLs the server answers | The *API contract* |

Customers never walk into the kitchen. They never open the storeroom. They order from the menu, and the
waiter brings back a plate. In the same way, **the app never touches the database directly.** It sends a
request to your server, the server fetches what's needed from the database, and sends back exactly what the
app asked for.

That separation is the whole reason a backend exists:

- **Safety.** If the app could read the database directly, anyone could read everyone's messages. The
  server checks who's asking and what they're allowed to see.
- **One source of truth.** A million phones all talk to the same server, so everyone sees the same posts.
- **Freedom to change.** You can reorganise the kitchen without reprinting the menu.

---

## 2. Following one tap, step by step

Here's what happens when someone opens the Search screen and the app shows "Trending Topics":

```
 ┌───────────── Phone ─────────────┐                     ┌──────────── Your server ────────────┐
 │ 1. Search screen opens          │                     │                                     │
 │ 2. App code calls               │   3. HTTP request   │ 4. ASP.NET Core reads the URL and   │
 │    searchApi.trending()   ──────┼──────────────────►  │    finds the method that handles    │
 │                                 │  GET /api/v1/trending  /api/v1/trending                  │
 │                                 │                     │ 5. That method gets the data        │
 │                                 │                     │    (later: from the database)       │
 │ 7. Screen shows the list   ◄────┼──────────────────── │ 6. Sends it back as JSON            │
 │                                 │   200 OK + JSON     │                                     │
 └─────────────────────────────────┘                     └─────────────────────────────────────┘
```

1. The screen appears.
2. The screen's code asks for the trending topics. In C-Orb it calls `searchApi.trending()`, which lives in
   `client/lib/api/social.ts`.
3. That function sends an **HTTP request** over the internet (or over your Wi-Fi, while developing) to an
   address like `http://localhost:5080/api/v1/trending`.
4. Your server receives it. ASP.NET Core (the C# web toolkit you'll use) looks at the address and finds
   *your* method that's labelled "I handle `GET /api/v1/trending`".
5. Your method runs and produces a list of topics.
6. ASP.NET Core turns that list into **JSON** text and sends it back with the status **200 OK**.
7. The app reads the JSON and draws it on screen.

Every feature in the app, whether it's likes, chat or payments, is a version of these seven steps. Learn
this flow and you understand the shape of the whole project.

---

## 3. The words you need

### Client and server

- **Client:** the program that *asks*. Here, the C-Orb app (on a phone, in a simulator, or in a web browser).
- **Server:** the program that *answers*. Here, the C# program you'll write. It sits and waits for requests,
  usually forever, until you stop it.

"Server" can also mean the physical computer that the program runs on. While you're learning, **your own
laptop is the server.**

### URLs: the address of everything

A URL is a full address. Let's take one apart:

```
http://localhost:5080/api/v1/search?q=jollof&type=all
└┬─┘   └───┬───┘ └┬─┘└─────┬──────┘└────────┬────────┘
scheme   host    port     path              query
```

| Part | Example | Meaning |
| --- | --- | --- |
| **Scheme** | `http` or `https` | How to talk. `https` is the encrypted version; you'll use it when the server goes live (Stage 10). |
| **Host** | `localhost`, `api.c-orb.com`, `192.168.1.20` | *Which computer.* `localhost` is a special name meaning "this same computer". |
| **Port** | `5080` | *Which program on that computer.* A computer runs many programs; each one that accepts requests listens on its own numbered port. |
| **Path** | `/api/v1/search` | *Which thing you want* from that program. |
| **Query** | `?q=jollof&type=all` | *Extra details*, as `name=value` pairs joined by `&`. Here: search for "jollof", all types. |

> 🧠 **New idea: host and port.** Think of an apartment building. The **host** is the street address of the
> building; the **port** is the apartment number. `localhost:5080` means "this building, apartment 5080".
> The Expo web app you run for C-Orb lives in apartment 8081; your C# server will live in 5080. If two
> programs try to use the same apartment, the second one fails with an "address already in use" error.

### HTTP: the language of requests

**HTTP** is the agreed format for requests and responses on the web. Every request has a **method** (a verb)
that says what kind of thing you want to do:

| Method | Means | C-Orb example |
| --- | --- | --- |
| `GET` | Read something. Never changes anything. | `GET /api/v1/feed`: give me posts |
| `POST` | Create something, or perform an action | `POST /api/v1/posts`: create this post |
| `PUT` | Replace something completely | `PUT /api/v1/users/me/interests`: here's my full list of interests |
| `PATCH` | Change part of something | `PATCH /api/v1/users/me`: just update my bio |
| `DELETE` | Remove something | `DELETE /api/v1/posts/{id}/like`: unlike |

Every response comes back with a **status code**, a three-digit number that says how it went. You'll see
these constantly, so it's worth learning the common ones now:

| Code | Name | Means | Restaurant version |
| --- | --- | --- | --- |
| **200** | OK | Worked; here's your data | Here's your plate |
| **201** | Created | Worked; I made a new thing | Your order has been placed |
| **204** | No Content | Worked; nothing to send back | Done, no plate needed |
| **400** | Bad Request | Your request didn't make sense (missing or invalid data) | "We can't read this slip" |
| **401** | Unauthorized | I don't know who you are; log in | "Members only. Show your card" |
| **403** | Forbidden | I know who you are, but you're not allowed | "Staff only" |
| **404** | Not Found | That address or item doesn't exist | "That's not on the menu" |
| **409** | Conflict | Clashes with the current state (e.g. out of stock) | "Sorry, we just sold the last one" |
| **415** | Unsupported Media Type | Wrong kind of file or format | "We don't accept that" |
| **429** | Too Many Requests | Slow down | "One order at a time, please" |
| **500** | Internal Server Error | The server crashed. **This one is always your bug, not the app's** | Fire in the kitchen |

Rule of thumb: **2xx = success, 4xx = the client asked wrongly, 5xx = the server broke.**

Requests and responses can also carry **headers**: small labelled notes attached to the outside of the
envelope. The most important one you'll meet is `Authorization: Bearer <token>`, which says "this request
comes from a logged-in user, here's my proof" (Stage 3).

### JSON: how data travels

The server can't send a C# object down a wire. It sends **text**, written in a format called **JSON**
(JavaScript Object Notation). Here's what the trending topics look like on the wire:

```json
[
  { "id": "t-1", "title": "Jollof Rice Recipe", "subtitle": "Trending in Nigeria", "thumbnailUrl": null },
  { "id": "t-2", "title": "Super Eagles", "subtitle": "Sports", "thumbnailUrl": null }
]
```

How to read it:

- `{ … }` is an **object**: a bundle of named values. `"title": "Super Eagles"` means "the value called
  *title* is the text *Super Eagles*".
- `[ … ]` is a **list** (also called an *array*). This one holds two objects.
- Values can be text in quotes (`"Sports"`), numbers (`143700`), `true`/`false`, `null` (meaning "nothing
  here"), or more objects and lists nested inside.

You will almost never write JSON by hand. You write C# classes, and ASP.NET Core converts them to and from
JSON automatically. But you'll *read* JSON all the time, when testing your server and when debugging.

### API

**API** stands for *Application Programming Interface*. Forget the words; it means **the menu**: the list of
requests a server accepts, and what it sends back for each. "Build the API" means "write the server code
that answers those requests".

C-Orb's API is a **REST API**, which is a fancy way of saying it follows the conventions above: nouns in the
path (`/posts`, `/users`), HTTP methods as verbs, JSON in and out, status codes for success or failure.

Every C-Orb URL starts with `/api/v1`. The `v1` is a **version number**. If you ever need to change the menu
in a way that would break old copies of the app, you'd add `/api/v2` alongside it instead of breaking `v1`.

### Database

A **database** is a program that stores data safely and lets you search it fast. C-Orb uses
**PostgreSQL** ("Postgres"), one of the most popular databases in the world, free and open source. You
won't run it on your laptop; you'll use **Neon**, a company that runs Postgres for you, free for small
projects.

You can picture a Postgres database as a set of spreadsheets:

- Each **table** is one spreadsheet: `posts`, `users`, `follows`.
- Each **column** is one kind of information: `caption`, `created_at`.
- Each **row** is one thing: one post, one user.

You'll learn the details in [Stage 2](06-stage-2-database-and-feed.md).

---

## 4. How the C-Orb app switches from fake to real data

The app is already wired so you can switch features from fake to real **one at a time**, with no screen
changes.

### Every request goes through one place

Screens never talk to the internet directly. They call functions in `client/lib/api/*.ts`, and each of those
functions is written like this:

```ts
// client/lib/api/social.ts
trending: () =>
  request(
    'search',                                         // ① which feature this belongs to
    () => http.get<TrendingTopic[]>('/trending'),     // ② REAL: ask your C# server
    () => db.trending                                 // ③ MOCK: use fake data from mock-data.ts
  ),
```

`request` looks at ① and decides: is the `search` feature switched on? If yes, it runs ② and calls your
server. If no, it runs ③ and returns the fake data. That's all. (This is TypeScript, the app's language. You
don't need to write any of it; just recognise the pattern.)

### The switch lives in `client/.env.local`

`.env.local` is a small settings file in the `client/` folder. It's **git-ignored**, meaning it's never
uploaded to GitHub, so each person can have their own settings. Copy `client/.env.example` to make one:

```bash
EXPO_PUBLIC_API_URL=http://localhost:5080
EXPO_PUBLIC_LIVE=search
```

- `EXPO_PUBLIC_API_URL`: where your server is.
- `EXPO_PUBLIC_LIVE`: a comma-separated list of features that should use the real server. You grow this list
  stage by stage: `search`, then `search,feed`, then `search,feed,auth`, and so on. `*` means "everything".

> ⚠️ **Watch out:** Expo reads `.env.local` **only when it starts**. After changing it, stop Expo
> (**Ctrl + C** in its terminal) and start it again with `npm run web` (or `npm run dev`). Forgetting this is
> the #1 reason "I switched it on but the app still shows fake data".

### Which address do I use?

The app has to be able to *reach* your laptop, and "reach" depends on where the app is running:

| Where the app runs | `EXPO_PUBLIC_API_URL` | Why |
| --- | --- | --- |
| Web browser (`npm run web`) | `http://localhost:5080` | The browser is on the same laptop as the server |
| iOS Simulator | `http://localhost:5080` | The simulator shares your laptop's network |
| Android Emulator | `http://10.0.2.2:5080` | The emulator is a separate pretend computer; inside it, `localhost` means *the emulator itself*. `10.0.2.2` is its special name for "the laptop I'm running on" |
| Your real phone (Expo Go) | `http://<your laptop's Wi-Fi IP>:5080` | A separate device on your Wi-Fi. Find your laptop's IP in System Settings → Wi-Fi → Details (it looks like `192.168.1.20`). Also start the server with `--urls http://0.0.0.0:5080` so it accepts connections from other devices |

> 🧠 **New idea: `0.0.0.0`.** When your server starts, it chooses which "doors" to listen at. `localhost`
> means "only accept requests from this laptop". `0.0.0.0` means "accept requests arriving on any network
> connection", which is what lets your phone in. It's only an instruction to the server about where to
> listen; you never type `0.0.0.0` into a browser.

---

## 5. The contract: making both sides agree

The app and the server are written in different languages (TypeScript and C#) by, eventually, different
people. They only work together if they agree **exactly** on the shape of the JSON. That agreement is called
the **contract**.

In C-Orb, **the contract is `client/lib/api/types.ts`**. For example, the app expects trending topics to look
like this:

```ts
export type TrendingTopic = {
  id: ID;
  title: string;
  subtitle: string;
  thumbnailUrl: string | null;   // "string | null" = text, or nothing
};
```

So your C# code must produce JSON with exactly those four names. You'll write it like this (Stage 1 explains
every word):

```csharp
public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumbnailUrl);
```

Notice that C# uses **PascalCase** (`ThumbnailUrl`, capital first letter) while JSON uses **camelCase**
(`thumbnailUrl`, small first letter). You don't have to convert them yourself. ASP.NET Core does it
automatically. But the **spelling** has to match exactly.

> ⚠️ **Watch out: one letter breaks it silently.** If you type `ThumnailUrl` (missing the `b`), the server
> happily sends `"thumnailUrl"`, the app looks for `"thumbnailUrl"`, finds nothing, and shows no picture.
> There's no error anywhere. When something "just doesn't show up", compare the names letter by letter.

When something goes wrong, the server answers with a standard error format called **problem details**:

```json
{ "status": 404, "title": "Not Found", "detail": "That post doesn't exist" }
```

The app already knows how to read `title` and `detail` from these and show them to the user.

The full list of every URL, what it expects and what it returns is in the
[API contract](reference/api-contract.md).

---

## 6. What the finished system looks like

You'll build this gradually. Today, only the top box exists. By Stage 10, you'll have all of it:

```
                 ┌──────────────────────────────────────────────┐
                 │        Expo app (iOS · Android · Web)        │
                 │  screens → lib/api/*.ts → fetch / SignalR    │
                 └───────────────┬───────────────┬──────────────┘
                     HTTPS (REST + JSON)   WebSocket (SignalR)
                                 │               │
┌────────────────────────────────▼───────────────▼─────────────────────────────┐
│                     COrb.Api  (ASP.NET Core, one deployable)                 │
│                                                                              │
│  Controllers ──► Services ──► EF Core ───────────────► PostgreSQL (Neon)     │
│  SignalR hubs           │                                                    │
│  Background jobs        ├──► HybridCache (memory → Redis/Upstash)            │
│  Webhooks               ├──► File storage (local disk → Cloudflare R2 + CDN) │
│                         └──► Outside services: Paystack · Resend (email) ·   │
│                                Termii (SMS) · Expo Push                      │
└──────────────────────────────────────────────────────────────────────────────┘
```

In plain words, from left to right:

- **Controllers** are the waiters: each one handles a group of related requests (search, feed, login).
  *You'll write your first one in Stage 1.*
- **Services** are the cooks: classes that do the actual work, so controllers stay short. *Stage 3.*
- **EF Core** is a translator that turns C# into database language (SQL) so you rarely write SQL yourself.
  *Stage 2.*
- **PostgreSQL on Neon** is the storeroom. *Stage 2.*
- **SignalR** keeps a phone line open to the app so messages can arrive instantly, without the app asking
  every second. *Stage 6.*
- **Background jobs** do slow work later, like processing a video, so the app doesn't wait. *Stages 3.5,
  4.5, 9.*
- **Webhooks** are calls *from* other companies *to* your server, e.g. Paystack saying "this payment
  succeeded". *Stage 8.*
- **HybridCache / Redis** remembers recent answers so the database isn't asked the same thing a thousand
  times. *Stage 7.*
- **File storage** holds pictures and videos. *Stages 2, 4, 4.5.*
- **Outside services**: Paystack (payments), Resend (email), Termii (text messages), Expo Push (phone
  notifications).

### Two design rules worth knowing now

**Rule 1: one program, organised in folders ("modular monolith").** Everything lives in **one** C# project,
with a folder per feature (`Features/Auth`, `Features/Feed`, `Features/Market`, …). It's like one restaurant
with separate stations (grill, salads, desserts) rather than fifteen separate food trucks. One restaurant is
much easier to run alone. If one station gets overwhelmingly busy years from now, you can move it into its
own building then. (Stage 11 covers this.)

**Rule 2: the server doesn't remember anything between requests ("stateless").** Each request carries
everything needed to handle it: who the user is (inside a login token) and what they want. All the data
lives in the database, not in the server's memory. That's like a restaurant where every order slip has the
table number and the full order written on it, so *any* waiter can serve *any* table. The payoff: when
you're busy, you can run 2, 10 or 50 copies of your server side by side without changing any code.

---

## 7. The tools you'll use (and why)

You'll meet each of these properly when you need it. For now, just know what they're for. Everything here
is free to start with.

| Need | Tool | In plain words |
| --- | --- | --- |
| Programming language | **C# 14 on .NET 10** | The language you write the server in. Fast, catches many mistakes before you even run the code, supported by Microsoft until November 2028 |
| Web toolkit | **ASP.NET Core** | Ready-made code for receiving HTTP requests and sending responses, so you only write the interesting part |
| Database | **PostgreSQL on Neon** | Stores everything. Neon runs it for you and can make instant copies ("branches") for experimenting |
| Database translator | **EF Core** + **Npgsql** | Lets you work with the database using C# instead of writing SQL by hand, and keeps track of changes to your tables |
| Logins | **ASP.NET Core Identity + JWT** | Safely stores passwords and issues "proof of login" tokens to the app |
| Remembering recent answers | **HybridCache → Redis on Upstash** | Speeds things up by not asking the database the same thing twice |
| Instant messages | **SignalR** | Keeps a live connection to the app for chat |
| Pictures and videos | Your disk at first → **Cloudflare R2** | R2 is cheap online storage that doesn't charge when people *download* files, which matters a lot for a media app |
| Video processing | **FFmpeg** | A free program that converts any phone video into one standard format |
| Payments | **Paystack** | Nigerian card payments, bank transfers and payouts |
| Email | **Resend** | Sends login codes and receipts |
| Text messages | **Termii** | Sends login codes by SMS in Nigeria |
| Phone notifications | **Expo Push** | One service for both iPhone and Android notifications |
| Trying your API | **Scalar** | A web page, generated from your code, where you can click to test every endpoint |
| Automated tests | **xUnit** | Code that checks your code still works |
| Packaging | **Docker** | Packs your server into a box that runs the same way everywhere |
| Automatic checks on every change | **GitHub Actions** | Runs your tests each time you save work to GitHub |
| Hosting | **Render** at first | Runs your server on the internet. Free while you build |
| Editor | **VS Code + C# Dev Kit** | Where you write code; it underlines mistakes as you type |

> 💡 **Where does SQLite fit?** SQLite is a tiny database that lives in a single file. It's great *on the
> phone* (later, to make the app work offline), but your **server** uses Postgres everywhere, including on
> your laptop. Different databases behave differently in small ways, and "it worked on SQLite but breaks on
> Postgres" is a frustrating bug to chase.

---

## 8. The road ahead

Each stage switches on one more piece of the app:

| # | Stage | You build | Switch to add to `EXPO_PUBLIC_LIVE` | ★ | Rough time |
| --- | --- | --- | --- | --- | --- |
| 0 | Setup + C# basics | Tools installed, C# fundamentals | – | ★ | 1–2 weeks |
| 1 | Hello API | First server, health check, Search with made-up data | `search` | ★ | 1 week |
| 2 | Database + feed | Neon, EF Core, posts, likes, image upload | `feed` | ★★ | 2–3 weeks |
| 3 | Accounts & login | Sign up, email codes, log in, tokens, password reset | `auth` | ★★★ | 2–3 weeks |
| 3.5 | Topics & For You | Interest picker, a personal feed | `topics` | ★★★ | 1–2 weeks |
| 4 | Social | Comments, follows, profiles, notifications, stories, real search | `comments,users,notifications,stories` | ★★★ | 3–4 weeks |
| 4.5 | Shorts | Video upload and processing | (uses `feed`) | ★★★★ | 2–3 weeks |
| 5 | Marketplace | Products, cart, orders, reviews | `market,seller` | ★★★ | 3–4 weeks |
| 6 | Real-time chat | Instant messages, typing, read receipts, notifications | `chat` | ★★★★ | 2–3 weeks |
| 7 | Caching & speed | Faster responses | – | ★★★ | 1–2 weeks |
| 8 | Wallet & payments | Real money, safely | `wallet` | ★★★★★ | 4–6 weeks |
| 9 | Rewards & security | Points, Google/Apple login, 2FA, background jobs | `rewards` | ★★★★ | 2–3 weeks |
| 10 | Ship it | Put it on the internet, with monitoring and backups | – | ★★★ | 1–2 weeks |
| 11 | Scale | What to add as you grow | – | ★★★★★ | ongoing |

After Stage 10 you have a real, launchable app. Stage 11 is for later, when traffic actually demands it.

---

## Check your understanding

Try answering these in your own words before moving on. Answers are below; peek only after you've tried.

1. Why doesn't the app talk to the database directly?
2. In `http://10.0.2.2:5080/api/v1/feed?tab=friends`, what's the host, port, path and query?
3. Your server returns status 500. Whose bug is it, the app's or the server's?
4. You added `feed` to `EXPO_PUBLIC_LIVE` but the app still shows fake posts. What's the first thing to check?
5. The C# property is called `DisplayName`. What will the JSON name be?

<details>
<summary>Answers</summary>

1. Safety (the server checks who's asking and what they may see), one shared source of truth for every
   phone, and freedom to change the database without updating every copy of the app.
2. Host `10.0.2.2` (the Android emulator's name for your laptop), port `5080`, path `/api/v1/feed`,
   query `tab=friends`.
3. The server's. 5xx codes mean the server broke.
4. Did you restart Expo after editing `.env.local`? Then: is `EXPO_PUBLIC_API_URL` set, and is the server
   running?
5. `displayName` (camelCase).

</details>

---

**Next:** [Chapter 2: Terminal survival guide →](02-terminal-survival-guide.md)
