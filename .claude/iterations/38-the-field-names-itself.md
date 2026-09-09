# Iteration 38 — The field names itself

**Points covered:** `PROJECT.md` section 4 (Small UI tweaks) point **6**.

> **6.** The competition starts nice with items labeled with text at the beginning. That was a
> good idea, but it will be much better to animate the text labels of those items instead. Show
> text label of each item for 3 seconds, one item after another, and then proceed to the next
> line in the episode.

## Built

```
src/world/field.js     new — the fifth entry's own arithmetic: fieldFor (reads
                       detail.placed), fieldScene, fieldEnd, fieldFrame,
                       paintField, LABEL_MS (3000)
src/world/ceremony.js  FIELD on the registry; `maxEnd` may now be a function of
                       the `for` data, and `ceremonyBound` is the one place the
                       two forms meet; `ceremonyMs(ceremony, data, tailMs)`
src/world/stage.js     renderScene stamps `data-item` on every item label
src/views/day.js       beatDuration passes `active.data` into ceremonyMs
tests/index.html       +13 checks — the marker, the order, the frame at each t,
                       the stamped ids, the widened bound, and the Shield
tests/ui.html          +8 checks  — the sequence on the real stage, and the
                       re-render that must not restart it
```

Checks: **1473 → 1494**, all six pages green (`index` 610 → 623, `sim` 208, `ui` 417 → 425,
`game` 106, `estimate` 26, `storage` 106). Both numbers measured on this branch and on ports
of its own — 8801 for the working tree, 8802 for a `git archive` of its own `HEAD`, because
three other iterations were landing around it and the main checkout's 8777 is somebody
else's code. No call count moved: nothing here touches generation.

## What it turned out to be

One line of the competition — `layOutEquipment`'s "Waiting on the field: …" — and it already
carried everything needed: every prop's id in `objectIds`, every prop's record in
`detail.placed`. The stage focuses all of them, so `renderScene` drew a label per prop and
held the lot up for the beat. The sequence is now: label one alone, three seconds, label two
alone, three seconds, and so on down the row; the beat is stretched to fit exactly that; then
the episode goes on.

**The before-and-after is the argument for the point.** With five props at the owner's
viewport the old field reads

> the long rothe barthe brasthe:broad theheavy sack

— five labels overlapping into one unreadable string across the bottom of the grounds, which
is worse than the "word cloud" the comment in `stage.js` warned about and is not visible
anywhere except a screenshot. One at a time, the name sits under its own prop and the eye
follows it left to right along the row, which is the same row `itemSpots()` works to keep
level (the fifth isometric rule). Screenshots at 1536×760: `t≈0.3`, `t≈1.4` and `t≈4.5`.

## The registry gained its fifth entry, and its first data-dependent bound

`FIELD` is an ordinary entry — `for` off the log, `animates` always true, `scene` from the
built stage, a pure `frame`, an impure `paint` that moves nothing but `display`. It needed no
`stillT` and no `overlay`. `t` is measured **in labels**: `end(scene)` is the item count and
`durationMs` is `LABEL_MS`, so `t` runs `0..n` at one unit per label and `startAnim`'s
`durationMs / karaokeSpeed()` puts the three seconds on the playback slider like every other
duration in the player. Nothing here waits.

The one member that had to widen is `maxEnd`, and the reason is the reason it exists at all:
`beatDuration` schedules a beat *before* the render builds a scene, so the bound cannot read
`end(scene)`. For the four before this the bound is fixed by their own arithmetic — a lap and
a half, one pass, three revolutions. Here it is the prop count, which is two to five, and a
constant `MAX_COMPETITION_ITEMS` would hold every beat for fifteen seconds and leave the
stage idle for nine of them after a two-prop competition had finished naming itself.

So **`maxEnd` is a number or a function of the `for` data**. That costs nothing in principle,
because `activeCeremony` already has the data at scheduling time — `for` is what produced it
— and it is resolved in exactly one place, `ceremonyBound`, which `ceremonyMs` calls and
which the contract comment at the top of `ceremony.js` now documents. `ceremonyMs` therefore
takes `(ceremony, data, tailMs)`; the four existing entries are untouched, and
`tests/index.html` asserts that exactly one bound on the registry is a function and that the
other four still answer the same numbers they did.

## Three things about `paint`

- **It shows and hides nodes that are already there.** `renderScene` still draws every
  focused label; `paintField` sets `display="none"` on all but one. Never a re-render, which
  would restart the karaoke, the emotion pop and the chart.
- **There is no frame with all five up.** `renderStage` builds the `svg` detached, paints the
  ceremony into it, and only then wraps it in `.stage-frame` — so the first thing the screen
  ever sees is one label. That ordering was already there for the robes; it is worth knowing
  it is load-bearing here too.
- **The labels needed names.** Frogs and their name tags carry `data-occupant` so
  `moveOccupant` can address one (2.36); item labels carried nothing, and a selector that
  guessed at position or text would break the first time two props shared a name.
  `renderScene` stamps `data-item` now, and that is the only structural change outside the
  new module. `display` rather than `opacity`, because a label at zero opacity is still in
  the accessibility tree and this is a label rather than a fade.

## It works on days already on disk

**Verified rather than assumed, which the plan asked for and was right about.**
`detail.placed` was introduced by the commit that finished milestone 1 (`d064360`, "Finish
milestone 1: things, places, and files") and has been written by `layOutEquipment`
unchanged ever since. Nothing new is written to the log by this iteration at all — the
sequence is derived from the payload the player already rebuilds the field from
(`itemsUpTo`). So every competition already generated animates on the next reload, with no
regeneration. That is the opposite standing position from section 3 bug 4, whose marker was
added *by* its own fix and which therefore only reaches days generated afterwards.

The Shield is untouched. `conceals` is stripped from `detail.placed` deliberately, because
the log is something the user reads, and `fieldFor` copies only `id` and `name` out of each
record — asserted, on a record that does carry `conceals`, so a prop that hides the Shield is
labelled exactly like one that does not.

## How the fifteen-second hold reads

Honestly: **at five props and 1× it is a long hold, and it does read as one.** Nothing else
on the stage moves — no bubble, no karaoke, no chart bars, a static cast — so for fifteen
seconds the only thing changing is one short name sliding along the bottom of the field. It
is not dead time (each label genuinely needs a beat to be read, and it is the field being
introduced rather than a pause), but it is the longest single beat in the day after the
sealing, and the sealing has six things happening in it.

It is Konrad's number and it stands. Two things make it easier to live with than the raw
figure suggests: three or four props is the common case rather than five, so most
competitions cost nine to twelve seconds; and the slider is right there — at 4× the whole
five-prop sequence is 3.75 seconds and reads briskly, which is also the speed the ui test
drives it at. If it wants shortening, the lever is `LABEL_MS` and it is one constant.

## Where the plan was wrong

Almost nowhere, and the two places are small:

- **"This would gain its fifth entry"** was right about the number but the plan's own header
  in `ceremony.js` still said "seven members"; it is ten plus two optional now, and the
  comment had drifted two iterations before this one touched it. Corrected in the same edit.
- **The plan assumed `fieldScene` could take the item list straight off `detail.placed`.** It
  cannot *quite*: `renderScene` labels a focused item **that nobody is carrying**, so on a
  mid-phase rewind where a prop is already in somebody's hands the drawn set is narrower than
  the placed set. `fieldScene` intersects the two and walks what is on screen, while `maxEnd`
  stays the bound over what might be — which is exactly the division of labour the contract
  already had between `end(scene)` and `maxEnd`. Asserted both ways.

Everything else the plan predicted held, including the guess that the ceremony registry was
the right mechanism rather than the interlude machinery: a label is not a position the
playhead can stop on, and nothing here touches `state.thought`.

## What stops it coming back

- **`tests/index.html`** holds the arithmetic: the marker answers on its own beat and on no
  other (including an invisible room), the props come back in laid-out order, `end` is the
  count, `maxEnd(data)` equals it, the frame at seven values of `t` is a written-out string
  of ids, painting a frame leaves exactly one label up, painting the same frame twice is the
  same markup, every label carries its id, and a held prop is in neither the labels nor the
  sequence.
- **`tests/ui.html`** plays it in the real day view at 4×: one label on the first frame (the
  bug, stated as a check), each prop named in turn with the one before it gone, never two at
  once, the right text on the right label, and the labels gone once the line moves on. Then
  at 1× it does the trap that has now caught six animations — a render that does not move the
  playhead, which is what the wait ticker does once a second while generating — and asserts
  the sequence neither restarts nor freezes.
- The existing competition-item checks (1.17, 2.30) are untouched and green.

## Left out

- **A prop with nothing drawn for it still stretches the beat.** `maxEnd` is
  `detail.placed.length` and `fieldScene` can come back with fewer labels than that, or with
  null; the beat is scheduled from the bound, so a rewind onto the lay-out line with props
  already in hands holds longer than it names anything. The alternative is a bound that
  depends on the built scene, which is the thing `maxEnd` exists to avoid. Every other
  ceremony has the same shape (`robesScene` and `sealingScene` both return null for a room
  they cannot find their props in) and it has never been visible.
- **An editor can cut the line the sequence hangs on**, exactly as it can cut the choosing's
  walk, the arrival, the sealing and the ending. With no editor — the default — `uncutCut`
  keeps every visible beat and the field always names itself.
- **The sequence's position is view state, not day state.** `state.animT` again: reloading
  mid-sequence starts it at label one. Same standing note as 2.36–2.40.
- **Nothing labels a prop when it is picked up.** The point is about the field at the
  *beginning* of the competition; a `pick_up` beat still focuses its own item, which draws
  that one label the way it always did, and that path is untouched.
- **Three seconds is one number for two props and for five.** A per-prop duration — longer
  for a longer name, the way `wordDurations` pays per character — would be the obvious next
  lever if the hold is ever shortened rather than removed. Deliberately not invented: the
  point gives a number.
- **The label is still drawn under its prop, in the item-label colour.** Nothing about the
  sequence changed where a label sits or what it looks like, so a prop near the bottom-left
  corner can still crowd the caption. Pre-existing, and one label at a time makes it rarer
  rather than worse.
