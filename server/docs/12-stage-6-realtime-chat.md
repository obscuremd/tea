# Stage 6: Real-time Chat with SignalR

**Goal:** messages appear instantly, "typing…" shows while the other person types, read ticks turn blue, and a
push notification arrives when the app is closed. ★★★★

**Before this stage:** [Stage 3](07-stage-3-accounts-and-login.md) (logins and tokens) and
[Stage 4](09-stage-4-social.md) (users and notifications).

**New ideas in this stage:** polling vs pushing · WebSockets · SignalR hubs, connections and groups · sending
to clients from a controller · push notifications.

**Live switch at the end:** add `chat`

---

## 6.1 Why chat is different

Everything so far has followed one pattern: **the app asks, the server answers.** That's fine for a feed.
But for chat, the *server* needs to tell the app "you have a new message" **the moment it arrives**, without
being asked.

There are two ways to do that:

| | Polling | Pushing |
| --- | --- | --- |
| How | The app asks "anything new?" every few seconds | The app keeps a connection open, and the server sends messages down it when they happen |
| Comparison | Checking your letterbox every five minutes | A phone call that stays connected |
| Delay | Up to the polling interval | Almost none |
| Cost | Thousands of "nothing new" requests | One quiet open connection per user |

Chat needs pushing.

> 🧠 **New idea: WebSockets.** A normal HTTP request is like sending a letter and waiting for a reply: one
> question, one answer, done. A **WebSocket** starts as an HTTP request, then **stays open** as a two-way
> line: either side can send a message at any time. That's what makes instant chat possible.

> 🧠 **New idea: SignalR.** **SignalR** is ASP.NET Core's built-in library for real-time messaging. It uses
> WebSockets when it can (and falls back to other techniques when it can't), reconnects when the line drops,
> and gives you simple building blocks:
>
> - A **hub**: a class on the server that clients connect to. Think of it as a switchboard.
> - A **connection**: one open line to one app (one person can have several: phone and laptop).
> - A **group**: a named set of connections, like a group chat. Send to the group, and everyone in it receives
>   it.

### The pattern C-Orb uses

The app **sends** messages the normal way, with `POST /conversations/{id}/messages` (already wired in the
app), and **receives** them through SignalR. Why not send through SignalR too? Because a normal request is
easier to secure, validate, retry and test, and you already know how to write one. After saving the message,
that endpoint tells the hub to broadcast it.

---

## 6.2 The tables

```text
Conversations(Id, CreatedAt, LastMessageAt)
ConversationMembers(ConversationId, UserId, LastReadAt)       key: (ConversationId, UserId); index UserId
Messages(Id, ConversationId, SenderId, Body, CreatedAt)       index (ConversationId, CreatedAt)
```

- A **conversation** is a chat between two (or later, more) people. `LastMessageAt` lets the chat list sort
  by most recent.
- **`ConversationMembers`** is a join table: who's in each conversation, and **when each of them last read
  it**.
- **`Messages`** are indexed by conversation and time, for "the latest messages in this chat".

### Unread counts

The app's chat list shows an unread count on each conversation. That's simply: **the number of messages from
the other person newer than my `LastReadAt`.** No separate "unread" flag needed.

When a chat opens, the app calls `POST /conversations/{id}/read`, which moves my `LastReadAt` to now and clears
the badge on Home:

```csharp
// Features/Chat/ConversationsController.cs
[HttpPost("{id:guid}/read")]
public async Task<IActionResult> MarkRead(Guid id)
{
    var me = User.GetUserId();
    var updated = await db.ConversationMembers
        .Where(m => m.ConversationId == id && m.UserId == me)   // only your own membership row
        .ExecuteUpdateAsync(s => s.SetProperty(m => m.LastReadAt, DateTimeOffset.UtcNow));
    return updated == 0 ? NotFound() : NoContent();
}
```

`ExecuteUpdateAsync` writes straight to the database in one `UPDATE` without loading the row first. If no row
was updated, you're not in that conversation, so **404** (an ownership check, [Stage 5 §5.5](11-stage-5-marketplace.md#55-ownership-checks-and-idor)).
(`NotFound()` and `NoContent()` are both `IActionResult`s, so the `? :` works here.)

The other endpoints (see the [API contract](reference/api-contract.md), rows marked `chat`):
`GET /conversations`, `GET /conversations/{id}`, `POST /conversations` (start or reopen a chat with someone),
`GET /conversations/{id}/messages?before=` (older messages, a page at a time) and
`POST /conversations/{id}/messages`. **Every one** must check the caller is a member of the conversation.

---

## 6.3 The hub

```bash
cd ~/c-orb/server/src/COrb.Api
```

SignalR is built into ASP.NET Core; nothing to install on the server. Create `Features/Chat/ChatHub.cs`:

```csharp
using COrb.Api.Common;
using COrb.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Chat;

[Authorize]
public class ChatHub(AppDbContext db) : Hub
{
    public override async Task OnConnectedAsync()
    {
        var me = Context.User!.GetUserId();
        await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{me}");       // personal channel
        var ids = await db.ConversationMembers.Where(m => m.UserId == me).Select(m => m.ConversationId).ToListAsync();
        foreach (var id in ids) await Groups.AddToGroupAsync(Context.ConnectionId, $"conv:{id}");
        await base.OnConnectedAsync();
    }

    public Task Typing(Guid conversationId) =>
        Clients.OthersInGroup($"conv:{conversationId}").SendAsync("typing", new { conversationId, userId = Context.User!.GetUserId() });
}
```

Register it in `Program.cs`:

```csharp
builder.Services.AddSignalR();                 // with the other services
// …
app.MapHub<ChatHub>("/hubs/chat");             // after app.MapControllers();
```

### Reading the code

- `: Hub` makes this a SignalR hub. `[Authorize]` means only logged-in users can connect.
- **`OnConnectedAsync`** runs every time an app connects:
  - `Context.ConnectionId` is this particular connection's ID; `Context.User` is the logged-in user (from their
    token, same as `User` in a controller).
  - Add the connection to a **personal group**, `user:<my id>`. Anything sent to that group reaches all my
    devices.
  - Add it to a group for **each of my conversations**, `conv:<conversation id>`.
- **`Typing`** is a method the **app** can call on the server through the open connection. It tells everyone
  else in that conversation (`OthersInGroup`: not the sender) that this person is typing. `SendAsync("typing",
  …)` sends an event called `typing` with that small object as its data.

> 💡 **Tip:** when someone starts a **new** conversation, their already-open connections aren't in the new
> conversation's group yet. Either send to the `user:<id>` groups of both members, or add their connections to
> the new group when the conversation is created. Sending to `user:` groups is the simplest.

### How the token gets in

Browsers can't add an `Authorization` header to a WebSocket connection, so SignalR sends the access token in the
address instead (`…/hubs/chat?access_token=…`). That's what this part of Stage 3's `Program.cs` is for:

```csharp
OnMessageReceived = ctx =>
{
    var token = ctx.Request.Query["access_token"];
    if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs"))
        ctx.Token = token;
    return Task.CompletedTask;
},
```

"If a request to `/hubs/…` has an `access_token` in its query string, use that as the token." It's limited to
`/hubs` so tokens in URLs aren't accepted anywhere else.

---

## 6.4 Sending from a controller

When `POST /conversations/{id}/messages` saves a message, it broadcasts it to the conversation. A controller
isn't a hub, so it asks for an **`IHubContext<ChatHub>`**: a way to send through the hub from outside it.

```csharp
// MessagesController: ask for `IHubContext<ChatHub> hub` in the constructor, then in Send(...) after saving:
await hub.Clients.Group($"conv:{conversationId}").SendAsync("message", dto);
```

Everyone in the conversation, including the sender's other devices, receives a `message` event carrying the
new message as JSON (the app's `Message` type). Also update the conversation's `LastMessageAt`.

---

## 6.5 The app side

The app needs the SignalR client library (in `client/`):

```bash
npm i @microsoft/signalr
```

Then a `useChatSocket()` hook, used in the DM screen, that connects and listens:

```ts
import * as signalR from '@microsoft/signalr';
import { API_URL, tokenStore } from '@/lib/api/client';

const connection = new signalR.HubConnectionBuilder()
  .withUrl(`${API_URL}/hubs/chat`, { accessTokenFactory: () => tokenStore.get() ?? '' })
  .withAutomaticReconnect()
  .build();

connection.on('message', (msg: Message) => {
  queryClient.setQueryData(['messages', msg.conversationId], (old?: { items: Message[] }) => ({
    items: [...(old?.items ?? []), msg],
    nextCursor: null,
  }));
});
await connection.start();
```

**In words:**

- Build a connection to `/hubs/chat`. `accessTokenFactory` hands it the current access token, which it puts in
  the URL (6.3).
- `withAutomaticReconnect()`: phones lose signal all the time; reconnect automatically.
- `connection.on('message', …)`: whenever the server sends a `message` event, add the new message to the list of
  messages the screen is showing (`setQueryData` updates the app's cached copy, so the screen redraws).
- Listen for `typing` the same way, and show "typing…" for a few seconds. Call
  `connection.invoke('Typing', conversationId)` as the user types (not on every key press: at most once every
  couple of seconds).

---

## 6.6 Push notifications

When the app is closed, there's no open connection, so SignalR can't reach it. That's what **push
notifications** are for: Apple and Google deliver a small message to the phone, which shows it on the lock
screen.

1. The app asks the phone for an **Expo push token** (`expo-notifications`) and sends it to `POST /devices`.
   Store it in a `Devices` table (`UserId`, `ExpoPushToken` (unique), `Platform`, `LastSeenAt`).
2. When a message arrives for someone, and they have **no open SignalR connection** (track this in
   `OnConnectedAsync` / `OnDisconnectedAsync`), send a push.
3. Sending is one HTTP request to Expo's push service:
   `POST https://exp.host/--/api/v2/push/send` with `{ to, title, body, data }`. Expo passes it on to Apple
   and Google. Do it from a background job (Stage 9) so sending a message never waits for it.

---

## 6.7 Scaling SignalR later

Each SignalR connection lives on **one** server. With two or more API servers (Stage 10+), a message saved on
server A must still reach a user connected to server B. The fix is a **backplane**: a shared channel (Redis)
that all servers listen to, so a broadcast on one is repeated on all of them:

```csharp
builder.Services.AddSignalR().AddStackExchangeRedis(redisConn);
```

(Or use the managed **Azure SignalR Service**, which handles the connections for you.)

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Web app: CORS error on `/hubs/chat/negotiate` | The SignalR browser client sends credentials, which needs an explicit CORS permission | Add `.AllowCredentials()` to your CORS policy in `Program.cs` (it requires `WithOrigins(…)`, which you already have) |
| Connection fails with **401** | Token missing or not read from the query string | Check `accessTokenFactory` returns the token; check the `OnMessageReceived` block from Stage 3 is there; check the hub path starts with `/hubs` |
| Connected, but messages don't arrive | The connection isn't in the conversation's group, or the controller sends to a different group name | Log the group names on both sides; they must match exactly (`conv:<id>`) |
| Works with one server, not with two | No backplane | 6.7 |
| "Typing…" floods the server | `Typing` called on every key press | Call it at most every couple of seconds |

---

## ✅ Done when

With `chat` live:

- [ ] Two simulators (or a simulator and the web app) logged in as different users see each other's messages
      instantly.
- [ ] "Typing…" shows while the other person types.
- [ ] Opening a chat clears its unread badge; read ticks update.
- [ ] A closed app receives a push notification for a new message.
- [ ] Every chat endpoint refuses users who aren't in the conversation.
- [ ] Git commit.

**Check your understanding:** can you explain the difference between polling and pushing; what a hub, a
connection and a group are; and why the app sends with a normal `POST` but receives through SignalR?

---

**Next:** [Stage 7: Caching & speed →](13-stage-7-caching.md)
