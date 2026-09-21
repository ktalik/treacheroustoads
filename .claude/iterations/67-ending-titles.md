# Iteration 67 — Ending titles: the notebooks roll by

**Points covered:** `PROJECT.md` section 20 — its one paragraph, `[DONE]`.

> At the end of every episode, make an "ending titles" section, but instead of showing titles,
> list all players' personal notes, and scroll them slowly for the viewers' convenience.

**Suite: 2679 → 2721 on this branch, all six pages green.** index 1162→1182, ui 744→765,
estimate 57→58; sim 321, game 156 and storage 239 unmoved. **After merging master (iteration
66, team dots): 2753, all green** — index 1198, sim 321, ui 781, game 156, estimate 58,
storage 239. The merge conflicted in `day.js` (one import line each) and in `CLAUDE.md`'s
status sentence and "Still to build" list; both lists were kept and the status paragraph was
checked by eye for doubling.

**Day 1 call count: unmoved, measured.** 611 / 600 at six players with and without an editor,
751 / 740 at ten, bracketing 368..1045, 357..1034, 371..1567 and 360..1556 — byte-identical to
the figures `CLAUDE.md` carried before. Not one line of `src/sim/` changed.

---

## What landed

The ending card is now the **first thing in a roll**. `endingCard` in `staircase.js` builds
`.ending-layer > .ending-roll > [.ending-opening > .ending-card, .ending-credits]`: an opening
block exactly one frame tall keeps the card where it has always stood, and under it — off the
bottom of the frame — an "Ending titles / What they wrote down" heading and one block per
player: the name in its seat colour, the short model in bold capitals beside it, and the
notebook with its own line breaks kept. After `CREDITS_DELAY_MS` (8s at 1×) the whole roll
climbs the card's own column at `CREDITS_PX_PER_S` (18px/s) until the last notebook's bottom
sits at the bottom of the frame, and stays there. The stair behind it turns its own three turns
and comes to rest, exactly as it did.

### Files touched

| File | What |
|---|---|
| `src/world/credits.js` | **new.** `creditsFor` (who is listed, and what they wrote), `rollOffset` / `rollMsAt` / `rollRemainingMs` (the clock, pure), `creditsList` (the node), `measureRollEnd` (the one layout read) |
| `src/world/staircase.js` | `endingCard(data, {animate, credits, offset})` — the roll, with its own `roll(px)` and `rollEnd()` |
| `src/world/ceremony.js` | one comment: what the overlay's options now carry |
| `src/views/day.js` | `state.roll`; `startRoll` / `tickRoll` / `stopRoll`; `rollLeftMs` in `beatDuration` and at the top of `advance()`; reset beside every `state.word = 0`; `endingCredits(beat)` into the overlay |
| `assets/styles.css` | the roll, the opening block, the credits column, and the `is-rolling` soft edges |
| `tests/index.html` | +20: the lookup, the clock, the node |
| `tests/ui.html` | +21: a real day played through its ending, and a probe at the owner's frame |
| `tests/estimate.html` | +1: the ending still spends no call on the real engine |

---

## The design choice: the tail of the ending beat, not a phase

The plan leaned (B), a new phase after `ending`. **It is (A)**, and the reasons are all things
the plan's list of cons did not reach:

- **A phase is a line on the log, written at generation time**, so not one day already on disk
  would have had titles until it was regenerated. That is section 3 bug 4's lesson, paid for
  five times since. As a derived overlay the titles read `log.notes`, which every day has
  carried since milestone 1: **every ending Konrad already has rolls its titles on the next
  reload.**
- **A completed day's checkpoint points one past the last phase.** `restoreDay` resolves
  `phaseId` first and falls back to `phaseIndex`, and at the end of a day `phaseId` is null and
  the index is `phases.length`. Append a phase after `ending` and that index names the new
  phase: a checkpoint that meant "the day is over" would mean "resume at the titles". Nothing
  would break visibly today — `resumePoint()` returns null for a day whose status is
  `generated` — but it is a change of meaning for data already written, held off by one guard.
  The plan listed "checkpoint resolution" as a con to handle; it is a reason not to.
- **It needs nothing from the engine.** No `schedule.js`, no `estimateCalls`, no id list in
  two test pages, no `host: false`, no header question. The one thing the phase would have
  bought is a step in the timeline, and that is recorded under "Left out".

What it cost: the ending beat is now held open for as long as the roll takes, which is the one
thing about it that had to be designed (below).

## The roll is the karaoke's kind of position

The plan said "the scroll is an animation with a position, so it belongs on the ceremony
machinery (`state.animT`, one ticker)" **and** "pausing must freeze the roll". Those two
contradict each other: **the ceremony ticker does not pause.** `stopPlayback` stops the karaoke
and nothing else; every registry animation runs on the wall clock from the beat's start to its
end whether or not you are playing. Pausing on the choosing does not stop Molly's walk.

So the roll went the other way — it is `state.word`'s kind of state, not `state.animT`'s:

- `state.roll` is roll-clock milliseconds at 1×, advanced by `tickRoll` **only while playing**,
  by the real time since the last tick times `karaokeSpeed()` read every tick (so the slider
  takes effect mid-roll, and a stuttering tick shortens nothing).
- It is reset beside every `state.word = 0` — all six places the playhead moves — and nowhere
  else. `play()` resumes it (section 3 bug 3's rule, one more time).
- It moves its own node (`roll(px)`), never renders. A render caused by anything else rebuilds
  the roll at `rollOffset(state.roll)`.
- **The last beat of the day is held open for it.** This is the bug the design would otherwise
  have had: the ending's hold is the stair's 21.7s, then `advance()` finds no next beat and
  stops playback — which stops the roll half way up. `rollLeftMs()` measures what is left off
  the mounted node and goes into `beatDuration`'s maximum, and `advance()` asks it again first,
  because the slider can change how long is left. `tests/ui.html` checks playback is still
  going past the stair's hold and stops only after the roll has come to rest.

`ENDING.maxEnd` is untouched: the *stair*'s bound is still `STAIR_TURNS`. The roll's length is
measured rather than bounded, because it is a fact about the font and the frame and because
both `advance()` and `play()` render before they schedule — the premise `maxEnd` was invented
against (scheduling before any layout) does not hold on this path.

## Whose notebooks

**Everybody who played this day, read off the log** — in the audience of, or the actor of, a
visible line up to the ending — in seat order. The plan's hypothesis was the whole cast,
removed players included. That is wrong in a way the plan pointed at itself: section 15 carries
every notebook, a removed player's included, so the whole cast would roll the notebook of
somebody taken on day 2 on day 4 as though it were tonight's. `player.removed` would fix that
and is current state (`roleAt`'s trap: a rewatch of day 2 would change once day 4 was played).
The log is exact: the Round Table's loser was at breakfast and is listed; a player taken in the
night was removed before the day's first line (3.1) and appears nowhere.

- An empty notebook keeps its row and says "Nothing written down." in muted italics — "all
  players" read literally, and a missing name reads as a fault.
- No role and no removal marker, for the same current-state reason.
- Molly has no notebook.
- The model is on every row, as on the bubble's tab and the roster (2.32: a fact about the
  production).

## Measurements

At the owner's **1536 × 718** the stage frame is **1028 × 240**.

| | |
|---|---|
| card at rest | 179px tall — fits the frame, stands where it always did |
| credits column | 460px (the card's own `min(460px, 46%)`) |
| type | `.78rem` = 19.5px on a 30.2px line; 8 lines of the frame at a time |
| density | ~51 characters a line |
| speed | 18px/s at 1× — three fifths of a line, ~30 characters a second; a line crosses the frame in 13.3s |
| a dry-run day 1, 10 players, ~200 chars each (1998 total) | 2281px, **122s** at 1× |
| **worst case: 10 × 5000 chars** | **29,979px, 1507s at 20px/s; 1673s ≈ 27.9 minutes at 18px/s**; 7 minutes at 4× |

The worst case is longer than the whole of day 1 (20.6 minutes at ten players). It is the
point's own arithmetic — all the notebooks, slowly — and nothing caps it. See "For Konrad".

### Screenshots, looked at

Three at 1536 × 718, ten players, a dry-run day with hand-written notebooks of 0–400 characters
injected so there is prose to look at. Session scratchpad `it67/`: `start.png`, `middle.png`,
`end.png`. Taken before the merge with iteration 66, whose dots are on the roster and the
bubbles — neither of which the ending draws.

- **Start** — identical to the ending as 2.40 built it: the card in the right half, the stair
  turning on the left, nothing else. The notebooks are below the frame.
- **Middle** — the card has gone off the top; "ENDING TITLES / What they wrote down" and
  Bramble's notebook fill the column, name in green, `CLAUDE-SONNET-5` beside it. Eight
  readable lines, the top one fading into the frame's edge. The caption and the stair are
  untouched on the left.
- **End** — held on the last two notebooks, Marrow's one line and Nettle's "Nothing written
  down." in italics, the last line 1px above the frame's bottom and clear of the fade.

The stair runs from the top of the frame to the bottom between the caption and the column, as
it always has; nothing about the titles reaches it.

---

## Where the plan was wrong

- **"I lean (B), a new phase."** (A). The plan's list of (B)'s costs missed the two that decide
  it: a phase needs regenerating to exist on any day already on disk, and appending a phase
  after the last one silently re-points every finished day's end-of-day checkpoint at it
  (harmless today only because the view hides a generated day's resume point).
- **"The scroll … belongs on the ceremony machinery (`state.animT`, one ticker)"** and
  **"Pausing must freeze the roll"** — the two cannot both hold, because the ceremony ticker
  has never paused. The roll is `state.word`'s kind of position instead.
- **"`maxEnd`/`durationMs` from the content length."** The content length is not the roll's
  length; the roll's length is a layout fact (font, column, frame). A character-count estimate
  would be wrong in both directions, and wrong-short means playback stops mid-roll. It is
  measured off the mounted node, which is there whenever a beat is scheduled on this path.
- **"Including those removed today or earlier."** Earlier, no: section 15 carries their
  notebooks into every later day, so they would roll a stale notebook as tonight's. Today, yes
  — and the log is what tells the two apart, not `player.removed`.
- **"~30–40 CSS px/s at 1×."** That is film-credit speed. At this column it is 1–1.3 lines a
  second, 50–65 characters a second — skimming, not reading. 18px/s is ~30 characters a second.
- **"Stepping onto the beat again restarts it."** True, and the mechanism the plan implied (the
  ceremony ticker's `freshBeat`) would have got it subtly wrong: a log-row click on the beat you
  are already on does not change `freshBeat`, but it is `goToScene` — the playhead put somewhere
  fresh — so the roll resets exactly where `state.word` does instead.
- **"Screenshot at the owner's frame, about 1030 × 330."** It is **1028 × 240** at 1536 × 718.
  330 is `CLAUDE.md`'s older figure from before the transport and the timeline grew; the
  roster section already says 235.
- **"Notes on a day already on disk come from `day.log.notes`; during generation from
  `session.log.notes`" — verified, and one thing more:** they are the *same object* after a
  save (`saveDayProgress` stores `log.notes` by reference), so there is only ever one answer.

---

## Left out

- **A step in the phase timeline for the titles.** The price of (A); the transport steps onto
  the ending beat and the titles are its second half.
- **A cap on the roll's length**, or any selection of which notebooks or how much of each.
  That is a decision about content, and the point asks for all of them.
- **Scrolling by hand.** The layer is `pointer-events: none` like every overlay; a viewer who
  wants their own pace pauses, or opens the Players popup, which has the same notes.
- **Pausing the stair.** It still runs on the wall clock under a paused roll, like every
  registry animation. Making ceremonies pause is a change to all five.
- **Marking mentioned names in the notebooks** the way 12.1 marks them in a thought. It would
  be `mentionsOf` reused, and nobody asked.
- **A live run.** Every number is a dry run; whether real notebooks read well at 30 characters
  a second is a thing to watch.

## For Konrad

- **The worst case is ~28 minutes at 1×.** Ten full notebooks, which section 15 made a
  five-day budget, so a real cast will approach it around day 4–5. Levers: `CREDITS_PX_PER_S`
  (one constant), the slider (4× → 7 min), or a rule about what to show.
- **Whether 18px/s is "slowly" enough.** It was chosen to be readable for notes at ~30
  characters a second; slower multiplies the worst case.
