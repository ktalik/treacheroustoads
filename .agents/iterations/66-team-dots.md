# Iteration 66 — A team dot beside every name

**Points covered:** `PROJECT.md` section 19 ("Small improvements"), point 1 — its only point.
Both are `[DONE]`.

> **1.** Show red circle or green circle indicator left to the player names, as soon as the
> Toads team is formed. Green = Frogs, Red = Toads. Make it visible "in-game", and on the
> message bubbles.

**Suite: 2679 → 2711, all six pages green.** index 1162 → 1178, ui 744 → 760; sim 321, game
156, estimate 57 and storage 239 unmoved. No call was added, so nothing about cost moved.

---

## What landed

A filled circle left of every player's name, green for Frogs and red for Toads, in three
places:

1. **The stage's name tags** (`frogLabel` in `iso.js`) — "in-game".
2. **A speech bubble's tab** (`speechBubble({speaker: {mark}})`) — "on the message bubbles",
   including the act variant, which uses the same tab.
3. **The top-left roster's rows** (`roster.js`) — the other place a name sits on the stage,
   and the owner's own answer to CLAUDE.md's standing "a row with no plate is a Frog, and
   nothing says so".

Nothing else: the thought card keeps 5.12's worded chip, and the log panel and the Players
popup are not "in-game".

### The moment is `roleAt`, reused whole

`teamsAt(beat)` in `day.js` is a memoised `roleAt(state.entries, beat.id, id, {roleBefore:
roleBeforeToday})`, built once per render and handed to the stage (`buildScene({teamOf})`),
the bubble and the roster. So:

- before the choosing there is **no dot at all** — not a grey one; "not formed yet" is the
  absence of a mark;
- inside the choosing's eyes-shut window there is still none, so the circuit never gives a
  touched frog away;
- from the line that opens everyone's eyes, every player has one;
- from day 2, `roleBefore` supplies it, exactly as for 5.12's chip — and only from day 2, so a
  rewatched day-1 morning stays bare however far the season has got.

**Molly needed a clause, which the plan said she would not.** `roleAt` answers "not touched,
so a Frog" for *any* id once the choosing has happened; asked about Molly it says `FROG`, and
her own bubble tab would have worn a green dot. `teamsAt` answers null for anybody who is not
in `season.players`. The stage never asks about her anyway (she is not in the cast
`buildScene` maps), and the roster lists players only.

### Three renderers, three shapes, one colour

`TEAM_COLORS` from 5.12, unchanged: it was chosen as a *ground* (matched luminance, neither
anybody's seat), and a dot is a ground.

- **Stage tag: a glyph (U+25CF) in a `<tspan>`.** A tag is one `<text text-anchor="middle">`,
  so its position depends on its rendered width — 8.2's lesson is that a position computed
  from characters misses that, differently per name. A glyph flows with the text: nothing to
  measure, and `moveOccupant` moves it by moving the text. **The name stays centred**: an
  invisible twin of the dot (`visibility="hidden"`, same class, same `dx`) closes the run, so
  the name is its middle. Measured on a real stage: **0.00 units** off centre. Without the
  twin a dot pushes the name about five units right, which reads as a tag sliding off its frog.
  The glyph is `1.15em` — at 1em it read as punctuation.
- **Bubble tab: a `<circle>`.** The tab is start-anchored at a known x, so there is nothing to
  measure, and a drawn circle does not depend on which font a machine falls back to.
- **Roster: an HTML box** with `border-radius: 50%`, in `em`, so `fitRoster`'s width pass
  accounts for it with no constant of its own.

### 2.37: the dot is hidden with the name, and the name parking moved off the markup

`paintRobes` blanked a hooded Toad's tag with `textContent = ''` and restored it from a
`data-name` attribute. With three runs in a tag, a string put back through `textContent`
flattens them — the dot comes back as a black-halo glyph in the seat colour. So it now parks
the tag's **child nodes** in a module `WeakMap` and appends them back at the reveal.

That also fixed something 2.37's own comment claimed and was not true: "a hooded figure's name
must not be in the markup at all" — **the name was in a `data-name` attribute on the tag the
whole time**, one `querySelector('[data-name]')` away. The existing check only looked at
`textContent`. A new one asserts there is no `data-name` anywhere on a hooded stage.

### 1.4: the frog is not told

The team reaches the name tag and nothing else. `frog()` still takes a seat and nothing else,
and `tests/index.html` renders the same round table with and without `teamOf` and asserts every
`.iso-frog` is byte-identical.

---

## Measurements

### The bubble tab: width, never height

`BUBBLE_TAB_DOT_W` is **18 units** (a dot 11 across plus a 7-unit gap). The dot is sized to
the name's caps (0.72em at 21px = 15.1 units) and centred on them — 7.6 above the baseline —
so it spans 2.0..13.1 above it, inside the 27-unit tab with 4.9 and 2.0 units clear. Asserted:
a dotted tab is exactly `BUBBLE_TAB_DOT_W` wider than the same tab without one, its vertical
path segments are byte-identical, and the rendered tab is **27.0** units tall.
`BUBBLE_HEADROOM` did not move.

### The roster at ten players

The same probe `tests/ui.html` uses (ten names, the longest model name the game produces,
"doesn't want to join" on every row), with and without dots:

| frame | plates | without dots | with dots |
|---|---|---|---|
| 1030 × 277 (1536 × 760) | 3 Toads plates | 9.22px | **8.92px** |
| 1030 × 277 | none | 10.77px | 10.41px |
| 1030 × 235 (the owner's 1536 × 718) | 3 Toads plates | 8.52px, widest 267px | **8.52px, widest 275px** |
| 1030 × 235 | none | 8.52px, widest 228px | 8.52px, widest 236px |

**On the owner's own viewport the dot costs nothing**: the band binds first, and the widest row
is 275px of a 288px column. At 1536 × 760 the column binds and the dot costs **0.30px**; every
name is still listed at every size. The six-player case is 10.81px either way.

The 1536 × 718 figure is 8.52px here against the 8.69px CLAUDE.md records: that was a real
day's roster, this is the probe's worst-case rows, so the two numbers are different rows rather
than a change.

---

## Decisions not obvious from the code

- **The Toads plate stays.** 14.2 asked for it by name and it is on screen only on the two
  preference phases; the dot says the same thing in less room but not in words. On the
  choosing's rows a Toad now carries both: a red dot before the name and a red `TOADS` plate at
  the end. The plate is the one that a colour-blind viewer can read.
- **The dot shows the viewer what the room does not know**, from the choosing onwards — the
  Round Table's loser has a dot at the exit door before they state their role. That is the
  point's own ask ("as soon as the Toads team is formed") and it is 5.12's position: the viewer
  is omniscient, the players are not. Nothing is written anywhere a player can read: the dot
  is drawn at render time from `roleAt` and reaches no entry, beat, scene or prompt.
- **No entrance animation, so no key.** It is continuous state, not an arrival.
- **The tag's name tspan inherits the seat colour** from the `<text>`'s own `fill`; only the dot
  carries a fill of its own, so the tag is still one seat-coloured object.

## Where the plan was wrong

1. **"Molly answers null with no clause of her own"** — wrong. `roleAt` calls everybody not
   touched a Frog, Molly included. `teamsAt` guards on the cast.
2. **"The column is full, so the dot comes out of the type"** was right at 1536 × 760 (9.22 →
   8.92px) and **wrong at the owner's 1536 × 718**, where the band binds first and the dot costs
   nothing. The hypothesis was stated for both; only one held.
3. **The robes' "parked" name was never off the markup.** The plan asked for the dot to be
   "parked/restored with" the name as if parking were sound; it was a `data-name` attribute. Now
   it really is off the document.
4. **The plan expected one mechanism for the dot everywhere.** It needed three, because the
   three renderers differ in exactly the way that matters: centred-and-unmeasured SVG text,
   start-anchored SVG at a known x, and HTML.
5. **A test fixture, not a plan claim, but worth recording:** `tests/ui.html`'s own generated
   season has an **editor**, and the fake editor cut the walk and every line Molly said after
   the choosing. The moment checks were rewritten on a hand-built choosing, which is the page's
   own idiom (6f, 6f3) for "what the player draws from these markers".

## Left out, deliberately

- **Words.** Red and green alone are no distinction to a colour-blind viewer; 5.12 answered that
  with words on its chip, and a dot beside a name has no room for any. The plate still says
  "Toads" where it is drawn. A standing limitation, stated rather than solved unasked.
- **The thought card, the log panel and the Players popup.** The card already has 5.12's chip;
  the other two are not "in-game".
- **The pre-generation phase preview.** It has no beat, so it has no moment to ask `roleAt` at.
- **A preference to turn it off**, like every other overlay on this stage.
