# Stage 0: Set Up Your Machine

**Goal:** install every tool you'll need, create your free database, and check each one works. ★

**Before this stage:** read [Chapter 2: Terminal survival guide](02-terminal-survival-guide.md). You'll be
typing commands from the very first step.

**Time:** one evening for the installs. Then work through [Chapter 3: C# from zero](03-csharp-from-zero.md)
using the tools you've just installed (one to two weeks).

> 💡 **How this stage works:** each step says **what** the tool is, **why** you need it, **how** to install
> it, and **how to check** it worked. Don't move to the next step until the check passes. A tool that's
> "probably installed" causes confusing errors three stages later.

---

## Step 1: Install the .NET SDK

**What it is:** the **.NET SDK** (*Software Development Kit*) is the toolbox for C#. It contains the
**compiler** (which checks your code and turns it into something the computer can run), the **runtime**
(which runs it), and the `dotnet` command you'll type all day.

**Install it:**

1. Go to <https://dot.net/download>.
2. Choose **.NET 10** and the **macOS** installer. Your Mac has an Apple chip (M1/M2/M3…), so pick
   **Arm64**. (Not sure? Apple menu → About This Mac. "Chip: Apple M…" means Arm64; "Processor: Intel"
   means x64.)
3. Open the downloaded `.pkg` file and click through the installer.

**Check it worked.** Open a **new** terminal tab (one opened *after* installing) and run:

```bash
dotnet --version
```

✅ It prints something like `10.0.402`. The first number must be **10**.

🔧 **If it goes wrong:**

| You see | Do this |
| --- | --- |
| `zsh: command not found: dotnet` | Open a brand-new terminal tab and try again. The installer adds `dotnet` to your PATH, but only new tabs see it |
| Still not found in a new tab | Run `ls /usr/local/share/dotnet/dotnet`. If the file exists, the installer didn't update your PATH: add `export PATH="$PATH:/usr/local/share/dotnet"` to `~/.zprofile` ([how](02-terminal-survival-guide.md#the-path)) |
| A version starting with 8 or 9 | You have an older SDK. Install .NET 10 as above; several versions can live side by side. `dotnet --list-sdks` shows them all |

---

## Step 2: Install VS Code and the C# Dev Kit

**What it is:** **VS Code** is a free code editor. The **C# Dev Kit** extension teaches it C#, which turns
it from a text editor into an assistant that:

- **underlines mistakes in red as you type**, before you even run anything;
- **suggests completions** (type `post.` and it lists everything a post has);
- **shows documentation** when you hover over a name;
- **offers quick fixes** (**⌘ Cmd + .**), like adding a missing `using` line;
- **jumps to definitions** (**F12** on a name opens the file where it's defined).

**Install it:**

1. Download VS Code from <https://code.visualstudio.com> and drag it into Applications.
2. Open VS Code. Click the **Extensions** icon in the left bar (four little squares), search for
   **C# Dev Kit**, and install the one published by **Microsoft**.
3. Add the `code` command to your terminal: press **⌘ Cmd + Shift + P**, type `shell command`, choose
   **Shell Command: Install 'code' command in PATH**.

**Check it worked:**

```bash
code --version
```

✅ It prints a version number. Then try `code ~/c-orb` to open the whole C-Orb project.

> 💡 **Alternative:** JetBrains **Rider** is another excellent C# editor, free for non-commercial use. This
> guide assumes VS Code, but everything works in Rider too.

---

## Step 3: Git and GitHub

**What it is:** **Git** is a *version control* system. Think of it as unlimited "save points" for your whole
project. Each save point is called a **commit**. If you break something badly, you can look at exactly what
changed since the last commit, or go back to it. **GitHub** is a website that stores a copy of your project
online: a backup, and later (Stage 10) the trigger for automatic tests and deployment.

**Check it's installed:**

```bash
git --version
```

✅ It prints a version. (If your Mac offers to install "command line developer tools", accept; that
includes Git.)

### Make the C-Orb folder a Git repository

Right now the C-Orb folder isn't tracked by Git, so there's no history and no undo. Fix that before writing
any server code:

```bash
cd ~/c-orb
```

```bash
git init
```

That creates a hidden `.git` folder where the history will live.

Next, tell Git which files it should **never** save. .NET creates two folders of build output, `bin/` and
`obj/`, which are rebuilt every time and shouldn't be in history. .NET can write a ready-made ignore file for
you:

```bash
cd server
```

```bash
dotnet new gitignore
```

That creates `server/.gitignore`. (The `client/` folder already has its own `.gitignore`, which keeps out
`node_modules/` and your `.env.local`.)

Now make your first save point:

```bash
cd ~/c-orb
```

```bash
git status
```

`git status` lists the files Git is about to start tracking. **Read the list before continuing.** You should
see things like `client/`, `web/`, `api/` and `server/`, and you should **not** see any `bin/`, `obj/`,
`node_modules/` or `.env.local`. If they're listed, the ignore files aren't working; stop and fix that
first.

```bash
git add .
```

```bash
git commit -m "Start of the C-Orb backend"
```

> 🧠 **Reading the code:** `git add .` puts every changed file (except ignored ones) into the next save
> point. `git commit -m "…"` creates the save point with a short message describing it. Make a commit
> every time something works. Small, frequent commits make it easy to find what broke.

> ⚠️ **Watch out: never commit secrets.** Passwords and connection strings go in **user-secrets** (Stage 2),
> never in `appsettings.json` or any other file inside the repo. Once something is committed and pushed to
> GitHub, assume the whole world can read it.

Pushing to GitHub is optional for now. When you're ready, create an empty **private** repository on
<https://github.com> and follow the "push an existing repository" instructions it shows you.

---

## Step 4: Create your free database on Neon

**What it is:** **Neon** runs PostgreSQL databases for you in the cloud. The free plan is plenty while you
build. You won't use it until Stage 2, but setting it up now means you're ready.

**Set it up:**

1. Sign up at <https://neon.com>.
2. Create a **project** called `c-orb`. For **region**, pick the one closest to your users. For Nigeria
   that's usually **AWS Europe (Frankfurt)**. A region further away still works; requests just take a little
   longer.
3. Neon creates a database called `neondb` and a user (a *role*) called `neondb_owner` for you.

### Find your connection details

On your project's dashboard, click **Connect**. You'll see a **connection string**: one line of text that
tells a program where your database is and how to log in. Notice two things on that screen:

- **Connection pooling** (a switch). When it's **on**, the address contains `-pooler`
  (`ep-something-pooler.…neon.tech`). This is the **pooled** connection, which your server will use for
  everyday requests. When it's **off**, you get the **direct** connection (no `-pooler`), which you'll use
  when changing the shape of the database (migrations, Stage 2).
- **The format.** Neon shows the address in a format most tools understand,
  `postgresql://user:password@host/database?sslmode=require`. **.NET uses a different format**, which
  Stage 2 shows you how to write.

Don't copy the connection string anywhere yet. Stage 2 shows you the safe place for it.

> ⚠️ **Watch out: the connection string contains your password.** Treat it like a bank PIN. Don't paste it
> into chats, screenshots, documents or code files. If it leaks, go to **Roles** in the Neon dashboard and
> **reset the password**; the leaked one stops working immediately.

> 💡 **Tip: make a `dev` branch.** In Neon, a **branch** is an instant, free copy of your database. Go to
> **Branches → New branch**, call it `dev`, and use *its* connection string while learning. If you make a
> mess, delete the branch and make a fresh one. Your `main` branch stays clean for the real app later.

---

## Step 5: Install the EF Core command-line tool (`dotnet-ef`)

**What it is:** in Stage 2 you'll use **EF Core** to create and update your database tables from C# code.
That needs a command, `dotnet ef`, which **isn't part of the SDK**. It's a separate .NET *global tool* that
you install once.

```bash
dotnet tool install --global dotnet-ef --version 10.*
```

> 🧠 **Reading the code:** `dotnet tool install` installs a .NET tool. `--global` makes it available in
> every folder (not just one project). `--version 10.*` asks for the newest version 10, to match the .NET 10
> packages your project uses.

.NET tools are installed into the folder `~/.dotnet/tools`, and on a Mac with zsh that folder is often
**not** on your PATH. Add it:

```bash
echo 'export PATH="$PATH:$HOME/.dotnet/tools"' >> ~/.zprofile
```

Then **open a new terminal tab** and check:

```bash
dotnet ef --version
```

✅ It prints `Entity Framework Core .NET Command-line Tools 10.x.x`.

🔧 **If it goes wrong:**

| You see | Meaning | Do this |
| --- | --- | --- |
| `Could not execute because the specified command or file was not found… dotnet-ef does not exist` | The tool isn't installed, or isn't on your PATH | Run `dotnet tool list --global`. If `dotnet-ef` isn't listed, install it. If it *is* listed, it's the PATH: check `~/.zprofile` has the line above and open a **new** tab |
| `Tool 'dotnet-ef' is already installed` | It's installed; nothing to do | If `dotnet ef` still isn't found, it's the PATH (see above) |
| Version 8.x or 9.x | Older tool | `dotnet tool update --global dotnet-ef --version 10.*` |

---

## Step 6: Install `psql`, a way to look inside your database

**What it is:** `psql` is the official PostgreSQL command-line program. It lets you connect to your Neon
database and look around: list the tables, see what's in them, and (carefully) delete things. You'll use it
in Stage 2 to check that your tables were created.

You install it with **Homebrew**, the standard way to install developer programs on a Mac. Check you have
Homebrew:

```bash
brew --version
```

(If that says command not found, install Homebrew from <https://brew.sh> first. It's one command; follow
the instructions it prints at the end.)

Then install the PostgreSQL client tools, which come in a package called `libpq`:

```bash
brew install libpq
```

Homebrew deliberately **doesn't** put `libpq`'s programs on your PATH (in case you later install a full
PostgreSQL server, which has its own copy). So add the folder yourself:

```bash
echo 'export PATH="/opt/homebrew/opt/libpq/bin:$PATH"' >> ~/.zprofile
```

Open a **new terminal tab** and check:

```bash
psql --version
```

✅ It prints `psql (PostgreSQL) 18.x` or similar.

🔧 **If it goes wrong:** `zsh: command not found: psql` right after the steps above almost always means you're
still in the **old** tab. Open a new one (or run `source ~/.zprofile`). If a new tab still can't find it,
run `ls /opt/homebrew/opt/libpq/bin/psql` to confirm it was installed, and `cat ~/.zprofile` to confirm the
PATH line is there exactly once.

---

## Step 7: Node.js, for running the app

The C-Orb app (in `client/`) runs on **Node.js**. You've probably already got it if you've run the app.
Check:

```bash
node --version
```

✅ It prints `v20` or higher. If not, install the **LTS** version from <https://nodejs.org>.

Then install the app's own libraries, once:

```bash
cd ~/c-orb/client
```

```bash
npm install
```

And make sure it runs in your browser:

```bash
npm run web
```

✅ A browser tab opens showing the C-Orb app, using fake data. Press **Ctrl + C** in the terminal to stop it.

---

## Step 8 (later): Docker Desktop

**What it is:** **Docker** packs a program and everything it needs into a sealed box (a *container*) that
runs the same way on any computer. You'll use it in Stage 10 to put your server on the internet, and
optionally for tests that start a temporary database.

**You can skip this until Stage 10.** When you get there, install Docker Desktop from
<https://www.docker.com/products/docker-desktop/>.

---

## Step 9: Ways to test your API

You'll want to send requests to your server and see what comes back. You'll have three ways:

| Tool | What it is | When to use it |
| --- | --- | --- |
| **Scalar** | A web page your server builds automatically (you'll add it in Stage 1). Lists every endpoint with a **Send** button | Most of the time |
| **`curl`** | A command that sends a request and prints the reply. Already on your Mac | Quick checks from the terminal: `curl http://localhost:5080/health` |
| **Your browser** | Just type the URL | Any `GET` request (but not `POST`, `PUT` or `DELETE`) |

Nothing to install now.

---

## ✅ Done when

Run each of these in a **new** terminal tab. Every one should print a version, not an error:

```bash
dotnet --version
```

```bash
code --version
```

```bash
git --version
```

```bash
dotnet ef --version
```

```bash
psql --version
```

```bash
node --version
```

And also:

- [ ] `~/c-orb` is a Git repository with at least one commit (`git log` shows it).
- [ ] You have a Neon project, and you know where to find both the **pooled** and **direct** connection
      details (but haven't pasted them anywhere).
- [ ] You've worked through [Chapter 3: C# from zero](03-csharp-from-zero.md), including the exercises, and
      can explain `class` vs `record`, `async`/`await`, and what `List<T>` is.

---

**Next:** [Stage 1: Hello API →](05-stage-1-hello-api.md)
