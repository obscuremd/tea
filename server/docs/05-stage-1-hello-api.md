# Stage 1: Hello API

**Goal:** your first running server, answering the app's Search screen with made-up data. By the end, the
"Trending Topics" in the app will come from **your C# code**. ★

**Before this stage:** [Stage 0](04-stage-0-setup.md) done (all the checks pass), and you've worked through
[Chapter 3: C# from zero](03-csharp-from-zero.md).

**New ideas in this stage:** solutions and projects · `Program.cs` · services and middleware · controllers
and routing · DTOs and JSON · CORS · OpenAPI and Scalar · ports · automated tests.

**Live switch at the end:** `search`

---

## The plan

1. Create the project files with a few `dotnet new` commands.
2. Write `Program.cs`, the file that starts the server.
3. Write a **controller**, the class that answers Search requests.
4. Run it and try it in the browser.
5. Point the app at it.
6. Write your first automated test.

---

## 1.1 Create the solution

### Two words first: solution and project

- A **project** is one program (or one library), described by a `.csproj` file. Your server is one
  project (`COrb.Api`). Your tests are another (`COrb.Api.Tests`).
- A **solution** is a list of projects that belong together, described by a `.slnx` file. It's like a
  binder holding several documents. It lets you build or test everything with a single command, and lets
  your editor understand how the projects relate.

### The commands

Go to the `server` folder:

```bash
cd ~/c-orb/server
```

**Create the solution:**

```bash
dotnet new sln -n COrb
```

> 🧠 **Reading the code:** `dotnet new` creates something from a template. `sln` is the solution template.
> `-n COrb` names it. You get a file called `COrb.slnx`.

**Create the API project:**

```bash
dotnet new webapi -n COrb.Api -o src/COrb.Api --use-controllers
```

> 🧠 **Reading the code:** `webapi` is the template for an HTTP API. `-n COrb.Api` names the project. `-o
> src/COrb.Api` puts it in that folder (**o**utput). `--use-controllers` means "organise endpoints as
> controller classes", the style this guide uses. (The alternative, called *minimal APIs*, puts endpoints
> directly in `Program.cs`, which gets crowded in a big app.)

**Create the test project:**

```bash
dotnet new xunit -n COrb.Api.Tests -o tests/COrb.Api.Tests
```

**Put both projects in the solution:**

```bash
dotnet sln add src/COrb.Api tests/COrb.Api.Tests
```

**Let the tests see the API's code:**

```bash
dotnet add tests/COrb.Api.Tests reference src/COrb.Api
```

> 🧠 **Reading the code:** a **project reference** says "this project uses code from that one". Without it,
> the test project can't see anything inside `COrb.Api`.

**Add Scalar**, the package that builds a "try it" web page for your API:

```bash
cd src/COrb.Api
```

```bash
dotnet add package Scalar.AspNetCore
```

> 🧠 **Reading the code:** `dotnet add package` downloads a **NuGet package** (a library of ready-made code)
> and records it in `COrb.Api.csproj`. You must be in the project's folder, or name the project in the
> command.

### What you've got now

Open the `server` folder in VS Code (`code ~/c-orb/server`) and look around:

```text
server/
├── COrb.slnx                          ← the solution: lists the two projects
├── src/COrb.Api/
│   ├── COrb.Api.csproj                ← the project file: settings + packages
│   ├── Program.cs                     ← where the server starts
│   ├── appsettings.json               ← settings (never secrets!)
│   ├── appsettings.Development.json   ← extra settings used only on your laptop
│   ├── Properties/launchSettings.json ← how `dotnet run` starts the server
│   ├── COrb.Api.http                  ← sample requests (you can ignore it)
│   ├── Controllers/WeatherForecastController.cs   ← template sample: delete
│   └── WeatherForecast.cs                         ← template sample: delete
└── tests/COrb.Api.Tests/
    ├── COrb.Api.Tests.csproj
    └── UnitTest1.cs                   ← template sample: you'll replace it in 1.6
```

**Delete the weather sample.** It's only there to show the template works. Delete
`Controllers/WeatherForecastController.cs`, `WeatherForecast.cs` and the then-empty `Controllers` folder.

Open `COrb.Api.csproj`. It's short and worth understanding:

```xml
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.AspNetCore.OpenApi" Version="10.0.x" />
    <PackageReference Include="Scalar.AspNetCore" Version="2.x.x" />
  </ItemGroup>
</Project>
```

| Line | Means |
| --- | --- |
| `Sdk="Microsoft.NET.Sdk.Web"` | "This is a web project", which brings in ASP.NET Core |
| `TargetFramework net10.0` | Built for .NET 10 |
| `Nullable enable` | The "you must say if something can be null" safety feature ([Chapter 3, §5](03-csharp-from-zero.md#5-null)) |
| `ImplicitUsings enable` | Common `using` lines are added to every file for you |
| `PackageReference` | One line per package you've added. `dotnet add package` writes these for you |

### Where your code will go

As the app grows, you'll organise code into **feature folders**, one per area of the app. Create folders as
you need them; this is where you're heading:

```text
src/COrb.Api/
├── Program.cs              ← app startup: services + middleware
├── appsettings.json        ← non-secret settings
├── Common/                 ← small shared pieces: Page<T>, helpers
├── Data/                   ← the database context, migrations, seed data   (Stage 2)
├── Domain/                 ← entities: database tables as C# classes        (Stage 2)
└── Features/               ← one folder per area of the app
    ├── Search/             ← SearchController.cs                            (this stage)
    ├── Feed/               ← FeedController.cs                              (Stage 2)
    ├── Auth/               ← AuthController.cs, TokenService.cs, …          (Stage 3)
    ├── Comments/  Users/  Notifications/  Stories/                          (Stage 4)
    ├── Chat/                                                                (Stage 6)
    └── Market/  Seller/  Wallet/  Rewards/  Media/                          (later)
```

Why feature folders instead of one big `Controllers/` folder? Because when you're working on login, every
login-related file is in `Features/Auth/`, side by side. You never hunt across five folders.

---

## 1.2 `Program.cs`: starting the server

`Program.cs` is the first code that runs. It has two halves:

1. **Services:** register everything the app can use ([dependency injection, Chapter 3 §22](03-csharp-from-zero.md#22-dependency-injection)).
2. **Middleware:** set up the line of steps every request passes through.

Replace everything in `src/COrb.Api/Program.cs` with:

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

### Reading the code

```csharp
using Scalar.AspNetCore;
```

Lets this file use the Scalar package by short names ([`using`, Chapter 3 §12](03-csharp-from-zero.md#12-namespaces-and-using)).

```csharp
var builder = WebApplication.CreateBuilder(args);
```

Creates a **builder**: an object for describing your app before it starts. It also loads your settings
(`appsettings.json`, user-secrets, environment variables). `args` are any options you typed after
`dotnet run`, like `--urls`.

#### The services half

```csharp
builder.Services.AddControllers();
```

"This app uses controllers." Without it, ASP.NET Core wouldn't look for your controller classes.

```csharp
builder.Services.AddOpenApi();
```

Makes ASP.NET Core study your controllers and produce an **OpenAPI document**: a machine-readable menu
listing every endpoint, its inputs and its outputs. Scalar reads that menu to build its test page.

```csharp
builder.Services.AddProblemDetails();
```

When something goes wrong, send errors in the standard **problem details** JSON format
(`{ "title": …, "detail": …, "status": … }`), which the app already knows how to read.

```csharp
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins("http://localhost:8081")
    .AllowAnyHeader()
    .AllowAnyMethod()));
```

Sets up **CORS**. This one needs its own explanation:

> 🧠 **New idea: CORS (Cross-Origin Resource Sharing).** Web browsers have a safety rule: a web page may
> only send requests to **its own origin** (the same scheme + host + port it was loaded from). Without this
> rule, any website you visit could quietly send requests to your bank using your logged-in session.
>
> The C-Orb web app is loaded from `http://localhost:8081` (Expo's port), but your API lives at
> `http://localhost:5080`. Different port means different origin, so **the browser blocks the request**
> unless your server explicitly says "requests from `http://localhost:8081` are fine with me". That's what
> these lines do.
>
> This only affects **browsers**. Phone apps and simulators ignore CORS entirely. So if the app works on
> your phone but not in the browser, suspect CORS.

Reading it piece by piece: "add CORS; the default policy (`p`) allows requests from the origin
`http://localhost:8081`, with any headers and any HTTP method".

```csharp
var app = builder.Build();
```

"I've finished describing services; build the app." After this line you can't add services any more.
Everything below sets up how requests are handled.

#### The middleware half

> 🧠 **New idea: the middleware pipeline.** Every request passes through a line of steps, in the order you
> write them, like airport security: check the ticket → scan the bag → check the passport → board the plane.
> Each step can let the request continue, change it, or turn it away. These steps are called
> **middleware**. **Order matters**: you can't board before security.

```csharp
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}
```

Only on your laptop (the **Development** environment), publish the OpenAPI document at
`/openapi/v1.json` and the Scalar page at `/scalar`. In production you usually don't advertise your full
menu to strangers. (How does the server know it's in Development? `Properties/launchSettings.json` sets the
environment variable `ASPNETCORE_ENVIRONMENT=Development` when you use `dotnet run`.)

```csharp
app.UseExceptionHandler();
```

If any later step crashes, catch it and send back a clean **500** problem-details response, instead of
leaking an ugly error to the app.

```csharp
app.UseCors();
```

Apply the CORS policy from above. It must come **before** `MapControllers`, so the "you're allowed" answer
is added before requests reach your code.

```csharp
app.MapControllers();
```

Connect every controller's routes: "when a request for `/api/v1/trending` arrives, call
`SearchController.Trending()`".

```csharp
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
```

A tiny endpoint written directly in `Program.cs`: `GET /health` returns `{"status":"ok"}`. It's a
**health check**: a URL that monitoring tools (Stage 10) call every minute to ask "are you alive?".
`new { status = "ok" }` is an **anonymous object**: a quick, nameless bundle of values, handy for one-off
JSON.

```csharp
app.Run();
```

Start the server and **keep running**, waiting for requests, until you press **Ctrl + C**.

> 💡 **Tip: what about the template's other lines?** The template's `Program.cs` also had
> `app.UseHttpsRedirection();` and `app.UseAuthorization();`. On your laptop you're using plain `http`, and
> HTTPS redirection would just log a warning (`Failed to determine the https port for redirect`), so the
> guide leaves it out. HTTPS gets handled when you deploy (Stage 10). `UseAuthorization` comes back, in the
> right place, in Stage 3. Leaving either line in won't break anything now.

---

## 1.3 Your first controller: the Search screen

A **controller** is a class that answers a group of related requests. Here's how the app's Search screen
uses the API (from `client/lib/api/social.ts`):

| When | The app sends | It expects back |
| --- | --- | --- |
| Search screen opens | `GET /api/v1/trending` | A list of `TrendingTopic` |
| Search screen opens | `GET /api/v1/search/recent` | A list of strings (recent searches) |
| You submit a search | `POST /api/v1/search/recent` with `{ "q": "jollof" }` | Nothing (status 204) |
| You submit a search | `GET /api/v1/search?q=jollof&type=all` | A `SearchResults` |

For now you'll answer all four with **hard-coded** (made-up) data. Real searching comes in Stage 4, once
there's a database full of posts to search.

Create the folders `Features/Search/` inside `src/COrb.Api/`, and in it a file called
`SearchController.cs`:

```csharp
using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Features.Search;

public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumbnailUrl);
public record UserResultDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsFollowing);
public record SearchResultsDto(List<UserResultDto> Users, List<object> Posts);
public record RememberSearchRequest(string Q);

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

    [HttpPost("search/recent")]
    public IActionResult Remember(RememberSearchRequest req) => NoContent();

    [HttpGet("search")]
    public SearchResultsDto Search(string q, string type = "all") =>
        new([new(Guid.NewGuid(), $"Result for {q}", "result", null, false)], []);
}
```

### Reading the code

```csharp
using Microsoft.AspNetCore.Mvc;
```

Brings in `ControllerBase`, `ApiController`, `Route`, `HttpGet`, `HttpPost` and `IActionResult`. Delete
this line and watch them all turn red with `CS0246`.

```csharp
namespace COrb.Api.Features.Search;
```

This file's types belong to `COrb.Api.Features.Search`, matching the folder they're in. (If you put the file
in a different folder, change the namespace to match. It works either way, but matching makes things easy
to find.)

#### The DTOs: the shape of the JSON

```csharp
public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumbnailUrl);
```

A **record** describing one trending topic, exactly as the app expects it. Compare it with
`client/lib/api/types.ts`:

```ts
export type TrendingTopic = { id: ID; title: string; subtitle: string; thumbnailUrl: string | null; };
```

| TypeScript (app) | C# (server) | Notes |
| --- | --- | --- |
| `id: ID` | `string Id` | `ID` is just a string in the app |
| `title: string` | `string Title` | |
| `subtitle: string` | `string Subtitle` | |
| `thumbnailUrl: string \| null` | `string? ThumbnailUrl` | `\| null` in TypeScript = `?` in C# |

ASP.NET Core turns `ThumbnailUrl` into `"thumbnailUrl"` in the JSON automatically. **The spelling must match
exactly**: a typo like `ThumnailUrl` gives no error, but the app silently never sees the picture.

```csharp
public record SearchResultsDto(List<UserResultDto> Users, List<object> Posts);
```

Search results hold a list of users and a list of posts. There are no posts yet, so `List<object>` is a
placeholder meaning "a list of anything". It'll always be empty this stage. (In Stage 4 it becomes
`List<PostDto>`.)

```csharp
public record RememberSearchRequest(string Q);
```

The shape of the JSON the app **sends** when you submit a search: `{ "q": "jollof" }`. ASP.NET Core
matches JSON names to C# names without caring about capital letters, so `"q"` fills `Q`.

#### The controller

```csharp
[ApiController]
[Route("api/v1")]
public class SearchController : ControllerBase
```

- `[ApiController]` switches on API conventions, like automatically answering **400** when required input is
  missing.
- `[Route("api/v1")]` means every path in this class starts with `/api/v1`.
- `: ControllerBase` inherits helper methods like `NoContent()`, `Ok()`, `NotFound()` and `Problem()`.
- The class name **must end in `Controller`** and be `public`. That's how ASP.NET Core finds it.

```csharp
[HttpGet("trending")]
public List<TrendingTopicDto> Trending() =>
[
    new("t-1", "Jollof Rice Recipe", "Trending in Nigeria", null),
    new("t-2", "Super Eagles", "Sports", null),
];
```

A method that answers a request is called an **action**.

- `[HttpGet("trending")]` + the class's `[Route("api/v1")]` = this action handles **`GET /api/v1/trending`**.
- It returns a `List<TrendingTopicDto>`. You just return C# objects; ASP.NET Core converts them to JSON
  and adds status **200 OK**.
- `=> [ … ]` is a one-line method body ([§9](03-csharp-from-zero.md#9-methods)) returning a collection
  expression ([§7](03-csharp-from-zero.md#7-collections)).
- `new("t-1", …)` creates a `TrendingTopicDto`. C# knows the type from the list, so you don't have to write
  `new TrendingTopicDto(…)`. The four values fill `Id`, `Title`, `Subtitle`, `ThumbnailUrl` in order.

That produces exactly the JSON you saw in [Chapter 1](01-the-big-picture.md#json-how-data-travels).

```csharp
[HttpGet("search/recent")]
public List<string> Recent() => ["Afrobeats", "Lagos traffic"];
```

`GET /api/v1/search/recent` returns a JSON list of strings: `["Afrobeats","Lagos traffic"]`.

```csharp
[HttpPost("search/recent")]
public IActionResult Remember(RememberSearchRequest req) => NoContent();
```

`POST /api/v1/search/recent`. Notice it's the **same path** as the one above, but a **different HTTP
method**, so it's a different action.

- The parameter `RememberSearchRequest req` tells ASP.NET Core: "read the request's JSON body and turn it
  into a `RememberSearchRequest`". This is called **model binding**.
- `IActionResult` means "some HTTP response". `NoContent()` produces **204 No Content**: "done, nothing to
  send back". For now it ignores the search term. In Stage 4 it'll save it.

```csharp
[HttpGet("search")]
public SearchResultsDto Search(string q, string type = "all") =>
    new([new(Guid.NewGuid(), $"Result for {q}", "result", null, false)], []);
```

`GET /api/v1/search?q=jollof&type=all`.

- Parameters with simple types (`string`, `int`…) are filled from the **query string**: `q` gets `jollof`,
  `type` gets `all`.
- `type = "all"` is a default value, so `type` is optional. `q` has no default and isn't nullable, so it's
  **required**: call `/api/v1/search` without `?q=` and `[ApiController]` answers **400** with "The q field
  is required".
- The body creates one fake user result, named after whatever you searched for, and an empty post list (`[]`).

---

## 1.4 Run it

Go to the API project folder and start the server:

```bash
cd ~/c-orb/server/src/COrb.Api
```

```bash
dotnet run --urls http://0.0.0.0:5080
```

You should see something like:

```text
Building...
info: Microsoft.Hosting.Lifetime[14]
      Now listening on: http://0.0.0.0:5080
info: Microsoft.Hosting.Lifetime[0]
      Application started. Press Ctrl+C to shut down.
info: Microsoft.Hosting.Lifetime[0]
      Hosting environment: Development
```

Your server is running. This terminal tab now belongs to it; open another tab for other commands.

> 🧠 **Reading the code:** `--urls http://0.0.0.0:5080` means "listen on port 5080, accepting connections from
> any network" ([why `0.0.0.0`](01-the-big-picture.md#which-address-do-i-use)). Without `--urls`, `dotnet run`
> uses the address in `Properties/launchSettings.json`, which the template set to a random port like
> `http://localhost:5024`.

> 💡 **Tip: make 5080 the default.** Open `Properties/launchSettings.json`, find the `"http"` profile, and
> change its `"applicationUrl"` to `"http://0.0.0.0:5080"`. Then plain `dotnet run` uses port 5080 every
> time, and you can't forget the `--urls` part.

> 💡 **Tip: automatic restarts.** `dotnet watch` instead of `dotnet run` restarts the server whenever you save
> a file. With plain `dotnet run`, you must press **Ctrl + C** and run it again after every code change.

### Try it in the browser

Open each of these:

| URL | You should see |
| --- | --- |
| <http://localhost:5080/health> | `{"status":"ok"}` |
| <http://localhost:5080/api/v1/trending> | The two trending topics, as JSON |
| <http://localhost:5080/api/v1/search?q=jollof> | One user called "Result for jollof" |
| <http://localhost:5080/scalar> | The Scalar page listing all four endpoints |

In **Scalar**, click an endpoint (for example `GET /api/v1/trending`), then **Test Request** / **Send**.
You'll see the response, its status code and its headers. Try `POST /api/v1/search/recent` with a body like
`{ "q": "jollof" }`: you should get **204**.

Or from a second terminal tab:

```bash
curl http://localhost:5080/api/v1/trending
```

---

## 1.5 Point the app at your server

### Create `client/.env.local`

From the repo root, copy the example file:

```bash
cd ~/c-orb/client
```

```bash
cp .env.example .env.local
```

Open `client/.env.local` and fill in the two values:

```bash
EXPO_PUBLIC_API_URL=http://localhost:5080
EXPO_PUBLIC_LIVE=search
```

(`localhost` works for the web app and the iOS Simulator. For the Android emulator or a real phone, see the
[address table](01-the-big-picture.md#which-address-do-i-use).)

### Start the app

Keep the server running in its tab. In another tab:

```bash
cd ~/c-orb/client
```

```bash
npm run web
```

Open the **Search** tab. You should see "Jollof Rice Recipe" and "Super Eagles" under Trending Topics. **That
list now comes from your C# server.** 🎉

### Prove it's really your server

The fake data might look similar, so make sure:

1. **Change the data.** In `SearchController.cs`, change `"Super Eagles"` to `"Super Falcons"`. Stop the
   server (**Ctrl + C**), start it again, and refresh the app. The new title appears.
2. **Watch the request.** In the browser, open the developer tools (**⌥ Option + ⌘ Cmd + I**), choose the
   **Network** tab, and refresh. You'll see a request to `localhost:5080/api/v1/trending` with status `200`.
   Click it, then **Response**, to see your JSON.
3. **Stop the server** and refresh the app. Search should now show an error instead of data, which proves the
   app really was talking to your server.

---

## 1.6 Your first automated test

So far you've tested by hand: open a URL, look at the result. **Automated tests** are code that does that for
you, in seconds, every time you ask. As the project grows, they tell you immediately when a change breaks
something that used to work.

You'll use **xUnit** (the test framework the template set up) plus **`WebApplicationFactory`**, which starts
your whole API **inside the test**, in memory, without opening a real port.

### Step 1: Add the testing package to the test project

```bash
cd ~/c-orb/server
```

```bash
dotnet add tests/COrb.Api.Tests package Microsoft.AspNetCore.Mvc.Testing
```

### Step 2: Let the tests see `Program`

`WebApplicationFactory<Program>` needs to refer to your API's `Program`. Add this line at the very **bottom**
of `src/COrb.Api/Program.cs`, after `app.Run();`:

```csharp
public partial class Program { }
```

> 🧠 **Reading the code:** `Program.cs` uses *top-level statements* (code that isn't inside any class), and
> C# quietly wraps them in a class called `Program`. This line makes that class `public` so the test project
> can name it. `partial` means "this is one piece of a class whose other pieces are elsewhere". Newer .NET
> versions may already do this for you; adding the line anyway is harmless.

### Step 3: Write the test

Delete `tests/COrb.Api.Tests/UnitTest1.cs` and create `tests/COrb.Api.Tests/TrendingTests.cs`:

```csharp
using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace COrb.Api.Tests;

public class TrendingTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Trending_returns_200()
    {
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/trending");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
```

### Reading the code

- `using System.Net;` gives you `HttpStatusCode`. `using Microsoft.AspNetCore.Mvc.Testing;` gives you
  `WebApplicationFactory`.
- `WebApplicationFactory<Program>` is a test helper that starts your API in memory, exactly as `dotnet run`
  would, but without a real port.
- `: IClassFixture<WebApplicationFactory<Program>>` tells xUnit: "create **one** factory and share it among
  all tests in this class" (starting the API is slow-ish, so you only want to do it once). xUnit then passes
  it into the constructor, as `factory`. (Dependency injection again!)
- `[Fact]` marks a method as a test. xUnit finds and runs every `[Fact]`.
- The test name `Trending_returns_200` describes what should be true. When it fails, the name tells you what
  broke.
- `factory.CreateClient()` gives you an `HttpClient` already pointed at your in-memory API.
- `await client.GetAsync("/api/v1/trending")` sends a real `GET` request.
- `Assert.Equal(expected, actual)` checks they match. If they don't, the test **fails**, and shows you both
  values.

This shape, **arrange** (set up), **act** (do the thing), **assert** (check the result), is how almost every
test is written. The blank lines separate the three parts.

### Step 4: Run the tests

```bash
cd ~/c-orb/server
```

```bash
dotnet test
```

✅ After it builds, you should see a summary like:

```text
Passed!  - Failed:     0, Passed:     1, Skipped:     0, Total:     1
```

**Prove the test can fail.** Change `[HttpGet("trending")]` to `[HttpGet("trendingx")]` and run
`dotnet test` again. It fails with `Expected: OK, Actual: NotFound`. Change it back. A test you've never seen
fail might not be testing anything.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Failed to bind to address http://0.0.0.0:5080: address already in use` | Another copy of the server is already running (maybe in another tab) | Find that tab and press **Ctrl + C**. Or see what's using the port: `lsof -i :5080` |
| `Couldn't find a project to run` | You're in the wrong folder | `cd ~/c-orb/server/src/COrb.Api` |
| Browser shows **404** for `/api/v1/trending` | The route doesn't match, or the controller wasn't found | Check `[Route("api/v1")]` and `[HttpGet("trending")]` spellings. Check the class is `public`, ends in `Controller`, and inherits `ControllerBase`. Check `Program.cs` has both `AddControllers()` and `MapControllers()` |
| Browser shows **400** for `/api/v1/search` | `q` is required | Add `?q=something` |
| App still shows fake data | Expo didn't reload `.env.local` | Stop Expo (**Ctrl + C**) and run `npm run web` again. Check the feature is spelled `search` and the URL has no trailing `/` |
| Browser console: `blocked by CORS policy: No 'Access-Control-Allow-Origin' header` | The web app's origin isn't the one in `WithOrigins` | Look at the web app's address bar. If Expo picked another port (e.g. `8082`, because 8081 was busy), use that in `WithOrigins`. Check `app.UseCors()` comes before `app.MapControllers()` |
| Data appears, but one field (like the thumbnail) is always missing | A spelling difference between the C# property and `types.ts` | Compare names letter by letter. The JSON at `/api/v1/trending` shows exactly what the server sends |
| Warning: `Failed to determine the https port for redirect` | `app.UseHttpsRedirection()` from the template | Harmless. Remove that line from `Program.cs` to silence it |
| Changes to C# don't show up | The server is still running the old code | **Ctrl + C**, then `dotnet run` again (or use `dotnet watch`) |
| Android emulator can't connect | `localhost` means the emulator itself there | Use `http://10.0.2.2:5080` |
| Real phone can't connect | Phone and laptop can't see each other | Same Wi-Fi network; use your laptop's IP; start the server with `--urls http://0.0.0.0:5080`; allow the connection if macOS asks about the firewall |
| `CS0246: The type or namespace name 'WebApplicationFactory<>' could not be found` | The testing package isn't installed in the **test** project, or the `using` is missing | Re-run step 1 of §1.6 from the `server` folder; check the `using` lines |

---

## ✅ Done when

- [ ] `dotnet run` (in `src/COrb.Api`) prints `Now listening on: http://0.0.0.0:5080`.
- [ ] <http://localhost:5080/health> shows `{"status":"ok"}`.
- [ ] <http://localhost:5080/scalar> lists your four Search endpoints, and you've sent a request from it.
- [ ] With `EXPO_PUBLIC_LIVE=search`, the app's Search screen shows trending topics **from your server**
      (you proved it by changing a title).
- [ ] `dotnet test` (in `server`) passes, and you've seen it fail once on purpose.
- [ ] You've made a Git commit: `git add .` then `git commit -m "Stage 1: Hello API"`.

**Check your understanding:** without looking, can you explain what `[HttpGet("trending")]` does, why
`app.UseCors()` is needed for the web app but not the phone, and what `builder.Services.AddControllers()`
vs `app.MapControllers()` each do?

---

**Next:** [Stage 2: Database + the feed →](06-stage-2-database-and-feed.md)
