# Stage 7: Caching & Speed

**Goal:** fewer trips to the database and faster screens. ★★★

**Before this stage:** the app works end to end ([Stages 1–6](README.md)). Ideally you've also set up logging and
monitoring ([Stage 10](16-stage-10-ship-it.md), item 6), so you can **measure** before and after.

**New ideas in this stage:** measuring speed (p95) · caches, expiry and invalidation · Redis · output caching ·
the N+1 problem · reading a query plan · compression.

There's no new live switch: everything here makes existing features faster.

> ⚠️ **The first rule of making things faster: measure first.** Don't guess which part is slow; find out.
> Programmers are famously bad at guessing, and time spent speeding up the wrong thing is wasted. Make one
> change at a time and measure again.

---

## 7.1 Measuring: what "fast" means

You'll see speed reported as **p50**, **p95** and **p99**. Here's what they mean:

> If you sort the response times of 100 requests from fastest to slowest, **p50** is the 50th (the typical
> request), **p95** is the 95th (only 5 were slower), and **p99** is the 99th.

Why not just the average? Because averages hide pain. If 95 requests take 50 ms and 5 take 3 seconds, the
average is about 200 ms ("fine!"), but 1 in 20 taps feels broken. p95 shows that. **Aim for a feed p95 under
about 200 ms.**

Where to look: the request timings in your logs or monitoring (Stage 10), the browser's Network tab, and the
database's own timings (7.5).

---

## 7.2 Caching with HybridCache

You've already used **HybridCache** for the For You list in [Stage 3.5](08-stage-3.5-for-you-feed.md#356-the-ranker).
Now use it more widely.

> 🧠 **Cache words.**
> - A **cache** is a fast copy of data you've already worked out, kept so you don't have to work it out again.
> - **TTL** (*time to live*) or **expiration**: how long a copy is kept before it's thrown away and recalculated.
> - **Cache hit**: the answer was in the cache. **Cache miss**: it wasn't, so you had to do the real work.
> - **Invalidation**: throwing away a cached copy *early*, because you know the real data changed. Famously one
>   of the hardest problems in programming: get it wrong and people see stale data.
> - **Stampede**: 100 requests arrive for the same missing item at the same moment, and all 100 hit the
>   database. HybridCache prevents this: the first request does the work, and the other 99 wait for its answer.

### Two levels: memory, then Redis

HybridCache has two levels:

- **L1, in memory:** inside your server's own memory. Extremely fast, but each server has its own copy, and
  it's lost on restart.
- **L2, Redis:** a separate, shared, very fast store. All your servers share it, and it survives restarts.
  **Upstash** offers Redis with a free tier.

Turning on L2 is one package and one line:

```bash
dotnet add package Microsoft.Extensions.Caching.StackExchangeRedis
```

```csharp
// Program.cs
builder.Services.AddHybridCache();                                        // L1 only
builder.Services.AddStackExchangeRedisCache(o => o.Configuration = builder.Configuration["Redis"]); // adds L2 (Upstash)
```

Put the Upstash connection string in user-secrets as `Redis`. HybridCache notices the Redis cache is registered
and uses it as L2 automatically. None of the code that **uses** the cache changes.

### Example: caching trending topics

```csharp
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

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

**Reading the code:**

- `GetOrCreateAsync("trending:v1", …)`: "give me `trending:v1` from the cache, or if it's missing, run this
  query, store the result, and give me that". The `:v1` is a trick: if you ever change the **shape** of what's
  cached, change it to `:v2` and the old copies are simply ignored.
- `Expiration = 5 minutes`: trending can be up to 5 minutes out of date. That's fine for trending.
- `tags: ["trending"]` labels the entry, so `RemoveByTagAsync("trending")` can throw away every entry with that
  label at once, for example right after the nightly trending job updates the table.

### What to cache, and what not to

| ✅ Good to cache | ❌ Don't cache |
| --- | --- |
| Trending, the topic list, categories, bank lists, badge definitions | **Wallet balances, anything about money** |
| Product pages, public profiles | Private data, **unless the user's ID is in the cache key** |
| Each user's ranked For You list (already cached since Stage 3.5; Redis makes it survive restarts and be shared between servers) | Anything that must be exactly up to date the moment it changes |

> ⚠️ **Watch out: private data in a cache.** If you cache "my orders" under the key `orders` (instead of
> `orders:<user id>`), the second person to ask gets the **first** person's orders. Always put the user's ID in
> the key of anything personal.

---

## 7.3 Output caching for public pages

For `GET` endpoints that return **the same thing to everyone** (no login involved), ASP.NET Core can cache the
**entire response** and send it again without even running your controller:

```csharp
builder.Services.AddOutputCache();   // services
app.UseOutputCache();                // middleware, after UseCors and before MapControllers
```

```csharp
[HttpGet("trending"), OutputCache(Duration = 60)]
```

For 60 seconds after the first request, every request for `/trending` gets the stored response instantly.
Only use it for public endpoints: by default, output caching skips requests that carry an `Authorization`
header, which is a useful safety net, but don't rely on it.

---

## 7.4 Query hygiene

Most slowness in apps like this comes from the database. Five habits fix most of it:

1. **`AsNoTracking()` for reads.** Skips EF Core's change-tracking bookkeeping ([Stage 2](06-stage-2-database-and-feed.md#212-the-feed-controller)).
2. **Select only what you need.** `.Select(PostDto.Projection(me))` fetches a handful of columns; loading whole
   entities (and their related entities) fetches everything.
3. **Avoid N+1 queries.** See below.
4. **Index what you filter and sort by.** Every `Where` and `OrderBy` on a big table should have an index
   behind it.
5. **Check slow queries** with `EXPLAIN ANALYZE` (7.5).

### The N+1 problem

> 🧠 **New idea: N+1.** Here's a sneaky slow pattern:
>
> ```csharp
> var posts = await db.Posts.Take(20).ToListAsync();          // 1 query
> foreach (var post in posts)
> {
>     var author = await db.Users.FindAsync(post.AuthorId);   // +1 query… per post
> }
> ```
>
> That's 1 query for the posts, plus **one more per post**: 21 queries for 20 posts. Each one is a round trip
> to the database (a few milliseconds each, more to Neon over the internet). With 100 posts, 101 trips.
>
> The fix is to ask for everything in **one** query. A projection that includes the author does exactly that:
> `db.Posts.Select(p => new { p.Caption, p.Author.DisplayName })` becomes a single SQL query with a join.
> Rule of thumb: **a database query inside a loop is a warning sign.**

---

## 7.5 Reading a query plan

When a query is slow, ask the database **how** it's running it. In `psql` (or Neon's SQL Editor), put
`EXPLAIN ANALYZE` in front of the SQL:

```sql
EXPLAIN ANALYZE
SELECT "Id", "Caption" FROM "Posts" WHERE "AuthorId" = '0192a4b8-…' ORDER BY "CreatedAt" DESC LIMIT 10;
```

Postgres runs the query and describes its plan, with timings. What to look for:

| You see | Means |
| --- | --- |
| `Index Scan using IX_Posts_AuthorId_CreatedAt` | 👍 It's using an index |
| `Seq Scan on "Posts"` | It read **every row** of the table. Fine for tiny tables; a missing index on a big one |
| `actual time=0.031..0.045` | How long that step took, in milliseconds |
| `rows=10` | How many rows came out of that step |

Where does the SQL come from? EF Core can print every query it runs: in `appsettings.Development.json`, set the
log level of `Microsoft.EntityFrameworkCore.Database.Command` to `Information`, and the queries appear in your
server terminal.

---

## 7.6 More quick wins

- **Connection pooling:** the running app must always use Neon's **`-pooler`** host ([Stage 2](06-stage-2-database-and-feed.md#pooled-or-direct)).
- **Uploads straight to R2:** you already do this for videos (Stage 4.5). Do the same for images: replace "app →
  API → R2" with a **presigned URL**, so pictures never pass through your server. That saves your server's
  bandwidth and CPU.
- **View counts in Redis:** instead of an `UPDATE` per view, add 1 to a Redis counter (`INCR`), and have a
  background job copy the totals to Postgres once a minute.
- **Compression:** shrink JSON responses before sending them (very effective on feeds):

  ```csharp
  builder.Services.AddResponseCompression();   // services
  app.UseResponseCompression();                // middleware, early in the pipeline
  ```

---

## ✅ Done when

- [ ] You've measured the feed's p95 before and after your changes.
- [ ] The feed's p95 is under about 200 ms with a warm cache.
- [ ] Your 5 most frequent queries all use indexes (checked with `EXPLAIN ANALYZE`).
- [ ] Nothing personal or money-related is cached without the user's ID in the key.
- [ ] Git commit.

**Check your understanding:** can you explain p95 and why it beats the average; what cache invalidation is; and
what the N+1 problem is and how to spot it?

---

**Next:** [Stage 8: Wallet & payments →](14-stage-8-wallet-payments.md)
