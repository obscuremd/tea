# Stage 10: Ship It

**Goal:** your API running on the internet, over HTTPS, updated automatically when you push to GitHub, with logs,
error alerts and backups. ★★★

**Before this stage:** the features you want to launch with are done. You can do this stage earlier, too:
putting a "Hello API" online early takes the mystery out of deploying.

**New ideas in this stage:** configuration from environment variables · containers and Docker · continuous
integration (CI) · migrations in production · hosting · HTTPS · logs, metrics, traces and error tracking ·
backups.

---

## 10.1 Configuration in production

On your laptop, secrets live in **user-secrets**. On a server there's no user-secrets: secrets come from
**environment variables** ([Chapter 2 §6](02-terminal-survival-guide.md#6-environment-variables)), which your
hosting provider lets you set in its dashboard.

The names follow your settings' names, with **`__` (two underscores) instead of `:`**:

| Setting in code | Environment variable |
| --- | --- |
| `ConnectionStrings:Default` | `ConnectionStrings__Default` |
| `Jwt:Key` | `Jwt__Key` |
| `Resend:ApiKey` | `Resend__ApiKey` |
| `Paystack:SecretKey` | `Paystack__SecretKey` |
| `R2:AccessKeyId` (etc.) | `R2__AccessKeyId` |
| `Redis` | `Redis` |

Your code doesn't change at all: `builder.Configuration` reads environment variables automatically
([the layers, Stage 2 §2.4](06-stage-2-database-and-feed.md#24-how-your-server-reads-settings)).

Also:

- Use **separate Neon branches or projects** for `staging` (a test copy of production) and `production`. Never
  point your laptop at production data.
- Set `ASPNETCORE_ENVIRONMENT=Production` (the default when it's not set). That switches off Scalar, the
  seed data and the OTP log line, all of which you wrapped in `IsDevelopment()`.
- Add your production web app's address to the CORS `WithOrigins(…)` list (and keep `localhost:8081` out of
  production, for example by reading the list from configuration).

---

## 10.2 Docker: packing your server in a box

> 🧠 **New idea: containers.** "It works on my machine" is a classic problem: the server has a different
> version of .NET, or is missing FFmpeg, or a setting differs. A **container** solves it by packing your
> program **together with everything it needs** (the .NET runtime, FFmpeg, your files) into one sealed box
> called an **image**. The image runs the same way on your laptop, on a test server and in production.
>
> **Docker** is the tool that builds and runs them. A **Dockerfile** is the recipe for building an image.

Create `server/Dockerfile`:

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

### Reading the code

The recipe has **two stages**, like cooking in one kitchen and serving from another:

| Line | Means |
| --- | --- |
| `FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build` | Start from Microsoft's image that has the full .NET **SDK** (compiler and tools). Call this stage `build` |
| `WORKDIR /src` | Work in a folder called `/src` inside the image |
| `COPY . .` | Copy your `server/` folder into it |
| `RUN dotnet publish … -c Release -o /app` | Build the API in **Release** mode (optimised for speed) and put the finished files in `/app` |
| `FROM mcr.microsoft.com/dotnet/aspnet:10.0` | Start again, from a much smaller image that only has what's needed to **run** ASP.NET Core (no compiler) |
| `COPY --from=build /app .` | Copy just the finished files from the first stage. The final image doesn't contain your source code or the SDK |
| `ENV ASPNETCORE_HTTP_PORTS=8080` | Listen on port 8080 inside the container |
| `EXPOSE 8080` | Document that port |
| `ENTRYPOINT ["dotnet", "COrb.Api.dll"]` | The command that starts your server |

If you built Shorts (Stage 4.5), the server needs FFmpeg too. Add this after the second `FROM` line:

```dockerfile
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*
```

Also add a `server/.dockerignore` file listing `**/bin` and `**/obj`, so your local build output isn't copied
into the image.

Try it locally (with Docker Desktop running, from `server/`):

```bash
docker build -t corb-api .
```

```bash
docker run -p 5080:8080 -e ConnectionStrings__Default='<pooled connection string>' -e Jwt__Key='<key>' corb-api
```

`-p 5080:8080` connects port 5080 on your laptop to port 8080 in the container; `-e` sets environment
variables. Then <http://localhost:5080/health> should answer as before.

---

## 10.3 CI: tests on every push

> 🧠 **New idea: continuous integration (CI).** Every time you push to GitHub, a fresh computer in the cloud
> downloads your code, builds it and runs your tests. If anything fails, you find out in minutes, before it
> reaches users. **GitHub Actions** does this for free (within monthly limits).

### First, make the tests independent of your laptop

The CI computer has no user-secrets and no access to your database. Two small changes make the tests work there:

**1. Run tests in a "Testing" environment**, so the Development-only seed doesn't try to reach a database. In the
test project, create `ApiFactory.cs`:

```csharp
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace COrb.Api.Tests;

public class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) => builder.UseEnvironment("Testing");
}
```

and use `ApiFactory` instead of `WebApplicationFactory<Program>` in your tests
(`public class TrendingTests(ApiFactory factory) : IClassFixture<ApiFactory>`).

**2. Give the tests a fake signing key** through an environment variable in the workflow (below). The
authentication middleware needs *a* key to start, even for public endpoints. (Without one, every request in
the tests answers **500**.)

**3. Don't start the background workers in tests.** The nightly job (Stage 3.5) and the video worker (Stage
4.5) talk to the database as soon as they start. With no database, they crash, and a crashing background
service **shuts down the whole server**, so any test that runs a moment later fails with
`ObjectDisposedException: Cannot access a disposed object… TestServer`. In `Program.cs`, wrap their
registrations:

```csharp
// Background workers need a real database; automated tests run without one.
if (!builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddHostedService<InterestDecayJob>();
    builder.Services.AddHostedService<VideoProcessingWorker>();
}
```

### The workflow

Create `.github/workflows/api.yml` in the repo root:

```yaml
name: api

on:
  push:
    paths: ['server/**']
  pull_request:
    paths: ['server/**']

jobs:
  test:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: server
    env:
      Jwt__Key: test-only-key-not-a-secret-0123456789-0123456789-0123456789
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '10.0.x'
      - run: dotnet build
      - run: dotnet test --no-build
```

**Reading it:** "When anything under `server/` is pushed (or a pull request changes it), on a fresh Ubuntu
Linux computer: check out the code, install .NET 10, build, and run the tests." The `Jwt__Key` is a made-up key
used only by tests, so it's fine to have in the file.

On `main`, you'll later add steps to build the Docker image and deploy it (your hosting provider's docs show
how).

> ⚠️ **Watch out: Linux cares about capital letters.** Your Mac doesn't mind if a path says
> `tests/COrb.Api.tests/` while the folder is called `COrb.Api.Tests`. The Linux computer in CI does, and the
> build fails with "file not found". Check that every path in `COrb.slnx` and the `.csproj` files matches the
> real folder names **exactly**.

---

## 10.4 Migrations in production

On your laptop you run `dotnet ef database update` by hand. For production:

1. Generate an **idempotent SQL script**: a script that checks `__EFMigrationsHistory` and only applies the
   migrations the database is missing, so it's safe to run any number of times:

   ```bash
   dotnet ef migrations script --idempotent -o migrate.sql
   ```

2. Apply it in CI **before** the new version of the app starts (with `psql` and the production **direct**
   connection string, stored as a GitHub secret).

**Don't** call `db.Database.Migrate()` when the app starts: with several copies of the app starting at once,
they'd all try to migrate at the same time.

> 💡 **Tip: make migrations backward-compatible.** For a short time, the **old** version of your app runs against
> the **new** database. So add columns as nullable or with defaults, and rename things in two steps (add the new
> one, ship, then remove the old one later). Never drop a column the running app still uses.

---

## 10.5 Hosting and HTTPS

- **Start** on **Render**'s free Docker web service: connect your GitHub repo, point it at `server/Dockerfile`,
  set the environment variables from 10.1, and check its docs for how it detects the port (your container listens
  on 8080). The free tier **sleeps** after about 15 minutes without requests, so the first request after a
  break takes a while. That's fine for testing.
- **For real users**, move to an always-on plan, or **Azure Container Apps**, **Fly.io**, or a small **Hetzner**
  server (a VPS).
- Put **Cloudflare** in front: it handles your domain's DNS, gives you **HTTPS** (the padlock: encrypted
  connections, required by app stores), and caches public files.

> 🧠 **Why HTTPS matters.** With plain `http`, anyone on the same Wi-Fi (or any network in between) can read
> every request, including login tokens and passwords. **HTTPS** encrypts everything between the app and the
> server. In production it isn't optional.

---

## 10.6 Knowing what's happening: observability

Once real people use your app, you can't watch the terminal any more. **Observability** is everything that tells
you what your server is doing, and what went wrong:

| Kind | Answers | Tool |
| --- | --- | --- |
| **Logs** | "What happened, step by step?" Searchable text records | **Serilog** → Grafana Cloud or Better Stack |
| **Metrics** | "How much, how fast, how often?" Numbers over time: requests per second, p95, error rate | **OpenTelemetry** → Grafana Cloud |
| **Traces** | "Where did the time go in *this* request?" The steps of one request with their timings | **OpenTelemetry** |
| **Error tracking** | "What crashed, for whom, how often?" Every exception, grouped, with alerts | **Sentry** (server **and** app: `@sentry/react-native`) |
| **Uptime checks** | "Is it up right now?" Calls `/health` every minute and alerts you if it fails | UptimeRobot or Better Stack (free) |

Upgrade the health check to also check the database is reachable: `app.MapHealthChecks("/health")` with a
database check (see the ASP.NET Core health checks docs), so "up" really means "working".

---

## 10.7 Backups

Neon keeps **point-in-time history**: you can restore the database to how it was at an earlier moment (how far
back depends on your plan). **Test a restore once** (into a new branch) so you know the steps before you need
them in an emergency. A backup you've never restored is a hope, not a backup.

---

## 10.8 The app side

- Build the app with **EAS Build** and ship JavaScript fixes instantly with **EAS Update**.
- Set `EXPO_PUBLIC_API_URL` per build profile in `eas.json`: your production API's HTTPS address for production
  builds, staging for test builds.

---

## ✅ Done when

- [ ] Pushing to `main` runs the tests automatically, and a failing test stops the deploy.
- [ ] The production app talks to the production API over HTTPS.
- [ ] Production secrets are only in the host's environment variables.
- [ ] Migrations are applied by CI before each deploy.
- [ ] You get an alert when the API is down, and exceptions show up in Sentry.
- [ ] You've restored a Neon backup into a test branch once.
- [ ] Git commit (and tag the release: `git tag v1.0.0`).

**Check your understanding:** can you explain what a container is and why the Dockerfile has two `FROM` lines;
why `Jwt:Key` becomes `Jwt__Key`; and the difference between logs, metrics and traces?

---

**Next:** [Stage 11: Scaling up →](17-stage-11-scaling.md)
