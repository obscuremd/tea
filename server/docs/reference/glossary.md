# Glossary

Every technical word in this guide, in plain English, in alphabetical order. The **Learn more** column points
to where the guide explains it properly.

Use **⌘ Cmd + F** to find a word.

| Word | Plain meaning | Learn more |
| --- | --- | --- |
| **Access token** | A short-lived (15-minute) JWT the app sends with every request to prove who's logged in | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Action** | A method in a controller that answers one kind of request | [Stage 1 §1.3](../05-stage-1-hello-api.md#13-your-first-controller-the-search-screen) |
| **Affinity score** | A number for "how much does this user like this topic?", raised by picks, likes, comments and shares | [Stage 3.5](../08-stage-3.5-for-you-feed.md#352-how-it-works) |
| **API** | The "menu" of requests a server accepts and what it sends back for each | [Chapter 1](../01-the-big-picture.md#api) |
| **API contract** | The exact agreement between app and server on URLs and JSON shapes. In C-Orb: `client/lib/api/types.ts` | [API contract](api-contract.md) |
| **Argument** | A value you pass to a method when calling it: in `LikesLabel(42)`, `42` | [Chapter 3 §9](../03-csharp-from-zero.md#9-methods) |
| **async / await** | A way of writing code that waits for slow things (database, network) without blocking everything else | [Chapter 3 §20](../03-csharp-from-zero.md#20-async-and-await) |
| **Attribute** | A label in `[square brackets]` on code that a framework reads, e.g. `[HttpGet("trending")]` | [Chapter 3 §21](../03-csharp-from-zero.md#21-attributes) |
| **Authentication** | Proving who you are (logging in) | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Authorization** | Deciding what you're allowed to do | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Backend** | The part of a system that runs on servers, out of sight: your C# API and the database | [Chapter 1](../01-the-big-picture.md) |
| **Backplane** | A shared channel (e.g. Redis) that lets several servers pass real-time messages to each other's connected users | [Stage 6 §6.7](../12-stage-6-realtime-chat.md#67-scaling-signalr-later) |
| **BackgroundService** | A class ASP.NET Core runs alongside your API for long-running background work | [Stage 3.5 §3.5.7](../08-stage-3.5-for-you-feed.md#357-nightly-fade-a-background-job) |
| **Bearer token** | A token sent in the header `Authorization: Bearer <token>`: "whoever bears (carries) this is allowed" | [Stage 3](../07-stage-3-accounts-and-login.md) |
| **Branch (Neon)** | An instant, free copy of a Neon database, for experimenting safely | [Stage 0, step 4](../04-stage-0-setup.md#step-4-create-your-free-database-on-neon) |
| **Bucket** | A named container for files in object storage like R2 | [Stage 4 §4.7](../09-stage-4-social.md#47-files-in-the-cloud-cloudflare-r2) |
| **Build / compile** | Checking your code for mistakes and turning it into a form the computer can run | [Chapter 3 §1](../03-csharp-from-zero.md#1-set-up-a-playground) |
| **Cache** | A fast short-term copy of an answer, so you don't have to work it out again | [Stage 7](../13-stage-7-caching.md) |
| **Cache invalidation** | Throwing away a cached copy early because the real data changed | [Stage 7 §7.2](../13-stage-7-caching.md#72-caching-with-hybridcache) |
| **CDN** | Content Delivery Network: copies of your files in data centres worldwide, so users download from nearby | [Stage 4 §4.7](../09-stage-4-social.md#47-files-in-the-cloud-cloudflare-r2) |
| **CI (continuous integration)** | A computer in the cloud that builds and tests your code every time you push | [Stage 10 §10.3](../16-stage-10-ship-it.md#103-ci-tests-on-every-push) |
| **Claim** | A fact inside a token, e.g. `sub` = the user's ID | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Class** | A blueprint for objects: what they have (properties) and do (methods) | [Chapter 3 §10](../03-csharp-from-zero.md#10-classes-and-objects) |
| **Client** | The program that asks: here, the C-Orb app | [Chapter 1](../01-the-big-picture.md#client-and-server) |
| **Codec** | How video or audio is compressed (H.264, HEVC, AAC) | [Stage 4.5 §4.5.1](../10-stage-4.5-shorts.md#451-video-in-five-minutes) |
| **Cold start** | A new user (or post) with no history yet; C-Orb falls back to what's popular | [Stage 3.5](../08-stage-3.5-for-you-feed.md#352-how-it-works) |
| **Collection expression** | A short way to write a list's contents: `["food", "lagos"]`; `[]` is empty | [Chapter 3 §7](../03-csharp-from-zero.md#7-collections) |
| **Column** | One kind of information in a table, with a fixed type (e.g. `Caption`) | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Commit (Git)** | A save point of your whole project | [Stage 0, step 3](../04-stage-0-setup.md#step-3-git-and-github) |
| **Composite key** | A primary key made of several columns together, e.g. `(PostId, UserId)` for likes | [Stage 2 §2.6](../06-stage-2-database-and-feed.md#26-the-dbcontext) |
| **Connection pooling** | Keeping database connections open and lending them out, instead of opening a new one each time | [Stage 2](../06-stage-2-database-and-feed.md#pooled-or-direct) |
| **Connection string** | One line of text telling a program where a database is and how to log in. .NET needs the key-value format | [Stage 2](../06-stage-2-database-and-feed.md#connection-strings) |
| **Constructor** | Code that runs when an object is created, to set it up | [Chapter 3 §10](../03-csharp-from-zero.md#10-classes-and-objects) |
| **Container / image (Docker)** | Your program packed with everything it needs, so it runs the same anywhere | [Stage 10 §10.2](../16-stage-10-ship-it.md#102-docker-packing-your-server-in-a-box) |
| **Controller** | A class whose methods handle a group of related requests | [Stage 1 §1.3](../05-stage-1-hello-api.md#13-your-first-controller-the-search-screen) |
| **CORS** | A browser safety rule: web pages may only call other origins if those servers allow it | [Stage 1 §1.2](../05-stage-1-hello-api.md#12-programcs-starting-the-server) |
| **Cursor pagination** | "Give me the items after this bookmark" instead of "give me page 7": fast and stable on a live feed | [Stage 2 §2.12](../06-stage-2-database-and-feed.md#212-the-feed-controller) |
| **Database** | A program that stores data safely and finds it fast. C-Orb uses PostgreSQL | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **DbContext** | EF Core's gateway to the database, and its "shopping basket" of changes; one per request | [Stage 2 §2.6](../06-stage-2-database-and-feed.md#26-the-dbcontext) |
| **DbSet** | One table, as seen from C#: `db.Posts` | [Stage 2 §2.6](../06-stage-2-database-and-feed.md#26-the-dbcontext) |
| **Denormalised counter** | A count stored in a row (like `LikesCount`) so it doesn't have to be counted every time | [Stage 2 §2.5](../06-stage-2-database-and-feed.md#25-entities-tables-written-as-c-classes) |
| **Dependency injection (DI)** | Classes list what they need in their constructor, and the framework provides it | [Chapter 3 §22](../03-csharp-from-zero.md#22-dependency-injection) |
| **DTO** | Data Transfer Object: a record shaped exactly like the JSON sent to or from the app | [Chapter 3 §11](../03-csharp-from-zero.md#11-records) |
| **EF Core** | Entity Framework Core: the ORM that lets you use the database through C# | [Stage 2 §2.2](../06-stage-2-database-and-feed.md#22-install-the-packages) |
| **Endpoint** | One URL + HTTP method the server answers, e.g. `GET /api/v1/feed` | [Chapter 1](../01-the-big-picture.md#api) |
| **Entity** | A C# class that maps to a database table | [Stage 2 §2.5](../06-stage-2-database-and-feed.md#25-entities-tables-written-as-c-classes) |
| **Enum** | A type with a fixed list of named values, like `MediaStatus.Ready` | [Stage 4.5 §4.5.4](../10-stage-4.5-shorts.md#454-data-changes) |
| **Environment (Development / Production)** | Which situation the server is running in; some features only run in Development | [Stage 1 §1.2](../05-stage-1-hello-api.md#the-middleware-half) |
| **Environment variable** | A named setting programs can read, like `PATH` or `Jwt__Key` | [Chapter 2 §6](../02-terminal-survival-guide.md#6-environment-variables) |
| **Escrow** | Money held by a trusted middle party until both sides have done their part | [Stage 8 §8.2](../14-stage-8-wallet-payments.md#82-how-each-feature-uses-paystack) |
| **Exception** | What happens when code hits a problem it can't continue from; caught with `try`/`catch` | [Chapter 3 §19](../03-csharp-from-zero.md#19-exceptions) |
| **Extension method** | A method added to an existing type from outside it, using `this` on the first parameter | [Chapter 3 §23](../03-csharp-from-zero.md#23-extension-methods) |
| **Fan-out** | Copying a new post into every follower's feed when it's posted (on write), vs assembling feeds when read | [Stage 11](../17-stage-11-scaling.md#112-what-to-add-and-when) |
| **Faststart** | An MP4 with its index at the start, so playback begins before the whole file downloads | [Stage 4.5 §4.5.1](../10-stage-4.5-shorts.md#451-video-in-five-minutes) |
| **Foreign key** | A column holding another table's primary key, linking the two (e.g. `Posts.AuthorId`) | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Full-text search** | Searching text by word roots, ignoring filler words, with a special index | [Stage 4 §4.6](../09-stage-4-social.md#46-real-search) |
| **Generic `<T>`** | A type with a blank to fill in, like `List<T>` or `Page<T>` | [Chapter 3 §16](../03-csharp-from-zero.md#16-generics) |
| **Git / GitHub** | Version control (save points for your project) / a website that stores them online | [Stage 0, step 3](../04-stage-0-setup.md#step-3-git-and-github) |
| **Hangfire** | A background job system that stores jobs in your database, with retries and schedules | [Stage 9 §9.1](../15-stage-9-rewards-security.md#91-background-jobs-with-hangfire) |
| **Hash** | A one-way "blender" for text: same input gives the same output, but you can't get the input back | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Header** | A labelled note attached to an HTTP request or response, like `Authorization` | [Chapter 1](../01-the-big-picture.md#http-the-language-of-requests) |
| **HLS** | HTTP Live Streaming: video in small chunks at several qualities | [Stage 4.5 §4.5.1](../10-stage-4.5-shorts.md#451-video-in-five-minutes) |
| **HMAC** | A fingerprint of a message made with a shared secret; proves who sent it and that it wasn't changed | [Stage 8 §8.3](../14-stage-8-wallet-payments.md#83-webhooks-paystack-calls-you) |
| **Host / port** | Which computer / which program on it. Like a building and an apartment number | [Chapter 1](../01-the-big-picture.md#urls-the-address-of-everything) |
| **HTTP / HTTPS** | The format for web requests and responses / the encrypted version | [Chapter 1](../01-the-big-picture.md#http-the-language-of-requests) |
| **HTTP method** | The verb of a request: GET, POST, PUT, PATCH, DELETE | [Chapter 1](../01-the-big-picture.md#http-the-language-of-requests) |
| **HybridCache** | .NET's cache: in memory first, optionally backed by Redis | [Stage 3.5 §3.5.6](../08-stage-3.5-for-you-feed.md#356-the-ranker) |
| **Idempotent** | Doing it twice has the same effect as doing it once (vital for likes, payments, webhooks) | [Stage 8 §8.3](../14-stage-8-wallet-payments.md#83-webhooks-paystack-calls-you) |
| **Identity (ASP.NET Core)** | Microsoft's ready-made, secure user and password system | [Stage 3](../07-stage-3-accounts-and-login.md) |
| **IDOR** | Insecure Direct Object Reference: reading someone else's data by changing an ID in the URL | [Stage 5 §5.5](../11-stage-5-marketplace.md#55-ownership-checks-and-idor) |
| **Index (database)** | A sorted lookup structure that makes searching or sorting by a column fast | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Inheritance** | A class getting everything from a parent class (`: ControllerBase`) and adding its own | [Chapter 3 §14](../03-csharp-from-zero.md#14-inheritance) |
| **Interface** | A promise of which methods a class has, without saying how they work | [Chapter 3 §15](../03-csharp-from-zero.md#15-interfaces) |
| **JSON** | The text format data travels in: `{ "title": "Super Eagles" }` | [Chapter 1](../01-the-big-picture.md#json-how-data-travels) |
| **JWT** | JSON Web Token: a signed token with claims inside; anyone can read it, nobody can change it | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Join table** | A table linking two others in a many-to-many relationship (e.g. `PostLikes`) | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Lambda** | A tiny inline function: `p => p.LikesCount > 100` | [Chapter 3 §17](../03-csharp-from-zero.md#17-lambdas) |
| **Ledger** | A list of every money movement, never changed; the balance is the sum | [Stage 8 §8.1](../14-stage-8-wallet-payments.md#81-the-core-idea-a-ledger-not-a-number) |
| **LINQ** | C#'s question-asking methods (`Where`, `Select`, `OrderBy`) that EF Core turns into SQL | [Chapter 3 §18](../03-csharp-from-zero.md#18-linq) |
| **Load balancer** | Spreads requests across several copies of your server | [Stage 11](../17-stage-11-scaling.md#112-what-to-add-and-when) |
| **localhost** | A special name meaning "this same computer" | [Chapter 1](../01-the-big-picture.md#urls-the-address-of-everything) |
| **Middleware** | Steps every request passes through, in order (CORS, authentication…) | [Stage 1 §1.2](../05-stage-1-hello-api.md#the-middleware-half) |
| **Migration** | A versioned step that changes the database's shape, generated from your entities | [Stage 2 §2.7](../06-stage-2-database-and-feed.md#27-migrations-creating-the-tables) |
| **Mock data** | Fake data inside the app, used until a feature's real API is switched on | [Chapter 1 §4](../01-the-big-picture.md#4-how-the-c-orb-app-switches-from-fake-to-real-data) |
| **Model binding** | ASP.NET Core filling your action's parameters from the URL, query string or JSON body | [Stage 1 §1.3](../05-stage-1-hello-api.md#13-your-first-controller-the-search-screen) |
| **N+1 problem** | Running one query, then one more per result: slow | [Stage 7 §7.4](../13-stage-7-caching.md#74-query-hygiene) |
| **Namespace** | A "surname" for types, to avoid name clashes: `COrb.Api.Features.Search` | [Chapter 3 §12](../03-csharp-from-zero.md#12-namespaces-and-using) |
| **Navigation property** | A link from one entity to a related one (`post.Author`), which EF Core fills in | [Stage 2 §2.5](../06-stage-2-database-and-feed.md#25-entities-tables-written-as-c-classes) |
| **Neon** | A company that runs PostgreSQL databases for you | [Stage 0, step 4](../04-stage-0-setup.md#step-4-create-your-free-database-on-neon) |
| **NuGet package** | A library of ready-made .NET code, added with `dotnet add package` | [Chapter 2 §7](../02-terminal-survival-guide.md#7-three-kinds-of-install) |
| **null / nullable** | "Nothing here" / a type marked with `?` that's allowed to be null | [Chapter 3 §5](../03-csharp-from-zero.md#5-null) |
| **Object storage** | A service that stores files under keys in buckets (Cloudflare R2, Amazon S3) | [Stage 4 §4.7](../09-stage-4-social.md#47-files-in-the-cloud-cloudflare-r2) |
| **ORM** | Object-Relational Mapper: translates between C# objects and database tables | [Stage 2 §2.2](../06-stage-2-database-and-feed.md#22-install-the-packages) |
| **OTP** | One-Time Password: a 6-digit code sent by email or SMS | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Outbox pattern** | Save "events to publish" in the same transaction as the change, publish them afterwards | [Stage 11](../17-stage-11-scaling.md#112-what-to-add-and-when) |
| **p95** | 95% of requests are faster than this | [Stage 7 §7.1](../13-stage-7-caching.md#71-measuring-what-fast-means) |
| **PATH** | The list of folders the shell searches for commands | [Chapter 2](../02-terminal-survival-guide.md#the-path) |
| **Poster frame** | A still image from a video, shown before it plays | [Stage 4.5 §4.5.1](../10-stage-4.5-shorts.md#451-video-in-five-minutes) |
| **Presigned URL** | A storage link with a signature allowing one upload (or download) for a few minutes, without the secret key | [Stage 4.5 §4.5.5](../10-stage-4.5-shorts.md#455-presigned-upload-urls) |
| **Primary constructor** | Constructor parameters written right after the class name: `class FeedController(AppDbContext db)` | [Chapter 3 §10](../03-csharp-from-zero.md#10-classes-and-objects) |
| **Primary key** | The column(s) that uniquely identify each row | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Problem details** | The standard JSON shape for errors: `{ "title", "detail", "status" }` | [Chapter 1 §5](../01-the-big-picture.md#5-the-contract-making-both-sides-agree) |
| **Projection** | Turning rows into DTOs inside the query, so only the needed columns are fetched | [Stage 2 §2.12](../06-stage-2-database-and-feed.md#212-the-feed-controller) |
| **Property** | A piece of data an object has: `post.Caption` | [Chapter 3 §10](../03-csharp-from-zero.md#10-classes-and-objects) |
| **psql** | The PostgreSQL command-line program for looking inside a database | [Stage 2 §2.8](../06-stage-2-database-and-feed.md#28-look-inside-with-psql) |
| **Query string** | The `?name=value&…` part of a URL | [Chapter 1](../01-the-big-picture.md#urls-the-address-of-everything) |
| **Queue** | A line of jobs waiting to be done, first in, first out | [Stage 4.5 §4.5.7](../10-stage-4.5-shorts.md#457-the-video-worker) |
| **Race condition** | A bug where two things happening at the same moment interfere (e.g. two likes, one lost) | [Stage 2 §2.12](../06-stage-2-database-and-feed.md#212-the-feed-controller) |
| **Rate limiting** | Capping how often a caller can hit an endpoint | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Record** | A short, unchangeable data type, perfect for DTOs | [Chapter 3 §11](../03-csharp-from-zero.md#11-records) |
| **Redis** | A very fast shared store for caches, counters and messages | [Stage 7 §7.2](../13-stage-7-caching.md#72-caching-with-hybridcache) |
| **Refresh token** | A long-lived random string, stored hashed, used only to get new access tokens | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **REST** | A style of API: nouns in the path, HTTP methods as verbs, JSON, status codes | [Chapter 1](../01-the-big-picture.md#api) |
| **Route** | The URL pattern an action answers, from `[Route]` + `[HttpGet("…")]` | [Stage 1 §1.3](../05-stage-1-hello-api.md#13-your-first-controller-the-search-screen) |
| **Row** | One item in a table: one post, one user | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **Salt** | Random data mixed into a password before hashing, so equal passwords get different hashes | [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works) |
| **Scalar** | A web page your server generates for trying every endpoint | [Stage 1 §1.4](../05-stage-1-hello-api.md#14-run-it) |
| **Schema (database)** | A folder of tables inside a database; `public` is the default | [Stage 2 §2.9](../06-stage-2-database-and-feed.md#29-starting-over-resetting-a-development-database) |
| **Scope / lifetime** | How long a service object lives: singleton (whole app), scoped (one request), transient (each time) | [Chapter 3 §22](../03-csharp-from-zero.md#22-dependency-injection) |
| **SDK** | Software Development Kit: the toolbox for a language (compiler, runtime, `dotnet` command) | [Stage 0, step 1](../04-stage-0-setup.md#step-1-install-the-net-sdk) |
| **Seed data** | Data added automatically: sample data in development, or fixed lists via `HasData` | [Stage 2 §2.13](../06-stage-2-database-and-feed.md#213-seed-data-something-to-look-at) |
| **Server** | The program that answers requests (and the computer it runs on) | [Chapter 1](../01-the-big-picture.md#client-and-server) |
| **Shell** | The program inside the terminal that reads your commands (zsh on a Mac) | [Chapter 2](../02-terminal-survival-guide.md#1-what-the-terminal-is) |
| **SignalR hub** | A server class apps connect to for real-time messages | [Stage 6 §6.3](../12-stage-6-realtime-chat.md#63-the-hub) |
| **Slug** | A URL-friendly name: `real-estate` | [Stage 3.5 §3.5.3](../08-stage-3.5-for-you-feed.md#353-the-tables) |
| **Solution / project** | A list of projects that belong together (`.slnx`) / one program or library (`.csproj`) | [Stage 1 §1.1](../05-stage-1-hello-api.md#11-create-the-solution) |
| **SQL** | The database's own language: `SELECT … FROM … WHERE …` | [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised) |
| **SQL injection** | An attack where user input is run as SQL; prevented by parameters | [Stage 4.5 §4.5.6](../10-stage-4.5-shorts.md#456-the-endpoints) |
| **Stack trace** | The list of `at …` lines after an exception: the path through the code that led to it | [Chapter 2](../02-terminal-survival-guide.md#reading-error-messages) |
| **State machine** | A set of states and the allowed moves between them (e.g. order statuses) | [Stage 5 §5.7](../11-stage-5-marketplace.md#57-order-status-a-state-machine) |
| **Stateless** | The server keeps nothing in memory between requests, so you can run many copies | [Chapter 1](../01-the-big-picture.md#two-design-rules-worth-knowing-now) |
| **Static** | Belongs to the class itself rather than to each object: `Guid.NewGuid()` | [Chapter 3 §13](../03-csharp-from-zero.md#13-public-private-and-static) |
| **Status code** | The three-digit result of a request: 200 OK, 404 Not Found, 500 Server Error… | [Chapter 1](../01-the-big-picture.md#http-the-language-of-requests) |
| **Terminal** | A window where you type commands | [Chapter 2](../02-terminal-survival-guide.md#1-what-the-terminal-is) |
| **TOTP** | Time-based One-Time Password: the changing 6-digit codes in authenticator apps | [Stage 9 §9.4](../15-stage-9-rewards-security.md#94-two-factor-authentication-authenticator-apps) |
| **Transaction (database)** | Several database changes that all succeed or all roll back | [Stage 4 §4.2](../09-stage-4-social.md#42-following-people-and-transactions) |
| **Transcoding** | Converting a video into another format or size | [Stage 4.5 §4.5.1](../10-stage-4.5-shorts.md#451-video-in-five-minutes) |
| **Trigram** | Three-letter chunks of text, used for fast "contains" searches on names | [Stage 4 §4.6](../09-stage-4-social.md#46-real-search) |
| **TTL / expiration** | How long a cached copy is kept | [Stage 7 §7.2](../13-stage-7-caching.md#72-caching-with-hybridcache) |
| **URL** | A full address: scheme, host, port, path, query | [Chapter 1](../01-the-big-picture.md#urls-the-address-of-everything) |
| **user-secrets** | .NET's place for development secrets, stored outside the project folder | [Stage 2 §2.3](../06-stage-2-database-and-feed.md#23-keep-the-password-secret-user-secrets) |
| **`using`** | A line at the top of a file that lets you use short names from a namespace | [Chapter 3 §12](../03-csharp-from-zero.md#12-namespaces-and-using) |
| **Webhook** | Another company's server calling yours to tell you something happened | [Stage 8 §8.3](../14-stage-8-wallet-payments.md#83-webhooks-paystack-calls-you) |
| **WebSocket** | A connection that stays open so either side can send messages at any time | [Stage 6 §6.1](../12-stage-6-realtime-chat.md#61-why-chat-is-different) |
