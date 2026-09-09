# Iteration 33 — A day can be taken back

**Points covered:** `PROJECT.md` section 6 (Improve the management) point 1.

> **1.** Allow for removal of days (only if they are the last day)

## Built

```
src/store.js           removeLastDay(seasonId, dayNumber) — the single gate, and the
                       inverse of a day: applyRollback / rollbackField / configuredState;
                       `dayRemovals`, the third folder queue, beside `removals` and `dirty`;
                       persist({removedDay}); useFolderStore(store) — `connectFolder`
                       without the picker, so the mirror is testable at last
src/storage/vault.js   removeDay(store, seasonId, dayNumber) — both of a day's files, and a
                       missing one is not an error
src/views/season.js    the affordance, on the last day only; removalWarning(season, day),
                       exported and pure; `.day-actions` holds it beside "Start day N"
assets/styles.css      .day-actions — the two operations on the day list share a row
tests/storage.html     +33 checks, of which one is the whole iteration
tests/index.html       +17 checks — the gate as arithmetic, and the wording of the warning
tests/ui.html          +10 checks — absent on a non-last day, refused confirmation, redraw
```

Checks: **1331 → 1391**, all six pages green. Both numbers measured on this branch against
its own server (`TT_PORT`); master was also at 1331 when this forked, but iterations 30, 31
and 32 were landing at the same time, so quote these rather than master's.

## Removing a day is not removing a file

The plan's framing was right and it is the whole iteration, so it is worth restating in the
record: **a day writes onto the season, not onto itself.** Over one day Molly deals the
roles, the Round Table and the night take people out, The Pond Shield changes hands, the
players choose their names, the competition Molly must not repeat joins a list, and a side
can win. `saveOutcome` in `store.js` is where every one of those lands, and its own comment
says why ("Molly must not invent the same competition twice, so what she has already run is
season state, not day state").

So a `removeDay` that only drops the two files leaves a season that contradicts itself: a
player removed by a vote that no longer happened, a role dealt by a choosing that is gone, a
winner for a season still in play. That is precisely the shape of section 3 point 1 —
different parts of the game disagreeing about who is playing — which took iteration 27 to
find and whose symptom was a frog wondering aloud how two true things could both be true.

The rollback target needed no new field. `snapshotDay` captures exactly the season-level
state a day mutates, and `saveDayProgress` keeps the last one as `day.checkpoint`, so **a
day's final checkpoint is the state at the end of that day, which is the state at the start
of the day after it.** To remove day N, restore day N-1's checkpoint. Exact, cheap, no
replay, and it works on the seasons already on disk.

## Where the plan was wrong

Three places, and the third one matters.

### 1. Popping the only day leaves a broken season

The plan said deleting day 1 "resets the season to freshly-configured", and separately that
`addNextDay` should then "behave as it does on a new season". Both are right, but taken
literally — pop the day and stop — the season ends with `days: []`, and from there the
season page offers nothing: `addNextDay` requires a last day that is `generated`, and there
is no last day at all. A dead end.

`createSeason`'s own definition of a configured season is `days: [makeDay(1)]`, so that is
what the rollback restores: the day is popped, and if the season now has none, a fresh
pending day 1 is opened. `removeLastDay` returns `reopened: true` so the caller can say so,
and the confirmation does ("Day 1 reopens, ready to generate again").

The visible consequence is on disk: day 1's **log** file is deleted and its **episode** file
is rewritten as a pending, scene-less, checkpoint-less one — which is what a fresh season's
day 1 looks like on disk anyway. So the test asserts that shape rather than "both files
gone", which only holds for day 2 and up.

### 2. `season.winner` must be recomputed, not restored

The plan listed `winner` among the fields to put back from the checkpoint, following
`restoreDay`. That is wrong, and quietly: `winner(season)` in `rules.js` is a **rule about
the living cast**, and `season.winner` is a cache of it that the day view writes from
`state.winner` — which is only set on the engine's `done` event. A checkpoint is written at
a phase boundary, *before* `done`, so **the day that ended a season still carries
`winner: null` in its own last snapshot.** Restoring that field would put a finished season
back in play the moment anything else was removed from above it.

So `applyRollback` recomputes it from the cast it has just restored:

```js
const dealt = season.players.some((player) => player.role);
rollbackField(season, 'winner', target.winner ?? (dealt ? winnerOf(season) : null));
```

The `dealt` guard is not decoration. `winner()` returns `FROG` when no Toads are alive, and
before day 1 has dealt any roles *nobody* is a Toad — so an unguarded call would declare the
Frogs winners of a freshly configured season. This is the one import `store.js` gained
(`sim/rules.js`, which imports nothing itself).

### 3. `null` is not the same as absent

The plan asked for names and professions "back to `null`". Writing nulls leaves players that
`JSON.stringify` differently from the ones `createSeason` makes, which never had the keys at
all — and "freshly configured" is a claim a test should be able to make strictly.
`rollbackField` therefore **deletes** an empty value instead of writing one, and the day-1
target is a synthetic checkpoint (`configuredState`) whose players carry nothing but an id.
The same helper serves both paths, so there is one code path and not two.

## Two refusals, and they are the safety

`removeLastDay` returns `{ok: true, removed, restoredTo, reopened}` or
`{ok: false, reason}` — never a bare boolean, which could not explain itself to the person
who asked. It refuses:

- **any day that is not `season.days.at(-1)`**, which is what the point asks for and is
  checked rather than assumed: the view only ever offers the last day, but this is the gate
  and a caller naming another day is wrong, not accommodated;
- **a previous day carrying no `checkpoint`** — which a day generated before checkpoints
  existed genuinely is. There is then no state to come back to, and guessing, replaying and
  half-removing are all worse than saying so. Refusing is this codebase's habit for exactly
  this situation, the way `openRouterKey()` returning null is "ask the user" and never a
  retryable error.

A part-generated previous day is deliberately *not* refused. Its checkpoint is a real point
in that day, and it is the same point a "carry on" would resume from — so the season ends up
consistent with where day N-1 actually is, which is the best available answer and not a
guess.

## The affordance

It sits in a new `.day-actions` row beside "Start day N", which is the other operation on
that list — and beside the winner banner too, because a season that ended is exactly the one
you most want to take a day back from. Both were checked in a screenshot.

2.16's two lessons are the ones that shaped it, and both were paid for by a day being wiped
twice:

- **Absent, never disabled.** One control, naming the last day. Nothing on the page suggests
  an earlier day can be removed, so there is nothing to argue with. A fresh season's empty
  day 1 offers nothing either — `dayHasContent(day)` is 2.16's rule applied one level up
  (entries and scenes, never the checkpoint), and there is nothing to take back.
- **Destructive at rest.** `btn-danger`, which colours the label and border without a hover.
- **The confirmation names what happens to the season**, not only to the day: "The season
  goes back to the end of day 2: roles, removals, The Pond Shield, the competitions Molly
  has run and any winner are all put back to how they stood then." `removalWarning()` is
  exported and pure so that wording is a check rather than a screenshot.

## The test that is worth more than the feature

Written as the plan states it, and **watched fail** before the feature was trusted:
`applyRollback` was stubbed to return immediately, and seven checks went red including the
one that is the iteration.

```
FAIL REMOVING DAY 3 PUTS THE SEASON BACK EXACTLY AS IT STOOD AFTER DAY 2
FAIL refusing changes nothing
FAIL a previous day with no checkpoint is refused rather than guessed at
FAIL a day that was opened and never generated has nothing to undo
FAIL the season looks freshly configured again
FAIL no winner and no competitions are left behind
FAIL removing the day that ended a season puts it back in play
```

The property test plays three whole days with `fakeModel` through the **real store**, copies
the season's game state after two, plays a third, removes it, and asserts the season is
*identical* to the copy — every player's name, profession, role, removal and Shield, the
competition list, the winner, the day list — and that both of day 3's files are gone from the
folder while day 2's are untouched. It is a property and not a transcript: it re-derives both
halves from a freshly generated season every run.

Two things it needed:

- **`useFolderStore(store)`**, the seam. The folder picker needs a gesture, which is why the
  mirror could only ever be reasoned about; this is `connectFolder` minus the picker, so the
  test hands it a `memoryStore()` and watches files appear and disappear. Both stores are
  then genuinely compared — the folder's `season.json` day list, the index's day count, and
  `localStorage`.
- **`actionsPerPhase: 2` for that block.** Three days of full logs in `localStorage` is
  comfortably past the 5MB budget, and `persist` then throws `QuotaExceededError` (a known
  limit, caught, and listed under "Still to build") — at which point the two stores disagree
  for a reason that has nothing to do with 6.1. The ceremonies run whatever the floor's
  budget is, which is what this test is about, so a small budget costs it nothing. There is
  an explicit check that day 1 *did* reach `localStorage`, so a future growth in log size
  fails loudly rather than silently invalidating the comparison.

`tests/index.html` holds the gate as arithmetic on hand-built days (both refusals, the
day-1 reset, the removals and competitions being undone, a season back in play) and the
warning's wording. `tests/ui.html` renders the real `seasonView`: exactly one removal
control, naming the last day; `btn-danger`; a stubbed `confirm` that refuses leaves the day,
its log and its removals exactly where they were; agreeing removes it and undoes what it
did; and the view redraws with the earlier day now removable.

## What stops an inconsistent season coming back

- **`removeLastDay` is the only way to remove a day**, and it cannot remove one without
  rolling the season back — the pop and the rollback are three lines apart in one function
  with no branch between them.
- **The rollback target is a checkpoint, which is the same object a resume uses.** Anything
  added to `snapshotDay` is undone by a removal for free; anything a day starts writing onto
  the season *without* putting it in `snapshotDay` would be missed by a resume first, which
  is a much louder failure.
- **The property test is a property.** It goes red for any future change that adds
  season-level state a day writes and a removal does not undo, because it compares the whole
  game state and not a list of fields anybody has to remember to extend.
- **Both stores go through `persist`.** The day-file removal is a queue entry beside the
  season removals, so a deletion that reached `localStorage` but not the folder — which is
  how a removed day comes back on reconnect — is not expressible.
- **The season file is rewritten in the same `persist`**, because its day list is shorter,
  and the index because it counts days. Nothing has to be un-queued: the day is already off
  `season.days`, so a `writeSeason` filtered on its number writes no day file.

## Left out

- **Only one day at a time, and only the last.** Removing days 5, 4 then 3 walks a season
  backwards and works; there is no range removal and no removing a day from the middle,
  because the rollback target is the *previous* day's checkpoint and a gap in the day list
  has no meaning. That is what the point asks for.
- **A day generated before checkpoints existed cannot be removed from above.** It is
  refused, with a reason, and regenerating that day gives it one. Nothing in the file could
  say otherwise — the same shape as a checkpoint written before `phaseId` existed.
- **A removal is not undoable.** The confirmation is the whole of the safety, as 2.16's
  `confirmDiscardDay` is. Keeping the two files as an undo buffer would be a second, silent
  copy of the largest thing the app writes, and `day.checkpoints` is already the thing whose
  size is on the watch list.
- **The removal is not offered from inside the day view.** The season page owns the day list
  and is where "the last day" is a visible fact; the day player would have to work out
  whether it is looking at the last day and then navigate away from itself.
- **`disconnectFolder` can race a drain in flight.** It nulls `folder` and clears the queues
  while `drain` may be inside an `await`, so the next write in that batch logs "could not
  write to the folder". It pre-dates this iteration and the day-removal queue simply
  inherits it; the test avoids triggering it rather than papering over it, and the cost is
  at most the writes the user has just asked to stop.
- **Nothing rewrites a *later* day's `overnight`.** There cannot be a later day — only the
  last one is removable — but if range removal ever arrives, `addNextDay` copies
  `last.overnight` into the day it opens, and that copy would need undoing too.
- **`season.status` is untouched.** It is `'configured'` from `createSeason` and nothing has
  ever changed it, so there is nothing to roll back; the day the status starts moving, it
  belongs in `snapshotDay` first.
