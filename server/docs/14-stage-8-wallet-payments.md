# Stage 8: Wallet & Payments (Paystack)

**Goal:** fund the wallet by card or bank transfer, pay for orders, send money to bank accounts with a PIN,
and hold buyers' payments safely until delivery. ★★★★★

**This is the hardest stage: real money.** Go slowly, work only in Paystack's **test mode**, and have someone
experienced review your code before real money goes anywhere near it.

**Before this stage:** [Stage 5](11-stage-5-marketplace.md) (orders, transactions, ownership checks) and
[Stage 9](15-stage-9-rewards-security.md)'s background jobs are helpful but not required.

**New ideas in this stage:** ledgers · webhooks · verifying signatures (HMAC) · idempotency · atomic debits ·
escrow · reconciliation.

**Live switch at the end:** add `wallet`

> ⚖️ **Regulation (Nigeria).** Holding other people's money in a wallet is regulated by the Central Bank of
> Nigeria. **Don't build a stored-value wallet on your own.** Use a licensed partner (Paystack's Dedicated
> Virtual Accounts + Transfers, or a Banking-as-a-Service provider), and take legal advice before launch. KYC
> limits (BVN/NIN checks) may apply to how much users can hold or send.

---

## 8.1 The core idea: a ledger, not a number

The obvious way to build a wallet is a `Balance` column you add to and subtract from. **Don't.** If a bug or a
crash ever changes that number wrongly, you have no way to know what it *should* be, or what happened.

Instead, use a **ledger**: record **every movement of money** as its own row, and **never change or delete**
those rows. The balance is simply the sum of all the movements.

> 🧠 **A bank statement.** Your bank doesn't just remember "₦45,000". It keeps a list: salary +₦200,000,
> rent −₦120,000, transfer −₦35,000… The balance at the bottom is worked out from the list. If anything ever
> looks wrong, you can go through it line by line. That list is a ledger.

```text
Wallets(Id, UserId UNIQUE, Balance numeric(18,2), Currency, PinHash, CreatedAt)
LedgerEntries(Id, WalletId, Amount numeric(18,2) /* +credit −debit */, Type, Reference UNIQUE,
              Counterparty, Description, BalanceAfter, CreatedAt)
PaymentEvents(Id, Provider, Event, Reference UNIQUE, Payload jsonb, ProcessedAt)   -- webhook log
```

- `Wallets.Balance` is kept for speed (a **cached** total, like `LikesCount`). It's updated **in the same
  transaction** as each new ledger entry, and can always be checked against the sum of the ledger.
- `LedgerEntries.Amount` is positive for money in (**credit**) and negative for money out (**debit**).
  `BalanceAfter` records the balance after that line, like a bank statement's running total.
- `Reference UNIQUE`: every movement has a unique reference, so the same payment can never be recorded twice
  (8.4).
- `PaymentEvents` keeps a copy of every message Paystack sends you. `jsonb` is a Postgres column type for
  storing JSON.

---

## 8.2 How each feature uses Paystack

| Feature (screen) | Paystack product | Flow |
| --- | --- | --- |
| Add money by card (s50–s51) / Pay Online (s39) | **Transaction Initialize** | Your API calls `POST https://api.paystack.co/transaction/initialize {email, amount (kobo), reference}` → gets back an `authorization_url` → the app opens it → the user pays on Paystack's page → Paystack calls your **webhook** with `charge.success` → you credit the wallet / mark the order paid |
| Add money by bank transfer (s49) | **Dedicated Virtual Accounts** | One bank account number per user (needs Paystack approval and customer validation). Money sent to it arrives as webhooks |
| Send money (s53–s55) | **Transfers API** | `GET /bank` (list of banks, cache for 24h) → `GET /bank/resolve?account_number&bank_code` (shows the account holder's name) → create a transfer recipient → `POST /transfer` → webhook `transfer.success` / `transfer.failed` |
| Pay from wallet at checkout (s38) | Your own ledger | Debit the buyer → hold the money in **escrow** → release it to the seller when the buyer confirms delivery with the PIN (Stage 5) |

Amounts sent to Paystack are in **kobo** ([Stage 5 §5.2](11-stage-5-marketplace.md#52-money)).

> 🧠 **New idea: escrow.** **Escrow** means a trusted middle party holds the money until both sides have done
> their part. The buyer pays; the money sits in escrow (a ledger entry on a holding account, not the seller's
> wallet); when the buyer confirms delivery, it moves to the seller. If the order is cancelled, it goes back to
> the buyer.

---

## 8.3 Webhooks: Paystack calls you

> 🧠 **New idea: a webhook.** So far, the app calls your server. A **webhook** is the other way round: **another
> company's server calls yours** to tell you something happened. You give Paystack a URL
> (`https://api.yourdomain.com/api/v1/webhooks/paystack`), and every time a payment succeeds, a transfer
> completes, or money arrives in a virtual account, Paystack sends a `POST` there.
>
> It's like a doorbell: instead of walking to the gate every minute to check for deliveries, the courier rings.

**The webhook is the source of truth.** When the app comes back from Paystack's payment page saying "it
worked!", **don't believe it**: the app could be lying, or be a fake. Only credit money when Paystack itself
tells you, through the webhook, and you've double-checked with Paystack's API.

```csharp
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using COrb.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace COrb.Api.Features.Wallet;

[ApiController]
[Route("api/v1/webhooks/paystack")]
public class PaystackWebhookController(AppDbContext db, IConfiguration config) : ControllerBase
{
    [HttpPost, AllowAnonymous]
    public async Task<IActionResult> Receive()
    {
        using var reader = new StreamReader(Request.Body);
        var body = await reader.ReadToEndAsync();

        // 1. Verify it's really Paystack: HMAC-SHA512 of the raw body with your secret key
        var expected = Convert.ToHexStringLower(HMACSHA512.HashData(
            Encoding.UTF8.GetBytes(config["Paystack:SecretKey"]!), Encoding.UTF8.GetBytes(body)));
        var given = Request.Headers["x-paystack-signature"].ToString();
        if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(given)))
            return Unauthorized();

        var evt = JsonSerializer.Deserialize<PaystackEvent>(body, JsonSerializerOptions.Web)!;

        // 2. Idempotency: Paystack may send the same event more than once
        if (await db.PaymentEvents.AnyAsync(e => e.Reference == evt.Data.Reference && e.Event == evt.Event))
            return Ok();

        // 3. Re-verify with Paystack's API (GET /transaction/verify/{reference}) before crediting anything,
        //    then in ONE transaction: insert payment_event + ledger_entry, update wallet balance / order status.
        return Ok();
    }
}
public record PaystackEvent(string Event, PaystackData Data);
public record PaystackData(string Reference, long Amount, string Status);
```

### Reading the code

#### Reading the raw body

```csharp
using var reader = new StreamReader(Request.Body);
var body = await reader.ReadToEndAsync();
```

Normally ASP.NET Core turns the JSON body into a C# object for you. Here you need the body **exactly as it
arrived**, character for character, because the signature check below is calculated from those exact bytes.
So you read it yourself as plain text.

#### Step 1: is it really Paystack?

Anyone on the internet can send a `POST` to your webhook URL. Without a check, someone could send a fake
"₦1,000,000 payment succeeded" message.

> 🧠 **New idea: HMAC signatures.** You and Paystack share a **secret key**. When Paystack sends a webhook, it
> calculates a fingerprint of the body using that secret (an **HMAC**) and sends it in the
> `x-paystack-signature` header. You calculate the same fingerprint from the body you received, with the same
> secret. If they match, the message really came from someone who knows the secret (Paystack), and wasn't
> changed on the way. A forger can't produce the right fingerprint without the key.

- `HMACSHA512.HashData(key, data)` calculates the fingerprint; `Convert.ToHexStringLower` writes it as
  lowercase hex, the same way Paystack does.
- `CryptographicOperations.FixedTimeEquals(…)` compares the two. Why not just `==`? A normal comparison stops
  at the first different character, so it takes slightly longer the more characters match. An attacker sending
  millions of guesses could measure that and work out the signature one character at a time. "Fixed time"
  comparison always takes the same time.
- No match → **401 Unauthorized**, and nothing else happens.

#### Step 2: have we seen this before?

> 🧠 **New idea: idempotency.** Paystack (like every webhook sender) may deliver **the same event more than
> once**: if your server was slow to reply, it tries again. If you credited the wallet every time, one payment
> could credit it twice. An **idempotent** operation has the same effect no matter how many times it runs.
>
> Here: if a `PaymentEvent` with this reference and event type already exists, you've handled it already, so
> answer `200 OK` (so Paystack stops retrying) and do nothing.

#### Step 3: double-check, then record everything at once

The code leaves step 3 as a comment, because it's where your business logic goes. In order:

1. Call Paystack's API, `GET /transaction/verify/{reference}`, and check the status is `success` and the
   **amount matches** what you expected for that reference. (Defence in depth: even a correctly signed event is
   checked against the source.)
2. In **one database transaction** ([Stage 4 §4.2](09-stage-4-social.md#42-following-people-and-transactions)):
   insert the `PaymentEvent`, insert the `LedgerEntry`, update the wallet's `Balance` (or the order's status),
   then commit.
3. Answer `200 OK`.

The unique index on `PaymentEvents.Reference` is the last line of defence: if two copies of the same event arrive
at the exact same moment and both pass step 2, the second insert fails, its transaction rolls back, and nothing
is credited twice.

---

## 8.4 Spending without overdrafts

When someone pays from their wallet, two taps at once (or a slow network and a retry) must never let them spend
the same money twice. The answer is the same pattern as stock in Stage 5: **check and change in one
operation**:

```csharp
var debited = await db.Wallets
    .Where(w => w.UserId == me && w.Balance >= amount)
    .ExecuteUpdateAsync(s => s.SetProperty(w => w.Balance, w => w.Balance - amount));
if (debited == 0) return Problem("Insufficient balance", statusCode: 400);
```

"Take ₦X from my wallet, **only if** the balance is at least ₦X." One SQL statement; the database won't let two
of them both succeed if there's only enough money for one. Then, in the same transaction, add the matching
`LedgerEntry`.

---

## 8.5 The transaction PIN

Outgoing transfers need a 4-digit PIN:

- **Hash it**, like a password: `PasswordHasher<AppUser>` from Identity does the slow, salted hashing for you.
  Never store the PIN itself.
- **5 wrong attempts → lock transfers for 30 minutes** (`PinFailedAttempts` and `PinLockedUntil` columns on
  the wallet).
- **Require it for every outgoing transfer**, checked on the server.

---

## 8.6 Reconciliation: a daily check

Once a day, a background job compares **your ledger** with **Paystack's list of transactions** for the same
period. Every payment Paystack says succeeded should be in your ledger, with the same amount, and vice versa. Any
mismatch triggers an alert to you. It catches bugs, missed webhooks and fraud early.

---

## 8.7 Recipe: the order to build things in

1. **Tables** (8.1) and `GET /wallet` / `GET /wallet/transactions` (reading the ledger).
2. **Fund by card:** `POST /wallet/fund/card` initialises a Paystack transaction with a new unique reference and
   returns the `authorization_url`; the webhook (8.3) credits the wallet. Test with Paystack's test cards.
3. **Pay for an order from the wallet:** the atomic debit (8.4) into escrow; release on delivery PIN.
4. **Pay Online at checkout:** the same as funding, but the webhook marks the order `paid`.
5. **Transfers out:** banks list (cached), account name lookup, PIN (8.5), `POST /transfer`, then the
   `transfer.success` / `transfer.failed` webhooks finalise the ledger entry (refund it on failure).
6. **Virtual accounts** (needs Paystack approval).
7. **Reconciliation** job (8.6).

Store `Paystack:SecretKey` in user-secrets (the **test** key, starting `sk_test_`). Paystack needs to reach your
webhook from the internet, which your laptop isn't on; while developing, use a tunnelling tool (Paystack's docs
suggest options) or test the webhook by sending signed sample events yourself.

---

## 🔧 If it goes wrong

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Every webhook gets **401** | Signature mismatch | Use the **raw** body exactly as received; the right secret key for the mode (test vs live); lowercase hex |
| A payment credited twice | Missing idempotency check, or no unique index on `Reference` | Both 8.3 step 2 **and** the unique index |
| Balance doesn't match the ledger's sum | Balance changed outside the ledger transaction | Every balance change must happen in the same transaction as its `LedgerEntry` |
| Amount off by 100× | Naira/kobo mix-up | Convert only at the Paystack edge ([Stage 5 §5.2](11-stage-5-marketplace.md#52-money)) |

---

## ✅ Done when

In Paystack **test mode**:

- [ ] You can fund the wallet by card, and the balance only changes after the webhook.
- [ ] You can pay for an order from the wallet; the seller is paid only after the delivery PIN.
- [ ] You can send a transfer with the PIN; 5 wrong PINs lock transfers.
- [ ] Replaying the same webhook twice doesn't double-credit.
- [ ] A fake webhook with a wrong signature is rejected.
- [ ] The ledger always sums to the wallet balance.
- [ ] Someone experienced has reviewed the money code.
- [ ] Git commit.

**Check your understanding:** can you explain why a ledger is safer than a balance column; what a webhook is and
why it's the source of truth; how an HMAC signature proves who sent a message; and what idempotency means and why
payments need it?

---

**Next:** [Stage 9: Rewards, social login, 2FA →](15-stage-9-rewards-security.md)
