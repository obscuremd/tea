# Stage 3: Accounts & Login

**Goal:** people can sign up with their email and a 6-digit code, log in, stay logged in, log out, reset a
forgotten password, and fill in the onboarding form. Your API knows **who** is making each request. ★★★

**Before this stage:** [Stage 2](06-stage-2-database-and-feed.md) done: posts come from your database, and
you can create migrations and look at tables in `psql`.

**New ideas in this stage:** authentication vs authorization · password hashing · JWT access tokens ·
claims · refresh tokens · one-time codes · `[Authorize]` · rate limiting · calling another company's API
(sending email) · extension methods in real use.

**Live switch at the end:** add `auth` → `EXPO_PUBLIC_LIVE=search,feed,auth`

> ⚠️ **This stage is about security.** Mistakes here don't show up as errors; they show up as someone else
> reading your users' data. Copy the code carefully, read every "Reading the code" section, and don't take
> shortcuts like storing passwords or codes in plain text "just for now".

---

## Contents

- [3.1 How login works](#31-how-login-works)
- [3.2 Packages and settings](#32-packages-and-settings)
- [3.3 Two new tables](#33-two-new-tables)
- [3.4 Sending email](#34-sending-email)
- [3.5 The token service](#35-the-token-service)
- [3.6 The one-time code service](#36-the-one-time-code-service)
- [3.7 Small shared helpers](#37-small-shared-helpers)
- [3.8 Wiring it up in Program.cs](#38-wiring-it-up-in-programcs)
- [3.9 The AuthController](#39-the-authcontroller)
- [3.10 "Me": the logged-in user's profile](#310-me-the-logged-in-users-profile)
- [3.11 Protecting your endpoints](#311-protecting-your-endpoints)
- [3.12 The app side: refreshing tokens](#312-the-app-side-refreshing-tokens)
- [3.13 Try it](#313-try-it)

---

## 3.1 How login works

Read this section twice. Everything else in the stage is just these ideas written in C#.

### Authentication and authorization

Two long words that sound alike and mean different things:

- **Authentication**: *who are you?* Proving your identity, by logging in.
- **Authorization**: *what are you allowed to do?* Deciding whether *this* person may do *this* thing.

> 🧠 **A nightclub.** At the door, the bouncer checks your ID: that's **authentication**. Inside, a wristband
> says whether you can enter the VIP area: that's **authorization**. Your API does both, on every request.

### Passwords are never stored, only "hashed"

Your database must **never** contain anyone's actual password. If it ever leaked, every user's password
would leak with it, and since people reuse passwords, their email and bank accounts too.

Instead, you store a **hash**. A hash function is like a blender: put in a password, get out a fixed-length
jumble of characters. The same password always gives the same jumble, but **you can't un-blend a
smoothie**: there's no way to get the password back from the hash.

```text
"hunter22"   ──hash──►  AQAAAAIAAYagAAAAEJx3…k9Q==
```

To check a login, you hash what the person typed and compare it with the stored hash. Match → right password.

Good password hashing also adds a random **salt** (so two people with the same password get different
hashes) and is deliberately **slow** (so an attacker can't try billions of guesses a second). Getting all
this right is hard, so **you won't write it**. ASP.NET Core **Identity** does it for you when you call
`users.CreateAsync(user, password)` and `users.CheckPasswordAsync(user, password)`.

### Tokens: proof of login

After someone logs in, the app shouldn't send their password with every single request. Instead, the server
gives the app a **token**: a piece of text that proves "this person logged in recently". The app attaches it
to every request in a header:

```text
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMTkyYTRiOC0…
```

C-Orb uses a kind of token called a **JWT** (*JSON Web Token*, say "jot"). A JWT has three parts separated by
dots:

```text
eyJhbGciOi…   .   eyJzdWIiOiIwMTky…   .   SflKxwRJSMeKKF2QT4fwpM…
   header              payload                  signature
```

- The **header** says how it was signed.
- The **payload** holds **claims**: facts about the user, like `"sub": "0192a4b8-…"` (*sub* = subject = the
  user's ID) and when the token expires. The payload is only *encoded*, not encrypted: **anyone can read
  it**. Never put secrets in a token.
- The **signature** is like a wax seal. It's made from the header, the payload and a **secret key** that only
  your server knows. If anyone changes even one letter of the payload (say, swapping in another user's ID),
  the seal no longer matches, and your server rejects the token.

Because the server can check the seal by itself, **it doesn't need to look anything up in the database** to
know who's calling. That's fast.

### Two tokens: a short one and a long one

There's a catch. If a token is stolen, the thief can use it until it expires. So C-Orb uses two:

| | Access token | Refresh token |
| --- | --- | --- |
| What | A JWT | A long random string |
| Lifetime | **15 minutes** | **30 days** |
| Sent | With **every** request | **Only** to `POST /auth/refresh` |
| Stored on the server? | No (the seal is enough) | Yes, **hashed**, so it can be cancelled |
| If stolen | Useless within 15 minutes | Can be cancelled (log out, password reset) |

> 🧠 **A hotel.** Your room key card (access token) stops working every day, so a lost card isn't a big deal.
> When it stops working, you go to reception with your booking reference (refresh token) and get a new card.
> Reception keeps a list of bookings, so they can cancel yours if needed.

Each time the app uses a refresh token, the server **cancels it and issues a new one** (this is called
**rotation**). An old refresh token that turns up again is a sign it was stolen.

The app keeps both tokens in secure storage on the phone (`expo-secure-store`, already wired up in
`client/lib/api/client.ts`).

### One-time codes (OTP)

To check that an email address really belongs to the person signing up, the server emails a **6-digit
one-time password (OTP)**, and the person types it into the app. The server stores the code **hashed** (just
like passwords), it expires after **10 minutes**, and only **5 attempts** are allowed. 6 digits is a million
possibilities; 5 guesses gives an attacker a 1-in-200,000 chance.

### The whole flow

```text
Sign up:  POST /auth/register {email,password} ─► create user (unconfirmed) ─► email a 6-digit code
          POST /auth/otp/verify {code}           ─► confirm email ─► return tokens (+ needsOnboarding: true)
          POST /users/me/onboarding {...}         ─► save username, names, phone, avatar
Log in:   POST /auth/login {email,password}      ─► return tokens
Use API:  every request sends  Authorization: Bearer <accessToken>   (15-minute lifetime)
Refresh:  POST /auth/refresh {refreshToken}      ─► new access token + NEW refresh token (rotation)
Log out:  POST /auth/logout                      ─► revoke refresh token
```

### Rate limiting

Without limits, someone could try 10,000 passwords a minute against one account, or make your server send
10,000 emails. **Rate limiting** caps how often each caller can hit an endpoint. For login and code
endpoints, C-Orb allows **5 attempts per minute per IP address**. The 6th gets **429 Too Many Requests**.

---

## 3.2 Packages and settings

From the API project folder:

```bash
cd ~/c-orb/server/src/COrb.Api
```

```bash
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
```

This package teaches ASP.NET Core to read and check JWTs on incoming requests.

### The signing key (a secret)

Your server needs a long, random **secret key** to seal tokens. Generate one with:

```bash
openssl rand -base64 64
```

> 🧠 **Reading the code:** `openssl` is a security toolkit built into macOS. `rand -base64 64` prints 64 random
> bytes, written as text. That's far more than the minimum the token library needs (32 bytes).

Copy the output and store it as a user-secret (keep the single quotes):

```bash
dotnet user-secrets set "Jwt:Key" '<paste the random text here>'
```

> ⚠️ **Watch out:** anyone with this key can create tokens that log them in as **any** user. It goes in
> user-secrets now and in an environment variable in production. Never in a file, never in Git.

### The email key (a secret)

You'll send codes by email using **Resend**, an email-sending service with a free tier:

1. Sign up at <https://resend.com>.
2. Create an **API key** in its dashboard.
3. Store it:

```bash
dotnet user-secrets set "Resend:ApiKey" '<your re_… key>'
```

> 💡 **Tip: you don't need email working to develop.** In Development, the server also **prints every code in
> its terminal** (you'll see where in 3.6). So you can sign up even before Resend is set up. Note that until
> you verify your own domain in Resend, it will only deliver to the email address you signed up with, using
> its test sender address.

### The non-secret settings

Token settings that aren't secret go in `appsettings.json`. Add a `"Jwt"` section, so the file looks like
this:

```json
{
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning"
    }
  },
  "AllowedHosts": "*",
  "Jwt": { "Issuer": "c-orb-api", "Audience": "c-orb-app", "AccessTokenMinutes": 15, "RefreshTokenDays": 30 }
}
```

| Setting | Means |
| --- | --- |
| `Issuer` | Who **made** the token: your API. Written into every token and checked on the way back in |
| `Audience` | Who the token is **for**: your app. A token meant for some other system won't be accepted |
| `AccessTokenMinutes` | Access token lifetime |
| `RefreshTokenDays` | Refresh token lifetime |

Your server combines this with the `Jwt:Key` from user-secrets ([settings layers, 2.4](06-stage-2-database-and-feed.md#24-how-your-server-reads-settings)),
so in code `config["Jwt:Key"]` and `config["Jwt:Issuer"]` both work.

---

## 3.3 Two new tables

You need to store refresh tokens and one-time codes. Create `Domain/AuthEntities.cs`:

```csharp
namespace COrb.Api.Domain;

public class RefreshToken
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }
    public required string TokenHash { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}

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
```

### Reading the code

- `RefreshToken.TokenHash`: the **hash** of the token, never the token itself. If your database leaked, the
  hashes would be useless to an attacker.
- `RevokedAt` is `null` while the token is valid, and set to the time it was cancelled (logged out, used,
  password reset).
- `OtpCode.Purpose` stops a code sent for one thing ("verify my email") being used for another ("reset my
  password").
- `Attempts` counts wrong guesses; `UsedAt` marks a code as spent so it can't be used twice.

### Add them to the `DbContext`

In `Data/AppDbContext.cs`, add two `DbSet`s next to the others:

```csharp
public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
public DbSet<OtpCode> OtpCodes => Set<OtpCode>();
```

and, inside `OnModelCreating`, two indexes for the lookups you'll do:

```csharp
b.Entity<RefreshToken>().HasIndex(t => t.TokenHash);                 // "find this refresh token"
b.Entity<OtpCode>().HasIndex(o => new { o.Destination, o.Purpose });  // "find codes for this email"
```

Then create and apply a migration ([how migrations work](06-stage-2-database-and-feed.md#27-migrations-creating-the-tables)):

```bash
dotnet ef migrations add Auth
```

```bash
dotnet ef database update --connection '<your DIRECT key-value connection string>'
```

Check in `psql` with `\dt`: you should now see `RefreshTokens` and `OtpCodes`.

---

## 3.4 Sending email

Sending email is the first time your server calls **another company's API**. It's the same idea as the app
calling yours, just the other way round: your server sends an HTTP request to Resend, with a JSON body.

Create `Features/Auth/EmailSender.cs`:

```csharp
namespace COrb.Api.Features.Auth;

public interface IEmailSender { Task SendAsync(string to, string subject, string text); }

public class ResendEmailSender(HttpClient http, IConfiguration config) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string text)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails")
        {
            Content = JsonContent.Create(new { from = "C-Orb <onboarding@resend.dev>", to = new[] { to }, subject, text }),
        };
        req.Headers.Authorization = new("Bearer", config["Resend:ApiKey"]);
        (await http.SendAsync(req)).EnsureSuccessStatusCode();
    }
}
```

### Reading the code

- `IEmailSender` is an **interface** ([Chapter 3 §15](03-csharp-from-zero.md#15-interfaces)): the promise "I
  can send an email". The rest of your code only ever asks for `IEmailSender`. If you switch from Resend to
  another provider one day, you write a new class and change one line in `Program.cs`.
- `ResendEmailSender` keeps that promise using Resend. It asks for an `HttpClient` (a ready-made object for
  sending HTTP requests) and `IConfiguration` (your settings), both via dependency injection.
- `new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails")` builds a `POST` request to
  Resend's address.
- `JsonContent.Create(new { … })` turns an anonymous object into the JSON body Resend expects:
  `{"from": "...", "to": ["..."], "subject": "...", "text": "..."}`. Inside `new { … }`, writing just
  `subject` is short for `subject = subject`.
- `from`: `onboarding@resend.dev` is Resend's test sender. Once you've verified your own domain in Resend,
  change it to something like `C-Orb <no-reply@yourdomain.com>`.
- `req.Headers.Authorization = new("Bearer", …)` adds `Authorization: Bearer <your API key>`. That's how
  Resend knows the request comes from you. (Same header idea as your own API's tokens!)
- `(await http.SendAsync(req)).EnsureSuccessStatusCode()` sends it, and **throws an exception** if Resend
  answers with an error (4xx or 5xx), so failures don't pass silently.
- `using var req` makes sure the request object is cleaned up afterwards.

---

## 3.5 The token service

This class creates both kinds of token. Create `Features/Auth/TokenService.cs`:

```csharp
using System.Security.Cryptography;
using System.Text;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace COrb.Api.Features.Auth;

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

### Reading the code

#### `CreateAccessToken`: making a JWT

```csharp
var jwt = config.GetSection("Jwt");
```

Grab the `Jwt` section of your settings, so `jwt["Issuer"]` means `Jwt:Issuer`.

```csharp
return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor { … });
```

`JsonWebTokenHandler` is Microsoft's JWT library. You describe the token you want (a
`SecurityTokenDescriptor`) and it builds and seals it.

- `Issuer`, `Audience`: who made it, who it's for (from `appsettings.json`).
- `Expires`: 15 minutes from now. `GetValue<int>(…)` reads a setting and converts it to a number.
- `Claims`: the facts inside the token. **`sub`** (subject) is the user's ID; that's the important one. Your
  code reads it on every request to know who's calling. `unique_name` is the username, handy for logs.
- `SigningCredentials`: how to seal it. `SymmetricSecurityKey` wraps your secret key; `HmacSha256` is the
  sealing method. "Symmetric" means the same key both seals and checks.

#### `CreateRefreshTokenAsync`: making a refresh token

```csharp
var raw = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(64));
```

64 truly random bytes, written as URL-safe text. `RandomNumberGenerator` is the **cryptographically secure**
random generator: unpredictable even to someone who knows how it works. (Never use `Random` for anything
security-related; its output can be predicted.)

```csharp
TokenHash = Hash(raw),
```

Store only the hash. Then `return raw;` hands the real token to the app. **This is the only moment the raw
token exists on the server.**

```csharp
public static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
```

A helper that hashes text with **SHA-256** and returns it as hex (`3FA9…`). It's `static`
([§13](03-csharp-from-zero.md#13-public-private-and-static)) so other classes can call `TokenService.Hash(…)`
without a `TokenService` object.

> 🧠 **Why is SHA-256 fine here but not for passwords?** SHA-256 is fast. For passwords that's bad: people
> choose guessable passwords, and a fast hash lets attackers try billions of guesses. Refresh tokens and
> codes, though, are random and short-lived, so a fast hash is fine for them. Passwords always go through
> Identity's deliberately slow hashing.

---

## 3.6 The one-time code service

Create `Features/Auth/OtpService.cs`:

```csharp
using System.Security.Cryptography;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Auth;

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

### Reading the code

#### `SendAsync`

```csharp
var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
```

A secure random number from 0 to 999,999. `"D6"` formats it as **6 digits with leading zeros**, so 4217
becomes `"004217"`.

```csharp
CodeHash = TokenService.Hash(code), ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(10),
```

Store the hash and an expiry 10 minutes away.

```csharp
if (env.IsDevelopment()) log.LogInformation("OTP for {Destination}: {Code}", destination, code); // dev only!
```

On your laptop only, print the code in the server's terminal, so you can test without checking email. In
production this line does nothing. (Printing codes in production would let anyone who can read your logs log
in as anyone.)

`ILogger` is .NET's logging system. Notice the message uses `{Destination}` placeholders instead of `$"…"`.
That's **structured logging**: the values are kept as separate fields, so later (Stage 10) you can search
your logs for "every message about this email".

```csharp
if (destination.Contains('@'))
    await email.SendAsync(…);
```

If it looks like an email address, email it. Phone numbers (SMS) come in Stage 9.

#### `VerifyAsync`

```csharp
var otp = await db.OtpCodes
    .Where(o => o.Destination == destination && o.Purpose == purpose && o.UsedAt == null && o.ExpiresAt > DateTimeOffset.UtcNow)
    .OrderByDescending(o => o.ExpiresAt)
    .FirstOrDefaultAsync();
```

Find the newest code for this email and purpose that's **unused** and **not expired**.

```csharp
if (otp is null || otp.Attempts >= 5) return false;
otp.Attempts++;
```

No valid code, or already 5 wrong guesses? Fail. Otherwise count this attempt **before** checking it, so
every guess counts, right or wrong.

```csharp
var ok = otp.CodeHash == TokenService.Hash(code);
if (ok) otp.UsedAt = DateTimeOffset.UtcNow;
```

Hash what the person typed and compare with the stored hash. If it matches, mark the code as used so it can't
be used again.

---

## 3.7 Small shared helpers

Three small pieces used by the controllers. Each one is short; each one saves repeating the same lines in
many places.

### Reading the logged-in user: `Common/ClaimsExtensions.cs`

When a request arrives with a valid token, ASP.NET Core puts its claims into the controller's **`User`**
property (a `ClaimsPrincipal`: "the person making this request"). This helper pulls out the user's ID:

```csharp
using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace COrb.Api.Common;

public static class ClaimsExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal user) =>
        Guid.Parse(user.FindFirst(JwtRegisteredClaimNames.Sub)!.Value);

    public static Guid? GetUserIdOrNull(this ClaimsPrincipal user) =>
        Guid.TryParse(user.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id) ? id : null;
}
```

These are **extension methods** ([Chapter 3 §23](03-csharp-from-zero.md#23-extension-methods)): thanks to
`this ClaimsPrincipal user`, any controller can write `User.GetUserId()`.

- `user.FindFirst(JwtRegisteredClaimNames.Sub)` finds the `sub` claim (the user's ID) in the token.
- `GetUserId()` is for endpoints where login is **required**: there must be a user, so it uses `!` and
  `Guid.Parse`.
- `GetUserIdOrNull()` is for endpoints where login is **optional**: it returns `null` instead of crashing when
  nobody's logged in.

### The user DTO: `Common/UserDto.cs`

The app's full `User` type (in `client/lib/api/types.ts`) has more fields than `UserSummaryDto`. This is its
C# twin, with a helper that builds one from an `AppUser`:

```csharp
using COrb.Api.Domain;

namespace COrb.Api.Common;

/// Mirrors the app's `User` type in client/lib/api/types.ts.
public record UserDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsVerified,
    string Email, string? Phone, string? Bio, string? Location, string? Website, string? CoverUrl,
    int FollowersCount, int FollowingCount, int PostsCount, int TaggedCount, int WishlistCount,
    bool IsFollowing, int Points, string Rank)
{
    public static UserDto From(AppUser u) => new(
        u.Id, u.DisplayName, u.UserName ?? "", u.AvatarUrl, u.IsVerified,
        u.Email ?? "", u.PhoneNumber, u.Bio, u.Location, u.Website, u.CoverUrl,
        u.FollowersCount, u.FollowingCount,
        0, 0, 0,          // posts, tagged and wishlist counts: filled in by later stages
        false,            // isFollowing: you can't follow yourself
        u.Points,
        "Casual");        // rank: Stage 9 calculates it from points
}
```

`From` is a **static factory method**: a method on the type that builds an instance from something else. You
call it as `UserDto.From(user)`.

### Identity errors as a 400: `Common/IdentityResultExtensions.cs`

When Identity refuses something (password too short, email already used), it returns an `IdentityResult`
with a list of errors. This turns that list into the standard **validation problem** JSON the app knows how to
display:

```csharp
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Common;

public static class IdentityResultExtensions
{
    /// Identity's errors → { "errors": { "PasswordTooShort": ["Passwords must be at least 8 characters."] } }
    public static ValidationProblemDetails ToProblemDetails(this IdentityResult result) =>
        new(result.Errors
            .GroupBy(e => e.Code)
            .ToDictionary(g => g.Key, g => g.Select(e => e.Description).ToArray()));
}
```

`GroupBy` collects errors with the same `Code` together, and `ToDictionary` makes the `{ code: [messages] }`
shape. In a controller you'll write `return ValidationProblem(result.ToProblemDetails());`.

---

## 3.8 Wiring it up in Program.cs

Now register everything with dependency injection and add the new middleware. Here's the whole of
`Program.cs` after this stage. New lines are marked `// NEW`:

```csharp
using System.Text;                                             // NEW
using System.Threading.RateLimiting;                           // NEW
using COrb.Api.Data;
using COrb.Api.Domain;                                         // NEW
using COrb.Api.Features.Auth;                                  // NEW
using Microsoft.AspNetCore.Authentication.JwtBearer;           // NEW
using Microsoft.AspNetCore.Identity;                           // NEW
using Microsoft.AspNetCore.RateLimiting;                       // NEW
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;                          // NEW
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// ── Services ──
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins("http://localhost:8081")
    .AllowAnyHeader()
    .AllowAnyMethod()));
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// Users and passwords (ASP.NET Core Identity)                 // NEW (this whole block)
builder.Services.AddIdentityCore<AppUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8;
        o.Password.RequireNonAlphanumeric = false;
        o.Lockout.MaxFailedAccessAttempts = 5;
    })
    .AddEntityFrameworkStores<AppDbContext>()
    .AddDefaultTokenProviders();                              // for password-reset tokens
builder.Services.AddDataProtection();
builder.Services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromMinutes(15));

// Login tokens (JWT)                                           // NEW (this whole block)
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

// 5 attempts per minute per IP on login/OTP endpoints (stops password guessing & SMS/email bombing)  // NEW
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
});

// Your own services                                            // NEW
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<OtpService>();
builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();

var app = builder.Build();

// ── Development only: fill an empty database with sample data ──
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await Seed.RunAsync(db);
}

// ── Middleware pipeline ──
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}
app.UseExceptionHandler();
app.UseStaticFiles();
app.UseCors();
app.UseRateLimiter();                                          // NEW
app.UseAuthentication();                                       // NEW
app.UseAuthorization();                                        // NEW
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

public partial class Program { }
```

### Reading the code

#### Identity

```csharp
builder.Services.AddIdentityCore<AppUser>(o => { … })
```

Switch on Identity's user management for `AppUser`, with your rules: every email must be unique, passwords at
least 8 characters (symbols not required), and an account **locks for a while after 5 wrong passwords**.

- `.AddEntityFrameworkStores<AppDbContext>()`: store users in your database (the `AspNetUsers` table you
  created in Stage 2).
- `.AddDefaultTokenProviders()`: lets Identity create secure one-off tokens, which you'll use for password
  resets.
- `AddDataProtection()`: the encryption system those tokens rely on.
- `Configure<DataProtectionTokenProviderOptions>(…)`: password-reset tokens expire after 15 minutes (the
  default is a whole day).

This also makes **`UserManager<AppUser>`** available through dependency injection. That's the class with all
the user methods: `CreateAsync`, `FindByEmailAsync`, `CheckPasswordAsync`, `ResetPasswordAsync`…

#### Checking tokens

```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => { … });
```

"Requests prove who they are with **Bearer** tokens (JWTs) in the `Authorization` header." Inside:

- `MapInboundClaims = false`: keep claim names exactly as they are in the token (`sub`). Without it, .NET
  renames `sub` to a long legacy name, and your `GetUserId()` wouldn't find it.
- `TokenValidationParameters`: what makes a token acceptable. It must have been made by your `Issuer`, for
  your `Audience`, and be sealed with **your** key. (Expiry is checked automatically.)
- `ClockSkew = TimeSpan.FromSeconds(30)`: allow for clocks on different computers being up to 30 seconds
  apart. (The default is 5 minutes, which would let "15-minute" tokens live for 20.)
- The `Events` block is for real-time chat in Stage 6, where tokens arrive differently. You can ignore it for
  now.

#### Rate limiting

```csharp
o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
    ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
    _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
```

Defines a policy named `"auth"`:

- **Partitioned** by IP address: each caller gets their own allowance.
- A **fixed window** limiter: picture a turnstile that lets 5 people through, then locks until the minute is
  up, then resets.
- Anyone over the limit gets `RejectionStatusCode`: **429**.

The policy does nothing until you attach it to endpoints with `[EnableRateLimiting("auth")]` (next section).

#### Your services

```csharp
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<OtpService>();
builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();
```

Make your three classes available through dependency injection. `TokenService` and `OtpService` are
**scoped** because they use the (scoped) `AppDbContext`. `AddHttpClient<IEmailSender, ResendEmailSender>()`
means "when anyone asks for an `IEmailSender`, give them a `ResendEmailSender`, with a properly managed
`HttpClient`".

#### The middleware order

```csharp
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
```

Back to the airport security line ([Stage 1](05-stage-1-hello-api.md#the-middleware-half)). The order matters:

1. **CORS** first, so browsers get their "you're allowed" answer.
2. **Rate limiting**, to turn away floods before doing any real work.
3. **Authentication**: read the token and work out **who** this is (fills in `User`).
4. **Authorization**: check whether that person may use this endpoint. It must come **after**
   authentication; you can't check someone's wristband before checking their ID.
5. Finally, your controllers.

Run `dotnet build` now. Fix any errors before continuing.

---

## 3.9 The AuthController

This controller implements every login-related endpoint the app calls (see `client/lib/api/auth.ts`). Create
`Features/Auth/AuthController.cs`:

```csharp
using COrb.Api.Common;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Auth;

public record RegisterRequest(string Email, string Password);
public record LoginRequest(string Email, string Password);
public record SendOtpRequest(string Destination, string Purpose);
public record VerifyOtpRequest(string Destination, string Code, string Purpose);
public record RefreshRequest(string RefreshToken);
public record ForgotPasswordRequest(string Email);
public record VerifyResetOtpRequest(string Email, string Code);
public record ResetPasswordRequest(string ResetToken, string NewPassword);

public record AuthTokens(string AccessToken, string RefreshToken, int ExpiresIn);
public record AuthResponse(string AccessToken, string RefreshToken, int ExpiresIn, UserDto User, bool NeedsOnboarding);
public record ResetTokenResponse(string ResetToken);

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController(UserManager<AppUser> users, TokenService tokens, OtpService otp, AppDbContext db) : ControllerBase
{
    private const int AccessTokenSeconds = 15 * 60;   // keep in step with Jwt:AccessTokenMinutes

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest req)
    {
        var user = new AppUser { Email = req.Email, UserName = $"user{Random.Shared.Next(100000, 999999)}", DisplayName = "" };
        var result = await users.CreateAsync(user, req.Password); // hashes the password for you
        if (!result.Succeeded) return ValidationProblem(result.ToProblemDetails());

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
        return await IssueTokensAsync(user);
    }

    [HttpPost("otp/send")]
    public async Task<IActionResult> SendOtp(SendOtpRequest req)
    {
        await otp.SendAsync(req.Destination, req.Purpose);
        return NoContent();
    }

    [HttpPost("otp/verify")]
    public async Task<ActionResult<AuthResponse>> VerifyOtp(VerifyOtpRequest req)
    {
        var user = await users.FindByEmailAsync(req.Destination);
        if (user is null || !await otp.VerifyAsync(req.Destination, req.Purpose, req.Code))
            return Problem("That code is wrong or has expired", statusCode: 400);

        if (!user.EmailConfirmed)
        {
            user.EmailConfirmed = true;
            await users.UpdateAsync(user);
        }
        return await IssueTokensAsync(user);
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthTokens>> Refresh(RefreshRequest req)
    {
        var hash = TokenService.Hash(req.RefreshToken);
        var stored = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash);
        if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt < DateTimeOffset.UtcNow)
            return Problem("Please log in again", statusCode: 401);

        var user = await users.FindByIdAsync(stored.UserId.ToString());
        if (user is null) return Problem("Please log in again", statusCode: 401);

        stored.RevokedAt = DateTimeOffset.UtcNow;   // rotation: this refresh token is now used up
        await db.SaveChangesAsync();
        return new AuthTokens(tokens.CreateAccessToken(user), await tokens.CreateRefreshTokenAsync(user.Id), AccessTokenSeconds);
    }

    [HttpPost("logout"), Authorize]
    public async Task<IActionResult> Logout()
    {
        await RevokeAllRefreshTokensAsync(User.GetUserId());
        return NoContent();
    }

    [HttpPost("password/forgot")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest req)
    {
        if (await users.FindByEmailAsync(req.Email) is not null)
            await otp.SendAsync(req.Email, "reset");
        return NoContent();   // same answer either way, so nobody can test which emails have accounts
    }

    [HttpPost("password/verify-otp")]
    public async Task<ActionResult<ResetTokenResponse>> VerifyResetOtp(VerifyResetOtpRequest req)
    {
        var user = await users.FindByEmailAsync(req.Email);
        if (user is null || !await otp.VerifyAsync(req.Email, "reset", req.Code))
            return Problem("That code is wrong or has expired", statusCode: 400);

        var identityToken = await users.GeneratePasswordResetTokenAsync(user);
        return new ResetTokenResponse($"{user.Id}:{identityToken}");
    }

    [HttpPost("password/reset")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest req)
    {
        var parts = req.ResetToken.Split(':', 2);
        var user = parts.Length == 2 && Guid.TryParse(parts[0], out var userId)
            ? await users.FindByIdAsync(userId.ToString())
            : null;
        if (user is null) return Problem("This reset has expired. Please start again.", statusCode: 400);

        var result = await users.ResetPasswordAsync(user, parts[1], req.NewPassword);
        if (!result.Succeeded) return ValidationProblem(result.ToProblemDetails());

        await RevokeAllRefreshTokensAsync(user.Id);   // log out every device
        return NoContent();
    }

    private async Task<AuthResponse> IssueTokensAsync(AppUser user) =>
        new(tokens.CreateAccessToken(user), await tokens.CreateRefreshTokenAsync(user.Id),
            AccessTokenSeconds, UserDto.From(user), user.NeedsOnboarding);

    private Task RevokeAllRefreshTokensAsync(Guid userId) =>
        db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, DateTimeOffset.UtcNow));
}
```

### Reading the code

#### The records

One record per JSON shape, in or out. Compare them with `client/lib/api/auth.ts` and `types.ts`: for example,
`AuthResponse` produces `{ accessToken, refreshToken, expiresIn, user, needsOnboarding }`, exactly the app's
`AuthResponse` type.

#### The class

```csharp
[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController(UserManager<AppUser> users, TokenService tokens, OtpService otp, AppDbContext db) : ControllerBase
```

- Every path starts with `/api/v1/auth`.
- `[EnableRateLimiting("auth")]` on the **class** applies the 5-per-minute limit to **every** action in it.
- Four things arrive by dependency injection: Identity's `UserManager`, and your token service, code service
  and database.

#### `Register`

```csharp
var user = new AppUser { Email = req.Email, UserName = $"user{Random.Shared.Next(100000, 999999)}", DisplayName = "" };
var result = await users.CreateAsync(user, req.Password);
```

Identity requires a username, but people only choose theirs during onboarding, so give them a temporary
random one (`user483920`). `CreateAsync` checks your password rules, checks the email isn't taken, **hashes the
password** and saves the user. It returns an `IdentityResult` saying whether it worked.

```csharp
if (!result.Succeeded) return ValidationProblem(result.ToProblemDetails());
```

If not (password too short, email taken…), answer **400** with the reasons, using the helper from 3.7.

```csharp
await otp.SendAsync(req.Email, "verify");
return Ok(new { otpSentTo = req.Email });
```

Send the verification code and tell the app where it went.

#### `Login`

```csharp
if (user is null || await users.IsLockedOutAsync(user) || !await users.CheckPasswordAsync(user, req.Password))
{
    if (user is not null) await users.AccessFailedAsync(user);
    return Problem("Invalid email or password", statusCode: 401);
}
```

Three ways to fail: no such user, account locked, or wrong password. `||` stops at the first `true`, so the
password is only checked if the user exists and isn't locked. On failure, `AccessFailedAsync` counts the
attempt (5 → locked).

**Notice the error message.** It never says *which* part was wrong. If it said "no account with that email",
anyone could use your login form to find out who has a C-Orb account.

```csharp
await users.ResetAccessFailedCountAsync(user);
return await IssueTokensAsync(user);
```

Success: reset the failure counter and hand out tokens.

#### `VerifyOtp`

Check the code. If it's right and the email isn't confirmed yet, confirm it. Then issue tokens: the user is
now logged in, and `needsOnboarding: true` tells the app to show the onboarding form.

#### `Refresh`

```csharp
var hash = TokenService.Hash(req.RefreshToken);
var stored = await db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash);
if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt < DateTimeOffset.UtcNow)
    return Problem("Please log in again", statusCode: 401);
```

You never stored the raw token, so hash what the app sent and look for **that**. Missing, cancelled or
expired → **401**, and the app sends the user to the login screen.

```csharp
stored.RevokedAt = DateTimeOffset.UtcNow;
```

**Rotation**: cancel the token that was just used, then issue a brand-new pair.

#### `Logout`

```csharp
[HttpPost("logout"), Authorize]
```

`[Authorize]` means you must be logged in to call this (you can't log out if you're not in). Then cancel all
of this user's refresh tokens. Their current access token still works for up to 15 minutes, which is why
it's kept so short.

#### Forgot / reset password

A three-step flow, matching the app's screens:

1. **`password/forgot`**: if the email has an account, send a code with purpose `"reset"`. **Always answer
   204**, whether or not the account exists, for the same reason as the login message.
2. **`password/verify-otp`**: check the code. If it's right, ask Identity for a secure, 15-minute
   **password-reset token**, and send it to the app joined to the user's ID: `"<userId>:<token>"`.
3. **`password/reset`**: split that back apart at the first `:` (`Split(':', 2)` means "into at most 2
   pieces"), find the user, and let Identity check the token and set the new password with
   `ResetPasswordAsync`. Then cancel all their refresh tokens: if someone else had access to the account,
   they're now logged out everywhere.

`Guid.TryParse(parts[0], out var userId)` checks the first piece really is a Guid before using it. Never
assume input from the app is well-formed.

#### The private helpers

`IssueTokensAsync` and `RevokeAllRefreshTokensAsync` are `private`: only this controller uses them. They exist
because the same steps were needed in several actions. Writing them once means fixing them once.

---

## 3.10 "Me": the logged-in user's profile

The app (with `auth` live) also calls two user endpoints: `GET /api/v1/users/me` when it starts, and
`POST /api/v1/users/me/onboarding` when the onboarding form is submitted. Create
`Features/Users/MeController.cs`:

```csharp
using COrb.Api.Common;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Features.Users;

public record OnboardingRequest(string Username, string FirstName, string LastName, string Phone, string Address, string? AvatarUrl);

[ApiController]
[Route("api/v1/users/me")]
[Authorize]
public class MeController(UserManager<AppUser> users) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<UserDto>> Get()
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null) return NotFound();
        return UserDto.From(user);
    }

    [HttpPost("onboarding")]
    public async Task<ActionResult<UserDto>> Onboarding(OnboardingRequest req)
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null) return NotFound();

        var renamed = await users.SetUserNameAsync(user, req.Username.Trim());
        if (!renamed.Succeeded) return ValidationProblem(renamed.ToProblemDetails());   // e.g. username taken

        user.DisplayName = $"{req.FirstName.Trim()} {req.LastName.Trim()}".Trim();
        user.PhoneNumber = req.Phone;
        user.Location = req.Address;
        user.AvatarUrl = req.AvatarUrl;
        user.NeedsOnboarding = false;
        await users.UpdateAsync(user);
        return UserDto.From(user);
    }
}
```

### Reading the code

- `[Authorize]` on the class: every action requires a logged-in user. Without a valid token, ASP.NET Core
  answers **401** before your code even runs.
- `User.GetUserId()`: who's calling, from their token (the helper from 3.7).
- `SetUserNameAsync` changes the username **and** checks it's not already taken (Identity enforces unique
  usernames). If it's taken, the app gets a 400 with the reason.
- `NeedsOnboarding = false`: next time they log in, the app goes straight to Home.

> 💡 **Tip:** notice `if (user is null) return NotFound(); return UserDto.From(user);` instead of a one-line
> `? :`. A `? :` needs both sides to be the same type, and `NotFound()` and a `UserDto` aren't, so it doesn't
> compile. Two separate `return`s work because `ActionResult<UserDto>` accepts either.

---

## 3.11 Protecting your endpoints

Now that you know who's calling, replace Stage 2's "pretend to be the first user" hack.

### The feed

In `Features/Feed/FeedController.cs`:

1. Add `using Microsoft.AspNetCore.Authorization;` at the top.
2. Put `[Authorize]` above the class, next to `[ApiController]`.
3. Replace the `CurrentUserId` line with:

```csharp
private Guid? CurrentUserId => User.GetUserIdOrNull();
```

Everything else in the controller keeps working, because it was already using `CurrentUserId`.

### Uploads

In `Features/Media/MediaController.cs`:

1. Add `using COrb.Api.Common;` and `using Microsoft.AspNetCore.Authorization;` at the top.
2. Put `[Authorize]` above the class.
3. Replace `var me = db.Users.Select(u => u.Id).First();` with:

```csharp
var me = User.GetUserId();
```

### Public endpoints

Some endpoints should stay open to everyone, like the trending list. Either leave `[Authorize]` off that
controller, or, when a controller has `[Authorize]`, mark the exceptions with `[AllowAnonymous]`:

```csharp
[HttpGet("trending"), AllowAnonymous]
```

The [API contract](reference/api-contract.md) marks every endpoint that needs login with 🔒.

> ⚠️ **Watch out: `feed` now needs `auth`.** Once the feed has `[Authorize]`, it only answers requests that
> carry a token, and the app only sends real tokens when `auth` is live. Use
> `EXPO_PUBLIC_LIVE=search,feed,auth` from now on. With `feed` but not `auth`, the feed gets **401**.

> ⚠️ **Watch out: seeded users can't log in.** The Stage 2 seed created users without passwords. That's fine:
> they're there to fill the feed. Sign up a real account for yourself in the app.

---

## 3.12 The app side: refreshing tokens

When an access token expires (after 15 minutes), every request starts getting **401**. The app should then
quietly use its refresh token to get a new pair and **retry**, without the user noticing. There's a
placeholder for this in `client/lib/api/client.ts`:

```ts
// TODO(backend step 4): on 401, call POST /auth/refresh with the refresh token, then retry once.
```

This is TypeScript, but the logic is simple. In words:

1. A request comes back with **401**, and we haven't already retried it.
2. Read the saved refresh token and send it to `POST /auth/refresh`.
3. If that works, save the new tokens and **send the original request again, once**.
4. If it fails, clear the saved tokens, so the user has to log in again.

Here's one way to write it. Add this function above `send` in `client.ts`:

```ts
async function refreshTokens(): Promise<boolean> {
  const refresh = await storage.get(REFRESH_KEY);
  if (!refresh) return false;
  const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: refresh }),
  });
  if (!res.ok) {
    await tokenStore.clear();
    return false;
  }
  const tokens = (await res.json()) as { accessToken: string; refreshToken: string };
  await tokenStore.save(tokens.accessToken, tokens.refreshToken);
  return true;
}
```

There's one subtlety. When a token expires, **several** requests often fail at the same moment (a screen
loads the feed, stories and notifications together). If each of them refreshed separately, the first would
use up the refresh token (rotation!), and the others would be refused and log the user out. So make sure only
**one** refresh happens at a time, and everyone else waits for it:

```ts
let refreshing: Promise<boolean> | null = null;

function refreshTokensOnce(): Promise<boolean> {
  refreshing ??= refreshTokens().finally(() => {
    refreshing = null;
  });
  return refreshing;
}
```

(`a ??= b` means "if `a` is empty, set it to `b`". The first failing request starts the refresh; the others
find it already running and wait for the same result.)

Then give `send` an extra parameter, `retried = false`, and replace the `TODO` line with:

```ts
if (res.status === 401 && !retried && path !== '/auth/refresh' && (await refreshTokensOnce())) {
  return send<T>(method, path, body, query, true);
}
```

The `retried` flag makes sure a request is retried **once** at most, so a broken refresh can't loop forever.

---

## 3.13 Try it

1. Restart the server. Set `EXPO_PUBLIC_LIVE=search,feed,auth` in `client/.env.local` and restart Expo.
2. **Sign up** with your own email and a password of at least 8 characters.
3. Look in the **server's terminal** for a line like `OTP for you@example.com: 004217` (or check your email).
   Type the code into the app.
4. Fill in **onboarding**. You land on Home, and the feed loads with your token.
5. **Log out**, then **log back in** with your password.
6. **Forgot password**: request a code, enter it, choose a new password, and log in with it.
7. **Rate limiting**: try logging in with a wrong password six times within a minute. The sixth attempt gets
   **429**.

### Look at a token

Copy an access token (from the app's Network tab: open a request and find its `Authorization` header) and
paste it into <https://jwt.io>. You'll see the payload in plain text: your `sub`, `unique_name`, and `exp`
(expiry time, in seconds since 1970). This is why you never put secrets in a token. (Only paste tokens from
your own development server into sites like this, never production ones.)

### Try it in Scalar

Scalar can send tokens too: call `POST /api/v1/auth/login`, copy the `accessToken` from the response, then
look for Scalar's **Authentication** / **Auth** section and choose **Bearer** with that token. Now 🔒 endpoints
like `GET /api/v1/users/me` work from Scalar.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Every 🔒 request gets **401** | No token sent, token expired, or the token's issuer/audience/key don't match | Check the app has `auth` live. Check `appsettings.json` has the `Jwt` section and user-secrets has `Jwt:Key`. Check `UseAuthentication()` comes before `UseAuthorization()` |
| `ArgumentNullException` mentioning `s` or a key, on the first 🔒 request | `Jwt:Key` isn't set | `dotnet user-secrets set "Jwt:Key" '…'` in `src/COrb.Api` |
| `IDX10720` / key size error | The key is too short | Use `openssl rand -base64 64` |
| `GetUserId()` crashes with `NullReferenceException` | The `sub` claim wasn't found | Check `o.MapInboundClaims = false;` is in `AddJwtBearer`. Check the endpoint has `[Authorize]` (without it, `User` may be empty) |
| `Unable to resolve service for type 'UserManager…'` | Identity isn't registered | Check the `AddIdentityCore<AppUser>(…)` block in `Program.cs` |
| `Unable to resolve service for type '…IEmailSender'` | Email sender isn't registered | `builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>();` |
| Sign-up fails with **500** and `Response status code does not indicate success: 4xx` | Resend refused the email (bad key, or sending to an address it won't deliver to yet) | Check `Resend:ApiKey`. While testing, sign up with the email you registered at Resend, or temporarily wrap the email call in `try`/`catch` and rely on the code printed in the terminal |
| Code is always "wrong or expired" | Wrong purpose, more than 10 minutes passed, or 5 wrong attempts used up | Request a new code. Check the purpose the app sends matches what the server stored (`verify` for sign-up, `reset` for passwords) |
| `No IUserTwoFactorTokenProvider named 'Default' is registered` on password reset | Token providers aren't registered | Add `.AddDefaultTokenProviders()` after `.AddEntityFrameworkStores<AppDbContext>()` |
| **429** while testing normally | You hit the 5-per-minute limit | Wait a minute |
| Feed shows **401** after switching on `auth` | You're not logged in, or the token expired and refresh isn't implemented yet | Log in again; implement 3.12 |
| `relation "RefreshTokens" does not exist` | The `Auth` migration wasn't applied | `dotnet ef database update --connection '…'` |

---

## ✅ Done when

With `EXPO_PUBLIC_LIVE=search,feed,auth`:

- [ ] You can sign up; the code appears in the server terminal (or your email); entering it logs you in.
- [ ] Onboarding saves, and you land on Home.
- [ ] You can log out and log back in.
- [ ] Forgot-password works end to end, and the old password no longer works.
- [ ] The 6th wrong login within a minute gets **429**.
- [ ] Liking a post and creating a post use **your** account (check `AuthorId` in `psql`).
- [ ] After 15 minutes, the app keeps working (token refresh, 3.12).
- [ ] `Jwt:Key` and `Resend:ApiKey` are only in user-secrets.
- [ ] Git commit: `git commit -am "Stage 3: accounts and login"` (or `git add .` first if you created new files).

**Check your understanding:** can you explain the difference between authentication and authorization; why
passwords are hashed with a slow hash but refresh tokens with a fast one; why the access token lasts 15
minutes; and why the login error never says which part was wrong?

---

**Next:** [Stage 3.5: Topics & the "For You" feed →](08-stage-3.5-for-you-feed.md)
