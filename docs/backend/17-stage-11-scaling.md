# Stage 11: Scaling Toward Facebook-Size

**Goal:** know what to add, and **when**, as C-Orb grows from hundreds of users to millions. ★★★★★

**Before this stage:** you've shipped ([Stage 10](16-stage-10-ship-it.md)) and you have monitoring, so you can
**see** what's slow.

This stage is different from the others: there's nothing to build today. It's a map for later.

---

## 11.1 The golden rule: add pieces when a number tells you to

Facebook is thousands of engineers and many data centres. You don't need that on day one, and building it early
would bury you in complexity you can't maintain alone. The good news is that **the choices you've already made
point the right way**:

- The API is **stateless** ([Chapter 1](01-the-big-picture.md#two-design-rules-worth-knowing-now)), so you can
  run more copies of it.
- Features live in **separate folders** that talk through clear interfaces, so the busiest ones can be moved out
  later.
- Slow work already goes through **queues and background jobs**.

So the rule is: **watch your numbers (11.3), and add each piece below only when a number tells you to.**

---

## 11.2 What to add, and when

Each row: the symptom you'd see, what to add, and what that thing is.

| You notice… | Add… | In plain words |
| --- | --- | --- |
| The API's CPU is high with many users at once | **More API instances** behind a **load balancer** | Several identical copies of your server; a load balancer hands each request to whichever is least busy, like a supermarket opening more tills. Already possible because the API is stateless. Add the Redis backplane for SignalR ([Stage 6 §6.7](12-stage-6-realtime-chat.md#67-scaling-signalr-later)) |
| The database's CPU is high, mostly from reads | **Read replicas** (Neon supports them), with read-only queries sent there | Copies of the database that stay in sync and answer *reads*, while the main one handles *writes*. In code: a second `DbContext` using the replica's connection string |
| The same data is fetched over and over | More **HybridCache/Redis**; a **CDN** for public responses | [Stage 7](13-stage-7-caching.md), wider. Invalidate with tags |
| Requests are slow because of side effects (notifications, points, emails) | A **message queue** (RabbitMQ, Azure Service Bus, Kafka) + the **outbox pattern** | The request saves an "event to publish" row **in the same transaction** as its main change; a worker publishes it afterwards. Nothing is lost if the server crashes between the two |
| Feed queries are slow with millions of follows | **Fan-out on write** (precompute each user's feed when someone posts), plus **fan-out on read** for celebrities | When you post, your post ID is added to each follower's ready-made feed list. Fast to read, but someone with 10 million followers would mean 10 million writes per post, so celebrities' posts are mixed in at read time instead. This hybrid is how large feeds work |
| "For You" isn't good enough | Log views, skips and likes as events; replace Stage 3.5's formula with **collaborative filtering** or **embeddings**, precomputed by a ranking service | "People who liked what you liked also liked…". Same endpoint, smarter `ForYouRanker` |
| Updating interest scores slows down likes | Publish "liked / commented / shared" events to a **queue**; a worker calls `AffinityService` | The like button returns instantly |
| Search is slow or needs typo tolerance | **Meilisearch**, **Typesense** or **OpenSearch**, kept in sync from Postgres through events | Dedicated search engines |
| Huge tables (messages, notifications, events) | **Partition by time** (Postgres declarative partitioning); archive old partitions | Split one giant table into one table per month behind the scenes. Queries for recent data only touch recent partitions; old months can be archived |
| One database can't hold everything | **Shard** by user ID (e.g. Citus), or split databases per area (chat, market) | Different users' data lives on different database servers. **The last resort**: it makes everything else harder |
| Shorts and video | Swap Stage 4.5's FFmpeg worker for **Cloudflare Stream** or **Mux**; rank Shorts by watch time and replays | Adaptive streaming and global delivery. Never stream video through your API. The app already plays HLS |
| Several teams working on one codebase | Move the busiest areas (chat, media, notifications) into **separate services** | "Microservices". The feature folders make this a copy-out, not a rewrite |
| Abuse, spam, illegal content | Per-user rate limits, device fingerprinting, a content moderation API (images/text), report flows, audit logs | **Required before growth**, not after |
| Users in several regions | Read replicas in several regions + CDN; keep writes in one main region | Reads come from nearby; writes stay simple |
| Privacy laws | NDPR/NDPA (Nigeria), GDPR if you have EU users: data export and deletion, consent, retention rules | Legal obligations, not optional extras |

---

## 11.3 The numbers to watch

Put these on a dashboard (Stage 10's observability tools) and look at them regularly:

| Number | What it tells you |
| --- | --- |
| **p95 latency per endpoint** | How slow the slowest 5% of requests are ([Stage 7 §7.1](13-stage-7-caching.md#71-measuring-what-fast-means)) |
| **Error rate** | The share of requests that fail (5xx). Should be close to zero |
| **Database CPU and connections** | How hard the database is working; running out of connections is a common outage |
| **Cache hit rate** | How often the cache had the answer. Low means the cache isn't helping |
| **Queue length** | Jobs waiting. Growing steadily means workers can't keep up |
| **WebSocket connections** | How many people are connected to chat right now |
| **Cost per 1,000 active users** | Whether growth is affordable |

When one of these crosses a line you care about, find the matching row in 11.2.

---

## 11.4 Further reading

*Designing Data-Intensive Applications* by Martin Kleppmann is the best single book on how systems like this
work and scale. Read it while working through Stages 7–11.

---

**You've reached the end of the build stages.** 🎉 The [reference pages](README.md#part-3-reference-look-things-up-whenever-you-need-to)
stay useful for as long as you work on C-Orb.
