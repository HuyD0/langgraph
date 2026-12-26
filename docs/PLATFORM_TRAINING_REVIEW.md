# Platform training review

A brand new platform engineer should first be able to tell the story of a team using
Azure Databricks. They need no knowledge of coding, cloud services or deployment tools.
Only later do they practise contributing a change.

The [current chapter plan](PLATFORM_CHAPTERS.md) replaces the separate
six-stop introduction described in the earlier review below. The two chapters
and three games now have independent entry points.

## Earlier review before the first ticket

Start with a rail team asking how many trains were late. The workspace is where the
team works and a SQL warehouse does the computing. Hold the clock at 15 minutes after
the report and let the learner compare two Auto Stop settings. The difference is visible
without knowing any file syntax, billing rates or commands.

Next, show the team's proposed setting beside the actual timer. Introduce infrastructure
as code, then distinguish the workflow Spacelift coordinates from the plan and changes
Terraform produces. A single unscored check asks if the live timer changed at preview.
On a miss, point back to the waiting run before revealing the explanation. End by
looking at the actual warehouse after the confirmed run.

To test understanding, ask a learner to describe what would happen if the plan showed
a 15-minute timer but nobody proceeded with it. Listen for a distinction between what
the team wants, what a tool predicts and what is running. Invite them to point to the
evidence. After that, ask them to practise explaining an edit to a reviewer.

## The order

The first shift was the original opening. Chapter 1 follows a new entry from a file to a warehouse.
Chapter 2 is a week on call: a failed run, a change made in the UI, undoing a change that is
already live, and a rename. Then the learner does a ticket alone. Adding an option across
three repositories is the next level. It is optional and comes after Mission complete.

## What changed

- **Start with one request.** Follow an existing warehouse from 20 to 10 idle minutes.
  Fix a key the config check does not know, then inspect a plan with an
  unexpected deletion. Explain how to check the actual setting and use the example pull
  request note as a model. All five decisions are simulated.
- **Keep the evidence visible.** The desktop shift
  puts the request and evidence beside the decision. The phone shift
  stacks them. Each wrong choice gives a specific clue before the answer is available.
  In the longer walkthrough, Hard mode offers a clue only on request.
- **Then follow the two chapters.** The config repo describes what a team wants. The
  service code in the runbook reads entries and manages warehouses. The service stack passes the settings to the workspace module. The admin wrapper defines the stacks. A platform change can
  affect many teams. Practise extending the runbook only after the smaller edit.
- **Keep the two requests separate.** The [first review](screens/review-phone-dusk.webp)
  asks for one decision before the week on call begins. Most checks now come just after the example.
- **Use the team's process.** An isolated practice stack illustrates a branch test.
  Check the team's preview method, branch and stack before using a shared environment.
  Confirm with a reviewer only after the full plan matches the intent. Check the actual
  warehouse in Databricks after the run.

## What supports the answers

| Claim | Where to check it in this example |
|---|---|
| The environment and entry name determine which warehouse the request affects. | [Team file](../deck/example/config-repo/environments/dev/platform-team/warehouses.yml) and [service configuration](../deck/example/runbook-repo/stack-types/databricks-service/config.tf) |
| A known key can still have an invalid value. | [Key checker](../deck/example/config-repo/scripts/check_config.py) and the limits in the [module inputs](../deck/example/module-repo/variables.tf) |
| Each entry becomes a resource. The default is one cluster and the code passes the setting to the provider. | [Service resources](../deck/example/runbook-repo/stack-types/databricks-service/main.tf) and [mock tests](../deck/example/module-repo/tests/) |
| Which repo and directory a stack watches matters. | [Stack definitions](../deck/example/admin-wrapper/stacks.tf) and [context hooks](../deck/example/admin-wrapper/contexts.tf) |
| A change to the reusable workspace module needs a release and a reference to that version. | [Module version range](../deck/example/runbook-repo/stack-types/databricks-service/main.tf) |

The five decisions are illustrative. The walkthrough uses a folder per environment with
team files read directly by the service code. In a sandbox with a fixed warehouse, the
admin stack may supply previously synced values. A preview that says *No changes* can
mean it read the old value. Verify the exact branch and inputs before trusting it.
Roles, branch settings, automatic triggers, cost limits and release gates in the story
belong to the exercise. Verify them with the stack owner before contributing elsewhere.

## How to review the questions

The main route offers 20 decisions in either mode. Ten follow the relevant examples,
three take place inside the story, four are optional tasks in Trace the change and
three follow the celebration. Each optional game keeps its own save.
The two optional chapters have their own questions. Lesson review offers eight more
cases at Mission complete and six about shared code at the end of the next level.

Check what a beginner can see first. Ask them to explain a decision using the
request, file, log or plan. Have them try a wrong choice and follow its clue.
In Hard, try the same mistake without asking for help, then ask for the clue.
Keep the plan visible on a phone and check that the controls work with a keyboard.

**Q** rates the situation and task. **A** rates the choices and explanation.
These are editorial judgements. A means the evidence supports the decision,
B identifies wording or context worth testing and C flags a risk of a wrong
conclusion. The table includes all 62 bank items, five story decisions and
the 15 checklist rows. A review note is a point to check when reading the item.

### Decisions during the walkthrough

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| P-default | B | C | Revise | Name the current limit and distinguish potential cost from a guaranteed charge. |
| P-merge | A | B | Revise | Scope the answer to stack runs. Other checks can still run. |
| P-rename | B | B | Revise | Identify the active warehouse and connect the stop decision to fixing the file. |
| P-plan | A | A | Keep | The plan lists additions. The question asks what has actually changed. |
| P-confirm | A | A | Keep | A previous preview gives the learner a reason to inspect the new plan in full. |

### Follow one warehouse change

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| C1.1 | B | B | Revise | Make the first decision a file choice. Separate requesting a warehouse from creating it. |
| C1.10 | A | B | Revise | Distinguish the rule in code from the separate key check. |
| C1.3 | B | A | Revise | Distinguish a successful preview, a merge and confirmation of the new plan. |
| C1.2 | B | B | Revise | Name the waiting status and make clear the stack is blocked only while a decision is pending. |
| C1.8 | A | A | Keep | The path in the change shows exactly which environment is affected. |
| C1.9 | B | B | Revise | Separate a proposed deletion from an actual deletion. |
| H38 | A | A | Review | The plan names UAT. Moving the entry changes the target environment. |
| H12 | B | A | Revise | Ask for the missing team file using the lookup error as evidence. |
| H49 | B | A | Revise | Use the name of the check and keep both errors to test what each check catches. |
| H17 | B | C | Revise | Avoid training blind confirmation. Ask a teammate to review first. |

### Support a new setting

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| F3 | B | A | Revise | Make the provider version part of the task. |
| C2.8 | B | B | Revise | Replace the negative question with a decision about what a plan shows. |
| C2.9 | C | B | Revise | Ask which check catches the typo. Check order can vary. |
| C2.3 | A | B | Revise | Verify the exact target and value after apply. A merge alone sends no update. |
| H48 | A | A | Review | Two planned updates do not identify a cause. |
| H42 | A | A | Review | The missing refusal tells the reader that the rule allowed five. |
| H18 | B | B | Revise | Tie the two observed increases to the fallback in the code, without generalizing to all warehouses. |
| H44 | A | A | Review | A saved branch setting can affect the next run on this stack. |

### Review a change and recover safely

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| F4 | A | A | Keep | The request and extra changes provide a concrete reason to involve the other author. |
| C3.1 | C | C | Revise | The plan reveals a difference. It cannot identify who made an edit or how. |
| C3.2 | A | B | Revise | Include the review needed to keep a deliberate change. |
| F6 | A | A | Keep | A completed change needs a reviewed reversal. The distractors test common shortcuts. |
| H43 | A | A | Review | Check partial work before retrying. A log alone cannot prove that state was saved. |
| H15 | A | A | Keep | Repeated drift calls for checking ownership before repeating the repair. |
| H11 | B | B | Revise | Name the import operation and require a review of the proposed result. |

### Apply the ideas to a new request

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| F10 | C | B | Revise | State which environments rely on the default and ask what a plan would propose. |
| F11 | A | B | Revise | Distinguish a human review from automated policy checks outside the example. |
| F2 | B | B | Revise | Ask about the file change alone so a correct answer does not imply approval. |
| H46 | A | A | Review | A module input alone does not make the runbook read a key. |
| H51 | B | A | Revise | Limit the effect to entries that use the default. |
| H47 | A | A | Review | An existing warehouse needs review. Its name cannot identify who caused the change. |
| H23 | B | A | Revise | Keep the finished preview and later edit. Remove the irrelevant branch setting. |
| H25 | A | B | Revise | Separate the exercise’s prod role from a universal product requirement. |

### Optional troubleshooting

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| D1 | A | B | Revise | Limit the refresh to resources managed by the stack. |
| D2 | B | B | Revise | Ask where to research support before changing the installed provider. |
| D3 | B | C | Revise | An unmanaged value stays invisible only while the setup is unchanged. |
| D4 | A | B | Revise | A blocked queue needs investigation with the owner rather than a rushed approval. |

### Additional checks and tracing a change

| Item | Q | A | Decision | Reason or correction |
|---|---|---|---|---|
| C1.11 | A | A | Keep | The changed folder is the evidence for which stack starts a run. |
| H39 | A | A | Review | Removing one rule does not delete the policy or its users. |
| C2.12 | B | A | Revise | Keep the provider version beside the unexpected change to help the reader compare. |
| C2.15 | A | A | Keep | The next run shows the risk of taking an unpinned version. |
| C2.14 | A | A | Keep | The missing key explains why an older entry fails without a default. |
| H50 | A | A | Keep | The release number and version range let the learner locate the mismatch. |
| C3.12 | B | A | Revise | Emphasize which two stacks share the code before asking about scope. |
| C3.9 | A | A | Keep | The lock is a reason to ask who is writing. Check before retrying. |
| C3.7 | A | A | Keep | A completion line before the error shows which change succeeded. |
| C3.13 | A | A | Keep | The counts distinguish replacing a workspace from an edit in place. |
| H28 | A | A | Keep | A move preserves the link to the original resource during a rename. |
| H31 | A | A | Keep | The log points to the module where the shared rule lives. |
| H33 | A | A | Keep | A reviewed file edit makes the setting persist across later runs. |
| F16 | B | A | Revise | Ask whose permissions the run uses before asking about its result. |
| C3.8 | A | A | Keep | The plan from the branch can reveal the error before merge. |
| F14 | A | A | Keep | Automatic apply changes where a reviewer can intervene. |
| D5 | A | A | Keep | The named warehouse connects deletion to jobs and alerts that use it. |
| T1 | A | A | Keep | Ordering the actions links the file to the live change. |
| T2 | B | A | Revise | Keep the names of the two plans distinct when listing the stages. |
| T3 | A | A | Keep | Ordering the repositories follows the dependencies of the new input. |
| T11 | A | A | Keep | The same setting is followed from the file to the running warehouse. |
| T4 | A | A | Keep | Confirmation allows the run to apply the plan. |
| T10 | A | A | Keep | A waiting service points to the earlier foundation run. |
| T12 | A | A | Review | An unexpected deletion needs investigation before a merge. |
| T7 | A | A | Keep | The run status is the first evidence to check after a merge. |

## Practice checklist

Use the checklist with a reviewer in an agreed practice environment. Each row links
to a lesson. Ten also offer a question. Use the other five to show evidence of work.

| Task | Q | A | Change and evidence of progress |
|---|---|---|---|
| Branch | B | B | Identify a development stack and the code that must exist before an entry can use it. |
| Registry | B | A | Match the setting to the provider version used in the run. |
| Option | B | B | Name both the unchanged default and the allowed range. |
| Tests | A | B | Run the mock tests and explain the three distinct cases. |
| Pull request | B | B | Include reason, evidence, expected plan and reviewer. |
| Branch plan | C | C | Use an agreed preview method. Check the branch in the log and protect shared settings. |
| Run | B | B | Arrange review and check the development plan after the runbook merge. |
| Plan | B | A | Account for every update and any deletion with the owner. |
| Entry | B | B | Name the setting and value, check the keys and review the proposed plan. |
| Confirm | B | B | Have a teammate recheck the tracked plan after the merge. |
| Warehouse page | A | B | Verify the target and record the observed value. |
| Module | B | A | Trace the option from the module input to its use. |
| Release | A | A | Point to the version and changelog that make the option available. |
| Version | A | A | Verify the service accepts the released version. |
| Log | A | A | Identify the first failing step before changing the file. |

## Try it with a beginner

Give someone a new, parallel request to change an idle time. Ask them to find the first
ticket from the map without pointing. Observe which value they read in the preview,
whether they pause on an unrelated removal, and what evidence they include in a review
note. Next ask which repository would need a change for an unsupported setting. Record
where they need help and whether they can repeat the decision with different names and
values. No learner trial or measured improvement is claimed here.
