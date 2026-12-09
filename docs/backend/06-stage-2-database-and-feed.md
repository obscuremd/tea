# Stage 2: Database + the Feed

**Goal:** real posts, stored in a real database. The Home feed loads them with infinite scroll, you can like
them, upload a picture to create a new post, and everything survives a restart. ★★

**Before this stage:** [Stage 1](05-stage-1-hello-api.md) done: your server runs, and the Search screen
shows your trending topics. You have a Neon project and `dotnet ef` and `psql` work
([Stage 0, steps 4–6](04-stage-0-setup.md#step-4-create-your-free-database-on-neon)).

**New ideas in this stage:** tables, rows, keys and indexes · ORMs and EF Core · connection strings ·
user-secrets · entities · `DbContext` · migrations · looking inside the database with `psql` · DTOs vs
entities · cursor pagination · file uploads · seed data.

**Live switch at the end:** add `feed` → `EXPO_PUBLIC_LIVE=search,feed`

This is the longest stage in the guide, because it introduces the database, which everything after it uses.
Take it in pieces: sections 2.1–2.4 are about *connecting*, 2.5–2.10 about *tables*, 2.11–2.15 about *the
feed itself*.

---

## Contents

- [2.1 How a database is organised](#21-how-a-database-is-organised)
- [2.2 Install the packages](#22-install-the-packages)
- [Connection strings](#connection-strings)
- [2.3 Keep the password secret: user-secrets](#23-keep-the-password-secret-user-secrets)
- [2.4 How your server reads settings](#24-how-your-server-reads-settings)
- [2.5 Entities: tables written as C# classes](#25-entities-tables-written-as-c-classes)
- [2.6 The DbContext](#26-the-dbcontext)
- [2.7 Migrations: creating the tables](#27-migrations-creating-the-tables)
- [2.8 Look inside with psql](#28-look-inside-with-psql)
- [2.9 Starting over: resetting a development database](#29-starting-over-resetting-a-development-database)
- [2.10 Migration problems and fixes](#210-migration-problems-and-fixes)
- [2.11 Shared helpers](#211-shared-helpers)
- [2.12 The feed controller](#212-the-feed-controller)
- [2.13 Seed data: something to look at](#213-seed-data-something-to-look-at)
- [2.14 Image upload](#214-image-upload)
- [2.15 Switch the app over](#215-switch-the-app-over)

---

## 2.1 How a database is organised

You met the spreadsheet picture in [Chapter 1](01-the-big-picture.md#database). Let's make it precise,
because these words come up in every error message.

### Tables, columns, rows

Here's a simplified `Posts` table:

| Id | AuthorId | Caption | LikesCount | CreatedAt |
| --- | --- | --- | --- | --- |
| `0192…a1` | `0192…u1` | Sunday jollof hits different | 120 | 2026-10-19 09:00 |
| `0192…a2` | `0192…u2` | Who's watching the match? | 45 | 2026-10-19 08:30 |

- A **table** holds one kind of thing (posts).
- Each **column** is one piece of information, with a fixed **type** (text, number, date…).
- Each **row** is one thing (one post).

### Keys: how rows find each other

- The **primary key** (PK) is the column that uniquely identifies each row, here `Id`. No two posts can
  share an `Id`. It's like a national ID number.
- A **foreign key** (FK) is a column that holds *another* table's primary key, linking the two. Here
  `AuthorId` holds the `Id` of a row in the `Users` table. The database **enforces** it: you can't create a
  post whose `AuthorId` points to a user who doesn't exist.

### Relationships

- **One-to-many:** one user has many posts; each post has one author. Stored as a foreign key on the
  "many" side (`Posts.AuthorId`).
- **Many-to-many:** a user can like many posts, and a post can be liked by many users. That needs a separate
  **join table** with one row per like:

  | PostId | UserId | CreatedAt |
  | --- | --- | --- |
  | `…a1` | `…u2` | 09:05 |
  | `…a1` | `…u3` | 09:07 |

  Its primary key is **both columns together** (a *composite key*), which means the same user can't like the
  same post twice: the database refuses the duplicate row.

### Indexes: making lookups fast

Imagine finding every mention of "jollof" in a 500-page cookbook with no index at the back. You'd read every
page. A database **index** is that index at the back: a sorted list of one column's values pointing to their
rows. With an index on `CreatedAt`, "the 10 newest posts" takes a moment even with 10 million posts. Without
one, the database reads all 10 million.

Indexes cost a little disk space and make writes slightly slower, so you add them for the columns you
actually search and sort by.

### SQL: the database's own language

Databases understand **SQL** (*Structured Query Language*). "Give me the 10 newest posts" looks like this:

```sql
SELECT "Id", "Caption", "LikesCount"
FROM "Posts"
ORDER BY "CreatedAt" DESC
LIMIT 10;
```

It reads almost like English. You'll write very little SQL yourself, because EF Core (next section) writes it
for you, but you'll *see* it in logs and in `psql`, so it helps to recognise it.

---

## 2.2 Install the packages

> 🧠 **New idea: an ORM.** An **ORM** (*Object-Relational Mapper*) is a translator between your C# objects and
> database tables. You write `db.Posts.Where(p => p.LikesCount > 100)`; it writes and runs the SQL, then turns
> the rows that come back into `Post` objects. C-Orb uses **Entity Framework Core** ("EF Core"), Microsoft's
> ORM.

From the API project folder:

```bash
cd ~/c-orb/server/src/COrb.Api
```

```bash
dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL
```

```bash
dotnet add package Microsoft.EntityFrameworkCore.Design
```

```bash
dotnet add package Microsoft.AspNetCore.Identity.EntityFrameworkCore
```

| Package | What it gives you |
| --- | --- |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | EF Core itself, plus the "driver" that lets it talk to PostgreSQL. (**Npgsql** is the .NET library for Postgres) |
| `Microsoft.EntityFrameworkCore.Design` | Helpers the `dotnet ef` command needs to create migrations. Only used while developing |
| `Microsoft.AspNetCore.Identity.EntityFrameworkCore` | **ASP.NET Core Identity**: ready-made, secure tables and code for users and passwords. You'll set up the tables now and use the login features in Stage 3 |

---

## Connection strings

A **connection string** is a single line of text that tells your server **where the database is and how to
log in**. Everyone gets confused by these at first, mainly because **there are two formats** for the same
information.

### Format 1: URI (what Neon shows by default)

```text
postgresql://neondb_owner:YOUR_PASSWORD@ep-cool-name-123456-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

This looks like a web address. `psql`, Node.js, Python and most other tools use it.

### Format 2: key-value (what .NET needs)

```text
Host=ep-cool-name-123456-pooler.c-2.us-east-1.aws.neon.tech;Database=neondb;Username=neondb_owner;Password=YOUR_PASSWORD;SSL Mode=Require;Channel Binding=Require
```

`Name=value` pairs separated by `;`. **This is the only format Npgsql (and therefore your server and
`dotnet ef`) accepts.**

> ⚠️ **Watch out: giving .NET the URI format fails with a confusing error.** You'll see something like:
>
> ```text
> System.ArgumentException: Couldn't set postgresql://neondb_owner:…?sslmode
>  ---> System.Collections.Generic.KeyNotFoundException: The given key was not present in the dictionary.
> ```
>
> Npgsql split your text at the first `=` and went looking for a setting named
> `postgresql://neondb_owner:…?sslmode`. There's no setting with that name, hence "key not found". The fix is
> always the same: **rewrite it in key-value format.**

### Converting from URI to key-value

Take the URI apart and put each piece in its slot:

```text
postgresql://neondb_owner:YOUR_PASSWORD@ep-cool-name-123456-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
             └────┬─────┘ └─────┬─────┘ └─────────────────────────┬────────────────────────┘ └──┬─┘ └──────┬──────┘ └──────────┬──────────┘
              Username      Password                             Host                         Database  SSL Mode      Channel Binding
```

| URI piece | Key-value |
| --- | --- |
| after `//`, before `:` | `Username=neondb_owner` |
| after `:`, before `@` | `Password=YOUR_PASSWORD` |
| after `@`, before `/` | `Host=ep-…neon.tech` |
| after the `/` | `Database=neondb` |
| `sslmode=require` | `SSL Mode=Require` |
| `channel_binding=require` | `Channel Binding=Require` (optional, but keep it if Neon shows it) |

> 💡 **Tip:** Neon's **Connect** dialog may offer a **.NET** option in its format or language list. If it
> does, choose it and Neon writes the key-value version for you.

### Pooled or direct?

Neon gives every database two addresses:

| | Host looks like | Use it for |
| --- | --- | --- |
| **Pooled** | `ep-cool-name-123456`**`-pooler`**`.c-2…neon.tech` | Your **running server**. Handles many short connections efficiently |
| **Direct** | `ep-cool-name-123456.c-2…neon.tech` (no `-pooler`) | **Migrations** (changing the shape of the database). Neon recommends a direct connection for these |

> 🧠 **New idea: connection pooling.** Opening a database connection is slow-ish. A **pooler** keeps a set of
> connections open and lends them out to requests as needed, like a taxi rank instead of calling a new taxi
> for every trip. Great for a busy server. But migrations need one steady connection for a whole sequence of
> steps, so they go direct.

---

## 2.3 Keep the password secret: user-secrets

Your connection string contains your database password. It must **never** go in `appsettings.json` or any
other file inside the repo, because those files end up in Git, and possibly on GitHub for anyone to see.

**User-secrets** is .NET's answer for development: a small settings file stored **outside** your project
folder, in your user account (at `~/.microsoft/usersecrets/<some-id>/secrets.json`). Your server reads it
automatically when running in Development, and Git never sees it.

Set it up, from the API project folder:

```bash
cd ~/c-orb/server/src/COrb.Api
```

```bash
dotnet user-secrets init
```

> 🧠 **Reading the code:** this adds a line like `<UserSecretsId>5f769967-…</UserSecretsId>` to
> `COrb.Api.csproj`. That ID is the name of your secrets folder. You only run `init` once per project.

Now store the **pooled**, **key-value** connection string under the name `ConnectionStrings:Default`:

```bash
dotnet user-secrets set "ConnectionStrings:Default" 'Host=ep-cool-name-123456-pooler.c-2.us-east-1.aws.neon.tech;Database=neondb;Username=neondb_owner;Password=YOUR_PASSWORD;SSL Mode=Require;Channel Binding=Require'
```

(Replace the host and `YOUR_PASSWORD` with your own. The value is in **single quotes** so that characters
like `;`, `$` or `!` in it can't confuse the shell; see
[Chapter 2 §8](02-terminal-survival-guide.md#8-quotes-and-special-characters).)

Check it's there:

```bash
dotnet user-secrets list
```

> ⚠️ **Watch out:** `list` prints your secrets **in full**, password included. Don't run it while sharing
> your screen, and don't paste its output anywhere.

Other user-secrets commands you'll use:

| Command | Does |
| --- | --- |
| `dotnet user-secrets set "Name" 'value'` | Add a secret, or replace it (e.g. after resetting your Neon password) |
| `dotnet user-secrets list` | Show all secrets |
| `dotnet user-secrets remove "Name"` | Delete one |

> 💡 **Tip: changed your Neon password?** Just run the `set` command again with the new password. It
> replaces the old value.

---

## 2.4 How your server reads settings

Your server collects settings from several places and **layers** them, like transparent sheets stacked on a
projector. If the same setting appears in more than one place, **the later one wins**:

| Order | Source | Used for |
| --- | --- | --- |
| 1 | `appsettings.json` | Defaults that are safe to share (log levels, feature options) |
| 2 | `appsettings.Development.json` | Development-only overrides |
| 3 | **user-secrets** | Your secrets, on your laptop (Development only) |
| 4 | Environment variables | Secrets in production (Stage 10) |
| 5 | Command-line options | One-off overrides, like `--urls` |

Settings have names made of parts joined by `:`. The secret you just stored, `ConnectionStrings:Default`, is
read in C# with:

```csharp
builder.Configuration.GetConnectionString("Default")
```

`GetConnectionString("Default")` is a shortcut for "the setting called `ConnectionStrings:Default`".

---

## 2.5 Entities: tables written as C# classes

An **entity** is a C# class that EF Core maps to a database table: each **property** becomes a **column**,
and each **object** is a **row**. You describe your tables in C#, and EF Core creates them for you.

Create a folder `Domain/` in `src/COrb.Api/`, and in it a file called `Entities.cs` (you can also use one file
per class; both work):

```csharp
using Microsoft.AspNetCore.Identity;

namespace COrb.Api.Domain;

public class AppUser : IdentityUser<Guid>
{
    public AppUser() => Id = Guid.CreateVersion7();
    public string DisplayName { get; set; } = "";
    public string? AvatarUrl { get; set; }
    public string? CoverUrl { get; set; }
    public string? Bio { get; set; }
    public string? Location { get; set; }
    public string? Website { get; set; }
    public bool IsVerified { get; set; }
    public int FollowersCount { get; set; }     // denormalised counters: fast to read,
    public int FollowingCount { get; set; }     // updated whenever someone follows/unfollows
    public int Points { get; set; }
    public bool NeedsOnboarding { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class Post
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid AuthorId { get; set; }
    public AppUser Author { get; set; } = null!;
    public string Caption { get; set; } = "";
    public string? Location { get; set; }
    public List<PostMedia> Media { get; set; } = [];
    public List<PostMention> Mentions { get; set; } = [];   // people tagged with "Tag People"
    public List<PostLike> Likes { get; set; } = [];
    public int LikesCount { get; set; }
    public int CommentsCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public class PostMedia
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid? PostId { get; set; }            // null until attached to a post
    public Guid OwnerId { get; set; }
    public required string Url { get; set; }
    public string Type { get; set; } = "image";  // image | video
    public int Width { get; set; }
    public int Height { get; set; }
    public int Position { get; set; }
}

public class PostLike { public Guid PostId { get; set; } public Guid UserId { get; set; } public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow; }
public class PostMention { public Guid PostId { get; set; } public Guid UserId { get; set; } public AppUser User { get; set; } = null!; }
public class Follow { public Guid FollowerId { get; set; } public Guid FolloweeId { get; set; } public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow; }
```

> ⚠️ **Watch out: copy names exactly.** Later code refers to these properties by name: `CommentsCount` (with
> an **s**), `PostId`, `LikesCount`… If your entity says `CommentCount` and later code says `CommentsCount`,
> you'll get `CS1061: 'Post' does not contain a definition for 'CommentsCount'`. If you prefer a different
> name, that's fine, but change it **everywhere** it's used.

### Reading the code

#### `AppUser`: a user

```csharp
public class AppUser : IdentityUser<Guid>
```

`AppUser` **inherits** from Identity's ready-made user ([inheritance, Chapter 3 §14](03-csharp-from-zero.md#14-inheritance)).
That gives it `Id`, `UserName`, `Email`, `PasswordHash`, `PhoneNumber`, `LockoutEnd` and more, all handled
securely by Identity. `<Guid>` says the `Id` is a `Guid`.

Why set this up now, when login only arrives in Stage 3? Because changing what a user *is* later, once
posts point at users, means a painful reshuffle of the database. Starting with the right user type avoids it.

```csharp
public AppUser() => Id = Guid.CreateVersion7();
```

A **constructor** ([§10](03-csharp-from-zero.md#10-classes-and-objects)) that gives every new user a
time-ordered unique ID the moment it's created.

```csharp
public int FollowersCount { get; set; }
```

A **denormalised counter**. "Normalised" would mean counting the rows in `Follows` every time someone opens a
profile. That's slow once a user has 100,000 followers. Instead, you keep the number in the user's own row
and add or subtract 1 whenever someone follows or unfollows. Reading is instant; you just have to remember to
update it. `LikesCount` and `CommentsCount` on posts work the same way.

```csharp
public bool NeedsOnboarding { get; set; } = true;
```

New users start needing onboarding (the "tell us about yourself" screen). It's set to `false` once they
finish it (Stage 3).

#### `Post`: a post

```csharp
public Guid AuthorId { get; set; }
public AppUser Author { get; set; } = null!;
```

This pair is how EF Core understands relationships:

- `AuthorId` is the **foreign key** column: the `Id` of the user who wrote it.
- `Author` is a **navigation property**: not a column, but a convenient link to the whole `AppUser` object.
  In queries you can write `p.Author.DisplayName` and EF Core joins the tables for you.
- EF Core spots the pattern by name (`Author` + `AuthorId`) and creates the foreign key automatically.
- `= null!;` means "this will be filled in by EF Core when you load it; trust me, it isn't really null"
  ([null shortcuts, §5](03-csharp-from-zero.md#5-null)).

```csharp
public List<PostMedia> Media { get; set; } = [];
```

A **collection navigation**: all the pictures/videos belonging to this post (the "many" side of
one-to-many). `= []` starts it as an empty list.

#### `PostMedia`: a picture or video

```csharp
public Guid? PostId { get; set; }            // null until attached to a post
```

The `?` matters. The app **uploads pictures first** and creates the post afterwards
(see [2.14](#214-image-upload)), so for a moment a picture belongs to no post. If `PostId` weren't nullable,
saving an unattached picture would fail.

```csharp
public required string Url { get; set; }
```

`required`: you can't create a `PostMedia` without saying where the file is.

#### `PostLike`, `PostMention`, `Follow`: join tables

These three are written on one line each to keep them compact. Each one is a **join table** for a
many-to-many relationship (likes, people tagged in posts, who follows whom). They have no `Id`; their primary
key is made of two columns together, which you'll declare in the next section.

> 🧠 **Two different kinds of "tag":**
> - **Mentions** (`PostMention`): *people* tagged in a post with the "Tag People" button. Built now.
> - **Topics**: *subjects* like Food or Football that power the "For You" feed. Built in
>   [Stage 3.5](08-stage-3.5-for-you-feed.md). Don't add them yet.

---

## 2.6 The DbContext

The **`DbContext`** is your gateway to the database. Through it you read tables, add rows, and save changes.

> 🧠 **New idea: the DbContext is a shopping basket.** As you work, you put changes in the basket:
> `db.Posts.Add(post)`, change a property here, remove something there. Nothing happens in the database yet.
> Then `await db.SaveChangesAsync()` is the **checkout**: EF Core turns everything in the basket into SQL and
> sends it to the database in one go. If any part fails, none of it is saved.

Create `Data/AppDbContext.cs`:

```csharp
using COrb.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostMedia> Media => Set<PostMedia>();
    public DbSet<PostLike> PostLikes => Set<PostLike>();
    public DbSet<PostMention> PostMentions => Set<PostMention>();
    public DbSet<Follow> Follows => Set<Follow>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b); // Identity tables

        b.Entity<PostLike>().HasKey(x => new { x.PostId, x.UserId });   // one like per user per post
        b.Entity<PostMention>().HasKey(x => new { x.PostId, x.UserId });
        b.Entity<Follow>().HasKey(x => new { x.FollowerId, x.FolloweeId });
        b.Entity<Follow>().HasIndex(x => x.FolloweeId);                  // "who follows me?"

        b.Entity<Post>().HasIndex(p => p.CreatedAt);                     // global feed
        b.Entity<Post>().HasIndex(p => new { p.AuthorId, p.CreatedAt }); // profile + friends feed
        b.Entity<Post>().Property(p => p.Caption).HasMaxLength(2200);
    }
}
```

### Reading the code

```csharp
public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
```

- A **primary constructor** that receives `options` (which database, which connection string) from
  dependency injection.
- It inherits from **`IdentityDbContext`**, a `DbContext` that already knows about Identity's tables (users,
  roles, logins…). The three types in `< >` say: users are `AppUser`, roles are `IdentityRole<Guid>`, and
  IDs are `Guid`s.
- `(options)` after the parent's name passes the options up to the parent class.

```csharp
public DbSet<Post> Posts => Set<Post>();
```

A **`DbSet`** represents one table. `db.Posts` is "the Posts table", and you query it with LINQ:
`db.Posts.Where(…)`. The **property name** becomes the **table name**, so this table is called `Posts`, and the
`PostMedia` one is called `Media`. (Users are already provided by `IdentityDbContext` as `db.Users`, stored in
a table called `AspNetUsers`.)

```csharp
protected override void OnModelCreating(ModelBuilder b)
```

EF Core works out most of the database design from your classes by **convention**: a property called `Id`
becomes the primary key, `AuthorId` next to `Author` becomes a foreign key, `string?` becomes a column that
allows null. `OnModelCreating` is where you add anything the conventions can't guess. You **override** the
parent's version ([§14](03-csharp-from-zero.md#14-inheritance)), and `base.OnModelCreating(b)` first lets
Identity describe its own tables.

```csharp
b.Entity<PostLike>().HasKey(x => new { x.PostId, x.UserId });
```

"The primary key of `PostLike` is `PostId` and `UserId` **together**." `new { x.PostId, x.UserId }` is an
anonymous object listing the two columns. This is what makes a double like impossible.

```csharp
b.Entity<Follow>().HasIndex(x => x.FolloweeId);
```

An **index** on `FolloweeId`, to make "who follows this person?" fast. (The composite primary key
`FollowerId, FolloweeId` already makes "who does this person follow?" fast, because it's sorted by
`FollowerId` first.)

```csharp
b.Entity<Post>().HasIndex(p => p.CreatedAt);                     // global feed
b.Entity<Post>().HasIndex(p => new { p.AuthorId, p.CreatedAt }); // profile + friends feed
```

Indexes for the two most common questions: "newest posts overall" and "newest posts by this author".

```csharp
b.Entity<Post>().Property(p => p.Caption).HasMaxLength(2200);
```

Captions can be at most 2,200 characters (the same limit Instagram uses). The database enforces it.

### Register it in `Program.cs`

Tell dependency injection about your `DbContext`. In `Program.cs`, add these two lines at the top with the
other `using` lines:

```csharp
using COrb.Api.Data;
using Microsoft.EntityFrameworkCore;
```

and this **before** `var app = builder.Build();`:

```csharp
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));
```

> 🧠 **Reading the code:** "Register `AppDbContext`. When creating one, use PostgreSQL (`UseNpgsql`) with the
> connection string named `Default`." `AddDbContext` registers it as **scoped**: each request gets its own
> fresh basket, thrown away at the end of the request ([lifetimes, Chapter 3 §22](03-csharp-from-zero.md#22-dependency-injection)).

Check everything compiles:

```bash
dotnet build
```

✅ `Build succeeded.` (Fix any errors before continuing. `dotnet ef` builds your project first, so it can't
work until the build does.)

---

## 2.7 Migrations: creating the tables

You've *described* your tables in C#. The database is still empty. A **migration** is how the description
becomes real tables.

> 🧠 **New idea: migrations are a history of the database's shape.** Each migration is a small, numbered
> step: "create the Posts table", later "add a ViewsCount column", later "add a Topics table". EF Core
> remembers which steps a database has already had. To bring any database up to date (your laptop's, a
> brand-new one, production), you just apply the steps it's missing, in order. It's like a recipe card where
> you tick off each step as you do it.

There are two commands, always in this order:

1. **`dotnet ef migrations add <Name>`**: *write* a new step, by comparing your C# classes with the last
   step. This only creates files on your laptop. The database isn't touched.
2. **`dotnet ef database update`**: *apply* all steps the database hasn't had yet.

### Step 1: Create the first migration

From the API project folder:

```bash
cd ~/c-orb/server/src/COrb.Api
```

```bash
dotnet ef migrations add Initial
```

You'll see `Build started… Build succeeded. Done. To undo this action, use 'ef migrations remove'`.

A new `Migrations/` folder appears, with three files:

| File | What it is |
| --- | --- |
| `20261019110331_Initial.cs` | **The step itself.** An `Up()` method (how to apply it) and a `Down()` method (how to undo it). The number at the front is the date and time, so steps sort in order |
| `20261019110331_Initial.Designer.cs` | Extra information EF Core needs about this step. Never edit it |
| `AppDbContextModelSnapshot.cs` | **EF Core's memory** of what your model looked like after the latest step. Next time you run `migrations add`, it compares your classes against *this* to work out what changed |

**Open `_Initial.cs` and read it.** It's the plan EF Core will run. You'll see things like (shortened):

```csharp
migrationBuilder.CreateTable(
    name: "Posts",
    columns: table => new
    {
        Id = table.Column<Guid>(type: "uuid", nullable: false),
        AuthorId = table.Column<Guid>(type: "uuid", nullable: false),
        Caption = table.Column<string>(type: "character varying(2200)", maxLength: 2200, nullable: false),
        LikesCount = table.Column<int>(type: "integer", nullable: false),
        // …
    },
    constraints: table =>
    {
        table.PrimaryKey("PK_Posts", x => x.Id);
        table.ForeignKey("FK_Posts_AspNetUsers_AuthorId", x => x.AuthorId, "AspNetUsers", "Id", onDelete: ReferentialAction.Cascade);
    });
```

You can recognise your design in it: a `Posts` table, the `Caption` limit of 2,200, the primary key, the
foreign key to `AspNetUsers`. Reading migrations before applying them is a good habit. It's your last chance
to catch a mistake before it reaches the database.

### Step 2: Apply it to the database

```bash
dotnet ef database update --connection 'Host=ep-cool-name-123456.c-2.us-east-1.aws.neon.tech;Database=neondb;Username=neondb_owner;Password=YOUR_PASSWORD;SSL Mode=Require;Channel Binding=Require'
```

Three things to check in that command:

1. It's the **direct** host: **no** `-pooler` ([why](#pooled-or-direct)).
2. It's the **key-value** format, not `postgresql://…` ([why](#connection-strings)).
3. It's wrapped in **quotes**, because it's full of `;`.

> 💡 **Tip:** if you leave out `--connection`, `dotnet ef` uses the `ConnectionStrings:Default` from your
> user-secrets (the pooled one). The guide passes the direct string explicitly to follow Neon's advice for
> schema changes.

✅ It ends with `Done.` Your tables now exist in Neon. In the next section you'll look at them.

### The `__EFMigrationsHistory` table

`database update` also created a table called `__EFMigrationsHistory`, with one row per migration it has
applied:

| MigrationId | ProductVersion |
| --- | --- |
| `20261019110331_Initial` | `10.0.x` |

That's EF Core's tick list. Next time you run `database update`, it checks this table and only applies the
migrations that aren't listed.

### From now on

Every time you change an entity (add a property, add a class, change an index):

1. `dotnet ef migrations add <DescriptiveName>` (for example `AddPostLocation`).
2. **Read** the generated file.
3. `dotnet ef database update --connection '…direct…'`.

**Don't change tables by hand** (in `psql` or the Neon console). If you do, the real database no longer
matches what EF Core *thinks* it looks like, and the next migration fails in confusing ways. The one
exception is wiping a **development** database to start completely fresh, covered in
[2.9](#29-starting-over-resetting-a-development-database).

---

## 2.8 Look inside with psql

It's reassuring to *see* your tables. `psql` ([installed in Stage 0](04-stage-0-setup.md#step-6-install-psql-a-way-to-look-inside-your-database))
connects to your database and lets you look around.

`psql` uses the **URI** format (the opposite of .NET!). Leave the **password out** of it, and `psql` will ask
for it instead. That way it isn't saved in your shell history:

```bash
psql "postgresql://neondb_owner@ep-cool-name-123456.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require"
```

(Use **your** host, from Neon's Connect dialog. Pooled or direct both work for looking around.)

Type your password when asked (nothing appears as you type; that's normal) and press **Return**. The prompt
changes to `neondb=>`. You're now talking to the database, not to zsh.

Inside `psql` there are two kinds of command:

- Lines starting with **`\`** are `psql`'s own shortcuts. They don't need a `;`.
- Everything else is **SQL**, and must end with **`;`**. (Forget the `;` and `psql` waits for more,
  showing `neondb->`. Type `;` and **Return**.)

| Type this | Does |
| --- | --- |
| `\dt` | **List tables** |
| `\d "Posts"` | **Describe** one table: its columns, types, keys and indexes |
| `SELECT * FROM "__EFMigrationsHistory";` | Which migrations have been applied |
| `SELECT "Id", "Caption", "LikesCount" FROM "Posts" LIMIT 5;` | Look at a few rows |
| `SELECT count(*) FROM "Posts";` | How many rows |
| `\q` | **Quit** `psql` and get your zsh prompt back |

After your first `database update`, `\dt` shows something like:

```text
 Schema |         Name          | Type  |    Owner
--------+-----------------------+-------+--------------
 public | AspNetRoleClaims      | table | neondb_owner
 public | AspNetRoles           | table | neondb_owner
 public | AspNetUserClaims      | table | neondb_owner
 public | AspNetUserLogins      | table | neondb_owner
 public | AspNetUserRoles       | table | neondb_owner
 public | AspNetUserTokens      | table | neondb_owner
 public | AspNetUsers           | table | neondb_owner
 public | Follows               | table | neondb_owner
 public | Media                 | table | neondb_owner
 public | PostLikes             | table | neondb_owner
 public | PostMentions          | table | neondb_owner
 public | Posts                 | table | neondb_owner
 public | __EFMigrationsHistory | table | neondb_owner
```

The `AspNet…` tables come from Identity; the rest are yours.

> ⚠️ **Watch out: quotes around table names.** PostgreSQL turns unquoted names into lowercase, so
> `SELECT * FROM Posts;` looks for a table called `posts` and fails with `relation "posts" does not exist`.
> EF Core created the tables with capital letters, so you must write `"Posts"` in **double quotes**.

---

## 2.9 Starting over: resetting a development database

Sometimes your development database gets into a mess: old tables from an earlier attempt, a half-applied
migration, experiments you want gone. On a **development** database, the simplest fix is to empty it and
rebuild it from your migrations.

> ⚠️ **Watch out: this deletes everything in the database, permanently.** Only ever do it on a database you're
> happy to lose: your `dev` branch, never anything with real users' data. If you want a safety net, create a
> Neon branch first (**Branches → New branch**). It's an instant copy you can go back to.

> 💡 **Tip: the Neon way.** If you're using a `dev` *branch*, Neon can do this for you: open the branch and
> choose **Reset from parent**. It becomes a fresh copy of `main` again. Then skip to step 3.

### Step 1: Look before you delete

Connect with `psql` (as in [2.8](#28-look-inside-with-psql)) and run `\dt`. Make sure every table listed is
something you're happy to lose.

### Step 2: Wipe everything

Still in `psql`:

```sql
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
```

> 🧠 **Reading the code:** a **schema** is a folder of tables inside the database; `public` is the default one
> where all your tables live. `DROP SCHEMA public CASCADE` deletes that folder **and everything in it**
> (`CASCADE` means "and everything that depends on it"). `CREATE SCHEMA public` recreates it, empty.

Run `\dt` again. It should say `Did not find any relations.` Then `\q`.

### Step 3: Rebuild your migrations (optional) and reapply

If your migration files are fine and you just want the tables back, skip straight to `database update`
below. If you want a **fresh** `Initial` migration (for example because you changed entities a lot while
experimenting), remove the old one and create it again, from `src/COrb.Api`:

```bash
dotnet ef migrations remove
```

```bash
dotnet ef migrations add Initial
```

> 🧠 **Why `remove` instead of deleting the file?** A migration is three files, including the snapshot (EF
> Core's memory). `remove` deletes the step **and** rolls the snapshot back, so they stay consistent. Deleting
> only the `.cs` file leaves the snapshot out of step, and the next migration comes out wrong. (If you have
> only the one migration, deleting the whole `Migrations/` folder also works.)

> 🧠 **Why wipe the database first?** `migrations remove` checks `__EFMigrationsHistory`, and refuses to remove
> a migration the database says has been applied. After the wipe, the history table is gone, so nothing
> counts as applied and `remove` is allowed. You may see a `fail:` message about `__EFMigrationsHistory`
> while it checks. That's fine as long as the last line says `Done.`

Then apply:

```bash
dotnet ef database update --connection 'Host=<direct host>;Database=neondb;Username=neondb_owner;Password=<password>;SSL Mode=Require;Channel Binding=Require'
```

Check with `psql` and `\dt`: your tables are back, and `__EFMigrationsHistory` has one row.

---

## 2.10 Migration problems and fixes

| You see | It means | Do this |
| --- | --- | --- |
| `Could not execute because… dotnet-ef does not exist` | The `dotnet ef` tool isn't installed or isn't on your PATH | [Stage 0, step 5](04-stage-0-setup.md#step-5-install-the-ef-core-command-line-tool-dotnet-ef) |
| `Build failed.` | Your code has compile errors. `dotnet ef` builds first | Run `dotnet build`, fix the first error, try again |
| `No project was found` / `No DbContext was found` | Wrong folder, or `AppDbContext` isn't registered | `cd ~/c-orb/server/src/COrb.Api`; check `AddDbContext` is in `Program.cs` |
| `The name 'Initial' is used by an existing migration` | You already have a migration with that name | Pick a new name, or `dotnet ef migrations remove` first ([2.9](#29-starting-over-resetting-a-development-database)) |
| `Couldn't set postgresql://…` / `KeyNotFoundException: The given key was not present in the dictionary` | You gave .NET a URI-format connection string | Convert it to key-value format ([how](#converting-from-uri-to-key-value)) |
| `Format of the initialization string does not conform to specification` | The connection string has a typo, or wasn't quoted and the shell cut it at a `;` | Check spelling and wrap it in quotes |
| `password authentication failed for user "neondb_owner"` | Wrong password (perhaps you reset it in Neon) | Copy the current password from Neon; update user-secrets too |
| `Host can't be null` / `ConnectionString property has not been initialized` | No connection string was found | `dotnet user-secrets list` (from `src/COrb.Api`) to check the `ConnectionStrings:Default` secret exists and is spelled exactly like that |
| `relation "AspNetUsers" already exists` (or another table) | The database already has tables that your migration wants to create, e.g. from an earlier attempt | Reset the development database ([2.9](#29-starting-over-resetting-a-development-database)) |
| `The model for context 'AppDbContext' has pending changes` | You changed an entity but didn't add a migration for it | `dotnet ef migrations add <Name>`, then `database update` |
| `The migration '…' has already been applied to the database` (on `remove`) | You can't remove a step the database has had | Undo it in the database first: `dotnet ef database update <PreviousMigrationName> --connection '…'` (or `0` to undo everything), then `remove` |
| `fail: … Failed executing DbCommand … "__EFMigrationsHistory"` followed by `Done.` | EF Core checked for a history table that doesn't exist yet | Nothing. It worked |

---

## 2.11 Shared helpers

Two small types are used all over the API. Create `Common/Dtos.cs`:

```csharp
namespace COrb.Api.Common;

/// Matches the app's Page<T> = { items, nextCursor }
public record Page<T>(IReadOnlyList<T> Items, string? NextCursor);

public record UserSummaryDto(Guid Id, string DisplayName, string Username, string? AvatarUrl, bool IsVerified);
```

- **`Page<T>`** is a page of results, matching `Page<T>` in `client/lib/api/types.ts`: the items, plus a
  `NextCursor` that says where the next page starts (or `null` if there's no more). It's **generic**
  ([§16](03-csharp-from-zero.md#16-generics)), so the same type works for posts, comments, notifications…
  `IReadOnlyList<T>` is a list that the receiver can read but not change.
- **`UserSummaryDto`** is the small "who is this?" bundle the app shows next to every post and comment:
  name, username, avatar, blue tick.

---

## 2.12 The feed controller

### First: why not just send the entities?

You *could* return `Post` objects straight from the database. Don't. Instead, every response uses a
**DTO** (a record shaped exactly like the app expects). Three reasons:

1. **Safety.** `AppUser` contains `PasswordHash`, `Email` and `PhoneNumber`. Return a post with its `Author`
   attached, and you've just sent everyone's password hash to the app. A DTO contains only what you choose.
2. **Shape.** The app wants things the database doesn't store directly, like `likedByMe` ("did *I* like
   this?"). A DTO can include calculated values.
3. **Freedom.** You can rename or reorganise database columns without breaking the app, as long as the DTO
   stays the same.

### Second: cursor pagination

The feed is endless, so the app asks for it a page at a time. There are two ways to do pages:

**Page numbers** ("give me page 7, 10 per page") seem natural, but break on a live feed. While you're reading
page 1, five new posts arrive. Now everything has shifted down by five, so page 2 starts with five posts
you've already seen. They also get slow: to find page 5,000, the database counts through 50,000 rows first.

**Cursors** ("give me 10 posts older than *this* one") don't have those problems. Each page ends with a
**cursor**, a bookmark. The app sends it back to get the next page:

```text
App: GET /feed                              → posts 1–10,  nextCursor = "time of post 10"
App: GET /feed?cursor=<time of post 10>     → posts 11–20, nextCursor = "time of post 20"
App: GET /feed?cursor=<time of post 20>     → posts 21–23, nextCursor = null   (no more)
```

New posts arriving at the top can't shift anything, because "older than post 10" means the same thing no
matter what's been added since. And with the index on `CreatedAt`, the database jumps straight to the right
spot.

For now every tab is newest-first. In [Stage 3.5](08-stage-3.5-for-you-feed.md), the For You tab gets ranked
by each user's interests.

### The code

Create `Features/Feed/FeedController.cs`:

```csharp
using System.Linq.Expressions;
using COrb.Api.Common;
using COrb.Api.Data;
using COrb.Api.Domain;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Feed;

public record MediaDto(Guid Id, string Url, string Type, int Width, int Height);
public record PostDto(Guid Id, UserSummaryDto Author, string Caption, List<MediaDto> Media,
    List<UserSummaryDto> TaggedUsers, string? Location, int LikesCount, int CommentsCount,
    bool LikedByMe, DateTimeOffset CreatedAt)
{
    /// Turns a Post row into the JSON shape the app expects. EF Core translates this to one SQL query.
    public static Expression<Func<Post, PostDto>> Projection(Guid? me) => p => new PostDto(
        p.Id,
        new UserSummaryDto(p.Author.Id, p.Author.DisplayName, p.Author.UserName!, p.Author.AvatarUrl, p.Author.IsVerified),
        p.Caption,
        p.Media.OrderBy(m => m.Position).Select(m => new MediaDto(m.Id, m.Url, m.Type, m.Width, m.Height)).ToList(),
        p.Mentions.Select(t => new UserSummaryDto(t.User.Id, t.User.DisplayName, t.User.UserName!, t.User.AvatarUrl, t.User.IsVerified)).ToList(),
        p.Location,
        p.LikesCount,
        p.CommentsCount,
        me != null && p.Likes.Any(l => l.UserId == me),
        p.CreatedAt);
}

public record CreatePostRequest(string Caption, List<Guid> MediaIds, List<Guid> TaggedUserIds, string? Location);

[ApiController]
[Route("api/v1")]
public class FeedController(AppDbContext db) : ControllerBase
{
    // Until Stage 3 there's no login, so we act as the first seeded user.
    private Guid? CurrentUserId => db.Users.Select(u => (Guid?)u.Id).FirstOrDefault();

    [HttpGet("feed")]
    public async Task<Page<PostDto>> GetFeed(string tab = "for-you", string? cursor = null, int limit = 10)
    {
        var me = CurrentUserId;
        var query = db.Posts.AsNoTracking();   // read-only → faster

        if (tab == "friends" && me is not null)
            query = query.Where(p => db.Follows.Any(f => f.FollowerId == me && f.FolloweeId == p.AuthorId));
        if (tab == "shorts")
            query = query.Where(p => p.Media.Any(m => m.Type == "video"));
        if (DateTimeOffset.TryParse(cursor, out var olderThan))
            query = query.Where(p => p.CreatedAt < olderThan);

        var rows = await query
            .OrderByDescending(p => p.CreatedAt)
            .Take(limit + 1)                      // fetch one extra to know if there's a next page
            .Select(PostDto.Projection(me))
            .ToListAsync();

        var hasMore = rows.Count > limit;
        var items = rows.Take(limit).ToList();
        return new Page<PostDto>(items, hasMore ? items[^1].CreatedAt.ToString("O") : null);
    }

    [HttpPost("posts")]
    public async Task<ActionResult<PostDto>> Create(CreatePostRequest req)
    {
        var me = CurrentUserId!.Value;
        var post = new Post { AuthorId = me, Caption = req.Caption.Trim(), Location = req.Location };
        db.Posts.Add(post);

        // attach previously uploaded media (only the caller's own uploads)
        var media = await db.Media.Where(m => req.MediaIds.Contains(m.Id) && m.OwnerId == me).ToListAsync();
        for (var i = 0; i < media.Count; i++) { media[i].PostId = post.Id; media[i].Position = i; }

        foreach (var uid in req.TaggedUserIds.Distinct().Take(15))
            db.PostMentions.Add(new PostMention { PostId = post.Id, UserId = uid });

        await db.SaveChangesAsync();
        return await db.Posts.Where(p => p.Id == post.Id).Select(PostDto.Projection(me)).SingleAsync();
    }

    [HttpPost("posts/{id:guid}/like")]
    public async Task<IActionResult> Like(Guid id)
    {
        var me = CurrentUserId!.Value;
        if (await db.PostLikes.AnyAsync(l => l.PostId == id && l.UserId == me)) return NoContent();
        db.PostLikes.Add(new PostLike { PostId = id, UserId = me });
        await db.SaveChangesAsync();
        // atomic counter update in SQL (safe if two people like at the same moment)
        await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount + 1));
        return NoContent();
    }

    [HttpDelete("posts/{id:guid}/like")]
    public async Task<IActionResult> Unlike(Guid id)
    {
        var me = CurrentUserId!.Value;
        var removed = await db.PostLikes.Where(l => l.PostId == id && l.UserId == me).ExecuteDeleteAsync();
        if (removed > 0)
            await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount - 1));
        return NoContent();
    }
}
```

This is the biggest piece of code so far. Take it a part at a time.

### Reading the code: the DTOs

```csharp
public record MediaDto(Guid Id, string Url, string Type, int Width, int Height);
public record PostDto(Guid Id, UserSummaryDto Author, string Caption, List<MediaDto> Media,
    List<UserSummaryDto> TaggedUsers, string? Location, int LikesCount, int CommentsCount,
    bool LikedByMe, DateTimeOffset CreatedAt)
```

The shape of one post as the app expects it (compare with `Post` in `client/lib/api/types.ts`). Notice it
contains **other DTOs**: an `Author` that's a `UserSummaryDto`, and a list of `MediaDto`s. JSON can nest, so
DTOs can too.

```csharp
public static Expression<Func<Post, PostDto>> Projection(Guid? me) => p => new PostDto( … );
```

This is the most advanced line in the stage, so here it is slowly:

- It's a `static` method on `PostDto`, so you call it as `PostDto.Projection(me)`.
- `me` is the current user's ID, needed to work out `LikedByMe`.
- It returns a **lambda**, `p => new PostDto(…)` ([§17](03-csharp-from-zero.md#17-lambdas)): "given a
  `Post` called `p`, here's how to build a `PostDto` from it".
- The lambda is wrapped in `Expression<Func<Post, PostDto>>`. `Func<Post, PostDto>` means "a function from a
  Post to a PostDto". Wrapping it in `Expression<…>` means EF Core receives a **description** of the function
  that it can read and **translate into SQL**, instead of a compiled function it could only run.

The payoff: when you write `.Select(PostDto.Projection(me))` on a query, EF Core turns the whole thing
(author, media, mentions, "did I like it") into **one** SQL query that fetches **only the columns needed**.
The `PasswordHash` never even leaves the database.

Inside it:

- `p.Author.DisplayName`: EF Core sees you following the `Author` navigation and joins the users table.
- `p.Media.OrderBy(m => m.Position).Select(…).ToList()`: the post's media, in order, each turned into a
  `MediaDto`.
- `me != null && p.Likes.Any(l => l.UserId == me)`: "is there a like on this post by me?" becomes an SQL
  `EXISTS` check.

```csharp
public record CreatePostRequest(string Caption, List<Guid> MediaIds, List<Guid> TaggedUserIds, string? Location);
```

The JSON the app **sends** to create a post. (The app also sends `topicIds`. Properties the record doesn't
have are simply ignored, until Stage 3.5 adds them.)

### Reading the code: the controller

```csharp
public class FeedController(AppDbContext db) : ControllerBase
```

The controller asks for an `AppDbContext` via dependency injection. ASP.NET Core creates a fresh one for
each request.

```csharp
private Guid? CurrentUserId => db.Users.Select(u => (Guid?)u.Id).FirstOrDefault();
```

**A temporary hack.** There's no login yet, so "the current user" is simply the first user in the database.
`(Guid?)u.Id` converts the ID to a *nullable* Guid, so that `FirstOrDefault()` can return `null` when there
are no users at all. Stage 3 replaces this with the real logged-in user.

#### `GetFeed`: `GET /api/v1/feed`

```csharp
public async Task<Page<PostDto>> GetFeed(string tab = "for-you", string? cursor = null, int limit = 10)
```

Handles `GET /api/v1/feed?tab=…&cursor=…&limit=…`. All three come from the query string and all have
defaults. It's `async` because it waits for the database, so it returns a `Task<…>`
([§20](03-csharp-from-zero.md#20-async-and-await)).

```csharp
var query = db.Posts.AsNoTracking();
```

Start a query on the Posts table. Normally EF Core keeps track of every object it loads, in case you change
it and save. `AsNoTracking()` says "I'm only reading", which skips that bookkeeping and is faster.

```csharp
if (tab == "friends" && me is not null)
    query = query.Where(p => db.Follows.Any(f => f.FollowerId == me && f.FolloweeId == p.AuthorId));
if (tab == "shorts")
    query = query.Where(p => p.Media.Any(m => m.Type == "video"));
if (DateTimeOffset.TryParse(cursor, out var olderThan))
    query = query.Where(p => p.CreatedAt < olderThan);
```

Build the question piece by piece. **Nothing has run yet**: each `Where` adds to the description
([§18](03-csharp-from-zero.md#18-linq)).

- Friends tab: only posts whose author I follow.
- Shorts tab: only posts with a video.
- If there's a cursor, only posts older than it. `TryParse` turns the cursor text back into a date, and
  returns `false` (skipping this filter) if there's no cursor, i.e. for the first page.

```csharp
var rows = await query
    .OrderByDescending(p => p.CreatedAt)
    .Take(limit + 1)
    .Select(PostDto.Projection(me))
    .ToListAsync();
```

Newest first, take **one more than a page**, shape each into a `PostDto`, and **now** run it
(`ToListAsync`). Why one extra? It's a cheap way to know whether there's another page: ask for 11; if you
get 11, there's more.

```csharp
var hasMore = rows.Count > limit;
var items = rows.Take(limit).ToList();
return new Page<PostDto>(items, hasMore ? items[^1].CreatedAt.ToString("O") : null);
```

Keep only 10 for this page. If there's more, the cursor is the **creation time of the last post on this
page** (`items[^1]` is the last item), written in a precise format (`"O"`, which looks like
`2026-10-19T09:00:00.1234560+00:00`). Otherwise the cursor is `null`, which tells the app "you've reached
the end".

#### `Create`: `POST /api/v1/posts`

```csharp
public async Task<ActionResult<PostDto>> Create(CreatePostRequest req)
```

`ActionResult<PostDto>` means "either a `PostDto` (sent with 200 OK) or some other response, like an error".

```csharp
var post = new Post { AuthorId = me, Caption = req.Caption.Trim(), Location = req.Location };
db.Posts.Add(post);
```

Create the post and put it in the basket. `.Trim()` removes stray spaces from the ends of the caption.

```csharp
var media = await db.Media.Where(m => req.MediaIds.Contains(m.Id) && m.OwnerId == me).ToListAsync();
for (var i = 0; i < media.Count; i++) { media[i].PostId = post.Id; media[i].Position = i; }
```

The pictures were uploaded earlier (see 2.14). Load the ones the app listed, **but only if they belong to
me** (`m.OwnerId == me`). Never trust IDs from the app on their own; otherwise someone could attach another
person's photos to their post. Then link each one to the new post, in order.

```csharp
foreach (var uid in req.TaggedUserIds.Distinct().Take(15))
    db.PostMentions.Add(new PostMention { PostId = post.Id, UserId = uid });
```

Tag up to 15 people, ignoring duplicates.

```csharp
await db.SaveChangesAsync();
return await db.Posts.Where(p => p.Id == post.Id).Select(PostDto.Projection(me)).SingleAsync();
```

**Checkout**: the post, the media links and the mentions are all saved together. Then load the new post back
in DTO shape and return it, so the app can show it straight away.

#### `Like` and `Unlike`: `POST` / `DELETE /api/v1/posts/{id}/like`

```csharp
[HttpPost("posts/{id:guid}/like")]
public async Task<IActionResult> Like(Guid id)
```

`{id:guid}` is a **route parameter**: the part of the URL in that position is put into the `id` parameter.
`:guid` is a **constraint**: the route only matches if that part looks like a Guid (otherwise **404**).

```csharp
if (await db.PostLikes.AnyAsync(l => l.PostId == id && l.UserId == me)) return NoContent();
```

Already liked? Then there's nothing to do. Liking twice has the same effect as liking once, which makes the
button safe to tap repeatedly. (This property is called being **idempotent**; it matters a lot for payments in
Stage 8.)

```csharp
await db.Posts.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.LikesCount, p => p.LikesCount + 1));
```

Add one to the post's `LikesCount`, **directly in the database**, as a single SQL statement:
`UPDATE "Posts" SET "LikesCount" = "LikesCount" + 1 WHERE "Id" = …`.

> 🧠 **Why not just `post.LikesCount++` and save?** Picture two people liking the same post at the same
> moment. Both load the post and see 10 likes. Both add one and save 11. One like is lost. This is called a
> **race condition**. Doing the `+ 1` inside the database avoids it, because the database handles the two
> updates one after the other: 10 → 11 → 12.

`Unlike` is the mirror image: `ExecuteDeleteAsync()` deletes the like row (returning how many rows it
deleted), and only if one was actually deleted does the counter go down.

---

## 2.13 Seed data: something to look at

Your feed works, but the database is empty, so there's nothing to see. **Seed data** is sample data that
your server adds automatically, on your laptop only, when the database is empty.

Create `Data/Seed.cs`:

```csharp
using COrb.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Data;

/// Fills an empty development database with a few users and posts, so the feed has something to show.
public static class Seed
{
    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;   // already has data: do nothing

        string[] names = ["Ada Obi", "Tunde Bakare", "Chioma Eze", "Bola Adeyemi", "Emeka Nwosu"];
        var users = names.Select((name, i) => new AppUser
        {
            UserName = $"user{i + 1}",
            NormalizedUserName = $"USER{i + 1}",
            Email = $"user{i + 1}@example.com",
            NormalizedEmail = $"USER{i + 1}@EXAMPLE.COM",
            SecurityStamp = Guid.NewGuid().ToString(),
            DisplayName = name,
            NeedsOnboarding = false,
        }).ToList();
        db.Users.AddRange(users);

        string[] captions =
        [
            "Sunday jollof hits different 🍲",
            "Who's watching the match tonight? ⚽",
            "New beat dropping this Friday 🎵",
            "Lagos traffic, again 😩",
            "Weekend market haul 🛍️",
        ];
        for (var i = 0; i < 50; i++)
        {
            db.Posts.Add(new Post
            {
                AuthorId = users[i % users.Count].Id,
                Caption = captions[i % captions.Length],
                LikesCount = Random.Shared.Next(0, 500),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30 * i),
            });
        }

        await db.SaveChangesAsync();
    }
}
```

### Reading the code

- `public static class Seed` with a `static` method: a toolbox, not an object ([§13](03-csharp-from-zero.md#13-public-private-and-static)).
- `if (await db.Users.AnyAsync()) return;` makes it safe to run every time the server starts: once there's
  data, it does nothing.
- `names.Select((name, i) => new AppUser { … })` turns each name into a user. This version of `Select` also
  gives you the position `i` (0, 1, 2…), used to make `user1`, `user2`…
- The `Normalized…` and `SecurityStamp` values are bookkeeping fields Identity normally fills in itself when
  you create users through it (Stage 3). Because you're adding users directly, you fill them in by hand.
- The loop creates 50 posts, spread across the five users (`i % users.Count` cycles 0, 1, 2, 3, 4, 0, 1…),
  each 30 minutes older than the last, with a random like count. (The counts are just for show; there are
  no matching rows in `PostLikes`.)
- One `SaveChangesAsync()` at the end saves users and posts together. EF Core is smart enough to insert the
  users before the posts that point at them.

### Run it on startup

In `Program.cs`, **after** `var app = builder.Build();`, add:

```csharp
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await Seed.RunAsync(db);
}
```

> 🧠 **Reading the code:** `AppDbContext` is **scoped** (one per request), but this code runs at startup,
> outside any request. So it creates a scope by hand (`CreateScope()`), asks that scope for a `DbContext`,
> uses it, and `using var` makes sure the scope is cleaned up at the end of the `{ }` block. This "make a
> scope, get a service, use it" pattern comes back in every background job you'll write.

> 💡 **Tip:** want more realistic fake data later? The **Bogus** package generates believable names, captions
> and dates.

### Your `Program.cs` so far

After this stage, the whole file should look like this (the `UseStaticFiles` line is explained in 2.14):

```csharp
using COrb.Api.Data;
using Microsoft.EntityFrameworkCore;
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
app.UseStaticFiles();                          // serves files from wwwroot/, e.g. /uploads/abc.jpg
app.UseCors();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

public partial class Program { }
```

### Try it

Restart the server (**Ctrl + C**, then `dotnet run`). The first start takes a moment while it seeds. Then:

- <http://localhost:5080/api/v1/feed> shows 10 posts and a `nextCursor`.
- Copy the `nextCursor` value and open `http://localhost:5080/api/v1/feed?cursor=<paste it>`: the next 10.
- In `psql`: `SELECT count(*) FROM "Posts";` says 50.

> ⚠️ **Watch out: paste cursors carefully in the browser.** A cursor contains a `+` (in `+00:00`). In a URL,
> `+` means "space", so replace it with `%2B` when pasting by hand. The app does this for you automatically.

---

## 2.14 Image upload

When you create a post with pictures, the app does it in **two steps**:

1. For each picture: `POST /api/v1/media`, sending the file. The server saves it and replies with its new
   `id` and `url`.
2. `POST /api/v1/posts` with the caption and the list of media IDs from step 1.

This is why `PostMedia.PostId` is nullable: between steps 1 and 2, the picture belongs to no post.

For now, pictures are saved on your laptop's disk, in a folder called `wwwroot/uploads`. In Stage 4 you'll
move them to Cloudflare R2 (online storage) without changing the app.

> 🧠 **New idea: multipart uploads.** Normal requests carry JSON text. Files are sent differently, as
> **`multipart/form-data`**: the request body is split into labelled parts, one of which (here called `file`)
> contains the raw bytes of the picture. ASP.NET Core gives it to you as an **`IFormFile`**.

Create `Features/Media/MediaController.cs`:

```csharp
using COrb.Api.Data;
using COrb.Api.Domain;
using COrb.Api.Features.Feed;
using Microsoft.AspNetCore.Mvc;

namespace COrb.Api.Features.Media;

[ApiController]
[Route("api/v1/media")]
public class MediaController(AppDbContext db, IWebHostEnvironment env) : ControllerBase
{
    private static readonly string[] Allowed = ["image/jpeg", "image/png", "image/webp", "image/heic"];

    [HttpPost]
    [RequestSizeLimit(15_000_000)] // 15 MB
    public async Task<ActionResult<MediaDto>> Upload(IFormFile file)
    {
        if (!Allowed.Contains(file.ContentType)) return Problem("Unsupported file type", statusCode: 415);

        var name = $"{Guid.CreateVersion7()}{Path.GetExtension(file.FileName)}";
        var dir = Path.Combine(env.WebRootPath ?? "wwwroot", "uploads");
        Directory.CreateDirectory(dir);
        await using (var stream = System.IO.File.Create(Path.Combine(dir, name)))
            await file.CopyToAsync(stream);

        var me = db.Users.Select(u => u.Id).First(); // Stage 3: User.GetUserId()
        var media = new PostMedia { OwnerId = me, Url = $"{Request.Scheme}://{Request.Host}/uploads/{name}", Width = 800, Height = 600 };
        db.Media.Add(media);
        await db.SaveChangesAsync();
        return new MediaDto(media.Id, media.Url, media.Type, media.Width, media.Height);
    }
}
```

Then create an empty folder called **`wwwroot`** inside `src/COrb.Api/`. (`app.UseStaticFiles()`, already in
your `Program.cs` above, serves files from it, so a file saved as `wwwroot/uploads/abc.jpg` can be viewed at
`http://localhost:5080/uploads/abc.jpg`.)

### Reading the code

- `using COrb.Api.Features.Feed;` lets this file use `MediaDto`, which lives in the Feed namespace.
- `IWebHostEnvironment env` is another thing dependency injection can provide: information about where the
  app is running, including `WebRootPath` (the full path of `wwwroot`).
- `[HttpPost]` with no path, under `[Route("api/v1/media")]`, handles `POST /api/v1/media`.
- `[RequestSizeLimit(15_000_000)]` rejects anything over 15 MB before your code even runs.
- `IFormFile file`: the uploaded file. The parameter name `file` matches the name of the form part the app
  sends.
- `if (!Allowed.Contains(file.ContentType))`: only accept image types. Otherwise, answer **415 Unsupported
  Media Type** using `Problem(…)`, which produces a problem-details error.
- `var name = $"{Guid.CreateVersion7()}{Path.GetExtension(file.FileName)}";` gives the file a new, unique
  name, keeping its extension (`.jpg`). **Never use the uploaded file's own name** on your disk: two people
  upload `IMG_0001.jpg`, and one overwrites the other. Names can also contain tricks like `../../`.
- `Directory.CreateDirectory(dir)` makes the `uploads` folder if it doesn't exist yet (and does nothing if it
  does).
- `await using (var stream = System.IO.File.Create(…)) await file.CopyToAsync(stream);` creates the file and
  copies the upload into it. `await using` makes sure the file is properly closed afterwards.
- **Why `System.IO.File` instead of just `File`?** `ControllerBase` already has a method called `File(…)`
  (for *sending* files). Inside a controller, plain `File` means that method, so you have to spell out the
  full name of the `File` class you want.
- `Url = $"{Request.Scheme}://{Request.Host}/uploads/{name}"` builds the picture's address from the address
  the app used to reach you (e.g. `http://localhost:5080/uploads/…`).
- `Width = 800, Height = 600` are placeholders. Reading real dimensions needs an image library such as
  `SixLabors.ImageSharp`; that can come later.

> ⚠️ **Watch out:** `file.ContentType` is what the *app says* the file is. Someone could send a program and
> call it `image/jpeg`. It's acceptable for now; checking the actual bytes is a later improvement. Never serve
> uploaded files from a location where the server would *run* them.

---

## 2.15 Switch the app over

In `client/.env.local`, add `feed`:

```bash
EXPO_PUBLIC_LIVE=search,feed
```

Restart Expo (**Ctrl + C**, then `npm run web`), with your server running.

What you should see:

- **Home** shows your 50 seeded posts ("Sunday jollof hits different 🍲"…), newest first.
- **Scrolling down** loads more (watch the Network tab: requests to `/api/v1/feed?cursor=…`).
- **Liking** a post sticks: refresh the page and it's still liked. Restart the server: still liked.
- **Creating a post** with a picture puts it at the top of the feed.

> 💡 **Expected gaps.** The `feed` switch also covers a few things you haven't built yet: bookmarking a post
> (`/posts/{id}/save`), a profile's list of posts (`/users/{id}/posts`) and Shorts view counts
> (`/posts/{id}/view`). Those buttons will show an error until later stages. Also, don't tag people in new
> posts yet: the people list still comes from fake data (until Stage 4 switches on `users`), and their IDs
> aren't real Guids, so the server rejects the post with **400**.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Server crashes on startup with a connection error | Wrong or missing connection string | `dotnet user-secrets list` in `src/COrb.Api`; check it's key-value format, pooled host, current password |
| `relation "Posts" does not exist` | Migrations weren't applied | `dotnet ef database update --connection '…'` ([2.7](#27-migrations-creating-the-tables)) |
| `CS1061: 'Post' does not contain a definition for 'CommentsCount'` | Your entity's property name differs from the controller's | Make the names identical everywhere; then add a migration if you renamed an entity property |
| `/api/v1/feed` returns `{"items":[],"nextCursor":null}` | No posts | Check the seed ran: is `Seed.RunAsync` called in `Program.cs`? Is the environment Development? `SELECT count(*) FROM "Posts";` in `psql` |
| Upload fails with `23503: insert or update on table "Media" violates foreign key constraint` | `PostMedia.PostId` isn't nullable, so an unattached picture points at a post that doesn't exist | Make it `public Guid? PostId { get; set; }`, add a migration, update the database |
| Upload fails with **415** | The file type isn't in the `Allowed` list | Expected for non-images. For an image, check what `file.ContentType` actually is |
| Uploaded picture shows as broken | Static files aren't being served | Check `app.UseStaticFiles();` is in `Program.cs` and the `wwwroot` folder exists in `src/COrb.Api/` |
| Creating a post fails with **400** about `TaggedUserIds` | Tagged users come from fake data with non-Guid IDs | Don't tag people until Stage 4 |
| Feed shows the same posts again when scrolling | The cursor isn't being used | Check the `TryParse(cursor, …)` filter, and that the response's `nextCursor` changes from page to page |
| `InvalidOperationException: Unable to resolve service for type 'COrb.Api.Data.AppDbContext'` | `AddDbContext` is missing from `Program.cs` | Add it before `builder.Build()` ([2.6](#register-it-in-programcs)) |

---

## ✅ Done when

- [ ] `psql` + `\dt` shows your tables, and `__EFMigrationsHistory` lists your `Initial` migration.
- [ ] With `EXPO_PUBLIC_LIVE=search,feed`, Home shows your seeded posts.
- [ ] Infinite scroll loads more posts.
- [ ] Uploading a picture creates a post that appears at the top.
- [ ] Likes survive an app refresh and a server restart.
- [ ] Your connection string is **only** in user-secrets: not in `appsettings.json`, not in any file in the
      repo. (`git status` doesn't show anything secret.)
- [ ] Git commit: `git add .` then `git commit -m "Stage 2: database and feed"`.

**Check your understanding:** can you explain what a migration is and why there are three files; why the
server returns `PostDto` instead of `Post`; why cursors beat page numbers for a feed; and why the like counter
is updated with `ExecuteUpdateAsync` instead of `post.LikesCount++`?

---

**Next:** [Stage 3: Accounts & login →](07-stage-3-accounts-and-login.md)
