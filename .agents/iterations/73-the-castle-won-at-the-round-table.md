# Iteration 73 — the castle won at the Round Table (PROJECT.md section 21 point 3)

**Status: done.** Design references: `docs/design/game-rules.md` ("The castle won at the Round
Table"), `domain.md` (the two phase fields), `animation.md` (the finale entry's vote step),
`resume.md` (where a rewind lands), `cost.md`, `world.md` (`pond-by-day`), `overlays.md`,
`simulation.md`, `persistence.md`, `player-view.md`, `testing.md`, `video.md`,
`still-to-build.md`. Sequel to `72-the-toads-have-the-castle.md`.

## The point, verbatim

> 3. When the Toads outnumber the Frogs team, as a result of The Round Table, show the final
> end game sequence similar to the point 1.

**Konrad's ruling (asked before planning): the day ends at the Round Table.** Once the vote
leaves the Toads outnumbering the Frogs there is no Chimney Room and no Toads Meeting that day;
point 1's finale plays straight after the vote, revealing the vote where point 1 opened the
envelope. The rejected reading (keep every phase, swap the stair) was not built.

## "5 Players Game 1" — what Konrad does (the answer first)

**One action, zero model calls**, if his day 2 is the shape the plan describes (the Round Table
left two Toads and one Frog, and the day then ran its evening and meeting). Proven below on
dry-run days of exactly that shape made by the previous commit's own code (8b92e95), with and
without an editor, dry and not dry. The dialog carries its own check.

1. Open the app on 8777 → **Seasons** → **5 Players Game 1** → **Day 2**.
2. *Only if* the season page shows a **Day 3**: remove Day 3 first with its remove control on the
   season page (a won season should not have one; the 8b7fe10 code never offered it).
3. In the **Day log**, scroll to the **last line** of the day — "With … gone, the Toads outnumber
   the Frogs. The Toads have the castle. The end." (or the stair's card, if the day ended on it)
   — and **click it**, so the playhead is on it.
4. Press **Regenerate**. The dialog "Regenerate from this line?" must say, in this order:
   - "**Everything after the Round Table's vote is discarded and made again** — N line(s) on
     camera, this one included." (21 for the fixtures below);
   - "**The Round Table's vote gave the Toads the castle, so the day ends at the table**: no
     evening, no Toads Meeting, and the season's last ending straight after the vote.";
   - "This line comes after the vote, so the restart point is the end of the Round Table: …";
   - "**Between 0 and 0 model calls** to remake the rest of the day."

   If it says anything else — "Tonight's envelope …", or a number above 0 — his day 2 is not this
   shape; **Cancel** (nothing is changed) and tell AI Agent what it said.
5. Tick **Dry run** (belt and braces; it then says "Dry run — 0 to 0 scripted responses, nothing
   spent."). Nothing after the vote asks a model, so the result is identical either way.
6. Press **Regenerate from here**. It finishes at once. Day 2 now ends at the Round Table: no
   Evening, no Toads Meeting (struck out in the timeline), and the Round Table's finale — the
   vote card, "The Round Table sent X out", X leaving, "The Toads have the castle. / The end." The
   season page shows the Toads' banner, no Day 3, and "7 phases — ended at the Round Table".
7. **Make video** on Day 2 as usual.

What it costs: **nothing** — 0 stand-in answers, 0 network requests (measured below). What it
keeps: every line up to the end of the Round Table, byte for byte (the vote, the exit statement,
Molly's word on the role). What it discards: the evening, the Toads Meeting and its sealed name,
and the old ending. The name the meeting sealed is back in the game (it was never opened under
the new rule), and the player the vote sent out is the finale's leaver.

## What was built

- **The rule** — `wonAtTheTable(season, dayNumber)` in `rules.js`: the Toads have won, the table
  sent somebody out *today*, and with that player back the game would be open ("as a result of
  The Round Table"). Answers about the cast it is handed, at the moment asked — a contract, since
  after the day the season has also lost the night's name. `seasonFinale(season, dayNumber,
  sealedId)` — the table first, then `decisiveNight` — is the one question the engine, the
  estimate and the dialog ask at the ending.
- **The schedule** — `endsAtTheTable: true` on `evening` and `toads-meeting`; `tableFinale:
  {room: 'pond-by-day', time: '16:00', title: 'The last count'}` on the ending;
  `playedPhases(dayNumber, endedAtTable)`. `phasesForDay` is unchanged.
- **The engine** — `runDay` `continue`s past a flagged phase while `wonAtTheTable` holds (asked
  of the cast at every phase, so a resume skips the same phases unprompted; a skipped phase leaves
  no checkpoint). At the ending, `seasonFinale`; for `by: 'table'` the rooms are
  `finaleRooms(phase, alive ∪ {loser}, tableFinale.room)`, the shot is captioned
  `tableFinale.title`, and `runFinale({… by: 'table', time: '16:00'})` writes the four lines
  without removing anyone or yielding a second `removal`.
- **The words** — `TABLE_FINALE_STEPS` (vote, name, leave, end), `finaleSteps(by)`,
  `tableVote(entries)`, `finaleText(step, who, {by, ballots, tie, names, target})`,
  `tableFinaleIn(entries)` in `ceremonies.js`. Markers `detail.finale.by = 'table'`.
- **The stage** — `finale.js`: `finaleFor` accepts both step lists and adds `ballots`/`tie`
  (read backwards), `finaleScene` adds `by` and `papers` (`paperSpots`), `finaleFrame`'s table
  branch (no envelope, Molly's paper held up, papers turning over `PAPER_FIRST`/`PAPER_STEP`),
  `paintFinale` finds its sheets by `data-paper`, `finaleCard` gains the vote card and the
  table's name card. `pond-by-day` in `locations.js`, derived from `pond-at-night`. CSS:
  `.finale-ballots`, `.finale-ballot` (rows rise with their papers), `.timeline-step.is-skipped`.
- **The estimate** — `estimateCalls({… at})` reads the cast and sealed name off the checkpoint a
  rewind restores; `endedAtTable` skips both phases and charges the finale nothing;
  `mayEndAtTable` (a vote whose Frog departure would win it) charges both phases and the ending's
  cut to the ceiling only.
- **The rewind** — `tableLanding(checkpoints, from, dayNumber)` in `checkpoint.js` moves a restart
  point after a vote that won it back to the vote's own checkpoint; the Regenerate dialog uses it,
  says so, passes `at: from`, and reports "the day ends at the table". `resumePoint()` names the
  ending as the next phase after such a vote.
- **The views** — the timeline strikes out the two unplayed phases and relabels the ending; the
  stage caption takes `tableFinale` for the finale's shot; the season page's day row says
  "7 phases — ended at the Round Table".
- **`tests/live-video.html`** gained `&table=1` (film a five-player day 2 that ended at the table)
  and the `finale-vote` moment.

## Design choices

- **The skip is a phase flag read at every phase, not a jump.** `phasesForDay` cannot see game
  state, and the plan's worry was that a skip living in one call site would drift. So the
  *schedule* says which phases a table win skips, and each caller asks the *cast* whether the
  table won: the engine at every phase, the estimate at its walk's start (or as a range across
  the vote), the dialog of the checkpoint. A resume from the vote's checkpoint needs nothing
  special — its restored cast already says the table won.
- **The ending phase hosts the table's finale** (one finale mechanism, one registry entry, one
  room geometry), with a variant room, hour and title. Running it as an epilogue of the Round
  Table phase was considered and rejected: the editor would have had to cut half a phase and
  keep the other half whole, and the vote's checkpoint (named for the evening) would still have
  needed the skip.
- **Option (b) of the plan: the vote's removal is the finale's.** The exit statement and Molly's
  word stay at the table; the finale shows the departure — the loser is seated again in the
  finale's room for the vote and the name, and walks out on the third beat. Nobody leaves twice,
  and point 1's "show all players … animate the disappearing of the removed player" holds.
- **The vote is revealed as the papers**: a card of every ballot (voter → "wrote" → target, seat
  colours and team dots, the leaver's rows ringed, then the count or "A tie, and Molly settled
  it."), one paper per ballot turned over on the table in step with the card's rows, and Molly
  holding one up where point 1 holds the envelope's sheet. Read off the Round Table's own lines.
- **"The Pond, by day", at 16:00, "The last count".** Point 1's caption ("The Pond, at night",
  "20:00 · The Envelope") would be wrong twice over; the room is the same geometry under another
  name. Konrad may prefer other words — they are three strings in `schedule.js`/`locations.js`.
- **A restart point after the vote is moved back to the vote.** Keeping half an evening the rules
  no longer play, then a finale, would be a day that never happened. The dialog says so.

## Where the plan was wrong

- **"What happens today" — half wrong.** It said a table win with a Frog left reaches the
  envelope finale (true: commit 8b7fe10), and with none left ends on the stair. The fixtures show
  a third shape: two Toads and one Frog after the vote **with the Shield in the last Frog's
  pocket** — the meeting sealed them, `decisiveNight` refused (shielded), and the day ended on the
  stair's end-of-season card with `winner: Toad` (2 of 9 rolled seasons). All three now end at
  the table.
- **The estimate needed the checkpoint's cast** — not foreseen. `estimateCalls` read the season
  as the day left it; after an envelope-finale day that season has lost the night's name too and
  `wonAtTheTable` would say "won at the table", quoting 0 for an evening and a meeting the rewind
  will play. Hence `at`.
- **`day.overnight` goes stale on a table-won day** — no meeting replaces it, so at the ending it
  still names last night's envelope (opened at breakfast). Asking `decisiveNight` of it first
  would call a Shield holder who stayed "decisive". Hence the table-first order in `seasonFinale`.
- **"Where Konrad clicks" moved.** The obvious line to regenerate from (the evening's first) lands
  inside the evening on a day with an editor, and the Round Table's last line rewinds to before
  the vote (replaying the ballots: model calls). Neither is safe, so the dialog moves any restart
  point after the vote back to the vote (`tableLanding`), and the procedure is the same single
  click as iteration 72's: the last line.
- **`estimateEpisodes` held** (hypothesis verified): its night block is skipped once `winner()`
  answers, so a table win was already booked to its own day; the table did not move.
- **Checkpoints held** (hypothesis verified): the vote's phase checkpoint is the one a rewind
  lands on, its `nextId` is the first line after the Round Table, and `removeLastDay` needed no
  change (the property passes on a real table-won day).
- **Two screenshot fixes** the plan could not have predicted: the shot's caption read "WIDE The
  Envelope" (uncut shots are captioned with the phase title — now `tableFinale.title`), and the
  first room name, "The Pond, after the vote", ran into the left-hand frog at 1536 × 718.
- **`tests/game.html`'s consistency check had a latent gap** that a table-won day 2 exposed: it
  allowed a removed player to be drawn only in a beat whose audience held them, but a finale's
  closing beat draws its leaver (the shot's cast is a union) while `finale.js` animates them
  away. Point 1 would have tripped it too on a five-player day 2 with a breakfast Shield. The
  check now allows the finale's own leaver on the finale's beats.

## The "5 Players Game 1" proof, measured

Two five-player dry-run seasons generated **through the day player** by commit 8b92e95's own code
(`git archive` into the scratchpad, served on its own port), rolled until day 2's Round Table
left two Toads and one Frog and the day went on to the envelope finale (the 8b7fe10 case) — 8
seasons rolled without an editor, 1 with one. Each exported with `seasonFileText`, imported by
this branch into a fresh store, opened in the day view, and clicked through the steps above with
`fetch` counting every request and refusing any to OpenRouter:

| Day 2 made by the old code | Dialog | Dry | Stand-in answers | Network requests | Result |
|---|---|---|---|---|---|
| 5 players, no editor (353 entries: evening 25, meeting 31, envelope finale) | "ends at the table", 0 and 0, 21 lines | no | 0 | **0** | table finale, winner Toad, 353 → 297 entries |
| the same | "…0 to 0 scripted responses, nothing spent." | yes | **0** | 0 | the same |
| 5 players, editor (361 entries: evening 26, meeting 32, envelope finale) | "ends at the table", 0 and 0, 21 lines | no | 0 | **0** | table finale, "Kept whole", winner Toad, 361 → 303 |
| the same | 0 to 0 scripted | yes | 0 | 0 | the same |

In every run everything before the vote's checkpoint (292 and 298 entries) was byte-identical
afterwards, no `call-log` entry was written after the vote, the evening and meeting were gone and
the finale was in `pond-by-day`. `tests/ui.html` keeps the same path on a day "generated before"
(the phase fields taken off for the generation; it ended on the stair's end-of-season card).

## Screenshots and film

Screenshots in the day player at `--window-size=1536,718` (a day from the old-code fixture,
regenerated): vote at 0.3s, 1.2s and 3.6s (Molly fading in, the papers on the table, the card of
four ballots with the leaver's row ringed, "A tie, and Molly settled it."), name at 2.5s ("The
Round Table sent out", "Cinder" with a green dot), leave at 1.5s, 2.6s and 3.6s (out of the ring,
round the aisle, fading at the exit), end at 3s (three left, red and green dots, "The Toads have
the castle. / The end."), and the timeline scrolled right (Evening and The Toads Meeting struck
out, "16:00 The last count"). All looked at; the two fixes above came from them. Under virtual
time the cards are caught settled (see `testing.md`); the entrances were looked at in the film.

`live-video.html` **27 of 27 passed** (headless, silent,
`players=5&actions=2&sound=0&short4k=0&upload=1&moments=1&table=1`): a five-player day 2 that
ended at the Round Table (found in the 6th season rolled) — 9 shots, 58 beats, 467.3s of episode
made in 259.8s (1.80×), 2503 frames drawn of 14019, 20.1MB; four samples decoded back to the
frames drawn. `&moments=1` saved each finale step early (150ms) and late (2.5s): the vote (Molly
fading in, the papers face down, the kicker arriving; then the four rows and the count fading
in), the name, the walk out, and the close. A first run failed two decode comparisons only
because the day-2 compare points (0s and 301s) were both in the castle hall; they were moved to
four different rooms. The film needed no code change: the registry is the film's too.

## Suite

`TT_PORT=8803 sh run-tests.sh`, all green: **index 1304, sim 366, ui 829, game 159, estimate 70,
storage 249 — 2977 checks** (2891 at the start: 1268, 346, 814, 159, 60, 244). New: the schedule
fields, the rule, the words, the vote read off the log, the drawing, the cards and the landing
(`index`); the day ending at the table with and without an editor, a resume from the vote's
checkpoint, a tied table of two settled against the Frog, a Toad sent out, a level vote that
still reaches point 1 — all counting calls after the vote: zero (`sim`); quoted against made from
the vote and from its checkpoint, and `at` (`estimate`); `removeLastDay` on a real table-won day 2
(`storage`); the regenerate procedure through the day player (`ui`). `game.html` counted 160 on
the one run whose own five-player day 2 ended at the table (that is the run that exposed the gap
above) and 159 on the others; its days are partly random (Molly's tie-breaks), so the count is
not fixed.
