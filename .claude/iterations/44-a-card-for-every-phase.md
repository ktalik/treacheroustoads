# Iteration 44 — A card for every phase

**Points covered:** `PROJECT.md` section 5 (Improving the experience) point **1**.

> **1.** Make an animated title screen for each of the sections: Arrival by boats, Molly's
> intro, Morning chats, etc. For each screen, show Molly at the bottom of the screen, and prompt
> her to say something catchy and nonchalant about the phase starting.

## Built

```
src/world/title.js      new — titleFor() reads a header back and answers with the card;
                        titlePanel() is the card; isPhaseHeader() is the predicate that
                        says which line is a header at all
prompts/molly-title.md  new — the hour, the phase, the room, and no secrets
src/sim/agents.js       TITLE_SCHEMA + agents.phaseTitle(), purpose 'phase title';
                        clampToSentence() lifted out of shortTease(), MAX_TITLE_WORDS
src/sim/engine.js       mollyTitleLine() — the call, made *before* the header; the answer
                        rides detail.title on the header the phase already writes
src/sim/session.js      estimateCalls: +1 for every phase that opens with a header
src/sim/fakeModel.js    an answer for phase_title, every third one over-long
src/views/day.js        titleCard(beat), the layer in renderStage, TITLE_HOLD_MS in
                        beatDuration — as a maximum with the ceremony hold, never instead
assets/styles.css       .title-layer and its parts, three keyframes
tests/index.html        +23 checks — the lookup, the card, and the composition
tests/ui.html           +9 checks  — played through the real day view, on the one beat
                        that carries a title card and a hooded still at once
tests/sim.html          +6 checks  — a canary through two whole generated days
tests/estimate.html     +3 checks  — one line per phase, and none for the ending
```

Checks: **1624 → 1666**, all six pages green (index 692, sim 215, ui 501, game 106,
estimate 29, storage 123). Measured on this branch, on port 8794, while iterations 41, 42 and
43 were in flight elsewhere.

`PROJECT.md` is taken from the main working tree rather than from this branch's fork point,
the way iterations 27 and 30 took it and for the same reason: Konrad has added points and
`[TESTED]` markers since, and it is his file. `CLAUDE.md` is edited in place.

## The card is not a ceremony, and the Toads Meeting is why

Every phase but one already opens with a header — the `system` line that names the room as a
structure (1.15) — so there was a beat to hang a card on, and it is in **every day already
generated**. The obvious move was a sixth entry on the ceremony registry claiming every
header.

That would have been wrong, and the case that proves it is one beat: **the Toads Meeting's
header is already owned.** Iteration 30 put `detail.robes: 'before'` on it so the stage draws
frame zero of the arrival — an empty chamber — instead of three seated, named Toads one beat
before the reveal. The registry's contract is at most one animation per beat and first-in-the-
list wins, so two claims on that beat would have been a coin toss decided by array order.

So the card follows `chart.js` and `thoughts.js` instead: `titleFor(entries, entryId, ctx)` is
a pure lookup, `titlePanel(data, {animate})` is a node, and `renderStage` draws it over
whatever the stage is doing underneath, with no reference to `activeCeremony`. **The two
compose rather than compete**, and that is better than either alone: the Toads Meeting now
opens on its empty chamber *with* its title over it, which is what a title screen should look
like. `tests/ui.html` asserts exactly that on the real header beat — a card, three occupants,
every one of them at opacity 0 — and it is the check that was written first.

**A header is recognised by the shape of its payload, not by its sentence.** `isPhaseHeader`
tests for `detail.location` beside `detail.walls` and `detail.objects`; that triple *is* "this
line names a room as a structure". The header's text is `${time} — ${title}, ${locationName}`
and parsing it back would be the lie `chart.js` was written to avoid — worse here, because a
location name may itself contain a comma.

## The entrance is CSS, keyed once per beat, and there is no ticker

A card that fades in and holds needs no clock. `titlePanel` takes `animate` and adds
`is-settled` when it is false, which turns every animation on the layer and its children off
while still drawing the finished card — the contract the chart, the thought card and the
ending overlay all keep. The key is **`freshBeat` itself**, with no `titledKey` beside it: a
card is up for exactly one beat, so "the playhead moved" is the whole of "this card is
arriving". The `chartedKey`/`thoughtedKey` pattern exists because those two can outlive a
beat; this one cannot.

`tests/ui.html` proves the trap rather than the intent — it clicks the same log row twice,
which rebuilds the whole stage without moving the playhead, and checks the layer comes back
`is-settled`. Sixth animation on this stage, sixth time.

The one pacing change: a header beat has **no words at all**, so it fell back to
`MIN_BEAT_MS` and three seconds is not enough to read a phase name, a room and a line over
them. `TITLE_HOLD_MS` (5200) is scaled by the playback speed like every other duration, and
`beatDuration` takes it as a **maximum** with the ceremony hold rather than replacing it —
because the Toads Meeting's header now has both. (It is a still frame there, not an animation,
so in practice the title's hold is the one that binds; the `Math.max` is what stops that being
an accident.)

## Molly's line costs nine calls a day and cannot reach a prompt

One call per phase that opens with a header: **+9 on day 1, +8 on every day after**, at both
ends of the estimate. Measured on this tree at six players and ten actions a phase:

| | day 1 | day 2 |
|---|---|---|
| with an editor | 400 calls, estimate 256..650 | 324, estimate 209..487 |
| with none | 390 calls, estimate 246..640 | 296, estimate 200..478 |

Day 1's brackets are exactly the old 247..641 and 237..631 plus nine, which is the arithmetic
being right. The *actual* counts move by more than nine and in both directions, for the reason
already written down: `fakeModel`'s urgency cycle is consumed by every intent call, so
inserting calls anywhere shifts it and changes how many rounds each phase takes. A measured
count is only ever true for one tree.

Three rules hold the line itself.

- **It is not a host turn.** Molly does not attend most phases, and `CLAUDE.md` is emphatic
  that a phase with no `HOST_TASKS` entry needs `host: false` or she is silently placed in the
  room and listed as present in every prompt sent from it — the bug that put her in boat one
  (2.6) and then in the afternoon for a whole phase (2.28). This line goes through no
  `HOST_TASKS` entry, places her nowhere, and puts her in no audience. She is speaking to
  camera, over a card, into an episode nobody in the castle is watching.
- **It rides `detail.title`, never `text`.** `formatForPrompt` renders `entry.text` alone, so a
  line kept in `detail` is unreachable from a prompt and from a personal log — the property
  `detail.floor` (2.33) and `detail.touched` (2.36) already rest on. `tests/sim.html` verifies
  it rather than asserting it: a second canary is stamped into every `line` as it comes back
  from the model, and two whole generated days are then searched. It appears in **no** prompt
  of the 500-odd sent, in no entry's `text`, and in nothing a player's personal log can read;
  and it is asserted to have really been produced, on all seventeen headers of the two days, so
  the block cannot pass vacuously.
- **The call is made before the header is appended.** That ordering is what keeps the card a
  backwards-only lookup, which is the rule 2.36 wrote down and section 3 bug 4 qualified: while
  a day generates the player is handed each line as it arrives, so a card that had to look
  ahead for its own words would sometimes simply not appear. `tests/sim.html` asserts the call
  log's row for every phase sits above that phase's header.

**Her prompt is the most starved in the codebase, on purpose.** The hour, the phase title, the
room, the day number, and nothing else — no host log, no competition plan, no envelope. 2.24's
lesson was expensive: given material, Molly will use it, and she knows every secret in this
castle. The prompt asks for one sentence about the section *starting* and says in words that
nothing about what is going to happen in it belongs on a title card; `MAX_TITLE_WORDS` (14) is
in the schema description, and because a schema description is a request rather than a
guarantee the answer is clamped by `clampToSentence` — `shortTease`'s own arithmetic, lifted
out and shared, so an over-long line is cut back to its **first sentence** rather than chopped
mid-phrase and still reads as something a host would say. `fakeModel` returns an over-long line
every third call, so a dry run walks the clamp.

**A failed line is skipped, not fatal**, exactly as a failed reflection is (2.49) — the day has
never stopped for a decoration. That has one visible consequence and it is asserted: a model
that never recovers now burns three attempts on the title line before the call that actually
stops the day burns three more, so `tests/sim.html`'s "gave up after exactly three attempts"
is written as a multiple. What is being checked — `withRetry` gives up at three — is unchanged.

## A day already on disk shows the card

Everything but Molly's line comes off the schedule and the log: the hour off the header's own
`time`, the phase title off `phasesForDay`, the room off `getLocation`. A header with no
`detail.title` therefore draws the full card with the line simply absent — not an empty box,
which would read as a fault. Iteration 35 exists because a fix reached only newly generated
days, and section 3 bug 4 came back for the same reason; this one had to reach the days that
are already there, and `tests/ui.html` asserts it on a real header from before this iteration.

The one day it does not reach is a day **2** generated before 3.7 merged breakfast into the
greeting: its `breakfast` header names a phase the schedule no longer has, and a card names a
phase. Guessing a title from the phases either side would put the wrong words on screen in
52px type, which is worse than an unadorned beat. Same standing position as a checkpoint
written against an older schedule.

## What the screenshots decided

Three things, all invisible in the DOM at 1536×760.

- **`bottom: 3.6rem` is 90px.** CLAUDE.md's "layout sizes must not be in `rem`" rule, paid for
  again: at the 156% type scale that put Molly a third of the way up the frame, standing on the
  cast's name tags. She is at `bottom: 14px` now, in px.
- **The first veil was too weak to make the card the subject.** A title screen that leaves the
  room at full strength reads as a caption someone forgot to position. The gradient is darkest
  top and bottom, where the words and Molly are, and lightest through the middle band, which is
  where the cast stands in every room — so the hall still reads as a hall full of frogs and the
  Secret Chamber still reads as an empty chamber, but for the four seconds a phase opens with,
  the words are the picture.
- **The card overlaps the caption, and that costs nothing.** The caption says the room, the
  hour and the phase; the card above it says all three, much larger. It is a duplicate showing
  through a 0.97 veil rather than something lost — unlike the thought card, which covers a
  caption saying something the card does not.

The scratch page both shots were taken from needed the app's own `topbar`/`.app` shell to be
faithful: mounted into a bare `<div>`, the player is not a fixed-height app and the stage
frame runs off the bottom of the window. Worth knowing for the next screenshot.

## Where the plan was wrong

- **"A header beat has no words, so it falls back to `MIN_BEAT_MS` — about three seconds, which
  is roughly right for a title card."** It is not. Three seconds covers the phase name and
  runs out somewhere in the middle of Molly's line; 5.2s is comfortable and the speed slider
  covers the rest.
- **"Her line beside or above her."** Above is wrong and the reason is structural rather than
  aesthetic: a box above a frog's head is what a speech bubble *is* on this stage, and this
  line is not a moment in the room. Beside her, in italics, with no box at all.
- **The plan's `tests/sim.html` note — "Molly's title line never reaches ... any entry a room
  can read" — is too strong to be true.** The line *is* on an entry a room can read: it rides
  `detail.title` on the header, whose audience is everybody in the room. What cannot happen is
  that it reaches a **prompt** or the **text** of any line, and that is what the canary block
  asserts. Writing the check the plan's way would have failed honestly and then been weakened
  until it passed, which is the worse outcome.
- The plan said the ending phase "already has a screen of its own, so it needs no title card".
  Right, and it needs no *charge* either: `estimateCalls` skips it by the same `ENDING_PHASE`
  test that already gives it `present = 0`, and `tests/estimate.html` asserts the ending screen
  still costs nothing at all without an editor.

## Left out

- **The card cannot be turned off.** Nine title screens a day at 5.2 seconds is about
  forty-five seconds of episode, on top of 2.41's cards. There is no preference for it, for the
  same reason there is none for the thought cards: that is the owner's decision rather than an
  implementation one, and the speed slider already scales all of it.
- **An editor can cut the header the card hangs on.** The standing limitation of every derived
  overlay in this codebase. With no editor — the default — `uncutCut` keeps every visible beat
  and every phase gets its card; a season with one hands the phase to a model that may drop the
  header like any other line, and the phase then opens as it always did. Worse here than for a
  ceremony, because the header is also what the *robes* hang on: cut, that beat loses both.
- **A day 2 generated before 3.7 gets no card on its breakfast.** Above, and there is nothing in
  the file that could say otherwise.
- **The line carries no emotion**, so Molly wears her `HOST_APPEARANCE` face on every card. She
  is the one figure in this game with a permanent expression (`HOST_EYES`), which is exactly
  why that reads as character rather than as a mood contradicting a badge — but it does mean
  nine identical Mollys a day. An emotion field would be one enum, as 2.38 showed.
- **She is drawn standing, not walking on.** The point says "animated title screen"; what is
  animated is the veil, the title block rising, and Molly fading up under it — a CSS entrance,
  which is what the no-ticker rule buys. A figure that walks into frame would need a position,
  a ticker and view state, which is the ceremony machinery this deliberately is not.
- **The card is centred for one cast size and every other one too.** Unlike the chart it does
  not grow with the room, because nothing on it depends on the cast — which is also why it is
  the same card in a boat of five and in a hall of nine.
- **Nothing measures whether she kept it short.** `clampToSentence` holds the *length*; whether
  the sentence is catchy, nonchalant, or about the right thing is prose, and the same standing
  gap as "nothing measures whether Molly kept the morning short" (2.24).
- **`tests/ui.html` will not run under a large `--virtual-time-budget`.** At 200000 and above it
  dumps nothing at all and reports `NO TITLE`; at the default 90000 it passes. That predates
  this iteration — `sh run-tests.sh` has to be run at the default for `ui` and at 200000 for
  `sim`, which is two invocations, not one. Worth a note in `run-tests.sh` one day: a per-page
  budget rather than one for the run.
