# Iteration 16 — A calmer bar, and a quieter Molly

**Points covered:** milestone 2 points 19–24, which is all of milestone 2 as written.

- **19** — hidden rooms shown by default on the day log.
- **20** — the karaoke speed slider takes floating-point values.
- **21** — the emotion graphic looped its pop while generation ran in the background.
- **22** — the control bar a fixed height, the generate helpers smaller, the call info
  scaled to fit the width.
- **23** — the emotion's name outlined in black rather than white.
- **24** — Molly is too verbose about the competition at the morning intro.

Six small things noticed while watching a real run, grouped into one iteration because
each is a handful of lines. Five are presentation; the last one is a prompt.

## Built

```
src/views/day.js        showInvisible defaults on; sliderToSpeed/speedToSlider/describeSpeed;
                        fitFontSize + fitTransportText; poppedBeatKey
src/world/iso.js        animate → popClass(); the name's stroke is dark
src/sim/engine.js       the two morning HOST_TASKS, and what hostTaskFor hands them
src/sim/agents.js       shortTease(); the hint's schema description
prompts/molly-competition-idea.md   what a hint is allowed to be
assets/styles.css       fixed-height transport, .btn-xs, .iso-emotion-pop.is-settled
run-tests.sh            delete each run's Chrome profile
```

## Point 19 — hidden rooms are on

One line. Worth writing down only because `state.showInvisible` gates two things, not one:
the invisible rooms in the day log *and* the secret state in the Players popup (role, the
Pond Shield). Turning it on by default therefore reveals roles in the popup too.

That is the right coupling, not an oversight. With hidden rooms on, `mollys-mind` is on
screen — and that is where Molly writes down which shoulders she touched. Hiding the role
in the popup while the log spells it out three rows up would be a strange kind of secrecy.
The two move together, as they always have.

## Point 20 — a slider with fractions

The old slider was an index into seven discrete speeds. It is now continuous, and
**logarithmic**: the slider's value is the exponent, the speed is `2 ** t`.

A linear 0.25 → 4 track sounds simpler and is worse. 1× would sit a fifth of the way
along, so "normal" would be a cramped corner and three quarters of the travel would be the
fast half. On a log track 4× slower and 4× faster are the same distance from the middle,
and the middle is exactly 1×.

`sliderToSpeed` / `speedToSlider` / `describeSpeed` are exported and pure, so the mapping
is checked as arithmetic rather than by dragging a thumb in a test. `describeSpeed` prints
`1.41× faster`, not `1× faster` — the old label rounded to whole multiples, which with a
continuous slider would have told the user their speed had not changed.

## Point 21 — the pop was playing once per render, not once per beat

The report was that the emotion's animation loops, and only while generation runs in the
background. Both halves of that are the same cause: the stage is rebuilt on **every**
render, and while generating the wait ticker renders **once a second**. So the face sprang
back into place every second for as long as its line was on screen.

The fix is that the view now says whether this render moved the playhead:
`poppedBeatKey` holds `cursor:beat:entryId`, and `emotionBubble` / `speechBubble` take an
`animate` flag that adds `is-settled` — which turns the animation off — when it did not.

Two properties this deliberately keeps:

- **The badge is still drawn when settled.** Only the animation stops; nothing moves.
- **It is a "same beat" rule, not a "once ever" one.** Stepping to another line and back
  pops again, which is what a user stepping through lines expects.

This is also why the karaoke goes through `bubble.update(word)` rather than `render()` —
the same class of bug, fixed a different way in 2.8. Both defences are now in place.

## Point 22 — a bar that does not change height

The bar used to be `flex-wrap: wrap`, so the moment the call info grew — "2 calls — 7s" is
wider than "generating…" — it wrapped onto a second row, shoved the stage down, and then
sprang back a second later. On a fixed-height page that is the worst possible thing for it
to do.

It is now `nowrap` at a fixed 66px, `overflow: hidden`, and every child is
`flex-shrink: 0` **except** the call info. In order of what gives ground:

1. The generate helpers were made the smallest thing on the bar (`.btn-xs`, and a
   `.gen-label` smaller than `.small`) — the spec asked for this first, and it is what
   buys the call info its room.
2. `.player-page .btn-play` drops from `6.5rem` (162px at this type scale!) to 104px.
3. The call info takes whatever is left and **scales its own type** to fit:
   `fitTransportText` resets the size, measures `clientWidth` against `scrollWidth`, and
   writes one font size. One reset, two reads, one write — it runs on every render, and
   once a second while generating.
4. Below `MIN_TRANSPORT_TEXT_PX` of room it is **hidden** rather than shrunk. Dragged far
   enough, the buttons fill the bar on their own; a few pixels of a model name showing from
   behind the last button is worse than nothing.

`fitFontSize` is pure and exported, because the interesting cases — a box squeezed to
nothing, text far too long for its floor — are arithmetic and not layout. The ratio is
multiplied by 0.98: text width is very nearly linear in font size, and the slack covers
the part that is not, so one pass is always enough and the fit never loops on a measure.

**`min-width: 0` was the other half.** A grid item's default `min-width: auto` is its
min-content width, and with nothing on the bar able to shrink, that became the sum of the
buttons — which pushed the whole page wider than the window. `.player-layout .stage`
already had it; the transport needed the same reasoning applied to `overflow: hidden`.

The transport is inside the stage column, so the log divider is the other thing that
changes its width. `setLogWidth` refits during a drag, which is the one place the layout
changes without a render.

## Point 23 — outlined in black

Every seat colour is light against this scene, so a white halo behind a coloured word
blurred into it instead of separating it. The stroke is now `#04100d` and a touch heavier
(2.6 rather than 2). `paint-order: stroke fill` is unchanged and still load-bearing.

The test asserts *darkness by luminance*, not one literal hex, so the ink can be tuned
without a red suite.

## Point 24 — Molly says one mysterious thing and stops

Two changes, because the verbosity had two sources.

**What she is given.** `hostTaskFor` used to append `The hint you settled on: "…"` and
leave the rest to her judgement. She now gets the tease *and* an explicit instruction that
it is the entire subject: do not explain it, expand it, add a second hint, or say anything
about what the game involves. The competition phase still gets the whole plan — that is
where it belongs.

**What the hint is.** The prompt now asks for one of three shapes — a one-line riddle, two
mysterious words, or a single fun word — capped at fifteen words. And because a schema
description is a request rather than a guarantee, `shortTease()` clamps it: an over-long
hint falls back to its **first sentence** rather than being chopped mid-phrase, so what
survives still reads as something a host would say.

Day 1 got the other half of the point: `molly-introduction` now opens the season — what is
at stake, and why they should want to play — and drops the tease at the very end.

## Also

`run-tests.sh` deletes each run's Chrome profile. They are ~150MB each, six per run, and
they were never being cleaned up — this is the thing that filled the disk with about 130
of them and started failing writes with ENOSPC. A cold profile per page is deliberate
(Chrome caches the test page otherwise), so it has to be deleted rather than reused.

## Left out

- **A paused long speech still shows only its two visible lines.** Unchanged from 2.8, and
  growing the bubble when paused would change the stage's zoom mid-scene.
- **Nothing measures whether Molly obeyed.** `shortTease` clamps the *hint*; the greeting
  itself is prose from a model and could still ramble. A word cap on her turn was
  considered and rejected — cutting a host mid-sentence is worse than a long greeting, and
  the prompt now says the same thing three ways.
- **At the very narrowest, the call info disappears rather than shrinking further.** That
  only happens below ~440px of stage, which the divider allows but the owner's 1536px
  window never reaches.
