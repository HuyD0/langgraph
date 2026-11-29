"""More Check questions for Working with coding agents (modules/coding_agents.py). See checks/__init__.py."""
from drill.content.model import ask

CHECKS = {
    "agent_problem_first": [
        ask("A teammate's brief says: \"Make search better.\" The agent starts at once and changes twelve "
            "files. What would have helped most?",
            ["Who it's for and a check that shows it's done", "A longer prompt with more detail", "A faster, newer agent"],
            answer=0,
            clue="What would tell the agent, and you, when \"better\" has been reached?",
            why="Without who it's for and a check for done, \"better\" means whatever the agent guesses. "
                "A clear finish line keeps the change small and testable."),
        ask("Your brief's limits say \"no new library\". The agent's plan adds one to save writing ten "
            "lines. What do you do?",
            ["Ask for the plan without the library", "Accept it: ten lines saved is good", "Remove the limit from the brief"],
            answer=0,
            clue="Who keeps that library updated in a year?",
            why="Every library is something to update, check for security problems and keep working. Ten "
                "lines you own are usually cheaper than a library you have to keep."),
    ],
    "agent_plan_questions": [
        ask("An agent's plan for a small feature adds a new database, a queue and a scheduler. What's "
            "the best first question?",
            ["What's the smallest version that still helps?", "Which database is the fastest?", "Can it add a cache too?"],
            answer=0,
            clue="Three new things to run for a small feature. Could less do the job?",
            why="Each new thing is something to run, pay for and fix. Asking for the smallest version often "
                "shows most of the value needs none of them."),
        ask("You ask the agent that wrote a plan whether its plan is good. It says yes. What is a better "
            "way to get a second opinion?",
            ["Ask a fresh session for the case against it", "Ask the same session again, more firmly", "Trust it: it knows the plan best"],
            answer=0,
            clue="Who is least attached to the plan?",
            why="The session that wrote a plan tends to defend it. A fresh session that sees only the plan, "
                "asked for the case against it, gives a more honest view."),
    ],
    "agent_pr_review": [
        ask("A pull request's description is one word: \"Fixes\". Its checks are green and it touches "
            "two files. What do you do first?",
            ["Ask what it fixes and how it was checked", "Merge it: green and small is enough", "Read every line to work it out"],
            answer=0,
            clue="Start from the outside: what does it say it does?",
            why="Without a description you can't tell whether it does what was asked. Ask what changed for a "
                "user and how it was checked before spending time on the code."),
        ask("A change named \"Rename a button\" also edits the test settings in `.github/workflows`. "
            "What do you do?",
            ["Ask why a rename needs to change the tests", "Nothing: the tests still pass", "Undo the rename and keep the rest"],
            answer=0,
            clue="Does what it touches match what it says it does?",
            why="Changing how tests run can make failures disappear without fixing them. A rename shouldn't "
                "need it, so ask before it merges."),
    ],
    "agent_verify": [
        ask("The agent says a page now loads \"much faster\". What would show it?",
            ["The load time measured before and after", "The agent saying how sure it is", "The page feeling quicker to you"],
            answer=0,
            clue="How would you prove a speed claim to someone who wasn't there?",
            why="A time measured before and after settles it. A feeling, yours or the agent's, can be wrong: "
                "experienced developers have believed AI made them faster when it didn't."),
        ask("Your tests pass, but the security scan flags a new problem in the agent's change. Which "
            "do you go by?",
            ["Both: they check different things", "The tests, because they passed", "The agent's view of the scan"],
            answer=0,
            clue="Does a passing test say anything about whether the change can be attacked?",
            why="Tests check that it behaves as expected; the scan checks for known security mistakes. Green "
                "tests don't cancel a security finding: understand it, then fix or explain it."),
    ],
    "agent_keep_learning": [
        ask("You're new to a library. The agent offers to write the whole feature in one go. What keeps "
            "you learning?",
            ["Guess how it works first, then ask it to explain", "Let it write it all, then read the tests", "Copy its code into your notes"],
            answer=0,
            clue="Which way makes you think before you see the answer?",
            why="Asking for explanations went with higher quiz scores in the study, and predicting first makes "
                "you think before you see the answer. Reading the result afterwards is useful but keeps less."),
        ask("You guessed the cause of a bug, and the agent's fix shows your guess was wrong. What's "
            "the most useful next step?",
            ["Ask why, and note what you missed", "Forget the guess: the bug is fixed", "Ask the agent to fix it a second way"],
            answer=0,
            clue="Where your guess and the real cause differ is the thing you don't know yet.",
            why="The gap between your guess and the real cause is exactly what to learn. Asking why turns a "
                "fixed bug into something you'll spot next time."),
    ],
    "agent_knows_more": [
        ask("The agent proposes a change to how learners' saved progress is stored, and says it is "
            "safe. Who signs it off?",
            ["A person on the team, after checking an undo", "The agent: it knows databases best", "Nobody: it said it was safe"],
            answer=0,
            clue="Whose data is it, and who answers for it if it is lost?",
            why="People's data is one of the things a person always reviews, however good the agent is. "
                "Check that you can undo it too."),
        ask("The agent gives two designs, each with costs and risks. Your senior can't follow the "
            "details of either. How do you choose?",
            ["By your users, budget and what you can maintain", "Pick the one with the newer technology", "Let the agent pick: it understands both"],
            answer=0,
            clue="Which parts of the choice does only your team know?",
            why="The agent can explain the trade-offs, but which is right depends on your users, budget "
                "and what your team can keep running. That part is your call."),
    ],
}
