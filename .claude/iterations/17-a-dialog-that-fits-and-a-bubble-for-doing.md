# Iteration 17 — A dialog that fits, and a bubble for doing

**Points covered:** milestone 2 points 25–29, which is the rest of milestone 2 as it
stood when the iteration started. (Konrad appended 30–35 while it was running; those are
untouched.)

- **25** — *"Regenerate from this time?" popup content doesn't fit the popup area.*
- **26** — *the scrolls of the inner boxes in logs like "prompt" inside LLM call logs, they
  are autoscrolled to the top, when generation is refreshing the frames each second.*
- **27** — *Add a button for copying all needed debug information during errors like this
  one: "Generation failed. / Model anthropic/claude-haiku-4.5 returned invalid JSON for a
  structured request: … / Try again (gave up after 3 attempts) / Picks up from the last
  completed action — nothing already generated is lost."*
- **28** — *Molly is not present in the afternoon phase.*
- **29** — *The "use item"/"act" actions have to be in the message bubbles, but need some
  dotted line styling over the box, and maybe an italic font on the message, to
  distinguish. Also, stylize the margins of the message bubble with big "<" on the left
  side, and big ">" on the right side.*

Four of these are things you only see in a real run: a dialog that cuts itself in half, a
prompt that will not stay where you scrolled it, a failure you have to retype into an
issue, a host standing silently in a room she has no business in. The fifth is the one
piece of presentation the bubbles never covered.

## Built

```
assets/styles.css          .modal width + min-width:0 + wrapping actions; .error-buttons;
                           .iso-bubble.is-act (dotted box, italic words), .iso-bubble-chevron
src/components/detail.js   detailBoxes(detail, {depth, path}); data-scroll-key on scroll boxes
src/views/day.js           state.detailScroll + restoreDetailScroll(); debugReport() +
                           failedCall/debugText/copyDebugInfo/copyBySelection;
                           bubbleKind(); wordDurations()/beatMs() pulled out pure
src/world/iso.js           speechBubble({variant}); the chevrons; one CHAR_W constant
src/schedule.js            afternoon gets host: false
tests/index.html           scroll-box keys; the act variant's markup and geometry
tests/ui.html              the dialog fits; detail scroll survives a render; debugReport;
                           an act beat bubbles, and is paced by its words
```

Test counts: `index` 266 → 286, `ui` 181 → 241. All six pages green, including after
iterations 18 and 34 landed their work in the same tree.

Iterations 17, 18 and 34 ran concurrently, which is worth one note: the failures that
appeared mid-flight (`day 1/2 has 8 phases`, `turning the editor off costs 8 fewer calls`)
were all iteration 18's new `competition-result` phase making the day nine phases long, and
none of this iteration's changes touch the phase count. It did cost one test rewrite — see
point 28.

## Point 25 — the dialog was 136px wider than itself

Measured before touching anything: `.modal` had `clientWidth: 543`, `scrollWidth: 679`. The
three buttons — Cancel (107), Whole day instead (228), Regenerate from here (262), plus two
gaps and the row's own padding — came to 679, and `.modal-actions` was `flex-wrap: nowrap`
with `white-space: nowrap` on every button.

Two things made that worse than "the buttons stick out":

- **A grid item's automatic minimum size is its min-content width.** `.modal` is
  `display: grid`, so the un-wrappable action row *set the column*, and every paragraph in
  the dialog was laid out at 679px inside a 560px box.
- **`overflow-y: auto` computes `overflow-x` to `auto` as well.** So it did not spill
  visibly; it grew a horizontal scrollbar, cut every line of prose in half, and stole 17px
  of height on the way (which is where the phantom vertical overflow came from too).

The fix is three lines and one number:

- `.modal > * { min-width: 0 }` — nothing inside may set the dialog's width.
- `.modal-actions` wraps again. Labels still never wrap mid-button: a two-line "Whole day
  instead" stops reading as one choice, so the *row* gives way instead of the button.
- The width went from `max-width: 560px` to `width: min(720px, calc(100vw - 2rem))`.

That last one is the actual root cause and worth writing down. **560px was chosen when the
type scale was 100%.** At `html { font-size: 156% }` everything inside the dialog grew and
the box did not — 560px at this scale is about 359px of dialog, which is not enough for
three verbs. It is the mirror image of the rule already in CLAUDE.md: layout sizes stay in
px *and have to be chosen for the type scale*, not inherited from a smaller one.

At 720px the three buttons fit on one row with 40px to spare, the four-button "stopped
part-way" variant fits with 100px to spare, and the no-restart-point dialog fits too — all
three checked with a screenshot at 1536×718, with a long quoted line and with a short one.
Wrapping remains the fallback for a genuinely narrow window.

`.quoted-line` and `.modal p` also got `overflow-wrap: anywhere`: a quoted line is a
model's own words and can be one 200-character token, which would otherwise set the width
all over again.

`tests/ui.html` opens the real dialog and asserts `scrollWidth <= clientWidth` for both the
modal and the action row, that every button's rectangle is inside the modal's, that the
actions are still `position: sticky` (the 2.16 fix that keeps them reachable), and that
"Whole day instead" still carries `btn-danger` at rest. Reverting the CSS turns two of
those red.

## Point 26 — the same bug as 2.13 and 2.15, one level down

Diagnosis confirmed exactly: `.detail-value.is-long` and `.is-json` have their own
`max-height` and `overflow-y: auto`, the whole log list is rebuilt on every render, and the
wait ticker renders once a second while generating. New node, `scrollTop: 0`.

The existing fix is the pattern, so this copies it: an offset map in view state, a `scroll`
listener that records, a restore after mount. The only new problem is **naming a box that
does not survive the render**.

`detailBoxes` is recursive, so the name is threaded through it as a `path`: the caller
supplies the scope and the property names are appended as it descends, giving
`log:e42.prompt`, `log:e42.usage.total`. Three decisions inside that:

- **The scope is the caller's, not the component's.** `renderEntryRow` takes a
  `scrollScope` — `'log'` from the panel, `'popup'` from the Players popup, `'error'` from
  the error card. The same entry can be open in the log panel and in a popup over it at
  once; a shared key would throw one panel's scroll into the other. (The popup does not
  re-render, so nothing restores its boxes — it just must not collide.)
- **An unscoped payload is keyed with nothing at all.** `detailBoxes(x)` with no path
  produces no `data-scroll-key`, because a bare `prompt` would be the same key for every
  entry in the panel — remembering the wrong offset is worse than remembering none.
- **Only boxes that can scroll are keyed.** A one-line value has nothing to remember and an
  attribute on every value node is noise.

The restore is a plain synchronous pass at the end of `render()` (`restoreDetailScroll`),
not a `queueMicrotask` like the log list's: it does not have to wait for anything the log
list's re-centring does, and setting `scrollTop` forces the layout it needs on its own.

The test was wrong the first time and is worth keeping honest. It stepped the playhead with
**Next line** to force a re-render — but the block above it leaves the playhead on the last
beat of the last scene, so that button was disabled, no render happened, and the check
passed against the *old node*. It now steps backwards, asserts the button is live, and
asserts the box node is a different object after the render. With `restoreDetailScroll`
commented out the page goes red; before that change it did not.

## Point 27 — the report is the feature, the button is not

`debugReport()` is pure and exported, so `tests/ui.html` asserts its contents without a
clipboard. Everything else — the button, the "Copied" flash, the fallbacks — is small.

The context the error object cannot carry comes from two places:

- **The season, day, run terms and progress** are in view state already.
- **The failing call** is read back off the log. `agents.call()` writes its own FAILED row
  into `call-log` before rethrowing, and that row carries `model`, `purpose`, `who` and the
  phase. `failedCall()` walks the entries backwards for the last one with `detail.error`
  and no `retrying` flag — the retry rows are the same call, and the last one is the one
  that gave up. This is why the report can say *"Lily → anthropic/claude-haiku-4.5 (turn)"*
  when the exception itself knows none of that.

Three smaller decisions:

- **The raw body goes in whole**, and the report says how many characters it is. 2.7 exists
  because the useful half of a refusal is the *end* of it; a report that truncates is the
  same bug in a new place.
- **The cast's model ids are in it.** Not on the brief's list, but a JSON-shaped failure is
  almost always about *which* model, and the report is read by someone who does not have
  the season open.
- **Copying has three rungs and none of them may throw into the render.**
  `navigator.clipboard.writeText` (which rejects when the document is not focused, and is
  missing entirely on an insecure origin), then a hidden textarea and `execCommand`, then —
  if both fail — the text is put on screen in a selectable `<pre>` with a line saying the
  clipboard refused. The whole path is wrapped, including the assembly itself.

There is no UI test for the button, and that is deliberate rather than an oversight: an
error card needs a failed generation, and the only way to produce one in this app is a
real OpenRouter call. Not worth a test. The pure function is where the substance is.

*(Konrad has since pasted a real report into `PROJECT.md` point 35, so the shape is
confirmed against a live failure.)*

## Point 28 — she really was standing there

The premise was verified before changing anything, with a dry run through the real engine
(`runDay` + `fakeModel`, no OpenRouter). At the start of the afternoon phase the occupancy
was:

```
{p0..p5: castle-hall, molly: castle-hall}
```

and **15 of 15** player prompts in that phase listed *"Also in this room: … Molly (id:
molly)"*. She was in every afternoon audience as well. So the point reads the way the brief
guessed — take her out — and `host: false` on the `afternoon` phase does it.

Two things that made this invisible until now. `engine.js` only gives her a turn when
`HOST_TASKS[phase.id]` exists, and there is no `HOST_TASKS.afternoon`; and the floor loop
filters `present` against `livingPlayers`, which she is not in. So she never spoke and
never acted — she was simply *there*, in every prompt and on every frame of the stage, for
a whole phase. Silence is what hid it.

Day 1 borrows these phases from `STANDARD_PHASES`, so it is fixed by the same line.

The schedule test asserts the **invariant**, not a guest list:
`(phase.host !== false) === Boolean(HOST_TASKS[phase.id])`, for both days, naming any phase
that breaks it. It was a literal list first — and iteration 18 added a `competition-result`
phase halfway through, which turned it red for the wrong reason. Phases get added; the rule
is that *a phase Molly attends must be a phase she has something to do in*, and that is what
the check should say. `tests/game.html` runs two full days and depended on none of it.

## Point 29 — an act is narration, so it gets a narrator's box

`kind: 'act'` now bubbles, in a variant: dotted box, italic words, and a big chevron either
side in the speaker's colour.

**One predicate, three call sites.** The bug this replaces was not really "act has no
bubble" — it was that `renderStage` and `beatWordDurations` each had their own copy of
`kind !== 'say' && kind !== 'host'`, so a line that *did* get a bubble would still have
been shown fully lit and gone in `MIN_BEAT_MS`. `bubbleKind(beat)` is now the single answer,
and it returns the variant name, so the stage cannot draw a bubble the pacing does not know
about. `move`, `emote` and `idle` stay captions — they are the camera describing the room,
not a line the frog produced.

**The chevrons are horizontal on purpose.** `BUBBLE_HEADROOM` sets every scene's zoom, so
nothing decorative is allowed to grow it; the act variant's box top is asserted to be
identical to a spoken one's. The width does grow — about 40px — and the obvious worry is a
chevron hanging off a frog near the left edge, since the viewBox is fitted from occupant
positions rather than from the bubble node. Measured across every bubbled beat of a whole
dry-run day: **act bubbles overflow the viewBox by 0px**; the worst overflow in the day is
36px and it comes from an existing *speech* bubble. So this iteration did not make the
clipping situation worse, and the pre-existing 36px is left alone.

**Italic did not need a second constant.** CLAUDE.md warns that the geometry constants are
hand-tuned against `.iso-bubble-text` and that italic measures differently. It does — but
the estimate has far more slack than it looks: a full 34-character line measures about 272
user units against the 411 that `CHAR_W = 11.1` reserves. A separate `CHAR_W_ACT` was
written, measured, and then deleted as a knob nobody needs; the measurement is in the
comment instead.

**The emotion badge still fits.** It rides the bubble's bottom-left corner shifted right by
`emotionLabelWidth()`, and the left chevron sits *outside* that corner and is centred on
the box's vertical middle, so they never meet. Asserted, rather than argued.

The computed-style checks (dotted, italic) are in `tests/ui.html`, not `tests/index.html` —
**`tests/index.html` carries no app stylesheet**, only its own inline one, so
`getComputedStyle` there sees none of the `.iso-*` rules. That cost a debugging round;
worth knowing before writing the next style assertion. `index.html` keeps the markup and
geometry (class hook, two chevrons, their colour and sides, the headroom, the badge, the
shared word split); `ui.html` renders a hand-built day with a `say`, an `act` and a `move`
beat and checks all three on a real stage.

## Also

`beatWordDurations` / `beatDuration` were split into exported pure functions
`wordDurations(text, {to, speed})` and `beatMs(durations, speed)`. Nothing changed about the
arithmetic; it is now checkable without a running player, which is what lets the suite
assert that an act line is paced by its words rather than flashed up and gone.

`beatWords()` in `day.js` was dead code — defined, never called — and is gone.

## Left out

- **No UI test for the Copy debug info button** — see point 27 above. The pure function is
  covered; the button is three lines around it.
- **The 36px a wide speech bubble can hang past the viewBox** is pre-existing and untouched.
  Fixing it means fitting the viewBox to bubble extents, which changes the zoom of every
  scene that has ever had a wide line in it — a bigger change than this iteration wanted,
  and it would be a visible one.
- **A line mid-action still rewinds to the boundary before it** (2.12), unchanged.
- **A paused long speech still shows only its window**, including for the new act variant.
  It scrolls while playing, as speech does; growing the bubble when paused would change the
  stage's zoom mid-scene, which is the same reason it was left alone in 2.8.
- **Nothing measures the vertical fit of the generate dialog on a very short window.** It
  scrolls, and its actions are sticky, which is the behaviour 2.16 asked for; the test
  asserts the *regenerate* dialog fits `window.innerHeight` outright, which it does.
- **`localStorage` throws `QuotaExceededError` on a large day.** Seen repeatedly in the
  probe runs (`[store] could not save state`). It is pre-existing, it is caught and logged
  rather than fatal, and the folder-on-disk store is unaffected — but a day of 200+ entries
  with full prompts is over the 5MB budget, and one day that will matter.
