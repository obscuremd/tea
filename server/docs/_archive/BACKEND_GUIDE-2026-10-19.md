# C-Orb Backend Guide: C# + ASP.NET Core + PostgreSQL (Neon)

> **Who this is for:** you, starting from zero C#. Every stage says *what* to build, *why*, the
> *concepts* you'll learn, copy-pasteable code, and a **"Done when"** checklist. Stages go from easiest
> to hardest. After each stage you flip one switch in the app and it starts using your real server
> instead of fake data.
>
> **Companion docs:** [`SCREENS.md`](SCREENS.md) (what every screen needs) ·
> `client/lib/api/*.ts` (the exact requests the app already makes).

---

## Contents

1. [The big picture](#1-the-big-picture)
2. [Technology choices](#2-technology-choices)
3. [Roadmap at a glance](#3-roadmap-at-a-glance)
4. [How the app connects (mock → real)](#4-how-the-app-connects-mock--real)
5. [C# crash course: the 20% you need](#5-c-crash-course-the-20-you-need)
6. [Stage 0: Set up your machine](#stage-0-set-up-your-machine)
7. [Stage 1: Hello API](#stage-1-hello-api)
8. [Stage 2: Database with Neon + EF Core, the feed](#stage-2-database-with-neon--ef-core-the-feed)
9. [Stage 3: Accounts, login & JWT](#stage-3-accounts-login--jwt)
    - [Stage 3.5: Topics & the "For You" feed](#stage-35-topics--the-for-you-feed)
10. [Stage 4: Social features](#stage-4-social-features)
    - [Stage 4.5: Shorts (short videos)](#stage-45-shorts-short-videos)
11. [Stage 5: Marketplace](#stage-5-marketplace)
12. [Stage 6: Real-time chat with SignalR](#stage-6-real-time-chat-with-signalr)
13. [Stage 7: Caching & performance](#stage-7-caching--performance)
14. [Stage 8: Wallet & payments (Paystack)](#stage-8-wallet--payments-paystack)
15. [Stage 9: Rewards, social login, 2FA, background jobs](#stage-9-rewards-social-login-2fa-background-jobs)
16. [Stage 10: Ship it (deploy, CI, monitoring)](#stage-10-ship-it)
17. [Stage 11: Scaling toward Facebook-size](#stage-11-scaling-toward-facebook-size)
18. [API contract](#api-contract)
19. [Database schema](#database-schema)
20. [Security checklist](#security-checklist)
21. [Free now, paid later: cost plan](#free-now-paid-later-cost-plan)
22. [Glossary](#glossary)
23. [Learning resources](#learning-resources)

---

## 1. The big picture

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

**Design rule #1: start as a "modular monolith".** One ASP.NET Core project, organised in feature folders
(`Features/Auth`, `Features/Feed`, `Features/Market`, …). It's the easiest thing to build, debug and
deploy, and Facebook-style scale problems are solved by *adding* pieces around it later (cache, queues,
read replicas, separate services) instead of starting with 15 microservices you can't maintain alone.

**Design rule #2: the API is stateless.** No user data is stored in server memory between requests (the
login lives in a JWT; data lives in Postgres/Redis). That means you can run 1 copy or 50 copies of the API
behind a load balancer without changing code.

---

## 2. Technology choices

Everything here has a **free tier** or is open source. Free-tier numbers change often, so check each
pricing page before you rely on them.

| Need | Choice | Why this one | Free tier (approx.) | Pay when… |
| --- | --- | --- | --- | --- |
| Language/runtime | **C# 14 / .NET 10 (LTS)** | Fast, typed, supported until Nov 2028 | Free, open source | Never |
| Web framework | **ASP.NET Core Web API (controllers)** | Built in; controllers keep a big app organised | Free | Never |
| Database | **PostgreSQL on Neon** | Serverless Postgres, branching (a copy of the DB per feature), scale-to-zero | 0.5 GB/project, autosuspends when idle | > 0.5 GB data or you need always-on compute (Launch plan) |
| ORM / data access | **EF Core 10 + Npgsql** | Write C# instead of SQL, migrations for schema changes | Free | Never |
| Local/offline DB | **SQLite** | On the **phone** for offline cache (`expo-sqlite`), and for quick throwaway tests. *Not* your server DB | Free | Never |
| Auth | **ASP.NET Core Identity (user store + password hashing) + JWT** | Battle-tested hashing/lockout; JWTs suit mobile apps | Free | Never |
| Caching | **HybridCache** (in-memory) → **Redis on Upstash** | One API, start in memory, add Redis with one line | Upstash ≈ 256 MB, ~500k commands/month | Many API servers or > free commands |
| Real-time | **SignalR** (built in) | WebSockets with fallbacks, groups, auth | Free (self-hosted) | Scale-out: Redis backplane or Azure SignalR (free: 20 connections) |
| Files (images/video) | Local disk → **Cloudflare R2** | S3-compatible, **zero egress fees** (huge for a media app) | 10 GB storage, millions of reads | > 10 GB |
| Image/video transforms | **FFmpeg** (free, Stage 4.5) → later Cloudflare Images / Stream, or Mux | Posters, 720p MP4 for Shorts → adaptive HLS | FFmpeg is free; services have small free tiers | When Shorts get real traffic |
| Payments | **Paystack** | Nigerian cards, transfers, USSD, virtual accounts, transfers API | No monthly fee; per-transaction % fee | Per transaction (always) |
| Email (OTP, receipts) | **Resend** (or Brevo) | Simple HTTP API | ~3,000 emails/month | More volume |
| SMS (phone OTP) | **Termii** (Nigeria) | Local routes, DND-safe OTP channel | Pay per SMS | From day one of phone login |
| Push notifications | **Expo Push Service** | One API for iOS + Android | Free | Never |
| Background jobs | `BackgroundService` → **Hangfire** (Postgres storage) | Retries, dashboards, scheduled jobs | Free (open source) | Never |
| Search | **Postgres full-text + `pg_trgm`** → later Meilisearch/Typesense/OpenSearch | No extra infra to start | Free | Millions of posts |
| API docs | **OpenAPI + Scalar UI** | Try every endpoint in the browser | Free | Never |
| Logging | **Serilog** → console → Grafana Cloud / Better Stack | Structured logs you can search | Grafana Cloud free tier | Volume |
| Errors | **Sentry** | Crash + exception tracking (server and app) | ~5k errors/month | Volume |
| Tests | **xUnit + WebApplicationFactory + Testcontainers** | Real HTTP + real Postgres in tests | Free | Never |
| Containers | **Docker** | Same build everywhere | Free | Never |
| CI/CD | **GitHub Actions** | Build/test/deploy on every push | 2,000 min/month (private repos) | More minutes |
| Hosting | **Render** (free web service, Docker) → Azure Container Apps / Fly.io / Hetzner VPS | Easy start, cheap later | Render free sleeps after ~15 min idle | First real users (≈ $7–25/month) |
| Editor | **VS Code + C# Dev Kit** or **JetBrains Rider** (free for non-commercial) | Debugging, IntelliSense | Free | Commercial Rider licence |

> **Where SQLite fits (you asked):** the server should use **one** database engine everywhere: Postgres.
> SQLite behaves differently (types, full-text search, concurrency), so code that works on SQLite can break on
> Postgres. Use SQLite **on the device** later to make the app work offline (cache the feed and messages with
> `expo-sqlite`), and optionally for tiny unit tests of pure logic.

---

## 3. Roadmap at a glance

★ = difficulty. "Time" is a rough guess for a beginner working part-time (~10 h/week). **Live flag** is what
you add to `EXPO_PUBLIC_LIVE` in `client/.env.local` when the stage is done (see §4).

| # | Stage | You build | Live flag | ★ | Time |
| --- | --- | --- | --- | --- | --- |
| 0 | Setup + C# basics | Tools, first console app, C# fundamentals | – | ★ | 1–2 wks |
| 1 | Hello API | Project, health check, OpenAPI, CORS, search endpoints with hard-coded data | `search` | ★ | 1 wk |
| 2 | Database + feed | Neon, EF Core, migrations, seed data, feed with cursor paging, create post, image upload to disk, likes | `feed` | ★★ | 2–3 wks |
| 3 | Accounts & login | Identity, register/login, OTP by email, JWT + refresh tokens, forgot password, onboarding, rate limiting | `auth` | ★★★ | 2–3 wks |
| 3.5 | Topics & For You | Topic list, interests picker, affinity scores from likes/comments/shares, ranked For You feed | `topics` | ★★★ | 1–2 wks |
| 4 | Social | Comments + replies, follow, profiles, notifications, stories, real search, R2 storage | `comments,users,notifications,stories` | ★★★ | 3–4 wks |
| 4.5 | Shorts | Video posts: presigned uploads to R2, FFmpeg worker (720p MP4 + poster), Shorts feed filter, view counts | (`feed`) | ★★★★ | 2–3 wks |
| 5 | Marketplace | Products, listings, cart, orders (DB transactions), reviews, seller dashboard, insights | `market,seller` | ★★★ | 3–4 wks |
| 6 | Real-time chat | SignalR hub, conversations, messages, typing, read receipts, push notifications | `chat` | ★★★★ | 2–3 wks |
| 7 | Caching & performance | HybridCache + Redis, output caching, indexes, query tuning, presigned uploads | – | ★★★ | 1–2 wks |
| 8 | Wallet & payments | Ledger, Paystack checkout + webhooks, virtual accounts, transfers with PIN, escrow | `wallet` | ★★★★★ | 4–6 wks |
| 9 | Rewards & security | Points engine, badges, Hangfire jobs, Google/Apple login, 2FA | `rewards` | ★★★★ | 2–3 wks |
| 10 | Ship it | Docker, CI/CD, deploy, logs, monitoring, backups | – | ★★★ | 1–2 wks |
| 11 | Scale | Read replicas, queues, CDN, feed fan-out, search cluster, video pipeline | – | ★★★★★ | ongoing |

After stage 10 you have a production-ready MVP. Stage 11 is what you do *as* traffic grows; you don't need it
on day one.

---

## 4. How the app connects (mock → real)

The app never calls `fetch` from a screen. Every call goes through `client/lib/api/*.ts`, written like this:

```ts
// client/lib/api/social.ts
feed: (tab, cursor) =>
  request(
    'feed',                                           // which feature this belongs to
    () => http.get<Page<Post>>('/feed', { tab, cursor }), // REAL: GET {API_URL}/api/v1/feed?tab=…
    () => db.paginate(db.posts, cursor)                // MOCK: fake data in mock-data.ts
  ),
```

Create `client/.env.local` (git-ignored; copy `client/.env.example`):

```bash
# Where your C# API runs (see "phone vs emulator" below)
EXPO_PUBLIC_API_URL=http://192.168.1.20:5080
# Features that should use the real API. Grow this list stage by stage. "*" = everything.
EXPO_PUBLIC_LIVE=search,feed
```

Restart Expo (`npm run dev`) after changing it.

**Which address do I use?**

| Where the app runs | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Web browser (`npm run web`) | `http://localhost:5080` |
| iOS Simulator | `http://localhost:5080` |
| Android Emulator | `http://10.0.2.2:5080` |
| Your real phone (Expo Go) | `http://<your computer's Wi-Fi IP>:5080`, and start the API with `--urls http://0.0.0.0:5080` |

**The contract:** the TypeScript types in `client/lib/api/types.ts` *are* the API contract. ASP.NET Core turns
C# `PascalCase` properties into `camelCase` JSON automatically, so a C# record
`record UserSummaryDto(Guid Id, string DisplayName, …)` becomes `{ "id": "…", "displayName": "…" }`, which is
exactly what the app expects. Errors should be RFC 7807 "problem details" (`return Problem(...)` /
`ValidationProblem(...)` in controllers); `lib/api/client.ts` already reads `detail`/`title` from them.

---

## 5. C# crash course: the 20% you need

Do this inside a scratch console app (`dotnet new console -o Playground && cd Playground && dotnet run`).

```csharp
// Variables & types: C# is statically typed, `var` lets the compiler infer.
int likes = 143_700;
decimal price = 2500.00m;        // money is ALWAYS decimal (the "m" suffix), never double
string name = "C-Orb";
bool isVerified = true;
string? bio = null;              // `?` = may be null (nullable reference types are ON)

// String interpolation
Console.WriteLine($"{name} has {likes:N0} likes");

// Classes hold data + behaviour; records are concise, immutable data (perfect for DTOs)
public class Post
{
    public Guid Id { get; set; } = Guid.CreateVersion7();  // time-ordered unique id
    public required string Caption { get; set; }            // `required` = must be set
    public List<string> Tags { get; set; } = [];             // collection expression
}
public record PostDto(Guid Id, string Caption, int LikesCount);

// LINQ = querying collections (and, through EF Core, the database) with C#
var popular = posts.Where(p => p.LikesCount > 100)
                   .OrderByDescending(p => p.CreatedAt)
                   .Select(p => new PostDto(p.Id, p.Caption, p.LikesCount))
                   .ToList();

// async/await: anything that waits on the network or disk is async. Await it.
var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
if (user is null) return NotFound();

// Pattern matching & switch expressions
var label = status switch { "sold" => "Sold", "pending" => "Pending", _ => "Mark as Sold" };

// Interfaces + dependency injection: ask for what you need in the constructor
public class FeedService(AppDbContext db, ILogger<FeedService> log) { /* use db, log */ }
```

Learn these words, because you'll see them constantly: **namespace**, **class / record**, **interface**,
**generic `<T>`**, **`Task` / `async` / `await`**, **LINQ**, **nullable `?`**, **attribute `[HttpGet]`**,
**dependency injection (DI)**, **middleware**, **DTO**. See the [Glossary](#glossary).

Microsoft's free "C# for Beginners" path + ~5 small console exercises is enough to start Stage 1.

---

## Stage 0: Set up your machine

1. **Install the .NET 10 SDK:** <https://dot.net/download>, then check: `dotnet --version` (should print `10.x`).
2. **Editor:** VS Code + the **C# Dev Kit** extension (or JetBrains Rider).
3. **Docker Desktop** (needed for tests and deployment later).
4. **Git** and a GitHub account. Commit early, commit often.
5. **Neon account:** create a project `c-orb`, region closest to Nigeria (e.g. AWS Europe (Frankfurt)).
   Neon gives you two connection strings: **pooled** (host contains `-pooler`, for the app) and **direct**
   (for migrations).
6. An HTTP client to poke endpoints: the built-in **Scalar** page you'll add in Stage 1, VS Code's `.http`
   files, or Bruno/Postman.
7. EF Core CLI: `dotnet tool install --global dotnet-ef`.

✅ **Done when:** `dotnet --version` works, you've run a console "Hello World", and you can explain
`class` vs `record`, `async/await`, and what `List<T>` is.

---

## Stage 1: Hello API

**Goal:** a running API the app can talk to. **Concepts:** project structure, `Program.cs`, controllers,
routing, DI, JSON, CORS, OpenAPI.

### 1.1 Create the solution

From the repo root (`c-orb/`):

```bash
cd server
dotnet new sln -n COrb
dotnet new webapi -n COrb.Api -o src/COrb.Api --use-controllers
dotnet new xunit -n COrb.Api.Tests -o tests/COrb.Api.Tests
dotnet sln add src/COrb.Api tests/COrb.Api.Tests
dotnet add tests/COrb.Api.Tests reference src/COrb.Api
cd src/COrb.Api
dotnet add package Scalar.AspNetCore
```

Target folder layout (create folders as you need them):

```
server/
├── COrb.slnx
├── src/COrb.Api/
│   ├── Program.cs              ← app startup: services + middleware
│   ├── appsettings.json        ← non-secret config
│   ├── Common/                 ← Page<T>, ClaimsPrincipal helpers, errors
│   ├── Data/                   ← AppDbContext, Migrations/, Seed.cs
│   ├── Domain/                 ← entities (database tables as C# classes)
│   └── Features/               ← one folder per area of the app
│       ├── Auth/               ← AuthController.cs, TokenService.cs, OtpService.cs, AuthDtos.cs
│       ├── Feed/               ← FeedController.cs, PostDtos.cs
│       ├── Comments/  Users/  Search/  Notifications/  Stories/
│       ├── Chat/               ← ChatHub.cs, ConversationsController.cs
│       ├── Market/  Seller/  Wallet/  Rewards/  Media/
└── tests/COrb.Api.Tests/
```

### 1.2 `Program.cs`

Replace the template's file:

```csharp
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// ── Services (things the app can ask for via dependency injection) ──
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();          // consistent JSON errors
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins("http://localhost:8081")      // Expo web dev server
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

// ── Middleware pipeline (runs for every request, in this order) ──
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();                          // /openapi/v1.json
    app.MapScalarApiReference();               // /scalar → interactive API docs
}
app.UseExceptionHandler();
app.UseCors();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();
```

### 1.3 Your first controller: the Search screen

`Features/Search/SearchController.cs`. Hard-coded for now, real queries come in Stage 4:

```csharp
using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Features.Search;

public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumbnailUrl);
public record UserResultDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsFollowing);
public record SearchResultsDto(List<UserResultDto> Users, List<object> Posts);

[ApiController]
[Route("api/v1")]
public class SearchController : ControllerBase
{
    [HttpGet("trending")]
    public List<TrendingTopicDto> Trending() =>
    [
        new("t-1", "Jollof Rice Recipe", "Trending in Nigeria", null),
        new("t-2", "Super Eagles", "Sports", null),
    ];

    [HttpGet("search/recent")]
    public List<string> Recent() => ["Afrobeats", "Lagos traffic"];

    [HttpGet("search")]
    public SearchResultsDto Search(string q, string type = "all") =>
        new([new(Guid.NewGuid(), $"Result for {q}", "result", null, false)], []);
}
```

### 1.4 Run it

```bash
dotnet run --urls http://0.0.0.0:5080
```

Open <http://localhost:5080/scalar> and try `GET /api/v1/trending`. Then in `client/.env.local`:

```bash
EXPO_PUBLIC_API_URL=http://localhost:5080
EXPO_PUBLIC_LIVE=search
```

Restart Expo, open the Search tab: **Trending Topics now comes from your C# server.** 🎉

✅ **Done when:** `/health` returns `{"status":"ok"}`, Scalar lists your endpoints, and the app's Search
screen shows your hard-coded topics.

---

## Stage 2: Database with Neon + EF Core, the feed

**Goal:** real posts stored in Postgres; Home feed, create post (with image), like. **Concepts:** entities,
`DbContext`, migrations, LINQ → SQL, DTOs, cursor pagination, indexes, `IFormFile` uploads.

### 2.1 Packages + connection string

```bash
cd server/src/COrb.Api
dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL
dotnet add package Microsoft.EntityFrameworkCore.Design
dotnet add package Microsoft.AspNetCore.Identity.EntityFrameworkCore

# Secrets NEVER go in appsettings.json or git. In development, use user-secrets:
dotnet user-secrets init
#to list secrets
dotnet user-secrets list
#to set secrets
dotnet user-secrets set "ConnectionStrings:Default" "Host=ep-xxx-pooler.eu-central-1.aws.neon.tech;Database=neondb;Username=neondb_owner;Password=***;SSL Mode=Require"
```
dotnet user-secrets list

### 2.2 Entities (`Domain/`)

We base the user on ASP.NET Core Identity **now**, even though login comes in Stage 3. That avoids a
painful table migration later.

> **Two different kinds of "tag", two different names:**
> - **Mentions** (`PostMention`): *people* tagged in a post with the "Tag People" button (s15). Built here.
> - **Topics** (`Topic`, `PostTopic`): *subjects* like Food or Football that power the "For You"
>   recommendations. Built in [Stage 3.5](#stage-35-topics--the-for-you-feed). Don't add them yet.

```csharp
using Microsoft.AspNetCore.Identity;

namespace COrb.Api.Domain;

public class AppUser : IdentityUser<Guid>
{
    public AppUser() => Id = Guid.CreateVersion7();
    public string DisplayName { get; set; } = "";
    public string? AvatarUrl { get; set; }
    public string? CoverUrl { get; set; }
    public string? Bio { get; set; }
    public string? Location { get; set; }
    public string? Website { get; set; }
    public bool IsVerified { get; set; }
    public int FollowersCount { get; set; }     // denormalised counters: fast to read,
    public int FollowingCount { get; set; }     // updated whenever someone follows/unfollows
    public int Points { get; set; }
    public bool NeedsOnboarding { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Post
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid AuthorId { get; set; }
    public AppUser Author { get; set; } = null!;
    public string Caption { get; set; } = "";
    public string? Location { get; set; }
    public List<PostMedia> Media { get; set; } = [];
    public List<PostMention> Mentions { get; set; } = [];   // people tagged with "Tag People"
    public List<PostLike> Likes { get; set; } = [];
    public int LikesCount { get; set; }
    public int CommentsCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class PostMedia
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid? PostId { get; set; }            // null until attached to a post
    public Guid OwnerId { get; set; }
    public required string Url { get; set; }
    public string Type { get; set; } = "image";  // image | video
    public int Width { get; set; }
    public int Height { get; set; }
    public int Position { get; set; }
}

public class PostLike { public Guid PostId { get; set; } public Guid UserId { get; set; } public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow; }
public class PostMention { public Guid PostId { get; set; } public Guid UserId { get; set; } public AppUser User { get; set; } = null!; }
public class Follow { public Guid FollowerId { get; set; } public Guid FolloweeId { get; set; } public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow; }
```

### 2.3 `Data/AppDbContext.cs`

```csharp
using COrb.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostMedia> Media => Set<PostMedia>();
    public DbSet<PostLike> PostLikes => Set<PostLike>();
    public DbSet<PostMention> PostMentions => Set<PostMention>();
    public DbSet<Follow> Follows => Set<Follow>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b); // Identity tables

        b.Entity<PostLike>().HasKey(x => new { x.PostId, x.UserId });   // one like per user per post
        b.Entity<PostMention>().HasKey(x => new { x.PostId, x.UserId });
        b.Entity<Follow>().HasKey(x => new { x.FollowerId, x.FolloweeId });
        b.Entity<Follow>().HasIndex(x => x.FolloweeId);                  // "who follows me?"

        b.Entity<Post>().HasIndex(p => p.CreatedAt);                     // global feed
        b.Entity<Post>().HasIndex(p => new { p.AuthorId, p.CreatedAt }); // profile + friends feed
        b.Entity<Post>().Property(p => p.Caption).HasMaxLength(2200);
    }
}
```

Register it in `Program.cs` (before `builder.Build()`):

```csharp
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));
```

### 2.4 Migrations: turning C# classes into tables

```bash
dotnet ef migrations add Initial
# Use Neon's DIRECT (non -pooler) connection string for schema changes:
dotnet ef database update --connection "Host=ep-xxx.eu-central-1.aws.neon.tech;Database=neondb;Username=neondb_owner;Password=***;SSL Mode=Require"
```

Look at the generated `Migrations/*.cs`: that's the SQL EF Core will run. Every time you change an entity:
`migrations add <Name>` → review → `database update`. **Never edit the database by hand.**

> **Neon tip:** create a **branch** called `dev` in the Neon console and point your local
> connection string at it. Experiment freely; `main` stays clean for production.

### 2.5 Shared helpers (`Common/`)

```csharp
namespace COrb.Api.Common;

/// Matches the app's Page<T> = { items, nextCursor }
public record Page<T>(IReadOnlyList<T> Items, string? NextCursor);

public record UserSummaryDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsVerified);
```

### 2.6 The feed: `Features/Feed/FeedController.cs`

**Cursor pagination** (not page numbers!): the app sends back the `nextCursor` it received, and we return the
posts *older* than it. It stays fast at any depth and never shows duplicates when new posts arrive.

For now every tab is newest-first. In [Stage 3.5](#stage-35-topics--the-for-you-feed) the For You tab gets
ranked by each user's interests.

```csharp
using System.Linq.Expressions;
using COrb.Api.Common;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Feed;

public record MediaDto(Guid Id, string Url, string Type, int Width, int Height);
public record PostDto(Guid Id, UserSummaryDto Author, string Caption, List<MediaDto> Media,
    List<UserSummaryDto> TaggedUsers, string? Location, int LikesCount, int CommentsCount,
    bool LikedByMe, DateTimeOffset CreatedAt)
{
    /// Turns a Post row into the JSON shape the app expects. EF Core translates this to one SQL query.
    public static Expression<Func<Post, PostDto>> Projection(Guid? me) => p => new PostDto(
        p.Id,
        new UserSummaryDto(p.Author.Id, p.Author.DisplayName, p.Author.UserName!, p.Author.AvatarUrl, p.Author.IsVerified),
        p.Caption,
        p.Media.OrderBy(m => m.Position).Select(m => new MediaDto(m.Id, m.Url, m.Type, m.Width, m.Height)).ToList(),
        p.Mentions.Select(t => new UserSummaryDto(t.User.Id, t.User.DisplayName, t.User.UserName!, t.User.AvatarUrl, t.User.IsVerified)).ToList(),
        p.Location,
        p.LikesCount,
        p.CommentsCount,
        me != null && p.Likes.Any(l => l.UserId == me),
        p.CreatedAt);
}

public record CreatePostRequest(string Caption, List<Guid> MediaIds, List<Guid> TaggedUserIds, string? Location);

[ApiController]
[Route("api/v1")]
public class FeedController(AppDbContext db) : ControllerBase
{
    // Until Stage 3 there's no login, so we act as the first seeded user.
    private Guid? CurrentUserId => db.Users.Select(u => (Guid?)u.Id).FirstOrDefault();

    [HttpGet("feed")]
    public async Task<Page<PostDto>> GetFeed(string tab = "for-you", string? cursor = null, int limit = 10)
    {
        var me = CurrentUserId;
        var query = db.Posts.AsNoTracking();   // read-only → faster

        if (tab == "friends" && me is not null)
            query = query.Where(p => db.Follows.Any(f => f.FollowerId == me && f.FolloweeId == p.AuthorId));
        if (tab == "shorts")
            query = query.Where(p => p.Media.Any(m => m.Type == "video"));
        if (DateTimeOffset.TryParse(cursor, out var olderThan))
            query = query.Where(p => p.CreatedAt < olderThan);

        var rows = await query
            .OrderByDescending(p => p.CreatedAt)
            .Take(limit + 1)                      // fetch one extra to know if there's a next page
            .Select(PostDto.Projection(me))
            .ToListAsync();

        var hasMore = rows.Count > limit;
        var items = rows.Take(limit).ToList();
        return new Page<PostDto>(items, hasMore ? items[^1].CreatedAt.ToString("O") : null);
    }

    [HttpPost("posts")]
    public async Task<ActionResult<PostDto>> Create(CreatePostRequest req)
    {
        var me = CurrentUserId!.Value;
        var post = new Post { AuthorId = me, Caption = req.Caption.Trim(), Location = req.Location };
        db.Posts.Add(post);

        // attach previously uploaded media (only the caller's own uploads)
        var media = await db.Media.Where(m => req.MediaIds.Contains(m.Id) && m.OwnerId == me).ToListAsync();
        for (var i = 0; i < media.Count; i++) { media[i].PostId = post.Id; media[i].Position = i; }

        foreach (var uid in req.TaggedUserIds.Distinct().Take(15))
            db.PostMentions.Add(new PostMention { PostId = post.Id, UserId = uid });

        await db.SaveChangesAsync();
        return await db.Posts.Where(p => p.Id == post.Id).Select(PostDto.Projection(me)).SingleAsync();
    }

    [HttpPost("posts/{id:guid}/like")]
    public async Task<IActionResult> Like(Guid id)
    {
        var me = CurrentUserId!.Value;
        if (await db.PostLikes.AnyAsync(l => l.PostId == id && l.UserId == me)) return NoContent();
        db.PostLikes.Add(new PostLike { PostId = id, UserId = me });
        await db.SaveChangesAsync();
        // atomic counter update in SQL (safe if two people like at the same moment)
        await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount + 1));
        return NoContent();
    }

    [HttpDelete("posts/{id:guid}/like")]
    public async Task<IActionResult> Unlike(Guid id)
    {
        var me = CurrentUserId!.Value;
        var removed = await db.PostLikes.Where(l => l.PostId == id && l.UserId == me).ExecuteDeleteAsync();
        if (removed > 0)
            await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount - 1));
        return NoContent();
    }
}
```

### 2.7 Image upload (local disk first)

The app's upload sheet calls `POST /api/v1/media` (multipart, field `file`) for each picture, then
`POST /api/v1/posts` with the returned ids. Start simple: save to `wwwroot/uploads`. In Stage 4 you'll swap
in Cloudflare R2 behind an interface.

```csharp
[ApiController]
[Route("api/v1/media")]
public class MediaController(AppDbContext db, IWebHostEnvironment env) : ControllerBase
{
    private static readonly string[] Allowed = ["image/jpeg", "image/png", "image/webp", "image/heic"];

    [HttpPost]
    [RequestSizeLimit(15_000_000)] // 15 MB
    public async Task<ActionResult<MediaDto>> Upload(IFormFile file)
    {
        if (!Allowed.Contains(file.ContentType)) return Problem("Unsupported file type", statusCode: 415);

        var name = $"{Guid.CreateVersion7()}{Path.GetExtension(file.FileName)}";
        var dir = Path.Combine(env.WebRootPath ?? "wwwroot", "uploads");
        Directory.CreateDirectory(dir);
        await using (var stream = System.IO.File.Create(Path.Combine(dir, name)))
            await file.CopyToAsync(stream);

        var me = db.Users.Select(u => u.Id).First(); // Stage 3: User.GetUserId()
        var media = new PostMedia { OwnerId = me, Url = $"{Request.Scheme}://{Request.Host}/uploads/{name}", Width = 800, Height = 600 };
        db.Media.Add(media);
        await db.SaveChangesAsync();
        return new MediaDto(media.Id, media.Url, media.Type, media.Width, media.Height);
    }
}
```

Create an empty `wwwroot/` folder in the project and add `app.UseStaticFiles();` in `Program.cs` so
`/uploads/...` is served.
(Real width/height: read them with the `SixLabors.ImageSharp` package later.)

### 2.8 Seed data

Write a small `Data/Seed.cs` that, in Development only, creates ~10 users and ~50 posts if the tables are
empty, and call it from `Program.cs` after `builder.Build()`. Use the Bogus package for realistic fake data.

✅ **Done when:** `EXPO_PUBLIC_LIVE=search,feed` shows your seeded posts on Home, infinite scroll loads more,
uploading a picture creates a post that appears at the top, and likes survive an app restart.

---

## Stage 3: Accounts, login & JWT

**Goal:** sign up with email + OTP, log in, stay logged in, reset password, onboarding form. **Concepts:**
password hashing, JWT access tokens, refresh tokens, claims, `[Authorize]`, rate limiting, sending email.

### 3.1 How login works (read this twice)

```
Sign up:  POST /auth/register {email,password} ─► create user (unconfirmed) ─► email a 6-digit code
          POST /auth/otp/verify {code}           ─► confirm email ─► return tokens (+ needsOnboarding: true)
          POST /users/me/onboarding {...}         ─► save username, names, phone, avatar
Log in:   POST /auth/login {email,password}      ─► return tokens
Use API:  every request sends  Authorization: Bearer <accessToken>   (15-minute lifetime)
Refresh:  POST /auth/refresh {refreshToken}      ─► new access token + NEW refresh token (rotation)
Log out:  POST /auth/logout                      ─► revoke refresh token
```

- **Access token** = short-lived JWT (15 min). The API checks its signature, so no DB lookup per request.
- **Refresh token** = long random string (30 days) stored **hashed** in the DB, so it can be revoked.
  The app keeps both in `expo-secure-store` (already wired in `client/lib/api/client.ts`).

### 3.2 Packages & config

```bash
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
dotnet user-secrets set "Jwt:Key" "<at least 64 random characters, e.g. from: openssl rand -base64 64>"
dotnet user-secrets set "Resend:ApiKey" "re_..."
```

`appsettings.json`:

```json
{
  "Jwt": { "Issuer": "c-orb-api", "Audience": "c-orb-app", "AccessTokenMinutes": 15, "RefreshTokenDays": 30 }
}
```

### 3.3 `Program.cs` additions

```csharp
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

builder.Services.AddIdentityCore<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
        o.Password.RequireNonAlphanumeric = false;
        o.Lockout.MaxFailedAccessAttempts = 5;
    })
    .AddEntityFrameworkStores<AppDbContext>();

var jwt = builder.Configuration.GetSection("Jwt");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false; // keep "sub" as "sub"
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = jwt["Issuer"],
            ValidAudience = jwt["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!)),
            ClockSkew = TimeSpan.FromSeconds(30),
        };
        // SignalR (Stage 6) sends the token in the query string for WebSockets
        o.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                var token = ctx.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                    ctx.Token = token;
                return Task.CompletedTask;
            },
        };
    });
builder.Services.AddAuthorization();

// 5 attempts per minute per IP on login/OTP endpoints (stops password guessing & SMS/email bombing)
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
});

builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<OtpService>();
builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();

// …after builder.Build():
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
```

Helper to read the logged-in user (`Common/ClaimsExtensions.cs`):

```csharp
using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

public static class ClaimsExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal user) =>
        Guid.Parse(user.FindFirst(JwtRegisteredClaimNames.Sub)!.Value);

    public static Guid? GetUserIdOrNull(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id) ? id : null;
}
```

Now replace the Stage 2 `CurrentUserId` hack with `User.GetUserIdOrNull()`, and put `[Authorize]` on
controllers (and `[AllowAnonymous]` on the few public endpoints).

### 3.4 Tokens: `Features/Auth/TokenService.cs`

```csharp
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

public class RefreshToken
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }
    public required string TokenHash { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}

public class TokenService(IConfiguration config, AppDbContext db)
{
    public string CreateAccessToken(AppUser user)
    {
        var jwt = config.GetSection("Jwt");
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt["Issuer"],
            Audience = jwt["Audience"],
            Expires = DateTime.UtcNow.AddMinutes(jwt.GetValue<int>("AccessTokenMinutes")),
            Claims = new Dictionary<string, object>
            {
                [JwtRegisteredClaimNames.Sub] = user.Id.ToString(),
                [JwtRegisteredClaimNames.UniqueName] = user.UserName ?? "",
            },
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!)), SecurityAlgorithms.HmacSha256),
        });
    }

    public async Task<string> CreateRefreshTokenAsync(Guid userId)
    {
        var raw = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(64));
        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = userId,
            TokenHash = Hash(raw),
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(config.GetValue<int>("Jwt:RefreshTokenDays")),
        });
        await db.SaveChangesAsync();
        return raw; // only the client ever sees the raw value
    }

    public static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
```

(Add `public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();` and an index on `TokenHash`, then
`dotnet ef migrations add Auth`. Same for `OtpCodes` below.)

### 3.5 OTP codes: `Features/Auth/OtpService.cs`

```csharp
public class OtpCode
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public required string Destination { get; set; }  // email or +234… phone
    public required string Purpose { get; set; }      // verify | login | reset
    public required string CodeHash { get; set; }
    public int Attempts { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? UsedAt { get; set; }
}

public class OtpService(AppDbContext db, IEmailSender email, ILogger<OtpService> log, IHostEnvironment env)
{
    public async Task SendAsync(string destination, string purpose)
    {
        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        db.OtpCodes.Add(new OtpCode
        {
            Destination = destination, Purpose = purpose,
            CodeHash = TokenService.Hash(code), ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(10),
        });
        await db.SaveChangesAsync();

        if (env.IsDevelopment()) log.LogInformation("OTP for {Destination}: {Code}", destination, code); // dev only!
        if (destination.Contains('@'))
            await email.SendAsync(destination, "Your C-Orb code", $"Your verification code is {code}. It expires in 10 minutes.");
        // else: Termii SMS (Stage 9)
    }

    public async Task<bool> VerifyAsync(string destination, string purpose, string code)
    {
        var otp = await db.OtpCodes
            .Where(o => o.Destination == destination && o.Purpose == purpose && o.UsedAt == null && o.ExpiresAt > DateTimeOffset.UtcNow)
            .OrderByDescending(o => o.ExpiresAt)
            .FirstOrDefaultAsync();
        if (otp is null || otp.Attempts >= 5) return false;

        otp.Attempts++;
        var ok = otp.CodeHash == TokenService.Hash(code);
        if (ok) otp.UsedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
        return ok;
    }
}
```

### 3.6 `AuthController` (shape)

Implement each endpoint the app calls (`client/lib/api/auth.ts`). Two are shown; the rest follow the same
pattern.

```csharp
public record RegisterRequest(string Email, string Password);
public record LoginRequest(string Email, string Password);
public record AuthResponse(string AccessToken, string RefreshToken, int ExpiresIn, UserDto User, bool NeedsOnboarding);
// UserDto mirrors the app's `User` type (client/lib/api/types.ts), with a static From(AppUser) mapper.

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController(UserManager<AppUser> users, TokenService tokens, OtpService otp, AppDbContext db) : ControllerBase
{
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest req)
    {
        var user = new AppUser { Email = req.Email, UserName = $"user{Random.Shared.Next(100000, 999999)}", DisplayName = "" };
        var result = await users.CreateAsync(user, req.Password); // hashes the password for you
        if (!result.Succeeded)
            return ValidationProblem(new ValidationProblemDetails(result.Errors.GroupBy(e => e.Code)
                .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray())));

        await otp.SendAsync(req.Email, "verify");
        return Ok(new { otpSentTo = req.Email });
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var user = await users.FindByEmailAsync(req.Email);
        if (user is null || await users.IsLockedOutAsync(user) || !await users.CheckPasswordAsync(user, req.Password))
        {
            if (user is not null) await users.AccessFailedAsync(user);
            return Problem("Invalid email or password", statusCode: 401); // never say which one was wrong
        }
        await users.ResetAccessFailedCountAsync(user);
        return new AuthResponse(tokens.CreateAccessToken(user), await tokens.CreateRefreshTokenAsync(user.Id),
            900, UserDto.From(user), user.NeedsOnboarding);
    }

    // POST otp/send · otp/verify · refresh · logout · password/forgot · password/verify-otp · password/reset
}
```

Email sender (Resend's API is one HTTP call):

```csharp
public interface IEmailSender { Task SendAsync(string to, string subject, string text); }

public class ResendEmailSender(HttpClient http, IConfiguration config) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string text)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails")
        {
            Content = JsonContent.Create(new { from = "C-Orb <no-reply@yourdomain.com>", to = new[] { to }, subject, text }),
        };
        req.Headers.Authorization = new("Bearer", config["Resend:ApiKey"]);
        (await http.SendAsync(req)).EnsureSuccessStatusCode();
    }
}
```

### 3.7 Client side

In `client/lib/api/client.ts`, finish the `TODO(backend step 4)`: when a request returns **401**, call
`POST /auth/refresh` once with the stored refresh token, save the new pair, and retry the original request;
if refresh fails, sign the user out.

✅ **Done when:** with `EXPO_PUBLIC_LIVE=search,feed,auth` you can sign up (code appears in the API console),
complete onboarding, log out, log back in, reset your password, and the 6th wrong login in a minute gets a
`429`.

---

## Stage 3.5: Topics & the "For You" feed

**Goal:** a simple recommendation system. Users pick topics they like; likes, comments and shares quietly
teach the app what they enjoy; the **For You** tab shows those posts first. Live flag: `topics` (with `feed`).
**Concepts:** many-to-many tables, seed data with `HasData`, scoring functions, sorting in memory, caching a
ranked list, a background job.

It needs real logged-in users (Stage 3) and likes (Stage 2), which is why it sits here.

### 3.5.1 The decisions behind it

| Question | Choice (v1) | Why |
| --- | --- | --- |
| Where do topics come from? | A **fixed list** you curate (24 to start) | Clean data. Free `#hashtags` give you `#jollof`, `#jollofrice`, `#JollofRice`, spam… Hashtags can come later, for search only |
| Who puts topics on a post? | The **author picks 1–3** in the Upload sheet | Simple and good enough. Auto-detection (AI) can come later |
| Where do users pick interests? | **Onboarding** (after "Tell us about yourself") **and** Edit Profile | First feed is already personal; easy to change later |
| Filter or rank? | **Rank.** Every post can appear; your topics come first | Filtering gives new users empty feeds and traps people in a bubble |

### 3.5.2 How it works

```
User picks interests in onboarding  ─►  user_topic_scores  +10 per topic   (picked = true)
User likes a post                   ─►  +1 for each of the post's topics   (unlike: −1)
User comments on a post (Stage 4)   ─►  +2
User shares a post                  ─►  +3
User taps "Not interested"          ─►  −5
Every night                         ─►  all scores × 0.95  (old habits fade)

GET /feed?tab=for-you
  1. candidates = posts from the last 72 hours (max 500), not your own
  2. rank each one:  (1 + yourScoreForItsTopics + followBonus) × (1 + log(1 + likes + 2×comments)) ÷ (hoursOld + 2)^1.5
  3. mix: 4 posts from your interests, then 1 "discovery" post from outside them (≈20%)
  4. cache that ordered list for 5 minutes; page through it with ?cursor=<offset>
```

Read the ranking formula as three questions: *Do you like this subject?* × *Do other people like this post?*
÷ *How old is it?* A brand-new user has no scores, so every candidate is a "discovery" post and they simply see
what's popular. That's the cold-start problem handled for free.

### 3.5.3 Entities

```csharp
namespace COrb.Api.Domain;

public class Topic
{
    public int Id { get; set; }                 // small fixed list → plain int ids
    public required string Name { get; set; }   // "Food"
    public required string Slug { get; set; }   // "food"
    public string Emoji { get; set; } = "";     // "🍲" (shown on chips in the app)
    public int SortOrder { get; set; }
}

public class PostTopic
{
    public Guid PostId { get; set; }
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
}

/// "How much does this user like this topic?": one row per (user, topic) they've interacted with.
public class UserTopicScore
{
    public Guid UserId { get; set; }
    public int TopicId { get; set; }
    public double Score { get; set; }
    public bool Picked { get; set; }            // chosen explicitly in the interests picker
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
```

Add `public List<PostTopic> Topics { get; set; } = [];` to `Post`, then in `AppDbContext`:

```csharp
public DbSet<Topic> Topics => Set<Topic>();
public DbSet<PostTopic> PostTopics => Set<PostTopic>();
public DbSet<UserTopicScore> UserTopicScores => Set<UserTopicScore>();

// OnModelCreating
b.Entity<Topic>().HasIndex(t => t.Slug).IsUnique();
b.Entity<Topic>().HasData(TopicSeed.All);                       // inserted by the migration
b.Entity<PostTopic>().HasKey(x => new { x.PostId, x.TopicId });
b.Entity<PostTopic>().HasIndex(x => x.TopicId);
b.Entity<UserTopicScore>().HasKey(x => new { x.UserId, x.TopicId });
```

`Data/TopicSeed.cs`: keep this list identical to `client/lib/api/mock-data.ts`:

```csharp
public static class TopicSeed
{
    private static Topic T(int id, string name, string slug, string emoji) =>
        new() { Id = id, Name = name, Slug = slug, Emoji = emoji, SortOrder = id };

    public static readonly Topic[] All =
    [
        T(1, "Food", "food", "🍲"),          T(2, "Football", "football", "⚽"),
        T(3, "Music", "music", "🎵"),        T(4, "Tech", "tech", "💻"),
        T(5, "Fashion", "fashion", "👗"),    T(6, "Beauty", "beauty", "💄"),
        T(7, "Cars", "cars", "🚗"),          T(8, "Comedy", "comedy", "😂"),
        T(9, "Movies & TV", "movies", "🎬"), T(10, "Gaming", "gaming", "🎮"),
        T(11, "Fitness", "fitness", "💪"),   T(12, "Business", "business", "💼"),
        T(13, "Money", "money", "💰"),       T(14, "Travel", "travel", "✈️"),
        T(15, "Art & Design", "art", "🎨"),  T(16, "Photography", "photography", "📷"),
        T(17, "Education", "education", "📚"), T(18, "Faith", "faith", "🙏"),
        T(19, "Relationships", "relationships", "❤️"), T(20, "News", "news", "📰"),
        T(21, "Pets", "pets", "🐾"),         T(22, "Real Estate", "real-estate", "🏠"),
        T(23, "Parenting", "parenting", "👶"), T(24, "Nature", "nature", "🌿"),
    ];
}
```

```bash
dotnet ef migrations add Topics
dotnet ef database update --connection "<your DIRECT Neon connection string>"
```

### 3.5.4 The scoring service: `Features/Topics/AffinityService.cs`

```csharp
public static class Weights
{
    public const double Picked = 10, Like = 1, Comment = 2, Share = 3, NotInterested = -5, Max = 100;
}

public class AffinityService(AppDbContext db)
{
    /// Adds `points` to the user's score for every topic on the post (negative = remove).
    public async Task BumpAsync(Guid userId, Guid postId, double points)
    {
        var topicIds = await db.PostTopics.Where(pt => pt.PostId == postId).Select(pt => pt.TopicId).ToListAsync();
        if (topicIds.Count == 0) return;

        var rows = await db.UserTopicScores
            .Where(s => s.UserId == userId && topicIds.Contains(s.TopicId))
            .ToListAsync();

        foreach (var topicId in topicIds)
        {
            var row = rows.FirstOrDefault(r => r.TopicId == topicId);
            if (row is null)
            {
                row = new UserTopicScore { UserId = userId, TopicId = topicId };
                db.UserTopicScores.Add(row);
            }
            row.Score = Math.Clamp(row.Score + points, 0, Weights.Max);   // never below 0, never above 100
            row.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await db.SaveChangesAsync();
    }
}
```

Register it (`builder.Services.AddScoped<AffinityService>();`) and call it where things happen:

```csharp
// FeedController.Like, after the like is saved:
await affinity.BumpAsync(me, id, Weights.Like);
// FeedController.Unlike, when a like was removed:
await affinity.BumpAsync(me, id, -Weights.Like);
// CommentsController.Add (Stage 4):      Weights.Comment
// POST /posts/{id}/share:                Weights.Share
// POST /posts/{id}/not-interested:       Weights.NotInterested
```

> Doing this inside the request is fine for now: it's two tiny queries. When traffic grows, Stage 11 moves
> it to a background queue so the like button never waits on it.

### 3.5.5 Endpoints: `Features/Topics/TopicsController.cs`

```csharp
public record TopicDto(int Id, string Name, string Slug, string Emoji);
public record SetInterestsRequest(List<int> TopicIds);

[ApiController]
[Route("api/v1")]
[Authorize]
public class TopicsController(AppDbContext db, AffinityService affinity) : ControllerBase
{
    [HttpGet("topics"), AllowAnonymous]
    public Task<List<TopicDto>> All() =>
        db.Topics.OrderBy(t => t.SortOrder).Select(t => new TopicDto(t.Id, t.Name, t.Slug, t.Emoji)).ToListAsync();

    [HttpGet("users/me/interests")]
    public Task<List<int>> MyInterests() =>
        db.UserTopicScores.Where(s => s.UserId == User.GetUserId() && s.Picked).Select(s => s.TopicId).ToListAsync();

    [HttpPut("users/me/interests")]
    public async Task<IActionResult> SetInterests(SetInterestsRequest req)
    {
        var me = User.GetUserId();
        var validIds = await db.Topics.Select(t => t.Id).ToListAsync();
        var wanted = req.TopicIds.Where(validIds.Contains).ToHashSet();
        var rows = await db.UserTopicScores.Where(s => s.UserId == me).ToListAsync();

        foreach (var row in rows.Where(r => r.Picked && !wanted.Contains(r.TopicId)))   // un-picked
        {
            row.Picked = false;
            row.Score = Math.Max(0, row.Score - Weights.Picked);
        }
        foreach (var topicId in wanted)                                                 // newly picked
        {
            var row = rows.FirstOrDefault(r => r.TopicId == topicId);
            if (row is null) db.UserTopicScores.Add(row = new UserTopicScore { UserId = me, TopicId = topicId });
            if (!row.Picked)
            {
                row.Picked = true;
                row.Score = Math.Min(Weights.Max, row.Score + Weights.Picked);
            }
        }
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("posts/{id:guid}/not-interested")]
    public async Task<IActionResult> NotInterested(Guid id)
    {
        await affinity.BumpAsync(User.GetUserId(), id, Weights.NotInterested);
        return NoContent();
    }

    [HttpPost("posts/{id:guid}/share")]
    public async Task<IActionResult> Shared(Guid id)
    {
        await affinity.BumpAsync(User.GetUserId(), id, Weights.Share);
        return NoContent();
    }
}
```

Also update posts:
- `CreatePostRequest` gets `List<int> TopicIds`; in `Create`, add up to 3:
  `foreach (var t in req.TopicIds.Distinct().Take(3)) db.PostTopics.Add(new PostTopic { PostId = post.Id, TopicId = t });`
- `PostDto` gets `List<TopicDto> Topics`, filled in `Projection` with
  `p.Topics.Select(t => new TopicDto(t.Topic.Id, t.Topic.Name, t.Topic.Slug, t.Topic.Emoji)).ToList()`.
  The app shows them as chips on each post.

### 3.5.6 The ranker: `Features/Feed/ForYouRanker.cs`

```bash
dotnet add package Microsoft.Extensions.Caching.Hybrid
```

```csharp
using Microsoft.Extensions.Caching.Hybrid;

public class ForYouRanker(AppDbContext db, HybridCache cache)
{
    private record Candidate(Guid Id, Guid AuthorId, int Likes, int Comments, DateTimeOffset CreatedAt, List<int> TopicIds);

    public static string CacheKey(Guid userId) => $"foryou:{userId}";

    /// The full ranked list of post ids for this user, cached for 5 minutes.
    public ValueTask<List<Guid>> GetRankedIdsAsync(Guid me, CancellationToken ct) =>
        cache.GetOrCreateAsync(CacheKey(me), async token => await RankAsync(me, token),
            new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(5) }, cancellationToken: ct);

    private async Task<List<Guid>> RankAsync(Guid me, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var candidates = await db.Posts.AsNoTracking()
            .Where(p => p.CreatedAt > now.AddHours(-72) && p.AuthorId != me)
            .OrderByDescending(p => p.CreatedAt)
            .Take(500)
            .Select(p => new Candidate(p.Id, p.AuthorId, p.LikesCount, p.CommentsCount, p.CreatedAt,
                p.Topics.Select(t => t.TopicId).ToList()))
            .ToListAsync(ct);

        var scores = await db.UserTopicScores.Where(s => s.UserId == me)
            .ToDictionaryAsync(s => s.TopicId, s => s.Score, ct);
        var following = (await db.Follows.Where(f => f.FollowerId == me).Select(f => f.FolloweeId).ToListAsync(ct))
            .ToHashSet();

        double Affinity(Candidate c) => c.TopicIds.Sum(id => scores.GetValueOrDefault(id))
                                      + (following.Contains(c.AuthorId) ? 10 : 0);
        double Popularity(Candidate c) => (1 + Math.Log(1 + c.Likes + 2 * c.Comments))
                                          / Math.Pow((now - c.CreatedAt).TotalHours + 2, 1.5);
        double Rank(Candidate c) => (1 + Affinity(c)) * Popularity(c);

        var mine = new Queue<Guid>(candidates.Where(c => Affinity(c) > 0).OrderByDescending(Rank).Select(c => c.Id));
        var discover = new Queue<Guid>(candidates.Where(c => Affinity(c) == 0).OrderByDescending(Popularity).Select(c => c.Id));

        // Your own posts are left out of the ranking above, except ones from the last 10 minutes:
        // those go first, so you see what you just shared.
        var justPosted = await db.Posts.AsNoTracking()
            .Where(p => p.AuthorId == me && p.CreatedAt > now.AddMinutes(-10))
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id)
            .ToListAsync(ct);

        var feed = new List<Guid>(justPosted);
        while (mine.Count > 0 || discover.Count > 0)
        {
            for (var i = 0; i < 4 && mine.Count > 0; i++) feed.Add(mine.Dequeue());   // 4 for you…
            if (discover.Count > 0) feed.Add(discover.Dequeue());                     // …then 1 to explore
        }
        return feed;
    }
}
```

Register: `builder.Services.AddHybridCache();` and `builder.Services.AddScoped<ForYouRanker>();`
(HybridCache lives in memory for now; Stage 7 adds Redis behind it with one line).

Use it in `FeedController.GetFeed`. For You pages through the cached list with an **offset** cursor, while
Friends keeps the date cursor from Stage 2:

```csharp
if (tab == "for-you" && me is Guid userId)
{
    if (cursor is null) await cache.RemoveAsync(ForYouRanker.CacheKey(userId));  // pull-to-refresh = re-rank
    var ids = await ranker.GetRankedIdsAsync(userId, HttpContext.RequestAborted);

    var offset = int.TryParse(cursor, out var o) ? o : 0;
    var pageIds = ids.Skip(offset).Take(limit).ToList();
    var posts = await db.Posts.Where(p => pageIds.Contains(p.Id)).Select(PostDto.Projection(me)).ToListAsync();
    var byId = posts.ToDictionary(p => p.Id);
    var ordered = pageIds.Where(byId.ContainsKey).Select(id => byId[id]).ToList();   // keep ranked order

    return new Page<PostDto>(ordered, offset + limit < ids.Count ? (offset + limit).ToString() : null);
}
```

(Inject `ForYouRanker ranker` and `HybridCache cache` into the controller's constructor.)

**Topic chips on Home.** The app shows a row of chips (your picked topics) above the feed. Tapping one
calls `GET /feed?tab=for-you&topic=food`. That's an explicit choice by the user, so skip ranking and just
filter, newest first, using the normal date cursor. Put this *before* the For You block:

```csharp
if (!string.IsNullOrEmpty(topic))   // add `string? topic = null` to GetFeed's parameters
    query = query.Where(p => p.Topics.Any(t => t.Topic.Slug == topic));
// …and only use the ranked For You path when topic is empty.
```

### 3.5.7 Nightly decay: `Features/Topics/InterestDecayJob.cs`

```csharp
public class InterestDecayJob(IServiceScopeFactory scopes) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        while (await timer.WaitForNextTickAsync(ct))
        {
            using var scope = scopes.CreateScope();   // DbContext is "scoped", so make a scope
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            // Shrink every score by 5%, but keep picked interests at 10 or more.
            await db.UserTopicScores.ExecuteUpdateAsync(s => s.SetProperty(x => x.Score,
                x => x.Picked && x.Score * 0.95 < Weights.Picked ? Weights.Picked : x.Score * 0.95), ct);
        }
    }
}
// Program.cs: builder.Services.AddHostedService<InterestDecayJob>();
```

> A `BackgroundService` runs inside every copy of your API. With one server that's fine; once you run
> several (Stage 10+), move this to Hangfire (Stage 9) so it runs exactly once a night.

### 3.5.8 Test it

1. Seed ~100 posts spread across topics, with random like counts.
2. Sign up, pick **Food** and **Football** in onboarding → For You should open with mostly 🍲 and ⚽ posts,
   with roughly every 5th post from another topic.
3. Like three 🎮 Gaming posts, pull to refresh → Gaming posts climb.
4. A brand-new user who skips the picker should see the most popular recent posts.
5. Write a unit test for `Rank`: same post, older `CreatedAt` → lower rank; more likes → higher.

✅ **Done when:** with `EXPO_PUBLIC_LIVE=search,feed,auth,topics` the interests picker saves, new posts carry
topic chips, and For You visibly changes as you like things.

**Upgrading later (Stage 11):** log every view/like/skip as an event, then swap the formula for a learned
model (collaborative filtering: "people who liked what you liked also liked…", or embeddings). The endpoint
and the app don't change; only `ForYouRanker` does.

---

## Stage 4: Social features

**Goal:** comments & replies, follows, profiles, notifications, stories, real search, cloud file storage.
Live flags: `comments,users,notifications,stories` (and re-implement `search` for real).

| Feature | Data (tables) | Key techniques |
| --- | --- | --- |
| Comments + replies | `comments(id, post_id, parent_id NULL, author_id, body, likes_count, replies_count, created_at)` | Self-referencing FK (`ParentId`) = a reply. Load top-level first, replies on demand (`GET /comments/{id}/replies`). Increment `posts.comments_count` with `ExecuteUpdateAsync`, and `affinity.BumpAsync(me, postId, Weights.Comment)` |
| Follow | `follows(follower_id, followee_id)` | Insert/delete + update both users' counters **in one transaction** (`await using var tx = await db.Database.BeginTransactionAsync()`) |
| Profiles | `users` columns | `GET /users/{id}` returns `isFollowing` computed with `db.Follows.Any(...)` |
| Notifications | `notifications(id, user_id, type, actor_id, title, body, thumbnail_url, read_at, created_at)` | Written in the same request at first (e.g. inside `Like`). Index `(user_id, created_at DESC)`. Later moved to a background queue (Stage 7/9) |
| Stories | `stories(id, author_id, media_url, caption, created_at, expires_at)` | Only return `expires_at > now()`; a nightly job deletes old rows |
| Search | Postgres full-text on posts, trigram on names | See below |
| Files | `IFileStorage` interface → `LocalFileStorage` / `R2FileStorage` | Swap implementation in `Program.cs` without touching controllers |

**Search with plain Postgres** (no extra servers):

```csharp
// AppDbContext.OnModelCreating
b.HasPostgresExtension("pg_trgm");
b.Entity<Post>()
    .HasGeneratedTsVectorColumn(p => p.SearchVector, "english", p => new { p.Caption })
    .HasIndex(p => p.SearchVector).HasMethod("GIN");
b.Entity<AppUser>().HasIndex(u => u.DisplayName).HasMethod("gin").HasOperators("gin_trgm_ops");

// Post entity: public NpgsqlTypes.NpgsqlTsVector SearchVector { get; set; } = null!;

// SearchController
var posts = await db.Posts.Where(p => p.SearchVector.Matches(EF.Functions.WebSearchToTsQuery("english", q)))
                          .OrderByDescending(p => p.CreatedAt).Take(20).Select(PostDto.Projection(me)).ToListAsync();
var users = await db.Users.Where(u => EF.Functions.ILike(u.DisplayName, $"%{q}%") || EF.Functions.ILike(u.UserName!, $"%{q}%"))
                          .Take(20).ToListAsync();
```

**Cloudflare R2 storage:** create a bucket + API token in the Cloudflare dashboard, `dotnet add package
AWSSDK.S3`, and implement `IFileStorage.SaveAsync(stream, key, contentType)` with `PutObjectAsync` (it returns
the file's public URL; Stage 4.5 adds three more methods for video). Follow
Cloudflare's ".NET / AWS SDK" page for the exact client settings R2 needs. Serve files from a public
`media.yourdomain.com` custom domain so they go through Cloudflare's CDN for free.

✅ **Done when:** comments/replies, follow/unfollow, notifications, stories and search all work with live flags
on, and uploaded images are stored in R2.

---

## Stage 4.5: Shorts (short videos)

**Goal:** vertical videos up to 60 seconds that play full-screen, one per swipe (like Reels/TikTok). There's no
new live flag: Shorts ride on `feed`, because **a Short is just a post whose media is one video**.
**Concepts:** presigned uploads, a background worker with a queue, FFmpeg, video formats (MP4/H.264,
"faststart", HLS), counting views without double counting.

It needs posts and likes (Stage 2), login (Stage 3), topics (Stage 3.5) and R2 storage (Stage 4).

> **The app side is already built.** `app/(app)/shorts/index.tsx` is the full-screen viewer,
> `components/shorts/short-slide.tsx` plays one video with `expo-video`, Home's **Shorts** tab shows a grid,
> and the Upload sheet accepts one video. Until you finish this stage it plays free sample clips from
> Mixkit (see `SHORT_SEED` in `client/lib/api/mock-data.ts`).

### 4.5.1 The decisions behind it

| Question | Choice (v1) | Why |
| --- | --- | --- |
| Is a Short its own table? | **No.** It's a `Post` with one `PostMedia` of type `video` | Likes, comments, topics, For You ranking, reports and notifications all work for free. You add a few columns, not a feature |
| How does the file reach storage? | The app uploads **straight to R2** with a **presigned URL** | Videos are 10–100 MB. Sending them through your API ties up a server thread per upload, eats bandwidth and hits request timeouts |
| What format do you serve? | Re-encode every upload to **one 720p MP4** (H.264 video + AAC audio, "faststart") plus a **JPG poster** | Phones record in HEVC, 4K, odd sizes and rotations. One predictable file plays on every phone and browser and starts instantly |
| Who does the re-encoding? | **Free now:** FFmpeg in a background worker inside your API. **Paid later:** Cloudflare Stream or Mux | FFmpeg is free and teaches you how video works. The services add adaptive streaming (HLS) and global delivery when you have real traffic |
| Limits | **≤ 60 s, ≤ 100 MB**, MP4 or MOV | Checked in the app *and* on the server (never trust the app) |
| Where do videos come from? | **Your users' uploads** | See 4.5.8 for seeding a brand-new app legally |

### 4.5.2 How an upload flows

```text
 App                                API (C#)                              R2              Worker (same process)
  │ 1. POST /media/uploads ───────► check type/size/length
  │    {contentType,sizeBytes,      save PostMedia (status = Uploading)
  │     durationSec}                presign a PUT URL (valid 10 min)
  │ ◄─── {mediaId, uploadUrl} ─────
  │ 2. PUT the video ─────────────────────────────────────────────────► uploads/{user}/{id}.mov
  │ 3. POST /posts ───────────────► object exists? → status = Processing
  │    {caption, mediaIds:[id],     save the Post (hidden from feeds for now)
  │     topicIds}                   enqueue(mediaId) ───────────────────────────────────► 4. download original
  │ ◄─── 201 Post                                                                           ffprobe: check it
  │                                                                                         ffmpeg: 720p MP4 + poster
  │                                                                     shorts/{id}.mp4 ◄── upload results
  │                                                                     shorts/{id}.jpg     status = Ready
  │ 5. GET /feed?tab=shorts ──────► only posts whose media are all Ready
```

The app already does steps 1–3 (`uploadVideo` in `client/lib/api/social.ts`) when `feed` is live.

### 4.5.3 Data changes

Add to `PostMedia` and `Post` (Stage 2's entities), plus one small table:

```csharp
public enum MediaStatus { Uploading, Processing, Ready, Failed }

public class PostMedia
{
    // …existing properties (Id, PostId, OwnerId, Url, Type, Width, Height, Position)…
    public string? StorageKey { get; set; }                   // where the original upload sits in R2
    public string? ThumbnailUrl { get; set; }                 // poster frame (video only)
    public double? DurationSec { get; set; }                  // video only
    public MediaStatus Status { get; set; } = MediaStatus.Ready; // images are ready the moment they're saved
}

public class Post
{
    // …existing properties…
    public int ViewsCount { get; set; }
}

/// One row per person, per post, per day: the primary key makes double counting impossible.
public class PostView
{
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public DateOnly Day { get; set; }
}
```

```csharp
// AppDbContext
public DbSet<PostView> PostViews => Set<PostView>();

// OnModelCreating
b.Entity<PostMedia>().Property(m => m.Status).HasConversion<string>();   // store "Ready", not 2
b.Entity<PostView>().HasKey(v => new { v.PostId, v.UserId, v.Day });
```

Then `dotnet ef migrations add Shorts` and `dotnet ef database update`.

Send the new fields to the app. It expects `thumbnailUrl`, `durationSec` and `status` (`"processing"` or
`"ready"`) on each media item, and `viewsCount` on the post:

```csharp
public record MediaDto(Guid Id, string Url, string Type, int Width, int Height,
    string? ThumbnailUrl, double? DurationSec, string Status);

// in PostDto.Projection:
p.Media.OrderBy(m => m.Position).Select(m => new MediaDto(m.Id, m.Url, m.Type, m.Width, m.Height,
    m.ThumbnailUrl, m.DurationSec, m.Status == MediaStatus.Ready ? "ready" : "processing")).ToList(),
// …and add p.ViewsCount to PostDto
```

### 4.5.4 Presigned upload URLs

A **presigned URL** is a normal R2 address with a signature in the query string that says "whoever has this
link may PUT one file to this exact key in the next 10 minutes". Your API signs it with its R2 secret; the
app never sees the secret. Add three methods to Stage 4's `IFileStorage`:

```csharp
public interface IFileStorage
{
    Task<string> SaveAsync(Stream content, string key, string contentType, CancellationToken ct = default); // returns the public URL
    string GetUploadUrl(string key, string contentType, TimeSpan validFor);
    Task<bool> ExistsAsync(string key, CancellationToken ct = default);
    Task DownloadToFileAsync(string key, string path, CancellationToken ct = default);
}
```

```csharp
// R2FileStorage (AWSSDK.S3). `s3` is the AmazonS3Client you configured in Stage 4, `bucket` your bucket name.
public string GetUploadUrl(string key, string contentType, TimeSpan validFor) =>
    s3.GetPreSignedURL(new GetPreSignedUrlRequest
    {
        BucketName = bucket,
        Key = key,
        Verb = HttpVerb.PUT,
        ContentType = contentType,          // the app must send the same Content-Type header
        Expires = DateTime.UtcNow.Add(validFor),
    });

public async Task<bool> ExistsAsync(string key, CancellationToken ct = default)
{
    try { await s3.GetObjectMetadataAsync(bucket, key, ct); return true; }
    catch (AmazonS3Exception e) when (e.StatusCode == System.Net.HttpStatusCode.NotFound) { return false; }
}

public async Task DownloadToFileAsync(string key, string path, CancellationToken ct = default)
{
    using var obj = await s3.GetObjectAsync(bucket, key, ct);
    await obj.WriteResponseStreamToFileAsync(path, append: false, ct);
}
```

Two things trip everyone up:

1. **CORS on the bucket.** Phones don't care, but the web build uploads from a browser. In the Cloudflare
   dashboard → R2 → your bucket → Settings → CORS, allow `PUT` from your web origin (and
   `http://localhost:8081` while developing) with the `Content-Type` header.
2. **The same `Content-Type`.** The signature covers it. If the app sends a different one, R2 answers `403`.

> **Before R2 is set up**, `LocalFileStorage.GetUploadUrl` can return a URL to a tiny endpoint of your own,
> e.g. `PUT /api/v1/media/local/{key}`, that copies `Request.Body` into `wwwroot`. The app doesn't care where
> the URL points.

### 4.5.5 The endpoints

```csharp
public record UploadRequest(string ContentType, long SizeBytes, double DurationSec);
public record UploadTicketDto(Guid MediaId, string UploadUrl, DateTimeOffset ExpiresAt);

// MediaController (from Stage 2)
private static readonly string[] VideoTypes = ["video/mp4", "video/quicktime"];
private const long MaxVideoBytes = 100 * 1024 * 1024;

/// Step 1: check the request and hand back a one-time upload URL.
[Authorize]
[HttpPost("uploads")]
public async Task<ActionResult<UploadTicketDto>> CreateUpload(UploadRequest req, [FromServices] IFileStorage storage)
{
    if (!VideoTypes.Contains(req.ContentType)) return Problem("Only MP4 or MOV videos", statusCode: 415);
    if (req.SizeBytes is <= 0 or > MaxVideoBytes) return Problem("Videos can be up to 100 MB", statusCode: 413);
    if (req.DurationSec > 60.5) return Problem("Shorts can be up to 60 seconds", statusCode: 422);

    var me = User.GetUserId();
    var ext = req.ContentType == "video/quicktime" ? ".mov" : ".mp4";
    var media = new PostMedia
    {
        OwnerId = me,
        Type = "video",
        Url = "",                                  // filled in by the worker
        Status = MediaStatus.Uploading,
        StorageKey = $"uploads/{me}/{Guid.CreateVersion7()}{ext}",
    };
    db.Media.Add(media);
    await db.SaveChangesAsync();

    var validFor = TimeSpan.FromMinutes(10);
    var url = storage.GetUploadUrl(media.StorageKey, req.ContentType, validFor);
    return new UploadTicketDto(media.Id, url, DateTimeOffset.UtcNow.Add(validFor));
}
```

Step 3 is the `POST /posts` you already have. Add this after you've loaded the caller's media:

```csharp
// PostsController.Create: inject IFileStorage storage and VideoQueue videoQueue in the constructor
var video = media.FirstOrDefault(m => m.Type == "video");
if (video is not null)
{
    if (media.Count > 1) return Problem("A Short is a single video", statusCode: 422);
    if (!await storage.ExistsAsync(video.StorageKey!))
        return Problem("The video hasn't finished uploading", statusCode: 409);
    video.Status = MediaStatus.Processing;
}
// …create the post and SaveChangesAsync as before, then:
if (video is not null) await videoQueue.EnqueueAsync(video.Id);
```

Hide unfinished posts everywhere you list posts (the feed, `ForYouRanker`'s candidate query, profiles,
search). Then **Shorts is just a filter** on the feed you built in Stage 2:

```csharp
query = query.Where(p => p.Media.All(m => m.Status == MediaStatus.Ready));
if (tab == "shorts")
    query = query.Where(p => p.Media.Any(m => m.Type == "video"));
```

Views: the app calls `POST /posts/{id}/view` when a Short starts playing. Count **one per person per day**:

```csharp
[Authorize]
[HttpPost("posts/{id:guid}/view")]
public async Task<IActionResult> View(Guid id)
{
    var me = User.GetUserId();
    var today = DateOnly.FromDateTime(DateTime.UtcNow);

    // ON CONFLICT DO NOTHING: a second view today inserts nothing, so `added` is 0
    var added = await db.Database.ExecuteSqlAsync(
        $"INSERT INTO post_views (post_id, user_id, day) VALUES ({id}, {me}, {today}) ON CONFLICT DO NOTHING");
    if (added == 1)
        await db.Posts.Where(p => p.Id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.ViewsCount, p => p.ViewsCount + 1));
    return NoContent();
}
```

(The `$"…"` here is safe: `ExecuteSqlAsync` turns each `{value}` into a SQL **parameter**, not text. At
millions of views a day, count in Redis with `INCR` and write totals to Postgres every minute, in Stage 7.)

### 4.5.6 The video worker

A `BackgroundService` is a class ASP.NET Core starts with your app and keeps running in the background.
Requests drop video ids into a **queue**; the worker takes them out one at a time.

```bash
dotnet add package FFMpegCore      # a friendly C# wrapper around the ffmpeg program
brew install ffmpeg                 # macOS. Windows: winget install ffmpeg. Docker (Stage 10): apt-get install -y ffmpeg
```

```csharp
using System.Threading.Channels;

/// A tiny in-memory queue. Stage 9 replaces it with Hangfire so jobs survive restarts and retry.
public class VideoQueue
{
    private readonly Channel<Guid> channel = Channel.CreateUnbounded<Guid>();
    public ValueTask EnqueueAsync(Guid mediaId) => channel.Writer.WriteAsync(mediaId);
    public IAsyncEnumerable<Guid> ReadAllAsync(CancellationToken ct) => channel.Reader.ReadAllAsync(ct);
}

/// Turns an uploaded video into a predictable 720p MP4 + JPG poster, then marks it Ready.
public class VideoProcessingWorker(
    VideoQueue queue, IServiceScopeFactory scopes, ILogger<VideoProcessingWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await RequeueStuckAsync(stoppingToken); // videos that were processing when the server last stopped

        await foreach (var mediaId in queue.ReadAllAsync(stoppingToken))
        {
            try { await ProcessAsync(mediaId, stoppingToken); }
            catch (Exception e)
            {
                log.LogError(e, "Video {MediaId} failed", mediaId);
                await SetStatusAsync(mediaId, MediaStatus.Failed);
            }
        }
    }

    private async Task ProcessAsync(Guid mediaId, CancellationToken ct)
    {
        // The worker lives as long as the app, but a DbContext must be short-lived: make a scope per job.
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IFileStorage>();
        var media = await db.Media.FirstAsync(m => m.Id == mediaId, ct);

        var work = Directory.CreateTempSubdirectory("short-");
        try
        {
            var original = Path.Combine(work.FullName, "original");
            var mp4 = Path.Combine(work.FullName, "video.mp4");
            var poster = Path.Combine(work.FullName, "poster.jpg");
            await storage.DownloadToFileAsync(media.StorageKey!, original, ct);

            // 1. Inspect (ffprobe): is it really a video, and short enough?
            var info = await FFProbe.AnalyseAsync(original, cancellationToken: ct);
            if (info.PrimaryVideoStream is null) throw new InvalidOperationException("No video stream");
            if (info.Duration > TimeSpan.FromSeconds(61)) throw new InvalidOperationException("Too long");

            // 2. Re-encode (ffmpeg): H.264 + AAC, 720 px wide (height keeps the ratio),
            //    "faststart" moves the index to the front so playback starts before the download finishes.
            //    ffmpeg also applies the phone's rotation flag, so sideways videos come out upright.
            await FFMpegArguments.FromFileInput(original)
                .OutputToFile(mp4, overwrite: true, o => o
                    .WithVideoCodec(VideoCodec.LibX264)
                    .WithConstantRateFactor(26)            // quality: lower = better and bigger (18–28 is sane)
                    .WithAudioCodec(AudioCodec.Aac)
                    .WithVideoFilters(f => f.Scale(720, -2))
                    .WithFastStart())
                .ProcessAsynchronously();

            // 3. Poster frame, 1 second in
            await FFMpeg.SnapshotAsync(mp4, poster, captureTime: TimeSpan.FromSeconds(1));

            // 4. Publish both files and fill in the media row
            await using (var file = File.OpenRead(mp4))
                media.Url = await storage.SaveAsync(file, $"shorts/{media.Id}.mp4", "video/mp4", ct);
            await using (var file = File.OpenRead(poster))
                media.ThumbnailUrl = await storage.SaveAsync(file, $"shorts/{media.Id}.jpg", "image/jpeg", ct);

            var result = await FFProbe.AnalyseAsync(mp4, cancellationToken: ct);
            media.Width = result.PrimaryVideoStream!.Width;
            media.Height = result.PrimaryVideoStream.Height;
            media.DurationSec = Math.Round(result.Duration.TotalSeconds, 1);
            media.Status = MediaStatus.Ready;
            await db.SaveChangesAsync(ct);
        }
        finally
        {
            work.Delete(recursive: true); // never leave video files on the server's disk
        }
    }

    private async Task SetStatusAsync(Guid mediaId, MediaStatus status)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Media.Where(m => m.Id == mediaId).ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, status));
    }

    private async Task RequeueStuckAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var stuck = await db.Media.Where(m => m.Status == MediaStatus.Processing).Select(m => m.Id).ToListAsync(ct);
        foreach (var id in stuck) await queue.EnqueueAsync(id);
    }
}
```

```csharp
// Program.cs
builder.Services.AddSingleton<VideoQueue>();                 // one queue shared by requests and the worker
builder.Services.AddHostedService<VideoProcessingWorker>();
```

> FFMpegCore's method names occasionally change between versions. If one doesn't compile, check the
> package's README; the comments above say what each step must do in plain FFmpeg terms
> (`-c:v libx264 -crf 26 -c:a aac -vf scale=720:-2 -movflags +faststart`).

**Housekeeping (add to the nightly job from Stage 3.5):** delete `Uploading` media older than a day (the app
asked for a URL but never posted) and the original files of `Ready` videos older than a week.

**On free hosting** a 60-second clip can take a minute or two to process, because free servers have a tiny
slice of CPU. That's fine while you build. When Shorts get real use, switch to **Cloudflare Stream** (pay per
minute stored and watched) or **Mux**: your worker's job becomes "send the file to the service and save the
playback URL it gives you". The app doesn't change: `url` simply becomes an HLS `.m3u8` address, which
`expo-video` plays as-is.

### 4.5.7 What the app does (already built)

| Piece | File | What it does |
| --- | --- | --- |
| Shorts grid | `app/(app)/(tabs)/(home)/index.tsx` | Home's Shorts tab: `GET /feed?tab=shorts`, 2-column grid of posters (`thumbnailUrl`) with view counts |
| Viewer | `app/(app)/shorts/index.tsx` | Full-screen vertical pager. Opens at `?start=<postId>`, loads more pages as you swipe, mute toggle (web starts muted because browsers block autoplay with sound) |
| One video | `components/shorts/short-slide.tsx` | `useVideoPlayer` + `VideoView`. Only the slide on screen plays; the ones above and below are mounted so they preload. Tap to pause, double-tap to like, hairline progress bar, calls `POST /posts/{id}/view` when it starts |
| Upload | `app/(app)/upload.tsx` + `uploadVideo` in `lib/api/social.ts` | Pick one video (≤ 60 s, checked in the picker) → steps 1–3 of 4.5.2 |
| Feed | `components/feed/post-card.tsx` | A video post in For You shows its poster with a play button and opens the viewer |

Want more honest view counts later? Call `view` after two seconds of playback instead of on start.

### 4.5.8 Getting videos legally

- **Never** download or re-host videos from TikTok, Instagram, YouTube or X. It breaks their terms and the
  creators' copyright, and it's the fastest way to get your app pulled from the stores.
- To **seed a brand-new app** (so the Shorts tab isn't empty on day one), use stock libraries that allow it:
  **Pexels** (free API key, ask for portrait videos, credit the creator), **Mixkit** (what the mock uses) or
  **Pixabay**. Read each licence. Write a one-off seed script that downloads a few dozen clips, runs them
  through the same worker, and posts them from a "C-Orb Picks" account.
- The real fuel is **your users' uploads**. Rewards (Stage 9) already pays per post; Shorts are the obvious
  thing to reward.
- Every upload needs **moderation** before you grow: at minimum a Report button (posts already have one)
  and an admin list of reported posts. Automated video moderation services come in Stage 11.

✅ **Done when:** with `feed` live, posting a phone video shows nothing at first (it's processing), appears in
the Shorts tab within a minute or two, starts playing instantly from R2, views go up once per person per day,
and a 2-minute or 300 MB video is rejected with a clear message.

---

## Stage 5: Marketplace

**Goal:** everything in SCREENS.md §4.8–4.11. Live flags: `market,seller`.

**New tables:** `products`, `product_images`, `categories`, `cart_items`, `orders`, `order_items`, `reviews`,
`addresses`, `market_profiles`, `listing_events` (for insights), `wishlist_items`. See [schema](#database-schema).

**Concepts you'll learn here:**

1. **Money:** use `decimal` with `[Precision(18, 2)]`. Never `double`. Paystack talks in **kobo**
   (`amount * 100` as a whole number), so convert at the edge.
2. **Database transactions:** placing an order must *all* succeed or *all* fail:

   ```csharp
   await using var tx = await db.Database.BeginTransactionAsync();
   // 1. reserve stock atomically: only succeeds if enough is left
   foreach (var item in cart)
   {
       var updated = await db.Products
           .Where(p => p.Id == item.ProductId && p.Stock >= item.Quantity)
           .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - item.Quantity));
       if (updated == 0) return Problem($"{item.Title} is out of stock", statusCode: 409);
   }
   // 2. create order + order_items (copy the price! prices change later)
   // 3. clear cart
   await db.SaveChangesAsync();
   await tx.CommitAsync();   // if anything threw before this line, everything rolls back
   ```

3. **Snapshotting:** `order_items.unit_price` and `title` are **copied** at purchase time.
4. **Ownership checks:** every seller endpoint filters by `SellerId == User.GetUserId()`. Never trust an id
   from the client alone (look up "IDOR" in the glossary).
5. **Insights:** insert a row into `listing_events(listing_id, type: view|save|share, at)` and aggregate with
   `GroupBy` for the last 7 days. At scale this moves to an analytics store, but Postgres is fine for a long
   time.
6. **Order status machine:** `pending_payment → paid → shipped → delivered (PIN confirmed) → completed`,
   plus `cancelled/refunded`. Store it as a string enum; only allow legal transitions.

✅ **Done when:** a buyer can browse → add to cart → check out (Pay Online can stay mocked until Stage 8), the
seller sees the order in Sales Orders, can mark listings sold/pending, and reviews show on product pages.

---

## Stage 6: Real-time chat with SignalR

**Goal:** messages appear instantly, typing indicator, read ticks, push notification when the app is closed.
Live flag: `chat`.

**Tables:** `conversations(id, created_at, last_message_at)`, `conversation_members(conversation_id,
user_id, last_read_at)`, `messages(id, conversation_id, sender_id, body, created_at)` with index
`(conversation_id, created_at DESC)`.

**Unread counts:** `unreadCount` in `GET /conversations` is the number of messages from the other
person newer than your `last_read_at`. The app calls `POST /conversations/{id}/read` when a chat opens,
which clears the badge on Home:

```csharp
// Features/Chat/ConversationsController.cs
[HttpPost("{id:guid}/read")]
public async Task<IActionResult> MarkRead(Guid id)
{
    var me = User.GetUserId();
    var updated = await db.ConversationMembers
        .Where(m => m.ConversationId == id && m.UserId == me)   // only your own membership row
        .ExecuteUpdateAsync(s => s.SetProperty(m => m.LastReadAt, DateTime.UtcNow));
    return updated == 0 ? NotFound() : NoContent();
}
```

`ExecuteUpdateAsync` writes straight to the database in one `UPDATE` without loading the row first.
Later, the SignalR hub can broadcast a `read` event so the sender's ticks turn blue.

**Pattern:** the app keeps *sending* via REST (`POST /conversations/{id}/messages`, already wired) and
*receives* via SignalR. Simpler to secure and retry, and the REST endpoint broadcasts:

```csharp
// Program.cs
builder.Services.AddSignalR();
app.MapHub<ChatHub>("/hubs/chat");

// Features/Chat/ChatHub.cs
[Authorize]
public class ChatHub(AppDbContext db) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var me = Context.User!.GetUserId();
        await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{me}");       // personal channel
        var ids = await db.ConversationMembers.Where(m => m.UserId == me).Select(m => m.ConversationId).ToListAsync();
        foreach (var id in ids) await Groups.AddToGroupAsync(Context.ConnectionId, $"conv:{id}");
        await base.OnConnectedAsync();
    }

    public Task Typing(Guid conversationId) =>
        Clients.OthersInGroup($"conv:{conversationId}").SendAsync("typing", new { conversationId, userId = Context.User!.GetUserId() });
}

// MessagesController.Send(...) after saving:
await hub.Clients.Group($"conv:{conversationId}").SendAsync("message", dto);   // hub = IHubContext<ChatHub>
```

**Client** (`npm i @microsoft/signalr`), e.g. a `useChatSocket()` hook used in the DM screen:

```ts
import * as signalR from '@microsoft/signalr';
import { API_URL, tokenStore } from '@/lib/api/client';

const connection = new signalR.HubConnectionBuilder()
  .withUrl(`${API_URL}/hubs/chat`, { accessTokenFactory: () => tokenStore.get() ?? '' })
  .withAutomaticReconnect()
  .build();

connection.on('message', (msg: Message) => {
  queryClient.setQueryData(['messages', msg.conversationId], (old?: { items: Message[] }) => ({
    items: [...(old?.items ?? []), msg],
    nextCursor: null,
  }));
});
await connection.start();
```

**Push notifications:** the app gets an Expo push token (`expo-notifications`) and sends it to
`POST /devices`. When a message arrives for someone with no open connection, call Expo's push API
(`POST https://exp.host/--/api/v2/push/send` with `{ to, title, body, data }`) from a background job.

**Scaling SignalR later:** with 2+ API servers, add the Redis backplane
(`builder.Services.AddSignalR().AddStackExchangeRedis(redisConn)`) or move to Azure SignalR Service.

✅ **Done when:** two simulators chatting see each other's messages instantly, "typing…" shows, and a closed
app receives a push.

---

## Stage 7: Caching & performance

**Goal:** fewer DB round-trips, faster screens. Measure first (Stage 10's logging/metrics help), then cache.

1. **HybridCache:** one API for in-memory (L1) + Redis (L2), with protection against "stampedes" (100
   requests for the same missing key only hit the DB once).

   ```csharp
   // Program.cs
   builder.Services.AddHybridCache();                                        // L1 only
   builder.Services.AddStackExchangeRedisCache(o => o.Configuration = builder.Configuration["Redis"]); // adds L2 (Upstash)

   // anywhere
   public class TrendingService(HybridCache cache, AppDbContext db)
   {
       public ValueTask<List<TrendingTopicDto>> GetAsync(CancellationToken ct) =>
           cache.GetOrCreateAsync("trending:v1", async token =>
               await db.Trending.OrderByDescending(t => t.Score).Take(10)
                   .Select(t => new TrendingTopicDto(t.Id.ToString(), t.Title, t.Subtitle, t.ThumbnailUrl))
                   .ToListAsync(token),
               new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(5) },
               tags: ["trending"],
               cancellationToken: ct);
   }
   // invalidate: await cache.RemoveByTagAsync("trending");
   ```

   **Good to cache:** trending, product pages, public profiles, bank list, badge definitions, the topic list,
   and each user's ranked For You list (already cached since Stage 3.5; Redis makes it survive restarts and
   shared between servers). **Don't cache:** wallet balances, anything money-related, per-user private data without the
   user id in the key.
2. **Output caching** for fully public GET endpoints: `builder.Services.AddOutputCache()`,
   `app.UseOutputCache()`, `[OutputCache(Duration = 60)]`.
3. **Query hygiene:** `AsNoTracking()` for reads; project with `.Select(...)` instead of loading whole
   entities; avoid N+1 (a query inside a loop); add indexes for every `WHERE`/`ORDER BY` you use; check slow
   queries with `EXPLAIN ANALYZE` in Neon's SQL editor.
4. **Connection pooling:** always use Neon's `-pooler` host from the app.
5. **Uploads straight to R2:** you already do this for videos (Stage 4.5). Do the same for images: replace
   "app → API → R2" with a **presigned URL** from `POST /media/uploads`. Saves your server's bandwidth and CPU.
   Also move Shorts view counts to Redis (`INCR`, flushed to Postgres every minute).
6. **Compression:** `builder.Services.AddResponseCompression()` + `app.UseResponseCompression()`.

✅ **Done when:** the feed's p95 response time is under ~200 ms on warm cache and your top 5 queries all
use indexes.

---

## Stage 8: Wallet & payments (Paystack)

**The hardest stage: real money.** Go slowly, test in Paystack **test mode** only, and get it reviewed.

> ⚖️ **Regulation (Nigeria):** holding user money in a wallet is regulated by the CBN. Don't build a
> stored-value wallet on your own licence. Use a licensed partner (Paystack's Dedicated Virtual Accounts +
> Transfers, or a BaaS provider) and take legal advice before launch. KYC (BVN/NIN) limits may apply.

**Core idea: a ledger, not a number.** Never just do `balance += amount`. Record every movement as an
immutable row; the balance is the sum (cached on the wallet row for speed).

```
wallets(id, user_id UNIQUE, balance numeric(18,2), currency, pin_hash, created_at)
ledger_entries(id, wallet_id, amount numeric(18,2) /* +credit −debit */, type, reference UNIQUE,
               counterparty, description, balance_after, created_at)
payment_events(id, provider, event, reference UNIQUE, payload jsonb, processed_at)   -- webhook log
```

| Feature (screen) | Paystack product | Flow |
| --- | --- | --- |
| Add money by card (s50–s51) / Pay Online (s39) | **Transaction Initialize** | API calls `POST https://api.paystack.co/transaction/initialize {email, amount (kobo), reference}` → returns `authorization_url` → app opens it → user pays on Paystack → **webhook** `charge.success` → credit wallet / mark order paid |
| Add money by bank transfer (s49) | **Dedicated Virtual Accounts** | Create one per user (needs Paystack approval + customer validation); incoming transfers arrive as webhooks |
| Send money (s53–s55) | **Transfers API** | `GET /bank` (list, cache 24h) → `GET /bank/resolve?account_number&bank_code` (name) → create transfer recipient → `POST /transfer` → webhook `transfer.success/failed` |
| Pay from wallet at checkout (s38) | Internal ledger | Debit buyer → hold in **escrow** → release to seller when buyer confirms delivery PIN |

**Webhook (the source of truth):**

```csharp
[ApiController]
[Route("api/v1/webhooks/paystack")]
public class PaystackWebhookController(AppDbContext db, IConfiguration config) : ControllerBase
{
    [HttpPost, AllowAnonymous]
    public async Task<IActionResult> Receive()
    {
        using var reader = new StreamReader(Request.Body);
        var body = await reader.ReadToEndAsync();

        // 1. Verify it's really Paystack: HMAC-SHA512 of the raw body with your secret key
        var expected = Convert.ToHexStringLower(HMACSHA512.HashData(
            Encoding.UTF8.GetBytes(config["Paystack:SecretKey"]!), Encoding.UTF8.GetBytes(body)));
        var given = Request.Headers["x-paystack-signature"].ToString();
        if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(given)))
            return Unauthorized();

        var evt = JsonSerializer.Deserialize<PaystackEvent>(body, JsonSerializerOptions.Web)!;

        // 2. Idempotency: Paystack may send the same event more than once
        if (await db.PaymentEvents.AnyAsync(e => e.Reference == evt.Data.Reference && e.Event == evt.Event))
            return Ok();

        // 3. Re-verify with Paystack's API (GET /transaction/verify/{reference}) before crediting anything,
        //    then in ONE transaction: insert payment_event + ledger_entry, update wallet balance / order status.
        return Ok();
    }
}
public record PaystackEvent(string Event, PaystackData Data);
public record PaystackData(string Reference, long Amount, string Status);
```

**Atomic debit (no overdrafts, even with two taps at once):**

```csharp
var debited = await db.Wallets
    .Where(w => w.UserId == me && w.Balance >= amount)
    .ExecuteUpdateAsync(s => s.SetProperty(w => w.Balance, w => w.Balance - amount));
if (debited == 0) return Problem("Insufficient balance", statusCode: 400);
```

**Transaction PIN:** 4 digits, hashed with `PasswordHasher<AppUser>` (never stored plain), 5 wrong attempts →
lock transfers for 30 minutes. Require the PIN for every outgoing transfer.

**Reconciliation job (daily):** compare your ledger with Paystack's transaction list; alert on mismatches.

✅ **Done when:** in test mode you can fund the wallet by card, pay for an order from the wallet, send a
transfer with PIN, replaying the same webhook twice doesn't double-credit, and the ledger always sums to the
wallet balance.

---

## Stage 9: Rewards, social login, 2FA, background jobs

**Background jobs with Hangfire** (`Hangfire.AspNetCore` + `Hangfire.PostgreSql`): retries, schedules and a
dashboard at `/hangfire` (protect it!). Use it for: points calculation, notification fan-out, push sending,
story cleanup, reconciliation, emails, and **video processing**: replace Stage 4.5's `VideoQueue` with
`BackgroundJob.Enqueue<VideoProcessor>(v => v.ProcessAsync(mediaId, CancellationToken.None))` so a failed
video retries automatically and a restart never loses a job.

**Points engine** (rules from s67): an append-only `point_events(user_id, type, points, source_id, created_at)`
table, unique on `(user_id, type, source_id)` so liking the same post twice can't earn twice. Enqueue a job
on post (+5), like (+1), comment (+1), signup (+1); the job inserts the event and bumps `users.points`, then
checks rank thresholds (100 / 350 / 700 / 1400) and sends a "Badge Upgraded" notification. Monetisation
eligibility (≥200 followers, ≥50 points, ≥2,000 engagements) is a nightly job.

**Google / Apple / Facebook login:** the app gets an **ID token** from the provider (`expo-auth-session`,
`expo-apple-authentication`), sends it to `POST /auth/external/{provider}`; the API **verifies the token
signature** (`Google.Apis.Auth` → `GoogleJsonWebSignature.ValidateAsync`; Apple: validate against Apple's
public keys), finds or creates the user, links it in `AspNetUserLogins`, and returns normal C-Orb tokens.

**Two-factor (TOTP):** Identity already supports authenticator apps
(`GetAuthenticatorKeyAsync`, `VerifyTwoFactorTokenAsync`). Add `.AddDefaultTokenProviders()` to the
`AddIdentityCore` call (and `builder.Services.AddDataProtection()`) to enable them. Show a QR code (`otpauth://` URI) in the app.

**SMS OTP:** Termii's API for phone login (`purpose: login`). Rate-limit hard: SMS costs money.

✅ **Done when:** points/ranks update after actions, Google/Apple login work on a real device, and 2FA can be
enabled/disabled from Edit Profile.

---

## Stage 10: Ship it

1. **Configuration:** everything secret comes from environment variables in production
   (`ConnectionStrings__Default`, `Jwt__Key`, `Paystack__SecretKey`, `Redis`, …; the double underscore maps
   to `:`). Use separate Neon branches/projects for `staging` and `production`.
2. **Dockerfile** (`server/Dockerfile`):

   ```dockerfile
   FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
   WORKDIR /src
   COPY . .
   RUN dotnet publish src/COrb.Api/COrb.Api.csproj -c Release -o /app

   FROM mcr.microsoft.com/dotnet/aspnet:10.0
   WORKDIR /app
   COPY --from=build /app .
   ENV ASPNETCORE_HTTP_PORTS=8080
   EXPOSE 8080
   ENTRYPOINT ["dotnet", "COrb.Api.dll"]
   ```

3. **CI** (`.github/workflows/api.yml`): on every push, `actions/setup-dotnet` (10.0.x) → `dotnet build` →
   `dotnet test`. On `main`, also build the Docker image and deploy.
4. **Migrations in production:** generate an idempotent SQL script (`dotnet ef migrations script
   --idempotent`) and apply it in CI *before* the new app version starts. Don't call `Migrate()` on startup
   when multiple instances run.
5. **Hosting:** start on Render's free Docker web service (it sleeps when idle, fine for testing). For real
   users move to an always-on plan, Azure Container Apps, Fly.io or a small Hetzner VPS. Put **Cloudflare** in
   front for DNS, HTTPS and caching.
6. **Observability:** Serilog (structured logs) + OpenTelemetry (traces/metrics) → Grafana Cloud free tier;
   Sentry for exceptions (server *and* app: `@sentry/react-native`); `app.MapHealthChecks("/health")` with a DB
   check for uptime monitors (UptimeRobot/Better Stack free).
7. **Backups:** Neon keeps point-in-time history (restore window depends on plan). Test a restore once.
8. **App side:** build with **EAS Build**, ship JS fixes with **EAS Update**, set `EXPO_PUBLIC_API_URL` per
   build profile in `eas.json`.

✅ **Done when:** pushing to `main` runs tests and deploys automatically, the production app talks to the
production API over HTTPS, and you get an alert when the API is down.

---

## Stage 11: Scaling toward Facebook-size

Facebook is thousands of engineers and many data centres. You don't need that on day one, but the
**architecture choices above already point that way.** Add each piece *when a metric tells you to*, not
before.

| Symptom / trigger | What to add | Notes |
| --- | --- | --- |
| API CPU high, many concurrent users | **Run more API instances** behind a load balancer | Already stateless. Add Redis backplane for SignalR |
| DB CPU high from reads | **Read replicas** (Neon supports them) + route read-only queries there | Second `DbContext` with the replica connection string |
| Same data fetched constantly | More **HybridCache/Redis**, CDN for public GETs | Cache invalidation via tags |
| Slow/expensive side effects in requests (notifications, points, emails) | **Message queue** (RabbitMQ / Azure Service Bus / Kafka) + **outbox pattern** | Request writes "event" rows in the same transaction; a worker publishes them |
| Feed queries slow with millions of follows | **Fan-out on write**: precompute each user's feed into a `feed_items` table/Redis list when someone posts; **fan-out on read** for celebrities with huge follower counts (hybrid) | This is how Twitter/Instagram-style feeds scale |
| "For You" quality | Log views/skips/likes as events; replace Stage 3.5's formula with **collaborative filtering** or **embeddings**, precomputed by a background ranking service | Same endpoint, smarter `ForYouRanker` |
| Affinity updates slow down likes | Publish "liked/commented/shared" events to a **queue**; a worker calls `AffinityService` | Like button returns instantly |
| Search slow / needs typo tolerance | **Meilisearch / Typesense / OpenSearch**, synced from Postgres via events | |
| Huge tables (messages, notifications, events) | **Partition by time** (Postgres declarative partitioning), archive old partitions | |
| One DB can't hold it all | **Shard** by user id (Citus) or split databases per domain (chat DB, market DB) | Last resort |
| Shorts / video | Swap Stage 4.5's FFmpeg worker for **Cloudflare Stream / Mux** (adaptive HLS, global delivery); rank Shorts with watch time and replays | Never stream video through your API. The app already plays HLS |
| Multiple teams on one codebase | Extract the busiest modules (chat, media, notifications) into **separate services** | The feature folders make this a copy-out, not a rewrite |
| Abuse, spam, illegal content | Rate limits per user, device fingerprinting, content moderation API (image/text), report flows, audit logs | Required before growth |
| Users across regions | Multi-region read replicas + CDN; keep writes in one primary region | |
| Privacy & compliance | NDPR/NDPA (Nigeria), GDPR if EU users: data export/delete, consent, retention | |

**Numbers to watch** (put them on a dashboard in Stage 10): p95 latency per endpoint, error rate, DB CPU and
connections, cache hit rate, queue length, WebSocket connections, cost per 1,000 active users.

---

## API contract

All routes are prefixed with `/api/v1`. 🔒 = requires `Authorization: Bearer`. The **Feature** column is the
`EXPO_PUBLIC_LIVE` flag; the TypeScript response types live in `client/lib/api/types.ts`.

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

## Database schema

`snake_case` names are what you'll see in Postgres (add the `EFCore.NamingConventions` package and
`.UseSnakeCaseNamingConvention()` to get them). PK = primary key, FK = foreign key.

| Table | Columns (key ones) | Indexes / notes |
| --- | --- | --- |
| `users` (Identity `AspNetUsers`) | id PK, email, user_name, password_hash, display_name, avatar_url, cover_url, bio, location, website, is_verified, followers_count, following_count, points, needs_onboarding, created_at | unique email, unique user_name, trigram on display_name |
| `refresh_tokens` | id, user_id FK, token_hash, expires_at, revoked_at | index token_hash |
| `otp_codes` | id, destination, purpose, code_hash, attempts, expires_at, used_at | index (destination, purpose) |
| `follows` | follower_id, followee_id, created_at | PK (follower, followee); index followee_id |
| `posts` | id, author_id FK, caption, location, likes_count, comments_count, search_vector, created_at | (author_id, created_at), created_at, GIN search_vector |
| `post_media` | id, post_id FK NULL, owner_id, url, type, width, height, position, storage_key, thumbnail_url, duration_sec, status | post_id, (status) |
| `post_views` | **PK (post_id, user_id, day)** | (one row = one counted view) |
| `post_likes` | post_id, user_id, created_at | PK (post, user) |
| `post_mentions` | post_id, user_id | PK (post, user). People tagged in a post ("Tag People") |
| `topics` | id (int), name, slug, emoji, sort_order | unique slug; seeded by migration |
| `post_topics` | post_id, topic_id | PK (post, topic); index topic_id. Max 3 per post |
| `user_topic_scores` | user_id, topic_id, score, picked, updated_at | PK (user, topic). Interest/affinity scores |
| `comments` | id, post_id FK, parent_id FK NULL, author_id, body, likes_count, replies_count, created_at | (post_id, parent_id, created_at) |
| `comment_likes` | comment_id, user_id | PK |
| `stories` | id, author_id, media_url, caption, created_at, expires_at | (author_id, expires_at) |
| `notifications` | id, user_id, type, actor_id NULL, title, body, thumbnail_url, read_at, created_at | (user_id, created_at DESC) |
| `devices` | id, user_id, expo_push_token, platform, last_seen_at | unique token |
| `conversations` | id, created_at, last_message_at | |
| `conversation_members` | conversation_id, user_id, last_read_at | PK; index user_id |
| `messages` | id, conversation_id, sender_id, body, created_at | (conversation_id, created_at DESC); partition by month later |
| `categories` | id, name, slug | unique slug |
| `products` | id, seller_id, category_id, title, description, price, old_price, currency, stock, status, rating, reviews_count, promo_label, created_at | (seller_id, status), (category_id, created_at), FTS on title |
| `product_images` | id, product_id, url, position | |
| `wishlist_items` | user_id, product_id, created_at | PK |
| `cart_items` | id, user_id, product_id, quantity | unique (user, product) |
| `addresses` | id, user_id, label, line1, city, state, phone, is_default | |
| `orders` | id, number, buyer_id, seller_id, status, payment_method, sub_total, delivery_fee, service_fee, total, delivery_address, pickup_address, contact_phone, note, delivery_pin_hash, expected_delivery, created_at | (buyer_id, status), (seller_id, status), unique number |
| `order_items` | id, order_id, product_id, title, unit_price, quantity | |
| `reviews` | id, product_id, seller_id, author_id, order_id, rating, body, created_at | one review per order item |
| `market_profiles` | user_id PK, business_name, slogan, bio, location | |
| `listing_events` | id, listing_id, type, user_id NULL, created_at | (listing_id, created_at) |
| `wallets` | id, user_id unique, balance, currency, pin_hash, pin_failed_attempts, pin_locked_until | |
| `ledger_entries` | id, wallet_id, amount, type, reference unique, counterparty, description, balance_after, created_at | (wallet_id, created_at DESC) |
| `payment_events` | id, provider, event, reference, payload jsonb, processed_at | unique (provider, event, reference) |
| `transfer_recipients` | id, user_id, bank_code, account_number, account_name, paystack_recipient_code | |
| `point_events` | id, user_id, type, points, source_id, created_at | unique (user_id, type, source_id) |
| `trending_topics` | id, title, subtitle, thumbnail_url, score, updated_at | score |

---

## Security checklist

- [ ] Secrets only in user-secrets (dev) / environment variables (prod). Never in git.
- [ ] HTTPS everywhere in production; HSTS on.
- [ ] Passwords hashed by Identity; lockout after 5 failures; rate limits on auth, OTP, PIN, search.
- [ ] Short-lived JWTs + rotating, hashed refresh tokens; revoke on logout/password change.
- [ ] Every query that touches user-owned data filters by the **logged-in user id** (prevents IDOR).
- [ ] Validate all input (lengths, enums, amounts > 0); limit upload size and file types.
- [ ] Money: decimals, DB transactions, idempotency keys, webhook signature check, re-verify with Paystack.
- [ ] Never log tokens, passwords, OTPs (except the dev-only OTP log), card data or PINs.
- [ ] CORS only allows your own web origins.
- [ ] Dependencies updated (`dotnet list package --vulnerable`).
- [ ] Backups tested; admin dashboards (Hangfire) behind auth.

---

## Free now, paid later: cost plan

| Phase | Users | Stack | Rough monthly cost |
| --- | --- | --- | --- |
| Build (now) | You + testers | Neon free · Render free · Upstash free · R2 free · Resend free · Paystack test mode | **$0** |
| Soft launch | < 1k | Always-on API instance (~$7–25) · Neon Launch (~$19) · custom domain · Termii SMS credits | **~$30–60 + SMS** |
| Growth | 10k–100k | 2–3 API instances · bigger Neon compute + read replica · Upstash pay-as-you-go · R2 beyond 10 GB · Sentry/Grafana paid tiers | **~$150–600** |
| Scale | 1M+ | Kubernetes/Container Apps autoscaling · managed Redis · queue · search cluster · video pipeline | Grows with usage; optimise cost per active user |

Paystack fees are per transaction (a percentage plus a fixed fee, capped) and apply in every phase.

---

## Glossary

| Term | Meaning |
| --- | --- |
| **API / endpoint** | A URL the app calls, e.g. `GET /api/v1/feed` |
| **Controller** | A C# class whose methods handle endpoints (`[HttpGet("feed")]`) |
| **DTO** | "Data Transfer Object": the exact JSON shape sent to/from the app (a `record`). Keep it separate from entities |
| **Entity** | A C# class that maps to a database table |
| **DbContext** | EF Core's gateway to the database; one per request |
| **Migration** | A versioned, generated script that changes the DB schema |
| **LINQ** | C# query syntax (`Where`, `Select`, `OrderBy`) that EF Core turns into SQL |
| **Dependency injection (DI)** | The framework creates your services and passes them into constructors |
| **Middleware** | Code that runs on every request in order (CORS, auth, rate limiting…) |
| **JWT** | A signed token proving who the user is; the API verifies it without a DB lookup |
| **Claim** | A fact inside a JWT, e.g. `sub` = user id |
| **Cursor pagination** | "Give me items after X" instead of "page 7": fast and stable |
| **Index** | A DB structure that makes lookups by certain columns fast |
| **Transaction** | A group of DB changes that all succeed or all roll back |
| **Idempotent** | Doing it twice has the same effect as once (vital for payments/webhooks) |
| **IDOR** | Insecure Direct Object Reference: user A reads user B's data by changing an id |
| **Webhook** | The payment provider calling *your* API to tell you something happened |
| **Cache / TTL** | A fast copy of data; TTL = how long before it's considered stale |
| **SignalR hub** | A server class clients connect to over WebSockets for real-time messages |
| **Backplane** | Shared channel (Redis) so multiple API servers can broadcast to each other's clients |
| **Outbox pattern** | Save "events to publish" in the same DB transaction, publish them afterwards reliably |
| **Affinity score** | A number for "how much does this user like this topic?", raised by picks, likes, comments, shares |
| **Cold start** | A new user (or post) with no history yet; we fall back to what's popular |
| **Fan-out** | Copying a new post into every follower's feed (on write) vs. assembling feeds when read |
| **Presigned URL** | A storage link with a signature that lets whoever holds it upload (or download) one file for a few minutes, without your secret key |
| **Transcoding** | Re-encoding a video into another format/size, e.g. a phone's 4K HEVC clip into a 720p H.264 MP4 |
| **Faststart** | Putting an MP4's index at the start of the file so playback begins before the whole file has downloaded |
| **HLS** | HTTP Live Streaming: video cut into small chunks at several qualities; the player switches quality to match the connection |
| **Poster frame** | A still image from the video, shown before it plays and in grids |
| **BackgroundService** | A class ASP.NET Core runs alongside your API for long-running work (like the video worker) |

---

## Learning resources

- Microsoft Learn: **C# for Beginners**, **Create web APIs with ASP.NET Core**, **EF Core getting started**
  (all free): <https://learn.microsoft.com/dotnet/>
- ASP.NET Core docs: authentication/JWT, rate limiting, SignalR, HybridCache, output caching
- Npgsql EF Core provider docs: full-text search, arrays, JSON, row versioning: <https://www.npgsql.org/efcore/>
- Neon docs: connection pooling, branching, .NET guide: <https://neon.com/docs>
- Paystack docs: transactions, webhooks, transfers, dedicated virtual accounts: <https://paystack.com/docs>
- Cloudflare R2 with the AWS SDK for .NET: <https://developers.cloudflare.com/r2/>
- Expo: push notifications, SecureStore, EAS Build/Update, `expo-video`: <https://docs.expo.dev>
- Video: FFmpeg docs <https://ffmpeg.org/documentation.html>, FFMpegCore <https://github.com/rosenbjerg/FFMpegCore>,
  R2 presigned URLs <https://developers.cloudflare.com/r2/api/s3/presigned-urls/>, Cloudflare Stream
  <https://developers.cloudflare.com/stream/>
- Book: *Designing Data-Intensive Applications* (Kleppmann), the best single book on building systems that
  scale. Read it during Stages 7–11.
