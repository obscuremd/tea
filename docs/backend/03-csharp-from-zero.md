# Chapter 3: C# From Zero

**What this chapter gives you:** enough C# to read and write every piece of code in this guide. We start at
"what is a variable" and end at "dependency injection", one small idea at a time. Every idea comes with a
tiny program you can run yourself.

**Time:** one to two weeks at a relaxed pace. Don't rush it. Everything after this chapter is built from
these pieces, and an hour spent here saves a day of confusion later.

**How to use it:** type the examples yourself instead of copy-pasting. Typing makes you notice the details
(where the semicolons go, what's capitalised), and the details are where errors come from.

---

## Contents

1. [Set up a playground](#1-set-up-a-playground)
2. [Your first program](#2-your-first-program)
3. [Variables and types](#3-variables-and-types)
4. [Working with values](#4-working-with-values)
5. [Null: the "nothing here" value](#5-null)
6. [Making decisions](#6-making-decisions)
7. [Collections: lists, dictionaries, sets](#7-collections)
8. [Loops](#8-loops)
9. [Methods](#9-methods)
10. [Classes and objects](#10-classes-and-objects)
11. [Records](#11-records)
12. [Namespaces and `using`](#12-namespaces-and-using)
13. [`public`, `private` and `static`](#13-public-private-and-static)
14. [Inheritance](#14-inheritance)
15. [Interfaces](#15-interfaces)
16. [Generics: the `<T>` thing](#16-generics)
17. [Lambdas: the `=>` thing](#17-lambdas)
18. [LINQ: asking questions of lists](#18-linq)
19. [Exceptions: when things go wrong](#19-exceptions)
20. [async and await](#20-async-and-await)
21. [Attributes: the `[Square brackets]` thing](#21-attributes)
22. [Dependency injection](#22-dependency-injection)
23. [Extension methods](#23-extension-methods)
24. [Symbol cheat sheet](#24-symbol-cheat-sheet)
25. [Exercises](#25-exercises)

---

## 1. Set up a playground

You need the .NET SDK installed first. If `dotnet --version` doesn't print `10.something`, do
[Stage 0, step 1](04-stage-0-setup.md#step-1-install-the-net-sdk) now and come back.

Make a throwaway project to experiment in. Put it **outside** the C-Orb folder so you don't mix them up:

```bash
cd ~
```

```bash
dotnet new console -o Playground
```

```bash
cd Playground
```

```bash
code .
```

> 🧠 **Reading the code:** `dotnet new console` creates a new **console app**, a program that just prints
> text in the terminal. `-o Playground` puts it in a new folder called `Playground`. `code .` opens the
> current folder (`.`) in VS Code. (If `code` isn't found, open VS Code, press **⌘ Cmd + Shift + P**, type
> "shell command" and choose **Install 'code' command in PATH**.)

You'll see a file called `Program.cs`. That's where you'll type. To run your program:

```bash
dotnet run
```

`dotnet run` does two things: it **builds** your code (checks it for mistakes and converts it into a form the
computer can run quickly; this is also called **compiling**), then it **runs** it.

> ⚠️ **Watch out: where classes go.** In these playground files, plain statements like
> `Console.WriteLine(...)` go at the **top**, and definitions like `public class …` and `public record …`
> go at the **bottom**, after all the statements. If you put a class first, you'll get error `CS8803`.

---

## 2. Your first program

Replace everything in `Program.cs` with:

```csharp
Console.WriteLine("Hello, C-Orb!");
```

Run `dotnet run`. It prints `Hello, C-Orb!`.

**Reading the code:**

- `Console` is a ready-made helper for the terminal window.
- `.WriteLine(...)` asks it to write a line of text. The `.` means "the thing on the right, belonging to the
  thing on the left".
- `"Hello, C-Orb!"` is a **string**: a piece of text. Strings always go in **double quotes**.
- `;` ends the **statement**, like a full stop ends a sentence. Almost every line of C# that *does*
  something ends with `;`.

> ⚠️ **Watch out: C# is case-sensitive.** `console.writeline` is not the same as `Console.WriteLine`, and
> won't work. Capital letters matter everywhere.

### Comments

Anything after `//` on a line is a **comment**: a note for humans that the computer ignores.

```csharp
// This line is ignored.
Console.WriteLine("This line runs."); // and this part is ignored too
```

You'll also see `///` (three slashes) above classes and methods in this guide. That's a *documentation
comment*: the editor shows it when you hover over the name.

---

## 3. Variables and types

A **variable** is a labelled box that holds a value. You create one by giving it a **type** (what kind of
thing it holds), a **name**, and usually a starting value:

```csharp
int likes = 143_700;
string name = "C-Orb";
bool isVerified = true;

Console.WriteLine(name);
Console.WriteLine(likes);
Console.WriteLine(isVerified);
```

`int likes = 143_700;` reads as: "make a box called `likes` that holds a whole number, and put 143,700 in it".
(The `_` is just a visual separator for big numbers, like a comma. C# ignores it.)

### The types you'll use most

| Type | Holds | Example |
| --- | --- | --- |
| `int` | Whole numbers (up to about 2 billion) | `int likes = 42;` |
| `long` | Very large whole numbers | `long sizeBytes = 100_000_000;` |
| `double` | Numbers with decimals, for measurements and scores | `double score = 3.75;` |
| `decimal` | Numbers with decimals, **for money** | `decimal price = 2500.00m;` |
| `string` | Text | `string caption = "Sunday jollof";` |
| `bool` | `true` or `false` | `bool isVerified = false;` |
| `Guid` | A unique ID, like `0192a4b8-…` | `Guid id = Guid.NewGuid();` |
| `DateTimeOffset` | A moment in time, with its time zone | `DateTimeOffset now = DateTimeOffset.UtcNow;` |

> ⚠️ **Watch out: money is always `decimal`.** `double` stores numbers in a way that can't represent some
> decimals exactly, so `0.1 + 0.2` comes out as `0.30000000000000004`. For likes or scores, nobody cares.
> For someone's wallet, it's a disaster. The `m` after a number (`2500.00m`) tells C# "this is a decimal".

### `var`: let C# work out the type

Writing the type twice gets repetitive, so C# lets you write `var` when the type is obvious from the right
side:

```csharp
var likes = 42;          // C# sees 42 and knows it's an int
var name = "C-Orb";      // a string
```

The variable still has a fixed type; `var` just saves typing. You can't later put text into `likes`.

### Changing a variable

```csharp
var likes = 42;
likes = 43;              // no type this time: the box already exists
Console.WriteLine(likes); // 43
```

### Naming conventions

C# programmers follow these conventions. The computer doesn't enforce them, but every example (and every
library) uses them, so following them makes your code easy to read:

| Thing | Style | Example |
| --- | --- | --- |
| Local variables, parameters | `camelCase` (small first letter) | `likesCount`, `userId` |
| Types, methods, properties | `PascalCase` (capital first letter) | `PostDto`, `GetFeed`, `DisplayName` |
| Interfaces | `I` + PascalCase | `IEmailSender`, `IFileStorage` |
| Async methods | end in `Async` | `SendAsync`, `SaveChangesAsync` |

---

## 4. Working with values

### Arithmetic

```csharp
var a = 7;
var b = 2;
Console.WriteLine(a + b);   // 9
Console.WriteLine(a - b);   // 5
Console.WriteLine(a * b);   // 14
Console.WriteLine(a / b);   // 3   ← not 3.5!
Console.WriteLine(a % b);   // 1   (remainder after dividing)
Console.WriteLine(7.0 / 2); // 3.5
```

> ⚠️ **Watch out: dividing two `int`s throws away the decimals.** `7 / 2` is `3`. If you want `3.5`, at
> least one side must be a decimal number (`7.0 / 2`).

Shortcuts for changing a variable:

```csharp
var likes = 10;
likes = likes + 1;   // 11
likes += 1;          // 12: same thing, shorter
likes++;             // 13: add exactly one
likes--;             // 12: subtract one
```

### Strings

Joining text:

```csharp
var name = "Ada";
var greeting = "Hello, " + name + "!";
Console.WriteLine(greeting);
```

The nicer way is **string interpolation**: put a `$` before the opening quote, then put any value inside
`{ }`:

```csharp
var name = "C-Orb";
var likes = 143700;
Console.WriteLine($"{name} has {likes} likes");      // C-Orb has 143700 likes
Console.WriteLine($"{name} has {likes:N0} likes");   // C-Orb has 143,700 likes
```

`:N0` after a value is a **format**: "Number, with 0 decimal places", which adds thousands separators.

Useful things strings can do:

```csharp
var caption = "  Sunday Jollof  ";
Console.WriteLine(caption.Trim());              // "Sunday Jollof"  (spaces removed from both ends)
Console.WriteLine(caption.ToLower());           // "  sunday jollof  "
Console.WriteLine(caption.Length);              // 17  (number of characters)
Console.WriteLine(caption.Contains("Jollof"));  // True
Console.WriteLine(string.IsNullOrEmpty(""));    // True
```

---

## 5. Null

Sometimes a value is **missing**: a user without a bio, a post without a location. C# represents "nothing
here" with the special value **`null`**.

C-Orb has a safety feature switched on (called *nullable reference types*). It means **you must say in
advance whether something is allowed to be null**, by adding a `?` to the type:

```csharp
string name = "Ada";       // must always have a value
string? bio = null;        // the ? means "may be null"
```

If you try to put `null` into `name`, the editor warns you. This catches a whole family of bugs before your
code ever runs. (The most common crash in programming history is using something that turned out to be
null.)

### Checking for null

```csharp
string? bio = null;

if (bio is null)
    Console.WriteLine("No bio yet");

if (bio is not null)
    Console.WriteLine(bio.ToUpper());
```

### Null shortcuts

| Write | Means | Example |
| --- | --- | --- |
| `a ?? b` | "`a`, or if `a` is null, `b`" | `var shown = bio ?? "No bio yet";` |
| `a?.B` | "`a.B`, unless `a` is null, in which case just null" | `var len = bio?.Length;` (null if `bio` is null) |
| `a!` | "Trust me, `a` is not null here." Silences the warning. **Use sparingly**: if you're wrong, it crashes | `user.UserName!` |
| `= null!;` | "This will be filled in later, trust me" | Used on database links like `public AppUser Author { get; set; } = null!;` because EF Core fills them in |

### Warning CS8618

You'll sometimes see:

```text
warning CS8618: Non-nullable property 'Caption' must contain a non-null value when exiting constructor.
```

It means: "you said `Caption` can never be null, but you didn't give it a starting value, so it *starts* as
null." Fix it by giving it a starting value (`= "";`), marking it `required` (section 10), or making it
nullable (`string?`) if being missing is genuinely allowed.

---

## 6. Making decisions

### `if` / `else`

```csharp
var likes = 120;

if (likes > 100)
{
    Console.WriteLine("Popular!");
}
else if (likes > 10)
{
    Console.WriteLine("Doing fine");
}
else
{
    Console.WriteLine("Just getting started");
}
```

The part in `( )` is a **condition**: something that's either `true` or `false`. The code in `{ }` (a
**block**) runs only when the condition is true. If a block has only one line, the `{ }` are optional; this
guide sometimes leaves them out.

### Comparing things

| Operator | Means |
| --- | --- |
| `==` | is equal to (**two** equals signs; one `=` means "put a value in") |
| `!=` | is not equal to |
| `>` `<` `>=` `<=` | greater, less, greater-or-equal, less-or-equal |
| `&&` | AND: both must be true |
| `\|\|` | OR: at least one must be true |
| `!` | NOT: flips true and false |

```csharp
var isVerified = true;
var followers = 250;

if (isVerified && followers >= 200)
    Console.WriteLine("Can earn money");
```

### Choosing between values: `? :` and `switch`

For a quick either/or, use the **conditional operator** `condition ? ifTrue : ifFalse`:

```csharp
var label = likes == 1 ? "1 like" : $"{likes} likes";
```

For several options, use a **switch expression**:

```csharp
var status = "sold";
var label = status switch
{
    "sold" => "Sold",
    "pending" => "Pending",
    _ => "Mark as Sold",       // _ means "anything else"
};
Console.WriteLine(label);
```

Read it as: "look at `status`. If it's `"sold"`, the answer is `"Sold"`. If it's `"pending"`, `"Pending"`.
Otherwise, `"Mark as Sold"`."

---

## 7. Collections

Most of the time you deal with *many* things: many posts, many users. C# has several kinds of container.

### Lists: an ordered row of things

```csharp
List<string> tags = ["food", "lagos"];   // a list of strings, starting with two
tags.Add("jollof");                        // now three

Console.WriteLine(tags.Count);   // 3
Console.WriteLine(tags[0]);      // food     (positions start at 0, not 1!)
Console.WriteLine(tags[^1]);     // jollof   (^1 means "first from the end", i.e. the last)

tags.Remove("lagos");
Console.WriteLine(string.Join(", ", tags));  // food, jollof
```

- `List<string>` reads as "a list of strings". The `<string>` part says what's inside (section 16
  explains this).
- `["food", "lagos"]` is a **collection expression**: a quick way to write a list's starting contents.
  `[]` is an empty list.

> ⚠️ **Watch out: counting starts at zero.** The first item is `[0]`, the second is `[1]`. Asking for
> `tags[3]` in a three-item list crashes with `ArgumentOutOfRangeException`.

You'll also see **arrays** (`string[]`), which are like lists that can't grow:

```csharp
string[] allowed = ["image/jpeg", "image/png"];
```

### Dictionaries: look things up by a key

A dictionary is like a phone book: you look up a **key** and get its **value**.

```csharp
Dictionary<string, int> scores = new()
{
    ["food"] = 10,
    ["football"] = 3,
};

Console.WriteLine(scores["food"]);                    // 10
Console.WriteLine(scores.GetValueOrDefault("music")); // 0   (not there → the type's default, 0)
scores["music"] = 1;                                  // add or replace
Console.WriteLine(scores.ContainsKey("music"));       // True
```

`Dictionary<string, int>` reads as "a dictionary from strings to ints". Asking for a missing key with
`scores["nope"]` crashes; `GetValueOrDefault` doesn't.

### Sets: "is this in there?"

A `HashSet` holds unique items and answers "is X in here?" very fast:

```csharp
var following = new HashSet<string> { "ada", "tunde" };
Console.WriteLine(following.Contains("ada"));  // True
following.Add("ada");                          // already there: nothing changes
```

---

## 8. Loops

### `foreach`: do something for every item

```csharp
List<string> names = ["Ada", "Tunde", "Chioma"];

foreach (var name in names)
{
    Console.WriteLine($"Hello, {name}");
}
```

Read it as: "for each item in `names`, call it `name`, and run the block".

### `for`: count through numbers

```csharp
for (var i = 0; i < 3; i++)
{
    Console.WriteLine($"Post number {i}");
}
```

The three parts in `( )` are: **start** (`i = 0`), **keep going while** (`i < 3`), **after each round**
(`i++`). This prints 0, 1, 2.

### `while`: keep going until something changes

```csharp
var remaining = 3;
while (remaining > 0)
{
    Console.WriteLine($"{remaining}…");
    remaining--;
}
```

Inside any loop, `break` stops the loop early and `continue` skips to the next round.

---

## 9. Methods

A **method** is a named, reusable piece of code. (Other languages call it a *function*.) You've been using
them already: `WriteLine`, `Trim`, `Add`.

### Writing your own

```csharp
Console.WriteLine(LikesLabel(1));    // 1 like
Console.WriteLine(LikesLabel(42));   // 42 likes

static string LikesLabel(int count)
{
    if (count == 1)
        return "1 like";
    return $"{count} likes";
}
```

**Reading the code:**

- `static` you can ignore for now (section 13).
- `string` (before the name) is the **return type**: what kind of value the method gives back.
- `LikesLabel` is the **name**.
- `(int count)` is the **parameter list**: the inputs. This method takes one `int`, which it calls `count`.
- `return` hands a value back to whoever called it, and stops the method.
- When you **call** the method, `LikesLabel(42)`, the `42` you pass in is called an **argument**.

A method that doesn't give anything back has the return type **`void`**:

```csharp
static void SayHi(string name)
{
    Console.WriteLine($"Hi, {name}");
}
```

### Default values and named arguments

Parameters can have **default values**, used when the caller leaves them out:

```csharp
static string Search(string q, string type = "all") => $"Searching {type} for {q}";

Console.WriteLine(Search("jollof"));          // Searching all for jollof
Console.WriteLine(Search("jollof", "users"));  // Searching users for jollof
```

You can also **name** arguments when calling, which makes calls readable. You'll see this in the guide:

```csharp
return Problem("Unsupported file type", statusCode: 415);
```

### The `=>` shortcut for one-line methods

When a method is just one expression, you can write `=>` instead of `{ return …; }`. These two are identical:

```csharp
static int Double(int x) { return x * 2; }
static int Double2(int x) => x * 2;
```

This is called an **expression-bodied** method. The guide uses it a lot for short controller methods.

---

## 10. Classes and objects

So far you've used ready-made types like `int` and `string`. Now you'll make your own.

A **class** is a **blueprint**. It describes what something has (its **properties**) and what it can do
(its **methods**). An **object** is one actual thing built from the blueprint. "Post" is a class; *your*
post about jollof rice is an object.

```csharp
var post = new Post();
post.Caption = "Sunday jollof hits different";
post.LikesCount = 12;

Console.WriteLine($"{post.Caption} ({post.LikesCount} likes)");

public class Post
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Caption { get; set; } = "";
    public int LikesCount { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
```

**Reading the code:**

- `public class Post { … }` defines the blueprint. Everything inside the `{ }` belongs to it.
- `public string Caption { get; set; } = "";` is a **property**: a piece of data each post has. `{ get; set; }`
  means it can be read (*get*) and changed (*set*). `= "";` gives it a starting value (empty text).
- `public int LikesCount { get; set; }` has no starting value, so it gets the default for its type: `0`.
- `Guid.CreateVersion7()` makes a new unique ID whose first part is based on the current time, so IDs made
  later sort after IDs made earlier. That's handy for databases.
- `new Post()` **creates an object** from the blueprint.
- `post.Caption = …` sets a property on that particular object.

### Object initialisers

Setting properties one by one is wordy. You can set them as you create the object:

```csharp
var post = new Post { Caption = "Sunday jollof", LikesCount = 12 };
```

### `required`: you must set this

Add `required` to a property and C# won't let anyone create the object without setting it:

```csharp
public class PostMedia
{
    public required string Url { get; set; }
}

// var m = new PostMedia();                    ← error: Url must be set
var m = new PostMedia { Url = "https://…" };   // fine
```

### Methods on classes

Classes can have methods that work with their own data:

```csharp
public class Post
{
    public string Caption { get; set; } = "";
    public int LikesCount { get; set; }

    public void Like() => LikesCount++;
    public string Summary() => $"{Caption} ({LikesCount} likes)";
}
```

### Constructors and primary constructors

A **constructor** is a special method that runs when an object is created. Its job is to set the object up.
The guide mostly uses a short form called a **primary constructor**: parameters written right after the
class name.

```csharp
public class Greeter(string greeting)
{
    public string Greet(string name) => $"{greeting}, {name}!";
}

var g = new Greeter("Bawo");
Console.WriteLine(g.Greet("Ada"));    // Bawo, Ada!
```

`greeting` is passed in when the object is created and can be used anywhere inside the class. You'll see
this pattern **everywhere** in the server code, because it's how classes ask for the things they need:

```csharp
public class FeedController(AppDbContext db) : ControllerBase   // "to make me, give me a database"
```

(Section 22 explains who provides that database.)

### `new()` without the type name

When C# already knows the type from the left side, you can skip repeating it:

```csharp
Post post = new() { Caption = "Hi" };
```

---

## 11. Records

A **record** is a class designed for **carrying data**. You can write one in a single line:

```csharp
public record PostDto(Guid Id, string Caption, int LikesCount);
```

That one line gives you a type with three properties (`Id`, `Caption`, `LikesCount`), a constructor that
takes all three, a nice way to print it, and a few other conveniences.

```csharp
var a = new PostDto(Guid.Empty, "Hi", 3);
var b = new PostDto(Guid.Empty, "Hi", 3);

Console.WriteLine(a);        // PostDto { Id = 00000000-…, Caption = Hi, LikesCount = 3 }
Console.WriteLine(a == b);   // True: same data means equal
Console.WriteLine(a.Caption);

var c = a with { LikesCount = 4 };   // a copy with one thing changed
// a.LikesCount = 4;                  ← error: records like this can't be changed after creation

public record PostDto(Guid Id, string Caption, int LikesCount);
```

Two differences from classes:

1. **Records written this way can't be changed after they're created** (they're *immutable*). To "change"
   one, you make a modified copy with `with { … }`.
2. **Two records with the same data are equal.** Two class objects are only equal if they're literally the
   same object.

### Class or record?

The guide follows a simple rule:

| Use | For | Why |
| --- | --- | --- |
| **class** | **Entities**: things stored in the database (`Post`, `AppUser`) | They change over time (likes go up), and EF Core needs to modify them |
| **record** | **DTOs**: the exact shape of JSON going to or coming from the app (`PostDto`, `CreatePostRequest`) | They're a snapshot of data in transit. Short to write and they never change |

**DTO** stands for *Data Transfer Object*: the shape of the package you send across the wire.

---

## 12. Namespaces and `using`

A big program has thousands of types, and names clash: there might be a `Post` in your code and a different
`Post` in some library. **Namespaces** solve this, the way surnames do: there can be many Adas, but only one
Ada Obi.

```csharp
namespace COrb.Api.Features.Search;

public record TrendingTopicDto(string Id, string Title, string Subtitle, string? ThumbnailUrl);
```

The first line says: "everything in this file belongs to the namespace `COrb.Api.Features.Search`". The
type's full name is now `COrb.Api.Features.Search.TrendingTopicDto`.

By convention, **the namespace matches the folder**: a file in `src/COrb.Api/Features/Search/` uses
`namespace COrb.Api.Features.Search;`. C# doesn't force this, but following it means you can always find a
type's file from its namespace, and vice versa.

### `using`: "I'll be using things from this namespace"

Writing full names everywhere would be exhausting. A `using` line at the **top** of a file lets you use the
short names from that namespace:

```csharp
using Microsoft.AspNetCore.Mvc;          // now I can write ControllerBase, HttpGet, ApiController…
using Microsoft.EntityFrameworkCore;     // now I can write DbContext, ToListAsync…

namespace COrb.Api.Features.Feed;
```

Without the first line, `ControllerBase` gives error **`CS0246: The type or namespace name 'ControllerBase'
could not be found`**. That's the single most common beginner error, and now you know what it means: "I
don't know that name. Are you missing a `using`?"

> 💡 **Tip: let VS Code add `using` lines for you.** Click the red-underlined name, press
> **⌘ Cmd + .** (Command + full stop), and pick `using Something;`. If no `using` is offered, the package
> may not be installed, or the name is misspelled.

### Implicit usings

Some namespaces are used so often that .NET adds them to every file automatically (because
`<ImplicitUsings>enable</ImplicitUsings>` is in your project file). That's why `Console`, `List<T>`,
`Task`, LINQ's `Where` and a few others work without any `using`. For web projects this includes basics
like `System`, `System.Linq`, `System.Net.Http.Json` and `Microsoft.AspNetCore.Builder`. Anything else
needs a `using`.

---

## 13. `public`, `private` and `static`

### Who's allowed to see it?

| Word | Who can use it |
| --- | --- |
| `public` | Anyone |
| `private` | Only code inside the same class |
| `protected` | The same class, and classes that inherit from it (section 14) |
| `internal` | Anything in the same project |

```csharp
public class FeedController
{
    private static readonly string[] Allowed = ["image/jpeg", "image/png"]; // only this class needs it
    public void Upload() { /* … uses Allowed … */ }
}
```

Rule of thumb: make things `private` unless something outside genuinely needs them. Less visible means
fewer places that can break it.

### `static`: belongs to the blueprint, not to each object

Most properties belong to **each object**: every post has its own `Caption`. A **`static`** member belongs to
the **class itself**: there's only one, shared by everyone, and you use it through the class name.

```csharp
Guid.NewGuid();          // static: you don't need a Guid object to make a new one
Math.Max(3, 7);          // static: Math is just a toolbox of functions
DateTimeOffset.UtcNow;   // static: "now" doesn't belong to any particular date
```

A `static class` can *only* have static members. It's a toolbox, never an object.

### `const` and `readonly`

- `const` is a value fixed forever, known before the program runs: `private const long MaxVideoBytes = 100 * 1024 * 1024;`
- `readonly` means "set once, then never changed": `private static readonly string[] Allowed = [...];`

---

## 14. Inheritance

A class can **inherit** from another class with `:`. It gets everything the parent has, and adds its own.

You'll do this on day one:

```csharp
public class SearchController : ControllerBase
{
    // …
}
```

`ControllerBase` is a class from ASP.NET Core packed with useful abilities: `Ok(…)`, `NotFound()`,
`Problem(…)`, `NoContent()`, `Request`, `User`… By inheriting from it, your `SearchController` gets all of
them for free.

And in Stage 2:

```csharp
public class AppUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = "";
}
```

`IdentityUser` already has `Email`, `UserName`, `PasswordHash`, `PhoneNumber` and more. `AppUser` inherits
all of those and adds C-Orb's own fields (`DisplayName`, `AvatarUrl`, `Bio`…).

### `override` and `base`

A parent class can let children replace one of its methods. The child marks its version with `override`, and
can call the parent's version with `base.`:

```csharp
protected override void OnModelCreating(ModelBuilder b)
{
    base.OnModelCreating(b);   // first, do everything the parent normally does
    // …then add my own setup
}
```

---

## 15. Interfaces

An **interface** is a **promise**: a list of methods a class guarantees to have, without saying how they
work.

Think of a wall socket. The socket doesn't care whether you plug in a kettle or a phone charger, as long as
the plug has the right shape. An interface is the plug shape.

```csharp
IGreeter greeter = new LoudGreeter();
greeter.Greet("Ada");                   // HELLO, ADA!

greeter = new QuietGreeter();
greeter.Greet("Ada");                   // hi ada

public interface IGreeter
{
    void Greet(string name);            // the promise: "I can Greet"
}

public class LoudGreeter : IGreeter     // "I keep the IGreeter promise"
{
    public void Greet(string name) => Console.WriteLine($"HELLO, {name.ToUpper()}!");
}

public class QuietGreeter : IGreeter
{
    public void Greet(string name) => Console.WriteLine($"hi {name.ToLower()}");
}
```

Why it matters for C-Orb: in Stage 4 you'll have an `IFileStorage` interface with two versions,
`LocalFileStorage` (saves to your laptop's disk) and `R2FileStorage` (saves to Cloudflare). Your controllers
only ever talk to `IFileStorage`, so switching from one to the other is **a one-line change** in
`Program.cs`, with no changes anywhere else. That's the power of interfaces.

---

## 16. Generics

You've already seen `List<string>`, `Dictionary<string, int>`, `Task<string>`. The part in angle brackets
`< >` is a **type parameter**: it fills in a blank in a reusable type.

Think of a storage box with a label holder: `List<…>` is "a list of *something*", and you write on the label
what goes in it. `List<string>` is a list of strings; `List<Post>` is a list of posts. The same `List` code
works for any type.

You can write your own. C-Orb has this one, used for every paged result:

```csharp
public record Page<T>(IReadOnlyList<T> Items, string? NextCursor);
```

`T` is the blank. `Page<PostDto>` is "a page of posts"; `Page<Comment>` is "a page of comments". Both get
exactly the JSON shape the app expects: `{ "items": [...], "nextCursor": "..." }`.

Ones you'll see in this guide:

| Generic type | Read it as |
| --- | --- |
| `List<T>` | A list of T |
| `Task<T>` | "A T, eventually" (section 20) |
| `ActionResult<T>` | "A T, or an error response" |
| `DbSet<Post>` | The database table of posts |
| `IdentityUser<Guid>` | A user whose ID is a `Guid` |
| `ILogger<FeedService>` | A logger that labels its messages with "FeedService" |

---

## 17. Lambdas

A **lambda** is a tiny, unnamed method written inline with `=>`. You'll see them constantly.

```csharp
Func<int, int> twice = x => x * 2;
Console.WriteLine(twice(5));   // 10
```

Read `x => x * 2` as: **"given `x`, give back `x * 2`"**.

You rarely store lambdas in variables like that. Mostly you *hand them to other methods*, to say "here's
how to do your job":

```csharp
var popular = posts.Where(p => p.LikesCount > 100);
```

Read `p => p.LikesCount > 100` as **"for each post `p`: is its LikesCount over 100?"**. `Where` calls your
lambda once per post and keeps the ones where it answered `true`.

More shapes you'll meet:

```csharp
(a, b) => a + b                        // two inputs
() => Results.Ok(new { status = "ok" }) // no inputs
x => { var y = x * 2; return y + 1; }  // several lines: use { } and return
```

### Lambdas as "settings callbacks"

In `Program.cs` you'll see lambdas used to configure things:

```csharp
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));
```

Read it as: "Add a database context. When you set it up, you'll have an options object; call it `o`, and on
it, choose Postgres with this connection string." ASP.NET Core calls your lambda at the right moment, passing
in the options object. You just describe what to do with it.

---

## 18. LINQ

**LINQ** (*Language Integrated Query*, say "link") is a set of methods for asking questions of collections.
It reads almost like English once you know the words.

```csharp
List<PostDto> posts =
[
    new(1, "Jollof", 120, "food"),
    new(2, "Match day", 45, "football"),
    new(3, "Egusi", 300, "food"),
    new(4, "New beat", 8, "music"),
];

var popularFood = posts
    .Where(p => p.Topic == "food")          // keep only food posts
    .OrderByDescending(p => p.Likes)        // most liked first
    .Select(p => p.Caption)                 // keep just the caption
    .ToList();                              // run it and collect the results

Console.WriteLine(string.Join(", ", popularFood));   // Egusi, Jollof

public record PostDto(int Id, string Caption, int Likes, string Topic);
```

Each step takes the result of the step before. Think of it as an assembly line.

### The LINQ words you'll use

| Method | Does | Example |
| --- | --- | --- |
| `Where(x => …)` | Keep items where the test is true | `.Where(p => p.Likes > 100)` |
| `Select(x => …)` | Turn each item into something else | `.Select(p => p.Caption)` |
| `OrderBy` / `OrderByDescending` | Sort, smallest first / biggest first | `.OrderByDescending(p => p.CreatedAt)` |
| `Take(n)` / `Skip(n)` | First n items / everything after the first n | `.Take(10)` |
| `Any(x => …)` | Is there at least one that matches? (`true`/`false`) | `.Any(l => l.UserId == me)` |
| `All(x => …)` | Do all of them match? | `.All(m => m.Status == "ready")` |
| `Count()` | How many? | `.Count()` |
| `First()` / `FirstOrDefault()` | The first item / the first item, or `null` if none | `.FirstOrDefault(u => u.Email == email)` |
| `Single()` | The only item; crashes if there are zero or several | `.Single()` |
| `Sum(x => …)` | Add up a number from each item | `.Sum(p => p.Likes)` |
| `Distinct()` | Remove duplicates | `.Distinct()` |
| `ToList()` / `ToDictionary(…)` / `ToHashSet()` | Run the query and collect the results | `.ToList()` |

### LINQ and the database

Here's the magic part. In Stage 2, you'll write LINQ against **database tables**:

```csharp
var posts = await db.Posts
    .Where(p => p.AuthorId == me)
    .OrderByDescending(p => p.CreatedAt)
    .Take(10)
    .ToListAsync();
```

You write C#. EF Core **translates it into SQL** (the database's language) and runs it on the database. You
get the speed of the database without writing SQL.

> 🧠 **New idea: nothing happens until you collect.** `Where`, `Select`, `OrderBy` only **describe** the
> question, like writing a recipe. The cooking happens at `ToList()`, `ToListAsync()`, `First()`, `Count()`
> and friends. That's why you can build a query step by step (`query = query.Where(...)` in an `if`) and
> it's still sent to the database as one single question at the end.

---

## 19. Exceptions

When something goes wrong at run time (a missing file, a lost network connection, dividing by zero), C#
**throws an exception**. If nothing catches it, the program stops and prints the error. (In a web server,
just that one request fails, with status 500.)

```csharp
var text = "abc";
var number = int.Parse(text);   // FormatException: The input string 'abc' was not in a correct format.
```

You can **catch** exceptions you expect, and handle them:

```csharp
try
{
    var number = int.Parse("abc");
    Console.WriteLine(number);
}
catch (FormatException)
{
    Console.WriteLine("That's not a number");
}
finally
{
    Console.WriteLine("This always runs, error or not");
}
```

- `try { … }`: try this.
- `catch (SomeException) { … }`: if *that kind* of problem happens, do this instead of crashing.
- `finally { … }`: always run this afterwards (used for cleanup, like deleting temporary files).

You can throw your own with `throw new InvalidOperationException("Video too long");`.

> 💡 **Tip:** prefer methods that *don't* throw when failure is normal. `int.TryParse(text, out var number)`
> returns `true` or `false` instead of crashing. The guide uses `TryParse` for things like reading cursors.

---

## 20. async and await

Some operations take a while: asking the database something, calling Paystack, reading a big file. During
that wait, the computer could be doing other useful work, like answering another user's request.

Think of making breakfast. You put the kettle on (slow), then butter toast **while** it boils, then come back
when it clicks. You don't stand staring at the kettle.

```csharp
Console.WriteLine("Putting the kettle on…");
Task<string> tea = MakeTeaAsync();                 // start it, don't wait yet

Console.WriteLine("Buttering toast while the water boils…");

string cup = await tea;                            // now wait for it
Console.WriteLine(cup);

static async Task<string> MakeTeaAsync()
{
    await Task.Delay(2000);                        // pretend this takes 2 seconds
    return "Tea is ready ☕";
}
```

**Reading the code:**

- `Task<string>` means "**a string, eventually**". It's a ticket you can redeem later.
- `async` marks a method that contains `await`.
- `await` means "**pause here until this is done, and let the computer do other work in the meantime**".
  When the result arrives, the method carries on from that line.
- By convention, methods that return a `Task` end in `Async`: `SaveChangesAsync`, `ToListAsync`.
- A method that returns nothing, asynchronously, returns plain `Task` (the async version of `void`).

In the server, almost every method that touches the database looks like this:

```csharp
[HttpGet("feed")]
public async Task<Page<PostDto>> GetFeed()
{
    var rows = await db.Posts.Take(10).ToListAsync();
    // …
}
```

While your method waits for the database, the server uses that time to handle other people's requests.
That's how one small server can serve many users at once.

> ⚠️ **Watch out: three async rules.**
> 1. If you call an `…Async` method, `await` it. Forgetting `await` means you get the *ticket* (a `Task`),
>    not the *tea*, and the work may not have finished.
> 2. If a method uses `await`, mark it `async` and make it return `Task` or `Task<T>`.
> 3. Never use `.Result` or `.Wait()` to force a task to finish. It can freeze your server. Use `await`.

You'll also see `ValueTask<T>` (a lighter version of `Task<T>`, used the same way) and `CancellationToken`
(a way of saying "never mind, stop", for example when the user closes the app mid-request).

---

## 21. Attributes

An **attribute** is a label in `[square brackets]` stuck on a class, method or parameter. It doesn't do
anything by itself. It's a note that **some framework reads** and acts on.

```csharp
[ApiController]
[Route("api/v1")]
public class SearchController : ControllerBase
{
    [HttpGet("trending")]
    public List<TrendingTopicDto> Trending() => [ /* … */ ];
}
```

Think of sticky notes on folders in an office. The note "URGENT: send to accounts" doesn't move the folder,
but the person sorting the post reads it and acts accordingly. Here, ASP.NET Core is the person sorting the
post:

- `[ApiController]`: "this class handles API requests; apply the usual API conventions" (like
  automatically rejecting bad input with a 400).
- `[Route("api/v1")]`: "every URL in this class starts with `/api/v1`".
- `[HttpGet("trending")]`: "this method handles `GET` requests to `…/trending`". Combined with the route:
  `GET /api/v1/trending`.

Attributes you'll meet later:

| Attribute | Means |
| --- | --- |
| `[HttpGet]`, `[HttpPost]`, `[HttpPut]`, `[HttpPatch]`, `[HttpDelete]` | Which HTTP method and path this method handles |
| `[Authorize]` / `[AllowAnonymous]` | "Must be logged in" / "anyone may call this" (Stage 3) |
| `[RequestSizeLimit(15_000_000)]` | "Reject requests bigger than 15 MB" |
| `[FromServices]` | "Fill this parameter using dependency injection" (section 22) |
| `[EnableRateLimiting("auth")]` | "Apply the 'auth' speed limit" (Stage 3) |
| `[Fact]` | "This method is an automated test" (xUnit) |

Attributes can take values in `( )`, and you can combine several in one pair of brackets:
`[HttpGet("topics"), AllowAnonymous]`.

---

## 22. Dependency injection

This is the idea beginners find most mysterious, so let's take it slowly.

### The problem

Your classes need other things to do their job. A `FeedController` needs a database connection. A
`TokenService` needs the app's settings. An `OtpService` needs an email sender and a logger.

One way would be for each class to build what it needs itself:

```csharp
public class OtpService
{
    private readonly ResendEmailSender email = new ResendEmailSender(new HttpClient(), /* settings? */);
    // …
}
```

That gets messy fast. Every class has to know *how* to build everything it uses, including that thing's own
needs, and their needs. And you can't swap the real email sender for a fake one in tests.

### The solution: ask, don't build

With **dependency injection (DI)**, a class simply **lists what it needs in its constructor**:

```csharp
public class OtpService(AppDbContext db, IEmailSender email, ILogger<OtpService> log)
{
    // use db, email and log here
}
```

…and something else, called the **DI container**, builds those things and hands them over.

> 🧠 **New idea: the restaurant manager.** A chef doesn't build their own oven, hire their own suppliers and
> install the gas line. They show up and say "I need an oven, a knife set, and today's vegetables". The
> **manager** makes sure those are there. In ASP.NET Core, the manager is the DI container, and you tell it
> what's available in `Program.cs`.

### Step 1: register ("here's what's available")

In `Program.cs`, before `builder.Build()`, you tell the container what it can provide:

```csharp
builder.Services.AddControllers();                         // controllers
builder.Services.AddDbContext<AppDbContext>(o => …);       // the database context
builder.Services.AddScoped<TokenService>();                // "you can make TokenServices"
builder.Services.AddHttpClient<IEmailSender, ResendEmailSender>(); // "when someone asks for an IEmailSender, give them a ResendEmailSender"
```

That last line is where interfaces shine: classes ask for the *promise* (`IEmailSender`), and `Program.cs`
decides which *real class* keeps it. Change one line, and everything that sends email switches over.

### Step 2: ask ("here's what I need")

Any class that the container creates can ask for registered things in its constructor. Controllers are
created by the container for every request, so they can ask:

```csharp
public class FeedController(AppDbContext db) : ControllerBase
```

When a request for `/api/v1/feed` arrives, ASP.NET Core sees that `FeedController` needs an `AppDbContext`,
gets one from the container, creates the controller with it, and calls your method. You never write
`new FeedController(...)` yourself.

### Lifetimes: how long does a thing live?

When you register something, you say how long each one should last:

| Lifetime | Register with | One per… | Restaurant version | Used for |
| --- | --- | --- | --- | --- |
| **Singleton** | `AddSingleton<T>()` | whole app, for as long as it runs | The building's water supply: one, shared by everyone | Things with no per-user data that are expensive to make: queues, caches |
| **Scoped** | `AddScoped<T>()` | request | A fresh order pad for each table, thrown away when they leave | **The database context**, and services that use it |
| **Transient** | `AddTransient<T>()` | time it's asked for | Paper napkins: a new one every time | Small, cheap, stateless helpers |

> ⚠️ **Watch out: a singleton must not hold a scoped thing.** A singleton lives forever; a scoped thing is
> supposed to be thrown away after one request. If a singleton keeps one, it ends up using a database
> connection that should have been closed. When a long-lived class (like a background worker) needs the
> database, it asks for an `IServiceScopeFactory` and creates a short-lived scope each time. You'll see
> exactly this in Stages 3.5 and 4.5.

### If you forget to register something

You'll get an error like this as soon as the request comes in:

```text
InvalidOperationException: Unable to resolve service for type 'COrb.Api.Features.Auth.TokenService'
while attempting to activate 'COrb.Api.Features.Auth.AuthController'.
```

Translation: "`AuthController` asked for a `TokenService`, but nobody registered one." Fix: add
`builder.Services.AddScoped<TokenService>();` in `Program.cs`.

---

## 23. Extension methods

An **extension method** lets you add a method to a type you didn't write, as if it had always been there.

```csharp
Console.WriteLine("jollof rice".Shout());   // JOLLOF RICE!

public static class StringExtensions
{
    public static string Shout(this string text) => text.ToUpper() + "!";
}
```

The secret is the word **`this`** before the first parameter. It means "this method can be called *on* a
string, as if it belonged to strings". Extension methods must live in a `static class`.

In Stage 3 you'll write one that adds `GetUserId()` to the logged-in user, so controllers can just write
`User.GetUserId()`. In fact, all of LINQ (`Where`, `Select`…) is extension methods.

---

## 24. Symbol cheat sheet

Come back to this table whenever a line of code looks like hieroglyphics:

| Symbol | Name | Means | Example |
| --- | --- | --- | --- |
| `;` | semicolon | End of a statement | `var x = 1;` |
| `{ }` | braces | A block of code, or a class's contents | `if (x) { … }` |
| `( )` | parentheses | Method inputs, or a condition | `Add(post)` |
| `[ ]` | square brackets | A list, an index (`list[0]`), or an attribute | `[HttpGet]` |
| `< >` | angle brackets | Generic type parameter | `List<Post>` |
| `.` | dot | "Belonging to" | `post.Caption` |
| `=` | assign | Put a value in | `x = 5` |
| `==` | equals | Compare | `if (x == 5)` |
| `=>` | arrow | Lambda ("given…, give back…"), or a one-line method | `p => p.Likes` |
| `$"…{x}…"` | interpolated string | Text with values inside | `$"Hi {name}"` |
| `?` after a type | nullable | May be null | `string?` |
| `??` | null-coalescing | "Or, if null…" | `bio ?? ""` |
| `?.` | null-conditional | "…unless it's null" | `user?.Email` |
| `!` after a value | null-forgiving | "Trust me, not null" | `user.UserName!` |
| `!` before a value | not | Flip true/false | `!isVerified` |
| `&&` / `\|\|` | and / or | Combine conditions | `a && b` |
| `^1` | index from end | Last item | `items[^1]` |
| `_` | discard | "Anything else" / "don't care" | `_ => "Other"` |
| `:` in a class line | inherits / implements | Parent class or interface | `class A : B` |
| `m` after a number | decimal | Money number | `2500m` |
| `_` inside a number | separator | Easier to read | `15_000_000` |
| `//` | comment | Ignored by C# | `// note` |
| `is null` / `is not null` | null check | Safer null comparison | `if (x is null)` |
| `out var x` | out variable | A method fills in `x` for you | `int.TryParse(s, out var n)` |

---

## 25. Exercises

Do these in your Playground project. Try each before looking at the answer.

**1. Variables.** Make variables for a product: its title (text), price in naira (money), stock count (whole
number), and whether it's on sale (yes/no). Print a line like `Ankara dress: ₦12,500.00 (3 left)`.

<details>
<summary>Answer</summary>

```csharp
var title = "Ankara dress";
var price = 12500m;
var stock = 3;
var onSale = false;
Console.WriteLine($"{title}: ₦{price:N2} ({stock} left)");
```

</details>

**2. Decisions.** Write a method `string StockLabel(int stock)` that returns `"Out of stock"` for 0,
`"Only N left"` for 1 to 5, and `"In stock"` otherwise.

<details>
<summary>Answer</summary>

```csharp
Console.WriteLine(StockLabel(0));
Console.WriteLine(StockLabel(3));
Console.WriteLine(StockLabel(40));

static string StockLabel(int stock)
{
    if (stock == 0) return "Out of stock";
    if (stock <= 5) return $"Only {stock} left";
    return "In stock";
}
```

</details>

**3. Classes.** Create a class `Product` with `Title` (required), `Price` and `Stock`. Give it a method
`bool CanBuy(int quantity)` that's true when there's enough stock. Create two products and test it.

<details>
<summary>Answer</summary>

```csharp
var dress = new Product { Title = "Ankara dress", Price = 12500m, Stock = 3 };
Console.WriteLine(dress.CanBuy(2));  // True
Console.WriteLine(dress.CanBuy(5));  // False

public class Product
{
    public required string Title { get; set; }
    public decimal Price { get; set; }
    public int Stock { get; set; }

    public bool CanBuy(int quantity) => quantity > 0 && quantity <= Stock;
}
```

</details>

**4. Records.** Make a record `ProductDto(string Title, decimal Price)`. Create two with the same values and
check they're equal. Then make a copy with a different price using `with`.

<details>
<summary>Answer</summary>

```csharp
var a = new ProductDto("Ankara dress", 12500m);
var b = new ProductDto("Ankara dress", 12500m);
Console.WriteLine(a == b);                       // True
var cheaper = a with { Price = 10000m };
Console.WriteLine(cheaper);

public record ProductDto(string Title, decimal Price);
```

</details>

**5. LINQ.** Given a list of `ProductDto`s, print the titles of products under ₦20,000, cheapest first.

<details>
<summary>Answer</summary>

```csharp
List<ProductDto> products =
[
    new("Ankara dress", 12500m),
    new("Sneakers", 45000m),
    new("Head wrap", 3500m),
];

var cheap = products
    .Where(p => p.Price < 20000m)
    .OrderBy(p => p.Price)
    .Select(p => p.Title)
    .ToList();

Console.WriteLine(string.Join(", ", cheap));   // Head wrap, Ankara dress

public record ProductDto(string Title, decimal Price);
```

</details>

**6. Dictionaries.** Count how many times each word appears in `"jollof rice and jollof beans"`.
(Hint: `text.Split(' ')` turns a string into an array of words.)

<details>
<summary>Answer</summary>

```csharp
var counts = new Dictionary<string, int>();
foreach (var word in "jollof rice and jollof beans".Split(' '))
    counts[word] = counts.GetValueOrDefault(word) + 1;

foreach (var (word, count) in counts)
    Console.WriteLine($"{word}: {count}");
```

</details>

**7. Interfaces.** Create an interface `IPriceFormatter` with `string Format(decimal amount)`, and two classes:
`NairaFormatter` (`₦12,500.00`) and `KoboFormatter` (`1250000 kobo`). Write code that works with either.

<details>
<summary>Answer</summary>

```csharp
IPriceFormatter f = new NairaFormatter();
Console.WriteLine(f.Format(12500m));
f = new KoboFormatter();
Console.WriteLine(f.Format(12500m));

public interface IPriceFormatter { string Format(decimal amount); }
public class NairaFormatter : IPriceFormatter { public string Format(decimal amount) => $"₦{amount:N2}"; }
public class KoboFormatter : IPriceFormatter { public string Format(decimal amount) => $"{(long)(amount * 100)} kobo"; }
```

`(long)(…)` is a **cast**: "convert this value to a `long`" (dropping any leftover decimals).

</details>

**8. async.** Write an `async` method `Task<int> CountLikesAsync()` that waits one second (`await Task.Delay(1000)`)
and returns 42. Call it and print the result.

<details>
<summary>Answer</summary>

```csharp
var likes = await CountLikesAsync();
Console.WriteLine(likes);

static async Task<int> CountLikesAsync()
{
    await Task.Delay(1000);
    return 42;
}
```

</details>

### Can you explain these?

Before Stage 1, you should be able to explain each of these in a sentence or two, in your own words:

- `class` vs `record`, and when C-Orb uses each
- what `namespace` and `using` are for
- what `List<T>` is
- what `async` and `await` do
- what an attribute like `[HttpGet("trending")]` is
- what dependency injection is, and what "scoped" means

If one feels shaky, reread that section. It's completely normal for DI and async to take a couple of reads.

---

**Next:** [Stage 0: Set up your machine →](04-stage-0-setup.md)
