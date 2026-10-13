# Iteration 32 — One breakfast, and a steady playhead

**Points covered:** `PROJECT.md` section 3 (Current bugs) points 7 and 8.

> **7.** On the day 2, Molly says good morning two times: first at breakfast, and then at
> "molly greeting". It's reasonable to not make "breakfast" meeting on the dat 1, but on later
> days, the "breakfast" is the same as "molly greeting". Just the name is different, because
> the players also eat the breakfast.
>
> **8.** Sometimes when I select a line in the day log, and click "Regenerate", then
> "regenerate from here", the player jumps back to the previous phase. Don't do that - fix it.

## Built

```
src/schedule.js     STANDARD_PHASES loses the breakfast entry; the greeting is retimed to
                    08:00, retitled Breakfast, and carries the whole argument for why its
                    id still says molly-greeting
src/sim/engine.js   HOST_TASKS.breakfast deleted; HOST_TASKS['molly-greeting'] rewritten as
                    one morning task rather than two concatenated; overnightPhaseId's
                    comment, which named an id that no longer exists
src/sim/session.js  the comment on estimateCalls' overnight decrement
src/views/day.js    lastLinePosition(); startGeneration lands the playhead on it after a
                    rewind, and leaves the plain and resume paths alone
tests/index.html    +4 — the merged phase, the day-2 order, one good morning, and no host
                    task without a phase
tests/game.html     +2 — one host turn before the chats on a generated day 2, and the
                    envelope still opened in it
tests/estimate.html +1 — the morning costs two calls, not three
tests/sim.html      the in-flight fixture answers competition_plan (see below)
tests/ui.html       +8 — the rewind's playhead, and a wait loop that was not waiting
```

Checks: **1331 → 1346**, all six pages green at the default `TT_BUDGET`. (Per page: index
567→571, sim 207, ui 355→363, game 104→106, estimate 25→26, storage 73.) Measured on this
branch with iterations 30 and 31 still in flight, so both numbers are this branch's.

Point 7 landed and went green on its own before a line of point 8 was written. Nothing in
this project had ever *removed* a phase.

---

## Point 7 — one morning meeting

### The decision: `molly-greeting` survives, titled Breakfast, at 08:00

Day 2 opened `breakfast (08:00) → molly-greeting (09:00)`, Molly hosted both, and both
tasks had her greeting the room — `HOST_TASKS.breakfast` was "Say good morning as people
come down to eat" and `HOST_TASKS['molly-greeting']` was "Greet the group and ask how they
are feeling". Two phases, two host turns, two good mornings, an hour apart.

Konrad's framing decides which one is real: *"the breakfast **is** the same as molly
greeting. Just the name is different, because the players also eat the breakfast."* The
meeting is the greeting; breakfast is what it looks like. So **one phase, `id:
'molly-greeting'`, `title: 'Breakfast'`, `time: '08:00'`**, and the separate breakfast entry
is gone.

The id/title divergence is the price and it is written down in three places — at the phase
in `schedule.js`, in `CLAUDE.md` where the day's phases are described, and here. Two reasons
for it, and neither is sentiment:

- **The id is what the engine means by this phase.** `phase.id === 'molly-greeting'` is
  where Molly plans the competition where nobody can hear, where `hostTaskFor` folds the
  tease into her turn, and where `estimateCalls` charges that plan. All three keep working
  untouched. Renaming would have moved three behaviours that fail *silently* — a missed one
  means no competition is ever planned, or an estimate quietly short — to make a label agree
  with a title.
- **It is also the gentler thing for days already on disk**, which the plan did not notice.
  Both old ids land somewhere sensible: a checkpoint saying `breakfast` no longer resolves
  and falls back to `phaseIndex` 0, which *is* the merged phase; one saying `molly-greeting`
  resolves by id to the same place. The other way round is worse — a mid-phase checkpoint
  inside the old greeting would have resolved to nothing and come back by index at
  `morning-chats`, resuming the wrong phase with a stale `actionsDone` and skipping its
  opening.

`overnightPhaseId` needed no change at all. It is `phasesForDay(n)[0].id`, so 3.1's
envelope-opening simply followed the merge; its comment said "never hardcoded to
`'breakfast'`", and that literal is now doubly wrong, so the comment says so.

### One task, not two concatenated

`HOST_TASKS.breakfast` was deleted rather than left as dead text, and the greeting's task
was rewritten rather than joined to it: she comes to a table that is already eating, says
good morning, asks how they are, and ends on the tease and nothing more (2.24 still holds).

The one sentence that had to go was the greeting's old "Last night's envelope was opened at
breakfast and the room already knows what was in it, so do not go back over it" — which the
merge makes false, because she opens it *here* now. What replaced it is nothing: the task
stays neutral about the night, exactly as breakfast's did, and iteration 27's fold-in is
untouched. That is not a stylistic choice, it is 27's rule — a standing "open last night's
envelope" is a request to *remember*, and a lie on a day with no envelope.

### What broke, and one of them was not the schedule's fault

- **Iteration 27's `overnightPhaseId(2) === 'breakfast'` went red, by design.** It is
  `overnightPhaseId(2) === phasesForDay(2)[0].id` now — the property, not the literal. Its
  sibling ("the phase that opens it is one Molly hosts") passed unchanged.
- **The ordered day-2 id list in `tests/index.html`** needed editing, which is that check
  doing its job.
- **`tests/sim.html`'s in-flight fixture (2.14) went red, and it was a fixture bug the merge
  exposed.** It runs a live-shaped session against a stub `fetch` that answers `host_turn`
  and hangs on `player_intent`, and waits for several calls to be outstanding at once. Day 2
  used to open on breakfast, which has a host turn and no plan, so the floor loop was reached
  on the first phase. It now opens on the merged meeting, where Molly plans the competition
  first — and the stub answered that schema with `{speech: 'x'}`, which fails
  `schemaViolations`, three retries deep, before a round was ever outstanding. The stub
  answers `competition_plan` now. It is a fixture, not a fact about plans.
- **Nothing else moved.** `tests/estimate.html`'s "the first night costs a reaction per
  Toad" locates the Toads Meeting by id (2.40 fixed that), and every day-1 check is
  untouched because day 1 has never had a breakfast.

### The call count, measured

Six players, ten actions a phase, `fakeModel`, counted off the `call-log` — and measured
both ways in the same tree, by pushing the old breakfast phase back onto `STANDARD_PHASES`
from a scratch page, so the only difference between the two runs is the phase.

| | day 1 | day 2 |
|---|---|---|
| before, with an editor | 391 (247..641) | **359** (225..543) |
| after, with an editor | 391 (247..641) | **316** (201..479) |
| before, no editor | 381 (237..631) | **349** (215..533) |
| after, no editor | 381 (237..631) | **307** (192..470) |

**−43 calls on every day after the first**, and day 1 did not move by one. A phase is a
whole floor loop, which is the most expensive thing in a day; the plan guessed "roughly 35"
and it is more than that, because the loop is not the phase's only cost — the host turn, the
two reflections (2.49) and the editor's cut go with it.

---

## Point 8 — the playhead lands on the resume point

`startGeneration` ended **every** run, a rewind included, with:

```js
state.cursor = Math.max(0, Math.min(state.cursor, state.scenes.length - 1));
state.beat = 0;
```

Both halves of the plan's diagnosis were right.

`state.beat = 0` is the common case and the worse one: even when the picked line's shot
survives the trim intact, the playhead goes to the **top** of it. With no editor a shot is a
whole room's worth of talk, so that alone is dozens of lines back. And the clamp is the
other half: `restoreDay` trims scenes to the checkpoint, so when the rewind fell back to a
phase boundary the last surviving shot belongs to the **previous phase**, and the playhead
landed at the top of that. Which is the report, verbatim.

The fix is one rule: **after a rewind the playhead lands on the last surviving line.** That
is exactly where generation carries on, so the new lines arrive directly under it.
`lastLinePosition()` walks the *trimmed* episode back to the last shot with beats in it and
returns `{cursor, beat}` — read off the trim rather than computed, because the trim is the
truth about what survived. `followLog` is set, because this is a deliberate move like
`goToScene` and `stepLine`. The `else` branch is the old code, untouched: a plain generate
still starts at the beginning and a resume still keeps the shot it was on.

### The two things it is easy to conflate, and only one of them is fixed

- **The rewind** can still land earlier than the line you picked. A snapshot is taken
  between rounds of the floor loop, so a line in the middle of a round has no checkpoint
  exactly after it and `checkpointForEntry` falls back to the boundary before — 2.12's
  documented limitation, which the dialog announces in its own paragraph. **Unchanged.** The
  test's own reproduction turned out to be an inexact case, which is how this got stated
  properly rather than assumed.
- **The playhead** used to go somewhere else again afterwards: the top of a shot, which is
  neither the picked line nor the resume point. **Fixed.** It is on the last line the rewind
  kept, in every case, exact or not.

So the answer to "does this fully answer point 8" is: the player no longer jumps back a
phase, which is what was reported. If the rewind itself lands in the previous phase — a line
inside a ceremony, or above a phase's first action — the playhead now sits on that phase's
last line, one line from the join, with the new lines arriving underneath it, instead of at
the top of a shot the user was not looking at.

### The reproduction found a wait loop that was not waiting

Written first, red on `and on the last line of it, not the top (1 of 2)`, which is the bug
exactly: the shot survived with two lines and the playhead was put on the first.

Getting there needed a fix in the section above it. `tests/ui.html`'s 4d waited with
`while (!/Generated/.test(host.textContent))` — but `state.status` stays `'generated'`
through a *re*generation, so the pill never stops saying so and that loop exited on its
first test, before a single microtask had drained. Every check under it was reading the day
as it stood *before* the rewind, and the log panel underneath it was 68 rows of a rewound
episode while `getDay` returned 621 entries of the old one. It waits on the transport's
`.pulse` now, which is `state.generating` itself. Nothing under it changed verdict; they
were passing for a weaker reason than they claimed.

The assertions themselves need no sleep at all: `startGeneration` rewinds and renders before
its first `await`, so by the time `.click()` returns the playhead is already where it lands,
and nothing is racing the generation that follows.

## What stops each coming back

- **The schedule test spells day 2's ids out in order**, and now also asserts that exactly
  one phase before the morning chats has a host task. A second good morning cannot be added
  without turning that red.
- **`HOST_TASKS` is checked in both directions.** 2.6 and 2.28 gave us "a phase Molly
  attends needs a task"; 3.7 adds "a task needs a phase", because deleting a phase is how
  you get an orphan, and an orphan is dead text that reads as live — and that the next phase
  to take that id would silently inherit.
- **`tests/game.html` asks a generated day 2**, not the schedule: one host turn before the
  chats, and the envelope opened in that same phase. That is the check that would have
  caught the bug as reported.
- **The playhead check is on the real day view**, through the real dialog, and is written so
  the bug's answer (`line 1 / 2`) is a different string from the fix's (`line 2 / 2`). It
  deliberately aims at a line inside a plain floor loop: a ceremony's rewind can leave a
  one-line shot behind, where "the last line of the last shot" would be true of the bug too.
- **`lastLinePosition` reads the trimmed episode.** Anything that changes what a rewind
  keeps moves the landing with it, without a second thing to keep in agreement.

## Left out

- **`PROJECT.md`'s own schedule section still lists breakfast and Molly's greeting as two
  phases**, numbered 1 and 2 at 08:00 and 09:00. Section 3 point 7 contradicts it, and the
  code follows the bug report because it is the later word — but the two now disagree with
  each other in the document that is the source of truth. Reconciling them is Konrad's, not
  something to do quietly on his behalf. Flagged in `CLAUDE.md` as well.
- **A day already on disk keeps two good mornings.** Its log says that is what happened, and
  nothing in the file could say otherwise; regenerating is the fix, exactly as after 3.1. A
  mid-phase checkpoint written as `breakfast` comes back by index rather than by name — it
  lands on the merged phase, but by arithmetic rather than by id.
- **The rewind still lands earlier than the picked line when no snapshot sits after it.**
  2.12's limitation, above, untouched. A finer grain needs a checkpoint per entry.
- **The `resume` path was not changed.** "Carry on generating" still clamps the cursor and
  sets `beat = 0`, which is a different move — nothing was thrown away, so there is no
  "last surviving line" to mean anything — and it was not what was reported. The plain
  generate path was explicitly left alone.
- **Day 1's morning was not touched.** It has `arrival` at 08:00 and `molly-introduction` at
  09:00, which is not the same seam: there is no breakfast on day 1 and the introduction is
  not a greeting said twice.
- **Nothing measures whether the merged morning is *shorter*.** It costs one floor loop
  instead of two, which is the call count above; whether Molly's one greeting rambles as
  long as her two used to is the same open question 2.24 left, and `shortTease()` still only
  clamps the hint.
