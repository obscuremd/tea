# Database Schema

Every table C-Orb will have by the end of the guide, in one place. Use it as a map: which table holds what, how
tables link, and which indexes each one needs.

---

## How to read this page

- **Table names** are what you'll see in `psql` with `\dt`. EF Core names each table after its `DbSet`
  property in `AppDbContext` (`public DbSet<PostMedia> Media` → a table called `Media`), and Identity's users
  live in `AspNetUsers`. Remember to put capitalised names in **double quotes** in SQL: `SELECT * FROM "Posts";`.
- **PK** = primary key (what uniquely identifies a row). **FK** = foreign key (a link to another table's PK).
  **unique** = no two rows may share that value. See [Stage 2 §2.1](../06-stage-2-database-and-feed.md#21-how-a-database-is-organised)
  for what these mean.
- **Indexes** are listed for the questions each table must answer fast. Each one becomes a `HasIndex(…)` in
  `OnModelCreating`.
- **Stage** says where the table is introduced. Tables from Stage 4 onwards are described by recipe in the guide,
  so their exact columns are yours to finalise; these are the recommended ones.

> 💡 **Prefer `snake_case` names?** Many Postgres users like `post_likes` and `created_at` instead of
> `PostLikes` and `CreatedAt` (no quotes needed in SQL). The `EFCore.NamingConventions` package with
> `.UseSnakeCaseNamingConvention()` in `AddDbContext` does this. **Decide before your first migration**, because
> switching later renames every table. If you switch, also update any raw SQL you've written (like the view
> counter in Stage 4.5).

---

## Accounts and login

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `AspNetUsers` | 2 | Id, Email, UserName, PasswordHash, PhoneNumber, DisplayName, AvatarUrl, CoverUrl, Bio, Location, Website, IsVerified, FollowersCount, FollowingCount, Points, NeedsOnboarding, CreatedAt | PK Id; unique Email and UserName (Identity); trigram index on DisplayName (Stage 4) |
| `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserTokens`, `AspNetRoleClaims` | 2 | Created by Identity | `AspNetUserLogins` links Google/Apple accounts (Stage 9) |
| `RefreshTokens` | 3 | Id, UserId, TokenHash, ExpiresAt, RevokedAt | index TokenHash |
| `OtpCodes` | 3 | Id, Destination, Purpose, CodeHash, Attempts, ExpiresAt, UsedAt | index (Destination, Purpose) |
| `Devices` | 6 | Id, UserId, ExpoPushToken, Platform, LastSeenAt | unique ExpoPushToken |

## Posts, feed and topics

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `Posts` | 2 | Id, AuthorId (FK), Caption, Location, LikesCount, CommentsCount, ViewsCount (4.5), SearchVector (4), CreatedAt | index CreatedAt; index (AuthorId, CreatedAt); GIN index on SearchVector (4) |
| `Media` | 2 | Id, PostId (FK, nullable), OwnerId, Url, Type, Width, Height, Position, StorageKey, ThumbnailUrl, DurationSec, Status (4.5) | index PostId |
| `PostLikes` | 2 | PostId, UserId, CreatedAt | PK (PostId, UserId) |
| `PostMentions` | 2 | PostId, UserId | PK (PostId, UserId). People tagged with "Tag People" |
| `Follows` | 2 | FollowerId, FolloweeId, CreatedAt | PK (FollowerId, FolloweeId); index FolloweeId |
| `PostViews` | 4.5 | PostId, UserId, Day | PK (PostId, UserId, Day): one counted view per person per day |
| `PostSaves` | 4 | UserId, PostId, CreatedAt | PK (UserId, PostId). Bookmarks |
| `Topics` | 3.5 | Id (int), Name, Slug, Emoji, SortOrder | unique Slug; rows inserted by the migration (`HasData`) |
| `PostTopics` | 3.5 | PostId, TopicId | PK (PostId, TopicId); index TopicId. Max 3 per post |
| `UserTopicScores` | 3.5 | UserId, TopicId, Score, Picked, UpdatedAt | PK (UserId, TopicId) |

## Social

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `Comments` | 4 | Id, PostId (FK), ParentId (FK to Comments, nullable), AuthorId, Body, LikesCount, RepliesCount, CreatedAt | index (PostId, ParentId, CreatedAt) |
| `CommentLikes` | 4 | CommentId, UserId | PK (CommentId, UserId) |
| `Stories` | 4 | Id, AuthorId, MediaUrl, Caption, CreatedAt, ExpiresAt | index (AuthorId, ExpiresAt) |
| `Notifications` | 4 | Id, UserId, Type, ActorId (nullable), Title, Body, ThumbnailUrl, ReadAt, CreatedAt | index (UserId, CreatedAt) |
| `RecentSearches` | 4 | UserId, Query, SearchedAt | PK (UserId, Query) |
| `Trending` | 4 / 7 | Id, Title, Subtitle, ThumbnailUrl, Score, UpdatedAt | index Score |

## Chat

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `Conversations` | 6 | Id, CreatedAt, LastMessageAt | |
| `ConversationMembers` | 6 | ConversationId, UserId, LastReadAt | PK (ConversationId, UserId); index UserId |
| `Messages` | 6 | Id, ConversationId, SenderId, Body, CreatedAt | index (ConversationId, CreatedAt). Partition by month later (Stage 11) |

## Marketplace

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `Categories` | 5 | Id, Name, Slug | unique Slug |
| `Products` | 5 | Id, SellerId, CategoryId, Title, Description, Price, OldPrice, Currency, Stock, Status, Rating, ReviewsCount, PromoLabel, CreatedAt | index (SellerId, Status); index (CategoryId, CreatedAt); full-text on Title |
| `ProductImages` | 5 | Id, ProductId, Url, Position | |
| `WishlistItems` | 5 | UserId, ProductId, CreatedAt | PK (UserId, ProductId) |
| `CartItems` | 5 | Id, UserId, ProductId, Quantity | unique (UserId, ProductId) |
| `Addresses` | 5 | Id, UserId, Label, Line1, City, State, Phone, IsDefault | |
| `Orders` | 5 | Id, Number, BuyerId, SellerId, Status, PaymentMethod, SubTotal, DeliveryFee, ServiceFee, Total, DeliveryAddress, PickupAddress, ContactPhone, Note, DeliveryPinHash, ExpectedDelivery, CreatedAt | index (BuyerId, Status); index (SellerId, Status); unique Number |
| `OrderItems` | 5 | Id, OrderId, ProductId, Title, UnitPrice, Quantity | Title and UnitPrice are **copies** taken at checkout |
| `Reviews` | 5 | Id, ProductId, SellerId, AuthorId, OrderId, Rating, Body, CreatedAt | one review per order item |
| `MarketProfiles` | 5 | UserId (PK), BusinessName, Slogan, Bio, Location | |
| `ListingEvents` | 5 | Id, ListingId, Type, UserId (nullable), CreatedAt | index (ListingId, CreatedAt) |

## Wallet and rewards

| Table | Stage | Columns (key ones) | Keys and indexes |
| --- | --- | --- | --- |
| `Wallets` | 8 | Id, UserId, Balance, Currency, PinHash, PinFailedAttempts, PinLockedUntil | unique UserId |
| `LedgerEntries` | 8 | Id, WalletId, Amount (+credit / −debit), Type, Reference, Counterparty, Description, BalanceAfter, CreatedAt | unique Reference; index (WalletId, CreatedAt). **Never updated or deleted** |
| `PaymentEvents` | 8 | Id, Provider, Event, Reference, Payload (jsonb), ProcessedAt | unique (Provider, Event, Reference) |
| `TransferRecipients` | 8 | Id, UserId, BankCode, AccountNumber, AccountName, PaystackRecipientCode | |
| `PointEvents` | 9 | Id, UserId, Type, Points, SourceId, CreatedAt | unique (UserId, Type, SourceId). Append-only |

All money columns (`Price`, `Total`, `Balance`, `Amount`…) are `decimal` with `[Precision(18, 2)]`
([Stage 5 §5.2](../11-stage-5-marketplace.md#52-money)).

## EF Core's own table

| Table | Columns | Notes |
| --- | --- | --- |
| `__EFMigrationsHistory` | MigrationId, ProductVersion | One row per applied migration. Don't edit it ([Stage 2 §2.7](../06-stage-2-database-and-feed.md#27-migrations-creating-the-tables)) |
