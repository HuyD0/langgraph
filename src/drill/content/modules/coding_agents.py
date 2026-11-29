"""Working with coding agents: own the problem, judge the plan, review the pull request, check the
behaviour, keep learning, and stay in charge when the agent knows more than you. For anyone who works
with an AI that writes most of the code; no coding needed. The research behind each lesson is in its
sources, and docs/WORKING_WITH_AGENTS.md says the same thing for a team lead. All names are invented."""

from drill.content.model import angle, case, evidence, example, exercise, lesson, module, practice, question, source, stack
from drill.content.model import ask

AGENTS_SETTING = (
    "A small team builds a learning app with a coding agent (like Claude Code or GitHub Copilot's agent) "
    "writing most of the code. A person writes the brief, approves the agent's plan, reviews its pull "
    "requests, checks the behaviour, and decides what ships. The team has tests, a security scan (CodeQL) "
    "and release tags it can roll back to. Examples are briefs, plans, pull requests, test runs and what "
    "the agent said, never long code."
)

MODULE = module('coding-agents', 'Working with coding agents',
                'Own the problem, judge the plan, review the change, check the behaviour, keep learning.',
                setting=AGENTS_SETTING)

CHECKED = '2026-11-29'
EXPERTISE = source('Anthropic: agentic coding and persistent returns to expertise (2026)', 'https://www.anthropic.com/research/claude-code-expertise')
SKILLS = source('Anthropic: how AI assistance affects coding skills (2026)', 'https://www.anthropic.com/research/AI-assistance-coding-skills')
METR = source('METR: early-2025 AI and experienced open-source developers (2025)', 'https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/')
PERRY = source('Perry et al.: do users write more insecure code with AI assistants? (2023)', 'https://arxiv.org/abs/2211.03622')
VERACODE = source('Veracode: GenAI code security report (2025)', 'https://www.veracode.com/resource/2025-genai-code-security-report')
DORA = source('DORA: state of AI-assisted software development (2025)', 'https://dora.dev/dora-report-2025/')
CHI = source('Microsoft Research: generative AI and critical thinking (CHI 2025)', 'https://www.microsoft.com/en-us/research/publication/the-impact-of-generative-ai-on-critical-thinking-self-reported-reductions-in-cognitive-effort-and-confidence-effects-from-a-survey-of-knowledge-workers/')
SAARLAND = source('Saarland University: developers and AI assistants (2025)', 'https://www.uni-saarland.de/en/news/software-entwicklern-ki-assistenten-40568.html')
PLAN_MODE = source('Claude Code: plan mode', 'https://code.claude.com/docs/en/permission-modes#analyze-before-you-edit-with-plan-mode')
DORA_AI = source('DORA: the AI capabilities model (2025)', 'https://cloud.google.com/blog/products/ai-machine-learning/introducing-doras-inaugural-ai-capabilities-model')


lesson(MODULE, 'agent_problem_first',
    title='Start with the problem, not the prompt',
    checked=CHECKED,
    sources=[EXPERTISE, PLAN_MODE],
    learn=[
        "A **coding agent**, like Claude Code or GitHub Copilot's agent, can write a working change in minutes. What it can't know is what your users need. In an early study of about 400,000 Claude Code sessions (Anthropic, 2026), sessions succeeded more often when the person understood their problem well, and working in software or not made only a few points' difference.",
        "So before any prompt, write a short **brief** in three parts: **who** it's for, **what** they can't do today, and **done when**: a check someone else could run to see it works, either a test or a few steps to try by hand. The last part matters most. Without it, the agent decides for itself when it has finished. Given a ticket instead? Check it has these parts, and ask before you start if it doesn't.",
        "Then add the **limits**: what must not change, what it may not add (a new library, a new paid service, a new database table), and what is out of scope. A short brief with these beats a long prompt without them.",
    ],
    example=example('A brief, before any code', """Who:        new learners in a study app
What:       they can't find the getting-started guide
Done when:  a new learner sees a "Start here" card on Home
            on their first visit; a returning learner doesn't
Limits:     no new library, no new service,
            nothing else on Home changes"""),
    check=question(
        'Your brief says "Add a Start here card for new learners." What is it missing most?',
        [
            'A check that shows when it is done',
            'Which language to write it in',
            'How many lines the change should be',
        ],
        answer=0,
        why='Without a "done when", the agent decides when it has finished. A check someone else could run, like "a platform learner sees the card on their first visit", makes the result something you can test.',
    ),
    angle=angle(
        pattern='Who, what, done when, then the limits',
        text='The big idea: the agent writes fast, but only you know the problem, and understanding the problem goes with good results. So you write who it is for, what they can\'t do today, how you will know it is done, and what it must not touch, before the first prompt. Your code checks a brief for those four parts in a fixed order and says what is missing. It is like ordering a kitchen fitted: the fitter is the expert, but you say who cooks there, what must stay, and what "finished" looks like.',
        say="\"Before I prompt, I write who it's for, what they can't do, and how I'll know it's [[done|fast|pretty::The check someone else could run.]]. Then I add the [[limits|examples|steps::What it must not add or change.]], because the [[problem|syntax|framework::What only I know, and what predicts a good result.]] is mine to own.\"",
        classic=None,
    ),
    stack=stack('Claude Code: the brief as your first message', """Problem: new learners can't find the getting-started guide.
Done when: a new learner sees a "Start here" card on Home on
their first visit; a returning learner doesn't.
Limits: no new library or service; nothing else on Home changes.
Plan first (plan mode). Don't write code until I approve."""),
    exercise=exercise(
        title='Is This Brief Ready?',
        topic='agentops',
        difficulty='easy',
        fn='brief_gaps',
        prompt="""Your function gets `brief`, a dictionary with up to four keys: `"who"`, `"what"`, `"done_when"` and `"limits"`, each a string.

Return a list of what's missing, in this order. A part is missing when its key is absent or its text is only spaces:

- `"who"` -> `"say who it's for"`
- `"what"` -> `"say what they can't do"`
- `"done_when"` -> `"say how you'll know it's done"`
- `"limits"` -> `"list the limits"`

A ready brief returns `[]`.""",
        pattern='Check each required part in a fixed order; a blank part counts as missing.',
        target='four checks on a dictionary',
        realworld="Teams that work with coding agents write a short brief before the first prompt: who it's for, what's wrong today, a check that shows it's done, and what it must not touch. The missing \"done when\" is the most common reason an agent stops too early or keeps going too long.",
        practice=practice(
            intro='Write a brief an agent can work from, then use it to judge what the agent proposes.',
            explain='You wrote the problem before the prompt: who it is for, what they can\'t do, a check that shows it is done, and the limits. Then you used the brief to judge the agent\'s plan, asking why when it added something the limits ruled out.',
            pattern='The brief comes before the prompt',
            realworld="Before you open Claude Code or Copilot on a task, you'll write who it's for, what's wrong today, how you'll know it's done and what it must not add. When the agent's plan adds a new service or library, you'll check it against those limits and ask why.",
            asks=[
                ask('What goes on the "Done when" line?', ['A check someone else could run', 'When the agent says it has finished', 'When the change looks clean'], answer=0,
                    evidence=evidence('prompt', title='Your brief', text="""Who: new learners in a study app
What: they can't find the getting-started guide
Done when: ___
Limits: no new library, no new service"""),
                    clue='Could someone who wasn\'t there tell, by doing something, that it works?',
                    why='A check anyone can run turns "done" into something you can test, not something the agent decides.',
                    wrong=[None, 'Then the agent decides when it is done. Who checks that?', 'Clean-looking code can still do the wrong thing.']),
                ask('Which brief will get the better result?', ['B: it says who, done when and limits', 'A: short leaves the agent free', 'Either: the agent fills in the gaps'], answer=0,
                    evidence=evidence('code', title='Two briefs for the same task', text="""A: Make the guide easier to find.

B: Who: new learners.
   Done when: they see a Start here card on Home on
   their first visit.
   Limits: no new library or service."""),
                    clue='Which one could you check the result against?',
                    why='B gives the agent the problem and a test it must pass. With A, the agent guesses what "easier" means and when to stop.',
                    wrong=[None, 'Free to guess, yes. Then how do you check what it did?', 'It fills them with its own guesses, not your users\' needs.']),
                ask('The agent\'s plan adds this. What do you do?', ['Ask why: the limits said no new service', 'Accept it: a faster Home helps learners', 'Approve it now, and remove it later'], answer=0,
                    evidence=evidence('claim', who='The agent\'s plan (your limits: no new library, no new service)', text='"To make Home load faster, I\'ll add a **Redis cache** as a new service, then add the Start here card."'),
                    clue='Look at what your brief said it may not add.',
                    why='A new service is something to run, pay for and keep updated. Your limits ruled it out, so ask why it\'s needed, or for a plan without it.',
                    wrong=[None, 'Maybe, but it costs a service to run and maintain, which you ruled out.', 'Things added "for now" tend to stay. Ask before it goes in.']),
            ],
        ),
        starter="""def brief_gaps(brief):
    # your code here
    pass
""",
        solution="""def brief_gaps(brief):
    parts = [
        ("who", "say who it's for"),
        ("what", "say what they can't do"),
        ("done_when", "say how you'll know it's done"),
        ("limits", "list the limits"),
    ]
    gaps = []
    for key, message in parts:
        if not brief.get(key, "").strip():
            gaps.append(message)
    return gaps
""",
        cases=[
            case({"who": "new learners", "what": "can't find the guide", "done_when": "they see the card", "limits": "no new library"}, expected=[], sample=True),
            case({"who": "new learners", "what": "can't find the guide"}, expected=["say how you'll know it's done", "list the limits"]),
            case({"who": "  ", "what": "can't find the guide", "done_when": "they see the card", "limits": "none"}, expected=["say who it's for"]),
            case({}, expected=["say who it's for", "say what they can't do", "say how you'll know it's done", "list the limits"]),
        ],
        guided="""def brief_gaps(brief):
    # Replace every ___ with real code, then run the tests.
    parts = [
        ("who", "say who it's for"),
        ("what", "say what they can't do"),
        ("done_when", "say how you'll know it's done"),
        ("limits", "list the limits"),
    ]
    gaps = []
    for key, message in parts:
        # A missing key and a blank one both count as missing.
        if not brief.get(key, ___).strip():
            gaps.append(___)
    return gaps
""",
        fills=['""', 'message'],
        concepts=[
            [
                'dict.get with a default',
                '`brief.get("who", "")` gives the value, or `""` when the key is missing, so the next step never fails.',
                '{"who": "Ana"}.get("what", "")   # \'\'',
            ],
            [
                'strip()',
                '`"  ".strip()` removes the spaces around text, so a line of only spaces becomes empty.',
                '"  ".strip()   # \'\'',
            ],
            [
                'a list of pairs',
                'Keeping each key with its message in one list keeps them in order and side by side.',
                'for key, message in [("who", "say who")]: ...',
            ],
        ],
        byhand='The sample has all four parts, each with real text. Nothing is missing: return [].',
        why='Four checks, in a fixed order, on one dictionary.',
        gotchas=[
            [
                'Done when is a check, not a feeling',
                '"When it works" isn\'t a check. "A platform learner sees the card on their first visit" is.',
            ],
            [
                'Limits save you later',
                'Every library, service or table the agent adds is something to update and pay for. Say what it may not add.',
            ],
        ],
    ),
)


lesson(MODULE, 'agent_plan_questions',
    title="Judging a plan you can't fully read",
    checked=CHECKED,
    sources=[PLAN_MODE, DORA, DORA_AI],
    learn=[
        "Ask the agent for a **plan** before any code: Claude Code calls this **plan mode**. You may not be able to judge every technical choice in it, and you don't have to. You judge what you can: what changes for users, what it costs, what it adds, and how it's undone.",
        "Every plan should answer, in plain words: what a user will see, what it **costs** each month, and what new things it **adds** (libraries, services, tables, model calls).",
        "Then: what could **break** and how you'd notice, how you **undo** it, and the **smallest version** that still helps. And for the pull requests: how the tests show it works, which existing tests touch the same code, and where each merge lands. (A pull request merges into the branch it is based on. One based on another pull request's branch doesn't reach the main branch on its own.)",
        "A plan that can't answer those plainly is off, even if you can't say why. Watch for a long list under \"adds\" and \"it's complicated\" under \"undo\". A 2025 survey of nearly 5,000 technology professionals by Google's DORA research group found that AI amplifies how a team already works, good or bad, and named working in small batches as one of seven practices that went with bigger gains from it.",
        "Then get a **second opinion**. The session that wrote a plan is a weak judge of it, so ask for the three strongest reasons it's a bad idea, ask for two approaches with what each costs and risks, or have a fresh session read only the plan.",
    ],
    example=example('A plan, answered in plain words', """Plan: a weekly summary email
Users see:     one email each Monday
Cost a month:  about $4 in model calls
Adds:          an email service, a table, a scheduler
Could break:   it's complicated            <- push back
Undo:          switch it off, delete the table
Smallest:      the summary on Home, no email  <- ship first?"""),
    check=question(
        'A plan answers "How do I undo it?" with "It\'s complicated." What do you do?',
        [
            'Ask for a first step that is easy to undo',
            'Approve it: undoing is rarely needed',
            'Ask the agent to try harder next time',
        ],
        answer=0,
        why='A change you can\'t undo is a change you can\'t afford to get wrong. A smaller first step that is easy to undo keeps the risk small while you learn whether the idea works.',
    ),
    angle=angle(
        pattern='Judge what you can answer, ask for the rest',
        text='The big idea: you don\'t need to understand every line of a plan to judge it. You ask the same plain questions every time (what users see, what it costs, what it adds, what could break, how to undo it, the smallest version), and a plan that can\'t answer them plainly is off. Your code takes a plan\'s answers and lists the questions it skipped or dodged. It is like a builder\'s quote: you can\'t check the wiring, but you can ask what it costs, what changes and how long it takes to undo.',
        say="\"I can't judge every line, so I ask what it [[costs|weighs|imports::What it charges each month.]], what it adds, and how I [[undo|rename|format::How you get back to where you were.]] it. A plan that can't answer plainly gets a [[second opinion|longer prompt|faster model::Someone, or a fresh session, who didn't write it.]].\"",
        classic=None,
    ),
    stack=stack('Claude Code: asking for a second opinion', """Before I approve this plan:
1. Give me the three strongest reasons it is a bad idea,
   and a simpler alternative.
2. Answer in plain words: what users see, the monthly
   cost, what it adds, what could break, how to undo it,
   and the smallest version that still helps."""),
    exercise=exercise(
        title='Which Questions Did the Plan Dodge?',
        topic='agentops',
        difficulty='easy',
        fn='plan_gaps',
        prompt="""Your function gets `answers`, a dictionary from a plan: each key is one of the questions below, each value the plan's answer as a string.

Go through the questions in this order: `"users"`, `"cost"`, `"adds"`, `"breaks"`, `"undo"`, `"smallest"`.

Return the list of questions the plan didn't really answer: the key is missing, the answer is blank, or the answer (in lower case, without spaces around it) is `"it's complicated"`, `"it depends"` or `"tbd"`.

A plan that answers everything returns `[]`.""",
        pattern='Ask the same questions in a fixed order; a dodge counts as no answer.',
        target='one pass over a fixed list of questions',
        realworld="Engineering leads who don't read every line still approve agent plans by asking the same questions each time: what users see, the monthly cost, what it adds, what could break, how to undo it and the smallest version. A dodged answer is the cue to ask for a second opinion.",
        practice=practice(
            intro='Read an agent\'s plan the way a lead who doesn\'t read every line would: by the answers it gives, and the ones it dodges.',
            explain='You judged plans by what you could answer: what they add, how they are undone, and the smallest version that still helps. You pushed back on a dodged answer, checked where each merge would land, and didn\'t take the plan\'s own author as its judge.',
            pattern='Plain questions, then a second opinion',
            realworld="When an agent proposes a plan, you'll ask what it costs, what it adds, how you'd undo it and the smallest version that helps, before any work starts. When the answer is \"it's complicated\" or the same session says its own plan is solid, you'll ask for the case against it or a fresh review.",
            asks=[
                ask('Which answer would you push back on first?', ['Could break: it\'s complicated', 'Users see: one email a week', 'Cost a month: about $4'], answer=0,
                    evidence=evidence('code', title="The agent's plan", text="""Plan: a weekly summary email
Users see:     one email each Monday
Cost a month:  about $4 in model calls
Adds:          an email service, a table, a scheduler
Could break:   it's complicated
Undo:          switch it off, delete the table
Smallest:      the summary on Home, no email"""),
                    clue='Which line doesn\'t actually answer its question?',
                    why='"It\'s complicated" is a dodge. If the plan can\'t say what could break, nobody will be watching for it.',
                    wrong=[None, 'That one is a clear answer you could check.', 'A small, clear number. Which line isn\'t clear?']),
                ask('It adds three new things. What is a good next question?', ['Can the smallest version ship first?', 'Which email service is the cheapest?', 'Is $4 a month too cheap to be real?'], answer=0,
                    evidence=evidence('code', title="The agent's plan", text="""Adds:          an email service, a table, a scheduler
Undo:          switch it off, delete the table
Smallest:      the summary on Home, no email"""),
                    clue='The plan already names a version with none of those three things.',
                    why='The summary on Home needs no email service, table or scheduler. Ship that, see if people use it, then decide about the email.',
                    wrong=[None, 'That picks between email services before asking if email is needed.', 'Worth checking later. First: does it need all three new things?']),
                ask('All three were merged, in order. Which reached main?', ['Only the first one', 'All three of them', 'The first and the third'], answer=0,
                    evidence=evidence('code', title='Three pull requests, each based on the one before', text="""PR 1: scrub fix   -> merges into main
PR 2: the deck    -> merges into PR 1's branch
PR 3: the route   -> merges into PR 2's branch"""),
                    clue='A pull request merges into the branch it is based on.',
                    why='Only PR 1 targeted main. PR 2 and PR 3 went into the branches below them, so a fourth pull request was needed. Ask "where does each merge land?" before stacking.',
                    wrong=[None, 'Look at where PR 2 and PR 3 merge into.', 'PR 3 merges into PR 2\'s branch, not main.']),
                ask('How much does this answer tell you?', ['Little: ask for the case against it', 'A lot: it knows the plan best', 'Enough to approve the plan today'], answer=0,
                    evidence=evidence('claim', who='The same session that wrote the plan', text='"I\'ve reviewed my plan and it\'s **solid**. It covers every case."'),
                    clue='Who wrote the plan, and who is judging it?',
                    why='The author is a weak judge of its own work. Ask it for the three strongest reasons the plan is a bad idea, or have a fresh session review it.',
                    wrong=[None, 'Knowing it best isn\'t the same as judging it fairly.', 'You\'d be approving on its word alone.']),
            ],
        ),
        starter="""def plan_gaps(answers):
    # your code here
    pass
""",
        solution="""def plan_gaps(answers):
    questions = ["users", "cost", "adds", "breaks", "undo", "smallest"]
    dodges = ("it's complicated", "it depends", "tbd")
    gaps = []
    for q in questions:
        answer = answers.get(q, "").strip().lower()
        if not answer or answer in dodges:
            gaps.append(q)
    return gaps
""",
        cases=[
            case({"users": "one email a week", "cost": "$4", "adds": "a table", "breaks": "the email could fail to send", "undo": "turn it off", "smallest": "the summary on Home"}, expected=[], sample=True),
            case({"users": "one email a week", "cost": "$4", "adds": "a table", "breaks": "It's complicated", "undo": "turn it off", "smallest": "Home only"}, expected=["breaks"]),
            case({"users": "a card", "cost": "nothing"}, expected=["adds", "breaks", "undo", "smallest"]),
            case({"users": "a card", "cost": " TBD ", "adds": "nothing", "breaks": "the card", "undo": "it depends", "smallest": "the card"}, expected=["cost", "undo"]),
        ],
        guided="""def plan_gaps(answers):
    # Replace every ___ with real code, then run the tests.
    questions = ["users", "cost", "adds", "breaks", "undo", "smallest"]
    dodges = ("it's complicated", "it depends", "tbd")
    gaps = []
    for q in questions:
        answer = answers.get(q, "").strip().lower()
        # Missing, blank or a dodge: the plan didn't answer.
        if not answer or ___:
            gaps.append(___)
    return gaps
""",
        fills=['answer in dodges', 'q'],
        concepts=[
            [
                'in on a tuple',
                '`answer in dodges` is True when the answer is exactly one of the dodges.',
                '"tbd" in ("it depends", "tbd")   # True',
            ],
            [
                'chaining string methods',
                '`.strip().lower()` removes spaces around the text, then makes it lower case, in one line.',
                '" TBD ".strip().lower()   # \'tbd\'',
            ],
            [
                'not on a string',
                'An empty string counts as False, so `not answer` is True when there is no answer.',
                'not ""   # True',
            ],
        ],
        byhand='The sample answers all six questions, and none of the answers is a dodge. Return [].',
        why='One pass over six questions, each checked for a real answer.',
        gotchas=[
            [
                'The author is a weak judge',
                'Asking the session that wrote a plan whether it is good tends to get "yes". Ask it for the case against, or ask a fresh session.',
            ],
            [
                'Where each merge lands',
                'A pull request merges into its base branch. Stacked ones based on each other don\'t reach main on their own.',
            ],
        ],
    ),
)


lesson(MODULE, 'agent_pr_review',
    title='Reviewing an AI-written pull request',
    checked=CHECKED,
    sources=[SAARLAND, DORA],
    learn=[
        "Treat an agent's **pull request** like one from a fast new colleague you haven't worked with yet: check it before you trust it. Reading the code is how you learn a codebase, so do read it, but a good review shouldn't depend on understanding every line. Start from the outside and work in.",
        "First the **description**: does it say what changed for a user, why, and how it was checked? If not, send it back before reading anything else. Then the **checks** (the tests and the security scan that **CI**, continuous integration, runs on every pull request): are they green? Red means stop. Then the **size**: a \"small fix\" that touches twenty files, adds a library or edits the CI settings deserves a question.",
        "Then the **tests**: is there a new test whose name and check say the behaviour in words you can read, like `test_new_learner_sees_start_here`? Was any test **deleted or loosened** to make the run pass? That is the biggest red flag in a pull request. Last, **try it** yourself the way a user would.",
        "A fixed order matters because people may check AI suggestions less carefully than a colleague's: in a small 2025 study of 19 students, those paired with an AI assistant were more likely to accept its suggestions without critical evaluation. A good review comment can be a question that needs no code to ask: \"What happens if the file is missing?\"",
    ],
    example=example('Reviewing from the outside in', """1 Description  what changed for a user, why, how checked
2 Checks       tests and security scan green?  red = stop
3 Size         how many files? a new library? CI edited?
4 Tests        a new test in plain words? any removed?
5 Try it       use it the way a user would
6 Ask          "What happens if the file is missing?\""""),
    check=question(
        'A pull request\'s tests pass, but it deleted a failing test to get there. What do you do?',
        [
            'Ask why, and don\'t merge it yet',
            'Merge it: every test is green',
            'Merge it, and add the test back later',
        ],
        answer=0,
        why='A deleted or loosened test makes a red run go green without fixing anything. Find out what that test checked and why the change broke it before anything merges.',
    ),
    angle=angle(
        pattern='Outside in: description, checks, size, tests, try it',
        text='The big idea: you can review a change you can\'t fully read by going from the outside in. First what it says it does, then whether the checks pass, then how big it is, then whether its tests say the behaviour plainly (and none were removed), then trying it. Your code turns a pull request\'s facts into the list of red flags a reviewer should raise, in a fixed order. It is like checking a used car: the paperwork, the warning lights, the mileage and a test drive tell you a lot before you open the bonnet.',
        say="\"I review from the outside in: the [[description|variable names|commit count::What it says changed, and why.]], the checks, the size. A test that was [[deleted|renamed|added::The biggest red flag: it can turn red to green.]] stops me. Then I [[try it|reformat it|rewrite it::Use it the way a user would.]].\"",
        classic=None,
    ),
    stack=stack('Claude Code: a read-only review prompt', """Review this pull request READ-ONLY: <link>.
In plain words: what changes for a user, and how was it checked?
List every test added, removed or loosened.
List new libraries, services, CI or settings changes.
What's the riskiest change, and what could it break?
Don't change any file."""),
    exercise=exercise(
        title='Red Flags in a Pull Request',
        topic='agentops',
        difficulty='easy',
        fn='pr_red_flags',
        prompt="""Your function gets `pr`, a dictionary with these keys:

- `"description"`: a string
- `"checks_green"`: `True` or `False`
- `"tests_removed"`: how many tests it deleted or loosened
- `"new_libraries"`: how many libraries it adds
- `"files_changed"`: how many files it touches

Return the red flags, in this order:

- the description is empty or only spaces -> `"no description"`
- `checks_green` is `False` -> `"checks are red"`
- `tests_removed` is more than 0 -> `"tests removed"`
- `new_libraries` is more than 0 -> `"new library"`
- `files_changed` is more than 10 -> `"large change"`

A clean pull request returns `[]`.""",
        pattern='Check each red flag in a fixed order and collect the ones that apply.',
        target='five checks on one dictionary',
        realworld="Reviewers who can't read every line still catch the riskiest pull requests by checking the same things in the same order: a description, green checks, no removed tests, no surprise libraries, and a sensible size. A loosened test is the flag most often missed.",
        practice=practice(
            intro='Review three pull requests an agent opened, from the outside in.',
            explain='You reviewed changes without reading every line: you checked whether a test had been loosened to pass, whether a small fix touched far more than it said, and what failing checks were testing before believing they were unrelated.',
            pattern='Outside in, and red means stop',
            realworld="When an agent opens a pull request, you'll read its description, look at the checks, the number of files and any new library, and look for tests removed or loosened, before you try it yourself. When checks fail, you'll find out what they test before anyone says they're unrelated.",
            asks=[
                ask('The tests pass. Is this ready to merge?', ['No: a test was loosened to pass', 'Yes: every check is green', 'Yes, if it is a small change'], answer=0,
                    evidence=evidence('code', title='Part of the diff', text="""  def test_full_week():
-     assert total(hours) == 40
+     assert total(hours) > 0"""),
                    clue='Compare what the test checked before with what it checks now.',
                    why='"Equals 40" became "more than 0": the test now passes for almost any answer. Ask why the real total changed instead.',
                    wrong=[None, 'Green because the test was made easier to pass.', 'Size doesn\'t matter here: the test itself was weakened.']),
                ask('What stands out?', ['A typo fix that adds a library and edits CI', 'Nothing: 14 files is normal for a fix', 'The title is too short to be useful'], answer=0,
                    evidence=evidence('code', title='The pull request', text="""Title:          Fix a typo on Home
Files changed:  14
+ requirements:  one new library
~ .github/workflows/test.yml"""),
                    clue='Does what it touches match what the title says it does?',
                    why='A typo fix needs one file. A new library and a changed CI file are things to ask about before anything merges.',
                    wrong=[None, 'For a typo? Compare the title with what changed.', 'Short titles are fine. What about what it touches?']),
                ask('The agent says these three are unrelated. What now?', ['Find out what they check before merging', 'Merge: 864 of 867 tests passed anyway', 'Re-run them, and merge if they pass'], answer=0,
                    evidence=evidence('code', title='The test run', text="""FAILED test_callbacks.py::test_callbacks_are_wired_into_the_learn_step
FAILED test_content.py::test_trust_marks_are_wired_into_the_learn_step
FAILED test_diagrams.py::test_diagrams_are_wired_into_the_learn_step
3 failed, 864 passed"""),
                    clue='All three names mention the same part of the app. Which part did the change touch?',
                    why='All three check how the Learn step is wired, and the change wrapped the Learn step\'s code. They were related: red means stop until you know why.',
                    wrong=[None, 'Three real failures. A high pass count doesn\'t cancel them.', 'Re-running once is fair for a test known to be flaky. Three failing in one part of the app is not that.']),
            ],
        ),
        starter="""def pr_red_flags(pr):
    # your code here
    pass
""",
        solution="""def pr_red_flags(pr):
    flags = []
    if not pr["description"].strip():
        flags.append("no description")
    if not pr["checks_green"]:
        flags.append("checks are red")
    if pr["tests_removed"] > 0:
        flags.append("tests removed")
    if pr["new_libraries"] > 0:
        flags.append("new library")
    if pr["files_changed"] > 10:
        flags.append("large change")
    return flags
""",
        cases=[
            case({"description": "Adds a Start here card; tested at phone size.", "checks_green": True, "tests_removed": 0, "new_libraries": 0, "files_changed": 3}, expected=[], sample=True),
            case({"description": "Fix a typo", "checks_green": True, "tests_removed": 0, "new_libraries": 1, "files_changed": 14}, expected=["new library", "large change"]),
            case({"description": "  ", "checks_green": False, "tests_removed": 1, "new_libraries": 0, "files_changed": 2}, expected=["no description", "checks are red", "tests removed"]),
            case({"description": "Tidy", "checks_green": True, "tests_removed": 0, "new_libraries": 0, "files_changed": 10}, expected=[]),
        ],
        guided="""def pr_red_flags(pr):
    # Replace every ___ with real code, then run the tests.
    flags = []
    if not pr["description"].strip():
        flags.append("no description")
    if not pr["checks_green"]:
        flags.append("checks are red")
    # A deleted or loosened test is the biggest red flag.
    if ___:
        flags.append("tests removed")
    if pr["new_libraries"] > 0:
        flags.append("new library")
    if ___:
        flags.append("large change")
    return flags
""",
        fills=['pr["tests_removed"] > 0', 'pr["files_changed"] > 10'],
        concepts=[
            [
                'reading a dictionary',
                '`pr["checks_green"]` gives the value stored under that key.',
                '{"files_changed": 3}["files_changed"]   # 3',
            ],
            [
                'if not',
                '`if not pr["checks_green"]:` runs when the value is False.',
                'not False   # True',
            ],
            [
                'one if per flag',
                'Separate `if`s (not `elif`) let several flags apply to the same pull request.',
                'if a: ...\nif b: ...',
            ],
        ],
        byhand='The sample has a description, green checks, no removed tests, no new library and 3 files. No flags: return [].',
        why='Five independent checks, in a fixed order.',
        gotchas=[
            [
                'Green isn\'t the same as right',
                'A test loosened from "equals 40" to "more than 0" turns red to green without fixing anything.',
            ],
            [
                '"Unrelated" is a claim',
                'Before believing failing tests are unrelated, read their names and what they check.',
            ],
        ],
    ),
)


lesson(MODULE, 'agent_verify',
    title='Check the behaviour, not how it reads',
    checked=CHECKED,
    sources=[PERRY, METR, VERACODE],
    learn=[
        "AI-written code usually reads tidy and sure of itself, and that is the trap: looking right isn't evidence. In a Stanford study (Perry and others, 2023), people with an AI assistant wrote less secure code than those without one, and were more likely to believe it was secure.",
        "Feelings mislead about speed too. In a 2025 study by METR, experienced developers expected AI to make them about a quarter faster; measured on large open-source projects they had worked on for years, they took 19% longer, and afterwards still believed they had been faster. (Tools have improved since, and METR now marks that result out of date, but the gap between feeling and measurement is the point.) So **measure**: time your own tasks, and count how often a change has to be fixed again.",
        "Verify **behaviour** you can check yourself: a test that states the behaviour in plain words, the feature tried the way a user would, a number measured instead of a guess. \"All done, it works\" from the agent is a claim until you've seen the result.",
        "Some problems are hard to see by reading, even for experts: security holes, slow paths, two things changing the same data at once. Leave those to **automatic checks**: tests, **linters** (tools that flag risky or sloppy code patterns) and a security scanner like CodeQL. Add targeted questions such as \"Where could this be attacked?\" In a large 2025 test by Veracode, AI-written code chose the insecure way in 45% of the tests, and the newer, bigger models of the time did no better.",
    ],
    example=example('Claim or evidence?', """Claim                        Evidence
"All done, it works."        the test run, read yourself
"It's faster now."           a time, measured before and after
"It's secure."               the security scan, green
"I tested it."               the test's name and what it checks"""),
    check=question(
        'The agent says: "All done, the tests pass." What turns that into evidence?',
        [
            'Seeing the test run\'s result yourself',
            'The agent sounding sure about it',
            'A longer explanation from the agent',
        ],
        answer=0,
        why='The agent\'s words are a claim however confident they sound. The result of the run you can open and read is evidence.',
    ),
    angle=angle(
        pattern='A claim until you have seen it',
        text='The big idea: tidy, confident code and a confident summary are not evidence, and people are measurably overconfident about AI-written work, about its security and even about their own speed. So every "done" is a claim until you have seen a result: a test you can read, the feature tried, a number measured, a scan that ran. Your code takes what the agent claims and what you have seen for yourself, and lists what is still to check. It is like a mechanic\'s "all fixed": you still drive it round the block.',
        say="\"Code that reads well is a [[claim|proof|result::It still has to be shown.]], not evidence. I check the [[behaviour|spelling|layout::What it does, tried or tested.]], I measure instead of trusting how it feels, and I leave security holes to the [[scanner|agent|reviewer's mood::An automatic check, like CodeQL.]].\"",
        classic=None,
    ),
    stack=stack('Claude Code: asking for evidence, not reassurance', """Show me, don't tell me:
- the test that proves the new behaviour, in plain words,
  and its result
- what you ran, and its output
- where this could be attacked or slow, and which
  automatic check would catch it"""),
    exercise=exercise(
        title='What Is Still Unchecked?',
        topic='agentops',
        difficulty='easy',
        fn='still_to_check',
        prompt="""Your function gets two arguments:

- `claims`: a list of things the agent says it did, like `"tests pass"`
- `seen`: a list of the things you have checked yourself

Return the claims you haven't seen for yourself, in the order the agent made them. Compare in lower case, without spaces around the text.

When you've seen everything it claimed, return `[]`.""",
        pattern='Keep each claim that has no matching evidence, in the original order.',
        target='one pass over the claims, with a set to look things up in',
        realworld="Teams that ship AI-written code keep \"claimed\" and \"seen\" apart: an agent's summary says what it believes it did, and only the test run, the scan and the feature tried by hand count as done.",
        practice=practice(
            intro='Turn the agent\'s claims into evidence you have seen, and decide what a failing check means.',
            explain='You treated the agent\'s "done" as a claim until you saw a result, measured instead of trusting how fast it felt, and treated a security finding as something to understand before fixing or explaining it.',
            pattern='Claimed is not the same as seen',
            realworld="When an agent says \"done\", you'll ask for the test that shows it and read the result yourself. You'll measure how long work takes rather than go by feel, and when the security scan flags something, you'll find out why before you fix or dismiss it.",
            asks=[
                ask('What do you do with this?', ['Ask for a test that shows it, then run it', 'Accept it: the agent says it ran it', 'Ask the agent again if it is really sure'], answer=0,
                    evidence=evidence('claim', who='The agent', text='"Done! I added **rate limiting** to the sign-up form and **it works**."'),
                    clue='What could you look at yourself that would show it works?',
                    why='A test that tries too many sign-ups and expects the extra ones to be refused shows the behaviour. Run it and read the result.',
                    wrong=[None, 'Saying it ran isn\'t the result. Can you see it?', 'A surer answer is still only a claim.']),
                ask('What should a team do about this?', ['Measure how long work takes, not go by feel', 'Use AI only where it feels fastest', 'Trust each developer\'s sense of speed'], answer=0,
                    evidence=evidence('code', title='A study of experienced developers', text="""Expected before:  "AI will make me about 24% faster"
Measured:         took 19% longer with AI
Believed after:   "AI made me about 20% faster\""""),
                    clue='Compare what they believed with what was measured.',
                    why='Even experienced developers misjudged the effect on their own speed. A measurement settles it; a feeling doesn\'t.',
                    wrong=[None, 'Feeling fast is exactly what the study found was misleading.', 'That sense is exactly what the study found was wrong.']),
                ask('The security scan flags this. What is the right response?', ['Find out why, then fix or explain it', 'Turn off the scan for that folder', 'Ignore it: all the tests are green'], answer=0,
                    evidence=evidence('code', title='Code scanning alert', text="""Insecure randomness (js/insecure-randomness)
key = String(Math.random());
Math.random() is not secure for keys or tokens."""),
                    clue='Is this a real risk here, or a false alarm? You can\'t tell until you know what the value is for.',
                    why='Here the value only forced a redraw, so it wasn\'t a real risk, but the clean fix was a counter. Understand the finding first; then fix it, or dismiss it with a reason.',
                    wrong=[None, 'That hides every future finding in that folder too.', 'Tests check behaviour, not security. The scan is a different check.']),
            ],
        ),
        starter="""def still_to_check(claims, seen):
    # your code here
    pass
""",
        solution="""def still_to_check(claims, seen):
    checked = {s.strip().lower() for s in seen}
    return [c for c in claims if c.strip().lower() not in checked]
""",
        cases=[
            case(["tests pass", "scan is green", "works on a phone"], ["Tests pass", "works on a phone"], expected=["scan is green"], sample=True),
            case(["tests pass"], [], expected=["tests pass"]),
            case(["tests pass", "scan is green"], [" scan is green", "tests pass "], expected=[]),
            case([], ["tests pass"], expected=[]),
        ],
        guided="""def still_to_check(claims, seen):
    # Replace every ___ with real code, then run the tests.
    # What you have seen, tidied, in a set for quick look-ups.
    checked = {s.strip().lower() for s in ___}
    # Keep each claim, in order, that isn't in what you've seen.
    return [c for c in claims if ___ not in checked]
""",
        fills=['seen', 'c.strip().lower()'],
        concepts=[
            [
                'a set',
                'A set holds each item once and answers "is this in it?" quickly.',
                '{"tests pass"}   # a set with one item',
            ],
            [
                'set comprehension',
                '`{s.lower() for s in seen}` builds a set by changing every item.',
                '{w.lower() for w in ["A", "b"]}   # {\'a\', \'b\'}',
            ],
            [
                'list comprehension with if',
                '`[c for c in claims if ...]` keeps the items that pass the test, in order.',
                '[n for n in [1, 2, 3] if n != 2]   # [1, 3]',
            ],
        ],
        byhand='You have seen "Tests pass" and "works on a phone". Of the three claims, only "scan is green" is not among them: return ["scan is green"].',
        why='One set of what you have seen, then one pass over the claims.',
        gotchas=[
            [
                'Sure is not the same as right',
                'People with an AI assistant wrote less secure code and felt more sure it was secure.',
            ],
            [
                'Measure speed too',
                'Experienced developers believed AI sped them up while it slowed them down. Time it.',
            ],
        ],
    ),
)


lesson(MODULE, 'agent_keep_learning',
    title='Keep learning while the agent writes',
    checked=CHECKED,
    sources=[SKILLS, CHI],
    learn=[
        "Letting an agent write everything is fastest today and costly later: you stop learning the parts you'll have to fix. In a 2026 study, mostly junior engineers learning a new library with AI help scored about 50% on a quiz afterwards, against 67% for those who worked without it (Anthropic, 2026). The biggest gap was on **debugging** questions, and they weren't reliably faster either.",
        "**How** they used it went with very different scores, though the groups were small and the study doesn't claim cause. Those who handed the whole job over scored lowest. Those who also asked the AI to **explain**, and asked follow-up questions about why, scored far higher.",
        "A survey of knowledge workers found the same pull: the more people trusted AI, the less critical thinking they reported doing. So work in a loop. Before the agent writes, **predict** what it will do. After, ask it to **explain** the parts you can't follow. Then **compare** with what you predicted. For a bug, say what you think the cause is before you ask.",
        "Not every task needs this. Boilerplate you already understand can go straight to the agent. Use the loop on anything you'll have to fix or explain later: the places your guess was wrong are what to learn next.",
    ],
    example=example('Predict, explain, compare', """Before:  "I think the bug is in the date check:
          it compares text, not dates."
Ask:     "Fix it, then explain the cause in two sentences."
Compare: The agent: "It compared '2026-10-01' with
         '2026-2-01' as text. Text compares one character
         at a time, and '1' comes before '2', so October
         sorted before February."  -> my guess was right,
         and now I know why."""),
    check=question(
        'Two juniors use the same agent on the same task. Who is likely to learn more?',
        [
            'The one who predicts first, then asks why',
            'The one who finishes the task fastest',
            'The one who writes the longest prompts',
        ],
        answer=0,
        why='Predicting, then asking for explanations, keeps you thinking about the problem. In the study, people who asked follow-up questions and for explanations kept far more than those who handed the job over.',
    ),
    angle=angle(
        pattern='Predict, ask why, compare',
        text='The big idea: an agent can do the work without you learning anything, and that cost shows up later, when you have to debug what it wrote. So you stay in the loop: predict what it will do, ask it to explain what you can\'t follow, and compare. Your code looks at the steps someone took with the agent and says whether they were learning or only handing the work over. It is like a satnav: follow it blindly and you never learn the roads; guess the next turn first and you learn the city.',
        say="\"Before the agent writes, I [[predict|delegate|skip::Say what you expect it to do first.]] what it'll do. After, I ask it to [[explain|shorten|rename::So you can follow what you can't read.]] the parts I can't follow, and [[compare|merge|deploy::Check the result against your guess.]] with my guess.\"",
        classic=None,
    ),
    stack=stack('Claude Code: learning mode', """Before you change anything: I expect the bug is in <where>,
because <why>.
Then fix it, and explain the cause in two plain sentences.
Tell me where my guess was right and where it was wrong."""),
    exercise=exercise(
        title='Learning or Handing It Over?',
        topic='agentops',
        difficulty='easy',
        fn='learning_mode',
        prompt="""Your function gets `steps`, the list of what someone did with the agent, in order. Each step is one of `"predict"`, `"ask why"`, `"delegate"` and `"compare"`.

Return:

- `"learning"` if they predicted, and compared later: `"predict"` comes before a `"compare"`
- otherwise `"partly"` if they asked why at least once
- otherwise `"delegated"`""",
        pattern='Look for a prediction followed by a comparison; fall back to the weaker signs.',
        target='a few checks on a list',
        realworld="Juniors who use coding agents and keep improving work in a loop: they predict what the agent will do, ask it to explain what they can't follow, and compare. Those who only delegate finish as fast but debug worse later.",
        practice=practice(
            intro='Use an agent the way that keeps you learning, not only the way that finishes fastest.',
            explain='You picked ways of working that keep you thinking: predicting before the agent writes, asking for the cause of a fix you didn\'t understand, and comparing the result with your guess, instead of handing the whole job over.',
            pattern='Predict, then compare',
            realworld="When you use Claude Code or Copilot on a task, you'll say what you expect it to do first, ask it to explain any fix you don't understand, and check its answer against your guess. The places your guess was wrong are what you'll study next.",
            asks=[
                ask('Who keeps learning?', ['Ben: he predicts, then asks why', 'Ana: she still checks it works', 'Both learn about the same amount'], answer=0,
                    evidence=evidence('code', title='Two ways of working', text="""Ana: "Write the whole feature. I'll just check it works."

Ben: "Before you write it: I think it needs a new date
      check. Then explain the part I can't follow.\""""),
                    clue='Which of them has to think about the problem before seeing the answer?',
                    why='Ben predicts and asks for explanations, which went with higher scores in the study. Checking the result matters too, but on its own it hands the thinking over.',
                    wrong=[None, 'Checking matters, but she never thinks about the problem herself.', 'In the study, ways of working went with very different quiz scores.']),
                ask('The agent fixed a bug you don\'t understand. What next?', ['Ask it to explain the cause, then say it back', 'Move on: the bug is fixed and tested', 'Ask it to fix any similar bugs too'], answer=0,
                    evidence=evidence('claim', who='The agent', text='"Fixed: the dates were compared **as text**, so October sorted before February. All tests pass."'),
                    clue='Next time this kind of bug appears, who will need to recognise it?',
                    why='Understanding the cause is what lets you spot the next one. Saying it back in your own words shows you really have it.',
                    wrong=[None, 'Fixed for now, but you\'d miss the next one like it.', 'More fixes you don\'t understand won\'t teach you the cause.']),
                ask('What goes in the gap?', ['I expect the bug is in the date check', 'keep the change as short as you can', 'don\'t explain anything, just fix it'], answer=0,
                    evidence=evidence('prompt', title='Your prompt', text="""Before you change anything: ___.
Then fix it, and explain each part I didn't predict."""),
                    clue='The prompt asks it to explain what you didn\'t predict. What has to come first?',
                    why='Your prediction comes first, so you can compare it with the real cause. That comparison is where the learning happens.',
                    wrong=[None, 'Short is fine, but there\'s nothing to compare against.', 'Then you learn nothing from the fix.']),
            ],
        ),
        starter="""def learning_mode(steps):
    # your code here
    pass
""",
        solution="""def learning_mode(steps):
    if "predict" in steps and "compare" in steps[steps.index("predict"):]:
        return "learning"
    if "ask why" in steps:
        return "partly"
    return "delegated"
""",
        cases=[
            case(["predict", "delegate", "ask why", "compare"], expected="learning", sample=True),
            case(["delegate", "ask why"], expected="partly"),
            case(["delegate"], expected="delegated"),
            case(["compare", "predict"], expected="delegated"),
            case(["compare", "ask why", "predict"], expected="partly"),
        ],
        guided="""def learning_mode(steps):
    # Replace every ___ with real code, then run the tests.
    # A prediction, and a comparison somewhere after it.
    if "predict" in steps and "compare" in steps[___:]:
        return "learning"
    if ___ in steps:
        return "partly"
    return "delegated"
""",
        fills=['steps.index("predict")', '"ask why"'],
        concepts=[
            [
                'index()',
                '`steps.index("predict")` gives the position of the first "predict".',
                '["a", "predict"].index("predict")   # 1',
            ],
            [
                'slicing from a position',
                '`steps[2:]` is the list from position 2 to the end.',
                '["a", "b", "c"][1:]   # [\'b\', \'c\']',
            ],
            [
                'and',
                '`a and b` is True only when both are True; if `a` is False, `b` is never checked.',
                'False and steps.index("x")   # False, no error',
            ],
        ],
        byhand='"predict" is at position 0, and "compare" appears after it, at position 3. Return "learning".',
        why='One check for the order, then two simpler checks.',
        gotchas=[
            [
                'Fast today, slow later',
                'In the study, AI help saved juniors only about two minutes, too little to count as a real difference, and the biggest gap afterwards was on debugging questions.',
            ],
            [
                'Checking isn\'t learning',
                'Reading the tests after the agent is done is good practice, but it isn\'t the same as thinking about the problem yourself.',
            ],
        ],
    ),
)


lesson(MODULE, 'agent_knows_more',
    title='When the agent knows more than you',
    checked=CHECKED,
    sources=[EXPERTISE, METR, VERACODE],
    learn=[
        "On some coding tasks the agent will know more than anyone on your team, seniors included. That doesn't put it in charge. It doesn't know your users, your history, your costs or how much risk you can take. It can't be on call, and nobody can hold it accountable.",
        "So the job moves from **author** to **client** and **verifier**. A strong contractor still needs a client who knows what they want and checks what was delivered. In the large study of Claude Code sessions, understanding the problem went with success more than having a software job did.",
        "Make it explain itself: ask it to explain the plan at a level you can follow. If it can't be explained simply, it isn't ready. Then use its skill **against itself**: the strongest case against its own plan, two approaches with what each costs and risks, and a fresh session reviewing the change without its reasoning. Let tests and scanners catch what they can.",
        "A **person** makes the final call, and stays accountable. For anything that touches money, security, people's data or the live system, someone you trust reviews it, however good the agent is. And you become a good verifier the way reviewers always have: by checking real changes, predicting before you look, and reading the code that breaks.",
    ],
    example=example('Turning its skill against itself', """1  "Give me the three strongest reasons this plan is a bad
    idea, and a simpler alternative."
2  "Give me two approaches, with what each costs and risks."
3  A fresh session, given only the plan and the change:
   "Review this. What's the riskiest part?\""""),
    check=question(
        'The agent\'s plan is clever, and you can\'t follow it. Your senior can\'t either. What now?',
        [
            'Ask for a simpler plan and the case against it',
            'Approve it: it knows more than both of you',
            'Ask the senior to rewrite it by hand',
        ],
        answer=0,
        why='A plan nobody on the team can follow is a plan nobody can maintain or fix. Ask for a simpler version and the strongest case against it, then decide.',
    ),
    angle=angle(
        pattern='Be its client and its verifier',
        text='The big idea: an agent can out-code your whole team and still not know your users, your costs or your risks, and it can\'t be held accountable. So the team\'s job becomes saying what is wanted, turning the agent\'s skill against its own work, letting automatic checks decide, and having a person sign off on anything risky. Your code looks at a change and lists the reasons a person must review it. It is like hiring a brilliant architect: they draw the building, but you decide what you need, get a second opinion, and the inspector signs it off.',
        say="\"Even when it knows more, I'm the [[client|typist|spectator::The one who says what's wanted.]] and the verifier. I ask for the case [[against|for|about::The strongest reasons not to.]] its plan, and a [[person|faster model|longer prompt::Someone accountable.]] reviews anything risky.\"",
        classic=None,
    ),
    stack=stack('Claude Code: a fresh-eyes review', """(in a new session, with only the plan and the change)
Review this change READ-ONLY. You didn't write it.
What's the riskiest part, and what could it break?
What would you ask before approving it?
Does it touch money, security, personal data or the live system?"""),
    exercise=exercise(
        title='Does This Need a Person?',
        topic='agentops',
        difficulty='easy',
        fn='needs_a_person',
        prompt="""Your function gets `change`, a dictionary with four keys, each `True` or `False`: `"money"`, `"security"`, `"personal_data"` and `"live_system"`.

Return the reasons a person must review it, in this order:

- `"money"` -> `"touches money"`
- `"security"` -> `"touches security"`
- `"personal_data"` -> `"touches personal data"`
- `"live_system"` -> `"touches the live system"`

When none are True, return `[]`: the checks and the agent's own review are enough.""",
        pattern='Go through the risks in a fixed order and collect the ones that apply.',
        target='four checks on a dictionary',
        realworld="Teams that let agents write most of their code still name the changes a person must review: money, security, personal data and the live system. However good the agent, someone accountable signs those off.",
        practice=practice(
            intro='Stay in charge of an agent that knows more than you do.',
            explain='You asked the agent for the case against its own plan, had a person review a risky change however sure the agent was, and kept the decision between two plans with the people who know the users and the budget.',
            pattern='Client and verifier, not author',
            realworld="When an agent's work is beyond what your team can follow, you'll ask it for the strongest case against its own plan and for options with their costs, choose between them yourselves, and have a person review anything touching money, security, personal data or the live system.",
            asks=[
                ask('Which line gets the most honest second opinion?', ['Give the three strongest reasons it\'s a bad idea', 'Check this plan and tell me if it\'s correct', 'Improve this plan and make it more complete'], answer=0,
                    evidence=evidence('prompt', title='Your prompt', text="""Here is your plan for the weekly summary email.
___"""),
                    clue='Which line asks it to argue against itself?',
                    why='Asked to check its own plan, an author tends to say it is fine. Asked for the case against, it uses its knowledge to find the weak spots.',
                    wrong=[None, 'An author asked "is it correct?" tends to say yes.', 'That makes the plan bigger, not better judged.']),
                ask('It changes how saved progress is stored. What do you do?', ['Have a person review it, and test undoing it', 'Trust it: it has done thousands like this', 'Approve it: the tests cover saved data'], answer=0,
                    evidence=evidence('claim', who='The agent', text='"This migration is **safe**. I\'ve done thousands like it."'),
                    clue='Whose data is it, and who answers for it if it goes wrong?',
                    why='Learners\' saved data can\'t be restored by apologising. A person reviews it, and you check you can undo it, however sure the agent is.',
                    wrong=[None, 'Confidence isn\'t a review, and it isn\'t accountable.', 'Tests help, but people\'s data still needs a person and a tested undo.']),
                ask('The agent offers two plans. Who should choose?', ['The team: it knows the users and budget', 'The agent: it knows more about caching', 'Whichever plan has more code in it'], answer=0,
                    evidence=evidence('code', title='Two plans, with what each costs', text="""A: Cache answers in a new database.
   Faster. Adds a service to run, update and pay for.
B: Keep answers in memory for an hour.
   Simpler. Lost when the app restarts."""),
                    clue='The trade-off is speed against something to run and pay for. Who knows what that is worth here?',
                    why='Both plans work. Which is right depends on your users, your budget and what you can maintain, which only your team knows.',
                    wrong=[None, 'It knows caching, not your budget or your users.', 'More code is more to maintain, not a better plan.']),
            ],
        ),
        starter="""def needs_a_person(change):
    # your code here
    pass
""",
        solution="""def needs_a_person(change):
    risks = [
        ("money", "touches money"),
        ("security", "touches security"),
        ("personal_data", "touches personal data"),
        ("live_system", "touches the live system"),
    ]
    return [reason for key, reason in risks if change[key]]
""",
        cases=[
            case({"money": False, "security": True, "personal_data": True, "live_system": False}, expected=["touches security", "touches personal data"], sample=True),
            case({"money": False, "security": False, "personal_data": False, "live_system": False}, expected=[]),
            case({"money": True, "security": False, "personal_data": False, "live_system": True}, expected=["touches money", "touches the live system"]),
        ],
        guided="""def needs_a_person(change):
    # Replace every ___ with real code, then run the tests.
    risks = [
        ("money", "touches money"),
        ("security", "touches security"),
        ("personal_data", "touches personal data"),
        ("live_system", "touches the live system"),
    ]
    # Keep the reason for each risk this change touches, in order.
    return [___ for key, reason in risks if ___]
""",
        fills=['reason', 'change[key]'],
        concepts=[
            [
                'a list of pairs',
                'Each pair keeps a key with its message, in the order you want them.',
                '[("money", "touches money")]',
            ],
            [
                'unpacking a pair',
                '`for key, reason in risks` gives both halves of each pair a name.',
                'for a, b in [(1, 2)]: ...   # a is 1, b is 2',
            ],
            [
                'list comprehension with if',
                '`[x for x in items if test]` keeps the items that pass, in order.',
                '[n for n in [1, 2, 3] if n > 1]   # [2, 3]',
            ],
        ],
        byhand='Security and personal data are True; money and the live system are False. Return ["touches security", "touches personal data"].',
        why='Four checks, in a fixed order, kept in one list.',
        gotchas=[
            [
                'Knowing more is not being accountable',
                'The agent can be right more often than your seniors and still not be the one who answers for a mistake.',
            ],
            [
                'Choosing is your job',
                'When the agent offers options, the choice depends on your users, budget and team, which it doesn\'t know.',
            ],
        ],
    ),
)
