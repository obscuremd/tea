# C-Orb Backend Guide

The backend guide has moved into **[`docs/backend/`](backend/README.md)** and been rewritten for complete
beginners: shorter chapters, every concept explained in plain words before it's used, line-by-line "Reading the
code" sections, and real error messages with their fixes.

**👉 Start here: [docs/backend/README.md](backend/README.md)**

---

## Where everything is now

Code comments and other docs refer to this guide by stage number ("see BACKEND_GUIDE.md, Stage 6"). Each stage
is now its own chapter:

| Stage | Chapter |
| --- | --- |
| Foundations | [1. The big picture](backend/01-the-big-picture.md) · [2. Terminal survival guide](backend/02-terminal-survival-guide.md) · [3. C# from zero](backend/03-csharp-from-zero.md) |
| Stage 0: Set up your machine | [backend/04-stage-0-setup.md](backend/04-stage-0-setup.md) |
| Stage 1: Hello API | [backend/05-stage-1-hello-api.md](backend/05-stage-1-hello-api.md) |
| Stage 2: Database + the feed | [backend/06-stage-2-database-and-feed.md](backend/06-stage-2-database-and-feed.md) |
| Stage 3: Accounts & login | [backend/07-stage-3-accounts-and-login.md](backend/07-stage-3-accounts-and-login.md) |
| Stage 3.5: Topics & For You | [backend/08-stage-3.5-for-you-feed.md](backend/08-stage-3.5-for-you-feed.md) |
| Stage 4: Social features | [backend/09-stage-4-social.md](backend/09-stage-4-social.md) |
| Stage 4.5: Shorts | [backend/10-stage-4.5-shorts.md](backend/10-stage-4.5-shorts.md) |
| Stage 5: Marketplace | [backend/11-stage-5-marketplace.md](backend/11-stage-5-marketplace.md) |
| Stage 6: Real-time chat | [backend/12-stage-6-realtime-chat.md](backend/12-stage-6-realtime-chat.md) |
| Stage 7: Caching & speed | [backend/13-stage-7-caching.md](backend/13-stage-7-caching.md) |
| Stage 8: Wallet & payments | [backend/14-stage-8-wallet-payments.md](backend/14-stage-8-wallet-payments.md) |
| Stage 9: Rewards, social login, 2FA | [backend/15-stage-9-rewards-security.md](backend/15-stage-9-rewards-security.md) |
| Stage 10: Ship it | [backend/16-stage-10-ship-it.md](backend/16-stage-10-ship-it.md) |
| Stage 11: Scaling up | [backend/17-stage-11-scaling.md](backend/17-stage-11-scaling.md) |

The old numbered sections moved too:

| Old section | Now |
| --- | --- |
| §1 The big picture, §2 Technology choices, §3 Roadmap | [Chapter 1](backend/01-the-big-picture.md) |
| §4 How the app connects (mock → real) | [Chapter 1, §4](backend/01-the-big-picture.md#4-how-the-c-orb-app-switches-from-fake-to-real-data) |
| §5 C# crash course | [Chapter 3: C# from zero](backend/03-csharp-from-zero.md) |
| API contract | [reference/api-contract.md](backend/reference/api-contract.md) |
| Database schema | [reference/database-schema.md](backend/reference/database-schema.md) |
| Security checklist | [reference/security-checklist.md](backend/reference/security-checklist.md) |
| Free now, paid later · Learning resources | [reference/costs-and-resources.md](backend/reference/costs-and-resources.md) |
| Glossary | [reference/glossary.md](backend/reference/glossary.md) |
| (new) Troubleshooting | [reference/troubleshooting.md](backend/reference/troubleshooting.md) |

The previous single-file version is kept for reference at
[`_archive/BACKEND_GUIDE-2026-10-19.md`](_archive/BACKEND_GUIDE-2026-10-19.md).
