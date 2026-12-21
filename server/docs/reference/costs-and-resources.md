# Costs & Learning Resources

---

## Free now, paid later

Everything in this guide starts on a free tier or is free, open-source software. You only start paying when real
users arrive. Free-tier limits change often, so **check each provider's pricing page** before relying on a
number below.

| Phase | Users | What you run | Rough monthly cost |
| --- | --- | --- | --- |
| **Build** (now) | You and testers | Neon free · Render free · Upstash free · R2 free · Resend free · Paystack test mode | **$0** |
| **Soft launch** | Under 1,000 | An always-on API instance (~$7–25) · Neon's paid plan (~$19) · a custom domain · SMS credits for phone login | **~$30–60, plus SMS** |
| **Growth** | 10,000–100,000 | 2–3 API instances · bigger Neon compute + a read replica · Upstash pay-as-you-go · R2 beyond 10 GB · paid Sentry/Grafana tiers | **~$150–600** |
| **Scale** | 1,000,000+ | Auto-scaling containers · managed Redis · a message queue · a search cluster · a video pipeline | Grows with usage; watch **cost per 1,000 active users** |

**Paystack** charges per transaction (a percentage plus a fixed fee, with a cap) in every phase. There's no
monthly fee.

### The free tiers you'll use

| Service | Used for | Free tier (approximate) | You pay when… |
| --- | --- | --- | --- |
| .NET, ASP.NET Core, EF Core | Everything | Free, open source | Never |
| Neon | PostgreSQL database | 0.5 GB per project; sleeps when idle | More data, or always-on compute |
| Render | Hosting | A free web service that sleeps after ~15 min idle | Real users (always-on) |
| Cloudflare R2 | Pictures and videos | 10 GB storage; **no charge for downloads** | More than 10 GB |
| Upstash | Redis (cache) | ~256 MB, ~500k commands/month | More traffic |
| Resend | Email | ~3,000 emails/month | More email |
| Termii | SMS codes | Pay per message | From the first phone login |
| Expo Push | Push notifications | Free | Never |
| Hangfire | Background jobs | Free, open source | Never |
| Sentry | Error tracking | ~5,000 errors/month | More volume |
| Grafana Cloud | Logs and metrics | Free tier | More volume |
| GitHub Actions | CI | ~2,000 minutes/month for private repositories | More minutes |
| Rider (editor) | Optional alternative to VS Code | Free for non-commercial use | Commercial use |

---

## Learning resources

### C# and .NET

- **Microsoft Learn**, free and excellent: "C# for Beginners", "Create web APIs with ASP.NET Core", "EF Core
  getting started": <https://learn.microsoft.com/dotnet/>
- **ASP.NET Core docs:** authentication and JWT, rate limiting, SignalR, HybridCache, output caching, health
  checks.

### Database

- **Npgsql EF Core provider docs** (full-text search, arrays, JSON columns): <https://www.npgsql.org/efcore/>
- **Neon docs** (connection pooling, branching, the .NET guide): <https://neon.com/docs>

### Services used in the later stages

- **Paystack docs** (transactions, webhooks, transfers, dedicated virtual accounts): <https://paystack.com/docs>
- **Cloudflare R2 with the AWS SDK for .NET:** <https://developers.cloudflare.com/r2/>
- **R2 presigned URLs:** <https://developers.cloudflare.com/r2/api/s3/presigned-urls/>
- **Cloudflare Stream:** <https://developers.cloudflare.com/stream/>
- **FFmpeg:** <https://ffmpeg.org/documentation.html> · **FFMpegCore:** <https://github.com/rosenbjerg/FFMpegCore>
- **Expo** (push notifications, SecureStore, EAS Build/Update, `expo-video`): <https://docs.expo.dev>

### The big picture

- *Designing Data-Intensive Applications* by Martin Kleppmann: the best single book on how systems like this
  work and scale. Read it during Stages 7–11.
