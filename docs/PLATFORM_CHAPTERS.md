# Platform chapters in Akihabara

**Learn explains a skill. Play puts a crew in a situation where that skill matters.**
Start either one from the [deck](screens/README.md#the-platform-deck).
The map pairs them by topic. Finishing a game never fills a lesson tick.
A learner who starts in Play gets the request, the meaning of each tool and a way
to recover inside the mission. A learner who only uses Learn still sees a complete example.

## The route today

| Learn | Play | What shows the player understood |
| --- | --- | --- |
| **1 · From a file to a warehouse**. Write the request, check it, get a review, follow the run. 15 steps. | **First Train**. The data team needs a separate warehouse before departure. Nao meets the player in the cab. | The player preserves the shared warehouse, catches an unexpected deletion in a fresh plan and runs the report on the new warehouse. A replay can have a clean plan. |
| **2 · When a plan surprises you**. Monday’s failed run, Tuesday’s unexpected change, Wednesday’s undo, Thursday’s rename and Friday’s recap. 11 steps. | **Night Watch**. The last train is waiting. Nao radios in from the line. File, Run and Live tell different parts of the story. | The player matches the failed operation to the live reading, repairs the missing work and protects the original warehouse. On replay the other operation can fail or access can be at risk. |
| **Final task · Your ticket and final review**. Take a request through to verification independently. | **Friday’s shift**. Two teams need different outcomes during the same break. The player runs dispatch. | The player fixes a bad request at its source, contacts the owner of recurring work, then checks both live settings. Replay swaps the causes. |

The final task and Friday’s shift are separate assignments. The optional lessons after
the final task already cover adding a cluster setting, labelling warehouses for cost
reports and tracing a Terraform run. Keep those available under their existing IDs.

## What to carry from Chapter 1 into Chapter 2

Keep the same order on screen. Let the player see who is speaking, read one request,
inspect the evidence and take an action. Give a clue first and a worked move on request.
On a phone, keep the evidence and controls together below the dialogue. On desktop,
let the player read the request beside the work. Audio never blocks a move.

First Train has a voiced portrait for handoffs. Night Watch currently uses text radio
messages so the run log stays visible. The next production priority is a short voiced
call at the start of Night Watch and one when the repair only partly succeeds.
For example, “The timer changed, but the crew still can’t get in. What finished before
the run stopped?” Use that line only when the timer actually changed. If access
succeeded first, change the line to match. Keep the first attempt at diagnosis
unprompted and leave the answer in the evidence.

## Proposed continuation

These are design proposals. Keep them off the live map until both routes work.
They can follow the existing final task without moving anyone’s bookmark.

### 3 · Who can run the report? / The locked gate

- **Learn** how to tell permission to use a warehouse from permission to read the
  data. Follow a request from the affected person to the right owner.
- **Play** a relief dispatcher taking over at midnight. The report works for Nao
  and fails for the incoming crew. Try it as the dispatcher, read the failure,
  inspect the two permissions and send the narrow request to the right owner.
- **Finish** when the dispatcher can run the report and a separate restricted
  report stays protected. On replay the missing permission changes.

### 4 · What is costing us time? / Rush hour

- **Learn** to distinguish waiting for capacity from paying for idle time. Use
  the optional cluster setting and cost label examples as supporting material.
- **Play** during a crowded morning service. Inspect a queue and the usage log,
  stage a change for the affected team, then run the same morning’s reports again.
- **Finish** when the reports meet the stated deadline within the team’s budget.
  On replay an unattended job keeps the warehouse busy. A larger warehouse
  or a shorter idle timer alone cannot solve that request.

### 5 · Changing a shared rule / The junction

- **Learn** how one setting can affect several teams. Trace it through the team
  file, the shared code and two plans. Show how an omitted setting gets its default.
- **Play** a depot rollout. One crew wants a new option. Compare the plans for
  both crews, reject an accidental fleet-wide change, try the fix for one crew
  and verify both warehouses before handing over.
- **Finish** when the requester has the option and the other crew keeps its
  behaviour. On replay the second crew already sets its own value. The player
  must inspect that plan again before stopping a safe release.

## Learner test

Start a new player directly in each game. Observe the first action without naming
the control. After one repair, change the evidence on replay. Ask which record
changed their decision and where they verified the outcome. If following the
same button sequence still wins both versions, revise the encounter. Record the
first confusing screen, whether a clue helped and whether they could return to
their lesson. A screenshot review cannot establish that a beginner learned the skill.
