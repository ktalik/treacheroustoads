# Iteration 61 — Who wants to be a Toad

**Points covered:** `PROJECT.md` section 14 (Track the interviews and results), points **1**
and **2** — the whole section. Both `[DONE]`.

> **1.** When Molly conducts the first day interviews, show an UI at the top center of the
> screen - permanently floating until the Round Table ends. The UI shows player names, similar
> to the top left UI section. Every name is updated with players' interview answer - whether
> they are interested in joining the Toads team: "wants to join", "doesn't want to join", "no
> preference", colored: red, green, blue. Every value is asked as a structured strict output
> from every model.
>
> **2.** When Molly selects the Toads at the Round Table, the "preferences" UI is updated with
> assigned label: "Toads" (with red background) - similar look to what we use during the
> thoughts box "reasoning" popup. But only update the "preferences" UI after Molly did the
> full 2 laps.

Two commits: point 1, then point 2.

---

## What landed

**The value.** `INTERVIEW_ANSWER_SCHEMA` gained one required field, `toad_preference`, a
closed enum of `TOAD_PREFERENCES` (`wants` / `declines` / `none`). It is asked on **every**
answer of a visit, normalised through `normalizePreference`, and written as
`detail.preference` on the player's own `say` line in `mollys-chamber` — a room holding
exactly Molly and that player. `PREFERENCE_WORDS` is the one place the point's three phrases
are spelled.

**The panel.** `src/world/preferences.js`, the seventh overlay in the `chart.js` /
`thoughts.js` / `title.js` / `roster.js` family: `preferencesFor(entries, entryId, ctx)` is a
pure lookup over the log, `preferencePanel(data, {animate, arriving})` the node, `fitPrefs`
its one layout read. It draws a strip across the **top of the frame** — every player's name
in their seat colour, what they last told Molly in red/green/blue, and (point 2) a red
plate reading "Toads" once she has chosen.

**Which phases.** `preferences: true` on `interview` and `toad-selection` in `schedule.js`,
read through the same `phaseOf` lookup 5.1's title card takes. Day 1 takes no vote, so
`toad-selection` *is* day 1's Round Table and the strip is gone by the evening.

**Point 2 is `roleAt` reused whole**, as the brief said it should be. It already withholds
the answer until `detail.eyes: 'open'`, and the walk beat — the one the two laps play across
— sits *inside* that window, so "only after Molly did the full 2 laps" needed no new code at
all. `roleBefore` is deliberately not passed: it exists for a day whose log does not hold the
choosing, and this panel is only ever up on day 1.

### Files touched

| File | What |
|---|---|
| `src/sim/ceremonies.js` | `TOAD_PREFERENCES`, `PREFERENCE_WORDS`, `normalizePreference`, and the `detail.preference` write in `runOneInterview` |
| `src/sim/agents.js` | `toad_preference` on `INTERVIEW_ANSWER_SCHEMA` |
| `prompts/player-interview.md` | one bullet asking for it |
| `src/sim/fakeModel.js` | the three answers, cycled |
| `src/schedule.js` | `preferences: true` on two day-1 phases |
| `src/world/palette.js` | `PREFERENCE_COLORS` |
| `src/world/preferences.js` | **new** — the lookup, the panel, the fit |
| `assets/styles.css` | `.stage-prefs*`, and `.stage-prefs-cell[hidden]` |
| `src/views/day.js` | `prefsKey`, the lookup, the layer, `fitPrefs()` at the tail of `render()`, and the roster yielding |
| `tests/index.html` | +33 checks |
| `tests/sim.html` | +8 checks |
| `tests/ui.html` | +23 checks |
| `PROJECT.md`, `CLAUDE.md` | markers and documentation |

**Suite: 2433 → 2497, all six pages green.** index 1074→1107, sim 269→277, ui 710→733; game,
estimate and storage unmoved.

---

## The layout decision, and the numbers behind it

The brief said to measure top centre before choosing a layout, and that was right: **every
assumption I would have shipped was wrong in some direction.**

A scratch page mounted the day view inside a copy of `index.html`'s own shell at
**1536 × 760** (frame 1030 × 277), generated a real day 1 with `fakeModel` at four actions a
phase with no editor, and walked every beat of it with the transport's own "next line" button,
reading each `.iso-bubble`'s rect off the frame. Six players and ten.

| Phase / room | bubbles | left | right | highest top |
|---|---|---|---|---|
| The Interviews, Molly's Chamber (cast 6) | 34 | 30.0% | 69.9% | **31.6px** |
| The Interviews, Molly's Chamber (cast 10) | 58 | 30.9% | 69.9% | **31.6px** |
| The Interviews, The Castle (the invitation) | 1 | 55.1% | 71.5% | 95.0px |
| Round Table — the choosing (cast 6) | 9 | 42.9% | 69.2% | **28.2px** |
| Round Table — the choosing (cast 10) | 9 | 32.8% | 69.2% | **28.7px** |

Two conclusions, and they decided everything:

- **Horizontally the centre is gone.** No centred column of any width misses the bubbles. So
  5.13's answer (a plate in the empty left band) is not available, and neither is a column
  like the roster's. It had to be a **strip**.
- **Vertically there is a band, and it is the frame's own top padding.** 28.2px at the
  choosing is the worst case in the game's two most crowded-at-the-top phases, and it is a
  *width-independent* number: the viewBox is fitted with `BUBBLE_HEADROOM` included, so a
  bubble reaches the top of the *scene* and the 28px is the padding between that and the
  frame's border.

So: `PREFS_BAND_PX = 19` of content, 5px of plate chrome, bottom edge at **24px**. Measured
back through the real day view afterwards:

| | panel | clearance to the nearest bubble | type | rows | names shown |
|---|---|---|---|---|---|
| Interviews, cast 6 | top 1.0, bottom 19.4 | **12.2px** | 12px | 1 | 6 of 6 |
| Choosing, cast 6 | top 1.0, bottom 19.4 | **8.8px** | 12px | 1 | 6 of 6 |
| Interviews, cast 10 | top 1.0, bottom 19.4 | **12.2px** | 12→8px | 1 | 10 of 10 |
| Choosing, cast 10 | top 1.0, bottom 24.2 | **4.5px** | 8px | 2 | 10 of 10 |

**Nothing overlaps a bubble**, at either cast size, in either phase, on any beat.
`BUBBLE_HEADROOM` was not touched.

### The budget is a height, not a row count — and that is the whole design

The first working version pinned the strip to one row and scaled the type by the ratio of
what the cells wanted to the width there was. At ten players that shrank to the 8px floor and
then **dropped two names** for "and 2 more" — on the owner's own production cast size, in the
phase the point is about.

The fix is that **one row of 12px type and two rows of 8px type are both 19px tall**. So the
strip is allowed to wrap, `PREFS_SIZES` is a ladder from the largest size down to the floor,
and the first rung whose *wrapped* rows fit the band wins. Wrapped height is non-increasing in
font size, so the first fit from the top is the largest and no bisection is needed. Ten
players come out at 8px on two rows with the whole cast named.

Three things in `fitPrefs` are traps, and each cost a measurement rather than an argument:

- **The size is measured, not computed.** A size from `max × available / needed` is wrong by
  the **gaps**, which are in px and do not scale with the type — which is exactly how the
  one-row version lost two names that had room.
- **The fit reads the box's rect, never `scrollHeight`**, which is an integer: two rows of
  8.5px type measure 20.4 and report 20. A band this tight cannot leak a pixel, and that leak
  put the strip 1px into a bubble before it was found.
- **`width: max-content` on the panel is load-bearing.** An absolutely positioned box with
  `left: 50%` and no `right` has only the half of the frame to the right of that point as its
  *available* width, and a wrapping flex container's shrink-to-fit is bounded by it — so the
  strip came out **515px** wide, wrapped a cast of six onto two rows and a cast of ten onto
  three. That took an hour, and the symptom (`left=25% right=75%`) is what finally named it.

And one bug that only a screenshot could show: **`display: flex` on a cell beats `[hidden]`**,
which is only `display: none` from the UA stylesheet. Without a rule of its own, the names
`fitPrefs` drops stayed on screen — a twenty-player strip drew the whole cast with "and 4
more" underneath it. `.stage-prefs-cell[hidden] { display: none }` is the fix, and the
twenty-player case is the only one that shows it.

### The colours

`PREFERENCE_COLORS` is the fourth set outside the player palette, and it is **text** colours
rather than grounds — which is the point's own division: it asks for the values to be "colored:
red, green, blue" and for the *label* to have a "red background". That reading made the whole
thing easier and better: a wish and a fact never look like the same kind of thing, even on the
row of a Toad who asked to be one.

| | hex | luminance | on the plate | on the bare frame | nearest seat |
|---|---|---|---|---|---|
| wants to join | `#ff5c4d` | 0.295 | 6.3:1 | 5.3:1 | coral `#f08c74`, 64 |
| doesn't want to join | `#35a95e` | 0.299 | 6.4:1 | 5.4:1 | spring green `#4fd1a5`, 86 |
| no preference | `#4092e8` | 0.275 | 5.9:1 | 5.0:1 | cyan `#68c9e8`, 68 |

A saturated red cannot be made as bright as a saturated green, so matching the luminances
(8.9% spread) is what brought the **green** down to 23 from `TEAM_COLORS.Frog` — harmless and
arguably right, because this panel draws no Frogs badge, so green means *froggish* and nothing
else. `wants` is 42 from `TEAM_COLORS.Toad` on purpose: red means toadish in both places, and
`TEAM_COLORS.Toad` could not have been used as text anyway (4.1:1).

---

## Cost: nothing

The field rides an existing schema, so no call was added, and `fakeModel`'s counters are per
schema name so no cycle shifted. `interviewCost` is unchanged, and `tests/estimate.html`
reports the Interviews at **20..32** for six players and **32..52** for ten, with a real
dry-run day spending **27** and **43** of those — the same figures `CLAUDE.md` already records
for section 10 point 1. Point 2 is a lookup and costs nothing by construction, which the
estimate page holds by deriving the bracket from `interviewCost`.

## Screenshots

Three at 1536 × 760, ten players, no editor, looked at:

- **The Interviews, four of ten answered.** One row of 12px cells across the top: four with
  their answer in red, green or blue, six with a muted dash. Fennel's bubble starts 12px
  below it. Reads as an instrument rather than as something in the room.
- **The Interviews, the whole cast answered.** The strip has traded size for a second row and
  names all ten; the second row is centred under the first. Still clear of the bubble.
- **The choosing, after the two laps.** Ten names on two rows with three red `TOADS` plates,
  4.5px above Molly's bubble tab, with the floor chart in its own corner and the ring of frogs
  between them. The plate reads plainly at 8px because it is uppercase black on red.

A fourth, zoomed 3× off a probe, was what verified the three colours and the plate — at 8px in
a full-frame screenshot they are legible but not *checkable* by eye.

---

## Where the plan was wrong

- **"So: a ten-row list at top centre, permanently, will sit on top of somebody's speech."**
  Half right and it pointed the wrong way. A *list* would; a **strip** does not, because the
  band it needs is the frame's own top padding and no bubble can reach into it at any width.
  The plan offered three directions and the answer was none of them: not "yield like the
  roster", not `BUBBLE_HEADROOM`, and not the horizontal strip *as the plan imagined it*
  (which was one row and would have dropped names).
- **"a second row costs ~17px and there are 6.2 to spend"** — my own first write-up of the
  measurement, and wrong. A second row costs nothing if the *type* comes down with it, because
  the budget is a height. That single reframing is what let a cast of ten keep every name.
- **The plan's suggested `prefsFontSize`/`prefsCapacity` pair was written and deleted.**
  Computing the size from a width ratio is wrong by the gaps, and a per-cell capacity walk
  cannot answer a wrapping layout at all. What replaced them is a ladder and two rect reads.
- **"a horizontal strip … ten names is plausible at the frame's width."** Not at one row:
  ten cells of `Name doesn't want to join` want about 1230px at 8px against 986px of frame.
  Plausible only once wrapping was allowed.
- **The plan said the preference was "the answer to the second authored question" and asked
  which answer counts.** I put the field on **every** answer instead, which the plan listed as
  a possibility but did not favour. The deciding argument is not simplicity: a field on one
  turn gives nothing for the first half of a visit, nothing at all when that one call is the
  one that fails, and nothing on the turn where the player is answering her comment.
- **The plan expected `roleAt` might "want moving somewhere shared".** It did not. `world/`
  already imports from `sim/` (`thoughts.js` takes `TOAD`/`FROG` from `rules.js`), so importing
  `roleAt` and `teamLabel` from `thoughts.js` is a plain reuse and nothing moved.
- **The plan implied three new colours would be needed as chip grounds.** Re-reading the point
  — values "colored", label "with red background" — gave a better design and only one hard
  constraint (text contrast) instead of two conflicting ones (black-on-colour *and* matched
  luminance, which a dark red cannot satisfy).
- **Three things cost real time and none of them was in the plan.** Clicking a log row jumps
  to **beat 0 of that shot**, not to the line clicked (`Math.max(0, -1)` in the handler's
  fallback), so my first measurement harness measured the same frame 55 times and reported
  suspiciously identical numbers. `createSeason` with an `editor` model means the *editor* cuts
  the day, so my first "whole day" walk was 11 shots of 2 beats each. And the machine's disk
  filled to 34MB free mid-iteration — see below.

## Left out

- **A "Frogs" plate.** The point names one label and the strip has one row of frame; seven
  more plates would double the width of the widest thing on it. After the choosing, a row with
  no plate is a Frog.
- **A preference for turning the strip off.** Same standing position as the title card, the
  boat card, the roster and the thought cards: the owner's decision.
- **Showing the model behind each seat at the same time.** The roster yields for these two
  phases, so during them nothing says which model is which. Overlapping them was the only
  alternative.
- **Anything about casts above about sixteen.** At twenty, sixteen names and a count is what
  fits; the ones kept are the first seats, exactly as the roster's are. The real fix is 5.5's
  standing "the stage frame wastes about 40% of its width".
- **A whole-day call count diffed against master.** The bracket is what the brief asked to
  check and it did not move; the totals are argued structurally (no new call, no shifted
  counter) rather than measured on both trees.

## One thing for the owner, unrelated to the points

**Headless Chrome leaks a 2.5MB file into `/tmp` on most runs**, and `clean-chrome.sh` will
never touch them because they are not `tt-*`. They are component-updater downloads
(`<uuid>.tmp`, first bytes `Cr24`) that Chrome fails to move into the profile — the
`Move failed` lines in every `.err`. There were **1100 of them, 2.8GB**, with the filesystem at
100% and unrelated commands failing with ENOSPC; a `find /tmp -maxdepth 1 -name '*.tmp' -mmin
+120 -size +1M -delete` freed it. `clean-chrome.sh` was deliberately **not** given a broader
pattern — that file's own note says a broader `rm` there is the one change it must never take —
so this is written into `CLAUDE.md` as a judgement call rather than automated.
