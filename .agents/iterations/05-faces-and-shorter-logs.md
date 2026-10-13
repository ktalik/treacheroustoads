# Iteration 5 — Faces, shorter logs, and closing point 6

**Points covered:** 16 (emotions as a new action, shown as an animated bubble), 22 (short
logs that expand), 20 (Molly and the Video Editor read their own logs), and the residual
of 6 (concurrent rooms must reach the episode *sequentially*).

Chosen as one iteration because all of it lives in the same seam — what an agent expresses
and what the viewer reads — and because none of it adds an LLM call: an emotion rides the
turn call that was already being made, so the cost of generating a day is unchanged.

## Built

```
src/emotions.js         the twelve emotions, and the one place a model answer is validated
src/world/iso.js        emotionFace / emotionBubble, and the badge a speech bubble carries
src/sim/logs.js         `emotion` on every entry; hostLog() and editorLog()
src/sim/agents.js       emotion in the action schema; Molly's turn is structured now
src/sim/engine.js       the `emote` action; toScenes splits a cut by room
src/views/day.js        the bubble on stage, the emotion chip and clipping in the log
```

- **An emotion is both an action and a modifier.** The spec asks for a new action, so
  `emote` is one — a beat where the face *is* the move. But a player should also be able to
  talk and look angry, so `emotion` is a field on every action. Both paths end in the same
  place: `emotion` on the log entry.
- **Molly emotes too** ("Players (and host)"), which meant her turn stopped being a
  plain-text call and gained a `{speech, emotion}` schema. She is the only agent whose call
  shape changed.
- **Emotions are public information, not decoration.** They go into `formatForPrompt`, so
  the other players read `Hazel [suspicious]: "..."` in their transcript, and into the
  batch the editor cuts from. A face nobody can read back would be a screensaver.
- **Faces are strokes, in the frog's own colour** — same wireframe language as everything
  else, and the same rule as the silhouette: a face must never hint at who is a Toad.
- **Log lines clip at 70 characters** and open on click, alongside the `detail` payload
  that was already expandable.
- **`toScenes` splits an editor cut by room**, the way `passthroughScenes` already did.
  This was point 6's residual: a scene names the one room the player stages, so a cut
  spanning both boats used to stage one boat while playing the other's dialogue.

## Decisions

- **The emotion badge rides on the speech bubble, it does not stack above it.** Stacking
  needed ~48px more headroom than `BUBBLE_HEADROOM` reserves, and raising that constant
  would have zoomed every scene out by about 8% for a feature that appears on some beats.
  Standalone (r=20, with a tail) it fits in the headroom that already exists; on a bubble
  it sits on the box's bottom-left corner and costs nothing.
- **Two nested `<g>` elements for the pop.** A CSS `transform` animation overrides an SVG
  `transform` attribute on the same element, which snapped the bubble to the origin. The
  outer group positions, the inner one animates. There is a check for this.
- **Badge radius 19, not 14.** At 14 the strokes collapsed into a blob next to the 18px
  bubble text — found by looking at it in the real browser, not by a test.
- **Clip at 70 characters, not 150.** 150 was picked from the sentence; in a 335px column
  at this type scale it was still six lines and read as no shorter at all. 70 is roughly
  what a speech bubble itself holds (2 lines of ~34), so the log shows about as much as the
  stage does and the rest is one click away.
- **An unknown emotion draws nothing rather than an empty box**, and `emote` with no usable
  emotion degrades to silence — same rule as everywhere else here: a bad model answer must
  never stall the day or render a hole.
- **`hostLog` / `editorLog` are one definition each.** Four call sites were filtering the
  log for themselves and one of them — the competition plan — was passing no log at all,
  which is what left point 20 partial.

## Tried and dropped

**Collapsing runs of model-call rows into one line.** It sounded like the obvious win for
point 22 and it is not: a call is appended immediately *before* the beat it produced, so in
a dry run 88 of 103 runs of hidden entries are a single row, and grouping saved 19 rows out
of 122. Measured before shipping, then removed; the "Hidden rooms" checkbox is what keeps
the debug channel out of the way. The design that *would* pay is folding each call into the
beat it caused — that needs a call-id link threaded through every agent method, and belongs
to its own pass.

## Left out

- **Ceremonies do not emote.** Votes, exit statements and the Toads' decision still have no
  face, though they are the most charged moments in the day. Each would need its own schema
  change; the turn loop and Molly were the spec's ask.
- Points 5, 10 (files and resume), 15, 17 remain.

## Follow-ups asked for after the iteration landed

Three small changes to the same surface, so they are recorded here rather than as their
own iteration.

- **Molly leaves the players alone.** `morning-chats` carries `host: false`, so she greets
  them at 09:00 and is not seen again until the competition. Day 1 picks this up for free —
  `FIRST_DAY_PHASES` slices its middle out of `STANDARD_PHASES`. `breakfast` and `afternoon`
  are the parallel cases and were **left as they are**: the owner named the morning chats.
- **The log payload is boxes, not a JSON dump.** `components/detail.js` renders one box per
  property with the property name as a small header, and `components/markdown.js` renders
  string values — every prompt in `prompts/` is a Markdown document, and a JSON blob made
  them unreadable. The renderer covers only the subset those documents use. It escapes
  first and inserts tags second, because model output flows through it: there is a check
  that `<img onerror>` and `javascript:` links come out inert.
- **The divider between the log and the stage drags**, with a double-click reset and arrow
  keys, persisted through new `getPref`/`setPref` helpers in `store.js`.

Three things only the real browser showed:

- The payload inherited `font-style: italic` from `.log-row.is-invisible`, so a whole
  rendered prompt came out slanted.
- `max-height: 22rem` on a long value is 550px at this type scale — it filled the panel.
  In px now, like every other layout size here.
- Prompts are hard-wrapped at ~90 characters, and honouring those newlines as `<br>` left
  the text ragged in a narrow column. Single newlines are soft breaks now, as in Markdown
  proper; two trailing spaces still force one.

## Notes

- The fake model now produces a long line every seventh beat, so the clip path and the
  bubble's wrapping are exercised by a dry run. Without it no test could reach either.
- One check written this iteration was wrong before it was right: "both boats reached the
  episode" tested the stand-in editor's taste (it only ever keeps a batch's first two
  beats), not the splitting. Replaced with a direct `toScenes` unit check.
- Verified in the real browser as well as headless: created a season, generated day 1 as a
  dry run, and looked at the badge, the standalone pop and the clipped rows. The throwaway
  season was deleted from `localStorage` afterwards.
