# Stage 4.5: Shorts (Short Videos)

**Goal:** vertical videos up to 60 seconds that play full-screen, one per swipe, like Reels or TikTok. ★★★★

There's no new live switch: Shorts ride on `feed`, because **a Short is just a post whose media is one video**.

**Before this stage:** posts and likes ([Stage 2](06-stage-2-database-and-feed.md)), login
([Stage 3](07-stage-3-accounts-and-login.md)), topics ([Stage 3.5](08-stage-3.5-for-you-feed.md)) and R2
storage ([Stage 4](09-stage-4-social.md#47-files-in-the-cloud-cloudflare-r2)).

**New ideas in this stage:** how video files work · presigned uploads · a queue and a background worker ·
FFmpeg · status values (enums) · counting views without double-counting · running raw SQL safely.

> **The app side is already built.** `app/(app)/shorts/index.tsx` is the full-screen viewer,
> `components/shorts/short-slide.tsx` plays one video with `expo-video`, Home's **Shorts** tab shows a grid,
> and the Upload sheet accepts one video. Until you finish this stage it plays free sample clips from Mixkit
> (see `SHORT_SEED` in `client/lib/api/mock-data.ts`).

---

## 4.5.1 Video in five minutes

You don't need to be a video expert, but a few words will come up constantly.

| Word | Meaning | Everyday comparison |
| --- | --- | --- |
| **Container** | The file format that holds the video and audio together: **MP4**, **MOV** | A lunchbox |
| **Codec** | How the pictures (or sound) are squeezed to make them small: **H.264**, **HEVC (H.265)** for video; **AAC** for audio | The packing method inside the lunchbox |
| **Resolution** | Picture size in pixels: 720p (720 wide on a vertical video), 1080p, 4K | Photo size |
| **Bitrate / quality** | How much data per second. Higher = sharper and bigger | |
| **Transcoding** | Converting a video from one codec/size to another | Repacking the lunchbox |
| **Poster frame** | A still image from the video, shown in grids and before playback | The cover of a DVD |
| **Faststart** | Putting the MP4's index at the **start** of the file, so playback can begin before the whole file has downloaded | Putting the table of contents at the front of the book |
| **HLS** | Video cut into small chunks at several qualities; the player switches quality to match the connection | |

**Why this matters:** phones record in all sorts of ways: iPhones use HEVC, some phones film in 4K, many
videos are stored sideways with a "rotate me" flag. Not every phone and browser can play all of those. So
every upload gets **transcoded** into **one predictable format**: a 720p MP4 using H.264 + AAC, with
faststart. That plays everywhere and starts instantly.

---

## 4.5.2 The decisions behind it

| Question | Choice (version 1) | Why |
| --- | --- | --- |
| Is a Short its own table? | **No.** It's a `Post` with one `PostMedia` of type `video` | Likes, comments, topics, For You ranking, reports and notifications all work for free. You add a few columns, not a whole feature |
| How does the file reach storage? | The app uploads **straight to R2** with a **presigned URL** | Videos are 10–100 MB. Sending them through your API would tie up the server, eat its bandwidth, and hit request time limits |
| What format do you serve? | Re-encode every upload to **one 720p MP4** (H.264 + AAC, faststart) plus a **JPG poster** | One predictable file that plays on every phone and browser and starts instantly |
| Who does the re-encoding? | **Free now:** FFmpeg in a background worker inside your API. **Paid later:** Cloudflare Stream or Mux | FFmpeg is free and teaches you how video works. The paid services add adaptive streaming (HLS) and global delivery once you have real traffic |
| Limits | **≤ 60 seconds, ≤ 100 MB**, MP4 or MOV | Checked in the app *and* on the server (never trust the app) |
| Where do videos come from? | **Your users' uploads** | See 4.5.10 for filling a brand-new app legally |

---

## 4.5.3 How an upload flows

```text
 App                                API (C#)                              R2              Worker (same process)
  │ 1. POST /media/uploads ───────► check type/size/length
  │    {contentType,sizeBytes,      save PostMedia (status = Uploading)
  │     durationSec}                presign a PUT URL (valid 10 min)
  │ ◄─── {mediaId, uploadUrl} ─────
  │ 2. PUT the video ─────────────────────────────────────────────────► uploads/{user}/{id}.mov
  │ 3. POST /posts ───────────────► object exists? → status = Processing
  │    {caption, mediaIds:[id],     save the Post (hidden from feeds for now)
  │     topicIds}                   enqueue(mediaId) ───────────────────────────────────► 4. download original
  │ ◄─── 201 Post                                                                           ffprobe: check it
  │                                                                                         ffmpeg: 720p MP4 + poster
  │                                                                     shorts/{id}.mp4 ◄── upload results
  │                                                                     shorts/{id}.jpg     status = Ready
  │ 5. GET /feed?tab=shorts ──────► only posts whose media are all Ready
```

In words:

1. The app **asks permission** to upload: "I have a 34-second, 48 MB MOV". The server checks the limits,
   creates a `PostMedia` row marked **Uploading**, and replies with a special one-time upload address.
2. The app uploads the video **directly to R2**, using that address. Your server isn't involved; it never
   touches the 48 MB.
3. The app creates the post as usual. The server checks the file really arrived, marks the media
   **Processing**, saves the post (hidden for now), and puts the media ID in a **queue**.
4. A **worker** running in the background takes it from the queue, downloads the original, checks it,
   converts it, uploads the results, and marks it **Ready**.
5. The post now appears in feeds.

The app already does steps 1–3 (`uploadVideo` in `client/lib/api/social.ts`) when `feed` is live.

---

## 4.5.4 Data changes

Add to `PostMedia` and `Post` (Stage 2's entities), plus one small table. In `Domain/`:

```csharp
public enum MediaStatus { Uploading, Processing, Ready, Failed }

public class PostMedia
{
    // …existing properties (Id, PostId, OwnerId, Url, Type, Width, Height, Position)…
    public string? StorageKey { get; set; }                   // where the original upload sits in R2
    public string? ThumbnailUrl { get; set; }                 // poster frame (video only)
    public double? DurationSec { get; set; }                  // video only
    public MediaStatus Status { get; set; } = MediaStatus.Ready; // images are ready the moment they're saved
}

public class Post
{
    // …existing properties…
    public int ViewsCount { get; set; }
}

/// One row per person, per post, per day: the primary key makes double counting impossible.
public class PostView
{
    public Guid PostId { get; set; }
    public Guid UserId { get; set; }
    public DateOnly Day { get; set; }
}
```

(Don't create a second `PostMedia` or `Post` class! Add the new properties **into** the classes you already
have. The `// …existing properties…` comment stands for what's already there.)

### Reading the code

> 🧠 **New idea: an `enum`.** An **enum** (*enumeration*) is a type with a fixed list of named values.
> `MediaStatus` can only ever be `Uploading`, `Processing`, `Ready` or `Failed`. Compare that with a
> `string Status`, where a typo like `"Proccessing"` would compile fine and silently break things. With an
> enum, `MediaStatus.Proccessing` is a compile error.

A media item's status moves in one direction:

```text
Uploading ──(file arrived, post created)──► Processing ──(worker succeeded)──► Ready
                                                  └──────(worker failed)──────► Failed
```

- `StorageKey`: the key of the **original** upload in R2, so the worker knows what to download.
- `DateOnly`: a date with no time (`2026-10-19`). Perfect for "one view per day".

### Tell EF Core about them

```csharp
// AppDbContext
public DbSet<PostView> PostViews => Set<PostView>();

// OnModelCreating
b.Entity<PostMedia>().Property(m => m.Status).HasConversion<string>();   // store "Ready", not 2
b.Entity<PostView>().HasKey(v => new { v.PostId, v.UserId, v.Day });
```

- `HasConversion<string>()`: enums are numbers inside C# (`Uploading` = 0, `Processing` = 1…). This stores
  the **name** in the database instead, so `psql` shows `Ready` rather than a mysterious `2`.
- The `PostView` primary key is all three columns: the database will refuse a second row for the same post,
  user and day.

Then `dotnet ef migrations add Shorts` and `dotnet ef database update --connection '…'`.

### Send the new fields to the app

The app expects `thumbnailUrl`, `durationSec` and `status` (`"processing"` or `"ready"`) on each media item,
and `viewsCount` on the post:

```csharp
public record MediaDto(Guid Id, string Url, string Type, int Width, int Height,
    string? ThumbnailUrl, double? DurationSec, string Status);

// in PostDto.Projection:
p.Media.OrderBy(m => m.Position).Select(m => new MediaDto(m.Id, m.Url, m.Type, m.Width, m.Height,
    m.ThumbnailUrl, m.DurationSec, m.Status == MediaStatus.Ready ? "ready" : "processing")).ToList(),
// …and add p.ViewsCount to PostDto (a new `int ViewsCount` parameter, in the same position in both places)
```

`MediaDto` now has three more values, so also update the one other place that creates a `MediaDto`: the end
of `MediaController.Upload` (Stage 2), which should become
`new MediaDto(media.Id, media.Url, media.Type, media.Width, media.Height, null, null, "ready")`.

---

## 4.5.5 Presigned upload URLs

> 🧠 **New idea: a presigned URL.** Normally, uploading to your R2 bucket needs your secret R2 key, which must
> never leave your server. A **presigned URL** is a normal R2 address with a **signature** in it that says:
> "whoever holds this link may upload **one** file, to **this exact key**, of **this type**, in the next
> **10 minutes**". Your server creates the signature with its secret; the app gets the link, not the secret.
>
> It's like a **valet key** for a car: it opens the door and starts the engine, but doesn't open the boot,
> and it only works for a while.

Add three methods to Stage 4's `IFileStorage`:

```csharp
public interface IFileStorage
{
    Task<string> SaveAsync(Stream content, string key, string contentType, CancellationToken ct = default); // returns the public URL
    string GetUploadUrl(string key, string contentType, TimeSpan validFor);
    Task<bool> ExistsAsync(string key, CancellationToken ct = default);
    Task DownloadToFileAsync(string key, string path, CancellationToken ct = default);
}
```

| Method | Used for |
| --- | --- |
| `GetUploadUrl` | Step 1: make the presigned link |
| `ExistsAsync` | Step 3: did the upload actually arrive? |
| `DownloadToFileAsync` | Step 4: the worker fetches the original |

The R2 versions (add `using Amazon.S3;` and `using Amazon.S3.Model;` at the top of `R2FileStorage`):

```csharp
// R2FileStorage (AWSSDK.S3). `s3` is the AmazonS3Client you configured in Stage 4, `bucket` your bucket name.
public string GetUploadUrl(string key, string contentType, TimeSpan validFor) =>
    s3.GetPreSignedURL(new GetPreSignedUrlRequest
    {
        BucketName = bucket,
        Key = key,
        Verb = HttpVerb.PUT,
        ContentType = contentType,          // the app must send the same Content-Type header
        Expires = DateTime.UtcNow.Add(validFor),
    });

public async Task<bool> ExistsAsync(string key, CancellationToken ct = default)
{
    try { await s3.GetObjectMetadataAsync(bucket, key, ct); return true; }
    catch (AmazonS3Exception e) when (e.StatusCode == System.Net.HttpStatusCode.NotFound) { return false; }
}

public async Task DownloadToFileAsync(string key, string path, CancellationToken ct = default)
{
    using var obj = await s3.GetObjectAsync(bucket, key, ct);
    await obj.WriteResponseStreamToFileAsync(path, append: false, ct);
}
```

### Reading the code

- **`GetUploadUrl`** asks the S3 library to sign a `PUT` (upload) request for that key and content type,
  valid until `Expires`.
- **`ExistsAsync`** asks R2 for the file's details (its **metadata**). If R2 answers "not found", the
  library throws an `AmazonS3Exception` with status 404. `catch (…) when (…)` is an **exception filter**: it
  only catches that exception **when** the condition is true. So "not found" becomes `false`, and any other
  problem (say, wrong keys) still throws, as it should.
- **`DownloadToFileAsync`** downloads the object and writes it to a file on disk.

Two things trip everyone up:

1. **CORS on the bucket.** Phones don't care about CORS, but the web version of the app uploads from a
   browser ([CORS, Stage 1](05-stage-1-hello-api.md#12-programcs-starting-the-server)). In the Cloudflare
   dashboard → **R2** → your bucket → **Settings → CORS**, allow `PUT` from your web origin (and
   `http://localhost:8081` while developing) with the `Content-Type` header.
2. **The same `Content-Type`.** The signature covers it. If the app sends a different one, R2 answers `403`.

> 💡 **Before R2 is set up**, `LocalFileStorage.GetUploadUrl` can return a URL to a tiny endpoint of your own,
> e.g. `PUT /api/v1/media/local/{key}`, that copies `Request.Body` into `wwwroot`. The app doesn't care where
> the URL points.

---

## 4.5.6 The endpoints

### Step 1: ask for an upload URL

In `MediaController`:

```csharp
public record UploadRequest(string ContentType, long SizeBytes, double DurationSec);
public record UploadTicketDto(Guid MediaId, string UploadUrl, DateTimeOffset ExpiresAt);

// MediaController (from Stage 2)
private static readonly string[] VideoTypes = ["video/mp4", "video/quicktime"];
private const long MaxVideoBytes = 100 * 1024 * 1024;

/// Step 1: check the request and hand back a one-time upload URL.
[Authorize]
[HttpPost("uploads")]
public async Task<ActionResult<UploadTicketDto>> CreateUpload(UploadRequest req, [FromServices] IFileStorage storage)
{
    if (!VideoTypes.Contains(req.ContentType)) return Problem("Only MP4 or MOV videos", statusCode: 415);
    if (req.SizeBytes is <= 0 or > MaxVideoBytes) return Problem("Videos can be up to 100 MB", statusCode: 413);
    if (req.DurationSec > 60.5) return Problem("Shorts can be up to 60 seconds", statusCode: 422);

    var me = User.GetUserId();
    var ext = req.ContentType == "video/quicktime" ? ".mov" : ".mp4";
    var media = new PostMedia
    {
        OwnerId = me,
        Type = "video",
        Url = "",                                  // filled in by the worker
        Status = MediaStatus.Uploading,
        StorageKey = $"uploads/{me}/{Guid.CreateVersion7()}{ext}",
    };
    db.Media.Add(media);
    await db.SaveChangesAsync();

    var validFor = TimeSpan.FromMinutes(10);
    var url = storage.GetUploadUrl(media.StorageKey, req.ContentType, validFor);
    return new UploadTicketDto(media.Id, url, DateTimeOffset.UtcNow.Add(validFor));
}
```

**Reading the code:**

- The two `record`s go at the top of the file, outside the class; the `VideoTypes`, `MaxVideoBytes` and the
  action go inside `MediaController`. (If your `MediaController` already asks for `IFileStorage` in its
  constructor since Stage 4, use that instead of `[FromServices] IFileStorage storage`.)
- `[FromServices]` asks dependency injection for something **just for this one action**, instead of through
  the constructor ([attributes, Chapter 3 §21](03-csharp-from-zero.md#21-attributes)).
- `100 * 1024 * 1024`: 100 MB in bytes (1 KB = 1,024 bytes, 1 MB = 1,024 KB).
- `req.SizeBytes is <= 0 or > MaxVideoBytes`: a **pattern** meaning "is it ≤ 0, or more than the max?". Same
  as `req.SizeBytes <= 0 || req.SizeBytes > MaxVideoBytes`, just shorter.
- Three different error codes, so the app can tell what went wrong: **415** wrong type, **413** too large
  ("Payload Too Large"), **422** too long ("Unprocessable Content": understood, but not acceptable).
- The `StorageKey` puts each user's uploads in their own folder in R2: `uploads/<user id>/<new id>.mov`.
- The media row is saved **before** returning the URL, so the worker can find it later.

### Step 3: create the post

Step 3 is the `POST /posts` you already have in `FeedController.Create`. Ask for `IFileStorage storage` and
`VideoQueue videoQueue` (4.5.7) in `FeedController`'s constructor (and add `using COrb.Api.Features.Media;` at
the top of the file, since that's where both live), then add this **after** you've loaded the caller's media:

```csharp
var video = media.FirstOrDefault(m => m.Type == "video");
if (video is not null)
{
    if (media.Count > 1) return Problem("A Short is a single video", statusCode: 422);
    if (!await storage.ExistsAsync(video.StorageKey!))
        return Problem("The video hasn't finished uploading", statusCode: 409);
    video.Status = MediaStatus.Processing;
}
// …create the post and SaveChangesAsync as before, then:
if (video is not null) await videoQueue.EnqueueAsync(video.Id);
```

- A Short is exactly one video, nothing else.
- `ExistsAsync` makes sure the upload really reached R2, so the app can't create a post for a video it never
  sent. If not, **409 Conflict**.
- The video is put in the queue only **after** `SaveChangesAsync`, so the worker never looks for a row that
  isn't saved yet.

### Hide unfinished posts

Everywhere you list posts (the feed, `ForYouRanker`'s candidate query, profiles, search), only show posts whose
media are all ready. Then **Shorts is just a filter** on the feed you built in Stage 2:

```csharp
query = query.Where(p => p.Media.All(m => m.Status == MediaStatus.Ready));
if (tab == "shorts")
    query = query.Where(p => p.Media.Any(m => m.Type == "video"));
```

`All(…)` is true for a post with no media at all, so text-only posts still show.

### Views: once per person per day

The app calls `POST /posts/{id}/view` when a Short starts playing. Add to `FeedController`:

```csharp
[Authorize]
[HttpPost("posts/{id:guid}/view")]
public async Task<IActionResult> View(Guid id)
{
    var me = User.GetUserId();
    var today = DateOnly.FromDateTime(DateTime.UtcNow);

    // ON CONFLICT DO NOTHING: a second view today inserts nothing, so `added` is 0
    var added = await db.Database.ExecuteSqlAsync(
        $"""INSERT INTO "PostViews" ("PostId", "UserId", "Day") VALUES ({id}, {me}, {today}) ON CONFLICT DO NOTHING""");
    if (added == 1)
        await db.Posts.Where(p => p.Id == id)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.ViewsCount, p => p.ViewsCount + 1));
    return NoContent();
}
```

**Reading the code:**

- This is **raw SQL**: sometimes it's simpler to write SQL directly than to express it in LINQ. `INSERT … ON
  CONFLICT DO NOTHING` means "add this row, unless it would break the primary key, in which case quietly do
  nothing". The primary key is (post, user, day), so the first view today inserts a row (`added` is 1) and
  later views today insert nothing (`added` is 0).
- Only when a row was actually added does `ViewsCount` go up. Rewatching all day counts once.
- `$"""…"""` is an **interpolated raw string**: the triple quotes let you write `"PostViews"` (with its double
  quotes, which Postgres needs for capitalised names) without escaping anything.

> ⚠️ **Watch out: this `$"…"` is safe, but only here.** Gluing user input into SQL text is the classic
> **SQL injection** hole: someone sends `'); DROP TABLE "Posts"; --` as an ID, and your database runs it.
> `ExecuteSqlAsync` is special: it turns every `{value}` into a separate **parameter** that the database
> treats as data, never as SQL. **Only** use `$"…"` with `ExecuteSqlAsync` / `FromSql`. Never build SQL with
> `$"…"` and pass it to a method that takes a plain `string` (like `ExecuteSqlRawAsync`).

(At millions of views a day, counting in Postgres gets expensive. Stage 7 moves counting to Redis.)

---

## 4.5.7 The video worker

Converting a video takes seconds to minutes. You can't make the app wait that long for `POST /posts` to
answer. So the request just drops the job in a **queue**, answers immediately, and a **background worker**
does the slow part.

> 🧠 **The restaurant again.** A waiter doesn't stand at the stove while your food cooks. They clip the order
> ticket onto the rail and go back to the dining room. A cook takes tickets off the rail, one at a time, and
> cooks them. The rail is the **queue**; the cook is the **worker**.

### Install FFmpeg

**FFmpeg** is a free, extremely capable program that can read and convert almost any video. **FFMpegCore** is a
C# package that drives it for you.

```bash
dotnet add package FFMpegCore
```

```bash
brew install ffmpeg
```

(Windows: `winget install ffmpeg`. In Docker, Stage 10: `apt-get install -y ffmpeg`.) Check with
`ffmpeg -version`.

### The code

Two classes, in **two separate files**. (Why separate? See the note after the code.)

`Features/Media/VideoQueue.cs`:

```csharp
using System.Threading.Channels;

namespace COrb.Api.Features.Media;

/// A tiny in-memory queue. Stage 9 replaces it with Hangfire so jobs survive restarts and retry.
public class VideoQueue
{
    private readonly Channel<Guid> channel = Channel.CreateUnbounded<Guid>();
    public ValueTask EnqueueAsync(Guid mediaId) => channel.Writer.WriteAsync(mediaId);
    public IAsyncEnumerable<Guid> ReadAllAsync(CancellationToken ct) => channel.Reader.ReadAllAsync(ct);
}
```

`Features/Media/VideoProcessingWorker.cs`:

```csharp
using COrb.Api.Data;
using COrb.Api.Domain;
using FFMpegCore;
using FFMpegCore.Enums;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Media;

/// Turns an uploaded video into a predictable 720p MP4 + JPG poster, then marks it Ready.
public class VideoProcessingWorker(
    VideoQueue queue, IServiceScopeFactory scopes, ILogger<VideoProcessingWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await RequeueStuckAsync(stoppingToken); // videos that were processing when the server last stopped

        await foreach (var mediaId in queue.ReadAllAsync(stoppingToken))
        {
            try { await ProcessAsync(mediaId, stoppingToken); }
            catch (Exception e)
            {
                log.LogError(e, "Video {MediaId} failed", mediaId);
                await SetStatusAsync(mediaId, MediaStatus.Failed);
            }
        }
    }

    private async Task ProcessAsync(Guid mediaId, CancellationToken ct)
    {
        // The worker lives as long as the app, but a DbContext must be short-lived: make a scope per job.
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IFileStorage>();
        var media = await db.Media.FirstAsync(m => m.Id == mediaId, ct);

        var work = Directory.CreateTempSubdirectory("short-");
        try
        {
            var original = Path.Combine(work.FullName, "original");
            var mp4 = Path.Combine(work.FullName, "video.mp4");
            var poster = Path.Combine(work.FullName, "poster.jpg");
            await storage.DownloadToFileAsync(media.StorageKey!, original, ct);

            // 1. Inspect (ffprobe): is it really a video, and short enough?
            var info = await FFProbe.AnalyseAsync(original, cancellationToken: ct);
            if (info.PrimaryVideoStream is null) throw new InvalidOperationException("No video stream");
            if (info.Duration > TimeSpan.FromSeconds(61)) throw new InvalidOperationException("Too long");

            // 2. Re-encode (ffmpeg): H.264 + AAC, 720 px wide (height keeps the ratio),
            //    "faststart" moves the index to the front so playback starts before the download finishes.
            //    ffmpeg also applies the phone's rotation flag, so sideways videos come out upright.
            await FFMpegArguments.FromFileInput(original)
                .OutputToFile(mp4, overwrite: true, o => o
                    .WithVideoCodec(VideoCodec.LibX264)
                    .WithConstantRateFactor(26)            // quality: lower = better and bigger (18–28 is sane)
                    .WithAudioCodec(AudioCodec.Aac)
                    .WithVideoFilters(f => f.Scale(720, -2))
                    .WithFastStart())
                .ProcessAsynchronously();

            // 3. Poster frame, 1 second in
            await FFMpeg.SnapshotAsync(mp4, poster, captureTime: TimeSpan.FromSeconds(1));

            // 4. Publish both files and fill in the media row
            await using (var file = File.OpenRead(mp4))
                media.Url = await storage.SaveAsync(file, $"shorts/{media.Id}.mp4", "video/mp4", ct);
            await using (var file = File.OpenRead(poster))
                media.ThumbnailUrl = await storage.SaveAsync(file, $"shorts/{media.Id}.jpg", "image/jpeg", ct);

            var result = await FFProbe.AnalyseAsync(mp4, cancellationToken: ct);
            media.Width = result.PrimaryVideoStream!.Width;
            media.Height = result.PrimaryVideoStream.Height;
            media.DurationSec = Math.Round(result.Duration.TotalSeconds, 1);
            media.Status = MediaStatus.Ready;
            await db.SaveChangesAsync(ct);
        }
        finally
        {
            work.Delete(recursive: true); // never leave video files on the server's disk
        }
    }

    private async Task SetStatusAsync(Guid mediaId, MediaStatus status)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Media.Where(m => m.Id == mediaId).ExecuteUpdateAsync(s => s.SetProperty(m => m.Status, status));
    }

    private async Task RequeueStuckAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var stuck = await db.Media.Where(m => m.Status == MediaStatus.Processing).Select(m => m.Id).ToListAsync(ct);
        foreach (var id in stuck) await queue.EnqueueAsync(id);
    }
}
```

Register both in `Program.cs`:

```csharp
builder.Services.AddSingleton<VideoQueue>();                 // one queue shared by requests and the worker
builder.Services.AddHostedService<VideoProcessingWorker>();
```

> ⚠️ **Why two files: error CS0104.** `System.Threading.Channels` has a type called `Channel` (the queue), and
> `FFMpegCore.Enums` *also* has a type called `Channel` (an audio channel). If one file has `using` lines for
> both, C# can't tell which `Channel` you mean and stops with
> `CS0104: 'Channel' is an ambiguous reference between 'System.Threading.Channels.Channel' and
> 'FFMpegCore.Enums.Channel'`. Keeping the queue in its own file, without the FFmpeg `using`s, avoids the
> clash. (The other fix is to write the full name, `System.Threading.Channels.Channel<Guid>`, where you mean
> it. Two namespaces using the same name is exactly the problem namespaces exist to solve,
> [Chapter 3 §12](03-csharp-from-zero.md#12-namespaces-and-using).)

### Reading the code

#### The queue

- A **`Channel<Guid>`** is .NET's built-in queue for passing items between parts of a program safely, even when
  several things use it at once. One side **writes** (requests add media IDs), the other side **reads** (the
  worker takes them).
- `VideoQueue` is registered as a **singleton**: there must be exactly **one** queue, shared by every request
  and the worker. (If each request got its own, the worker would never see anything.)

#### The worker loop

- `: BackgroundService` and `ExecuteAsync`: like the nightly job in Stage 3.5, started with the app.
- `RequeueStuckAsync` runs first: if the server stopped while videos were `Processing`, they'd be stuck
  forever, so put them back in the queue.
- `await foreach (var mediaId in queue.ReadAllAsync(stoppingToken))` waits for the next ID, processes it, and
  waits again, forever, until the server shuts down. (`await foreach` is `foreach` for things that arrive over
  time.)
- The `try`/`catch` around each job means **one bad video can't stop the worker**: it's logged, marked
  `Failed`, and the worker moves on to the next.

#### Processing one video

- `scopes.CreateScope()`: the same "background work needs its own scope" rule as Stage 3.5.
- `Directory.CreateTempSubdirectory("short-")` makes a fresh temporary folder for this job's files, and the
  `finally` block **always** deletes it, success or failure ([`finally`, Chapter 3 §19](03-csharp-from-zero.md#19-exceptions)).
  Video files are big; leaving them around would fill the server's disk.
- **Inspect** with `FFProbe.AnalyseAsync`: does it actually contain video, and is it really ≤ 60 seconds?
  (The app *said* so, but never trust the app.) If not, `throw`, and the `catch` marks it `Failed`.
- **Re-encode** with `FFMpegArguments…`. Each line maps to one FFmpeg option:

  | C# | FFmpeg option | Means |
  | --- | --- | --- |
  | `WithVideoCodec(VideoCodec.LibX264)` | `-c:v libx264` | Encode video as H.264 |
  | `WithConstantRateFactor(26)` | `-crf 26` | Quality level. Lower = better and bigger. 18–28 is the sensible range |
  | `WithAudioCodec(AudioCodec.Aac)` | `-c:a aac` | Encode sound as AAC |
  | `WithVideoFilters(f => f.Scale(720, -2))` | `-vf scale=720:-2` | 720 pixels wide; height worked out to keep the shape (`-2` = "whatever keeps the ratio, rounded to an even number") |
  | `WithFastStart()` | `-movflags +faststart` | Index at the front, so playback starts immediately |

- **Poster**: grab the frame 1 second in.
- **Publish**: upload the new MP4 and JPG through `IFileStorage`, record their URLs, read the final width,
  height and duration, mark it `Ready`, and save.

> ⚠️ **Watch out:** FFMpegCore's method names occasionally change between versions. If one doesn't compile,
> check the package's README. The table above says what each step must do in plain FFmpeg terms
> (`-c:v libx264 -crf 26 -c:a aac -vf scale=720:-2 -movflags +faststart`).

### Housekeeping

Add two clean-up steps to your nightly job (Stage 3.5): delete `Uploading` media older than a day (the app
asked for an upload URL but never created a post), and delete the **original** upload files of `Ready` videos
older than a week (you only need the converted copy).

### On free hosting

A 60-second clip can take a minute or two to process, because free servers get a tiny slice of CPU. That's fine
while you build. When Shorts get real use, switch to **Cloudflare Stream** (pay per minute stored and watched)
or **Mux**. Your worker's job becomes "send the file to the service and save the playback URL it gives you". The
app doesn't change: `url` simply becomes an HLS `.m3u8` address, which `expo-video` plays as-is.

---

## 4.5.8 What the app does (already built)

| Piece | File | What it does |
| --- | --- | --- |
| Shorts grid | `app/(app)/(tabs)/(home)/index.tsx` | Home's Shorts tab: `GET /feed?tab=shorts`, a 2-column grid of posters (`thumbnailUrl`) with view counts |
| Viewer | `app/(app)/shorts/index.tsx` | Full-screen vertical pager. Opens at `?start=<postId>`, loads more pages as you swipe, mute toggle (web starts muted because browsers block autoplay with sound) |
| One video | `components/shorts/short-slide.tsx` | `useVideoPlayer` + `VideoView`. Only the slide on screen plays; the ones above and below are loaded so they're ready. Tap to pause, double-tap to like, a thin progress bar, calls `POST /posts/{id}/view` when it starts |
| Upload | `app/(app)/upload.tsx` + `uploadVideo` in `lib/api/social.ts` | Pick one video (≤ 60 s, checked in the picker) → steps 1–3 of 4.5.3 |
| Feed | `components/feed/post-card.tsx` | A video post in For You shows its poster with a play button and opens the viewer |

Want more honest view counts later? Call `view` after two seconds of playback instead of on start.

---

## 4.5.9 Try it

1. With `feed` live, record a short video on your phone (or use any MP4/MOV under 60 seconds) and post it.
2. It doesn't appear at first (it's processing). Watch the server terminal: no errors?
3. Within a minute or two, it appears in the Shorts tab, and plays instantly.
4. In `psql`: `SELECT "Status", "Url", "ThumbnailUrl" FROM "Media" WHERE "Type" = 'video';`
5. Watch it twice: `ViewsCount` goes up once.
6. Try a 2-minute video, or a 300 MB one: the app gets a clear error.

---

## 4.5.10 Getting videos legally

- **Never** download or re-post videos from TikTok, Instagram, YouTube or X. It breaks their terms and the
  creators' copyright, and it's the fastest way to get your app pulled from the app stores.
- To **fill a brand-new app** so the Shorts tab isn't empty on day one, use stock libraries that allow it:
  **Pexels** (free API key, ask for portrait videos, credit the creator), **Mixkit** (what the fake data uses) or
  **Pixabay**. Read each licence. Write a one-off seed script that downloads a few dozen clips, runs them
  through the same worker, and posts them from a "C-Orb Picks" account.
- The real fuel is **your users' uploads**. Rewards (Stage 9) already pay per post; Shorts are the obvious thing
  to reward.
- Every upload needs **moderation** before you grow: at minimum a Report button (posts already have one) and an
  admin list of reported posts. Automated video moderation comes in Stage 11.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Upload from the web app fails with a CORS error | The R2 bucket's CORS doesn't allow `PUT` from your origin | Bucket **Settings → CORS** (4.5.5) |
| Upload fails with **403** | The `Content-Type` header the app sends differs from the one in the signature, or the URL expired | Make them identical; upload within 10 minutes |
| `POST /posts` answers **409** "hasn't finished uploading" | The `PUT` to R2 didn't succeed | Check the upload request in the Network tab |
| Video stays "processing" forever | The worker crashed, isn't registered, or FFmpeg isn't installed | Check the server terminal for `Video … failed`; check `AddHostedService<VideoProcessingWorker>()`; run `ffmpeg -version` |
| `Instance of ffmpeg not found` / `ffprobe not found` | FFmpeg isn't on the PATH of the server | `brew install ffmpeg`, then restart the server from a **new** terminal tab |
| Status `Failed` | Check the logged exception: not a real video, longer than 61 s, or an FFmpeg error | Fix the cause; you can set it back to `Processing` and restart to retry |
| `relation "PostViews" does not exist` | The `Shorts` migration wasn't applied | `dotnet ef database update` |
| Views go up every time | `ON CONFLICT` isn't catching duplicates | Check the `PostView` key is all three columns (`PostId, UserId, Day`) |

---

## ✅ Done when

With `feed` live:

- [ ] Posting a phone video shows nothing at first (processing), then it appears in the Shorts tab within a
      minute or two.
- [ ] It starts playing instantly, served from R2.
- [ ] Views go up once per person per day.
- [ ] A 2-minute or 300 MB video is rejected with a clear message.
- [ ] The server's temporary folder doesn't fill up with video files.
- [ ] Git commit.

**Check your understanding:** can you explain why the app uploads videos straight to R2 instead of through your
API; what the queue and the worker each do; why the worker creates a scope per job; and why `ExecuteSqlAsync`
with `{id}` is safe but gluing text into SQL isn't?

---

**Next:** [Stage 5: Marketplace →](11-stage-5-marketplace.md)
