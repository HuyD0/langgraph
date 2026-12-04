# Starting someone on the platform deck

This page is for a lead, or a teammate, who brings someone into platform tickets: the requests a
platform team gets to add or change something in Databricks. It says how to hand over the platform
deck ("The platform, one ticket at a time") and what should follow it, so that the person ends up
able to make a real change.

It suits a new joiner. It suits someone who already works on these tickets just as well: they can
say where the deck differs from how your team works.

## What the deck is for

The deck shows how a change travels from one entry in a YAML file to something real in Databricks,
and what goes wrong on the way. It has three short chapters and an optional "Go deeper" at the end.
Its first card says how long the whole deck takes.

The deck's example team keeps YAML files in one repo, keeps the Terraform code that reads them in a
second repo, and runs that code with Spacelift. If your team works this way, the deck fits, and the
names are the main difference (see "A names table"). If it does not, the deck does not describe
your process.

The deck does two jobs:

1. **It is a primer.** The person goes through it before their first real task.
2. **It is a reference.** They keep it open while they work, to look things up: what a word means,
   what a line in a Terraform plan means, which repo a change goes in.

The third job is yours: **a real task to follow it.** Reading about a change is not the same as
making one.

## Where the deck is

The deck is one page of the Daily Drill app, a learning app with lessons and an AI tutor. Its
address is the app's address followed by `/deck.html`.

- **On your own computer** that is `http://localhost:8787/deck.html` while `uv run drill-server`
  is running ([SERVER.md](SERVER.md)). Only your computer can open that address, so use it to try
  the deck yourself, not to send.
- **If your team runs the app on Databricks**, send that app's address followed by `/deck.html`.
  That app stops itself after 30 minutes in which nobody asks it for anything, and reading the deck
  does not count, so a link opened later may not answer. Tell the person how to start the app, or
  who can start it for them ([DATABRICKS_APP.md](DATABRICKS_APP.md), "Sharing the platform deck").
  A tab that is already open keeps working.

## What you can and cannot see

**You see nothing from the deck.** The deck keeps a person's place and their answers in their own
browser, on that device. It sends nothing to the server, and the server records nothing when the
deck is opened. (The one request it makes to anywhere else is to Google, for its fonts.) So you
will know only what the person tells you. Say this when you hand it over: because nobody sees the
answers, the deck's questions are practice and not a test.

**The deck's last card links to the full app.** The link is called "Practise in Daily Drill".
What a person does in the app is a different matter from the deck.

**You can see a lot from the full app.** If your team uses the app with a shared database (these
docs call that team mode), managers with access can see, for each person: how far they have got,
the answers they got wrong and the hints they needed, their study list, every question they type to
the tutor, and a short weekly note the app writes about them ([DATABRICKS_APP.md](DATABRICKS_APP.md),
[INSIGHTS.md](INSIGHTS.md)). The app's own notice to learners names only their progress, their
study list and their questions. Tell them the rest yourself, before they open it.

## Before you hand it over

1. **Do it yourself first.** Go through all three chapters and answer the questions. You cannot
   review what you have not seen.
2. **Make it how your team starts.** Make the deck the normal first step for everyone who works on
   these tickets, and tell the whole team so.
3. **Set time aside.** An hour a week of practice time is enough. Let the person choose when.
4. **Choose a real task.** Pick one small real change in your own repos for the person to make
   when they have finished the deck. See "The real task" below.
5. **Fill in the names table.** The deck uses example names, and yours differ. See "A names
   table".

## What to send

Send it in writing, so the person can read it again. Change the words to fit your team.

> The platform deck shows how a change travels from a config file to Databricks, using an example
> set of repos: [link].
>
> You will see where it differs from how we work. Tell me, and I will write it down for the next
> person.
>
> - An hour a week is platform practice time. You choose when.
> - The deck has practice questions. They are for you. Your answers stay in your browser, you can
>   skip them, and I see only what you choose to show me.
> - You can stop anywhere and repeat anything. In the same browser, the deck's first card offers
>   to pick up where you stopped.
> - The link on the deck's last card, "Practise in Daily Drill", opens the full app, which is
>   separate from the deck. [Say what your team's managers can see there.]
> - When you have finished the deck, there is one real change to make in our repo: [where it is].
>   It goes through a pull request, the checks and a review.
> - Keep the deck open while you make that change. It is there to look things up.
> - The deck has no deadline. I would like the real change merged by [date]. If that date looks
>   wrong once you have started, tell me and we will move it.

Leave out how long the deck takes. The deck says so itself, and two numbers can disagree.

## A names table

The deck's example has its own names for the repos, the stacks and the branch. A short table of
"the deck's name, our name" saves the person from guessing. Keep it in your own repo, beside the
real task.

| In the deck | What it is | Your name |
|---|---|---|
| the config repo (`platform-config`) | YAML files that say what each environment should have | |
| the runbook repo (`databricks-runbook`) | The Terraform code that reads those files | |
| the module repo (`databricks-workspace-module`) | Building blocks the runbook code uses. Each has version numbers, and the code says which version it uses. | |
| the admin wrapper and the admin stack (both `spacelift-admin-wrapper`) | The repo, and the Spacelift stack that runs its code, that make the other stacks and hold their settings | |
| a team's `warehouses.yml` | The file a warehouse entry goes in | |
| the config check | The check that runs on a pull request to the config repo | |
| the service stack (`dev-databricks-service`) | The Spacelift stack that runs the runbook code for one environment | |
| the foundation stack (`dev-databricks-foundation`) | The Spacelift stack that makes one environment's workspace | |
| `dev` | The first environment a change reaches | |
| `main` | The branch the stacks run from | |

The deck can also show most of these names itself. The branch, the first environment, the repos
and the stacks are words in `deck/words.json`, and the build can make a page that uses yours
([deck/README.md](../deck/README.md), "Words"). Keep a file of your own names out of this public
repository. The table is still worth having for the names the build cannot change, such as the file
and the check.

## While they work through it

Ask about the deck. Ten minutes inside the one-to-one you already have is enough.

- "Where does the deck differ from how we work?"
- "Which part matched something you have seen on a real ticket?"
- "Is anything in the real task unclear that the deck should explain?"

Then act on what they say. A name that is wrong for your team goes in your names table. If the
deck itself is wrong, tell this repository's owner: the files in [`deck/`](../deck/README.md) are a
copy, and a change made in the copy is lost the next time it is copied in.

Some things undo the deck's work:

- **Watching someone do it, asking how the questions went, or quizzing them afterwards.** The
  questions are practice. Once someone reports on them, they are a test. The real task shows what
  was learned.
- **Comparing how fast people go.** People start from different tickets, so the pace says little.
- **Saying it is easy.** What is easy after a year on these tickets is new to someone on their
  first.

The deck has no schedule of its own. A gap between sittings costs nothing: in the same browser,
its first card offers to pick up at the step where the person stopped.

## The real task

A good first task:

- **Is real.** It is a change your team wants made.
- **Is small.** One entry, in the first environment, as in chapter 1.
- **Has something to follow.** A change like it that was made before, which the person can read
  beside their own.
- **Goes through normal review.** A pull request, the checks and a review, so the person practises
  the whole route.

When you review it:

- Name one specific thing that was done well. A named thing tells the person what to do again;
  "good work" does not.
- If something is wrong, point to where the answer is. Let the person fix it.

Then make the next task a little harder: the same change taken to the next environment, or a
change to the code as chapter 2 shows.

The deck has a list for that second kind of change: "Training: your first feature". It opens from
the deck's last card and from its Codex, the deck's list of tools and terms. It gives the steps of
chapter 2 done for real in the person's own `dev` environment, with a box to tick for each. The
ticks stay in their browser. Its name says "first", so say in your message which task comes first.
