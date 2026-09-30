# Iteration 72 — the Toads have the castle (PROJECT.md section 21)

**Status: done.** Design references: `docs/design/game-rules.md` ("The season's last ending"),
`animation.md` (the registry's seventh entry), `domain.md` (the ending phase), `world.md`
(`pond-at-night`), `resume.md` (regenerating from an ending), `cost.md`, `persistence.md`,
`overlays.md`, `simulation.md`, `testing.md`, `video.md`, `still-to-build.md`.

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

## Point 2 — what Konrad does (the answer first)

**One action, zero model calls.** Proven below on dry-run days of the same shape made by the
*previous commit's own code*, with and without an editor, dry and not dry.

1. Open the app on 8777 → **Seasons** → **5 Players Game 1** → **Day 2**.
2. *Only if* the season page shows a **Day 3** (you pressed "Start day 3" at some point): remove
   Day 3 first with its remove control on the season page. It is empty, so nothing is lost.
3. In the day player's **Day log**, scroll to the **last line** — "Molly climbs, and the sealed
   envelope goes up with her. … Day 3 begins at eight in the morning; be at the table." — and
   **click it**, so the playhead is on it.
4. Press **Regenerate** in the transport bar. The dialog "Regenerate from this line?" must say
   **"… 1 line(s) on camera, starting inside 20:00 — The Envelope."** and **"Between 0 and 0
   model calls to remake the rest of the day."** It also says "the nearest point … is a little
   before this line" — harmless: the restart point is the end of the Toads Meeting, and nothing
   above the line is remade. **If it quotes anything but 0 and 0, stop**: that night does not
   give the Toads the castle (a Pond Shield in the way, most likely) and regenerating would only
   write the stair again. Tell me and we look at the day together.
5. Tick **Dry run** (belt and braces — the dialog then says "Dry run — 0 to 0 scripted
   responses, nothing spent."). The finale is authored text, so the result is identical either
   way; ticking it makes a mistake impossible to pay for.
6. Press **Regenerate from here**. It finishes at once. Day 2 now ends on the finale, the season
   page shows "The Toads have the castle. The Frogs can no longer outvote them." and offers no
   Day 3.
7. **Make video** on Day 2 as usual.

What it costs: **nothing** — no model call either way (below). What it keeps: every line up to
the old ending, byte for byte, the Toads Meeting and its sealed name included.

## What was built

- **The rule** — `decisiveNight(season, targetId)` in `rules.js`: the morning's own
  `applyToadsChoice` + `remove` on a *copy* of the cast, then `winner()` of the copy. So the
  Shield still blocks it (and is not spent by the asking), and a season already won is not
  "just voted". Null means the stair, exactly as before.
- **The engine** — at the ending phase, `finale = decisiveNight(...)`; if set: `finaleRooms`
  (the phase's new `finale: 'pond-at-night'` field) seats everyone still playing; the editor is
  not asked (`cutting = editor && !finale`, the beats go on camera whole, "Kept whole" in the
  editing room); **the floor loop is skipped** (`legs = []`); `runFinale` in `ceremonies.js`
  makes the removal (`reason: 'toads'`) and writes four authored `system` lines (`FINALE_STEPS`,
  `finaleText`) with `detail.finale: {step, target, day}` (+ `winner` on the last), taking the
  leaver out of occupancy after the "leave" line. `done` then carries `winner: 'Toad'`, so
  `saveOutcome` writes it and the season page shows its banner. The morning skips a sealed name
  that has already left (a day after a finale opens nothing).
- **The estimate** — `estimateCalls` charges the ending no cut when the walk starts at an ending
  `decisiveNight` says is the finale (the Regenerate dialog's case), and does not count an
  already-gone name out twice. `estimateEpisodes` walks the new rule (below).
- **The stage** — `src/world/finale.js`, registry entry `FINALE` (seventh): `finaleFor`,
  `finaleScene`, `finaleFrame` (t in seconds), `leavePath`, `paintFinale`, `finaleCard`.
  `pond-at-night` in `locations.js`. `day.js` hands every `overlay` the frame's `nameOf`,
  `seatColorOf`, `teamOf`. CSS: `.finale-layer`, `.finale-card`, `.finale-name`, `.finale-dot`,
  `.ending-layer.is-finale`.
- **`fakeCallCount()`** in `fakeModel.js`: every stand-in answer since the last reset — a meter
  for "no call at all".
- **Tests** (per page, below): the rule, the words, the room, the drawing and the cards
  (`index`); the finale on the engine in every branch — decisive with and without an editor,
  the Shield, already won, not decisive, and a day after a finale (`sim`); zero quoted, made
  and answered (`estimate`); a real day 2 that ended on the finale in a seven-player season
  (`game`, when the stand-in gets there — it has on every run); the removeLastDay property on
  such a day (`storage`); point 2 through the real day player (`ui`); finale moments in
  `live-video.html`'s `&moments=1`.

## Design choices

- **Where: `pond-at-night`, a new location built like the stair.** The plan's first candidate,
  the Pond's own ring, was tried and screenshotted at 1536 × 718: the three players left were
  thumbnails and the name card could only go on top of them. The new room is the stair's frame
  (void ground, 9 × 9, same scale) with a small Round Table and a ring for up to seven, placed
  left of centre so the cards take the right half as the stair's card does. Named "The Pond, at
  night": it is still the Round Table where every name has been read, in the dark.
- **Molly: her robe, hood back, head in** — the figure that collected the envelope an hour
  earlier and the one the stair shows on every other night; drawn by `paint`, never an occupant,
  so `host: false` holds and no rule about her attendance moved. No speech bubbles; the words
  are cards, as on the stair.
- **Four beats, one step each**: *open* (5s — she breaks the seal, the flap stands up, the sheet
  comes out; caption card with the line), *name* (5s — "The envelope names", the name in its
  seat colour with its team dot, "The Toads settled on it at their meeting at seven."),
  *leave* (4.5s — the leaver walks out round the aisle and off into the dark, frog and tag fading
  together; caption card), *end* (8s — "Treacherous Toads" / **"The Toads have the castle."** /
  **"The end."**, in the stair card's clothes). ~22.5s in all at 1×.
- **Names and dots are the stage's own.** Everyone still playing is in the room, so every tag
  has its section 19 dot and the roster lists them; the leaver is removed from both on the last
  beat.
- **Authored text, no model**, for `endingText()`'s reason — the name comes from the sealed id
  on the log. No spaced em dash; says what a removal is ("packs, and leaves the castle").

## Where the plan was wrong

- **"Zero model calls" held — but not on the first run, and the first run would have cost
  money.** Proving point 2 on the old day, the new ending was written and then **two metaprompts
  went out after "The end."**: the floor loop ran in the finale's room. The stair is free only
  because its room is empty; the finale's room holds the cast. Without a key they failed (the
  worktree has no `.env`); with Konrad's key they would have been two paid calls per regenerate.
  Fixed by skipping the loop explicitly, and every page that touches the finale now asserts zero.
- **The plan did not see day 1.** A decisive night is not a day-2 thing: **five players' first
  night is decisive** (two Toads, three Frogs → two and two), so a five-player season is now
  **one episode**, ending on day 1's finale unless the Shield is in the way; seven end on day 2.
  Konrad's own day 2 exists only because the old code let a won season run on: the Toads won at
  day 2's breakfast, nothing checked mid-day, and the vote then took a Toad and put the game back
  in play. `estimateEpisodes` had to follow (5 → 1, 7 → 2, 9 → 2, 11 → 3, 13 → 4, …; the
  "eighth player shortens the season" step is gone) and the configuration screen now says
  "about 1 episode" for five — flagged for Konrad in `still-to-build.md`.
- **"This phase costs no calls" was only true without an editor.** The stair costs one cut when
  there is an editor, and an editor keeping "the first two beats" would have cut the name or
  "the end". The finale skips the editor, so it is zero either way; the estimate knows only when
  its walk starts at the ending, which is exactly the dialog Konrad will read.
- **The Pond was the wrong room** (above) — two screenshots, then a location of its own.
- **Molly "as the host frog or robed — decide"**: robed. The host frog would have needed Molly in
  the audience of a `host: false` phase, and the robe is continuous with the sealing and the stair.
- **A plan hypothesis that held exactly: the checkpoint.** The ending's line is written straight
  after the Toads Meeting's phase checkpoint, whose `nextId` is that line's id, so the rewind
  lands on the meeting's boundary and only the ending runs. The dialog's "a little before this
  line" is literally true and remakes nothing.
- **A dry-run's night is not always decisive** — the second old fixture (with an editor) had the
  Pond Shield in the sealed name's pocket, so its night does not win it: regenerating correctly
  wrote the stair again, and asked the editor for its one cut, exactly as the dialog quoted
  ("Between 1 and 1"). That is why the procedure says stop on anything but 0 and 0.
- **Tests had to move off five players** wherever they meant "two ordinary days": the sentinel
  run to eight (six rows a boat of one; seven's second night wins it), `game.html`'s consistency
  block to six, `storage.html`'s three-day fixture to ten. A per-phase reflection-order check in
  `sim.html` was really per-loop and is now written that way (two boats at eight players).

## The point-2 proof, measured

Two dry-run seasons of Konrad's shape (five players, four actions a phase, generated in the day
player by commit 774d278 — the code as it was before this iteration): one without an editor,
one with. Both day 2s: breakfast took a Frog, the vote took a Toad, the night sealed a Frog;
both ended on the stair's "Day 3 begins at eight". Each exported as a season file and imported
by the new code into a fresh store, then clicked through the steps above in a headless day
player with `fetch` wrapped to count requests and refuse any to OpenRouter:

| Day 2 made by the old code | Regenerate dialog | Dry | Stand-in answers | Network requests | Result |
|---|---|---|---|---|---|
| no editor | Between 0 and 0 | no | 0 | **0** | finale, winner Toad, 345 → 348 entries |
| no editor | 0 to 0 scripted | yes | **0** | 0 | the same |
| editor, Shield in the name's pocket | Between 1 and 1 | no | 0 | 2 (prompt file, `.env`) | the stair again — not decisive, correctly |
| editor, same day with the Shield taken out | Between 0 and 0 | no | 0 | **0** | finale, "Kept whole", winner Toad |

In every run everything before the old ending was byte-identical afterwards, the sealed name
unchanged, the scene count unchanged (the ending's shot replaced by the finale's, four beats in
`pond-at-night`) and the checkpoint list back to its length. `tests/ui.html` keeps the same path
on a day made with the finale switched off.

## Screenshots and film

Screenshots of every step in the day player at `--window-size=1536,718`: open (1.5s and 4.8s —
seal breaking, sheet out), name (3s), leave (1.6s, 1.8s and 3.5s — out round the aisle, past
nobody, fading at the exit), end (4s — two left, a red dot and a green, "The Toads have the
castle. / The end."). Filmed: a five-player dry-run day 1 through `tests/live-video.html`
(`players=5&actions=2&sound=0&short4k=0&upload=1&moments=1`) — see the numbers below.

`live-video.html` **27 of 27 passed** (headless, silent): a five-player day 1 that ended on the
finale — 22 shots, 123 beats, 1216.8s of episode made in 509.8s (2.39×), 5810 frames drawn of
36504, 53.5MB; four samples decoded back to the frames drawn. `&moments=1` saved each finale
step early (150ms into its card) and late (2.5s): the open (Molly's robe fading in, the
envelope in her hand), the name card ("Bramble", green dot, in the seat's colour), the walk
(Bramble outside the ring, making for the dark on the left), and the close (four left, two red
dots and two green, "The Toads have the castle. / The end."), all looked at. The film needed
no change: the registry is the film's too.

## Suite

`TT_PORT=8800 sh run-tests.sh`, all green: **index 1265, sim 344, ui 812, game 158, estimate
60, storage 244 — 2883 checks** (was 2484 at the start of the iteration: 1234, ~321, 797, 157,
57, 239). The sim count moves by a check or two between runs because some checks sit in
branches the stand-in's Shield decides; it did before this iteration too.
