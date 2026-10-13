# Iteration 27 — The night happens before breakfast

**Points covered:** `PROJECT.md` section 3 (Current bugs) point 1.

> **1.** There is a hilarious bug. After running the full day 1, I generated the day 2
> breakfast and molly greeting. Molly said that nobody is removed today. Visually, yes, Lily
> is visible on screen. But, when Sedge took voice, he mentioned Lily is not here, and is
> wondering how those two can be true at the same time.

## Built

```
src/sim/engine.js      overnightPhaseId(dayNumber) — the day's first phase, null on day 1;
                       the removal applied *above* `alive`, before the room is staged;
                       the announcement kept where it was, after the header;
                       hostTaskFor(phase, day, names, overnight) — she is told, not asked;
                       HOST_TASKS: breakfast opens the envelope, the greeting stops
                       claiming to
src/sim/session.js     estimateCalls decrements `alive` at the same phase the engine does
src/schedule.js        both summaries, which still said the greeting reveals the removal
src/views/day.js       stageCast(scene) lifted out of stageFor and exported — pure, and
                       now the thing the consistency test interrogates
tests/game.html        +9 checks, of which one is the whole iteration
tests/index.html       +4 checks — overnightPhaseId, and that no host task asks her to
                       remember whether anyone died
```

Checks: **1209 → 1222**, all six pages green. Measured on this branch, which forked before
iteration 26 landed, so both numbers are lower than master's; the delta is +9 in
`game.html` and +4 in `index.html` and nothing else. Day 1 is untouched, and there are three
assertions that say so.

`count-checks.sh` grew a `TT_PORT` here too, and then iteration 26 landed the identical
change on master first; this branch takes master's version rather than carrying a duplicate
into the merge. `PROJECT.md` and `CLAUDE.md` are taken from master for the same reason —
they were restructured by 2.50 and the copy this branch forked from is stale.

## Sedge was right and the game was wrong, three times over

The plan named three defects and all three were real. It got the *shape* of the third one
slightly wrong, and that turned out to matter — see below.

### 1. The removal happened an hour too late

`runDay` applied the night at `phase.id === 'molly-greeting'`. Day 2's schedule is
**breakfast (8:00) → molly-greeting (9:00)**, so the entire breakfast phase ran with the
person the Toads had taken still alive: in `livingPlayers`, in the room, on the stage,
metaprompted every round, free to take the floor and speak. It contradicted both the spec
("the decision is revealed the next day at breakfast") and the engine's own ending line
from iteration 25 ("what is written inside it will be read out **at breakfast**, and not
one minute before").

It is now `overnightPhaseId(day.number)` — `phasesForDay(n)[0].id`, and `null` on day 1,
which has no breakfast and no night behind it. Read off the schedule rather than hardcoded,
because `PROJECT.md`'s numbering and the schedule have both grown mid-iteration before.
`estimateCalls` moved with it; for a cast of six at ten actions a day 2 with a sealed name
now costs one player's worth of breakfast less — 10 fewer at the ceiling, 2 at the floor.

### 2. Molly was asked to remember rather than told

`HOST_TASKS['molly-greeting']` read "reveal who was removed last night **if anyone was**",
which asks the model to work out whether somebody had died from a log it may or may not
have the right line in. She answered that nobody had, in a room that had been told
otherwise thirty seconds earlier.

The precedent was two functions away: `hostTaskFor` already folds the competition result
into her task so that "the announcement is the *same* result the log says she reached,
rather than a second, freshly improvised one". A removal is the same kind of fact, so it is
folded in the same way — `hostTaskFor(phase, day, names, overnight)`, with either "X was
taken by the Toads in the night… you have just read the name out" or "X produced The Pond
Shield and stays… you have just said so".

**The reveal clause did not simply move to breakfast's standing task**, which is the one
place the plan's instruction was worth not following literally: a standing "open last
night's envelope" is the same request to remember, one phase earlier, and it would be a lie
on a day that has no envelope. `HOST_TASKS.breakfast` is still "Say good morning as people
come down to eat"; everything about the night arrives as the fold-in, and only when there
is a night to arrive.

### 3. The stage drew somebody who was taken in the night — and the plan's fix was half of one

The plan's diagnosis was right: `append` captures each entry's `audience` from occupancy at
append time (the right rule, and it must not change — people move, so presence cannot be
recomputed later), and `stageFor` builds a shot's cast from the **union** of every beat's
audience. So the removal entry's own audience included the person being removed, and the
stage drew them for the rest of the scene.

The plan's fix was to delete the occupancy *before* appending that line. That is one line
earlier than it needs to be, and it does not work: the **phase header** —
`08:00 — Breakfast, The Castle` — is appended before the removal and its audience is the
whole room, so the union puts the taken player back into the shot regardless. Reordering
only the announcement leaves the bug exactly where it was, one line further up.

So the state change moved further still: `applyToadsChoice` and `remove` now run **above**
`const alive = livingPlayers(season)`, before occupancy is set and before the header is
written. The taken player is then in no occupancy, no audience, no prompt and no shot of
day 2 at all — which is also the honest reading of the fiction, since they were carried off
in the night and are not in the room for any of it. The announcement stays where it was,
after the header, so the log still reads as a room being told something.

Two things fell out of doing it that way. `delete log.occupancy[gone.id]` and the
`rooms[].players` filter are gone — they only existed to undo an occupancy that is never
set now. And the Shield branch needed no special handling: `applyToadsChoice` returns
`removedId: null` for a shielded target, so they stay in `livingPlayers`, stay in the room,
and are in their own announcement's audience, which is correct — they are standing there.

The reordering is proven load-bearing rather than assumed: with the phase move in place and
only the ordering reverted, the consistency test below goes red again.

## The test is worth more than the three fixes

Written first, and watched fail on all four of its assertions before anything was changed.

```
FAIL at every line of day 2 the stage draws only players still in the game
FAIL a player taken in the night is nowhere on day 2
FAIL the night is opened in the day's first phase (breakfast), not an hour later
FAIL the greeting no longer claims to reveal anything
```

The first one is the iteration. It generates day 1 and then day 2 on a season of its own
with **no editor** — so every visible beat reaches the episode and a shot is exactly what
the log wrote (2.3), rather than whatever a model chose to keep — samples
`livingPlayers(season)` as each line arrives, and asserts:

> at every line of day 2, every player the stage would draw for that line's shot is a
> player the simulation still counts as playing.

with exactly one exception, and it is a principle rather than a special case: **a player
may be drawn after the game has removed them if they are in that very line's own audience**
— they are still in the room for it. That is the Round Table's loser standing at the exit
door hearing Molly read their role out, which is supposed to be on camera. It is not the
overnight removal, whose subject is in nothing.

It asks the stage the real question, not a copy of it: `stageCast(scene)` was lifted out of
`stageFor` and exported so the test calls the same predicate the player calls. A
re-implementation of the union in the test would have been a second thing to keep true.

**The plan's phrasing of the invariant — "the players the stage would draw *equals* the
players the prompts treat as alive" — is not achievable and should not be attempted.** A
phase can split into several rooms (two boats, the hall and the nook) and the Toads Meeting
is Toads-only, so a shot's cast is a subset of the living cast by design. Only the
containment direction is a property; the missing direction is covered instead by "a player
taken in the night is nowhere on day 2", which checks the scenes, every entry's audience
and actor, and the call log, so the taken player is proven never to have been asked
anything either.

The rest: the announcement lands in the day's first phase; Molly's breakfast prompt carries
the name *and* the fold-in's own words, so it cannot pass merely because the player was
still standing in the room; day 1 seals a name, opens no envelope and removes nobody; and a
shielded target is still playing and still drawn the next morning. `tests/index.html` holds
`overnightPhaseId` as arithmetic — first phase on day 2, `null` on day 1, a phase Molly
hosts — and asserts no host task anywhere asks her to remember whether anyone died.

## What stops it coming back

- **The state change is above `alive`, with the reason written where the ordering is.** The
  comment says what `append` does with occupancy and what `stageCast` does with audiences,
  because the next person to move that block will move it for a good-looking reason.
- **The consistency test is a property, not a transcript.** It re-derives both halves from
  a freshly generated day 2 every run, so it goes red for any future change that puts
  somebody on the stage the prompts have written out — a new ceremony, a new removal, a new
  phase inserted at the front of the schedule.
- **`overnightPhaseId` is read off the schedule.** 2.31 inserted a phase into the middle of
  the day and broke day 1 in total silence; a literal `'breakfast'` here would break the
  same way the first time the schedule gains a phase before it.
- **`stageCast` is exported and pure.** The stage's idea of who is in a shot is now
  something a test can hold, rather than a closure inside a 2500-line view.

## Left out

- **`PROJECT.md` section 3 point 7 — the two good mornings — is the follow-up, and this
  iteration deliberately left both phases standing.** Konrad is describing the same seam
  from the other side: "on later days, the 'breakfast' is the same as 'molly greeting'".
  Merging them changes the day's structure, every phase count, every checkpoint index and
  the whole call estimate, and it is a decision for the owner rather than a consequence of
  fixing this. What it inherits from here is a breakfast that already carries the envelope,
  which is most of the reason to merge.
- **The stage still over-draws anybody who *leaves a room* mid-shot.** A shot's cast is a
  union of audiences, so a frog who walks from the hall to the nook halfway through the
  morning chats is drawn in the hall for the whole shot as well as in the nook. The
  consistency test excludes it by construction — it is about removals, not moves — because
  fixing it means narrowing the cast per beat rather than per shot, which changes what a
  scene *is*.
- **`tests/ui.html` does not generate a day 2.** The plan asked for a check there that the
  reveal phase's scene omits the taken player; it would cost a second whole day through the
  real player for a fact already asserted against the real `stageCast` in `tests/game.html`.
  The player-side half that ui.html does still cover is that `stageFor` uses `stageCast` at
  all — it has no other way to build a cast.
- **A day already on disk keeps its old shape.** A season 3 day 2 generated before this
  reveals the night at the greeting and has the taken player in its breakfast shots,
  because that is what its log says happened. Nothing in the file could say otherwise;
  regenerating the day fixes it.
