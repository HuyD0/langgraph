# Working with coding agents

A note for a team that builds with an AI coding agent (Claude Code, GitHub Copilot's agent and the
like): juniors who think their value is typing code, and leads who aren't strong coders themselves.
It says what the job becomes when the agent writes most of the lines, and what the research says so
far. The Daily Drill module **Working with coding agents** teaches the same ideas as six practice
lessons. [MAINTENANCE.md](MAINTENANCE.md) has the day-to-day checklists for this app.

**The short version.** You are paid for the outcome, not the lines. That means:

1. owning the problem;
2. judging the plan;
3. proving the result;
4. deciding what ships;
5. running what you shipped.

Code is one of your tools. Learn it as far as your judgement needs, starting with whatever breaks.

## What the research says (so far)

| Finding | Source |
|---|---|
| Experienced open-source developers took **19% longer** with AI tools, on large open-source projects they had worked on for years. They had expected to be about 24% faster, and afterwards still believed they had been about 20% faster. (16 developers, 246 tasks, early-2025 tools. METR now marks this result out of date; a [February 2026 follow-up](https://metr.org/blog/2026-02-24-uplift-update/) suggests a speed-up but calls its own data unreliable. The gap between feeling and measurement is the lasting point.) | [METR, July 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/) |
| Mostly junior engineers learning a new library with AI help scored **about 50% on a quiz afterwards, against 67%** without it, with the biggest gap on debugging questions. They weren't significantly faster. Those who also asked the AI to explain scored higher; those who handed the job over scored lowest (small groups, and the authors don't claim cause). | [Anthropic, January 2026](https://www.anthropic.com/research/AI-assistance-coding-skills) |
| Across about 400,000 Claude Code sessions, the better a person understood the task's domain, the more often the session succeeded (judged from the transcript, sometimes backed by tests or commits). Working in software or not made only a few points' difference. (An early, observational study: a link, not proof.) | [Anthropic, June 2026](https://www.anthropic.com/research/claude-code-expertise) |
| People with an AI assistant wrote **less secure** code than people without one, and were **more confident** it was secure. (47 people, mostly students, a 2022 model.) | [Perry et al., CCS 2023](https://arxiv.org/abs/2211.03622) |
| The more knowledge workers trusted AI, the less critical thinking they reported. Their effort shifted to checking, combining and looking after the AI's output. (A survey of 319 people, so a correlation.) | [Microsoft Research and Carnegie Mellon, CHI 2025](https://www.microsoft.com/en-us/research/publication/the-impact-of-generative-ai-on-critical-thinking-self-reported-reductions-in-cognitive-effort-and-confidence-effects-from-a-survey-of-knowledge-workers/) |
| Across 80 coding tasks and more than 100 models, the AI chose the insecure option in **45%** of the tests. Newer, bigger models did no better. (A security vendor's own test.) | [Veracode, 2025](https://www.veracode.com/resource/2025-genai-code-security-report) |
| AI **amplifies** how a team already works, good or bad. Adopting it still goes with less stable delivery. It names seven practices that go with bigger gains, including working in small batches, strong version control, and a clear, well-communicated stance on AI use. (A survey of nearly 5,000 people.) | [DORA, 2025](https://dora.dev/dora-report-2025/); [the seven practices](https://cloud.google.com/blog/products/ai-machine-learning/introducing-doras-inaugural-ai-capabilities-model) |
| Copy-pasted code has risen and refactoring has fallen since AI assistants arrived. (A vendor's own data, so treat it as a signal, not proof.) | [GitClear, 2025](https://www.gitclear.com/ai_assistant_code_quality_2025_research) |
| In a small study (19 students), programmers paired with an AI assistant accepted its suggestions with less critical checking than those paired with a person. | [Saarland University, 2025](https://www.uni-saarland.de/en/news/software-entwicklern-ki-assistenten-40568.html) |

Most of these are single studies with clear limits: small groups, one kind of task, links rather
than proven causes, and tools that improve every few months. Read them as a direction, not a law,
and check the dates.

## Six habits

### 1. Own the problem before the prompt

Write who it's for, what they can't do today, **done when** (a check someone else could run), and
the limits (what it must not add or change). This is the part an agent can't do for you, and
understanding the problem is what the research above links to good results.

*This week:* the deck's "Start here" card
([#247](https://github.com/HuyD0/langgraph/pull/247)) started from "newcomers can't find the deck
from Home; done when a platform learner sees it on their first visit".

### 2. Judge the plan by what you can answer

Ask for a plan before code. You don't have to judge every technical choice. Ask the plain questions
in [MAINTENANCE.md](MAINTENANCE.md), "Before you approve a plan":

- what users see;
- what it costs;
- what it adds;
- what could break;
- how to undo it;
- the smallest version;
- which tests touch it;
- where each merge lands.

A plan that can't answer them plainly is off, even if you can't say why.

*This week:* three stacked pull requests ([#243](https://github.com/HuyD0/langgraph/pull/243) to
[#245](https://github.com/HuyD0/langgraph/pull/245)) were merged, but only the first reached `main`.
A fourth ([#246](https://github.com/HuyD0/langgraph/pull/246)) was needed. "Where does each merge
land?" is now on the list.

### 3. Get a second opinion that didn't write it

The session that wrote a plan or a change is a weak judge of it. Instead:

- ask it for the three strongest reasons the plan is a bad idea;
- ask for two approaches with what each costs and risks;
- have a fresh session review only the plan and the change.

### 4. Verify behaviour, and let automatic checks catch what reading can't

A note going round says to verify by reading closely for slow loops, race conditions and blocking
calls. That is expert work, and asking juniors to do it quietly tells them they must out-code the
agent. For most people, verification means three things:

- **Behaviour you can check yourself:** a test that states the behaviour in plain words, the
  feature tried the way a user would, a number measured instead of a feeling.
- **Automatic checks:** tests, linters, a security scanner such as CodeQL. Never merge red, and
  never weaken a test to get green.
- **Targeted questions to an independent reviewer:** "Where could this be attacked?", "What's the
  slowest path?", "What happens if the file is missing?"

Reading for the deep traps is a skill you grow into, not where you start. You grow into it the way
reviewers always have: by checking real changes, predicting before you look, and reading the code
that breaks. Writing code still matters; it just isn't the whole job any more.

*This week:* the "Start here" change looked fine and broke three tests that read the Learn step's
code. CI caught it before it shipped ([#247](https://github.com/HuyD0/langgraph/pull/247)). A work
copy's own code scanning flagged `Math.random()`. It was fixed at the source instead of being
dismissed ([#248](https://github.com/HuyD0/langgraph/pull/248)).

### 5. Keep learning while the agent writes

Before it writes, predict what it will do. Afterwards, ask it to explain what you can't follow, and
compare. For a bug, say the cause you expect before you ask. Handing everything over is fast today
and costly the first time you have to debug it.

### 6. Small, reversible steps, and run what you ship

Keep it to one change per pull request and a few files, with release tags you can roll back to. The
work doesn't end at the merge: deploy, health checks, cost and rollback are part of it. So is
writing down each surprise ([MAINTENANCE.md](MAINTENANCE.md), "Lessons learned"). Its maintenance
pull request ([#249](https://github.com/HuyD0/langgraph/pull/249)) added Dependabot and a weekly
test run, so drift shows up as a red badge instead of a surprise.

## When the agent knows more than your seniors

On many coding tasks it will. That changes what seniority is for; it doesn't remove it.

- **The job moves from author to client and verifier.** The agent doesn't know your users, your
  history, your costs or your appetite for risk. It can't be on call, and it can't be held
  accountable. A brilliant contractor still needs a client who knows what they want and checks the
  delivery.
- **Expertise doesn't protect against the known failures.** Experienced developers misjudged AI's
  effect on their own speed. Newer, bigger models didn't write more secure code. Understanding the
  problem went with good results more than having a software job did.
- **Make it explain itself.** Ask for the plan at a level your team can follow. If it can't be
  explained simply, it isn't ready.
- **Use its skill against itself.** Ask for the case against its plan, two options with their
  costs, and a fresh-eyes review. Then let tests and scanners have the last word.
- **A person makes the final call, and stays accountable.** Anything touching money, security,
  people's data or the live system gets a review by someone you trust, however good the agent is.
- **Seniors' new work:**
  - set the boundaries and contracts the agent works inside;
  - decide what not to build;
  - review the risky changes;
  - coach juniors to verify.

## Teaching it

Use real pull requests as the material. The ones linked above are a good set: give each junior one
to review blind, using the order in [MAINTENANCE.md](MAINTENANCE.md), then compare what they caught
with what actually happened. Two of them went wrong in ways a fixed review order catches:

- the stacked merges;
- the tests that broke.

The Daily Drill module gives each idea as a short lesson with practice questions. Each lesson lists
its sources and the date they were checked.
