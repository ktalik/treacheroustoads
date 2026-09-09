# Iteration 34 — The two text boxes

**Points covered:** `PROJECT.md` section 4 (Small UI tweaks) points **3, 4, 8, 9, 10, 11**.

> **3.** Make some little padding on the bottom of the message bubble, so that the text does
> not overlap with the emotion indicator.
>
> **4.** The title of the message bubble should be divided from the text. Make the title appear
> as a tab or label glued to the top of the bubble.
>
> **8.** In the message boxes and reasoning boxes, make the font constant width. Bold white
> styling of karaoke highlight is great, but makes the words jump between lines, when width is
> changing every highlight. Just make entire text in the message box in bold font, and keep the
> current colors of highlighted and non-highlighted.
>
> **9.** Label the player name and short model name under the player appearance inside the
> "reasoning" popup.
>
> **10.** Also make sure that the karaoke-highlighted font in the "reasoning" box is italic, as
> the rest of the font in the box.
>
> **11.** Bigger player name in the message box.

## Built

```
src/world/iso.js       BUBBLE_PAD_Y split into BUBBLE_PAD_TOP (6) and
                       BUBBLE_PAD_BOTTOM (15); BUBBLE_HEADER_H/_GAP replaced by
                       BUBBLE_TAB_H (23), BUBBLE_TAB_BASELINE (17),
                       BUBBLE_TAB_PAD_X, BUBBLE_TAB_R; BUBBLE_HEADROOM is
                       arithmetic on the new set; `speechBubble` draws
                       `.iso-bubble-tab` above the box and puts the header text
                       in it; HEADER_CHAR_W 8.8 → 10.7; CHAR_W re-measured and
                       left at 11.1
src/world/thoughts.js  `.thought-frog-art` wraps the frog and its two dots;
                       `.thought-who` — name and short model — under it
assets/styles.css      .iso-bubble-text and .thought-text are font-weight 700;
                       .is-now sets colour only, in both boxes; .iso-bubble-tab;
                       the header is 17px and the model 14px; .thought-who
tests/index.html       +17 net (23 new, 6 of the old header's retired) — the tab
                       as geometry, the badge clearance as arithmetic, the
                       identity row on the card
tests/ui.html          +26 checks — everything that reads computed style or a
                       rendered box: the tab's fill, the bold weight, the italic
                       highlight, and the badge not touching the last line
```

Checks: **1430 → 1473**, all six pages green (`index` 610, `sim` 208, `ui` 417, `game` 106,
`estimate` 26, `storage` 106). No call count moved: nothing here touches generation.

## The six, one at a time

### 8 — bold everywhere, and *not* monospace

The plan read the point correctly and the reading holds: the second sentence is the
instruction. `.iso-bubble-text` and `.thought-text` carry `font-weight: 700` for the whole
box; `is-now` sets colour and nothing else, in both. Constant weight is constant advance, so
nothing reflows — and the colours are exactly the three that were there before.

**The plan was wrong about `CHAR_W`, and being wrong here saved something.** It said "bold is
wider, so `CHAR_W` must grow with it." Measured against the real face, it does not have to:

```
34 chars, .iso-bubble-text (18px)         plain      bold     bold italic
"Whoever untied that rope knew exac"      291.8     312.3        308.1
"I watched the whole thing and I st"      269.2     287.8        285.4
reserved by 34 * CHAR_W (11.1)                      377.4
```

Bold eats 20 of the 86 units that were spare on the worst realistic line and leaves 65.
Growing the constant to hold the old proportional slack would have meant 11.9, which widens
every bubble by ~27px — and a wide bubble already hangs up to 36px past the viewBox (a
standing note). So 11.1 stands, the comment in `iso.js` carries the measurement, and
`tests/ui.html` asserts the *rendered* bold line against the box, which is the check that
actually holds it. The act variant's bold italic is narrower than bold, so it needed nothing.

The plan asked `tests/index.html` for "the widest bold line still fits its box". It cannot
have it: that page carries no app stylesheet, so nothing there is bold. It is a `ui.html`
check, exactly as CLAUDE.md's rule about `.iso-*` computed style says.

### 10 — the highlight stays italic

One line, as the plan said: `font-style: normal` gone from `.thought-word.is-now`. 2.17
survives untouched — still white, still never tinted. `font-weight: 700` came out of the same
rule at the same time, because 4.8 had just put it on the paragraph.

### 11 — a bigger name, and only the name

17px against the model's unchanged 14px. Only the name grew, and that is the point: 4.11 asks
for a bigger *player name*, and the size difference is what makes the name the bigger of the
two rather than both of them louder. `HEADER_CHAR_W` moved in the same edit and had to —
8.8 covered a worst realistic 8.233 units a character with 7% to spare, and at 17px/700 the
same name measures 9.997, so 10.7 restores that margin. `HEADER_BOLD_CHAR_W` is untouched
because the model is.

### 4 — the title is a tab now

`.iso-bubble-tab` is a path above the box: up the left side, round two 6-unit corners, along
the top, down the right side — and **no bottom segment at all**. What closes it, and what
fills it, is the line the box already draws. So "glued" is not a tuned gap; it is not
expressible as a gap. The tab's width is measured from the name and the model and folded into
`width` like any other line, so it can never overhang the box's top edge.

2.32's aesthetic call is reversed and its engineering half is kept: the tab carries the box's
own `rgba(6, 16, 14, .93)`, because a transparent label over a lit scene is illegible, and it
takes the speaker's stroke like the box. The act variant's tab is dotted with its box —
narration must not be mistaken for speech, tab included. The CLAUDE.md paragraph that argued
the opposite has been rewritten rather than left contradicting the code.

### 3 — the badge stopped biting the last line

**The lever chosen was bottom padding**, which is what the point asks for in words. It is not
`BUBBLE_PAD_Y` raised — that is doubled into the height and would have paid for air at the top
nobody asked for. The vertical padding is two constants now, and the bottom one is solved
rather than nudged:

```
badge top arc   = top + height + 6 - EMOTION_BADGE_R
last ink bottom = top + padTop + 17 + 24 + 5      (5.0 = measured descent, 18px bold)
height          = 2 * 24 + padTop + padBottom
=> 48 + padBottom + 6 - R >= padTop + 46 + 3
=> padBottom >= R - 5 = 14,  independently of padTop
```

15, so four units clear. The old single 9 put the descenders **two units inside** the badge's
arc, and the badge is filled and drawn after the text, so it took a bite out of them —
visible in the before screenshot on any line that reaches the left third of the box.

**What it cost: five units of `BUBBLE_HEADROOM`**, which is the section below.

The two levers not taken: pushing the badge down spends its clearance against the frog's own
head (it already ends at `sy - 33`, and on a minimum-width bubble it sits over the frog
horizontally too), and a smaller badge was sized deliberately by 2.18 to read at stage scale.

### 9 — the identity under the frog

`.thought-who`: the name in the seat's own colour, `card.model` in bold capitals under it. The
same two parts as the bubble's tab, so the two boxes that hold text agree with each other.
`card.model` arrives **already shortened** — `modelOf` in `day.js` runs it through
`shortModelName` — and there is a check that it is not shortened twice.

**The plan missed the thing this actually broke.** The two thought-trail dots were absolutely
positioned against `.thought-frog`, which was one cell holding one frog. A name row makes that
column taller and — a model id set in caps is easily wider than 148px of frog — wider, so the
dots drifted up and to the right, off the head they belong beside. They live in
`.thought-frog-art` now, a positioned box that is exactly the drawing. It showed only in a
screenshot, which is the sixth or seventh time that sentence has been written in this
directory.

The column is capped at **176px**, the frog plus a little, and the model set at `.58rem`:
`shortModelName` caps an id at `MAX_SHORT_MODEL` (18) characters, and eighteen of those come
to about 150px, so every real id sits on one line and the column stays roughly as wide as the
drawing above it. Checked against `deepseek-v4-flash` and an 18-character elided id, both in
a screenshot. A wider column would push the thought's own text across and cost it a scroll
line, which is 29's budget rather than this point's.

## The headroom, before and after

```
before:  58 + BUBBLE_HEADER_H(15) + BUBBLE_HEADER_GAP(6) + 2*24 + 2*BUBBLE_PAD_Y(9)   = 145
after:   58 + BUBBLE_TAB_H(23)    + 2*24 + BUBBLE_PAD_TOP(6) + BUBBLE_PAD_BOTTOM(15)  = 150
```

Paid for rather than simply taken: the header cost 21 *inside* the box and the tab costs 23
*outside* it (+2); the top padding came down 9 → 6, because the 9 was tuned to clear a header
cap that is no longer there and the only thing under the box's top edge now is a line of
speech, whose cap sits `padTop + 4` below it — 6 reproduces the ten units of air the header
had (−3); and the badge clearance is 9 → 15 (+6). Net **+5**.

## Six scenes rezoomed. Here is which, and by how much

`minY` in `stage.js` is `min(wallTerm, highestOccupant - BUBBLE_HEADROOM) - pad`, so the
headroom only moves a frame in rooms where the *second* term binds. Measured on a six-player
cast, every phase of days 1 and 2, viewBox height in user units:

| scene | binds | before | after | Δ | % |
|---|---|---|---|---|---|
| castle hall — breakfast, chats, afternoon | wall (by 17.7) | 385.0 | 385.0 | 0 | — |
| the ending card | no occupants | 286.0 | 286.0 | 0 | — |
| the grounds — competition, the result | **wall by 0.4** → bubble | 434.0 | 438.6 | +4.6 | 1.06% |
| the Pond — Round Table | bubble | 392.0 | 397.0 | +5 | 1.28% |
| the river — arrival by boats | bubble | 429.7 | 434.7 | +5 | 1.16% |
| the Chimney Room — evening | bubble | 360.3 | 365.3 | +5 | 1.39% |
| the secret chamber — Toads Meeting | bubble | 341.0 | 346.0 | +5 | 1.47% |

So five of the six rooms with a cast in them did rezoom, by 1.06–1.47%, and the grounds went from
0.4 units of slack to bubble-bound — the closest call in the castle, and the reason this was
worth measuring rather than asserting. Before/after screenshots at 1536×760 of the Pond, the
hall and the boats are indistinguishable to the eye: the Pond's floor corner moves four
pixels, the boats' two. **They are not identical, and this record does not claim they are.**

**2.32's line that "in most rooms the tallest wall binds `minY`" is optimistic**, and that is
the plan's inherited error rather than the plan's own. Of the six rooms with a cast in them,
exactly one — the castle hall — is wall-bound with room to spare.

## Where else the plan was wrong

- **It hoped point 4 might come out level.** "If the tab is about the height the header was,
  headroom comes out roughly level." A tab the height the header row was (15) is too short for
  a 17px name; 23 is what a cap of 12.2 plus a descender of 4 plus air actually needs, and the
  tab pays it *outside* the box where the header's 6-unit gap used to be inside. +2, not level
  — and then 4.3's +6 on top.
- **`getBBox` on SVG text is the em box, not the ink box.** The tab check first asserted the
  header's box was inside the tab's and failed by exactly one unit: at 17px this face has an
  ascent of 18 against a cap height of 12.2, so the em box reaches a unit above the tab with
  nothing drawn in it. Paying a unit of `BUBBLE_HEADROOM` for a measurement artefact would
  have been the wrong fix. The check asserts the two things that matter instead — nothing
  descends out of the tab into the message area, and the caps (baseline minus 0.72em, read off
  computed style) really are inside it.
- **Iteration 29's checks stayed green untouched**, as required, and one of its *comments* did
  not: the note beside "one step of the karaoke never moves the window more than one line"
  described 4.8's reflow as a live hazard it was watching. The check still earns its place —
  that property is what `lineScroll` promises whatever the type is doing — so the comment was
  rewritten and the check left alone. `lineHeight` never moved, which is why none of the
  arithmetic did.

## What stops it coming back

- **`tests/index.html` (+17 net)**, markup and geometry only: the title is a tab and not a row;
  the tab's bottom edge *is* the box's top edge; the tab has exactly one horizontal run and no
  `z`, so it can never grow a dividing line; it starts on the box's left edge and rises out of
  the box, never into it; a two-line bubble **with a tab** lands exactly on `BUBBLE_HEADROOM`
  and one without it lands exactly `BUBBLE_TAB_H` lower; four name/model pairs and none
  overhangs; the act variant has one; the badge's arc clears the last line's ink by at least
  three units (it clears it by four); `padBottom >= R - 5` as arithmetic; and on the card, the
  identity row exists with its two parts, sits after the frog, is untouched by the karaoke,
  survives a missing model, and
  the two dots are inside `.thought-frog-art` rather than the column.
- **`tests/ui.html` (+26)**, anything that needs a real stylesheet or a real font: the tab's
  fill equals the box's fill and is not `none`; the tab's stroke is the speaker's colour; the
  gap between tab and box is under 1.5 units; the header's caps are inside the tab and its
  descenders above the box; the name's font size is greater than the model's; every word in
  both boxes is one weight and that weight is ≥700; the lit word weighs the same as its
  neighbours; the colours are the three they were; a rendered bold line fits the box `CHAR_W`
  sized; **the last line's rendered rect does not reach the badge's circle**; the act tab is
  dotted with its box; the card's highlight is italic and white; lighting a word does not move
  any word's `offsetLeft`; and the card's name row is in the seat colour, below the frog, with
  the dots still beside the head and the whole card still inside the frame.
- The `f2` fixture in `ui.html` gained an emotion and two wrapped lines, so one beat carries
  the tab, the bold line and the badge clearance at once — and the badge check fails rather
  than passes if the badge is absent.

## Left out

Section 4's other six, deliberately and in the plan's own words:

- **1** — the collapsed "> Log" button, which should be a bare ">" and smaller.
- **2** — a bigger boat on the arrival; the frogs do not fit it visually. Worth noting that
  4.4 and 4.3 made the boats' frame 5 units taller, which changes nothing about the boat
  itself.
- **5** — the horizontal timeline autoscrolling on every click. Same family as 2.13/2.15/2.26
  (the log follows the playhead and nothing else), one level along.
- **6** — animating the competition's item labels, three seconds each, before the next line.
  That is a playback-timing change and closer to an iteration of its own.
- **7** — a larger reasoning popup, and more pause after it. Related to 9 and 10 and
  deliberately not folded in: a bigger card interacts with 29's 190px window and its scroll
  arithmetic, and how long to hold it is a pacing decision rather than a layout one. Nothing
  here would need undoing for it — `lineScroll` reads the box's own measurements, so a bigger
  card changes the numbers and not the code.
- **12** — the "sad" face reading as angry.

And two standing notes this iteration touched without closing:

- **A wide speech bubble can still hang about 36px past the viewBox.** The frame is fitted
  from occupant positions and `BUBBLE_HEADROOM`, not from the bubble node. Keeping `CHAR_W` at
  11.1 means 4.8 added nothing to it; growing it would have.
- **A paused long line still shows only its two-line window**, and a paused thought only its
  five-line one. Unchanged, and the reason is unchanged: growing either box when paused would
  change the stage's zoom mid-scene.
