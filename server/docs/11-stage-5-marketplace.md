# Stage 5: Marketplace

**Goal:** everything in the marketplace part of the app ([`SCREENS.md`](../../client/docs/SCREENS.md) §4.8–4.11): browsing
products, product pages, reviews, wishlist, cart, checkout and orders for buyers; listings, orders, insights and
a shop profile for sellers. ★★★

**Before this stage:** [Stage 3](07-stage-3-accounts-and-login.md) (logins) and
[Stage 4](09-stage-4-social.md) (R2 storage for product photos; transactions).

**New ideas in this stage:** money in code · reserving stock safely · copying prices into orders
("snapshotting") · ownership checks · counting events for analytics · state machines.

**Live switches at the end:** add `market,seller`

> 💡 Like Stage 4, this stage gives you the **new ideas in full** and **recipes** for the rest. Every endpoint
> and JSON shape is in the [API contract](reference/api-contract.md) (rows marked `market` and `seller`) and
> `client/lib/api/types.ts`.

---

## 5.1 The tables

| Table | Holds | Notes |
| --- | --- | --- |
| `Categories` | Fashion, Electronics, Food… | Small fixed list: seed it with `HasData` like topics (Stage 3.5) |
| `Products` | One row per listing: title, description, price, old price, stock, status, seller | Indexes on `(SellerId, Status)` and `(CategoryId, CreatedAt)` |
| `ProductImages` | Photos of a product, in order | Like `PostMedia` |
| `WishlistItems` | Products someone saved | Composite key `(UserId, ProductId)`, like likes |
| `CartItems` | What's in each person's cart, and how many | Unique on `(UserId, ProductId)` |
| `Addresses` | Delivery addresses | |
| `Orders` | One row per checkout: buyer, seller, status, totals, delivery details | |
| `OrderItems` | The lines of an order: product, **title and price at the time**, quantity | See "snapshotting" below |
| `Reviews` | Star rating + text, one per order item | |
| `MarketProfiles` | A seller's shop: business name, slogan, bio | One per user |
| `ListingEvents` | Every view, save and share of a listing | For seller insights |

The full column lists are in the [database schema](reference/database-schema.md).

---

## 5.2 Money

### Always `decimal`, with a fixed precision

```csharp
using Microsoft.EntityFrameworkCore;

public class Product
{
    // …
    [Precision(18, 2)]
    public decimal Price { get; set; }
}
```

- **`decimal`**, never `double`. [Chapter 3 §3](03-csharp-from-zero.md#3-variables-and-types) showed why:
  `double` can't store some decimal amounts exactly, and with money, small errors add up and someone notices.
- **`[Precision(18, 2)]`** tells the database to store up to 18 digits in total, 2 of them after the decimal
  point: up to ₦9,999,999,999,999,999.99, to the kobo.

### Kobo at the edges

Payment providers like Paystack don't use decimals at all. They count in the smallest unit, **kobo**
(₦1 = 100 kobo), as whole numbers. So ₦2,500.50 is sent as `250050`.

The rule: **inside your app, always naira as `decimal`. Convert to kobo only at the very edge**, in the one
line that talks to Paystack, and convert back the moment a Paystack amount comes in:

```csharp
long kobo = (long)(price * 100);     // ₦2,500.50 → 250050, only when sending to Paystack
decimal naira = kobo / 100m;         // 250050 → ₦2,500.50, as soon as it arrives
```

(Notice `100m`: dividing by a `decimal` gives a `decimal`. Dividing by plain `100` would be whole-number
division, and you'd lose the kobo.)

---

## 5.3 Checking out: a transaction that reserves stock

Placing an order involves several steps, and they must **all** succeed or **all** fail (a transaction, from
[Stage 4 §4.2](09-stage-4-social.md#42-following-people-and-transactions)):

1. Make sure there's enough stock of **every** item, and take it.
2. Create the order and its lines.
3. Empty the cart.

There's an extra danger here: **two people buying the last item at the same moment.** If both check "is
there 1 left?" (yes), then both take it, you've sold one item twice. The fix is to make "check and take" a
**single** database operation, using the same trick as the like counter:

```csharp
await using var tx = await db.Database.BeginTransactionAsync();
// 1. reserve stock atomically: only succeeds if enough is left
foreach (var item in cart)
{
    var updated = await db.Products
        .Where(p => p.Id == item.ProductId && p.Stock >= item.Quantity)
        .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - item.Quantity));
    if (updated == 0) return Problem($"{item.Title} is out of stock", statusCode: 409);
}
// 2. create order + order_items (copy the price! prices change later)
// 3. clear cart
await db.SaveChangesAsync();
await tx.CommitAsync();   // if anything threw before this line, everything rolls back
```

### Reading the code

- `.Where(p => p.Id == item.ProductId && p.Stock >= item.Quantity)` + `ExecuteUpdateAsync(… Stock - Quantity)`
  becomes one SQL statement: "take 2 from the stock of product X, **but only if** it has at least 2". The
  database does the check and the update together, so two buyers can't both squeeze through.
- `updated` is how many rows were changed: **1** means the stock was taken; **0** means there wasn't enough.
- On 0, `return Problem(…)` leaves the method **without committing**, so the stock already taken for earlier
  items in the cart is **put back** automatically by the rollback. The buyer gets a clear **409**.
- Steps 2 and 3 are normal EF Core: add the `Order` and `OrderItem`s, remove the `CartItem`s, then one
  `SaveChangesAsync()`. Only `CommitAsync()` makes it all permanent.

---

## 5.4 Snapshotting: copy the price into the order

When an order is placed, `OrderItems` stores its **own copy** of the product's title and unit price, instead
of just pointing at the product.

Why? Because products change. The seller raises the price next week, or renames the listing, or deletes it.
An order is a **record of what happened**: if you only stored the product ID, last month's receipt would
suddenly show next week's price. Think of a paper receipt: it says what you paid, even if the shop changes its
prices tomorrow.

The same goes for the delivery address: copy it into the order.

---

## 5.5 Ownership checks (and IDOR)

Every seller endpoint must only ever touch **the logged-in seller's** things:

```csharp
var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id && o.SellerId == User.GetUserId());
if (order is null) return NotFound();
```

> 🧠 **New idea: IDOR (Insecure Direct Object Reference).** Imagine `GET /seller/orders/{id}` only did
> `db.Orders.FirstOrDefaultAsync(o => o.Id == id)`. A seller looking at their order
> `…/orders/0192a4b8-…a1` could change the ID in the URL and read **another seller's** orders: names,
> addresses, phone numbers. This is one of the most common security holes on the web, and it's invisible
> while testing with one account.
>
> The rule: **never trust an ID from the app on its own.** Always add "…and it belongs to me" to the query.
> Answer **404** (not 403) when it doesn't, so you don't even reveal that the ID exists.

The same applies to buyers' orders (`BuyerId == me`), carts, addresses and wishlists.

---

## 5.6 Seller insights: counting events

The listing insights screen shows views, saves and shares over the last 7 days. Record each one as a row in
`ListingEvents` when it happens (`GET /products/{id}` records a view, the ♡ button records a save, and so on),
then count them:

```csharp
var since = DateTimeOffset.UtcNow.AddDays(-7);
var counts = await db.ListingEvents
    .Where(e => e.ListingId == id && e.CreatedAt >= since)
    .GroupBy(e => e.Type)
    .Select(g => new { Type = g.Key, Count = g.Count() })
    .ToListAsync();
```

`GroupBy(e => e.Type)` sorts the events into piles by type ("view", "save", "share"), and the `Select` counts
each pile. EF Core turns it into SQL's `GROUP BY`. For a per-day chart, group by the date as well.

At very large scale, events like these move to a dedicated analytics database, but Postgres handles it fine for
a long time.

---

## 5.7 Order status: a state machine

An order moves through a fixed set of states, and only certain moves are allowed:

```text
pending_payment ──► paid ──► shipped ──► delivered (buyer enters PIN) ──► completed
       │              │
       ▼              ▼
   cancelled       refunded
```

> 🧠 **New idea: a state machine.** A **state machine** is a list of states plus the allowed moves between
> them. It stops impossible things, like an order jumping from `pending_payment` straight to `completed`
> without being paid, or a `completed` order going back to `shipped`.

Write the allowed moves down once, and check every change against them:

```csharp
private static readonly Dictionary<string, string[]> AllowedMoves = new()
{
    ["pending_payment"] = ["paid", "cancelled"],
    ["paid"] = ["shipped", "refunded"],
    ["shipped"] = ["delivered"],
    ["delivered"] = ["completed"],
};

private static bool CanMove(string from, string to) =>
    AllowedMoves.TryGetValue(from, out var next) && next.Contains(to);
```

Any endpoint that changes an order's status calls `CanMove` first and answers **409** if the move isn't
allowed. Store the status as a string (or an `enum` with `HasConversion<string>()`, as in Stage 4.5).

**Delivery PIN:** when an order ships, generate a 4-digit PIN, give it to the buyer, and store its **hash**
(like OTP codes, Stage 3). The order only moves to `delivered` when the seller enters the PIN the buyer
gives them at the door. That's the proof of delivery, and in Stage 8 it's what releases the payment to the
seller.

---

## 5.8 Recipe: the order to build things in

Build in this order, switching on and testing as you go:

1. **Browsing:** categories, `GET /market/home`, `GET /products?q=&cursor=`, `GET /products/{id}`. Read-only,
   so the easiest start. Seed some products.
2. **Product page extras:** reviews (`GET /products/{id}/reviews`), wishlist (♡), recently viewed.
3. **Cart:** `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{id}`.
4. **Checkout:** `GET /checkout/quote` (subtotal, delivery fee, service fee, total, calculated on the server,
   never trusted from the app), then `POST /orders/checkout` with the transaction from 5.3. "Pay Online" can
   stay mocked until Stage 8; "Pay on delivery" works now.
5. **Buyer orders:** `GET /orders?status=`.
6. **Seller side:** listings (create with photos, edit, change status, delete), orders, reviews, the dashboard
   numbers, and insights (5.6). Every query filtered by `SellerId == me` (5.5).
7. **Shop profiles:** `GET /market/profiles/{userId}` and `PATCH /market/profiles/me`.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Prices like `2500.4999999` | A `double` somewhere | Use `decimal` everywhere money goes, with `[Precision(18, 2)]` |
| Stock goes negative | Stock checked and updated in two steps | Use the single `Where(… Stock >= qty).ExecuteUpdateAsync(…)` from 5.3 |
| An out-of-stock checkout still empties the cart | No transaction, or `CommitAsync` reached | Wrap the whole checkout in a transaction and `return` before committing on failure |
| Old orders show new prices | Order lines point at the product's live price | Copy `Title` and `UnitPrice` into `OrderItems` at checkout |
| A seller can see another seller's order by changing the URL | Missing ownership filter | Add `&& o.SellerId == User.GetUserId()` to the query (5.5) |

---

## ✅ Done when

With `EXPO_PUBLIC_LIVE` including `market,seller`:

- [ ] A buyer can browse → add to cart → check out (Pay Online can stay mocked until Stage 8).
- [ ] Two people checking out the last item at once: one succeeds, one gets "out of stock".
- [ ] The seller sees the order in Sales Orders and can move it through the allowed statuses only.
- [ ] Sellers can mark listings sold/pending, and reviews show on product pages.
- [ ] Changing a product's price doesn't change past orders.
- [ ] Git commit.

**Check your understanding:** can you explain why stock is reserved with one `ExecuteUpdateAsync` instead of
"check, then update"; why orders copy prices; and what IDOR is and the one-line habit that prevents it?

---

**Next:** [Stage 6: Real-time chat →](12-stage-6-realtime-chat.md)
