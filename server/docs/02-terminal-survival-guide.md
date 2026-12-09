# Chapter 2: Terminal Survival Guide

**What this chapter gives you:** the confidence to type commands, move around your folders, and, most
importantly, **understand what the computer says back**, especially when it's an error. Most of the
problems beginners get stuck on aren't C# problems at all. They're terminal problems: "command not found",
"wrong folder", "it didn't pick up my change". This chapter fixes those for good.

**Time:** one or two evenings, with the exercises.

---

## 1. What the terminal is

The **terminal** is a window where you control your computer by typing instead of clicking. You type a
**command**, press **Return**, the computer does it and prints a result, then waits for the next command.

Why bother, when clicking is easier? Because developer tools (`dotnet`, `npm`, `git`, `psql`) are built to
be used this way. A command is also *exact* and *repeatable*: you can copy it from this guide, paste it,
and get the same result as everyone else.

The program inside the window that reads your commands is called the **shell**. On a modern Mac it's
**zsh** (say "zee-shell"). You'll see that name in error messages, like `zsh: command not found`.

### Opening a terminal

Either of these works:

- **The Terminal app:** press **⌘ Cmd + Space**, type `Terminal`, press **Return**.
- **Inside VS Code:** menu **View → Terminal**, or press **Ctrl + `** (the backtick key, left of `1`). This
  terminal opens in your project folder, which is handy.

> 💡 **Tip: keep three terminal tabs open while building.** Press **⌘ Cmd + T** for a new tab.
> **Tab 1** runs your C# server, **Tab 2** runs the Expo app, **Tab 3** is for everything else (database
> commands, installing things). Servers keep running and take over their tab, so you need spare tabs.

---

## 2. The prompt: where you are and who you are

When the terminal is waiting for you, it shows a **prompt**. Yours looks like this:

```text
verbenalogic@Verbenalogics-MacBook-Pro COrb.Api %
└────┬─────┘ └──────────┬────────────┘ └──┬───┘ │
   user            computer name        folder  "ready, type here"
```

The most useful part is the **folder name** (`COrb.Api`). It tells you *where you are*, and many commands
only work in the right folder. The `%` just means "I'm ready". **Don't type the `%`** when copying commands.

---

## 3. Anatomy of a command

Commands are made of words separated by spaces. Take one you'll use a lot:

```bash
dotnet ef migrations add Initial
```

| Word | Role | Meaning |
| --- | --- | --- |
| `dotnet` | **program** | Run the .NET tool |
| `ef` | **subcommand** | …its Entity Framework part |
| `migrations add` | **subcommand** | …and add a migration |
| `Initial` | **argument** | …called "Initial" |

And another:

```bash
dotnet run --urls http://0.0.0.0:5080
```

`--urls` is an **option** (also called a **flag**). Options start with `-` or `--` and change *how* a
command behaves. Here, `--urls` says which address the server should listen on, and the word after it is the
option's value.

> 💡 **Tip: every tool explains itself.** Add `--help` to almost any command to see what it accepts:
> `dotnet --help`, `dotnet ef --help`, `dotnet ef migrations add --help`.

---

## 4. Folders and paths

Your files live in **folders** (also called *directories*) inside other folders, like boxes inside boxes.
A **path** is the route to a file or folder, with `/` between each step:

```text
/Users/verbenalogic/c-orb/server/src/COrb.Api/Program.cs
```

### Moving around

| Command | Means | Example |
| --- | --- | --- |
| `pwd` | **P**rint **w**orking **d**irectory: "where am I?" | prints `/Users/verbenalogic/c-orb` |
| `ls` | **L**i**s**t what's in this folder | `ls` |
| `ls -la` | List *everything*, including hidden files (names starting with `.`), with details | `ls -la` |
| `cd <folder>` | **C**hange **d**irectory: go into a folder | `cd server` |
| `cd ..` | Go up one level, to the folder that contains this one | `cd ..` |
| `cd ~` or just `cd` | Go to your home folder | `cd ~` |
| `cd -` | Go back to the folder you were just in | `cd -` |
| `mkdir <name>` | **M**a**k**e a new **dir**ectory | `mkdir Features` |
| `open .` | Open this folder in Finder | `open .` |
| `cat <file>` | Print a file's contents | `cat appsettings.json` |

### Special path shortcuts

| Shortcut | Means |
| --- | --- |
| `~` | Your home folder (`/Users/verbenalogic`) |
| `.` | This folder |
| `..` | The folder above this one |
| `/` at the start | Start from the very top of the disk (an **absolute** path) |
| no `/` at the start | Start from where you are now (a **relative** path) |

So, if you're in `/Users/verbenalogic/c-orb`:

- `cd server/src/COrb.Api` (relative) and
- `cd ~/c-orb/server/src/COrb.Api` (works from anywhere) and
- `cd /Users/verbenalogic/c-orb/server/src/COrb.Api` (absolute)

all take you to the same place.

> 💡 **Tip: let Tab type for you.** Type the first few letters of a folder name and press **Tab**; the shell
> completes it. `cd ser` + **Tab** becomes `cd server/`. Press **Tab** twice to see all options. This also
> prevents typos.

> ⚠️ **Watch out: spaces in paths.** The shell splits words on spaces, so a folder called
> `Application Support` must be wrapped in quotes: `cd "Library/Application Support"`.

### Where should I be?

Here's the project layout and which folder each kind of command expects:

```text
c-orb/                          ← the repository ("repo") root
├── client/                     ← the phone app: run npm commands here (npx expo start)
├── web/                        ← the website (npm run dev)
├── api/                        ← the Express API the app uses for now (npm run dev)
└── server/                     ← your C# backend: run solution-wide commands here (dotnet test, dotnet build)
    ├── COrb.slnx
    ├── docs/                   ← this guide
    ├── src/COrb.Api/           ← run most API commands here (dotnet run, dotnet ef, dotnet add package,
    │                              dotnet user-secrets)
    └── tests/COrb.Api.Tests/
```

When a command says "file not found" or "couldn't find a project to run", **check the folder first**: look
at your prompt or run `pwd`.

---

## 5. Commands that never finish

Most commands do their job and give you the prompt back. A few start something that **keeps running**:

- `dotnet run` (your server, waiting for requests)
- `npm run web` (the Expo app, waiting for you to edit files)

While one of these is running, that terminal tab is busy. You won't see the `%` prompt, and anything you
type goes to the running program, not the shell.

**To stop it, press Ctrl + C** (the Control key, not Command). You'll get the prompt back.

> ⚠️ **Watch out: changes don't apply to a running server.** When you change C# code, stop the server with
> **Ctrl + C** and start it again with `dotnet run`. (Or use `dotnet watch`, which restarts automatically
> when you save.) Same for Expo and `.env.local`.

---

## Reading error messages

This is the most important section in this chapter. Error messages look scary, but they follow patterns,
and once you know the patterns they usually tell you exactly what's wrong.

### The golden rule: find the first real complaint

Programs often print a lot of text when something fails. Don't try to read all of it. Look for:

1. **The first line that says `error`** (or `fail`, `Exception`, `not found`).
2. **The message right after it.** That's the actual complaint, in English.

Everything else is usually supporting detail.

### Pattern 1: "command not found"

```text
zsh: command not found: psql
```

The shell looked for a program called `psql` and couldn't find one. There are only three possible reasons:

1. **It isn't installed.** Install it.
2. **It's installed, but in a folder the shell doesn't search.** Fix your PATH (see [The PATH](#the-path)
   below).
3. **It was installed after this terminal tab was opened.** Open a new tab.

A variation you'll meet with .NET:

```text
Could not execute because the specified command or file was not found.
  * You intended to execute a .NET program, but dotnet-ef does not exist.
```

Here `dotnet` itself was found, but it looked for a helper program called `dotnet-ef` and didn't find it.
Same three reasons, same fixes. ([Stage 0](04-stage-0-setup.md) installs `dotnet-ef`.)

### Pattern 2: C# compiler errors

When you build or run C# code with a mistake in it, you get lines like this:

```text
/Users/verbenalogic/c-orb/server/src/COrb.Api/Features/Feed/FeedController.cs(42,13): error CS1061: 'Post' does not contain a definition for 'CommentsCount' [...]
```

Take it apart:

| Piece | Meaning |
| --- | --- |
| `…/FeedController.cs` | **Which file** |
| `(42,13)` | **Line 42, character 13**. Go straight there |
| `error` | It's an error (must fix). `warning` means "this is suspicious" (should fix, but it still runs) |
| `CS1061` | The error's code number. Search the web for it to find explanations |
| `'Post' does not contain…` | **The actual problem, in English** |

The build prints a summary at the end (`Build FAILED`, `3 Error(s)`). The real errors are **above** the
summary. Scroll up to the first one and fix it first; later errors are often caused by earlier ones.

The C# errors you'll see most as a beginner:

| Code | Says | Usually means |
| --- | --- | --- |
| `CS0246` | The type or namespace name 'X' could not be found | You're missing a `using` line at the top of the file, or a package isn't installed, or there's a typo in the name. In VS Code, click the name, press **⌘ Cmd + .** and choose the suggested `using …` fix |
| `CS1061` | 'X' does not contain a definition for 'Y' | The property or method name doesn't exist on that thing. Usually a spelling difference (`CommentCount` vs `CommentsCount`) |
| `CS0103` | The name 'X' does not exist in the current context | You're using a variable that hasn't been declared, or it's declared somewhere else |
| `CS1002` | ; expected | A missing semicolon at the end of a statement |
| `CS1513` | } expected | A `{` without a matching `}` |
| `CS8618` | Non-nullable property 'X' must contain a non-null value | A warning about `null`. Chapter 3 explains it |

### Pattern 3: .NET exceptions (stack traces)

When your code is *running* and something goes wrong, .NET prints an **exception** with a **stack trace**.
Here's a real one from this project:

```text
System.ArgumentException: Couldn't set postgresql://neondb_owner:…@ep-…-pooler…/neondb?sslmode (Parameter '…')
 ---> System.Collections.Generic.KeyNotFoundException: The given key was not present in the dictionary.
   at Npgsql.NpgsqlConnectionStringBuilder.GeneratedActions(…)
   at Npgsql.NpgsqlConnectionStringBuilder.set_Item(String keyword, Object value)
   --- End of inner exception stack trace ---
   at Npgsql.NpgsqlConnectionStringBuilder..ctor(String connectionString)
   at Npgsql.NpgsqlConnection..ctor(String connectionString)
   … 15 more lines …
```

How to read it:

1. **The first line** is the exception's *type* (`ArgumentException`) and *message* ("Couldn't set
   postgresql://…?sslmode").
2. **Lines starting with `--->`** are *inner* exceptions: the deeper cause. Here: "The given key was not
   present in the dictionary".
3. **Lines starting with `at`** are the *stack trace*: the path through the code that led to the crash, most
   recent first. **Skip these**, except for any line that mentions **your own code** (`COrb.Api…`). Those
   point at the file and line in your project where things went wrong.
4. Look at **where** it happened: `NpgsqlConnectionStringBuilder`, the part of the database library that
   *reads connection strings*.

Put together: "while reading the connection string, it tried to find a setting called `postgresql://…?sslmode`
and no such setting exists." That's the clue that the connection string was written in the wrong
format. (The fix is in [Stage 2](06-stage-2-database-and-feed.md#connection-strings).)

### Pattern 4: logs that look like errors but aren't

Sometimes tools print `fail:` lines while working, then carry on and finish with `Done.`:

```text
fail: Microsoft.EntityFrameworkCore.Database.Command[20102]
      Failed executing DbCommand … FROM "__EFMigrationsHistory" …
Removing migration '20261019110212_Initial'.
Done.
```

**Read to the end.** If the last line says `Done.` or `Build succeeded.`, the command worked. Here the tool
was checking something in the database, found nothing there (which was fine), and carried on.

---

## The PATH

When you type a command like `psql`, how does the shell find the program? It looks through a **list of
folders**, in order, and runs the first file called `psql` that it finds. That list is called the
**PATH**.

See yours, one folder per line:

```bash
echo $PATH | tr ':' '\n'
```

> 🧠 **Reading the code:** `echo $PATH` prints the PATH, which is one long line of folders separated by `:`.
> The `|` ("pipe") sends that output into the next command. `tr ':' '\n'` **tr**anslates every `:` into a
> new line. You don't need to remember this; just keep it handy.

Ask where a command lives:

```bash
which dotnet
```

If `which` prints a path, the command is found. If it prints `dotnet not found`, it isn't on your PATH.

### Adding a folder to your PATH

Some installers put programs in folders that aren't on the PATH yet. For example, .NET tools go into
`~/.dotnet/tools` and Homebrew's `libpq` (which contains `psql`) goes into `/opt/homebrew/opt/libpq/bin`.

You add a folder to the PATH by adding a line to a file called **`~/.zprofile`**, which zsh reads **once,
every time a new terminal opens**:

```bash
echo 'export PATH="$PATH:$HOME/.dotnet/tools"' >> ~/.zprofile
```

> 🧠 **Reading the code:**
> - `echo '…'` prints the text between the quotes.
> - `>> ~/.zprofile` **appends** that text to the end of `~/.zprofile` instead of printing it. (One `>`
>   would *replace* the whole file. Be careful with that.)
> - The text itself, `export PATH="$PATH:$HOME/.dotnet/tools"`, means "the PATH is now: the old PATH, plus
>   the `.dotnet/tools` folder in my home folder".

Then **open a new terminal tab**. Or, to reload the file in the current tab:

```bash
source ~/.zprofile
```

> ⚠️ **Watch out: the file is only read when a terminal opens.** Running `echo … >> ~/.zprofile` changes
> the *file*, not your current tab. That's why "I added it to my PATH and it still says command not found"
> is so common. Open a new tab.

> ⚠️ **Watch out: use `$HOME`, not `~`, inside PATH lines.** zsh doesn't expand `~` when it's stored inside
> the PATH, so `PATH="$PATH:~/.dotnet/tools"` quietly doesn't work. `$HOME` always does.

> ⚠️ **Watch out: run the `echo` line only once.** Each run adds another copy. Check the file with
> `cat ~/.zprofile`, and remove duplicates in a text editor with `open -e ~/.zprofile`.

---

## 6. Environment variables

The PATH is one example of an **environment variable**: a named setting that programs can read. By
convention their names are in CAPITALS.

```bash
echo $HOME
```

prints your home folder. You'll meet a few more:

| Variable | Used for |
| --- | --- |
| `PATH` | Where the shell looks for programs |
| `HOME` | Your home folder |
| `ASPNETCORE_ENVIRONMENT` | Tells your server whether it's in `Development` or `Production` |
| `ConnectionStrings__Default` | In production (Stage 10), how the server finds the database. The `__` (two underscores) stands for `:` |

The `client/.env.local` file is a list of environment variables for Expo, written in a file instead of
typed into the terminal.

---

## 7. Three kinds of "install"

You'll install things in three different ways. They're easy to mix up:

| Command | Installs | Where it goes | Example |
| --- | --- | --- | --- |
| `brew install <name>` | A **program for your Mac** | `/opt/homebrew/…` | `brew install libpq` (gives you `psql`) |
| `dotnet tool install --global <name>` | A **command-line tool for .NET** | `~/.dotnet/tools` | `dotnet tool install --global dotnet-ef` (gives you `dotnet ef`) |
| `dotnet add package <name>` | A **library for one project**: ready-made code your C# can use | Recorded in that project's `.csproj` file and downloaded by .NET | `dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL` |

(The app side has a fourth, `npm install`, which works like `dotnet add package` but for JavaScript.)

The key difference: `brew` and `dotnet tool` give you **commands to type**. `dotnet add package` gives your
**code** new abilities, and has to be run inside the project folder.

---

## 8. Quotes and special characters

The shell treats some characters specially:

| Character | Shell meaning |
| --- | --- |
| space | Separates words |
| `;` | "End of this command, start another" |
| `&` | "Run this in the background" |
| `?` `*` | Filename wildcards |
| `$` | "Insert this variable's value" |
| `#` | Comment: ignore the rest of the line |
| `!` | History shortcuts (zsh) |

Database connection strings are full of these. This would go badly wrong:

```text
dotnet ef database update --connection Host=…;Database=neondb;Password=…       ← DON'T
```

The shell sees the first `;` and thinks the command ended there. **Always wrap such values in quotes:**

```bash
dotnet ef database update --connection "Host=…;Database=neondb;Username=…;Password=…;SSL Mode=Require"
```

- **Double quotes `"…"`** protect spaces, `;`, `&` and `?`, but still replace `$NAME` with a variable's
  value.
- **Single quotes `'…'`** protect *everything*. If your password contains `$` or `!`, use single quotes.

---

## 9. Secrets and your shell history

The shell remembers everything you type (press **↑** to see previous commands). It saves that history in a
file, `~/.zsh_history`. So if you type a password as part of a command, **it's saved on your disk in plain
text**.

Good habits:

- Prefer commands that **ask** for the password instead of taking it in the command. For example, `psql`
  asks for it if you leave it out of the address.
- **Never paste passwords, keys or connection strings into chat messages, screenshots, GitHub issues or
  shared documents.** Remove them from error messages before asking for help.
- **If a password leaks anyway, change it** (Neon, Paystack and others all have a "reset" button). Once it's
  changed, the leaked copy is useless, and you don't need to hunt down every place it appeared.

---

## 10. Handy keys

| Keys | Does |
| --- | --- |
| **↑** / **↓** | Scroll through previous commands. Great for re-running something |
| **Tab** | Complete a file or folder name |
| **Ctrl + C** | Stop the running command |
| **Ctrl + R** | Search your command history: start typing part of an old command |
| **Ctrl + A** / **Ctrl + E** | Jump to the start / end of the line |
| **Ctrl + U** | Delete the whole line you're typing |
| **⌘ Cmd + K** | Clear the screen (or type `clear`) |
| **⌘ Cmd + T** | New tab |

---

## Practice

Do these before moving on. They take ten minutes and will save you hours.

1. Open a terminal. Run `pwd`. Where are you?
2. Go to the C-Orb repo with `cd ~/c-orb`, then `ls`. Can you see `client`, `docs` and `server`?
3. Go into `server/src/COrb.Api` using **Tab** to complete each folder name. Check your prompt shows
   `COrb.Api`.
4. Go back up to `c-orb` using `..` (how many levels up is it?).
5. Run `which dotnet` and `which psql`. Which are found? If one isn't, which of the three reasons applies?
6. Run `echo $PATH | tr ':' '\n'`. Is `/opt/homebrew/opt/libpq/bin` in the list? Is `.dotnet/tools`?
7. Run `dotnet --help` and skim it. Find the line that describes `run`.

<details>
<summary>Answers</summary>

1. Usually your home folder, `/Users/<your name>`, unless you opened the terminal inside VS Code.
2. Yes (plus `README.md`).
3. `cd server/src/COrb.Api` (type `cd ser`, **Tab**, `sr`, **Tab**, `CO`, **Tab**).
4. Three: `cd ../../..` (COrb.Api → src → server → c-orb).
5. Depends on your machine. If `dotnet` isn't found, revisit [Stage 0](04-stage-0-setup.md). If `psql`
   isn't found but `ls /opt/homebrew/opt/libpq/bin` shows a `psql` file, it's the PATH: see
   [The PATH](#the-path).
6. If not, add them as shown in [The PATH](#the-path), then open a new tab and check again.
7. `run`: "Build and run a .NET project output."

</details>

---

**Next:** [Chapter 3: C# from zero →](03-csharp-from-zero.md)
