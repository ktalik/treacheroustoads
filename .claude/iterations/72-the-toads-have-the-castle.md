# Iteration 72 — the Toads have the castle (PROJECT.md section 21)

**Status: plan.** The implementing agent rewrites this into a record, with a **"Where the plan
was wrong"** section. Contradicting the plan with a measurement is a success.

## The points, verbatim

> ## 21. Last episode ending
>
> 1. When a day in a season is the last one, because The Toads have just voted and have the
> castle, display an ending screen instead of Molly on the staircase. Show Molly opening the
> envelope and reveal the vote. Show all players with their names and Toad/Frog indicators.
> Animate the disappearing of the removed player, and display the ending words saying that Toads
> have the castle - the end.
> 2. Update the "5 Players Game 1" Day 2, to contain this, so that I could regenerate a video
> with this.

## What the gap is (read from the code — verify)

- The Toads Meeting (19:00) seals a name; the removal is applied at the **next** day's first
  phase (3.1, `overnightPhaseId`, `applyToadsChoice` + `remove` in `runDay`). `winner(season)`
  counts the living, so at the ending phase (20:00, `ENDING_PHASE`, `endingText`) a night vote
  that *will* give the Toads the castle is not yet counted: `winner` is null, the stair plays
  the cliffhanger ("read out at breakfast… Day N+1 begins at eight"), and the season page will
  offer a day N+1 whose only purpose is to open an envelope and end. That is Konrad's
  "5 Players Game 1" Day 2.
- **So this is a game-state change as well as a screen**: on a decisive night, the envelope is
  opened at the end of *that* day, the removal happens then, and the season ends with
  `winner === TOAD`. No next day.

## Readings (assumptions, stated)

- **"Decisive"** means: applying the sealed choice exactly as the next morning would
  (`applyToadsChoice`, so **The Pond Shield** still blocks it — a shielded target is not removed,
  and then it is not decisive) leaves `winner(season) === TOAD`. Use the real function on the
  real season, never a re-derived count.
- **Scope: the Toads' night vote only.** A season the *Round Table* ends (the meeting returns
  early) keeps today's stair with its end-of-season text; say so in the record. (If it is trivial
  to give that case the same screen minus the envelope, note it as an option, do not build it.)
- **The screen replaces the stair on that day only.** Every other day's ending is untouched.
- **Authored text, not generated** — `endingText`'s argument (Molly knows the envelope; a fixed
  string cannot leak) still holds, and now the name *is* revealed on purpose, as data from the
  log, not from a model. Konrad's words: the Toads have the castle, the end. Keep the "no spaced
  em dash in a `system` line" rule (`endingText`'s comment says why).
- **Who is shown**: every player still in the game at that moment *including* the one about to
  be removed, with their names and team dots (section 19 — the dots come from `roleAt`; by now
  every role is dealt). Players removed on earlier days are not shown.

## Design, with hypotheses marked

- **Engine** (`runDay`, the ending phase): detect a decisive sealed choice; if so, apply it
  (removal with `reason: 'toads'`, same as the morning would), then append the new ending's
  entries — a structural line with the players present (so the stage has a cast; the stair
  seats nobody), Molly opening the envelope, the name read, the departure, the closing words —
  carrying markers in `detail` for the stage (e.g. `detail.finale: {step, targetId}`), in
  `detail` only, never in a way that reaches a prompt. **Mind 3.1's rule**: a shot's cast is the
  union of its beats' audiences, and here the removed player *is* meant to be on stage until the
  animation takes them away — say how that interacts with `stageCast`.
- **Where it happens.** *Hypothesis:* the stair cannot hold a cast (`anchors: null`), so this
  day's ending needs a room with a ring or row — the Pond's Round Table ring, or a dedicated
  ending location in `locations.js`. Decide by looking at screenshots; record why.
- **Animation**: a ceremony registry entry (`src/world/ceremony.js` contract, `docs/design/
  animation.md`): Molly with the envelope (reuse `envelope()` from 2.39, Molly as the host frog or
  robed per section 3 bug 5 — decide), the reveal of the name (an HTML overlay like the ending
  card, per the registry's `overlay` member), the removed player fading out (opacity on their
  node, `paint` moves/fades nodes, never re-renders; their name tag and dot go with them), and
  the closing card. Durations through `durationMs`/`maxEnd` so `beatDuration` holds the beat —
  and so **the video films it** (the film path uses the same registry; run `run-live-video.sh`
  or at least a short film of this day and look at frames).
- **Season state**: `saveOutcome` gets the removal and the winner; the season page then offers no
  next day. `removeLastDay` (6.1) must still invert this day exactly — the property test in
  `tests/storage.html` should cover a decisive-night day.
- **Estimate / cost**: this phase should still cost **no model calls** (authored text, no host
  turn). Assert it.

## Point 2 — Konrad's existing "5 Players Game 1" Day 2

His data lives only in his Chrome's IndexedDB (no folder is connected; checked: no season
folder on disk). Nothing here can edit it directly. *Hypothesis to verify:* **"Regenerate from
this line" on Day 2's ending line** resumes from the phase boundary after the Toads Meeting and
re-runs only the ending phase with the new code — which costs **zero model calls** (the ending
phase writes no header, asks no title line, has no host turn) and leaves the Toads Meeting and
its sealed name exactly as they were. If that holds, point 2 is that one action, and the record
must say precisely where to click. Prove it on a dry-run season built to the same shape (5
players, Toads win on the night of day 2): generate days 1–2 with the *old* ending, then
regenerate from the ending line with fakeModel's call counter watching, and assert **no model
call** was made and the new ending is there with the season now won. If it does not hold (no
checkpoint at that boundary, or it would remake the meeting), build the smallest honest
alternative — e.g. a "finish this season" action that applies exactly this and nothing else —
and say why.

## What must not break

- Every non-decisive day's ending (the stair and its card) byte-for-byte.
- The morning-envelope path on non-decisive nights (3.1).
- The Shield blocking a removal.
- The whole suite green; no model calls in tests; `removeLastDay` inverts the new day.
- Secrecy: nothing a player can read changes (the ending happens after the last prompt of the
  season, but assert no prompt sees the new entries anyway).

## Record

Screenshots of each step at 1536×718; frames from a filmed video of the dry-run day; the
Point-2 procedure with the call count proven zero. Update `docs/design/game-rules.md`,
`animation.md`, `domain.md` (the ending phase) and `still-to-build.md`.
