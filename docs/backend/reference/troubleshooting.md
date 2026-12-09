# Troubleshooting

Real error messages and how to fix them, grouped by **where you see them**. Use **⌘ Cmd + F** to search this
page for a few words from your error.

**Before anything else:** read the error from the top and find the **first** real complaint
([how to read errors](../02-terminal-survival-guide.md#reading-error-messages)). Most errors say exactly what's
wrong once you know where to look.

---

## Contents

1. [In the terminal: tools and commands](#1-in-the-terminal-tools-and-commands)
2. [When building C# code](#2-when-building-c-code)
3. [Database, connection strings and migrations](#3-database-connection-strings-and-migrations)
4. [When running the server](#4-when-running-the-server)
5. [The app talking to the server](#5-the-app-talking-to-the-server)
6. [Login and tokens](#6-login-and-tokens)
7. [CI and production](#7-ci-and-production)
8. [How to ask for help](#8-how-to-ask-for-help)

---

## 1. In the terminal: tools and commands

| You see | It means | Fix |
| --- | --- | --- |
| `zsh: command not found: dotnet` (or `psql`, `code`, `ffmpeg`…) | The shell can't find that program. Either it isn't installed, it's in a folder not on your PATH, or it was installed after this tab opened | Open a **new tab** first. Then `which <name>`; if still missing, check it's installed and its folder is on the PATH ([The PATH](../02-terminal-survival-guide.md#the-path)) |
| `Could not execute because the specified command or file was not found… dotnet-ef does not exist` | `dotnet` works, but the `dotnet-ef` tool isn't installed or isn't on the PATH | `dotnet tool list --global`. Not listed → `dotnet tool install --global dotnet-ef --version 10.*`. Listed → add `export PATH="$PATH:$HOME/.dotnet/tools"` to `~/.zprofile` and open a new tab ([Stage 0, step 5](../04-stage-0-setup.md#step-5-install-the-ef-core-command-line-tool-dotnet-ef)) |
| `psql: command not found` right after `brew install libpq` | `libpq` isn't put on the PATH by Homebrew, or your tab is older than the change | Add `export PATH="/opt/homebrew/opt/libpq/bin:$PATH"` to `~/.zprofile` once, then open a new tab ([Stage 0, step 6](../04-stage-0-setup.md#step-6-install-psql-a-way-to-look-inside-your-database)) |
| I added a PATH line and it still doesn't work | `~/.zprofile` is only read when a terminal opens; or you used `~` inside the PATH | Open a new tab (or `source ~/.zprofile`). Use `$HOME`, not `~`, inside PATH lines |
| The same line appears several times in `~/.zprofile` | The `echo … >> ~/.zprofile` command was run more than once | Harmless; tidy it with `open -e ~/.zprofile` |
| `Couldn't find a project to run` / `MSB1003: Specify a project or solution file` | You're in the wrong folder | `cd ~/c-orb/server/src/COrb.Api` for API commands; `cd ~/c-orb/server` for `dotnet test` / `dotnet build` of everything |
| A command seems to hang, and you see `>` or `quote>` | An unclosed quote; the shell is waiting for the rest | Press **Ctrl + C** and retype the command, checking the quotes match |
| `zsh: event not found` | A `!` inside double quotes (zsh treats it as a history shortcut) | Use **single quotes** around values containing `!` |
| Part of a connection string ran as a separate command | It wasn't quoted, so the shell split it at `;` | Wrap the whole value in quotes ([quotes](../02-terminal-survival-guide.md#8-quotes-and-special-characters)) |

---

## 2. When building C# code

Compiler errors look like `File.cs(42,13): error CS1061: …`: **file, line, column, code, message.** Go to that
line. Fix the **first** error first; later ones are often caused by it.

| Code | Message | Usually means | Fix |
| --- | --- | --- | --- |
| `CS0246` | The type or namespace name 'X' could not be found | Missing `using`, package not installed, or a typo | Click the name, **⌘ Cmd + .**, pick the `using`. If none is offered, install the package or check the spelling ([namespaces](../03-csharp-from-zero.md#12-namespaces-and-using)) |
| `CS1061` | 'X' does not contain a definition for 'Y' | That property or method doesn't exist with that exact name | Compare spellings, e.g. `CommentCount` vs `CommentsCount`. Rename in **one** place to match the other |
| `CS0103` | The name 'X' does not exist in the current context | A variable used before it's declared, or declared in a different block | Check where it's declared; check spelling and capitals |
| `CS1002` / `CS1513` | `;` expected / `}` expected | A missing semicolon or closing brace | Look at the line **before** the one mentioned too |
| `CS1503` / `CS1729` | Argument N: cannot convert… / does not contain a constructor that takes N arguments | A record or method called with the wrong number or order of values | Line up the values with the parameters, one by one. Common after adding a field to a positional record like `PostDto` or `MediaDto` |
| `CS0029` / `CS0173` | Cannot implicitly convert type… / type of conditional expression cannot be determined | Usually a `? :` with two different types (like `NotFound()` and a DTO) | Use an `if` with two `return`s |
| `CS8618` (warning) | Non-nullable property 'X' must contain a non-null value… | A property that can't be null has no starting value | Give it one (`= "";`), mark it `required`, or make it nullable (`string?`) if missing is allowed ([null](../03-csharp-from-zero.md#5-null)) |
| `CS8803` | Top-level statements must precede namespace and type declarations | In `Program.cs` (or a playground), a class is above the statements | Move classes and records to the **bottom** of the file |
| `CS0104` | 'X' is an ambiguous reference between 'A.X' and 'B.X' | Two `using` namespaces both contain a type called `X` (e.g. `Channel` in `System.Threading.Channels` and `FFMpegCore.Enums`) | Write the full name (`System.Threading.Channels.Channel<Guid>`), or move the code into a file without the clashing `using` ([Stage 4.5 §4.5.7](../10-stage-4.5-shorts.md#457-the-video-worker)) |
| `CS0101` | The namespace already contains a definition for 'X' | The same class defined twice (e.g. a second `Post` instead of adding to the first) | Keep one definition; merge the properties into it |
| `CS0120` | An object reference is required for the non-static field… | Calling an instance method as if it were static | Call it on an object, or make it `static` if it doesn't use instance data |
| `Build FAILED` at the end | One or more errors above | Scroll **up** to the first `error` line |

---

## 3. Database, connection strings and migrations

| You see | It means | Fix |
| --- | --- | --- |
| `ArgumentException: Couldn't set postgresql://…` + `KeyNotFoundException: The given key was not present in the dictionary` | You gave .NET a **URI-format** connection string; .NET needs **key-value** format | Convert it: `Host=…;Database=…;Username=…;Password=…;SSL Mode=Require` ([connection strings](../06-stage-2-database-and-feed.md#connection-strings)) |
| `Format of the initialization string does not conform to specification starting at index N` | A typo in the connection string, or it was cut short by the shell | Check spelling; wrap it in quotes |
| `Host can't be null` / `The ConnectionString property has not been initialized` | No connection string was found | From `src/COrb.Api`, `dotnet user-secrets list`: is `ConnectionStrings:Default` there, spelled exactly? Is `AddDbContext` using `GetConnectionString("Default")`? |
| `password authentication failed for user "neondb_owner"` | Wrong password, often because it was reset in Neon | Update user-secrets with the current password ([user-secrets](../06-stage-2-database-and-feed.md#23-keep-the-password-secret-user-secrets)) |
| `No such host is known` / `Name or service not known` | The host is wrong, or still the `ep-xxx` placeholder | Copy your real host from Neon's **Connect** dialog |
| `The name 'Initial' is used by an existing migration` | A migration with that name already exists | Choose another name, or `dotnet ef migrations remove` first |
| `The migration '…' has already been applied to the database` (on `remove`) | You can't remove a step the database has had | `dotnet ef database update <PreviousMigration> --connection '…'` (or `0`), then `remove`; or, on a dev database, reset it first ([2.9](../06-stage-2-database-and-feed.md#29-starting-over-resetting-a-development-database)) |
| `fail: … Failed executing DbCommand … "__EFMigrationsHistory"` followed by `Done.` | EF Core checked for a history table that doesn't exist yet | Nothing; it worked. Read to the last line |
| `relation "X" already exists` on `database update` | The database already has tables (e.g. from an older attempt) that your migration wants to create | On a **development** database: reset it ([2.9](../06-stage-2-database-and-feed.md#29-starting-over-resetting-a-development-database)) |
| `relation "Posts" does not exist` (when running the app) | Migrations haven't been applied to this database | `dotnet ef database update --connection '…'` |
| `relation "posts" does not exist` (in `psql`, lowercase) | Postgres lowercases unquoted names | Write `"Posts"` with double quotes |
| `The model for context 'AppDbContext' has pending changes` | You changed entities without adding a migration | `dotnet ef migrations add <Name>`, then `database update` |
| `No DbContext was found` / `Unable to create a 'DbContext'` | Wrong folder, `AddDbContext` missing, or the app crashes at startup | Run from `src/COrb.Api`; check `Program.cs`; run `dotnet run` to see the startup error |
| `23503: insert or update on table "X" violates foreign key constraint` | A row points at a row that doesn't exist | Check the ID you're setting. For uploads: `PostMedia.PostId` must be `Guid?` ([2.5](../06-stage-2-database-and-feed.md#25-entities-tables-written-as-c-classes)) |
| `23505: duplicate key value violates unique constraint` | You tried to insert something that must be unique (a second like, a used email) | Check first (`AnyAsync`) or treat it as "already done" |
| `psql` waits with `neondb->` | You didn't end the SQL with `;` | Type `;` and press **Return** |

---

## 4. When running the server

| You see | It means | Fix |
| --- | --- | --- |
| `Failed to bind to address http://0.0.0.0:5080: address already in use` | Something (probably another copy of your server) is already using port 5080 | Stop it with **Ctrl + C** in its tab, or find it with `lsof -i :5080` |
| `Now listening on: http://localhost:5024` (not 5080) | You ran `dotnet run` without `--urls`, so it used `launchSettings.json` | `dotnet run --urls http://0.0.0.0:5080`, or change `applicationUrl` in `Properties/launchSettings.json` ([1.4](../05-stage-1-hello-api.md#14-run-it)) |
| `Failed to determine the https port for redirect` (warning) | `app.UseHttpsRedirection()` with no HTTPS address | Harmless in development; remove the line |
| `InvalidOperationException: Unable to resolve service for type 'X' while attempting to activate 'Y'` | `Y` asked for `X` in its constructor, but `X` was never registered | Register `X` in `Program.cs` (`AddScoped<X>()`, `AddDbContext`, `AddHttpClient`…) ([DI](../03-csharp-from-zero.md#22-dependency-injection)) |
| `Cannot consume scoped service 'AppDbContext' from singleton 'X'` | A long-lived service asked for a per-request one | Ask for `IServiceScopeFactory` and create a scope ([Stage 3.5 §3.5.7](../08-stage-3.5-for-you-feed.md#357-nightly-fade-a-background-job)) |
| My code change doesn't show up | The server is still running the old build | **Ctrl + C**, then `dotnet run` (or use `dotnet watch`) |
| Scalar page at `/scalar` is a 404 | Not in Development, or `MapScalarApiReference()` missing | Check the startup log says `Hosting environment: Development` |
| Server crashes at startup during the seed | The database isn't reachable, or migrations aren't applied | Check the connection string and run `database update` |

---

## 5. The app talking to the server

**First, always:** is the server running? Did you **restart Expo** after editing `client/.env.local`? Open the
browser's **Network** tab (**⌥ Option + ⌘ Cmd + I**) to see the real request and response.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The app still shows fake data | Expo didn't reload `.env.local`, or the feature isn't in `EXPO_PUBLIC_LIVE`, or `EXPO_PUBLIC_API_URL` is empty | Restart Expo; check the spelling of the feature names ([how the switch works](../01-the-big-picture.md#4-how-the-c-orb-app-switches-from-fake-to-real-data)) |
| `blocked by CORS policy: No 'Access-Control-Allow-Origin' header` (web only) | Your server didn't allow the web app's origin | Check the origin in the address bar matches `WithOrigins(…)`; `app.UseCors()` before `MapControllers()` ([CORS](../05-stage-1-hello-api.md#12-programcs-starting-the-server)) |
| CORS error on `/hubs/chat/negotiate` | SignalR's browser client needs credentials allowed | Add `.AllowCredentials()` to the CORS policy |
| **404** | The URL doesn't match any route | Compare the request URL with `[Route]` + `[HttpGet("…")]`; check the HTTP method too (GET vs POST) |
| **405 Method Not Allowed** | The path exists, but not for that HTTP method | Add the action for that method (e.g. `[HttpPost("search/recent")]`) |
| **400** with `errors` | Missing or invalid input (e.g. a required query parameter, a non-Guid ID) | Read the `errors` in the response body; it names the field |
| **401** | No token, or an invalid/expired one | Is `auth` live? Logged in? See [section 6](#6-login-and-tokens) |
| **415** | Wrong content type (e.g. an unsupported file) | Expected for non-images on `/media`; for JSON, the app must send `Content-Type: application/json` |
| **429** | Rate limit hit | Wait a minute |
| **500** | Your server threw an exception | Look at the **server's terminal**: the exception and stack trace are there |
| A field is always empty in the app (e.g. thumbnails) | The JSON name doesn't match `types.ts` (e.g. `ThumnailUrl` vs `ThumbnailUrl`) | Compare the JSON in the Network tab with `client/lib/api/types.ts`, letter by letter |
| Android emulator: network error | `localhost` means the emulator itself | `EXPO_PUBLIC_API_URL=http://10.0.2.2:5080` |
| Real phone: network error | The phone can't reach your laptop | Same Wi-Fi; your laptop's Wi-Fi IP in the URL; server started with `--urls http://0.0.0.0:5080`; allow the macOS firewall prompt |

---

## 6. Login and tokens

| You see | It means | Fix |
| --- | --- | --- |
| Every 🔒 request is **401** | The token isn't being sent or accepted | `auth` must be live; `UseAuthentication()` before `UseAuthorization()`; `Jwt` section in `appsettings.json`; `Jwt:Key` in user-secrets |
| `ArgumentNullException` (parameter `s`) on the first request | `Jwt:Key` isn't set | `dotnet user-secrets set "Jwt:Key" '<random>'` |
| `IDX10720` / key size too small | The signing key is too short | `openssl rand -base64 64` |
| `GetUserId()` throws `NullReferenceException` | No `sub` claim found | `MapInboundClaims = false` in `AddJwtBearer`; `[Authorize]` on the endpoint |
| `No IUserTwoFactorTokenProvider named 'Default' is registered` | Identity's token providers aren't registered | `.AddDefaultTokenProviders()` after `.AddEntityFrameworkStores<AppDbContext>()` |
| Code always "wrong or expired" | Wrong purpose, expired (10 min), or 5 attempts used | Request a new code; check the purpose matches |
| Sign-up gives **500** mentioning Resend | Email sending failed | Check `Resend:ApiKey`; until your domain is verified, Resend only delivers to your own address. The code is also printed in the server terminal in Development |
| Logged out unexpectedly after 15 minutes | Token refresh isn't implemented in the app, or several refreshes raced | [Stage 3 §3.12](../07-stage-3-accounts-and-login.md#312-the-app-side-refreshing-tokens) |

---

## 7. CI and production

| You see | It means | Fix |
| --- | --- | --- |
| CI can't find a project that builds fine on your Mac | Linux is case-sensitive; a path's capitals don't match the folder | Make every path in `COrb.slnx` / `.csproj` match the real folder names exactly |
| Tests pass locally but fail in CI with connection or key errors | CI has no user-secrets or database | Run tests in a `Testing` environment and give them a fake `Jwt__Key` ([Stage 10 §10.3](../16-stage-10-ship-it.md#103-ci-tests-on-every-push)) |
| Tests fail with `ObjectDisposedException: Cannot access a disposed object… TestServer` | A background worker crashed (no database) and shut the server down | Don't register hosted services in the `Testing` environment ([Stage 10 §10.3](../16-stage-10-ship-it.md#103-ci-tests-on-every-push)) |
| Every test request answers **500** | No `Jwt:Key`, so authentication can't start | Set `Jwt__Key` to a fake value for tests |
| Production can't find a setting | Environment variable names use `__` for `:` | `ConnectionStrings__Default`, `Jwt__Key`… |
| The free host is slow on the first request | It went to sleep after being idle | Expected on free plans; an always-on plan fixes it |

---

## 8. How to ask for help

When you're stuck, a good question gets a good answer fast. Include:

1. **What you were trying to do** ("apply my first migration").
2. **The exact command you ran**, and **which folder** you ran it in (`pwd`).
3. **The exact error**, copied as text (not a photo), from the first line.
4. **What you've already tried.**

And **before sending**, delete every password, API key, token and connection string from it. Replace them with
`<removed>`. If you notice afterwards that a secret slipped through, change it straight away.
