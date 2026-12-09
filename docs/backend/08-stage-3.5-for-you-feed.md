# Stage 3.5: Topics & the "For You" Feed

**Goal:** a simple recommendation system. People pick topics they like; their likes, comments and shares
quietly teach the app what they enjoy; and the **For You** tab shows those posts first. ★★★

**Before this stage:** [Stage 3](07-stage-3-accounts-and-login.md) done (real logged-in users) and likes
working from [Stage 2](06-stage-2-database-and-feed.md). That's why this stage sits here: you can't
personalise a feed until you know who's looking at it.

**New ideas in this stage:** many-to-many tables · seed data inside migrations (`HasData`) · scoring
functions · sorting in memory · caching a result · offset paging · background jobs.

**Live switch at the end:** add `topics` → `EXPO_PUBLIC_LIVE=search,feed,auth,topics`

---

## 3.5.1 The decisions behind it

Before writing code, a few design choices. Each one has a "why", and the whys matter more than the code.

| Question | Choice (version 1) | Why |
| --- | --- | --- |
| Where do topics come from? | A **fixed list** you curate (24 to start) | Clean data. If people type free `#hashtags`, you get `#jollof`, `#jollofrice`, `#JollofRice` and spam, all meaning the same thing. Hashtags can come later, for search only |
| Who puts topics on a post? | The **author picks 1–3** in the Upload sheet | Simple and good enough. Automatic detection (with AI) can come later |
| Where do people pick their interests? | In **onboarding** (after "Tell us about yourself") **and** in Edit Profile | The very first feed is already personal, and it's easy to change your mind |
| Filter or rank? | **Rank.** Every post can appear; your topics come first | Filtering would give new users an empty feed, and would trap everyone in a bubble of the same few topics |

---

## 3.5.2 How it works

### Scores: "how much does this person like this topic?"

For every user, you keep a **score** per topic. It starts at nothing, and actions move it:

```text
User picks interests in onboarding  ─►  +10 for each picked topic   (picked = true)
User likes a post                   ─►  +1 for each of the post's topics   (unlike: −1)
User comments on a post (Stage 4)   ─►  +2
User shares a post                  ─►  +3
User taps "Not interested"          ─►  −5
Every night                         ─►  all scores × 0.95  (old habits fade)
```

Scores never go below 0 or above 100. The nightly fade means that if you liked a lot of football in
January but stopped, football slowly sinks back down.

> 🧠 **New idea: affinity.** This score is called an **affinity score**: a number for "how drawn is this person
> to this subject?". Big recommendation systems use far more signals, but the idea is the same.

### Building someone's For You feed

```text
GET /feed?tab=for-you
  1. candidates = posts from the last 72 hours (max 500), not your own
  2. rank each one:  (1 + yourScoreForItsTopics + followBonus) × (1 + log(1 + likes + 2×comments)) ÷ (hoursOld + 2)^1.5
  3. mix: 4 posts from your interests, then 1 "discovery" post from outside them (≈20%)
  4. cache that ordered list for 5 minutes; page through it with ?cursor=<offset>
```

The ranking formula looks scary. Read it as **three questions multiplied together**:

| Part | Question | Effect |
| --- | --- | --- |
| `(1 + yourScoreForItsTopics + followBonus)` | **Do you like this subject** (or this person)? | Your topics count more; people you follow get +10 |
| `(1 + log(1 + likes + 2×comments))` | **Do other people like this post?** | More engagement counts more, but `log` stops a viral post from drowning out everything else |
| `÷ (hoursOld + 2)^1.5` | **How old is it?** | Older posts sink. The `^1.5` makes them sink faster as they age |

### A worked example

Say your Food score is 12, and there are two Food posts:

- **Post A:** 2 hours old, 40 likes, 5 comments.
- **Post C:** 20 hours old, 400 likes, 50 comments.

**Post A:** (1 + 12) × (1 + log(1 + 40 + 10)) ÷ (2 + 2)^1.5 = 13 × (1 + 3.93) ÷ 8 = 13 × 4.93 ÷ 8 ≈ **8.0**

**Post C:** (1 + 12) × (1 + log(1 + 400 + 100)) ÷ (20 + 2)^1.5 = 13 × (1 + 6.22) ÷ 103.2 ≈ **0.91**

Post C has ten times the likes, but Post A ranks nearly nine times higher, because it's fresh. That's the
feeling of a good feed: new things from your interests first, with older hits still appearing further down.

> 💡 **Tip: `log` in one sentence.** `log(x)` grows very slowly: log(10) ≈ 2.3, log(100) ≈ 4.6,
> log(1,000) ≈ 6.9. Ten times more likes adds only about 2.3 to the score. That's exactly what you want from
> popularity: it helps, but it can't take over.

### New users: the "cold start"

A brand-new user has no scores at all. So every post's first part is `(1 + 0)`, all posts are "discovery"
posts, and they're sorted by popularity and freshness alone. The new user simply sees **what's popular right
now**. This is called the **cold-start problem**, and this design handles it for free.

---

## 3.5.3 The tables

Three new entities. Add them to your `Domain/` folder (for example in a new file `Domain/TopicEntities.cs`):

```csharp
namespace COrb.Api.Domain;

public class Topic
{
    public int Id { get; set; }                 // small fixed list → plain int ids
    public required string Name { get; set; }   // "Food"
    public required string Slug { get; set; }   // "food"
    public string Emoji { get; set; } = "";     // "🍲" (shown on chips in the app)
    public int SortOrder { get; set; }
}

public class PostTopic
{
    public Guid PostId { get; set; }
    public int TopicId { get; set; }
    public Topic Topic { get; set; } = null!;
}

/// "How much does this user like this topic?": one row per (user, topic) they've interacted with.
public class UserTopicScore
{
    public Guid UserId { get; set; }
    public int TopicId { get; set; }
    public double Score { get; set; }
    public bool Picked { get; set; }            // chosen explicitly in the interests picker
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
```

And add one line to your existing `Post` class:

```csharp
public List<PostTopic> Topics { get; set; } = [];
```

### Reading the code

- **`Topic`** is the fixed list itself. It uses a plain `int` ID (1, 2, 3…) instead of a `Guid`: there are only
  24 topics and you choose their IDs yourself. The **slug** is a URL-friendly name (`real-estate`), used by the
  app when filtering by topic.
- **`PostTopic`** is a **join table**: which topics each post has (a post has many topics; a topic is on many
  posts). Same pattern as `PostLike` in Stage 2.
- **`UserTopicScore`** is one row per user per topic they've interacted with. `double` because scores get
  multiplied by 0.95 and become decimals. `Picked` remembers which ones they chose explicitly, so the
  interests picker can show them ticked.

### Add them to the `DbContext`

In `Data/AppDbContext.cs`, add the `DbSet`s:

```csharp
public DbSet<Topic> Topics => Set<Topic>();
public DbSet<PostTopic> PostTopics => Set<PostTopic>();
public DbSet<UserTopicScore> UserTopicScores => Set<UserTopicScore>();
```

and inside `OnModelCreating`:

```csharp
b.Entity<Topic>().HasIndex(t => t.Slug).IsUnique();
b.Entity<Topic>().HasData(TopicSeed.All);                       // inserted by the migration
b.Entity<PostTopic>().HasKey(x => new { x.PostId, x.TopicId });
b.Entity<PostTopic>().HasIndex(x => x.TopicId);
b.Entity<UserTopicScore>().HasKey(x => new { x.UserId, x.TopicId });
```

- `HasIndex(t => t.Slug).IsUnique()`: an index that also **forbids duplicates**. Two topics can't share a slug.
- **`HasData(TopicSeed.All)`**: this is a different kind of seed data from Stage 2's. `HasData` puts rows
  **into the migration itself**, so every database that runs your migrations gets exactly these 24 topics,
  including production. Use it for fixed reference lists like this; use Stage 2's style for fake sample data.
- The two `HasKey` lines are composite keys again: a post can't have the same topic twice, and a user has one
  score per topic.

### The topic list

Create `Data/TopicSeed.cs`. **Keep this list identical to the topics in `client/lib/api/mock-data.ts`**, so
the app and server agree on what ID 3 means:

```csharp
using COrb.Api.Domain;

namespace COrb.Api.Data;

public static class TopicSeed
{
    private static Topic T(int id, string name, string slug, string emoji) =>
        new() { Id = id, Name = name, Slug = slug, Emoji = emoji, SortOrder = id };

    public static readonly Topic[] All =
    [
        T(1, "Food", "food", "🍲"),          T(2, "Football", "football", "⚽"),
        T(3, "Music", "music", "🎵"),        T(4, "Tech", "tech", "💻"),
        T(5, "Fashion", "fashion", "👗"),    T(6, "Beauty", "beauty", "💄"),
        T(7, "Cars", "cars", "🚗"),          T(8, "Comedy", "comedy", "😂"),
        T(9, "Movies & TV", "movies", "🎬"), T(10, "Gaming", "gaming", "🎮"),
        T(11, "Fitness", "fitness", "💪"),   T(12, "Business", "business", "💼"),
        T(13, "Money", "money", "💰"),       T(14, "Travel", "travel", "✈️"),
        T(15, "Art & Design", "art", "🎨"),  T(16, "Photography", "photography", "📷"),
        T(17, "Education", "education", "📚"), T(18, "Faith", "faith", "🙏"),
        T(19, "Relationships", "relationships", "❤️"), T(20, "News", "news", "📰"),
        T(21, "Pets", "pets", "🐾"),         T(22, "Real Estate", "real-estate", "🏠"),
        T(23, "Parenting", "parenting", "👶"), T(24, "Nature", "nature", "🌿"),
    ];
}
```

`T(…)` is a tiny private helper so each topic fits on one short line instead of a five-line object
initialiser. `static readonly` means the list is created once and never replaced.

### Migrate

```bash
dotnet ef migrations add Topics
```

```bash
dotnet ef database update --connection '<your DIRECT key-value connection string>'
```

Open the new migration file first: you'll see `CreateTable` calls **and** an `InsertData` call with your 24
topics. Afterwards, in `psql`: `SELECT "Id", "Name", "Emoji" FROM "Topics";` lists them.

---

## 3.5.4 The scoring service

This class adjusts a user's scores when they do something. Create `Features/Topics/AffinityService.cs`:

```csharp
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Topics;

public static class Weights
{
    public const double Picked = 10, Like = 1, Comment = 2, Share = 3, NotInterested = -5, Max = 100;
}

public class AffinityService(AppDbContext db)
{
    /// Adds `points` to the user's score for every topic on the post (negative = remove).
    public async Task BumpAsync(Guid userId, Guid postId, double points)
    {
        var topicIds = await db.PostTopics.Where(pt => pt.PostId == postId).Select(pt => pt.TopicId).ToListAsync();
        if (topicIds.Count == 0) return;

        var rows = await db.UserTopicScores
            .Where(s => s.UserId == userId && topicIds.Contains(s.TopicId))
            .ToListAsync();

        foreach (var topicId in topicIds)
        {
            var row = rows.FirstOrDefault(r => r.TopicId == topicId);
            if (row is null)
            {
                row = new UserTopicScore { UserId = userId, TopicId = topicId };
                db.UserTopicScores.Add(row);
            }
            row.Score = Math.Clamp(row.Score + points, 0, Weights.Max);   // never below 0, never above 100
            row.UpdatedAt = DateTimeOffset.UtcNow;
        }
        await db.SaveChangesAsync();
    }
}
```

### Reading the code

- **`Weights`** keeps every magic number in one place, with a name. `Weights.Like` says what it means; a bare
  `1` in the middle of a controller doesn't. When you want to tune the feed, there's one place to look.
  (`public const double Picked = 10, Like = 1, …` declares several constants on one line.)
- **`BumpAsync`**:
  1. Find the post's topics. A post with no topics teaches nothing, so stop early.
  2. Load this user's existing scores for **those** topics, all in one query.
  3. For each topic, find the row, or **create** it if this is the first time (`if (row is null)`).
  4. Add the points, then `Math.Clamp(value, 0, 100)` keeps the result between 0 and 100.
  5. Save everything at once.

Register it in `Program.cs`, next to your other services:

```csharp
builder.Services.AddScoped<AffinityService>();
```

### Call it when things happen

In `FeedController`, ask for the service in the constructor and add `using COrb.Api.Features.Topics;` at the
top:

```csharp
public class FeedController(AppDbContext db, AffinityService affinity) : ControllerBase
```

Then, in `Like`, after the like is saved:

```csharp
await affinity.BumpAsync(me, id, Weights.Like);
```

and in `Unlike`, inside the `if (removed > 0)` (only when a like was really removed):

```csharp
await affinity.BumpAsync(me, id, -Weights.Like);
```

(`if (removed > 0)` currently guards one line. When you add a second, wrap both in `{ }`.)

Later stages add the others: `Weights.Comment` when someone comments (Stage 4), `Weights.Share` and
`Weights.NotInterested` in the controller below.

> 💡 **Is it slow to do this during the like?** Not now: it's two tiny queries. When traffic grows, Stage 11
> moves it to a background queue, so the like button never waits for it.

---

## 3.5.5 The endpoints

Create `Features/Topics/TopicsController.cs`:

```csharp
using COrb.Api.Common;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Topics;

public record TopicDto(int Id, string Name, string Slug, string Emoji);
public record SetInterestsRequest(List<int> TopicIds);

[ApiController]
[Route("api/v1")]
[Authorize]
public class TopicsController(AppDbContext db, AffinityService affinity) : ControllerBase
{
    [HttpGet("topics"), AllowAnonymous]
    public Task<List<TopicDto>> All() =>
        db.Topics.OrderBy(t => t.SortOrder).Select(t => new TopicDto(t.Id, t.Name, t.Slug, t.Emoji)).ToListAsync();

    [HttpGet("users/me/interests")]
    public Task<List<int>> MyInterests() =>
        db.UserTopicScores.Where(s => s.UserId == User.GetUserId() && s.Picked).Select(s => s.TopicId).ToListAsync();

    [HttpPut("users/me/interests")]
    public async Task<IActionResult> SetInterests(SetInterestsRequest req)
    {
        var me = User.GetUserId();
        var validIds = await db.Topics.Select(t => t.Id).ToListAsync();
        var wanted = req.TopicIds.Where(validIds.Contains).ToHashSet();
        var rows = await db.UserTopicScores.Where(s => s.UserId == me).ToListAsync();

        foreach (var row in rows.Where(r => r.Picked && !wanted.Contains(r.TopicId)))   // un-picked
        {
            row.Picked = false;
            row.Score = Math.Max(0, row.Score - Weights.Picked);
        }
        foreach (var topicId in wanted)                                                 // newly picked
        {
            var row = rows.FirstOrDefault(r => r.TopicId == topicId);
            if (row is null) db.UserTopicScores.Add(row = new UserTopicScore { UserId = me, TopicId = topicId });
            if (!row.Picked)
            {
                row.Picked = true;
                row.Score = Math.Min(Weights.Max, row.Score + Weights.Picked);
            }
        }
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("posts/{id:guid}/not-interested")]
    public async Task<IActionResult> NotInterested(Guid id)
    {
        await affinity.BumpAsync(User.GetUserId(), id, Weights.NotInterested);
        return NoContent();
    }

    [HttpPost("posts/{id:guid}/share")]
    public async Task<IActionResult> Shared(Guid id)
    {
        await affinity.BumpAsync(User.GetUserId(), id, Weights.Share);
        return NoContent();
    }
}
```

### Reading the code

- `[Authorize]` on the class, and `[HttpGet("topics"), AllowAnonymous]` on the one action anyone may call:
  the topic list is public (the interests picker shows it during sign-up).
- **`All`** returns a `Task<List<TopicDto>>` **without** `async`/`await`: when a method just passes along one
  task, you can return it directly. Both styles are correct.
- **`MyInterests`**: the IDs of the topics this user picked, e.g. `[1, 2, 10]`.
- **`SetInterests`** (`PUT`, because the app sends the **complete** new list, replacing the old one):
  1. `validIds` and `Where(validIds.Contains)` throw away any topic IDs that don't exist. Never trust input.
     (`validIds.Contains` without `( )` is a **method group**: passing the method itself as the test, the same
     as `id => validIds.Contains(id)`.)
  2. For topics that were picked but no longer are: un-pick them and take back the +10.
  3. For each wanted topic: create the row if needed (`db.UserTopicScores.Add(row = new …)` creates it, adds
     it, and stores it in `row`, all at once), and if it wasn't already picked, pick it and add +10.
  4. Picking a topic that's already picked does nothing. Like the like button, sending the same list twice is
     safe.
- **`NotInterested`** and **`Shared`** just bump scores. (Real sharing happens on the phone; the app tells the
  server afterwards.)

### Topics on posts

Two small changes so posts carry their topics.

**1. Accept topics when creating a post.** In `FeedController.cs`, add `List<int> TopicIds` to the request:

```csharp
public record CreatePostRequest(string Caption, List<Guid> MediaIds, List<Guid> TaggedUserIds, List<int> TopicIds, string? Location);
```

and in `Create`, before `SaveChangesAsync`, attach up to three:

```csharp
foreach (var t in req.TopicIds.Distinct().Take(3)) db.PostTopics.Add(new PostTopic { PostId = post.Id, TopicId = t });
```

**2. Send topics with each post.** Add a `List<TopicDto> Topics` to `PostDto` and fill it in `Projection`. The
updated record starts like this (the new parts are the `Topics` parameter and the `p.Topics…` line):

```csharp
public record PostDto(Guid Id, UserSummaryDto Author, string Caption, List<MediaDto> Media,
    List<UserSummaryDto> TaggedUsers, List<TopicDto> Topics, string? Location, int LikesCount, int CommentsCount,
    bool LikedByMe, DateTimeOffset CreatedAt)
{
    public static Expression<Func<Post, PostDto>> Projection(Guid? me) => p => new PostDto(
        p.Id,
        new UserSummaryDto(p.Author.Id, p.Author.DisplayName, p.Author.UserName!, p.Author.AvatarUrl, p.Author.IsVerified),
        p.Caption,
        p.Media.OrderBy(m => m.Position).Select(m => new MediaDto(m.Id, m.Url, m.Type, m.Width, m.Height)).ToList(),
        p.Mentions.Select(t => new UserSummaryDto(t.User.Id, t.User.DisplayName, t.User.UserName!, t.User.AvatarUrl, t.User.IsVerified)).ToList(),
        p.Topics.Select(t => new TopicDto(t.Topic.Id, t.Topic.Name, t.Topic.Slug, t.Topic.Emoji)).ToList(),
        p.Location,
        p.LikesCount,
        p.CommentsCount,
        me != null && p.Likes.Any(l => l.UserId == me),
        p.CreatedAt);
}
```

> ⚠️ **Watch out: positional records care about order.** The values in `new PostDto(…)` fill the parameters
> **in order**. If you add `Topics` after `TaggedUsers` in the record, the `p.Topics…` line must come after
> the `p.Mentions…` line in `Projection`. Get it wrong and you'll either get a compile error or, worse, two
> values of the same type silently swapped.

The app shows a post's topics as little chips.

---

## 3.5.6 The ranker

The ranker builds the ordered For You list. First, a new package for **caching**:

```bash
dotnet add package Microsoft.Extensions.Caching.Hybrid
```

> 🧠 **New idea: a cache.** Ranking 500 posts takes a moment. If the app asks for page 1, then page 2 a few
> seconds later, re-ranking everything for page 2 would be wasteful, and the order might shuffle between
> pages. A **cache** is a short-term memory: work out the answer once, keep it for a while (here, 5
> minutes), and reuse it. **HybridCache** is .NET's cache: it lives in the server's memory now, and in Stage 7
> you can add Redis behind it with one line.

Create `Features/Feed/ForYouRanker.cs`:

```csharp
using COrb.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Hybrid;

namespace COrb.Api.Features.Feed;

public class ForYouRanker(AppDbContext db, HybridCache cache)
{
    private record Candidate(Guid Id, Guid AuthorId, int Likes, int Comments, DateTimeOffset CreatedAt, List<int> TopicIds);

    public static string CacheKey(Guid userId) => $"foryou:{userId}";

    /// The full ranked list of post ids for this user, cached for 5 minutes.
    public ValueTask<List<Guid>> GetRankedIdsAsync(Guid me, CancellationToken ct) =>
        cache.GetOrCreateAsync(CacheKey(me), async token => await RankAsync(me, token),
            new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(5) }, cancellationToken: ct);

    private async Task<List<Guid>> RankAsync(Guid me, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var candidates = await db.Posts.AsNoTracking()
            .Where(p => p.CreatedAt > now.AddHours(-72) && p.AuthorId != me)
            .OrderByDescending(p => p.CreatedAt)
            .Take(500)
            .Select(p => new Candidate(p.Id, p.AuthorId, p.LikesCount, p.CommentsCount, p.CreatedAt,
                p.Topics.Select(t => t.TopicId).ToList()))
            .ToListAsync(ct);

        var scores = await db.UserTopicScores.Where(s => s.UserId == me)
            .ToDictionaryAsync(s => s.TopicId, s => s.Score, ct);
        var following = (await db.Follows.Where(f => f.FollowerId == me).Select(f => f.FolloweeId).ToListAsync(ct))
            .ToHashSet();

        double Affinity(Candidate c) => c.TopicIds.Sum(id => scores.GetValueOrDefault(id))
                                      + (following.Contains(c.AuthorId) ? 10 : 0);
        double Popularity(Candidate c) => (1 + Math.Log(1 + c.Likes + 2 * c.Comments))
                                          / Math.Pow((now - c.CreatedAt).TotalHours + 2, 1.5);
        double Rank(Candidate c) => (1 + Affinity(c)) * Popularity(c);

        var mine = new Queue<Guid>(candidates.Where(c => Affinity(c) > 0).OrderByDescending(Rank).Select(c => c.Id));
        var discover = new Queue<Guid>(candidates.Where(c => Affinity(c) == 0).OrderByDescending(Popularity).Select(c => c.Id));

        // Your own posts are left out of the ranking above, except ones from the last 10 minutes:
        // those go first, so you see what you just shared.
        var justPosted = await db.Posts.AsNoTracking()
            .Where(p => p.AuthorId == me && p.CreatedAt > now.AddMinutes(-10))
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id)
            .ToListAsync(ct);

        var feed = new List<Guid>(justPosted);
        while (mine.Count > 0 || discover.Count > 0)
        {
            for (var i = 0; i < 4 && mine.Count > 0; i++) feed.Add(mine.Dequeue());   // 4 for you…
            if (discover.Count > 0) feed.Add(discover.Dequeue());                     // …then 1 to explore
        }
        return feed;
    }
}
```

### Reading the code

#### Caching

```csharp
public ValueTask<List<Guid>> GetRankedIdsAsync(Guid me, CancellationToken ct) =>
    cache.GetOrCreateAsync(CacheKey(me), async token => await RankAsync(me, token),
        new HybridCacheEntryOptions { Expiration = TimeSpan.FromMinutes(5) }, cancellationToken: ct);
```

"Look in the cache under the key `foryou:<user id>`. If it's there, return it. If not, run `RankAsync`, store
the result for 5 minutes, and return it." The cache stores only a list of **post IDs**, not whole posts:
small, and the posts themselves (with fresh like counts) are loaded per page.

`CancellationToken ct` is the "never mind" signal from [Chapter 3 §20](03-csharp-from-zero.md#20-async-and-await):
if the user closes the app mid-request, the database query is cancelled instead of finishing for nobody.

#### Gathering the ingredients

- **Candidates**: up to 500 posts from the last 72 hours, not by me. Each is squashed into a small private
  `Candidate` record holding only what the formula needs, including the post's topic IDs.
- **Scores**: my scores, as a dictionary from topic ID to score (`{ 1: 12.0, 10: 3.0 }`).
- **Following**: the IDs of people I follow, as a `HashSet` (fast "is this ID in here?" checks).

#### The formula, as three local functions

```csharp
double Affinity(Candidate c) => …;
double Popularity(Candidate c) => …;
double Rank(Candidate c) => (1 + Affinity(c)) * Popularity(c);
```

These are **local functions**: small methods defined *inside* another method, so they can use its variables
(`scores`, `following`, `now`). They're the three questions from 3.5.2, translated directly:

- `Affinity`: add up my score for each of the post's topics (`GetValueOrDefault` gives 0 for topics I have no
  score for), plus 10 if I follow the author.
- `Popularity`: engagement (with `Math.Log`) divided by age (`Math.Pow(hours + 2, 1.5)`).
- `Rank`: the two multiplied.

#### Two queues, mixed

```csharp
var mine = new Queue<Guid>(candidates.Where(c => Affinity(c) > 0).OrderByDescending(Rank).Select(c => c.Id));
var discover = new Queue<Guid>(candidates.Where(c => Affinity(c) == 0).OrderByDescending(Popularity).Select(c => c.Id));
```

Split the candidates into posts that match my interests (`mine`, sorted by `Rank`) and posts that don't
(`discover`, sorted by popularity alone). A **`Queue`** is a list you take items from the front of, like a
queue at a bank: `Dequeue()` removes and returns the first item.

Notice `OrderByDescending(Rank)`: `Rank` without `( )` is passed as the sorting rule, like the method group
earlier. This time the LINQ runs **in memory** (on the `candidates` list), not in the database, which is why
it can use your own C# functions.

```csharp
while (mine.Count > 0 || discover.Count > 0)
{
    for (var i = 0; i < 4 && mine.Count > 0; i++) feed.Add(mine.Dequeue());
    if (discover.Count > 0) feed.Add(discover.Dequeue());
}
```

Deal posts out like cards: 4 from `mine`, then 1 from `discover`, repeated until both are empty. About 1 in 5
posts is a discovery post, so people find new interests instead of being stuck in a bubble.

Register the ranker and the cache in `Program.cs`:

```csharp
builder.Services.AddHybridCache();
builder.Services.AddScoped<ForYouRanker>();
```

### Use it in the feed

The For You tab now pages through the cached list using an **offset** cursor ("start at item 20"), while
Friends and Shorts keep Stage 2's date cursor.

> 🧠 **Didn't Stage 2 say offsets were bad?** For a live list, yes: new posts shift everything. But this list
> is a **frozen snapshot**, cached for 5 minutes, so nothing shifts while you scroll through it. Offsets are
> fine for snapshots.

Update `FeedController`:

1. Add these `using` lines: `using COrb.Api.Features.Topics;` and `using Microsoft.Extensions.Caching.Hybrid;`
2. Ask for the ranker and the cache in the constructor:

```csharp
public class FeedController(AppDbContext db, AffinityService affinity, ForYouRanker ranker, HybridCache cache) : ControllerBase
```

3. Replace `GetFeed` with this version. The top half is new; the bottom half is Stage 2's code plus a topic
   filter:

```csharp
[HttpGet("feed")]
public async Task<Page<PostDto>> GetFeed(string tab = "for-you", string? cursor = null, int limit = 10, string? topic = null)
{
    var me = CurrentUserId;

    // For You (no topic chip selected): the ranked list
    if (tab == "for-you" && string.IsNullOrEmpty(topic) && me is Guid userId)
    {
        if (cursor is null) await cache.RemoveAsync(ForYouRanker.CacheKey(userId));  // pull-to-refresh = re-rank
        var ids = await ranker.GetRankedIdsAsync(userId, HttpContext.RequestAborted);

        var offset = int.TryParse(cursor, out var o) ? o : 0;
        var pageIds = ids.Skip(offset).Take(limit).ToList();
        var posts = await db.Posts.Where(p => pageIds.Contains(p.Id)).Select(PostDto.Projection(me)).ToListAsync();
        var byId = posts.ToDictionary(p => p.Id);
        var ordered = pageIds.Where(byId.ContainsKey).Select(id => byId[id]).ToList();   // keep ranked order

        return new Page<PostDto>(ordered, offset + limit < ids.Count ? (offset + limit).ToString() : null);
    }

    // Everything else: newest first, with the date cursor from Stage 2
    var query = db.Posts.AsNoTracking();

    if (!string.IsNullOrEmpty(topic))      // a topic chip on Home was tapped
        query = query.Where(p => p.Topics.Any(t => t.Topic.Slug == topic));
    if (tab == "friends" && me is not null)
        query = query.Where(p => db.Follows.Any(f => f.FollowerId == me && f.FolloweeId == p.AuthorId));
    if (tab == "shorts")
        query = query.Where(p => p.Media.Any(m => m.Type == "video"));
    if (DateTimeOffset.TryParse(cursor, out var olderThan))
        query = query.Where(p => p.CreatedAt < olderThan);

    var rows = await query
        .OrderByDescending(p => p.CreatedAt)
        .Take(limit + 1)
        .Select(PostDto.Projection(me))
        .ToListAsync();

    var hasMore = rows.Count > limit;
    var items = rows.Take(limit).ToList();
    return new Page<PostDto>(items, hasMore ? items[^1].CreatedAt.ToString("O") : null);
}
```

### Reading the new part

- `me is Guid userId`: a **pattern match**. If `me` (a `Guid?`) has a value, put it in a new variable
  `userId` (a plain `Guid`) and carry on. If it's null, skip the block.
- `if (cursor is null) await cache.RemoveAsync(…)`: no cursor means "first page", which happens on opening the
  tab or **pulling to refresh**. Throwing away the cached list forces a fresh ranking.
- `HttpContext.RequestAborted` is the request's own "never mind" token.
- `ids.Skip(offset).Take(limit)`: the IDs for this page.
- Then load those posts. But `WHERE Id IN (…)` returns rows in **any** order, so the next two lines put them
  back in ranked order: a dictionary from ID to post, then walk `pageIds` in order, looking each one up.
  (`Where(byId.ContainsKey)` skips any post that was deleted since the list was cached.)
- The next cursor is just the next offset as text: `"10"`, `"20"`…, or `null` at the end.
- **Topic chips:** tapping a chip on Home calls `GET /feed?tab=for-you&topic=food`. That's an explicit choice,
  so instead of ranking, it filters to that topic, newest first.

---

## 3.5.7 Nightly fade: a background job

Scores should fade by 5% every night. That isn't triggered by any request; it just needs to happen on a
schedule. That's a **background job**.

Create `Features/Topics/InterestDecayJob.cs`:

```csharp
using COrb.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Topics;

public class InterestDecayJob(IServiceScopeFactory scopes) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        while (await timer.WaitForNextTickAsync(ct))
        {
            using var scope = scopes.CreateScope();   // DbContext is "scoped", so make a scope
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            // Shrink every score by 5%, but keep picked interests at 10 or more.
            await db.UserTopicScores.ExecuteUpdateAsync(s => s.SetProperty(x => x.Score,
                x => x.Picked && x.Score * 0.95 < Weights.Picked ? Weights.Picked : x.Score * 0.95), ct);
        }
    }
}
```

Register it in `Program.cs`:

```csharp
builder.Services.AddHostedService<InterestDecayJob>();
```

### Reading the code

- **`: BackgroundService`**: a class ASP.NET Core starts **alongside** your API when the server starts, and
  keeps running in the background. You put the work in `ExecuteAsync`.
- **`PeriodicTimer`** ticks every 24 hours. `while (await timer.WaitForNextTickAsync(ct))` means "wait for the
  next tick, do the work, repeat, until the server shuts down" (then `ct` is cancelled and the loop ends).
- **The scope.** A background service lives as long as the whole app, like a **singleton**. But a
  `DbContext` is **scoped**: it should live for one unit of work and then be thrown away
  ([the lifetime rule, Chapter 3 §22](03-csharp-from-zero.md#22-dependency-injection)). So instead of asking
  for a `DbContext` directly, the job asks for an `IServiceScopeFactory` and creates a fresh scope, and a
  fresh `DbContext`, every night. Same pattern as the seed code in Stage 2.
- **`ExecuteUpdateAsync`** changes every row with **one** SQL `UPDATE`, without loading anything into memory.
  The rule: multiply by 0.95, but if the topic was **picked** and that would drop it below 10, keep it at 10.
  The `? :` turns into an SQL `CASE WHEN … THEN … ELSE … END`.

> ⚠️ **Watch out: two limitations, both fine for now.**
> - A `BackgroundService` runs inside **every copy** of your API. With one server, that's once a night. With
>   three servers (Stage 10+), it'd run three times. Stage 9 moves it to **Hangfire**, which runs it exactly
>   once.
> - The timer counts 24 hours **from when the server started**, and restarts whenever the server restarts.
>   Free hosting that sleeps when idle may never reach 24 hours. Again, Hangfire fixes this, with real
>   schedules like "every day at 3 a.m.".

---

## 3.5.8 Test it

1. **Seed posts with topics.** Extend `Data/Seed.cs` so each post gets 1–3 topics (add `PostTopic` rows with
   `TopicId` values from 1 to 24) and spread `CreatedAt` over the last 72 hours. (The seed only runs on an empty
   database, so reset your dev database, [Stage 2 §2.9](06-stage-2-database-and-feed.md#29-starting-over-resetting-a-development-database),
   or seed into a fresh Neon branch.)
2. Set `EXPO_PUBLIC_LIVE=search,feed,auth,topics`, restart Expo, sign up a new account, and pick **Food** and
   **Football** in onboarding. For You should open with mostly 🍲 and ⚽ posts, with roughly every 5th post from
   another topic.
3. Like three 🎮 Gaming posts, then pull to refresh. Gaming posts climb.
4. Sign up another new user and **skip** the picker: they should see the most popular recent posts.
5. **Write a unit test** for the formula, in the test project: the same post with an older `CreatedAt` should
   rank lower; with more likes, higher. (Hint: to test the formula on its own, move `Popularity` into a
   `public static` method that takes likes, comments and age as plain numbers.)

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `Unable to resolve service for type 'HybridCache'` | Cache not registered | `builder.Services.AddHybridCache();` |
| `Unable to resolve service for type 'ForYouRanker'` / `'AffinityService'` | Not registered | `AddScoped<…>()` for each in `Program.cs` |
| For You looks exactly like Friends/newest | You're not logged in (so `me` is null), or no scores yet | Log in; pick interests; check `SELECT * FROM "UserTopicScores";` in `psql` |
| Picked interests don't stick | `PUT /users/me/interests` failing | Check the Network tab: a 401 means the token's missing; a 404 means the route doesn't match `users/me/interests` |
| Posts have no topic chips | `PostTopic` rows missing, or `Topics` not in the `PostDto` projection | Check the `p.Topics.Select(…)` line in `Projection` and that `Create` adds `PostTopic`s |
| Compile error about `PostDto` arguments | The order of values in `new PostDto(…)` doesn't match the record | Line them up with the record's parameters, one by one |
| Ranked page shows fewer posts than expected | Some cached IDs belong to posts deleted since | Normal: `Where(byId.ContainsKey)` skips them |
| New post doesn't appear at the top of For You | The ranked list is cached | Pull to refresh (first page, no cursor, clears the cache). Your own posts from the last 10 minutes are put first |

---

## ✅ Done when

With `EXPO_PUBLIC_LIVE=search,feed,auth,topics`:

- [ ] The interests picker shows the 24 topics and saves your choices (they're still ticked after reopening).
- [ ] New posts carry topic chips.
- [ ] For You visibly changes as you like things (after a pull to refresh).
- [ ] Tapping a topic chip on Home filters the feed to that topic.
- [ ] A brand-new user who skips the picker still gets a full feed.
- [ ] Git commit.

**Check your understanding:** can you explain, in plain words, the three parts of the ranking formula; why
For You uses an offset cursor when Stage 2 warned against offsets; and why the nightly job creates a scope
instead of asking for an `AppDbContext` directly?

**Upgrading later (Stage 11):** log every view, like and skip as an event, then swap the formula for a learned
model ("people who liked what you liked also liked…", or AI embeddings). The endpoint and the app don't
change; only `ForYouRanker` does. That's the benefit of keeping the logic in one class.

---

**Next:** [Stage 4: Social features →](09-stage-4-social.md)
