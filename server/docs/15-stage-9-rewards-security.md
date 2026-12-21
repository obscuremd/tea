# Stage 9: Rewards, Social Login, 2FA & Background Jobs

**Goal:** a points and badges system, "Continue with Google/Apple", two-factor authentication, login by text
message, and a proper system for background jobs. ★★★★

**Before this stage:** [Stage 3](07-stage-3-accounts-and-login.md) (Identity, tokens, codes). The points engine
uses posts, likes and comments from Stages 2 and 4.

**New ideas in this stage:** durable job queues · append-only event tables · ID tokens from other companies ·
authenticator-app codes (TOTP).

**Live switch at the end:** add `rewards`

---

## 9.1 Background jobs with Hangfire

You've written two kinds of background work so far: a `BackgroundService` with a timer (Stage 3.5's nightly
fade) and an in-memory queue (Stage 4.5's videos). Both have the same weaknesses:

- **They forget.** Jobs waiting in memory vanish when the server restarts.
- **They don't retry.** A job that fails because of a brief network blip just fails.
- **They run once per server.** With three servers, the nightly job runs three times.

> 🧠 **New idea: a durable job queue.** **Hangfire** stores jobs **in your database**. A job survives restarts,
> is retried automatically if it fails, runs on exactly one server even if you have several, and can be
> scheduled ("every day at 3 a.m."). It comes with a **dashboard** web page where you can see every job,
> what failed, and why.

Install it (it uses Postgres for storage):

```bash
dotnet add package Hangfire.AspNetCore
```

```bash
dotnet add package Hangfire.PostgreSql
```

Then configure it in `Program.cs` following the Hangfire.PostgreSql README (point it at your connection string),
and use it for:

| Job | When |
| --- | --- |
| Points calculation | After posts, likes, comments, signups |
| Notification fan-out and push sending | After the action that causes them |
| Story cleanup, interest fade, upload cleanup | Every night |
| Paystack reconciliation | Every day |
| Emails | Instead of sending during the request |
| **Video processing** | Replace Stage 4.5's `VideoQueue` |

For video, the change is one line where you used to enqueue:

```csharp
BackgroundJob.Enqueue<VideoProcessor>(v => v.ProcessAsync(mediaId, CancellationToken.None));
```

Hangfire saves "call `VideoProcessor.ProcessAsync` with this media ID" in the database, and a Hangfire worker
picks it up. A failed video is retried automatically, and a restart never loses a job. (`VideoProcessor` is the
`ProcessAsync` part of Stage 4.5's worker, moved into its own class.)

Recurring jobs replace the `PeriodicTimer` loops:

```csharp
RecurringJob.AddOrUpdate<InterestDecay>("interest-decay", j => j.RunAsync(), Cron.Daily(3));   // 03:00 every day
```

> ⚠️ **Watch out: protect the dashboard.** The Hangfire dashboard (`/hangfire`) shows your jobs' data and can
> re-run them. In production it must only be reachable by you (an admin login), never by the public.

---

## 9.2 The points engine

The rewards screen (s67) gives points for activity: posting (+5), likes (+1), comments (+1), signing up (+1).
Points unlock ranks and badges.

### Append-only events

Just like the wallet ledger (Stage 8), **don't** just add to a number. Record each award as an event:

```text
PointEvents(Id, UserId, Type, Points, SourceId, CreatedAt)     unique (UserId, Type, SourceId)
```

- **Append-only** means rows are only ever added, never changed or deleted. The history is always there to
  check.
- `SourceId` is the thing that earned the points (the post, the like…).
- The **unique** constraint on `(UserId, Type, SourceId)` makes it impossible to earn twice for the same thing:
  like a post, unlike it, like it again, and the second award is refused by the database.

### The flow

1. When something point-worthy happens, enqueue a Hangfire job (so the request doesn't wait).
2. The job inserts the `PointEvent` (if the unique constraint refuses it, stop: already awarded) and adds the
   points to `AspNetUsers.Points`, in one transaction.
3. It checks the rank thresholds, and if the user just crossed one, updates their rank and sends a "Badge
   Upgraded" notification.
4. **Monetisation eligibility** (≥ 200 followers, ≥ 50 points, ≥ 2,000 engagements) is checked by a nightly job.

`UserDto.From` (Stage 3) currently returns `"Casual"` for everyone; now it can work out the real rank from the
points.

---

## 9.3 "Continue with Google / Apple"

> 🧠 **New idea: an ID token.** When someone taps "Continue with Google", the **app** talks to Google, the person
> logs in there, and Google gives the app an **ID token**: a JWT, just like yours from Stage 3, but **signed by
> Google**, saying "this is user 1234, email ada@gmail.com". Your server checks Google's signature, and if it's
> genuine, trusts the email inside.

1. The app gets an ID token from the provider (`expo-auth-session` for Google, `expo-apple-authentication` for
   Apple).
2. It sends it to `POST /auth/external/{provider}` (`{ idToken }`).
3. Your API **verifies the token's signature** against the provider's public keys:
   - Google: the `Google.Apis.Auth` package, `GoogleJsonWebSignature.ValidateAsync(idToken, settings)` (with
     your Google client ID as the expected audience).
   - Apple: validate it against Apple's published public keys.
4. Find the user by that provider's user ID (Identity's `AspNetUserLogins` table links them), or by email, or
   create a new user.
5. Return normal C-Orb tokens, exactly like `Login` in Stage 3.

> ⚠️ **Watch out:** **never** accept an ID token without verifying its signature and audience. Otherwise anyone
> could type up a fake token saying they're anyone.

---

## 9.4 Two-factor authentication (authenticator apps)

> 🧠 **New idea: TOTP.** Authenticator apps (Google Authenticator, Authy…) show a 6-digit code that changes every
> 30 seconds. When you switch on 2FA, the server and the app share a **secret** (via a QR code). From then on,
> both calculate the code from that secret plus the current time, so they always agree, without talking to each
> other. **TOTP** stands for *Time-based One-Time Password*.

Identity already supports this. The token providers it needs were switched on in Stage 3
(`.AddDefaultTokenProviders()` and `AddDataProtection()`), so:

- **Turning it on:** `users.GetAuthenticatorKeyAsync(user)` (after `ResetAuthenticatorKeyAsync` the first time)
  gives the secret. Show it in the app as a QR code containing an `otpauth://totp/C-Orb:<email>?secret=<key>&issuer=C-Orb`
  link. The user scans it, then types a code to prove it works:
  `users.VerifyTwoFactorTokenAsync(user, TokenOptions.DefaultAuthenticatorProvider, code)`. If it's right,
  `users.SetTwoFactorEnabledAsync(user, true)`.
- **Logging in:** if `user.TwoFactorEnabled`, `Login` doesn't return tokens yet; it asks for a code, checks it with
  the same `VerifyTwoFactorTokenAsync`, then returns tokens.
- **Turning it off** from Edit Profile: require a current code first.

---

## 9.5 Login by text message

Termii's API sends SMS codes in Nigeria. It plugs into `OtpService` (Stage 3) where the comment says
`// else: Termii SMS (Stage 9)`, with purpose `login`.

> ⚠️ **Watch out: SMS costs real money per message.** Rate-limit it hard (per phone number **and** per IP), or
> someone can run up your bill by requesting thousands of codes.

---

## ✅ Done when

With `rewards` live:

- [ ] Points and ranks update after actions, and earning twice for the same thing is impossible.
- [ ] Background work runs in Hangfire, survives a restart, and failed jobs retry.
- [ ] The Hangfire dashboard is protected.
- [ ] Google and Apple login work on a real device.
- [ ] 2FA can be switched on and off from Edit Profile, and login asks for the code when it's on.
- [ ] Git commit.

**Check your understanding:** can you explain what Hangfire gives you that a `BackgroundService` doesn't; why the
points table is append-only with a unique constraint; and what your server checks before trusting a Google ID
token?

---

**Next:** [Stage 10: Ship it →](16-stage-10-ship-it.md)
