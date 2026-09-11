# Iteration 52 — A name, and a roster

**Points covered:** `PROJECT.md` section 7 points **2** and **3**.

> **2.** Allow editing of the Season title.
>
> **3.** In the top-left corner of the video area, show this information when players are
> visible on scene: "{player name} is {short model name}\n", properly colored, so that the
> viewers know what's going on. Text aligned to left.

## Built

```
src/views/season.js     renameCheck() — pure, and the one rule about an empty name comes
                        from validateSeasonConfig; titleBlock() is the heading and the
                        field it becomes
src/world/roster.js     new — namedOccupants() reads the stage's labels, rosterOf() is the
                        data, rosterPanel() the layer, rosterFontSize/rosterCapacity the
                        arithmetic, fitRoster() the one layout read
src/views/day.js        the roster in renderStage, behind the three overlays that own a
                        beat; rosteredKey beside chartedKey; fitRoster() at the tail of
                        render(), beside followThought()
assets/styles.css       .season-title and its field; .stage-roster and its rows, two
                        keyframes, and the is-settled contract
tests/index.html        +33 checks — the rename rule, the labels, the data, the panel and
                        the fitting arithmetic
tests/ui.html           +24 checks — the roster on a real stage, the corner it shares, the
                        hooded chamber, and the title edit end to end
tests/storage.html      +5 checks  — a rename reaches both stores, the index and a file
```

Checks: **2007 → 2069**, all six pages green (index 899, sim 234, ui 607, game 116,
estimate 31, storage 182). Measured on master, on port 8777. `tests/sim.html` was not
touched and its sentinel block is green unchanged — nothing here writes anything at all.

## Point 2 — the title edit

`updateSeason(id, patch)` and `validateSeasonConfig` both already existed, so this is a
heading that turns into a field and one pure function between them.

**`renameCheck(season, typed)` goes through `validateSeasonConfig`, and that is the whole of
its design.** It spreads the season's own configuration in beside the new name —
`validateSeasonConfig({ ...season, name })` — and reads **only** `errors.name`. Two things
follow, and both are checks: the refusal is the configuration screen's own sentence rather
than a second one written here to drift away from it; and a season already in play is being
*renamed*, not reconfigured, so a cast that would fail the form does not block a rename.

**There is no confirmation and no typed phrase**, and the checks for this sit deliberately in
the same block as 6.4's removal dialog, because the contrast is the design. A removal is off
the primary row, inside a closed disclosure, behind a phrase that names the day. A rename is a
ghost button beside the heading, commits on Enter, and is undone by typing the old name back.
Borrowing 6.4's machinery here would teach the wrong thing about which controls on that page
are dangerous — and hiding the button behind a hover, which was written and then removed,
would have been the mirror of 6.4's own mistake.

Enter and blur commit, Escape and Cancel throw the typing away. Three things make that work,
and none of them is obvious from the outside:

- **`settled` guards both ways out.** Removing a focused node is not reliably a `blur`, and
  Escape re-renders the page, which removes the field — so without the flag a cancel could be
  followed by a commit of the text it had just discarded.
- **Cancel prevents its own `mousedown`.** `mousedown` is where the field loses focus, so
  without `preventDefault` pressing Cancel commits first and then has nothing left to cancel.
  The check asserts `defaultPrevented`, not the outcome, because the outcome passes by luck in
  a headless run where nothing has focus.
- **An empty name does not close the field.** It says why, keeps the caret and re-selects.
  Closing would look exactly like the rename having worked.

The rest of the app needed nothing: `seasonFileName` slugs the new name, `uniqueName` suffixes
a collision on import, `removalWarning` quotes it, and the index both stores keep is rewritten
because `updateSeason` passes `index: true`. `tests/storage.html` asserts all of that from the
write's side — the season record in both stores, the index, a `readAll` off "disk", and an
export filed under `after-2026-09-11.season.json`.

**Two CSS facts cost a screenshot each.** The base rule is `input[type="text"] { width: 100% }`
and an attribute selector outranks a bare class however far down the file it is written, so
`.season-title-field` was ignored and Save and Cancel wrapped onto a row of their own; it is
`input.season-title-field` now. And `.season-title` is a wrapping flex row at rest, which put
the refusal *beside* the field and took the width the buttons needed — `.is-editing` makes it a
block, so the field and its two buttons are one line with the message under them.

## Point 3 — the roster reads the stage, not the scene

`src/world/roster.js` is the sixth module in the `chart.js` / `thoughts.js` / `title.js`
shape — pure lookup, HTML layer over `.stage-frame`, `is-settled` contract, no ticker. It
differs from all five in one way, and that difference is the point of it: **the others read the
log, and this one reads the stage.**

`namedOccupants(svg)` returns the ids of `.iso-label[data-occupant]` nodes that have text in
them. That is the weakest possible test and it is chosen for that, because "when players are
visible on scene" is a question about the picture and the picture is the only place the answer
is complete:

- the ending screen seats nobody (`anchors: null`), so there is nothing to read;
- the Toads Meeting's phase header holds frame zero of the arrival — an empty chamber —
  although `stageCast` puts three Toads in the shot;
- and **the robed arrival draws figures with no names** (2.37): `paintRobes` empties the
  label's `textContent` and parks the real one on the node until the reveal, precisely so a
  hooded figure cannot be identified from the markup.

So a roster of three hooded Toads is not prevented by a clause about robes. There is no clause
about robes anywhere in the module. It cannot name them because there is nothing to read —
2.37's own lesson, that nothing to leak beats something covered up, arriving a second time in a
file that has never heard of it. Every future ceremony that hides somebody is handled for
free.

`tests/index.html` paints a real chamber at `robesFrame(0)` and asserts the roster is null,
then paints `robesFrame(1)` and asserts the three names come back; a check beside it asserts
the scene's *occupants* were three named players throughout, so the first one cannot pass
vacuously. `tests/ui.html` asserts the same thing on the real stage, inside the block that
already proves no name is in the markup while they are hooded.

**It is computed after the ceremony has painted**, which gives a property worth stating:
a render paints the ceremony frame at `state.animT` and *then* reads the labels, and within a
beat an animation only ever runs forwards — so the roster can never name somebody the stage
was not naming at the moment it was built. What it can do is lag: the arrival's ticker moves
nodes without re-rendering, so for the last fifth of that beat three unhooded, named Toads are
on screen with no roster beside them. Safe in the direction that matters, and it comes back on
the next beat.

**Seat order, never the stage's order.** `renderScene` sorts its labels by depth so a nearer
name draws over a further one, which means that order changes whenever anybody moves — Molly's
circuit at the choosing moves somebody on every frame. A list that re-sorted itself while
somebody was reading it would be worse than no list.

**Players only.** The point says "{player name}", and Molly is the host: she is named by the
caption, by her own bubble tab, and she has no seat colour to be "properly colored" in. Two
independent things exclude her — she is not in `season.players`, and the stage writes an empty
label for her anyway (`MOLLY` carries `name`, not `label`) — and the panel filters on the cast,
so it does not quietly depend on that standing bug.

## The corner is shared with the boat card, and the roster is what yields

5.13 put its boat card at `left: 14px; top: 34px; width: min(260px, 26%)` and justified that
placement by **measuring the left band empty** — all ten cases of a played boat shot, nearest
bubble edge 31.6%, card ending at 26.7%. A permanent second layer in the same band would make
that measurement false. The card cannot move; the roster can. So:

**The roster is not drawn on a beat that carries a title layer or a thought card.** Three
suppressions, each with its own reason and each with a precedent:

- **a thought card** — the rule the floor chart already follows: a card is an interlude and is
  the whole frame while it is up;
- **a phase title card** (5.1) — "for the four seconds a phase opens with, the words are the
  picture", and a list showing through that veil argues with it;
- **a boat card** (5.13) — the sharp one, above.

It costs one beat per boat and one per phase header: about eleven beats of a day, on lines
that are already saying where the camera is. The alternatives were both movement — shifting
the roster down under the card for a beat, or blinking it out and back — and a panel that is up
all day should not twitch for a card that is up for one line.

**What it does not share is anything else.** A whole-day walk of every beat, at both viewports
and at casts of 6 and 20, puts the tightest the roster ever comes to a speech bubble at
**95px** — and, as it happens, in the boats at exactly 5.13's 31.6%. The caption is never
covered at all: `overCaption = 0` on all four walks.

## Twenty names do not fit, and that is arithmetic

At the owner's 1536×718 the stage frame is 1030×235 and the caption — the only thing on the
stage that names the room — begins 117px down. The band this panel has is therefore about
**100px**. Everything else follows from that number.

| cast | rows drawn | row height | panel | left edge … right edge |
|---|---|---|---|---|
| 5 | 5 | 17.1px | 203 × 85 | 1.3% … 21.0% |
| 6 | 6 | 17.1px | 198 × 100 | 1.3% … 20.5% |
| 10 | 10 | 10.6px | 135 × 106 | 1.3% … 14.3% |
| 20 | 10 (9 names + "and 10 more") | 9.8px | 124 × 107 | 1.3% … 13.3% |

**Widening was measured out rather than argued out.** Two columns of the shortest readable row
is about 340px; a bubble in a twenty-player hall reaches back to 32% of the frame, which is
330px, so the second column would be drawn over what somebody is saying. The left band is one
column wide, which is what 5.13 measured it as, and it has not grown. Three columns and four
columns do not fit the band's height either — twenty rows at any legible size want 200px and
there are 100.

So the **type scales to fit**, which is 2.22's lever (`fitFontSize`) one panel over.
`rosterFontSize(rows, band)` is pure; `ROSTER_MIN_PX` (8) is the floor and it was set by a cast
of ten — ten rows of `8 × 1.22` are 98px against the 100px band, so **a ten-player hall is
listed in full**, which was the case worth buying. It is within a pixel of what this stage
already asks a viewer to read: a frog's own `.iso-label` measures 9px at a cast of ten and
**6px** at a cast of twenty.

Past the floor there is nothing left to give and names are dropped for a count: the last line
becomes "and 10 more", italic and muted. A count rather than an ellipsis, for the floor chart's
reason — a list that quietly stops reads as a list that is wrong.

**The cap is measured, not a constant, and the first version had it as a constant.**
`MAX_ROSTER_ROWS = 10` was derived honestly (the band at the owner's viewport over a row at the
floor) and was wrong by four tenths of a pixel: ten rows came to 104px in a 100px band, the
`overflow: hidden` belt clipped the last one, and what it clipped was the line saying how many
were missing. It is `rosterCapacity(total, band, rowPx)` now, over a row height taken from the
**laid-out row** rather than from `size * ROSTER_LINE`, with 1.5px of slack for the rounding.
`rosterOf` no longer slices at all — it returns everybody, in seat order, and how many there is
room for is a layout question answered by `fitRoster`.

`fitRoster` is this module's `followWord`: the panel is built off-document, where there is no
frame to measure and no caption to keep clear of, so the node carries a `fit()` and `day.js`
calls it at the tail of `render()` beside `followThought()` and `restoreDetailScroll()`. Third
thing at that tail, same shape, same reason.

**No ground and no border.** The chart and the boat card are plates because they are up for a
moment and must be read at a glance; this is up all day, and a panel in the corner of every
frame is furniture. Each line carries its own text shadow instead, which is what the caption
does in the opposite corner.

**It animates once per *cast*.** `rosteredKey` sits beside `chartedKey` for the floor chart's
reason rather than the title card's: the roster is continuous, up for every line of a shot, so
a key on the beat would replay its rows on every line. `is-settled` turns it off, and the check
asserts the class *and* that every node computes `animationName: none` — 5.13's lesson about
what "settled" actually means.

## Where the plan was wrong

- **"The roster could sit under the boat card while it is up, or the boat card could take the
  roster's place for its one beat, or the roster could be suppressed during the arrival."**
  All three framings treat this as a question about the arrival. It is not: the phase title
  card wants the same frame nine times a day and has a stronger claim than either. The answer
  generalised to "the roster yields to anything that owns the frame for a beat", which also
  picked up the thought card for free and matches what the floor chart already does.
- **"So it needs a cap, a scale, or both."** Both, and the plan's implied ordering was
  backwards. The scale is what makes the common cases work and the cap only ever fires past the
  floor — and the cap could not be a constant at all, which is the thing that cost a debugging
  pass.
- **"`tests/index.html` — the roster's contents from a built scene."** From a **rendered** one.
  The plan's phrasing points at `buildScene`'s occupants, which is exactly the reading that
  would have named three hooded Toads. The module never sees a built scene.
- **"`tests/sim.html` — the sentinel check stays green."** It did, and nothing was added there.
  There was nothing to add: the roster writes nothing, so there is no new path for a model id
  to take. The claim is carried by the absence of code rather than by a check.
- **"Master is at 2007"** — correct, and measured on this tree before anything was changed.
- The plan did not mention the two CSS specificity traps, and both were only visible in a
  screenshot.

## Left out

- **A twenty-player roster is not a roster.** Ten names and a count is the most the frame
  holds, and the ten it keeps are the first ten seats. There is no reading of "seat order" that
  makes the eleventh player less worth naming than the first; what makes it defensible is that
  the alternatives measured worse. A real fix is more frame — which is the standing "the stage
  frame wastes about 40% of its width" (5.5), the single biggest lever left on this stage.
- **The roster lags the robed arrival's last fifth.** The ceremony ticker moves nodes without
  re-rendering, so once the hoods are back the roster does not appear until the next beat. It
  errs the safe way and closing it would mean re-reading the labels from inside `paint`, which
  is the one thing `paint` is not allowed to trigger.
- **It cannot be turned off**, like the title card, the boat card and the thought cards before
  it. That is the owner's decision rather than an implementation one.
- **It is not on the phase preview.** An ungenerated day's stage has no shot and no labels, so
  there is no roster on it — which is right (nobody has a name yet) but means the one screen
  where you might want to check the line-up does not show it. The Cast panel on the season page
  is where that lives.
- **A name a player has not chosen yet reads "Player 3".** During the arrival the roster is up
  from the second line of each boat's leg, and anybody who has not introduced themselves is
  listed by seat. That is `nameOf`'s answer everywhere else in the player, so the roster is
  consistent rather than special — but it is 5.13's "a list of Player 6" objection, one beat
  later.
- **Molly is not on it.** The point asks for players, and she has no seat colour. If it ever
  wants her, the row would need a colour that is not a seat's — `HOST_COLOR` is already outside
  the player palette, so it is one line and one argument.
- **`fitRoster` runs on every render.** Two rects and a `hidden` write per row, at most twenty
  of them, on a tail that already does three other layout passes. Measured at nothing; said
  here because the wait ticker renders once a second for the length of a generating day.
- **The band is measured against the caption, not against the frame.** A frame short enough
  that even one row does not fit draws one row anyway rather than nothing, on the grounds that
  a clipped row is a better fault than a silently absent panel. Nothing has been able to
  produce that window.
