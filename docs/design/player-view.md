# The day player: layout, controls and scroll

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 609-712 1731-1745 3640-3659 3747-3824). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Fitting the window

**The owner's real viewport is about 1536 x 718 CSS px** — a 1920x1080 screen at 1.25 device
pixel ratio, minus Chrome's chrome. Headless screenshots at 1920x1080 are misleading; check
against ~718px of height, or drive the real browser.

The day player is a **fixed-height app, not a scrolling document**: `body` is a flex column,
`body:has(.player-page)` sets `height: 100dvh; overflow: hidden`, and the layout hands the
remaining space to the scene. Three things this depends on:

- `.player-layout` must be `align-items: stretch` on this page — the base rule uses `start`,
  which lets the stage column size to its content and overflow the row.
- Every ancestor of the scene needs `min-height: 0`, or a grid `1fr` row refuses to shrink.
- The caption is absolutely positioned over the scene's empty bottom-left corner, and the
  log list scrolls inside its own panel.

Dialogs cap at `calc(100dvh - 2rem)` with sticky actions, so the buttons stay reachable.

**A dialog's own width has to be chosen for the type scale, not inherited from a smaller
one** (2.25). `.modal` was `max-width: 560px`, picked when the type was 100%; at 156% that
is about 359px of dialog, and "Regenerate from this line?" measured its three buttons at
679px inside a 543px column. Two things made that worse than a bit of spill: a grid item's
automatic minimum size is its *min-content* width, so the `nowrap` action row set the
column and every paragraph was laid out at 679px; and **`overflow-y: auto` computes
`overflow-x` to `auto` too**, so instead of overflowing visibly the dialog grew a
horizontal scrollbar and cut every line of prose in half. It is now
`width: min(720px, calc(100vw - 2rem))`, `.modal > * { min-width: 0 }` so nothing inside can
set the width, and `.modal-actions` wraps again — the *row* gives way, never a label, since
a two-line "Whole day instead" stops reading as one choice. `.quoted-line` and `.modal p`
carry `overflow-wrap: anywhere`, because a quoted line is a model's own words and can be
one long token. `tests/ui.html` opens the real dialog and asserts `scrollWidth <=
clientWidth`.

**The control bar is a fixed 66px and nothing on it wraps** (2.22). It used to
`flex-wrap: wrap`, so the moment the call info grew — "2 calls — 7s" is wider than
"generating…" — it took a second row, shoved the stage down, and sprang back a second
later. Every child is `flex-shrink: 0` except `.transport-position`, which is the one
thing allowed to give ground: it takes the leftover width and then `fitTransportText`
scales its own type to fit, and below `MIN_TRANSPORT_TEXT_PX` of room it hides rather than
showing a few pixels of a model name. `fitFontSize` is pure and exported so the arithmetic
is testable without a layout. **`min-width: 0` is the other half** — a grid item's default
`min-width: auto` is its min-content width, which with nothing shrinkable became the sum
of the buttons and pushed the whole page wider than the window.

**Layout sizes must not be in `rem`.** With the type scale at 156%, `18rem` is 450px — the
log column swallowed the stage. Widths and max-heights are in px or vw; only text is in rem.

**The log column is draggable.** `.layout-divider` sits between the two grid columns and
writes `--log-w` on `.player-layout`; the width lives in view state and is re-applied on
every render, because the whole layout is rebuilt on each beat. The pointermove/pointerup
listeners go on `document`, not the handle — the handle the drag started on is gone by the
next beat. The width persists through `getPref`/`setPref` in `store.js` (key
`treacheroustoads.prefs.v1`), which is kept apart from season data.

**Spacebar plays and pauses** (section 12 point 2), and the listener is on `document` for the
divider's reason — focus is wherever the user last clicked — which makes it the same class of
thing: it is **removed on `view:teardown`** in `views/day.js`, or the next view keeps a
Spacebar handler for a player that is gone.

- **It goes through `togglePlay()`, which *is* the Play button's handler**, extracted rather
  than reimplemented: a key that "also plays" is a second definition of playing, and the two
  would drift the first time the button learned a fourth case. The button's empty-day branch
  comes with it, so Space on a day with nothing in it asks to generate — not destructive,
  because every path that clears a day still passes `confirmDiscardDay` (2.16).
- **Four guards, in the order they matter.** A **field** wins (`isTypingTarget`, read off the
  event's own target, and `isContentEditable` is what covers a `contenteditable` *ancestor*; a
  `<select>` is on the list because Space opens it). A **dialog** wins — every dialog and
  popup in the app mounts a `.modal-backdrop` on `document.body`, so one selector covers all
  of them, and this is a real fault rather than a hypothetical: the generate dialog's own
  labels are perfectly space-able. A focused **button** keeps its own Space, which the browser
  turns into a click, or the shortcut fights the transport after a mouse press leaves one
  focused. And only then `preventDefault`, or the browser scrolls as well.
- **Teardown is not a render**, so the transport's label still reads "Pause" afterwards. The
  honest observable for "the handler is gone" is therefore the **playhead**, not the label —
  and not `defaultPrevented` either, because `tests/ui.html` mounts a dozen day views and
  removes their hosts without ever dispatching `view:teardown`, so `document` really does
  carry every one of their listeners. That is a leak in the test page, not in the app.

### Layout and type scale

The shell spans the **full viewport width** (`.app` has no max-width) — season cards flow
into an auto-fill grid, and the player's log column is `clamp(18rem, 24vw, 30rem)` so it
grows with the window without swallowing the stage.

`html { font-size: 156% }` is the single type-scale knob: everything in the UI is sized in
`rem`, so changing that one value rescales the whole interface. **In-scene SVG text is the
exception** — `.iso-label`, `.iso-room-label`, `.iso-bubble-text` and `.iso-bubble-header`
are in SVG user units and are scaled by hand. If you change `.iso-bubble-text`, update the
geometry constants in `speechBubble()` (`lineHeight`, `padX`, `BUBBLE_PAD_TOP`,
`BUBBLE_PAD_BOTTOM`, `CHAR_W`) in the same edit, or the text will overflow its box; the
header has its own pair (`HEADER_CHAR_W`, `HEADER_BOLD_CHAR_W`) under the same rule, plus
`BUBBLE_TAB_H` and `BUBBLE_TAB_BASELINE` for the tab it sits in. `.iso-bubble-model` is
`text-transform: uppercase`, and capitals are much wider than the face they were first
measured against; the name is **21px** against the model's 14px (4.11, then 4.12), and
`HEADER_CHAR_W` and the tab's two constants were re-measured for that in the same edit — both
times, which is what makes this a rule rather than a habit.

**Weight counts as a change of face here.** 4.8 made every word in both boxes
`font-weight: 700`, and the answer to "does `CHAR_W` have to grow?" was reached by
measuring, not by assuming: the worst realistic 34-character line goes 291.8 → 312.3
user units bold, against 377.4 of inner width, so 11.1 stands and the comment in
`iso.js` records the measurement. `tests/ui.html` puts the *rendered* bold line against the
box, which is the check that actually holds this.


### Playback settings (2.17)

A second popup on the `POPUPS` registry, and the first one that is not master-detail:
`openPopup({renderBody})` skips the split and gives one pane. Karaoke speed is a
**logarithmic** slider (2.20): its value is the exponent and the speed is `2 ** t`, so 4×
slower and 4× faster sit the same distance from a middle that is exactly 1×. A linear
0.25→4 track would put 1× a fifth of the way along. `sliderToSpeed`, `speedToSlider` and
`describeSpeed` are pure and exported, so the mapping is checked as arithmetic rather than
by dragging a thumb; `describeSpeed` prints `1.41× faster` rather than rounding to whole
multiples, which on a continuous slider would say the speed had not changed. It persists
through `getPref`/`setPref`
(`karaokeSpeed`), alongside the log width, kept out of season data because it is how this
person likes to watch rather than part of the game. Changing it restarts the karaoke
ticker so it takes effect on the line already playing.


### The title-bar popups

`src/components/popup.js` is a master-detail modal — a list on the left, the selected
thing on the right — and it knows nothing about players. The spec says more popups are
coming (2.4), so `day.js` holds a `POPUPS` registry and a new one is an entry plus an
`open` function.

- **The selection lives inside the popup, not in view state.** The player behind it
  re-renders on every beat; a selection kept in `state` would be reset on every frame.
- **The popup reads the log once, when it opens.** The user is reading, not watching.
- **`renderEntryRow` is view-level, not a closure in the log panel**, because a personal
  log has to render identically — same clipping, colours and expandable payload. It takes
  `{activeIds, activeBeatId, jump}`; the popup passes none of them, because moving the
  stage under a dialog someone is reading is not what clicking a line there means.
- **Secret state rides `state.showInvisible`.** Role and the Pond Shield appear under the
  same switch as the log panel's hidden rooms, which is the same gate as Molly's notebook.
  That switch is **on by default** now (2.19), so the popup shows roles by default too —
  the right coupling, not an oversight: with hidden rooms on, `mollys-mind` is on screen
  and that is where Molly writes down whose shoulders she touched. The two move together.


### Never lose a day by accident (2.16)

A day was wiped twice. Three things chained: `openRegenerateDialog` fell back to
`openGenerateDialog()` when no checkpoint covered the selected line, silently swapping
"regenerate from here" for "regenerate everything"; that dialog decided the day was empty
from `state.checkpoint` alone, which stays null until the **first phase completes** however
many lines exist; and its primary button then discarded without asking.

The rules now:

- **`dayHasContent()` is the truth about whether there is anything to lose** — entries and
  scenes, never the checkpoint. The status pill and the dialog headings both use it, so
  neither can call a day with lines in it "Not generated".
- **`confirmDiscardDay()` is the single gate** every path that clears a day passes: Start
  over, Whole day instead, and both buttons of the generate dialog when there is no resume
  point. It names the line count in the prompt.
- **No path silently redirects to a destructive one.** A line with no restart point opens
  `openNoRestartPointDialog()`, which says exactly that and offers carrying on where it can.
- **Destructive buttons look destructive at rest**, not only on hover — the button that
  wiped the day looked like every other one.

`tests/ui.html` builds the exact reported state (lines, no checkpoint), stubs `confirm` to
refuse, walks every route out of the day view that could clear it, and asserts the day is
untouched. Keep that test honest if you touch these dialogs.

### The log follows the playhead, and nothing else (2.13, 2.15, 2.26, 4.5)

The log list is rebuilt on every render and starts at the top, so its offset lives in
`state.logScroll` and is restored by default. It only *re-centres* when `followLog` is set,
which the three deliberate moves do — playback's `advance()`, `goToScene()`, `stepLine()`.
Before that it re-centred on every render, so expanding a call-log row threw the list back
to the current scene, and starting generation — which resets the cursor to the first line —
threw it to the top of the day.

**The same applies one level down, to the scroll boxes inside an expanded payload** (2.26).
A prompt or a response gets its own `max-height` and `overflow-y: auto`, and the whole
payload is a new node on every frame — so while generating, the wait ticker's once-a-second
render snapped a prompt somebody was reading back to line one. `state.detailScroll` holds
the offsets and `restoreDetailScroll()` re-applies them at the end of every `render()`.
Three things it rests on:

- **A box that is thrown away needs a name.** `detailBoxes(detail, {path})` threads a key
  through its recursion — the caller's scope plus the property names — giving
  `log:e42.prompt`. Only boxes that can actually scroll are keyed.
- **The scope is the caller's.** `renderEntryRow` takes `scrollScope`: `log` from the panel,
  `popup` from the Players popup, `error` from the error card. The same entry can be open in
  the panel and in a popup over it, and a shared key would throw one panel's scroll into the
  other.
- **No scope means no key at all.** A bare `prompt` would be the same key for every entry in
  the panel; remembering the wrong offset is worse than remembering none.

**And a third time, sideways: the phase timeline** (4.5). `state.timelineScroll` and
`restoreTimelineScroll()`, which sits beside `restoreDetailScroll()` at the tail of
`render()`. Nine phases in about 800px of bar, rebuilt on every render like everything else,
and clicking a step calls `goToScene`, which renders — so every click threw the bar back to
"Arrival by boats". **Anything else that scrolls and is rebuilt gets the same treatment**:
remember the offset on scroll, re-apply it after mount.

**A day that ended at the Round Table shows its two unplayed phases struck out** (section 21
point 3, iteration 73): `.timeline-step.is-skipped` (dashed, faded, the title struck through,
"not played, the day ended at the Round Table" on hover), and the ending's step relabelled with
`tableFinale` ("16:00 · The last count") — so the bar neither shows the evening and the meeting
as merely uncut nor files the finale under the envelope's hour. Read off the log
(`tableFinaleIn`), never off the season. The stage caption takes the same label for the
finale's shot (by the shot's room), and the season page's day row says "7 phases — ended at the
Round Table" (`playedPhases`). The Regenerate dialog on such a day moves a restart point after
the vote back to the vote's own checkpoint and says so (`resume.md`).

**None of the three ever moves the scrollbar *somewhere better*.** There is deliberately no
`scrollIntoView` for the current phase: the point asks for the bar to stop moving, and a bar
that re-centres itself on every beat is precisely the bug 2.13 cured the log panel of. The log
list is the one exception and it is a narrow one — `followLog`, set by the three moves that
are the playhead moving on purpose.

So the engine yields `{type: 'checkpoint'}` at every phase boundary, snapshotting roles,
removals, the Shield, the envelope, past competitions, occupancy, notes, items, and both
the entry and scene counts. `createSession({resume: true})` restores it and rewinds the log
and the episode to match — including **undoing** anything a half-finished phase already
did. Anything after the last complete phase is generated again.

Two things this depends on:

- **`session.phase()` stops on the checkpoint, not on the scenes.** Stopping on the scenes
  leaves the checkpoint unyielded inside the generator, so "one phase" has nothing to
  resume from — and a phase that cuts no scenes never terminates.
- **`log.nextId` is restored, never recomputed.** A resumed run keeps counting entry ids
  where the last one stopped, or two entries answer to the same id.


