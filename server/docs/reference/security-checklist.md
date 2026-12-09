# Security Checklist

Go through this list before launch, and again whenever you touch logins, uploads or money. Each item says
**what** to check, **why** it matters, and where the guide covers it.

Security mistakes rarely show up as errors. Everything "works"; it just also works for an attacker. That's why a
checklist helps.

---

## Secrets

- [ ] **Secrets only in user-secrets (development) and environment variables (production). Never in Git.**
  *Why:* anything committed to Git, especially if pushed to GitHub, should be assumed public forever, even after
  you delete it. *See:* [Stage 2 §2.3](../06-stage-2-database-and-feed.md#23-keep-the-password-secret-user-secrets),
  [Stage 10 §10.1](../16-stage-10-ship-it.md#101-configuration-in-production).
- [ ] **Leaked a secret? Rotate it.** Reset the password or key at the provider straight away; the leaked copy
  then stops working. *Why:* you can't un-share something.
- [ ] **Never log tokens, passwords, codes, card details or PINs** (the one exception is the development-only OTP
  log line). *Why:* logs are read by more people and tools than you think, and kept for a long time.

## Passwords and logins

- [ ] **Passwords hashed by Identity**, never stored or compared yourself. *See:*
  [Stage 3 §3.1](../07-stage-3-accounts-and-login.md#31-how-login-works).
- [ ] **Lockout after 5 failed logins**, and **rate limits** on login, codes, PIN entry and search. *Why:* stops
  password guessing and SMS/email bombing. *See:* [Stage 3 §3.8](../07-stage-3-accounts-and-login.md#38-wiring-it-up-in-programcs).
- [ ] **Login errors never say which part was wrong**, and "forgot password" answers the same whether or not the
  email exists. *Why:* otherwise your login form tells attackers who has an account.
- [ ] **Short-lived access tokens (15 min); rotating, hashed refresh tokens; revoke them on logout and password
  change.** *See:* [Stage 3 §3.9](../07-stage-3-accounts-and-login.md#39-the-authcontroller).
- [ ] **A long, random JWT signing key**, only in secrets. *Why:* whoever has it can log in as anyone.
- [ ] **ID tokens from Google/Apple are verified** (signature and audience) before being trusted. *See:*
  [Stage 9 §9.3](../15-stage-9-rewards-security.md#93-continue-with-google--apple).

## Access to data

- [ ] **Every query touching someone's data filters by the logged-in user's ID** (`User.GetUserId()`), never an
  ID from the app alone. *Why:* prevents IDOR, one of the most common holes on the web. *See:*
  [Stage 5 §5.5](../11-stage-5-marketplace.md#55-ownership-checks-and-idor).
- [ ] **`[Authorize]` on every controller that needs it**, with `[AllowAnonymous]` only on deliberate public
  endpoints. Compare against the 🔒 marks in the [API contract](api-contract.md).
- [ ] **DTOs, never entities, in responses.** *Why:* entities contain things like `PasswordHash` and emails.
  *See:* [Stage 2 §2.12](../06-stage-2-database-and-feed.md#212-the-feed-controller).
- [ ] **Caches never mix users' data:** anything personal has the user's ID in its cache key. *See:*
  [Stage 7 §7.2](../13-stage-7-caching.md#72-caching-with-hybridcache).

## Input

- [ ] **Validate all input:** lengths, allowed values, amounts greater than 0, IDs that really exist and belong to
  the caller. *Why:* the app can be bypassed; anyone can send any request to your API.
- [ ] **Limit upload sizes and file types**, give uploaded files new names, and never serve uploads from a place
  where the server would run them. *See:* [Stage 2 §2.14](../06-stage-2-database-and-feed.md#214-image-upload).
- [ ] **No SQL built by gluing text together.** Use LINQ, or `ExecuteSqlAsync` / `FromSql` with `{parameters}`.
  *See:* [Stage 4.5 §4.5.6](../10-stage-4.5-shorts.md#456-the-endpoints).

## Money

- [ ] **`decimal` for money, database transactions, idempotency on every payment operation, webhook signatures
  checked, and every payment re-verified with Paystack** before crediting. *See:* [Stage 8](../14-stage-8-wallet-payments.md).
- [ ] **A ledger that's never edited**, and a daily reconciliation against Paystack.
- [ ] **Transaction PINs hashed, with lockout.**
- [ ] **Legal advice** on holding customer money (CBN rules).

## The server

- [ ] **HTTPS everywhere in production**, with HSTS switched on (tells browsers to always use HTTPS for your
  domain). *See:* [Stage 10 §10.5](../16-stage-10-ship-it.md#105-hosting-and-https).
- [ ] **CORS only allows your own web addresses** (no `localhost` in production, never "allow any origin" with
  logins).
- [ ] **Scalar, seed data and development logging are off in production** (they're inside `IsDevelopment()`).
- [ ] **Admin dashboards (Hangfire) are behind a login.** *See:* [Stage 9 §9.1](../15-stage-9-rewards-security.md#91-background-jobs-with-hangfire).
- [ ] **Dependencies kept up to date.** Check regularly:

  ```bash
  dotnet list package --vulnerable
  ```

- [ ] **Backups exist and a restore has been tested.** *See:* [Stage 10 §10.7](../16-stage-10-ship-it.md#107-backups).

## People and content

- [ ] **A way to report posts and users, and an admin list of reports**, before you grow.
- [ ] **Privacy:** users can export and delete their data (NDPR/NDPA in Nigeria; GDPR for EU users).
