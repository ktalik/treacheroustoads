# Emotions, animation keys and stage ceremonies

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 1976-2341). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Emotions

`src/emotions.js` holds the twelve ids; `iso.js` draws a stroke face for each. Adding an id
without adding a face is a test failure, not a blank bubble.

**"No two draw the same face" is not "no two look alike"** (4.13). That check compares
`innerHTML`, so a unit of coordinate satisfies it completely — and it stayed green for twelve
iterations over a `sad` and an `angry` that were one picture: two pupils, two brows angled
down toward the nose, a down-turned mouth, differing by a unit of pupil height, a unit of
slope and a unit of mouth width. Twelve faces built from a small vocabulary of dots, brows,
arcs and mouths **will** collide again, and string distinctness will not notice.

So a pair whose meaning rests on one stroke gets a **semantic** check on that stroke.
`sad`/`angry` is separated by which end of the brow is lower — inner end down is anger, inner
end up is sadness, and the mouth cannot carry it because it is turned down in both — so
`faceShapes` marks those four paths with `.iso-emotion-brow` via its own `brow()` helper, and
`tests/index.html` reads the endpoints and asserts the two faces lean opposite ways by at
least three units. Marking the strokes is what makes the check possible; comparing markup is
what let the bug live. **`AGENTS.md`'s "every brow is level end to end" rule is about a
frog's** face and must not be applied here — the badge is exactly where mood belongs, so
expressive brows are its whole job.

`happy`/`relieved` is the same shape of latent collision one step less far gone (arcs up
against arcs down, over the same smile, `relieved` saved only by its extra breath-dash), and
`smug`/`suspicious` the next. Both looked at in 4.13 and left alone.

Three more things to keep in mind:

- **An emotion is an action *and* a modifier.** `emote` is a beat where the face is the
  move; `emotion` is also a field on `talk`/`move`/`do_nothing`, and Molly's turn carries
  one too. Both end as `emotion` on the log entry, which `formatForPrompt` renders as
  `Hazel [suspicious]: "…"` — other players read faces, they are not just decoration.
- **The badge rides on the speech bubble, it never stacks above it.** Stacking needs about
  48px more than `BUBBLE_HEADROOM` reserves, and raising that zooms every scene out.
  Standalone the bubble sits at `sy - 78` with r=20, inside the headroom that already exists.
- **A CSS `transform` animation overrides an SVG `transform` attribute on the same
  element.** The pop is therefore two nested groups: outer positions, inner animates. Put
  them on one element and the bubble snaps to the origin.
- **The pop plays once per beat, which is not once per render** (2.21). The stage is
  rebuilt on every render and the wait ticker renders once a second while generating, so
  the face used to spring back into place every second — which read as a loop. The view
  keeps `poppedBeatKey` (`cursor:beat:entryId`) and passes `animate: false` when the render
  did not move the playhead; `popClass()` then adds `is-settled`, which turns the animation
  off but still draws the badge. It is a *same beat* rule, not a once-ever one: stepping
  away and back pops again. Same class of bug as the karaoke's `bubble.update(word)`,
  fixed the other way round.

**Everything that animates does so once per beat, and it all keys off `freshBeat`.** The
emotion pop (2.21), the floor/ballot chart via `chartedKey` (2.33), every ceremony
animation via `poppedBeatKey` (2.36-2.40, and the field's labels since 4.6), the
inner-thought card via `thoughtedKey`
(2.41), and the phase title card — and 5.13's boat card beside it — off `freshBeat`
**directly** (5.1). Anything added next
wants the same treatment: an animation that starts on a *render* replays every second while
generation runs, which reads as a loop.

**And once it is keyed, check what it computes to.** 5.13's card wore `is-settled` and kept
its entrance regardless, because `.title-layer.is-settled *` and `.title-card.is-boat` have
the same specificity and the later rule in the file wins. A check on the class alone cannot
see that; `getComputedStyle(node).animationName === 'none'` can.

**A second key is only needed when the thing can outlive a beat.** The chart is up for every
line a round produced and the thought card is a position of its own, so both need a key
beside `freshBeat`; the title card is up for exactly one beat, so "the playhead moved" is
already the whole answer and a `titledKey` would be a second thing to keep in sync for
nothing. The roster (section 7 point 3) is the chart's case again and takes `rosteredKey`,
keyed on **who is in it** — it is up for every line of a shot, so a key on the beat would
replay its rows on every one of them — and since section 18 point 3 that one key covers the
preference on its rows as well, which is what taking the strip away bought. The one value
that is genuinely arriving is answered from the data instead (`row.fresh`), which is the
ninth thing on this stage to animate once per moment with no key of its own.

**But "it keeps replaying" is not always the animation's fault, and once it was not.**
The card kept popping up while a day generated (section 3, bug 6) with `thoughtedKey`
present, correct, and completely innocent: `advance()` was clearing `state.thought` before
it knew whether it could move on, so each of its two "caught up with generation" retries —
which fire every 500ms and move nothing — walked back into card 0 and replayed the
interlude for real. The playhead was moving; the guard did exactly what it was told.

So before adding a second key on top of a first one, **ask which of the two things
changed**: the animation's freshness key, or the position it is keyed to. They fail
differently and the fix is in a different file. The rule that came out of it is worth
generalising: **state that says "where the playhead is" may only be written where the
playhead actually moves.** `state.word`, `state.thought` and `state.animT` are all that
kind of state, and a reset on a path that turns out to be a no-op is a replay.

`tests/ui.html` can now get into the state this all lives in. A dry run cannot on its own —
every stand-in answer resolves on a microtask, so a whole day generates inside one task and
playback, which runs on timers, never once catches up with it. `setFakePace(ms)` in
`fakeModel.js` puts a call genuinely in flight (zero by default, and zero means no timer at
all, so nothing else in the suite changes); the test walks the generation frontier forward
one `Step` at a time until the last beat of the episode carries a card, leaves one long call
outstanding behind it, and then watches. **The observable is the karaoke, not the entrance**:
a re-entry sends `state.word` back to zero whether or not the entrance animation replays,
so "the lit word never goes backwards while one card is up" catches it deterministically
where "the card popped twice" only catches it when the wait ticker happens to land in the
500ms gap.

**The sixth and the seventh do it without a key, and that is the better shape where it
applies** (2.50, 4.6a). A badge on the choosing's first lap is a node built when its window opens, which is
only "once" within one stage; the freshness question is answered from the *frame* instead —
`animate: face.p < PASS_POP`, so a rebuild past a quarter of the window draws it settled.
Whenever "is this arriving?" is a function of the animation's own progress, prefer that to
another key: there is nothing to keep in sync and it is self-correcting across re-renders.
The field's ring (4.6a) is the same shape taken all the way — its whole existence, not just
its entrance, is `ringPose(p)` of the label's own progress, so the node is created and
removed by the frame and a rebuilt stage comes back with the pulse exactly where it was.

**And the eighth answers it from the wall clock, which is the shape for a thing with no
ticker** (section 12 point 3). The silence label's blink is the first animation here that is
neither an entrance nor part of a ceremony: it is not tied to the playhead, so there is no `t`
to read its progress off and a ticker for it would be the machinery 5.1 deliberately is not.
So it is a CSS keyframe — 4.6a forbids one *for a ceremony*, and the reason is that a keyframe
runs on a clock of its own and restarts on every rebuild — with a **negative
`animation-delay` computed from `Date.now()`**, which is CSS for "this started that long ago".
Every node built at the same moment is at the same phase, so a rebuild is invisible; and it is
the one animation that deliberately outlives `is-settled`, because settled means "not
arriving" and a blink is not an arrival. The price it pays for having no ticker is that it
ignores the karaoke speed slider, which is right for an indicator and wrong for anything paced.

The ceremony animations are the ones that also have a *position*, so they follow the
karaoke's other half as well: `state.animT` lives in view state beside `state.word`, and a
render that lands mid-animation redraws it where it had got to. The ticker is `setTimeout` at
`ANIM_FRAME_MS`, not `requestAnimationFrame` — rAF does not run at a useful rate in the
headless browser the tests are driven from, so the choosing's circuit finished a fifth of a
lap in and every touch fell between two frames. The position is read off `Date.now()` rather
than counted in frames, so a stuttering animation still ends when the beat does.

### One ticker, several animations (2.37)

`src/world/ceremony.js` is the list of stage animations and nothing else. There were three
by the time 2.37 and 2.39 landed, the ending screen (2.40) made four and the competition's
labels (4.6) made five, so `day.js` holds
**one** ticker (`startAnim` / `tickAnim` / `stopAnim`, `animCeremony`, `animScene`,
`state.animT`) and the registry says which animation owns a beat. Three hand-wired copies of
iteration 22's six moving parts was the whole cost of the iteration.

Every entry has the same members and all of them are pure except `paint`: `for(entries,
entryId)`, `animates(data)`, `sceneOptions(data)`, `scene(built, data)`, `end(scene)`,
`maxEnd`, `durationMs`, `frame(t, scene)`, `paint(svg, frame, opts)`, and two optional
members, `stillT(data)` and `overlay(data, opts)`. The arithmetic stays in the module that
owns each animation; this file is an adapter and a list.

- **`animates` is separate from `for`** because `choosingFor` answers across its whole
  eyes-shut window but only *walks* on one line of it. Without it the registry cannot say
  "inside the ceremony, but not the animation".
- **`stillT` is what such a beat does instead** (section 3 bug 4), and it is the second
  optional member. It returns the `t` to paint the frame at and hold, or null for "paint
  nothing" — and null is the right answer for the choosing, where a shut-eye beat is an
  ordinary scene that `sceneOptions` has already told about the eyes. The Toads Meeting's
  phase header is the case that needed a number: frame **zero** of the arrival is an empty
  chamber, which is what the room actually looks like a beat before the door opens. Only
  `ROBES` has one, `tests/index.html` asserts that, and a ceremony must return null for a
  beat it *is* animating or the frame would be painted from two clocks.
- **`sceneOptions` is how scene state reaches `buildScene`** — `eyesClosed` for the
  choosing. The alternative was `day.js` testing the ceremony's `id`, which is the
  hand-wiring the registry exists to remove.
- **`maxEnd` exists because `beatDuration` runs before the render.** The beat is scheduled
  before a scene is built, so `end(scene)` is not available there; `maxEnd` is an upper bound
  that needs no scene, and `tests/index.html` asserts `maxEnd >= end(scene)`.
  **It is a number *or* a function of the `for` data** (4.6). Four of the five bounds are
  fixed by their own arithmetic — a lap and a half, one pass, three revolutions — but the
  field's sequence is one label per prop and the prop count is on the log, so a constant
  would have to be `MAX_COMPETITION_ITEMS` and would hold every competition's beat for
  fifteen seconds however few props went out. The data is available at scheduling time for
  the same reason the beat is: `for` is what produced it. `ceremonyBound(ceremony, data)` is
  the one place the two forms meet, `ceremonyMs` takes `(ceremony, data, tailMs)`, and the
  test asserts exactly one bound on the registry is a function.
- **At most one animation owns a beat**, and the windows do not overlap because the choosing
  closes its own with `detail.eyes === 'open'`. If two ever did claim one, the first in the
  list wins — deterministically, and asserted.
- **`paint` moves nodes; it never re-renders.** A render per frame restarts the karaoke, the
  emotion pop and the chart. `slotByDepth()` in `stage.js` is how an animation's *own* nodes
  (a robe, a robed Molly, an envelope, a whole staircase) get into the painter's stack.
- **`overlay` is the one optional member** (2.40), and only the two endings have one — the
  stair and, since section 21, the finale: an HTML layer
  over `.stage-frame` for an animation whose point is *words*. It is HTML for the reason
  written at the top of `chart.js` — anything inside the isometric `<svg>` is scaled by the
  viewBox, so prose is tiny in a wide frame and enormous in a narrow one. `day.js` calls it
  with `?.`, which is the coupling the registry exists for: the alternative was testing
  `ceremony.id === 'ending'`.

### The endless stair (2.40)

`src/world/staircase.js` is the ending screen, and it is the first entry on the registry that
does **not** paint over a room. Every animation before it moves nodes around a location with
a floor, walls, furniture and occupants; the stair has none of those and cannot, because it is
endless. So `locations.js` gives `the-spiral-stair` `ground: 'void'` (which `floor()` draws as
nothing at all), no walls, no objects and **`anchors: null`** — a location nobody stands in,
where `placeOccupants` returns an empty cast however many players are handed to it. The 9×9
grid is not a floor, it is the **frame**: `renderScene` fits the viewBox to it.

**The illusion is arithmetic, and it is the whole module.** A spiral of `STAIR_STEPS` treads
to the revolution is periodic — turn the flight by one tread's angle and drop it by one
tread's rise and it is identical to itself. So the animation's period is one **step**, not one
revolution: `stairFrame(t)` and `stairFrame(t + 1/STAIR_STEPS)` are byte-identical, and
`tests/index.html` asserts exactly that. Molly is stationary because the stairs move under
her — she is drawn at one fixed point and never translated at all, which is what the point
asks for and is also the easy half.

Four numbers in it are floors rather than taste, and three came out of screenshots:

- **`STAIR_RISE` matches the climb of one revolution to the height of the flight's own
  ellipse.** A revolution climbs `STAIR_STEPS * STAIR_RISE * UNIT_Z`; a circle of radius
  `STAIR_R1` projects to an ellipse `2 * STAIR_R1 * TILE_HALF_H * √2` tall. At 0.5 the climb
  was the larger, every turn closed into a disc with clear air above it, and the drawing was
  three flying saucers on a pole. Matched (0.38), the turn arrives back at the front exactly
  where the turn below it left off and the flight is one continuous helix. The test checks the
  match, not the number.
- **The geometry uses `stepPhase(t)`, never `t`.** The drawn index range is fixed and the
  treads slide within one step; using `t` directly is the same picture for one step and then a
  flight descending out of the bottom of the frame for ever.
- **`STAIR_REACH` and `STAIR_FADE` hide the seam.** Each period both ends of the range slide
  down one tread and snap back, so somewhere a tread appears and a tread vanishes every step.
  `REACH * STAIR_RISE * UNIT_Z` has to clear the frame plus a tread's own overhang, and
  because the log column is draggable "off screen" is not a fixed distance — hence the fade:
  the last `STAIR_FADE` treads ramp to nothing, keyed on the tread's *position in the flight*
  and never on its index, or it would flicker.
- **`STAIR_SKIRT` is what makes it a staircase.** One tread's worth of skirt under each tread
  hides nothing and the far side of every turn shows through the near side; 2.2 treads is a
  continuous opaque helical band, which is what a spiral stair's outer stringer does. It has
  to stay the *darkest* thing in the drawing — darkening the tread tops to hide the far side
  as well was tried and reverted, because it swallowed the skirts and the flight went flat.

`stairDepth` is the stair's own painter's key, **not `iso.depth`**: that weights elevation at
0.01, which is a tie-break for two things on one tile, and a helix stacks 55 treads over one
footprint. Along the camera ray `x + y` and `z` move together at `UNIT_Z / TILE_HALF_H`, so
that is the weight. Molly sorts in the same stack as the treads rather than on top of it,
which is what puts the rail she is behind in front of her hand.

Her robe is `robe()` from 2.37, hood up, and the envelope is `envelope()` from 2.39 — both
gained one optional argument for this and nothing else: `robe().place(x, y, z)`, because a
figure on the stair is not standing on the floor, and `envelope().pose({scale})`, because at
full size in her hands it is 36 units across against 48 units of shoulder and read as a
shield. The location is `host: false`, so she is a node this module owns and removes, exactly
like the sealing's Molly.

### The season's last ending (section 21, iteration 72)

`src/world/finale.js` is the seventh entry on the registry (`FINALE`), and the only one that
owns **several** beats as a sequence: the four lines `runFinale` writes (open, name, leave,
end) each carry `detail.finale.step`, `for` says which, and every member answers per step.
`t` is in **seconds** (`durationMs` is `FINALE_MS`, 1000) so each step's bound is the plain
number in `FINALE_SECONDS` (5, 5, 4.5, 8) and `maxEnd` is a function of the `for` data — the
second such bound after the field's. Every later step starts from where the one before
finished (envelope open, sheet up, leaver gone), so stepping straight onto the third beat
shows the same picture as watching the first two — "derived, never stored" in the only form a
four-beat animation can take.

- **Where: `pond-at-night`, built like the stair, not like the Pond.** The first version played
  at the Pond itself; at 1536 × 718 its 12 × 10 grid drew the three or four players left as
  thumbnails and the name card had nowhere to go but over them. The new location is the stair's
  frame — `ground: 'void'`, a 9 × 9 grid that is the *frame* rather than a floor — with a Round
  Table, a ring for up to seven (a decisive night holds at most six, three and three) and Molly's spot at the top
  of an `aisle`, all placed off-centre so the ring takes the left of the viewBox and the words
  the right half, exactly where the stair card goes. The ring is also placed low enough that
  `BUBBLE_HEADROOM` does not bind, so the scale is the stair's. The aisle is deliberately not
  called `walk` (only the Pond has the choosing's circuit, and a check says so).
- **Molly is her robe, hood back, head in** (`robe(…, {host: true})`, `data-robe="molly"`) — the
  figure that collected the envelope from the chamber an hour earlier and the one the stair shows
  on every other night — drawn by `paint` at the room's `host` spot, never an occupant, so
  `host: false` holds and she is in no audience. No speech bubbles: the words are cards.
- **The envelope is opened on camera**: the seal shrinks away, the flap stands up, and the sheet
  rises out of it (`envelope().pose`, `sheet().pose` from 2.39), held beside her at hand height.
- **Everyone left is on the stage with their name and dot for free.** Every beat's audience
  carries the living cast, so `stageCast` draws them and `teamsAt` (section 19) gives each tag
  its dot — "all players with their names and Toad/Frog indicators" needed nothing new. The
  roster lists them too.
- **The leaver walks out and is gone.** `leavePath` goes out to the aisle, round it to the exit's
  side and off into the dark at `exit`; **round it the long way when the short way passes
  Molly's spot** (the first screenshot had the leaver walk through her robe). The frog and the
  tag fade together in the last second, and on the closing beat `paint` **removes both nodes** —
  the roster is read off the stage's tags and a tag at opacity 0 still has a name in it. A shot's
  cast is the union of its beats' audiences, so the leaver is drawn for the whole shot; the
  animation is what takes them away, which is what the point asks for.
- **The cards** (`finaleCard`, the `overlay` member): a caption card with the line itself on the
  open and leave beats (`.finale-layer.is-caption.is-open|is-leave`), the name card on the
  second (`.is-name`: "The envelope names", the name in its seat colour with its team dot, "The
  Toads settled on it at their meeting at seven."), and on the last the stair card's own
  clothes (`.ending-layer.is-finale`): "Treacherous Toads", **"The Toads have the castle."**,
  **"The end."** `day.js` now hands `overlay` the frame's own `nameOf`, `seatColorOf` and
  `teamOf`, so the card names and colours the player exactly as the tag and the roster do.
  The same `animate`/`is-settled` contract as every card.
- **The film uses it unchanged** — the registry is the film's too (`video.md`); `tests/live-
  video.html`'s `&moments=1` has one kind per step.

**The Round Table's finale is the same entry, not an eighth** (section 21 point 3, iteration
73). Its markers carry `by: 'table'` and its first step is `vote` rather than `open`
(`TABLE_FINALE_STEPS`, `FINALE_SECONDS.vote = 6`); `finaleFor` accepts either list by `by`, and
for the table adds the vote itself — `ballots` (who wrote whom, in reading order) and `tie` —
read backwards off the day's Round Table lines with `tableVote`, never stored on the finale.
`finaleScene` passes `by` and lays out `papers` (`paperSpots`: one sheet per ballot on the
table's top, spread along `x - y` so they sit on one screen row, left to right in reading
order). `finaleFrame` for the table draws **no envelope** (its node is posed at opacity 0, so a
repaint finds the same nodes), Molly's paper rising into her hand over `HELD_UP`, and the papers
turning face up one by one from `PAPER_FIRST`, `PAPER_STEP` apart — the same spacing as the
card's rows (`.finale-ballot`'s `animation-delay: calc(.6s + var(--row) * .45s)`), so a paper and
its row arrive together. The name, leave and end steps are point 1's frames with the papers
held face up. The cards: the vote card (`.finale-layer.is-vote`: "The Round Table's vote", one
row per paper — voter → "wrote" → target, each in seat colour with its team dot, the rows naming
the leaver ringed — and "3 of 4 papers for Cinder." or "A tie, and Molly settled it."); the name
card says "The Round Table sent out" and "With 3 of the 4 papers."; the caption and the closing
card are point 1's. `paintFinale` now finds its sheets by `data-paper` (`held`, `0`, `1`, …),
since the table's finale owns several. Screenshots at 1536 × 718 (the iteration 73 record): the
caption first said "WIDE The Envelope" (the shot's caption is the phase title, now
`tableFinale.title` for the table) and the room's first name, "The Pond, after the vote", ran
into the left-hand frog — it is "The Pond, by day", as long as "The Pond, at night".

### A robe is a function of nothing (2.37)

`robe()` in `iso.js` takes no seat, no appearance and no build. Every hooded figure in the
castle is the same shape, the same size and the same colour (`ROBE_COLOR`, outside the
player palette), none of them carries `data-seat`, and Molly wears the same one to collect
the envelope (2.39) — a robe of her own colour would say which figure she is before she is in
the room. `tests/index.html` renders a chamber twice with the cast permuted and roles dealt
and asserts every robe's drawing is byte-identical.

**Anonymity does not come from the robe covering the frog, and that is the lesson of 2.37.**
Covering was the first design and it failed twice. A frog is 57px wide, 42px tall and widest
at the belly, so a shape containing it at every build in the catalogue is about 64 by 64 —
which rendered as a lampshade, then a rocket, then a hooded lamp — and worse, containment is
a geometry argument that has to hold at five builds, five eye sizes and four leg types. It
very nearly did: the frog's own outline came through the seam where the hood met the
shoulders, in the seat's own colour. So **`paintRobes` draws the frog at `opacity: 0` for as
long as it is hooded**, and the robe is shaped for legibility instead. Nothing to leak is a
stronger guarantee than something covered up, and it is one assertion rather than a
containment proof.

Freed from containment, the shape can read: broad shoulders against a much narrower cowl
(the step is the whole difference between a hooded figure and a chess pawn, and it is a
check), a hem below the anchor, sleeves meeting in front, and a wide low void with a heavy
brim across it — unstroked, the void is invisible on this dark stage and the cowl goes back
to being a solid dome.

### A hood, not a nose cone (5.3)

2.37's third shape was still its second one. "The head opening makes the entire picture look
as a space rocket" is a diagnosis of a **silhouette**, not of an opening: an ogive 40 across
and 44 up, tapering smoothly from the collar to a rounded tip, with a 19-unit hole two thirds
of the way up it. Everything else about the robe is unchanged — the reveal, the schedule, the
constants 2.37 measured for the shoulders, the collar and the hem, and the whole `host: true`
path.

**Three numbers turn a cone into a cowl, and two of them pull against each other.**

- **`ROBE_TOP` came down 58 → 50** and **`ROBE_COWL_HALF` (19.5) was named**, so the cowl is
  39 across against 36 up — *wider than it is tall*, where a cone is by definition the
  opposite. The swell is above the collar (16), which is the real anti-cone property: a
  cone's widest point is its base, and cloth thrown over a head bulges past the neck it lands
  on.
- **…and it still stops well short of the shoulders** (24). That is 2.37's own step, and
  widening the cowl to meet the shoulders is the *other* failure — the tub — so there is a
  check on each side of it now rather than one.
- **The opening spans more than half the cowl's width** (`ROBE_FACE`, rx 12.5 against the old
  9.5) and sits low, near the collar, where a face in a hood actually is. This is the check
  that bites: the old opening was *already* wider than it was tall and already below the
  cowl's mid-line, so every obvious way of writing "not a porthole" passes it. 19 units of
  hole in 40 units of cowl is what a porthole is.
- **`ROBE_BRIM` is a band outside the opening, not an arc under it.** At stage scale — where
  a figure is about 85px — the doubled front edge does more to say *draped* than the
  silhouette does.

**The eyes are the garment's, and there is nothing they could be drawn from.** Point 3 asks
for eyeballs with black pupils, and eyes are the strongest identity signal a face has:
`appearanceForSeat` deals five eye types and three eye sizes precisely so a frog's eyes say
which seat it is. So `ROBE_EYE` is two fixed circles in this file's constants — the same pair
on every wearer, mirrored about the centreline, at one radius — reached through a `robe()`
that has no seat, no appearance and no build to take. They follow the frog's rule for the one
deliberate fill in this world: a white ball with a dark circle in it, both set as
**presentation attributes**, because the cowl's own fill is inherited and an attribute is
what beats it. 2.37's byte-identity-across-permuted-seats check is untouched and still green.

**`EYES_GONE` (1/3) is one number because both halves of the crossing are solved against
it.** The frame this could have produced is four eyes in one face — the hood's pair and the
wearer's, both half there. The garment's eyes reach nothing at `hood = 1/3`; a host's head
starts from nothing at `hood = 1/3`; and the face only clears the collapsing cowl at about
`hood = 0.79` (`hoodBack`), so the two never share a frame. `tests/index.html` asserts the
crossing from both sides, and against `robesFrame`'s own `body = hood` for a Toad.

**A hooded host has no head either, and that is not a containment argument.** `pose` fades
`.iso-robe-head` in on the hood, exactly as `paintRobes` fades a Toad's frog in. It had to:
"the cowl covers her" was never true — her brow arcs reach about 21 units out where the cowl
reaches 19, so a hooded Molly showed two white eyeballs and two brows either side of the
cloth **before 5.3 as well as after it**, verified by drawing 2.37's own path over her. She
is never posed hood-up in the game, which is exactly why nothing caught it, and 2.37's lesson
is that nothing to leak beats something covered up.

Two numbers in the reveal are floors rather than taste:

- **`hoodBack` is cubic ease-out.** The cowl collapses by scaling about its collar, so at
  half collapse it is still across the eyes of the largest build and the face only clears at
  about `hood = 0.79`. Linear spent three quarters of its window showing nothing; quadratic
  reaches 0.75 by the middle, still short; cubic reaches 0.875.
- **`SHED_FROM` overlaps the unhood.** With the cloth fading only after the hood was fully
  back, the reveal was three frogs' eyes and brows over a collar — the grin still behind the
  robe, and "we see their faces" wants the mouth. Lowering the collar far enough to clear it
  turns the robe into a skirt.

**Names are blanked, not hidden.** `paintRobes` empties the label and parks what was in it
**off the document** until the reveal. Hiding it with CSS or an attribute leaves the name in
the markup and in the accessibility tree, which is a name behind a curtain rather than "we
cannot know who they are". **For five iterations it was parked in a `data-name` attribute on
the tag itself** — in the markup, one `querySelector` away — and the check only read
`textContent`. Since section 19 point 1 it is the tag's child nodes (the team dot included) in
a module `WeakMap`, and a check asserts no `data-name` on a hooded stage.

**Two opacities per figure, not one.** `robe` fades at the reveal; `body` is the frog, and it
is 0 until the figure sets off and 0 again for as long as it is hooded. One number for both
put three *bare* Toads stacked in the doorway for the first fifth of the shot.

**A robe with a head in it is Molly's, and only ever Molly's** (section 3 bug 5). `robe()`
grew one option, `host: true`, which draws a frog in the opening so that the figure
collecting the envelope — and the one on the ending stair — has a face instead of being a
fourth stranger in a room of three. It is the exact opposite of what 2.37 asks for
everywhere else, so the two are kept from pulling against each other structurally rather
than by care:

- **The option is a flag, not an appearance.** `host: true` takes no seat, no build and no
  colour: the frog it draws is always `HOST_APPEARANCE` in `HOST_COLOR`, hard-wired inside
  `robe()`. There is no argument to smuggle a seat through, so no way of calling it can make
  a Toad identifiable, and 2.37's byte-identity-across-permuted-seats check for hooded
  figures is untouched and still green.
- **The head is drawn *first*, behind the cloth and behind the cowl.** So a hood posed up is
  the faceless cowl it always was — the cowl's fill is opaque — and only `pose({hood: 1})`
  shows her. Composition, not a second code path.
- **Only what rises past the cloth is seen**, which is why there is no clipping and no
  second drawing of a head: `frog()` draws from the feet up, and `ROBE_HEAD_LIFT` /
  `ROBE_HEAD_SCALE` place it. Both are floors from a screenshot. The **lift clears the
  bunched cowl, not the cloth** — the collapsed cowl is opaque and lies across her grin, and
  eyes and brows over a collar is exactly the frame `SHED_FROM` exists to avoid, except that
  her robe never fades so nothing would ever finish the job. The **scale is under 1** because
  at her own 1.62 her widest part sits level with the shoulder seam and her outline crosses
  it, which reads as a barrel with a face on it.
- **She is not an occupant, so `.iso-frog` is no longer the test for "attends this phase".**
  `renderScene` stamps `data-occupant` on what it *seats* and on nothing else, so that
  attribute is the honest predicate; three checks that counted bare `.iso-frog` nodes had to
  be narrowed. Any new check about who is in a room wants `[data-occupant]`.


