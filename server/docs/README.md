# Build the C-Orb Backend: Start Here

Welcome. This guide teaches you to build the server behind the C-Orb app, one small step at a time,
**starting from zero**. You don't need to have written a line of code before. Every new word is explained
the first time it shows up, every command says what it does and what you should see, and every stage ends
with a clear "✅ Done when" checklist so you always know whether you've finished.

> **The promise of this guide:** if you follow the chapters in order and do each step before moving on,
> you will never be asked to use an idea that hasn't been explained yet. If that ever happens, it's the
> guide's fault, not yours. Look the word up in the [Glossary](reference/glossary.md).

---

## What you're building

C-Orb is a social app: a feed of posts, short videos, chat, a marketplace and a wallet. The **app** part
(the screens you tap on a phone) is already built. Right now it shows **fake data** that lives inside the
app itself.

Your job is to build the **backend**: the program that runs on a computer somewhere, stores everyone's
real posts, messages and money, and answers the app's questions ("give me the newest posts", "log this
person in").

You'll build it in **stages**. After each stage you flip one switch in the app and that part of the app
stops using fake data and starts talking to *your* server. You'll see your own work appear on screen
every few weeks, which keeps it fun.

---

## How this guide is organised

### Part 1: Foundations (read these first)

| Chapter | What you'll learn | Time |
| --- | --- | --- |
| [1. The big picture](01-the-big-picture.md) | What an app, a server, a database and an API are, and how a tap on the screen becomes data on your screen | 1 evening |
| [2. Terminal survival guide](02-terminal-survival-guide.md) | How to type commands, move between folders, read error messages, and fix "command not found" | 1–2 evenings |
| [3. C# from zero](03-csharp-from-zero.md) | The programming language you'll use: variables, classes, records, namespaces, attributes, async, LINQ, dependency injection | 1–2 weeks |

### Part 2: Building it, stage by stage

★ = how hard it is. Times assume about 10 hours a week.

| Stage | Chapter | You build | ★ |
| --- | --- | --- | --- |
| 0 | [Set up your machine](04-stage-0-setup.md) | Install the tools, create a free database | ★ |
| 1 | [Hello API](05-stage-1-hello-api.md) | Your first server, answering the Search screen | ★ |
| 2 | [Database + the feed](06-stage-2-database-and-feed.md) | Real posts stored in a real database | ★★ |
| 3 | [Accounts & login](07-stage-3-accounts-and-login.md) | Sign up, log in, stay logged in, reset password | ★★★ |
| 3.5 | [Topics & the "For You" feed](08-stage-3.5-for-you-feed.md) | A simple recommendation system | ★★★ |
| 4 | [Social features](09-stage-4-social.md) | Comments, follows, profiles, notifications, stories, search | ★★★ |
| 4.5 | [Shorts (short videos)](10-stage-4.5-shorts.md) | Video uploads and processing | ★★★★ |
| 5 | [Marketplace](11-stage-5-marketplace.md) | Products, cart, orders, reviews | ★★★ |
| 6 | [Real-time chat](12-stage-6-realtime-chat.md) | Messages that appear instantly | ★★★★ |
| 7 | [Caching & speed](13-stage-7-caching.md) | Making everything faster | ★★★ |
| 8 | [Wallet & payments](14-stage-8-wallet-payments.md) | Real money with Paystack | ★★★★★ |
| 9 | [Rewards, social login, 2FA](15-stage-9-rewards-security.md) | Points, Google/Apple login, background jobs | ★★★★ |
| 10 | [Ship it](16-stage-10-ship-it.md) | Put your server on the internet | ★★★ |
| 11 | [Scaling up](17-stage-11-scaling.md) | What to add when millions of people show up | ★★★★★ |

### Part 3: Reference (look things up whenever you need to)

| Page | Use it when… |
| --- | --- |
| [Troubleshooting](reference/troubleshooting.md) | Something broke. Real error messages and how to fix them |
| [Glossary](reference/glossary.md) | You meet a word you don't know |
| [API contract](reference/api-contract.md) | You need to know exactly what URL the app calls and what it expects back |
| [Database schema](reference/database-schema.md) | You want to see every table and column in one place |
| [Security checklist](reference/security-checklist.md) | Before you launch, and whenever you touch logins or money |
| [Costs & learning resources](reference/costs-and-resources.md) | You want to know what's free, what costs money later, and where to learn more |

---

## How to read this guide

### Code blocks come in two kinds

**1. Commands you type in the terminal.** They look like this and are labelled `bash`:

```bash
dotnet --version
```

Type (or paste) it, then press **Return**. Unless the guide says otherwise, type one command, wait for it to
finish, check what it printed, and only then type the next one.

**2. Code you put in a file.** These are labelled with the language (`csharp`, `json`, `ts`) and the guide
always tells you **which file** and **where in the file** the code goes:

```csharp
Console.WriteLine("Hello");
```

### Placeholders look like `<this>`

When you see something in angle brackets, like `<your password>` or `ep-xxx`, **replace the whole thing,
brackets included**, with your own value. For example, `Password=<your password>` becomes
`Password=hunter2`, not `Password=<hunter2>`.

> ⚠️ **A real mistake people make:** copying `ep-xxx.us-east-1.aws.neon.tech` exactly as written. `ep-xxx` is
> a placeholder for *your* database's address, which you'll find in the Neon dashboard.

### Boxes you'll see

| Box | Meaning |
| --- | --- |
| 🧠 **New idea** | A concept explained in plain words, usually with an everyday comparison |
| 💡 **Tip** | Something that saves you time |
| ⚠️ **Watch out** | A common mistake. Read these carefully |
| 🔧 **If it goes wrong** | The error you might see and what to do about it |
| ✅ **Done when** | The checklist that tells you the stage is finished |

### "Reading the code" sections

After most code blocks there's a **Reading the code** section that walks through it line by line. Don't
skip it. Copying code you don't understand works until the first error, and then you're stuck. Reading
it line by line is how you learn to fix things yourself.

---

## Golden rules

1. **Go in order.** Each chapter builds on the one before it.
2. **One step at a time.** Run one command, check the result, then move on. When something breaks, you'll
   know exactly which step broke it.
3. **Read the error message.** It almost always says what's wrong, even when it looks scary. The
   [terminal survival guide](02-terminal-survival-guide.md#reading-error-messages) shows you how.
4. **Never share passwords or keys.** Not in chat messages, not in screenshots, not in files you commit to
   Git. If you accidentally paste one somewhere, **change it straight away** (the guide shows how).
5. **Being confused is normal.** Professional developers spend a lot of their day confused. The skill isn't
   "never being stuck"; it's knowing how to get unstuck. This guide teaches that too.

## When you get stuck

1. Read the error message from the top. What's the *first* thing it complains about?
2. Look it up in [Troubleshooting](reference/troubleshooting.md).
3. Look up any unfamiliar word in the [Glossary](reference/glossary.md).
4. Ask for help with **the exact command you ran and the exact error you got**, but **delete any password,
   key or connection string from it first.**

---

**Ready?** Start with [Chapter 1: The big picture →](01-the-big-picture.md)

If you've already started building, jump straight to the stage you're on. The chapters say what they
expect you to have done before.
