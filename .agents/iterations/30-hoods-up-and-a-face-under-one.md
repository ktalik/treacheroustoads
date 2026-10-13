# Iteration 30 — Hoods up, and a face under one

**Points covered:** `PROJECT.md` section 3 (Current bugs) points 4 and 5.

> **4.** The Toads are visible around the table, before the robe animation begins. Fix that!
>
> **5.** The robed Molly (at the end of the Toads Meeting) has to have its head visible.

Both are iteration 23's work, both are about the same `robe()` primitive, and they pull in
opposite directions — which is why they were one iteration. **The Toads must not be
identifiable under a robe; Molly must be.** Getting one right by weakening the other would
have been a regression dressed as a fix, so the two guarantees are now separated
structurally rather than by care: the option that shows a head cannot be handed a seat.

## Built

```
src/sim/engine.js       detail.robes: 'before' on the Toads Meeting's phase header —
                        the marker that brackets the arrival from in front
src/world/robes.js      robesFor answers on two markers now, and says which one:
                        {hooded, animating}
src/world/ceremony.js   ROBES.animates reads that; ROBES.stillT — a new optional member,
                        the `t` a non-animating beat is painted at and held
src/views/day.js        renderStage paints a still frame when a ceremony owns a beat it
                        does not animate
src/world/iso.js        robe(x, y, {host}) — a frog in the opening, HOST_APPEARANCE in
                        HOST_COLOR, drawn behind the cloth and behind the cowl;
                        ROBE_HEAD_LIFT, ROBE_HEAD_SCALE
src/world/sealing.js    her robe is host: true, posed hood back
src/world/staircase.js  the same, twenty seconds later — the staircase decision, below
tests/index.html        +4 checks — the two markers, the still frame, the head
tests/sim.html          +1 check  — the engine writes the marker, on the header and
                        nowhere else, on a whole generated day
tests/ui.html           +5 checks — the header beat in the real player (the check that
                        would have caught bug 4), her head in the hood, and on the stair
```

Checks: **1307 → 1317**, all six pages green (index 556→560, sim 207→208, ui 342→347,
game 104, estimate 25, storage 73). Measured on this branch, on a port of its own, while
iteration 29 was landing on master.

`PROJECT.md` is taken from the main working tree rather than from this branch's fork point,
the way iteration 27 took it from master and for the same reason: Konrad has added points
and `[TESTED]` markers since, and it is his file. `CLAUDE.md` is edited in place instead,
in sections iteration 29 does not touch, so the two sets of additions merge rather than
one overwriting the other.

## Bug 4 — the frame in front of the reveal had already given it away

The plan's diagnosis was right, and it is iteration 27's mechanism a second time.
`stageCast` builds a shot's cast from the **union of its beats' audiences**; the phase
header is appended first and its audience is the whole room; the Toads Meeting's header and
its arrival are in the same room and therefore in the same shot. So the header beat drew
three Toads sitting at the table, in their own seat colours, **with their names on**, one
beat before the door swung in to introduce them anonymously.

Reproduced before anything was changed, by rendering that beat with the marker withheld:
Sedge, Hazel and Bramble round the table, name tags and all. The reveal is a thirteen-second
animation whose entire content is "we cannot know who they are", and the frame in front of
it was a labelled diagram.

### The fix, and the two places the plan needed correcting

The plan's shape was right — `robesFor` answers on the header too, hooded but not
animating, and `animates` is what the registry already has for exactly that distinction.
Two details of it were not.

**First, "look backwards only" is not a preference here, it forbids the obvious
implementation.** The plan said to bound the window by the marker on the arrival entry.
From the header that is a look *forward*, and while a day is generating the header is
handed to the player before the arrival exists — so the fix would have worked on a reloaded
day and failed on the run where the bug was reported. The marker therefore goes on the
**header itself**, written by the engine, and `robesFor` reads it off the entry it is asked
about and no other. That is also the shape every other ceremony marker in this codebase
already has, and `detail.eyes: 'closed'` / `'open'` is the exact precedent: the choosing is
bracketed by markers on the lines around it.

**Second, `animates: false` does not paint anything, and nothing in the registry said what
should.** `renderStage` only built a ceremony's scene when `animates` was true; a
non-animating beat got `sceneOptions` and no `paint` call at all. That is right for the
choosing — a shut-eye beat is an ordinary scene that has been told about the eyes — and no
use here, where the header needs the robe module to hide the frogs and blank the names. So
the registry gained a second optional member beside `overlay`:

> `stillT(data)` — the `t` this beat's frame is painted at and held, or null for "paint
> nothing".

`ROBES.stillT` is **zero**, and the plan's sketch of what frame zero looks like was wrong
in a way worth recording: it says "the header then draws figures hooded at the door". There
is no such frame. The first figure sets off at `t = 0`, `fileInWindow(0, n).from` is 0, and
`robesFrame` gives a figure that has not moved `robe: 0` and `body: 0` — so frame zero is an
**empty chamber**. That turns out to be the better answer rather than a compromise: the
header's job is to name the room as a structure (1.15), and a room nobody has walked into
is exactly what the log says is there. It also removes the spoiler completely — no frog at
any opacity, no name in the markup — instead of dressing it up.

The header still does its own job, which is why this is not fixed by skipping the header the
way the ending phase does: walls, table, door and caption are all still on screen, and
`tests/ui.html` asserts it.

## Bug 5 — a faceless cowl collecting the envelope

`robe()` had no hood option and both places that draw a robed Molly called it with the cowl
up, so the figure who comes in for the envelope — and the one on the ending stair — was
indistinguishable from the three anonymous figures who had just left. The plan's reading was
right and the machinery was mostly there: `pose({hood: 1})` already collapses the cowl onto
the collar; what was missing was a head.

`robe(x, y, { host: true })` draws `frog(0, 0, { host: true, color: HOST_COLOR })` as the
group's **first** child. Three things fall out of that placement, and they are the whole
design:

- **The cloth and the cowl are opaque and drawn after it**, so with the hood up she is the
  faceless cowl she always was and only a hood posed back shows her. There is no second code
  path and no clipping.
- **`frog()` draws from the feet up**, so only what rises past the cloth is seen. No head
  had to be drawn a second time, which means her `HOST_BROW` and `HOST_EYES` in the hood are
  the ones every other scene draws her with — asserted by comparing the two `innerHTML`s
  rather than by listing the traits.
- **The option is a flag, not an appearance.** It takes no seat, no build and no colour; the
  frog it draws is hard-wired inside `robe()`. There is no argument to smuggle a seat
  through, so no way of calling this can make a Toad identifiable. 2.37's
  byte-identity-across-permuted-seats check for hooded figures is untouched and still green,
  and there is now a check next to it saying a plain robe has no head and `{ seat: 4 }`
  changes nothing.

Two numbers are floors rather than taste, and both came out of screenshots at 1536×760:

- **`ROBE_HEAD_LIFT` (13) clears the *bunched cowl*, not the cloth.** At the bare anchor her
  grin is behind the collapsed cowl, which is opaque, and what is left is eyes and brows over
  a collar. That is precisely the frame `SHED_FROM` exists to avoid at the Toads' reveal
  ("we see their faces" wants the mouth) — except that her robe never fades, so nothing
  would ever have finished the job. The first attempt at 9 looked fine at stage scale and
  was wrong at 7× zoom; the check is arithmetic against `ROBE_HOOD_COLLAPSE` and
  `ROBE_COLLAR_Y`, not against the number.
- **`ROBE_HEAD_SCALE` (0.86) is under 1.** At her own 1.62 the widest part of her body sits
  level with the shoulder seam and her outline crosses the cloth's edge — a visible sliver at
  the right shoulder in the comparison shot — and the figure reads as a barrel with a face on
  it. Drawn a little smaller, nothing crosses the seam and what clears the cloth is a head.

### The staircase decision: the head goes there too

The bug names the Toads Meeting, but `staircase.js` draws her from the same primitive
twenty seconds later. Both were screenshotted, hood up and hood back, and the head wins on
three grounds:

- **Continuity is the argument the plan makes, and it holds.** She takes the envelope with
  her face out and then climbs; a cowl going back up between two consecutive shots reads as
  a fault rather than as a choice.
- **The card beside her says "Molly climbs."** A faceless figure contradicts the one piece
  of prose on the screen.
- **Nothing was ever hidden there.** The stair is a screen she is alone on and named on. The
  anonymity `robe()` exists for has no work to do, and hood-up she was indistinguishable from
  a Toad — on the last frame of the episode.

"She is climbing away from us into the dark" is the case for keeping the hood, and it is a
real one, but it is atmosphere against a caption that names her. The check lives in
`tests/ui.html` rather than in `index.html` because it is about what the *ending screen*
draws, not about the primitive.

## What stops each of them coming back

- **The check that would have caught bug 4 is in the real player**, on the real header beat,
  and it asserts the two things the bug was: no lit frog and no name in the markup. It also
  asserts the header still documents its room, so a future "fix" that suppresses the header
  fails it.
- **The marker is asserted from both ends.** `tests/sim.html` generates a whole day and
  checks the engine wrote it, on the header, immediately before the arrival, naming nobody,
  giving no count, and on no other phase's header; `tests/index.html` checks `robesFor`
  answers hooded on it, animating on the arrival alone, and null on an unmarked line in the
  same room — which is what makes a day saved before this replay exactly as it did.
- **`stillT` is checked as a contract, not as a behaviour.** Exactly one entry on the
  registry has one, it returns null for a beat it *is* animating, and the check that used to
  read "only the choosing answers across a window it is not animating" now names both and
  says how they differ. The next animation that wants a still frame has a worked example and
  a test that will notice a second `stillT` appearing.
- **`host: true` cannot be aimed at a player**, and that is the guarantee rather than a
  convention: there is no seat argument. The 2.37 byte-identity check is unmodified.
- **`.iso-frog` stopped being the test for "attends this phase".** Three checks counted bare
  `.iso-frog` nodes to prove Molly is not an occupant, and a head in a hood is one. They are
  `[data-occupant]` now — the attribute only `renderScene` stamps, and only on what it seats
  — which is what those checks always meant. Anything new about who is in a room wants the
  same selector.

## Left out

- **A day already on disk still spoils its own reveal.** The marker is written at generation
  time, so a night generated before this has none, `robesFor` answers null, and that beat
  draws the Toads seated and named exactly as it did. Regenerating the day is the only fix —
  the same standing position as a day 2 generated before 3.1. It is tested as a case rather
  than left to chance.
- **Only the Toads Meeting's header is marked.** It is one `phase.id` conditional on the one
  header the engine writes. A general "hide the cast until the phase's first line" was
  rejected: a header documents the room as a structure (1.15) and nothing about who is in it,
  and any other phase that ever opens on something the room must not see yet wants its own
  clause and its own reason.
- **With an editor, the header can outlive the arrival it brackets.** A season with one may
  drop the arrival line and keep the header, and the shot is then an empty chamber followed by
  three seated Toads appearing from nowhere. Without an editor — the default — `uncutCut`
  keeps both. Same standing limitation as every other ceremony line, one step worse because
  two beats now depend on each other.
- **The head in her hood carries no name.** She is not an occupant in either scene, so there
  is no `.iso-label` for her; she is recognised by her face, which is what `HOST_BROW` and
  `HOST_EYES` are for. A name tag would be a fourth node the two paint functions own and
  remove, for a figure the caption already names.
- **The hooded silhouette still reads more like a tub than a cowled person**, and the
  reviewer's note stands. It was deliberately not touched: the head goes *behind* the cloth
  and the cowl, so every constant in `robe()` is the one 2.37 measured and screenshots before
  and after are identical wherever the hood is up. `PROJECT.md` section 5 point 3 is the
  point for it — a robe-shaped opening, and eyeballs drawn inside it — and it is a redesign of
  the shape rather than a tweak. What this iteration can report is the direction: **with a
  head in it the figure reads better, and hood-up it is unchanged.** The mid-file-in frame is
  still a procession of tubs crossing a floor.
- **`ROBE_HEAD_LIFT` and `ROBE_HEAD_SCALE` are one pair for one build.** She is the only
  figure that will ever have them, so they are constants rather than a function of the frog
  inside — but that is true only while `host: true` is the only door, which is the same
  sentence as the guarantee.
- **The still frame is painted on every render, not once per beat.** It has no ticker, no
  animation and no position, so there is nothing to replay and nothing to keep in view state
  — the fourth shape in CLAUDE.md's "everything that animates does so once per beat" family,
  and the one that needed none of the machinery.
