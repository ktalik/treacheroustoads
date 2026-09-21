# Iteration 66 — A team dot beside every name

**Points covered:** `PROJECT.md` section 19 ("Small improvements"), point 1. Marked
`[ITERATION 66]`.

> **1.** Show red circle or green circle indicator left to the player names, as soon as the
> Toads team is formed. Green = Frogs, Red = Toads. Make it visible "in-game", and on the
> message bubbles.

This is a **plan**, not a record. Everything below that has not been measured is a hypothesis,
and it says so. Contradicting this plan is a success; the record must carry a "where the plan
was wrong" section.

---

## What the point asks, read closely

Three places, one rule:

1. **"left to the player names"** — a filled circle *before* the name.
2. **"in-game"** — I read this as the **stage**: the `.iso-label` name tags drawn over the frogs
   (`frogLabel` in `iso.js`), and very probably the **top-left roster** too (`roster.js`), since
   that is the other place a name sits on the stage and CLAUDE.md's own "still to build" already
   says section 19 point 1 is the owner's answer to "a row with no plate is a Frog, and nothing
   says so". *Hypothesis* — if the reading is genuinely ambiguous between "stage tags" and
   "roster", do both; if doing both costs something real (the roster column is full, see below),
   say so in the record rather than silently dropping one.
3. **"on the message bubbles"** — the speaker's name on the bubble's **tab** (2.32 / 4.4 / 4.11),
   `speechBubble({speaker})` in `iso.js`. The act variant (2.29) has a tab too.

**"As soon as the Toads team is formed"** — before the choosing, nobody has a team and **no dot
is drawn at all** (not a grey one: "not formed yet" is the absence of a dot). After it, every
living player gets one: green or red.

## The one hard constraint: the moment, not the season

**`season.players[n].role` is the wrong answer that looks right** (5.12). It is current state,
so rewatching day 1's morning would show dots that did not exist yet. `roleAt(entries, entryId,
playerId, {roleBefore})` in `thoughts.js` already solves this — the moment off the log always,
the answer withheld until `detail.eyes: 'open'`, and `roleBefore` supplied by `day.js`
(`roleBeforeToday`) **only when `day.number > 1`**. Reuse it whole; do not write a second role
lookup. `preferences.js` (section 14 point 2) is the precedent for reusing it from a new place.

Hypothesis to verify: "as soon as the team is formed" = `detail.eyes: 'open'`, i.e. the first
beat after the circuit — the same answer 14.2 gave. If you think the dot should appear on a
different beat (e.g. the moment of each touch), argue it in the record.

## Secrecy — the things that must not break

- **1.4: the frog is not coloured.** A dot beside a *name* is not the frog. `tests/index.html`
  already renders scenes with roles dealt and asserts every `.iso-frog` is byte-identical; that
  must stay green, and the dot must live outside the `.iso-frog` node.
- **2.37: a hooded Toad is anonymous.** `paintRobes` blanks the label's `textContent` while a
  figure is hooded. A dot on that label would say *red* on a figure whose name is hidden — which,
  in the Toads Meeting, is "every figure here is a Toad", arguably already known, but it is also
  a per-figure mark that 2.37 was built to avoid. The dot must be blanked with the name (and
  parked/restored with it). Assert it at `robesFrame(0)` and mid-arrival.
- **Players never see it.** It is drawn from the log at render time; nothing is written to an
  entry, a beat, a scene or a prompt. `tests/sim.html`'s existing role-secrecy checks should be
  untouched; add nothing that reaches a prompt.
- **The choosing's shut-eye window**: `roleAt` withholds inside it, so the circuit never shows a
  dot on the touched frog. Assert that at a walk beat.

## Colours

`TEAM_COLORS` in `palette.js` (5.12) is the existing Frog/Toad pair, chosen outside the seat
palette with matched luminance. Hypothesis: reuse it for the dot — a dot is a *ground*, which is
what those were chosen as, not text (which is what `PREFERENCE_COLORS` are). Check the dot is
distinguishable against the dark stage and the bubble's dark fill; red/green alone is no
distinction for a colour-blind viewer, which 5.12 answered with words on the chip. A dot has no
room for words — say so in the record as a standing limitation rather than solving it unasked.

## Geometry — where the cost lands

- **Bubble tab.** The tab is measured into the box width (`tabW`), and its constants
  (`HEADER_CHAR_W`, `BUBBLE_TAB_H`, `BUBBLE_TAB_BASELINE`) are measured, not guessed. A dot
  before the name widens the tab horizontally. **`BUBBLE_HEADROOM` has nothing left to pay with**
  (CLAUDE.md, 4.12) — the dot must not make the tab taller. Hypothesis: a dot of roughly the name's
  x-height, vertically centred on the name, adds only width. Measure it; `tests/index.html` walks
  name/model pairs and asserts the tab never hangs off the box corner — extend that with a dot.
- **Stage labels.** `frogLabel` is SVG text anchored on the frog. A dot *left* of a centred name
  shifts the visual centre; decide whether the name+dot group is centred or the name stays centred
  and the dot hangs left. `frogLabelAt` / `moveOccupant` walk a name with its owner — the dot must
  go with it (Molly's walk at the choosing moves *her* label only, but check).
- **Roster.** CLAUDE.md says the roster column is **full at ten players** and that "the next
  thing anybody puts on a row comes out of the type — and the floor is 8px". A dot is that next
  thing. `rosterWidthSize` / `fitRoster` give ground on width automatically; measure what a
  ten-player roster at the choosing comes out at, at 1536×760 **and** the owner's 1536×718, and
  report it in the same tables CLAUDE.md uses. Hypothesis: the dot could *replace* the red
  `TOADS` plate on roster rows (section 14's plate says the same thing, louder); do **not** remove
  the plate without saying why in the record — it was asked for by name in 14.2. Your call, argued.
- **Molly** has no team and gets no dot, anywhere.

## Freshness

The dot is continuous state, not an arrival. It needs no entrance animation and therefore no key.
If you give it one, it must follow "everything animates once per beat, keyed off `freshBeat`" and
be checked with `getComputedStyle(...).animationName`, not the class.

## Tests to write

- `tests/index.html`: dot markup present/absent by moment (before choosing, inside shut-eye window,
  after `eyes: 'open'`, day 2 via `roleBefore`); byte-identical `.iso-frog` with dots on; hooded
  label has no dot; bubble tab width with a dot never exceeds the box; Molly never has one.
- `tests/ui.html`: rendered dot colour resolves to `TEAM_COLORS`; bubble path unchanged in height
  (headroom); roster at ten players still lists ten names at the owner's frame (measure in the
  1030×235 probe geometry, not the page's own 670px frame — see 10.2's note).
- Screenshot the stage at the choosing's end and on day 2 at 1536×718 and look at it.

## Out of scope

The thought card already has 5.12's team chip; leave it. The log panel and Players popup are not
"in-game"; leave them unless you argue otherwise.
