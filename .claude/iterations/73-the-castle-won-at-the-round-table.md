# Iteration 73 — the castle won at the Round Table (PROJECT.md section 21 point 3)

**Status: plan.** Everything below marked *hypothesis* is a guess made before reading the code
closely; the iteration 72 record shows how often these are wrong. Design references to read
first: `docs/design/game-rules.md` ("The season's last ending"), `domain.md`, `animation.md`,
`resume.md`, `cost.md`, `simulation.md`, `overlays.md`, `video.md`, `persistence.md`, and
`.claude/iterations/72-the-toads-have-the-castle.md` in full — this iteration is its sequel.

## The point, verbatim

> 3. When the Toads outnumber the Frogs team, as a result of The Round Table, show the final
> end game sequence similar to the point 1.

Point 1, for reference:

> 1. When a day in a season is the last one, because The Toads have just voted and have the
> castle, display an ending screen instead of Molly on the staircase. Show Molly opening the
> envelope and reveal the vote. Show all players with their names and Toad/Frog indicators.
> Animate the disappearing of the removed player, and display the ending words saying that Toads
> have the castle - the end.

## Konrad's ruling (asked before planning)

Two readings were possible; Konrad chose: **the day ends at the Round Table.** Once the
Round Table's vote leaves the Toads outnumbering the Frogs (`winner(season) === TOAD`), there
is **no Chimney Room and no Toads Meeting** that day — nothing is left to decide, and those
phases would only spend model calls. The finale plays straight after the vote and reveals
**the Round Table's vote** where point 1 revealed the envelope.

The rejected reading (keep every phase, only swap the stair for a finale when the meeting had
nobody to seal) is *not* to be built.

## What happens today (read off the code, verify)

- The engine runs every phase of `phasesForDay(n)` regardless of `winner()`. After a Round
  Table that hands the Toads the castle:
  - if a Frog is left, the Toads Meeting seals them and `decisiveNight` (since 8b7fe10) puts
    the ending on the envelope finale (`runFinale`, `pond-at-night`);
  - if no Frog is left (e.g. two Toads and one Frog at the table, or a Round Table of two whose
    tie Molly settles against the Frog), the meeting seals nothing and the ending is the stair's
    end-of-season card.
- `runRoundTable` (`ceremonies.js`) already reveals the ballots in order (`detail.vote`), has
  Molly announce the tally or settle a tie, takes the loser's exit statement (one model call),
  has Molly confirm or correct the role, and removes them.
- The vote charts (`world/chart.js`) are derived from the log over the stage.

## The shape to build (hypotheses)

1. **Stopping the day.** After the vote phase, if `winner(season) === TOAD`, the engine skips
   the remaining standard phases up to the ending and plays a **vote finale** instead. Where the
   skip lives is the main decision: `phasesForDay` is the single source of truth for the
   schedule, but the skip depends on the game state, which `phasesForDay` cannot see.
   *Hypothesis:* the engine decides (one predicate in `rules.js`, e.g. `wonAtTheTable(season)`
   or reuse of `winner()`), and the finale runs as the ending phase (`ENDING_PHASE`) with a
   variant, so there is still one finale mechanism, one registry entry, one room. Select phases
   **by id**, never by index. Whatever skips them must be read by the engine *and* the estimate
   *and* resume/checkpoints — never test a phase id at one call site only.
2. **The vote finale's steps** — "similar to point 1": instead of *open* (the envelope), a step
   that **reveals the vote** (who voted for whom, or the tally — Molly reading it out, the stage's
   own vote chart, or a card; decide by screenshot), then *name* (the player the table sent out,
   seat colour and team dot), *leave* (the disappearing animation), *end* ("The Toads have the
   castle." / "The end."). Everyone still playing is in the room with names and Toad/Frog dots,
   as in point 1. Authored text only, **no model call** in the finale itself.
3. **The Round Table's own exit vs. the finale's leave.** Today the loser leaves at the Round
   Table (exit statement, Molly's correction, removal, out of occupancy). Point 1's sequence has
   the leaver *in the room* when the name is read, then walking out. Decide whether the vote
   finale (a) follows the Round Table as written, with the loser brought back for the finale, or
   (b) the Round Table's removal is the finale's — the exit statement stays (it is part of the
   vote) but the walk-out is the finale's *leave*. *Hypothesis:* (b) reads better and avoids the
   loser leaving twice; check the audience/occupancy rules (the stage's cast is the union of a
   shot's audiences; take a player out of occupancy before the header when they are gone).
4. **Room.** *Hypothesis:* `pond-at-night` again (built for exactly this frame, the stair's
   scale, cards in the right half). The Round Table room itself was rejected in iteration 72
   because the players became thumbnails; do not retry it without a reason.
5. **The season record.** `done` carries `winner: 'Toad'`; `saveOutcome` writes it; the season
   page shows the banner and offers no next day — as point 1.

## What must not break

- Point 1's envelope finale (`decisiveNight`) for a day the Round Table did **not** win. The
  8b7fe10 case (Round Table left two Toads and one Frog, meeting sealed the last Frog) now
  ends at the Round Table instead and never reaches the meeting — update its test and the
  game-rules.md paragraph that describes it, rather than leaving both behaviours documented.
- A **Frog** win at the Round Table (the last Toad voted out) is out of scope: point 3 is about
  the Toads. Keep its current behaviour and say so in `still-to-build.md`. (Whether it too
  should stop the day is Konrad's to ask for.)
- A Round Table of two whose tie Molly settles against the Frog is a Toad win at the table —
  it gets the vote finale.
- The Shield blocks only the Toads Meeting's removal — it has no part here.
- **Zero model calls after the vote.** Iteration 72's first run sent two metaprompts after
  "The end." because the floor loop ran in the finale's room. Assert zero stand-in answers
  (`fakeCallCount()`) and zero network requests after the Round Table on every page that
  touches this.
- The editor: the finale is kept whole, never cut (as point 1). Whatever the editor is asked
  about the Round Table itself stays as it is.
- `estimateEpisodes` already books a Round Table win to its own day — verify, don't assume.
  `estimateCalls` for a day that *might* end at the table: decide whether the upper bound
  still includes the skipped phases (it is an estimate of the worst case — *hypothesis:* it
  should, and the lower bound need not). The Regenerate dialog's quoted range must match what
  is spent.
- **Checkpoints and resume:** a checkpoint names its phase and leg by id and `log.nextId` is
  restored, never recomputed. A resume or rewind landing after a Round Table win must not
  replay the skipped phases. `removeLastDay` must invert such a day exactly (`tests/storage.html`
  has the property for point 1 — extend it).
- The timeline / schedule bar / episode overview must not show phases that did not happen as if
  they did, nor break on a day with fewer phases. The video (`src/video/`) must film it — the
  registry is the film's too; run `tests/live-video.html` with `&moments=1` once at the end.
- A day after such a finale opens nothing.
- Prompt rules: no violent or detective-genre word, say what a removal is, no spaced em dash.

## Konrad's "5 Players Game 1" (report, do not promise)

His day 2 is the 8b7fe10 case: the Round Table left two Toads and one Frog. Under this
iteration it should end at the Round Table. Find out — on dry-run days of the same shape made by
the **previous commit's own code** (`git archive` into the scratchpad, own port), exported and
imported into this branch — whether **Regenerate** from the Round Table's last line rewrites
the day to end on the vote finale, and **what it costs** (the dialog's range, stand-in answers,
network requests). Write the click-by-click procedure into the record, as iteration 72 did. Never
run a non-dry generation to check it.

## Tests (what they should say)

- `index`: the predicate; the vote finale's words and steps; the drawing and the cards for the
  vote variant.
- `sim`: a day whose Round Table hands the Toads the castle ends at the table, with and without
  an editor, with a Frog left and with none, and a tied Round Table of two settled against the
  Frog; no Chimney Room / Toads Meeting entries that day; point 1 still fires when the table did
  not win; zero calls after the vote.
- `estimate`: quoted vs. made for such a day; zero after the vote.
- `storage`: `removeLastDay` inverts a day that ended at the table.
- `ui`: through the real day player, and the Regenerate procedure above.
- `game`: whatever it currently asserts about season endings, kept true.

## Screenshots

At `--window-size=1536,718`: every step of the vote finale, early and late, looked at.
