# Stage 4: Social Features

**Goal:** comments and replies, following people, profiles, notifications, stories, real search, and
pictures stored in the cloud instead of on your laptop. ★★★

**Before this stage:** Stages [3](07-stage-3-accounts-and-login.md) and
[3.5](08-stage-3.5-for-you-feed.md) done.

**New ideas in this stage:** tables that point at themselves · database transactions · Postgres
extensions · full-text search · trigram search · swapping implementations with interfaces · object storage
and CDNs.

**Live switches at the end:** add `comments,users,notifications,stories` (and `search` switches from fake to
real results).

> 💡 **How this stage is written.** By now you've seen every basic building block: entities, migrations,
> controllers, DTOs, projections, `[Authorize]`, `ExecuteUpdateAsync`. So this stage gives you **the new
> ideas in full**, with code, and for the rest gives you a **recipe**: the steps in plain words, using
> patterns you already know. Writing those parts yourself is where the learning really sticks. Use the
> [API contract](reference/api-contract.md) to see exactly which URLs and JSON shapes the app expects, and
> `client/lib/api/types.ts` for the exact field names.

---

## The pieces at a glance

| Feature | Tables | The new idea |
| --- | --- | --- |
| Comments + replies | `Comments`, `CommentLikes` | A table that points at itself |
| Follow | `Follows` (from Stage 2) | **Transactions**: several changes that succeed or fail together |
| Profiles | `AspNetUsers` columns | Calculated fields like "do I follow them?" |
| Notifications | `Notifications` | Writing a side effect during a request |
| Stories | `Stories` | Data that expires |
| Search | `Posts`, `AspNetUsers`, `RecentSearches` | Full-text search and trigram indexes |
| Files | (no table) | An interface with two implementations: disk now, Cloudflare R2 later |

---

## 4.1 Comments and replies

### A table that points at itself

A reply is just a comment that belongs to another comment. So instead of a separate "replies" table, each
comment has a `ParentId`:

- `ParentId = null` → a **top-level** comment on the post.
- `ParentId = <some comment's Id>` → a **reply** to that comment.

This is called a **self-referencing** relationship: the `Comments` table has a foreign key pointing at the
`Comments` table.

```text
Comment A  (ParentId: null)        "This jollof looks amazing"
├── Comment B  (ParentId: A)       "Recipe please!"
└── Comment C  (ParentId: A)       "Agreed 🔥"
Comment D  (ParentId: null)        "Party rice > home rice"
```

Add to `Domain/`:

```csharp
namespace COrb.Api.Domain;

public class Comment
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid PostId { get; set; }
    public Guid? ParentId { get; set; }          // null = top-level; otherwise the comment this replies to
    public Guid AuthorId { get; set; }
    public AppUser Author { get; set; } = null!;
    public required string Body { get; set; }
    public int LikesCount { get; set; }
    public int RepliesCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class CommentLike { public Guid CommentId { get; set; } public Guid UserId { get; set; } }
```

In `AppDbContext`: `DbSet`s for both, a composite key for `CommentLike` (`CommentId, UserId`), and an index
for the main question, "the comments on this post, at this level, in order":

```csharp
b.Entity<Comment>().HasIndex(c => new { c.PostId, c.ParentId, c.CreatedAt });
```

### Loading comments: top level first, replies on demand

A popular post can have thousands of comments. Loading them all at once would be slow and mostly wasted. So
the app asks in two steps:

1. `GET /posts/{id}/comments?cursor=…` → top-level comments only (`ParentId == null`), a page at a time, with
   a cursor like the feed.
2. `GET /comments/{id}/replies` → the replies to one comment, only when someone taps "View replies".

The JSON shape is the app's `Comment` type: `id, postId, parentId, author, body, likesCount, repliesCount,
likedByMe, createdAt`. Write a `CommentDto` record and a `Projection(me)` exactly like `PostDto`'s in
Stage 2.

### Recipe: adding a comment (`POST /posts/{id}/comments` with `{ body, parentId }`)

1. Check the post exists (`db.Posts.AnyAsync(…)`), or return `NotFound()`.
2. Check the body isn't empty (`string.IsNullOrWhiteSpace(req.Body)`), or return a 400 `Problem(…)`.
3. If `parentId` is set, check that comment exists **and belongs to the same post**. (Never trust IDs from the
   app: otherwise someone could attach a reply to a comment on a completely different post.)
4. Add the `Comment` and `SaveChangesAsync()`.
5. Add 1 to the post's `CommentsCount` with `ExecuteUpdateAsync` (same pattern as likes, Stage 2).
6. If it's a reply, add 1 to the parent's `RepliesCount` the same way.
7. `await affinity.BumpAsync(me, postId, Weights.Comment);` (Stage 3.5).
8. Create a notification for the post's author (4.4), unless they're commenting on their own post.
9. Return the new comment as a `CommentDto`.

Comment likes work exactly like post likes.

---

## 4.2 Following people, and transactions

Following someone changes **three** things:

1. Add a row to `Follows`.
2. Add 1 to **my** `FollowingCount`.
3. Add 1 to **their** `FollowersCount`.

What if the server crashes, or the database connection drops, after step 1 but before step 3? The counters
would be wrong forever. You need all three to happen, or none of them.

> 🧠 **New idea: a transaction.** A **transaction** groups several database changes into one all-or-nothing
> unit. Think of a bank transfer: taking ₦5,000 from your account and adding it to mine must **both** happen,
> or **neither**. If anything fails part-way, the database **rolls back** every change in the transaction, as
> if it never started.

In EF Core, a single `SaveChangesAsync()` is already a transaction. But here you also use
`ExecuteUpdateAsync`, which runs immediately, outside the basket. So you open a transaction yourself:

```csharp
[HttpPost("users/{id:guid}/follow")]
public async Task<IActionResult> Follow(Guid id)
{
    var me = User.GetUserId();
    if (id == me) return Problem("You can't follow yourself", statusCode: 400);
    if (!await db.Users.AnyAsync(u => u.Id == id)) return NotFound();
    if (await db.Follows.AnyAsync(f => f.FollowerId == me && f.FolloweeId == id)) return NoContent();  // already following

    await using var tx = await db.Database.BeginTransactionAsync();

    db.Follows.Add(new Follow { FollowerId = me, FolloweeId = id });
    await db.SaveChangesAsync();
    await db.Users.Where(u => u.Id == me)
        .ExecuteUpdateAsync(s => s.SetProperty(u => u.FollowingCount, u => u.FollowingCount + 1));
    await db.Users.Where(u => u.Id == id)
        .ExecuteUpdateAsync(s => s.SetProperty(u => u.FollowersCount, u => u.FollowersCount + 1));

    await tx.CommitAsync();   // if anything above threw, we never get here, and everything is rolled back
    return NoContent();
}
```

### Reading the code

- The three checks at the top: you can't follow yourself, the person must exist, and following twice does
  nothing (idempotent again).
- `await using var tx = await db.Database.BeginTransactionAsync();` starts a transaction. `await using` means
  that when the method ends, the transaction is cleaned up. If it was never **committed**, cleaning up means
  **rolling back**.
- Every database change after that line is part of the transaction: the insert and both updates.
- `await tx.CommitAsync();` makes everything permanent, all at once. If any line before it threw an exception,
  the method exits early, `CommitAsync` never runs, and the database is left exactly as it was.

Unfollow is the mirror image: `ExecuteDeleteAsync` on the follow row, and only if it deleted one, subtract 1
from both counters, inside a transaction.

---

## 4.3 Profiles

`GET /users/{id}` returns the app's `User` type for **someone else's** profile. Most of it comes from their
`AppUser` row (use `UserDto.From` from Stage 3), plus a few **calculated** fields:

| Field | How to work it out |
| --- | --- |
| `isFollowing` | `await db.Follows.AnyAsync(f => f.FollowerId == me && f.FolloweeId == id)` |
| `postsCount` | `await db.Posts.CountAsync(p => p.AuthorId == id)` |
| `taggedCount` | `await db.PostMentions.CountAsync(m => m.UserId == id)` |

Because `UserDto` is a record, you can build one with `From` and then adjust it with `with`
([records, Chapter 3 §11](03-csharp-from-zero.md#11-records)):

```csharp
var dto = UserDto.From(user) with { IsFollowing = isFollowing, PostsCount = postsCount, TaggedCount = taggedCount };
```

Also in this area (see the [API contract](reference/api-contract.md), rows marked `users`): `PATCH /users/me`
(edit profile: only change the fields the app sent), `GET /users/suggested` (people you might follow: for
example, popular users you don't follow yet), `DELETE /users/me` (delete account), and
`GET /users/{id}/posts?tab=posts|tagged` (a profile's grid of posts: reuse `PostDto.Projection`).

> ⚠️ **Watch out: ownership.** `PATCH /users/me` must only ever change the **logged-in** user
> (`User.GetUserId()`), never an ID sent by the app. The general rule, which you'll see in the
> [security checklist](reference/security-checklist.md): **every query that touches someone's private data
> filters by the logged-in user's ID.**

---

## 4.4 Notifications

When someone likes your post, comments, or follows you, you get a notification.

```csharp
public class Notification
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }                 // who receives it
    public required string Type { get; set; }        // like | comment | reply | follow | points | badge
    public Guid? ActorId { get; set; }               // who did it (null for system notifications)
    public AppUser? Actor { get; set; }
    public required string Title { get; set; }
    public string Body { get; set; } = "";
    public string? ThumbnailUrl { get; set; }
    public DateTimeOffset? ReadAt { get; set; }      // null = unread
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
```

Index it for the only question you'll ask, "my notifications, newest first":

```csharp
b.Entity<Notification>().HasIndex(n => new { n.UserId, n.CreatedAt });
```

### Recipe

- **Creating them:** for now, add a `Notification` row inside the action that causes it: in `Like`, in the
  comment `Add`, in `Follow`. Skip it when people act on their own things (liking your own post shouldn't
  notify you).
- **`GET /notifications?cursor=`:** a page of the user's notifications, newest first, with a date cursor
  (Stage 2 pattern). The app's `read` field is `ReadAt != null`.
- **`POST /notifications/read-all`:** one `ExecuteUpdateAsync` setting `ReadAt` to now on all of this user's
  unread notifications.

> 💡 **Later:** writing notifications inside the request makes the like button a tiny bit slower. That's fine
> now. In Stages 7 and 9 you'll move this to a background job, along with push notifications.

---

## 4.5 Stories

Stories disappear after 24 hours.

```csharp
public class Story
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid AuthorId { get; set; }
    public AppUser Author { get; set; } = null!;
    public required string MediaUrl { get; set; }
    public string Caption { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAt { get; set; } = DateTimeOffset.UtcNow.AddHours(24);
}
```

Index: `(AuthorId, ExpiresAt)`.

### Recipe

- **Every** query only returns stories where `ExpiresAt > now`. Expired stories are invisible, even before
  they're deleted.
- `GET /stories` → the "rings" at the top of Home: people (you follow, plus yourself) with at least one active
  story. Shape: the app's `StoryRing` (`user`, `hasUnseen`).
- `GET /stories/{userId}` → that person's active stories, oldest first.
- **Cleanup:** add a nightly step (in a background job like Stage 3.5's) that deletes stories that expired
  more than a day ago.

---

## 4.6 Real search

Time to replace Stage 1's hard-coded search results. Searching has two halves: **posts** (search the
captions) and **people** (search names).

### Why not just `Contains`?

You could write `db.Posts.Where(p => p.Caption.Contains(q))`. It works on a small database, but:

- It's **slow**: the database has to read every caption, every time. A normal index can't help with "contains".
- It's **dumb**: searching "cooking" won't find "cook" or "cooked".

PostgreSQL has two built-in tools that fix this. They come as **extensions**: optional add-ons you switch on
per database.

### Full-text search, for posts

> 🧠 **New idea: full-text search.** Postgres can break text into **lexemes**: words reduced to their root, with
> filler words ("the", "a", "and") removed. "I'm cooking jollof for the party" becomes something like
> `'cook' 'jollof' 'parti'`. A search for "cooked jollof" is reduced the same way, and matched against those
> roots. That stored, reduced version is called a **`tsvector`** (text search vector), and it can have a
> special **GIN index** that makes searching millions of posts fast.

### Trigrams, for names

> 🧠 **New idea: trigrams.** Names aren't sentences, so word roots don't help. Instead, the `pg_trgm`
> extension splits text into overlapping groups of three letters: "Chioma" → `chi`, `hio`, `iom`, `oma`. A
> trigram index makes "name contains 'iom'" fast, which normal indexes can't do.

### The code

In `AppDbContext.OnModelCreating`:

```csharp
b.HasPostgresExtension("pg_trgm");
b.Entity<Post>()
    .HasGeneratedTsVectorColumn(p => p.SearchVector, "english", p => new { p.Caption })
    .HasIndex(p => p.SearchVector).HasMethod("GIN");
b.Entity<AppUser>().HasIndex(u => u.DisplayName).HasMethod("gin").HasOperators("gin_trgm_ops");
```

and on the `Post` entity (add `using NpgsqlTypes;` at the top of that file):

```csharp
public NpgsqlTsVector SearchVector { get; set; } = null!;
```

Then a migration (`dotnet ef migrations add Search`) and `database update`.

**Reading the code:**

- `HasPostgresExtension("pg_trgm")`: the migration will switch on the trigram extension.
- `HasGeneratedTsVectorColumn(…)`: add a `SearchVector` column that Postgres **calculates by itself** from
  `Caption`, using English word rules, and keeps up to date whenever a caption changes. You never set it.
- `.HasIndex(p => p.SearchVector).HasMethod("GIN")`: the special full-text index.
- The last line adds a trigram index on display names.

Then in `SearchController`:

```csharp
var posts = await db.Posts.Where(p => p.SearchVector.Matches(EF.Functions.WebSearchToTsQuery("english", q)))
                          .OrderByDescending(p => p.CreatedAt).Take(20).Select(PostDto.Projection(me)).ToListAsync();
var users = await db.Users.Where(u => EF.Functions.ILike(u.DisplayName, $"%{q}%") || EF.Functions.ILike(u.UserName!, $"%{q}%"))
                          .Take(20).ToListAsync();
```

- `WebSearchToTsQuery("english", q)` turns what the person typed into a search query, understanding
  Google-style input like `jollof -party` or `"jollof rice"`.
- `.Matches(…)` checks a post's `SearchVector` against it, using the GIN index.
- `EF.Functions.ILike(…, $"%{q}%")`: **ILIKE** is a case-insensitive match; `%` means "anything here", so
  `%iom%` means "contains *iom*". The trigram index makes this fast.

### Recipe: the rest of search

1. Change `SearchResultsDto` to hold real `PostDto`s: `List<PostDto> Posts` instead of `List<object>`.
2. Turn the users into the app's `UserSummary & { isFollowing }` shape: a `UserResultDto` with an
   `IsFollowing` worked out from `Follows`.
3. Respect the `type` parameter: `users` → only search people; `posts` → only posts; `all` → both.
4. **Recent searches:** a `RecentSearch` table (`UserId`, `Query`, `SearchedAt`, key on `UserId + Query`).
   `POST /search/recent` adds or updates a row; `GET /search/recent` returns the user's latest 8 queries,
   newest first.
5. **Trending:** a `TrendingTopic` table (Stage 7 caches it). For now you can fill it by hand, or with a nightly
   job that counts the most-used topics over the last day.

---

## 4.7 Files in the cloud: Cloudflare R2

Pictures are currently saved on your laptop's disk. That can't work in production: a server's disk is
often wiped when it restarts, and with several servers, each would have different files.

> 🧠 **New idea: object storage.** Services like **Cloudflare R2** (and Amazon S3) store files ("objects") for
> you. You put a file in a **bucket** (a named container) under a **key** (its name, like
> `images/0192a4b8.jpg`), and it gets a public URL. They're cheap, effectively unlimited, and very reliable.
> R2 is especially good for a media app because it **doesn't charge when people download files**.

> 🧠 **New idea: a CDN.** A **Content Delivery Network** keeps copies of your files in data centres all over
> the world, so a user in Lagos downloads a picture from a nearby city instead of from another continent.
> Serving R2 files through a custom domain on Cloudflare gives you its CDN for free.

### Step 1: An interface, so the switch is one line

Don't put R2 code in your controllers. Instead, describe what you need from storage as an **interface**
([Chapter 3 §15](03-csharp-from-zero.md#15-interfaces)), and write one class for each place you can store
files. Create `Features/Media/FileStorage.cs`:

```csharp
namespace COrb.Api.Features.Media;

public interface IFileStorage
{
    /// Saves the file under `key` (like "images/0192….jpg") and returns its public URL.
    Task<string> SaveAsync(Stream content, string key, string contentType, CancellationToken ct = default);
}

/// Saves files to wwwroot/uploads on this computer. For development only.
public class LocalFileStorage(IWebHostEnvironment env, IHttpContextAccessor http) : IFileStorage
{
    public async Task<string> SaveAsync(Stream content, string key, string contentType, CancellationToken ct = default)
    {
        var path = Path.Combine(env.WebRootPath ?? "wwwroot", "uploads", key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using (var file = File.Create(path))
            await content.CopyToAsync(file, ct);

        var request = http.HttpContext!.Request;
        return $"{request.Scheme}://{request.Host}/uploads/{key}";
    }
}
```

Register it in `Program.cs`:

```csharp
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton<IFileStorage, LocalFileStorage>();
```

- `IHttpContextAccessor` lets a class that **isn't** a controller see the current request (here, to build the
  file's URL from the address the app used).
- Notice `File.Create` works here without `System.IO.` in front: this isn't a controller, so there's no
  clashing `File()` method.

Then change `MediaController.Upload` to use it: ask for `IFileStorage storage` in the constructor, and replace
the "save to disk" lines with:

```csharp
var url = await storage.SaveAsync(file.OpenReadStream(), $"images/{name}", file.ContentType);
```

Everything works exactly as before. The difference is that `MediaController` no longer knows **where** files
go.

### Step 2: The R2 version

1. In the **Cloudflare dashboard**: open **R2**, create a bucket (e.g. `c-orb-media`), and create an **API
   token** with read/write access to it. You get an **Access Key ID**, a **Secret Access Key**, and your
   account's **endpoint** (`https://<account-id>.r2.cloudflarestorage.com`).
2. Store all three, and the bucket name, in user-secrets (e.g. `R2:AccessKeyId`, `R2:SecretAccessKey`,
   `R2:Endpoint`, `R2:Bucket`).
3. Make the bucket's files publicly readable through a **custom domain** like `media.yourdomain.com` (bucket
   **Settings → Custom Domains**). This is what puts Cloudflare's CDN in front of it. (While developing you
   can use the bucket's `r2.dev` address instead.)
4. Install the AWS S3 library. R2 speaks the same "language" as Amazon S3, so the S3 library works with it:

   ```bash
   dotnet add package AWSSDK.S3
   ```

5. Write `R2FileStorage : IFileStorage`. Its `SaveAsync` uploads with the S3 client's `PutObjectAsync`
   (bucket, key, stream, content type) and returns `https://media.yourdomain.com/<key>`. Cloudflare's
   ".NET / AWS SDK" page in the R2 docs shows exactly how to create the client for R2, including a couple of
   R2-specific settings. Follow it closely.
6. Switch over with **one line** in `Program.cs`:

   ```csharp
   builder.Services.AddSingleton<IFileStorage, R2FileStorage>();
   ```

That one-line switch is the whole point of the interface. Stage 4.5 adds three more methods to
`IFileStorage` for video.

---

## 4.8 Switch it on

Set:

```bash
EXPO_PUBLIC_LIVE=search,feed,auth,topics,comments,users,notifications,stories
```

and restart Expo. Work through each screen: comment and reply, follow and unfollow someone (watch both
counters change), open profiles, check notifications appear and can be marked read, post a story, and
search for people and posts.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `extension "pg_trgm" is not available` / permission error | The extension couldn't be enabled | Neon supports `pg_trgm`; make sure the migration runs as the database owner (`neondb_owner`) |
| Search finds nothing | `SearchVector` is empty for old rows, or the search words are all filler words | Generated columns fill in for existing rows when the migration runs; check with `SELECT "SearchVector" FROM "Posts" LIMIT 3;`. Try a more specific word |
| Follow counts drift out of step | Changes made outside a transaction | Use the transaction pattern from 4.2 for follow **and** unfollow |
| Replies appear as top-level comments | `ParentId` not saved, or the top-level query doesn't filter `ParentId == null` | Check both |
| Uploads fail after switching to R2 with `403` or signature errors | Wrong keys or endpoint, or a missing R2-specific setting | Recheck the secrets; compare your S3 client setup with Cloudflare's .NET guide line by line |
| Pictures upload to R2 but don't display | The bucket isn't publicly readable at the URL you return | Check the custom domain (or `r2.dev` access) is enabled, and open a returned URL directly in the browser |

---

## ✅ Done when

- [ ] Comments and replies work, and counts stay correct.
- [ ] Follow/unfollow updates both people's counters, every time.
- [ ] Profiles show the right numbers and Follow button state.
- [ ] Notifications appear for likes, comments and follows, and "mark all read" works.
- [ ] Stories appear and disappear after 24 hours.
- [ ] Search finds real people and posts; recent searches are remembered.
- [ ] Uploaded images are stored in R2 and load from your custom domain.
- [ ] Git commit.

**Check your understanding:** can you explain what a transaction guarantees and when you need to open one
yourself; why `Contains` isn't good enough for search; and why `MediaController` asks for an `IFileStorage`
instead of an `R2FileStorage`?

---

**Next:** [Stage 4.5: Shorts (short videos) →](10-stage-4.5-shorts.md)
