# Iteration 67 — Ending titles: the notebooks scroll by

**Points covered:** `PROJECT.md` section 20 ("Ending titles"). Marked `[ITERATION 67]`.

> At the end of every episode, make an "ending titles" section, but instead of showing titles,
> list all players' personal notes, and scroll them slowly for the viewers' convenience.

This is a **plan**, not a record. Everything below that has not been measured is a hypothesis,
and it says so. Contradicting this plan is a success; the record must carry a "where the plan
was wrong" section.

---

## What exists already

- **The ending screen (2.40)** — phase `ending` in `schedule.js`, the endless stair in
  `staircase.js`, a registry entry in `ceremony.js` with an HTML `overlay` (`endingCard`) because
  words inside the SVG scale with the viewBox. It is a still frame after `STAIR_TURNS` (three).
  It seats nobody, writes no header, costs no calls with no editor.
- **Notebooks (section 15)** — `log.notes`, day-scoped, up to `NOTES_LIMIT` (5000) characters a
  player, carried into the next day's log at creation. The Players popup reads
  `state.session?.log?.notes ?? day.log?.notes` (`day.js` ~2451).

## The design question, and my hypothesis

**Where do the titles live?** Two candidates:

- **(A) After the stair, on the same beat.** The ending ceremony gains a second stretch: three
  turns of the stair, then the credits roll over it (or over a darkened frame). One beat, one
  shot, one registry entry. Pro: no new phase, no new log line. Con: `ENDING`'s `maxEnd` becomes
  a function of the notes' length (4.6 already widened `maxEnd` to a function of the `for` data —
  precedent exists), and "the ending" and "the credits" become one animation.
- **(B) A new phase after `ending`**, e.g. `ending-titles`, with one visible `system` line in a
  room of its own (so `uncutCut` makes it its own shot, 2.40's argument), and its own registry
  entry with an HTML overlay. Pro: separate beat, separate step in the timeline, independent of
  the stair. Con: a new phase touches `schedule.js`, `estimateCalls`, the schedule tests that
  spell out every id, checkpoint resolution, and it must be `host: false`, write no header (or
  decide that it does and gets a title card), and cost nothing.

I lean **(B)** because "make an ending titles section" reads as a section of its own and the
timeline then shows it — but that is a guess. Pick one and argue it in the record. Either way:

- **It runs on every day**, including the day a side wins (the ending phase runs then too —
  check the Toads Meeting's early return does not skip it).
- **It costs no model calls.** Assert that in `tests/estimate.html` on the real engine, the way
  5.4 and 8.3 were asserted, not assumed.

## Whose notes, and as of when

- **"All players"** — hypothesis: every player in the season's cast who has a notebook for this
  day, **including those removed today or earlier** (section 15 deliberately carries a removed
  player's notebook). Order by seat. A player with an empty notebook: list them with a quiet
  "nothing written down" line, or omit — decide and say why. Molly has no notebook.
- **As of the end of the day**: the day's final `log.notes`. Because this is the last beat of the
  day, the current log's notes *are* the notes at that moment, both while generating and on
  rewatch — **verify** this: notes on a day already on disk come from `day.log.notes`; during
  generation from `session.log.notes`. There must be no path that shows *today's* notes on a
  rewatch of a different day (notes are day-scoped, so there shouldn't be).
- **Derived, never stored.** Nothing about the credits goes onto an entry's text, a beat, a scene
  or a prompt. If (B) writes a line, its `text` must name nobody and carry no notes (it enters no
  later prompt since logs are day-scoped, but keep it clean anyway), and `tests/sim.html` must
  still pass its every-prompt checks.

## Secrecy is not the concern here, but say so

Notes are private *to the players*; the viewer already sees them in the Players popup and in the
thought cards' register. Toads' notes may say "I am a Toad" — fine, the viewer knows roles. What
must hold is that **no player's prompt ever sees another's notes**, which nothing here should
touch. Model names: the credits may show a name + model like the roster/bubble tab do (2.32 says
the model is a fact about the production) — hypothesis, your call.

## "Scroll them slowly"

- **HTML overlay, not SVG** — same reason as `endingCard` and `chart.js`.
- **The scroll is an animation with a position**, so it belongs on the ceremony machinery
  (`state.animT`, one ticker, `paint`/overlay reads the frame) — *not* a CSS keyframe, which
  would restart on every rebuild (the wait ticker renders once a second while generating) and
  ignore the speed slider. See 4.6a and the "animate once per beat" rules in CLAUDE.md.
- **Speed**: hypothesis — a constant px-per-second (credits-like, e.g. ~30–40 CSS px/s at 1×),
  divided by `karaokeSpeed()` like every paced duration, with the beat held for exactly as long
  as the roll takes (`maxEnd`/`durationMs` from the content length). Up to ten notebooks of
  5000 characters is ~50,000 characters — at the owner's 1536×718 that may be many minutes.
  Measure the worst case and report it; the speed slider is the user's lever, and it is Konrad's
  decision whether a cap is wanted — do not invent one silently.
- **Pausing** must freeze the roll where it is; resuming continues (section 3 bug 3: play does not
  move the playhead). Stepping onto the beat again restarts it.
- **Readable on the owner's viewport**: stage frame about 1030×330 at 1536×718. Measure there,
  not at the test page's own 670px frame.
- When the roll finishes: hold on a final frame (like the stair's still frame), don't loop.

## Tests to write

- `tests/index.html`: the lookup (which players, what order, removed players included, empty
  notebooks handled, Molly excluded); the schedule id list if a phase is added (both days); the
  duration arithmetic as pure functions.
- `tests/ui.html`: the overlay appears on that beat and nowhere else; the scroll position follows
  `animT` and resumes after a rebuild; pausing freezes it; computed `animationName` is `none` on
  anything that must not keyframe.
- `tests/storage.html` / `tests/game.html` if a phase is added: checkpoint by `phaseId`, and a
  day saved before this iteration still loads and resumes.
- `tests/estimate.html`: no calls added.
- Screenshots at 1536×718 at the start, middle and end of the roll.

## Out of scope

Personal logs, thoughts and votes in the credits — the point says notes. Editing notes. A skip
button (the transport already steps).
