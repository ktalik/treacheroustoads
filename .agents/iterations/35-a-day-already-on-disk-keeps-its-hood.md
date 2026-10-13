# Iteration 35 — A day already on disk keeps its hood

**Points covered:** `PROJECT.md` section 3 (Current bugs) point **4**, reopened.

> **4.** The Toads are visible around the table, before the robe animation begins. Fix that!

Iteration 30 fixed this for days generated **after** it. Konrad found it still happening on
Season 3, Day 2 — a day generated before that iteration — and guessed the cause exactly:
*"Maybe the fix is applied only after regenerating the phase?"* Yes.

## Built

```
src/world/robes.js      arrivalAhead() — the bounded forward look, and robesFor
                        falls back to it when the entry carries no marker of its own
src/sim/engine.js       the comment over the 'before' marker, which said the forward
                        look had been rejected rather than deferred
tests/index.html        +3 checks — the old-shaped log, the live-generation case that
                        must stay null, and the three bounds
tests/ui.html           +3 checks — the same night on the real stage, on a day whose
                        header has no `detail` at all
CLAUDE.md               the rule, under Simulation beside the header trap; and the
                        "still to build" entry it retires
```

Checks: **1473 → 1479**, all six pages green (index 610→613, sim 208, ui 417→420, game 106,
estimate 26, storage 106). Nothing in `src/sim/` changed but a comment, so the leak checks in
`tests/sim.html` are untouched and still green — this iteration only *reads* the log
differently.

## What the gap actually was

`robesFor` decided everything from a **stored marker**, and there are two of them:

- `detail.robes: 'arrival'` on the arrival line, written by `ceremonies.js` since 2.37. Every
  night that has one has this, Season 3 included — which is why the file-in still played
  there.
- `detail.robes: 'before'` on the **phase header**, added by iteration 30. A night generated
  before that iteration has no `detail` on its header at all, `robesFor` answered null, the
  scene was built with no `hooded` flag, and `stageCast` — which unions a shot's beats'
  audiences, and the header's audience is the whole room — drew three Toads seated at the
  table in their own seat colours **with their name tags on**. One beat later the door swung
  in to introduce them anonymously.

So the reveal was spoiled by the frame in front of it, on a day whose log could not say
otherwise. **Watched failing first**, on a hand-built old-shaped log — a header with no
marker, an arrival after it — before a line of `robes.js` was touched: `robesFor` on the
header came back null, and both new `index.html` checks failed for that reason.

## The fix: a forward look, but only underneath the marker

Iteration 30 deliberately refused to look forward, and its reasoning was sound as far as it
went:

> From the header, the arrival is *forward*, and while a day generates the header reaches the
> player before the arrival exists — so that fix would have worked on a reloaded day and
> failed on the run where the bug was reported.

What neither of us noticed is that **the two cases are complementary, not competing**. While
a day generates there is no arrival to find and the marker answers; on a day loaded from
disk, on a rewind, on any replay, the arrival is already in the list and can answer for a
header that has no marker to read. Neither can be wrong about the other, because the search
only fires when the entry it needs is already there.

`arrivalAhead(list, index, target)` is that search and it is bounded three ways, none of them
an optimisation:

- **Forwards only, and it stops at the arrival.** It does not read the rest of the day.
- **The same `phaseId`** — the scan gives up the moment the phase changes. Without it a
  chamber door at seven would hood the afternoon in the castle hall, which shares no room
  with it but shares a log.
- **The same `roomId`** — one arrival hoods one room.

And one condition that reads as a technicality and is not: **an entry with no `phaseId` is
not searched forward from at all.** The bound is part of the rule, so an entry that cannot
say which phase it is in cannot satisfy it. That costs a real day nothing — `phaseId` is on
the phase header in the very first commit of this repo, long before any of this — and it is
what keeps iteration 30's own checks honest, since its hand-built entries name no phase.

The fallback returns `animating: false`, so the beat holds frame **zero** of the arrival —
the empty chamber — exactly as a marked header does. Only the arrival line itself ever runs
the file-in, which is already how `animates(data)` reads it, so nothing downstream needed a
second thought.

## Iteration 30's checks stayed green, and one comment did not

No assertion of iteration 30's was edited and all of them pass. One of them survives for a
reason worth writing down rather than by luck: it asserts `!robesFor(entries, 'a1')` for an
unmarked line **between** the header and the arrival, and in a real log such a line *should*
now be hooded — the Toads have not come in yet. It stays null only because those hand-built
entries carry no `phaseId`.

So the assertion is untouched and the **comment above it was rewritten**: it used to end "a
day saved before the marker existed therefore replays exactly as it did", which is precisely
what this iteration reverses. Leaving a comment that says the opposite of the behaviour is a
trap for the next reader, and the three new checks are named in its place.

## The other two iterations with the same footprint

The plan asked for these to be **checked and reported**, not fixed. Both were, and neither is
reachable the way this one was — for two different reasons.

**2.36's choosing has nothing recorded to look forward to.** `choosingFor` hangs on
`detail.eyes: 'closed'` / `'open'`, `detail.touched` and `detail.walk`, and **all four
arrived in the same iteration**: a log without one is a log without all of them, and the
shoulders are only in `mollys-mind`, unmarked, on a day older than that. There is no younger
marker of the kind `detail.robes: 'arrival'` was here — that is the whole reason the robes
fallback exists, and the choosing has no equivalent. The failure mode is also the opposite in
kind: an old day-1 choosing plays as an ordinary Round Table scene, everyone seated with
their eyes open. **Nothing is revealed** — the roles are in `mollys-mind`, which has an empty
audience and never reaches a stage — so it is a missing animation, not a spoiler. Confirmed
and left, as the plan expected.

**Iteration 27 / 3.1 is reachable in one half, and that half must not be taken.** The plan
says it is "genuinely unfixable from the log", and the conclusion holds, but the reading is
worth sharpening. Most of 3.1 is beyond any reader: the taken player was metaprompted every
round of the breakfast, spoke, was greeted, and Molly's "nobody was removed" is text a model
produced — those are lines somebody said. But the *visual* half **is** technically reachable:
the removal announcement is later in the same phase, so a forward look could drop that player
from the header's cast.

It would be the wrong fix, and saying why is what makes the new rule a rule rather than a
trick. **The robes fallback makes the stage agree with what the log means** — the arrival
line says the Toads have not crossed the floor yet. A 3.1 fallback would make the stage
disagree with what the log **says**: the player is in the header's own audience, was talked
to, and talked. Hiding her would leave Sedge's line and Molly's line contradicting each other
with the stage now contradicting the audience list too — which is the disagreement 3.1 was
reported as, from the other side. Confirmed and left.

## What stops it coming back

- **The check that matters is the old-shaped log**, in both places: the arithmetic one in
  `tests/index.html` and the real player in `tests/ui.html`, where the header beat is
  asserted to have no lit frog and no name in the markup — the same two assertions iteration
  30 made for a newly generated night, now for a night with no `detail` on its header at all.
- **The live-generation case is asserted as its own check**, next to it: a header whose
  arrival is not in the list is still null, and the marker on its own still answers with
  nothing after it. If a future edit ever turns the fallback into a replacement, that check
  is what fails.
- **Each bound has a case.** A different phase, a different room, an entry after the arrival,
  and an entry with no phase at all — four logs, four nulls, one check.
- **The rule is in `CLAUDE.md`**, beside the header trap that has now cost three bugs, with
  the three conditions attached to it: bound it, fall back rather than replace, and only for
  something the log already means.

## Left out

- **A night generated before 2.37 still plays as it did.** It has no arrival line, so there
  is nothing to fall back to — the header answers null, and so does the arrival that is not
  there. That is the residue of this bug and it is genuinely unreachable: nothing in the file
  could say otherwise. Regenerating the day is the only fix, and it is the same standing
  position every marker written at generation time has.
- **The fallback fires on any unmarked beat before the arrival, not only on the header.**
  In practice there is never such a beat — the engine appends the header and then, in the
  same opening region, the arrival — but if one ever appears it will be hooded too, which is
  what it should be. It is a rule about the window, not about the header, which is the one
  place this differs from the marker it backs up.
- **The bound is `phaseId`, so a day whose entries lost theirs would not be helped.** No such
  day exists — it is on the header in the first commit — and the alternative, treating a
  missing phase as "matches", hoods lines it has no business hooding.
- **Nothing was done about the cost of the search.** It is a walk forward over one phase's
  entries per call, and `robesFor` is called once per ceremony lookup per render. A phase is
  tens of entries; the choosing's own `for` already walks the log from the top on every beat.
- **With an editor, the header can still outlive the arrival it brackets** — and this makes
  that case slightly worse rather than better, because the fallback now depends on the
  arrival line surviving the cut as well as the marker. Without an editor, the default,
  `uncutCut` keeps both. Same standing limitation as every other ceremony line.
- **Iteration 30's record is left exactly as it is**, including its "Left out" entry saying a
  day already on disk still spoils its own reveal. It was true when it was written and it
  explains why the change this iteration makes was refused as a *replacement*; a record is
  what was known at the time. `CLAUDE.md`'s standing list is the live document and that one
  was rewritten.
