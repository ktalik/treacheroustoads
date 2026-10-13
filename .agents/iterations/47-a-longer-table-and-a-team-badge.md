# Iteration 47 — A longer table, and a team badge

**Points covered:** `PROJECT.md` section 5 (Improving the experience) points **5, 11** and
**12**.

> **5.** Make a bigger breakfast table - one that could fit up to 10 players on one side, and 20
> players both sides.
>
> **11.** Make the "not yet highlighted" text of messages and popups, a bit darker than now.
>
> **12.** When showing "reasoning" boxes, show black "Frogs" text in a green background, above
> the player head, when the player is in the Frogs team, and "Toads" in a red background, when in
> Toads team. (Only when already after the Round Table)

## Built

```
assets/styles.css      `--word-unsaid` (#718d83) on `:root`, used by
                       `.iso-bubble-word` and `.thought-text`/`.thought-word`;
                       `.thought-team`, the badge chip
src/world/palette.js   `TEAM_COLORS` and `TEAM_INK`, outside the player palette
src/world/thoughts.js  `roleAt(entries, entryId, playerId, {roleBefore})` and
                       `teamLabel(role)`; every card gains `role`; the card
                       draws `.thought-team` above the frog
src/views/day.js       `roleBeforeToday`, passed into `thoughtsFor` as
                       `ctx.roleBefore` — and null on day 1, which is the point
src/world/locations.js the hall is now a function of the cast: `hallSides`,
                       `hallPlan`, `hallAnchors`, `hallStructure`,
                       `fitLocation`; twelve new constants; `sortBy: 'far'` on
                       the boat as well as the table
src/world/stage.js     `buildScene` takes the fitted room; `sortBy`/`sortPad`
                       replace the `shape === 'boat'` special case
tests/index.html       +39 — `roleAt` before, during and after the choosing, the
                       badge's markup, 1.4's byte-identity check again, and the
                       hall's whole geometry as numbers
tests/ui.html          +13 — the badge on a real card in the real player at day 1
                       and day 2, computed colours, 5.11's two boxes agreeing
tests/sim.html         +4  — the badge cannot widen what a player can read
```

Checks: **1831 → 1887** (`index` 768 → 807, `ui` 542 → 555, `sim` 225 → 229; `game` 106,
`estimate` 31, `storage` 159 all unmoved), all six pages green. No call count moved:
nothing here touches generation.

## 11 — one value, two boxes

`--word-unsaid: #718d83`, and it is a token rather than two literals because the two boxes
had **drifted**:

```
                            before      after     luminance
speech bubble, not yet said  #8aa79c    #718d83   0.354 → 0.242  (-32%)
reasoning card, not yet said #a9c2b9    #718d83   0.505 → 0.242  (-52%)
```

The card had no rule of its own at all — its unsaid words simply inherited `.thought-text`'s
colour, which was a third brighter than the bubble's — so the same sentence receded further
in one box than in the other. It does not any more, and the check that holds that reads the
token and both boxes rather than two hex strings.

It is **not** `--text-muted`. That token is the whole app's secondary text: every caption,
field label, log row and timestamp. Darkening it would have restyled the game to fix two
karaoke boxes. There is a check that it is still `#8aa79c`.

5.3:1 against both boxes' fills, so it is dim rather than illegible, and the three-way
ladder still climbs: unsaid 0.242 → said 0.802 → lit 1.0. Checked on the real stylesheet, in
`tests/ui.html`, by luminance rather than by literal.

**And the CSS nearly went in broken.** The comment above `.iso-bubble-word` already ended
with `*/`, so the new paragraph appended after it was stray text at the top level — Blink's
error recovery swallowed the rule *underneath* it, and the bubble's unsaid words fell back
to inheriting `--text` from `.iso-bubble-text`. Invisible in the card (which was fine) and
caught only because the new check measures the bubble too. Worth knowing that a broken CSS
comment fails silently and downwards.

## 12 — the badge, and the moment it belongs to

Green `#2f9457` for Frogs, red `#d6564a` for Toads, black `#08110e` on both, in
`palette.js` beside `ROBE_COLOR` and `SPOTLIGHT_COLOR` — the third pair of colours to live
outside the player palette and the third time for the same reason: a seat colour is the one
thing on this stage that says *who* somebody is, so anything that says *what* they are has to
come from somewhere else.

They are not picked by eye. Three things fixed them:

- **Black is legible on each**: 5.0:1 and 4.8:1 against `TEAM_INK`, which is the AA bar for
  text this size rather than the 3:1 a large label would get away with.
- **Neither shouts louder than the other.** Their relative luminances are 0.225 and 0.215,
  within 5%. A saturated red is naturally much darker than a saturated green, so a "matching"
  pair chosen by eye gives the Frogs a badge half again as bright as the Toads'.
- **Neither is anybody's seat.** 104 and 73 away in RGB from the nearest player colour;
  coral `#f08c74` is what the red has to keep clear of, and it is a pale orange-pink against
  a firm red.

The words are the distinction and the colour is the second signal — red and green alone say
nothing to a viewer who cannot tell them apart, so `.thought-team` carries "Frogs" or "Toads"
and there is a check that it does.

### Where the role comes from, and what it does on day 1

`roleAt(entries, entryId, playerId, { roleBefore })` → `TOAD | FROG | null`.

**`season.players[n].role` is current state, and that is the wrong answer that looks right.**
A card from day 1's morning, rewatched today, would carry a team the player did not have at
the moment the card is about. So the **moment** always comes off the log, and where the log
knows the **answer** it supplies that too:

- `mollys-mind` carries `detail.toads` — the whole cast list, written the instant Molly's
  pick is settled — and one `detail.touched` per shoulder after it. Either is read. The first
  has been written since the initial commit, so **every day 1 on disk has one**; that was
  checked with `git log -S` rather than assumed.
- Those lines sit **inside** 2.36's eyes-shut window, so a role read from them is withheld
  until `detail.eyes: 'open'`. That is what the point's parenthesis asks for: not that
  today's Round Table is over, but that the choosing has happened at all. During the ceremony
  the hands are still coming down and the room does not know, so no badge.
- A day whose log holds **no** choosing is either a day 1 that has not reached the evening —
  and then the answer is null, which is the whole point — or a later day, where the choosing
  is simply not in this file. Only the caller can tell those apart, so `day.js` passes
  `roleBefore` **and only when `day.number > 1`**. On day 1 it is never passed, so the log
  alone decides. From day 2 it is, and it is exact rather than merely current, because
  nothing after the choosing ever changes a role (`newToads` deals none after day 1, and a
  removal does not change what somebody *was*).

So: **day 1 before the choosing, no badge on any card; day 1 after it and every day
afterwards, a badge on every card.**

The guarantee is split across two test pages on purpose. `tests/index.html` holds the
arithmetic — before, during and after the window, the per-shoulder fallback, a replayed
ceremony replacing the first rather than adding to it, a nonsense `roleBefore` refused, and
that a log holding the choosing **ignores whatever the caller offers**. `tests/ui.html` holds
the half that only a real view can state: the same hand-built day, mounted twice on a season
whose roles are dealt, shows **no** badge on day 1 and a "Toads" badge on day 2.

### How it was verified that it does not reach a prompt

Not by inspection. Four checks, and the first two are the property:

- **`tests/sim.html`** generates two whole days and asserts that every entry `roleAt` is able
  to read a role out of — anything carrying `detail.toads` or `detail.touched` — is in an
  invisible room with an **empty audience**, so the source is secret by construction.
- The same block asserts that **nothing in any player's personal log**, across both days,
  carries either field; that **no beat of any kept scene** carries `detail`, a `role` or a
  `team`; and that day 2's log holds no choosing at all, which is what makes the fallback
  necessary there and forbidden on day 1.
- **`tests/index.html`** deep-compares a log before and after calling `roleAt` and
  `thoughtsFor` over it and asserts nothing in it changed: the badge is a read, not a write.
- The only other input is the caller's `roleBefore`, which reads `season.players` in the
  *view*. Nothing in `views/day.js` writes to an entry, and `formatForPrompt` reads
  `entry.text` alone, so there is no path from the view to a prompt.

The frog is untouched, which is 1.4 and is the reason the badge is a separate object beside
the head rather than a tint: `tests/index.html` renders the card with `FROG`, with `TOAD` and
with no role and asserts all three `.iso-frog` drawings are **byte-identical** — the same
check 2.34 makes on the stage, made again one card down.

### Where it sits, and what it cost

Above the frog inside `.thought-frog`, not over it: the frog's own viewBox is fitted to
`FROG_REACH`/`FROG_RISE` and has no air above the head to borrow. That makes the frog column
taller, and 4.7 left the card within a few pixels of its own `max-height` at the owner's
viewport — so the chip is deliberately the smallest thing that can hold two words:
**20px**, at `.62rem` in capitals with 1px/2px padding. `tests/ui.html` measures it and
asserts the card still fits inside its frame with the extra row on it.

## 5 — the hall does not fit, and the room is the thing that had to change

The arithmetic first, because it decides everything after it:

```
castle-hall       grid { w: 12, h: 9 }
hall-long-table   x 6, y 4.4, w 5.4, h 1.5
CLAUDE.md         "a frog is about 2.5 tiles wide once projected … gapX >= 2.6"

ten in a row      9 × 2.6 = 23.4 tiles      the hall was twelve
```

So the point cannot be met by widening the table: **the room is the binding constraint**, and
a hall long enough for ten seats is more than twice the hall that existed. This is iteration
36's boat again — a container that cannot be scaled into fitting — and it lands the same way,
on the things nobody thought to check.

### The hall is a function of the cast now, and that is a change to what a location is

`castle-hall` gained a `fit(count)`, and `fitLocation(id, count)` is the one way the stage
and the seating get a room. Everything is solved from `hallPlan(count)`: the table's length
from the seats, the grid from the table, the walls from the grid, the furniture from the
plan, and Molly's place from the far row.

`getLocation` is deliberately unchanged. `objectsOf`, `wallsOf` and `findObject` want a
room's **names and ids** for a prompt and have no cast to hand, and those never move — the
static entry is `hallStructure(HALL_DEFAULT_CAST)`, *built* rather than written out, because
the hand-copied grid literal went stale within an hour of being written. A check asserts the
fitted hall names exactly the same things as the static one.

The alternative — one room sized for twenty — is what "five people lost in a banqueting hall"
means, and it would have drawn a five-player breakfast at half the size it is today for no
reason at all.

### Both sides, always, and that is a reading of the point rather than a transcription

`hallSides(n)` splits the cast **evenly**, odd one on the near side. `HALL_PER_SIDE` (10) is
therefore a **capacity**, asserted at a cast of twenty, and not a seating rule.

The literal reading — everyone on one side until there are more than ten of them — was built
first, and rejected on the pictures. It makes a ten-player hall **thirty tiles** long for a
single row and draws its frogs at 24px where an even split draws them at 32; and a table with
nobody on the far side is not what a breakfast looks like anyway. Konrad plays a season of
ten. Both readings satisfy the sentence, and this is the one that satisfies the screenshot;
it is flagged here because it is the one place the point was interpreted.

### Two numbers that are solved, not chosen

**`HALL_SEAT_OFFSET` is solved against the tabletop.** The far row stands behind the table
and is drawn over it, so its feet have to land *above* the table's far top edge or it reads
as standing on the tabletop:

```
feet          = -offset * TILE_HALF_H
far top edge  = -(TABLE_DEPTH/2) * TILE_HALF_H - height * UNIT_Z
offset  >  TABLE_DEPTH/2 + height * UNIT_Z / TILE_HALF_H  =  1.90 tiles
```

2.6 clears it — and being **exactly `HALL_SEAT_STEP`** it also buys the thing that makes the
shot read: `sx` is `(x - y) * TILE_HALF_W`, so a far diner sits exactly *two seats along* from
a near one instead of at some fraction of a step. Two sides of a table, rather than one long
zigzag. That is visible in the screenshots and in nothing else.

**A long table cannot sort between two rows of diners.** There is no depth key that is behind
everyone on the far side and in front of everyone on the near side once the table is longer
than the rows are apart, which at ten seats it always is. So it goes behind all of them —
4.2's lever, for 4.2's reason. Two things came out of doing it:

- **`shape === 'boat'` became `sortBy: 'far'`**, because there are two of these now and a
  second shape test is how a rule becomes a habit.
- **The boat's `w/2 + h/2` is not enough here**, and the check caught it: the boat's
  passengers sit *inside* the hull, where the plan corner is past them, and the hall's diners
  stand a seat offset *clear* of the table, which is 2.6 tiles further back than any corner of
  it. Hence `sortPad`, which the boat does not use and the table does.

### Molly moved twice, and which end she stands at is arithmetic

Behind the table is the obvious spot and the wrong one: behind a table ten seats long she is
drawn before every diner and lands squarely behind whichever seat shares her screen x.

At the head, then — but the two ends are **not symmetric**, and that is the same fact the
column alignment comes from. The far row is shifted right of the near row by exactly two
seats, so the far row always reaches furthest right and the near row furthest left. Standing
her level with the *near* row at the left-hand end needs 2.8 tiles of clearance and puts her
at the extreme screen left, well away from the table and inside the corner the speech bubbles
live in — which a screenshot showed and arithmetic did not. A step **behind the far row** at
the right-hand end needs 0.8 of a tile past the table, puts her beside its own end, and is
where she is now. `hallPlan` solves her position and then takes `w` as the maximum of "the
table plus its margins" and "wide enough to hold Molly".

### What the room became

```
                       before                after (cast of 5)     after (cast of 20)
grid                   12 × 9                12.8 × 9.1            28.8 × 9.1
long table             5.4 × 1.5             9.6 × 1.5             25.2 × 1.5
seats                  rows of 4 at y = 7    3 near + 2 far        10 near + 10 far
Molly                  6, 2.1 (behind)       head of the table     head of the table
```

The old seating was `rows(6, 7, count, 4, 2.6, 2.4)` — a row of constant **y**, which
projects to a diagonal, which is the trap `itemSpots()` has a comment about. At five it read
as a queue; at twenty it was five staggered ranks, frogs overlapping frogs by three pixels of
centre gap, names over names, and the last row clipped off the bottom of the frame.

### What rezoomed, and by how much

`castle-hall` carries three phases of every day — breakfast, the morning chats and the
afternoon — plus Molly's introduction on day 1. **No other room changed at all.**

The stage frame at the owner's viewport is about **1030 × 330**, and a room always projects
to 2:1 (`(w+h) * 26` wide by `(w+h) * 13` tall plus the headroom), so the **height always
binds** and the scale is `frameH / viewBoxH`. That makes `w + h` the only number that matters.

| cast | viewBox before | viewBox after | scale |
|---|---|---|---|
| 5  | 598.0 × 385.0 | 621.4 × 398.4 | −3.4% |
| 6  | 598.0 × 385.0 | 621.4 × 415.3 | −7.3% |
| 8  | 598.0 × 385.0 | 631.8 × 437.4 | −12.0% |
| 10 | 598.0 × 391.9 | 699.4 × 471.2 | −16.8% |
| 12 | 598.0 × 391.9 | 767.0 × 505.0 | −22.4% |
| 16 | 598.0 × 407.5 | 902.2 × 572.6 | −28.8% |
| 20 | 598.0 × 423.1 | 1037.4 × 640.2 | −33.9% |

**A five-player breakfast is within three per cent of the hall it has always had**, which was
the requirement, and it now has a table it is sitting at rather than standing in front of. A
twenty-player breakfast draws its frogs a third smaller than the old hall did — and the old
hall did not fit them: they overlapped, their names collided and the back row ran off the
frame. Smaller and legible against bigger and piled up; the screenshots are what decided it.

### The screenshots, and the probe that took them

Before and after at 1536 × 760, five players and twenty, through the **real day player** with
the real app shell (a scratch `hall-probe.html`, deleted). Getting that right mattered more
than it sounds: the first version of the probe mounted `dayView` in a bare `<div>`, which is
not `flex: 1; min-height: 0`, so the stage overflowed to **706px** of height and every
composition judgement made against it was about a frame twice the real one. With the topbar
and `.app` in place it measures 1030 × 330 at the owner's 718px viewport, which is exactly
4.7's "about 330px" — that is what says the probe is honest.

## Where the plan was wrong

- **"Ten frogs in a row need 9 × 2.6 = 23.4 tiles; the castle hall's grid is 12 wide"** is
  right, and it is the *smaller* half of the problem. The bigger half is that the stage frame
  is about **3:1** and a room can only ever project to **2:1**, so height binds in every room
  in the game and 40% of the frame's width is empty in every shot. That is what actually sets
  the frog size at a cast of twenty, and no amount of rearranging the hall touches it.
- **"Ten on one side" was read as a seating rule and is a capacity.** See above; it is the
  one place the point was interpreted rather than transcribed, and the pictures are the
  argument.
- **The plan expected 4.2's lever to transfer unchanged.** It nearly did: `sortBy: 'far'` is
  the same idea, but `w/2 + h/2` is the wrong distance for people standing *outside* the
  thing rather than sitting inside it, and the check caught it rather than a screenshot.
- **The plan's `.thought-word` CSS block listed `.iso-bubble-word { fill: var(--text-muted) }`
  as the "not yet said" rule and the card as having none.** Both true — but it did not say
  that the card's value was a *third brighter*, which is why the two boxes needed one token
  rather than two darker literals.
- **The plan said the badge is "a small labelled block above its head".** It is, and the
  constraint it did not mention is that the card is already at its `max-height`: the badge had
  to be sized against 4.7's frog column, not chosen.
- **A backup of two source files, put in `/tmp/tt-save-47/` while screenshotting the "before"
  state, was swept by `clean-chrome.sh`** — which deletes `tt-*` under `/tmp` — and took an
  hour of `locations.js` and `stage.js` with it. Both were rebuilt from the transcript and the
  suite came back to exactly the count it had before, which is what says the rebuild was
  faithful. **Scratch copies go in the scratchpad, never in `/tmp/tt-*`.**

## What stops it coming back

- **`tests/index.html` (+39).** `roleAt` at every point of the choosing and either side of
  it; the badge's markup, its two colours, its ink, its position above the frog art and that
  the karaoke never touches it; the frog byte-identical with a role and without one; and the
  hall as numbers — the even split, ten a side at a cast of twenty, everyone seated at every
  cast from one to twenty, no two neighbours down a side closer than 2.6, nobody seated past
  either end of the table, the table and everyone at it inside the room, the far row's feet
  above the tabletop and the near row's below it, the table painted behind all twenty diners,
  no diner drawn over one it overlaps, Molly clear of everybody, the hall monotonic in the
  cast, a five-player hall under 65% of a twenty-player one and close to the hall a six-player
  season used to have, and the fitted room naming exactly what the static one does.
- **`tests/ui.html` (+13).** Everything that needs a real stylesheet or a real layout: the
  day-1/day-2 badge through the real player, its computed background and text colour against
  the tokens, that it is neither the seat colour nor the thought's, capitals and weight, above
  the frog art, and the card still inside its frame with it on. Plus 5.11's two boxes
  resolving to the same value, darker than the muted grey by at least 15% of luminance, the
  three-way ladder intact, and `--text-muted` untouched.
- **`tests/sim.html` (+4).** The badge cannot widen what a player can read — see "How it was
  verified" above.
- Iterations 29's and 34's card checks and 36's boat checks are green **untouched**.

## Left out

- **The stage frame wastes 40% of its width, in every room.** It is about 3:1 and the viewBox
  is fitted to the *floor grid*, which projects to 2:1, so height binds everywhere and the
  scene is letterboxed left and right. Fitting the frame to the scene's **contents** instead —
  and letting the floor's two empty corners run off the edges — measures about **+26%** of
  scale in a twenty-player hall and something in every other room. It is the single biggest
  lever left on how large anything on this stage is drawn, and it rezooms every scene in the
  game, so it wants an iteration and a decision rather than a corner of this one.
- **Twenty players are small, and that is the frame rather than the hall.** 23px of frog at
  the owner's viewport, against 40px for a cast of six. Everything is legible and nothing
  overlaps, but it is a wide shot of a long table and it reads like one.
- **Nothing caps a side at ten.** `MAX_SEATS` allows forty and `hallPlan(40)` obligingly
  builds a twenty-a-side table in a fifty-four-tile hall. It degrades smoothly rather than
  breaking, but nobody has looked at it, and a third row is the answer if it ever matters.
- **The far row is drawn over the table rather than cut off by it.** Their feet clear the
  tabletop's far edge, so it reads as standing behind it, which is what a room with no chairs
  can say. Actually sitting *at* a table wants chairs, and chairs want a primitive and a
  painter's-order argument of their own.
- **The other rooms have not been asked to hold twenty.** The Round Table's ring, the Chimney
  Room's ring and the boats were sized for a cast of six or so; 4.2 already records that four
  boats clear each other by 2.4px and a cast of 21 would overlap. The point was about the
  breakfast table, so that is all that moved.
- **Molly still has no name tag on stage.** `MOLLY` in `stage.js` carries `name`, not `label`,
  so `frogLabel` draws an empty string for her — which nobody had noticed because she used to
  stand alone at the back. At the head of a table of twenty it is more obvious. Pre-existing,
  one line, and not this point's.
- **A day already on disk redraws in the new hall**, because a room is not stored — only the
  entries are. That is the right behaviour and the opposite of a marker written at generation
  time; worth knowing that the hall in an old episode will not look the way it did when it was
  made.
- **The badge cannot be turned off**, like the hidden-rooms switch it does not ride on. It
  shows a viewer something the players do not know, which is what the whole card already does;
  a preference for it would be the owner's decision rather than an implementation one.
- **Section 5's remaining points** — 3 (the robe's head opening), 10 (limiting the reasoning
  popups) and 13 (a title screen between boats) — are untouched, as are 7 and 9, which
  iteration 48 has taken.
