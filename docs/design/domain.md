# Domain model: the day, phases and players

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 374-564). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

## Domain model

The game (a Mafia/Traitors variant) is what the code simulates, so the domain vocabulary is load-bearing throughout:

- **Frogs** — faithful players. Win by staying faithful and never appearing deceptive.
- **Toads** — deceptive players. Chosen by the host from the Frogs on the evening of day 1 (2 or 3 of them). Win by surviving while passing as Frogs.
- **Molly, The Keeper of The Pond** — the host. Molly's rulings are final (notably, she corrects a departing player who misstates their role).
- **The Castle** — main location. **The Pond** — site of the Round Table. **The Chimney Room** — evening gathering.
- **The Pond Shield** — optional item won in a competition; blocks one Toads Meeting removal. Its holder may keep it secret, so it is hidden state.

### The day as the core structure

A **season** contains **days**; one **episode** covers one full day. The season carries
everything a day *decided* — roles, removals, The Pond Shield, the chosen names, the
competitions already run, the winner — and the day carries what happened. That split is why
removing a day is the inverse of a day (6.1) and not a file operation. The day schedule in `PROJECT.md` is a fixed sequence of phases (**Breakfast** → Morning chats → Competition → **The result** → Afternoon → Round Table → Evening → Toads Meeting → **The Envelope**) — and day 1 inserts **The Interviews** between the afternoon and the choosing, which is the one phase no other day has. It is the backbone of both the simulation and the playback timeline. It lives in `src/schedule.js` as data — `phasesForDay(n)` is the single source of truth, used by both the player and (eventually) generation. Add phase behaviour there, not inline in a view.

**Breakfast and Molly's greeting are one phase, and its id is `molly-greeting`**
(3.7). `PROJECT.md`'s own schedule section still lists them as two, at 08:00 and
09:00, and Konrad's bug report overrides it: "on later days, the 'breakfast' **is**
the same as 'molly greeting'. Just the name is different, because the players also
eat the breakfast." So there is one morning meeting, at **08:00**, titled
**Breakfast** — and Molly says good morning once. (`PROJECT.md` §3.7 and its
schedule section disagree with each other; the bug is the later word, and
reconciling the two is Konrad's to do.)

The id/title divergence is deliberate and is the one thing to hold on to here.
`phase.id === 'molly-greeting'` is what the *engine* means by this phase — where
Molly plans the competition out of earshot, where `hostTaskFor` folds the tease
into her turn, where `estimateCalls` charges that plan — and all three keep
working untouched. The title is what a viewer reads. Keeping the greeting's id
was also the gentler thing for days already on disk: a checkpoint saying
`breakfast` no longer resolves and falls back to `phaseIndex` **0**, which is the
merged phase, and one saying `molly-greeting` resolves by id to the same place.
Both land somewhere sensible, which is not true the other way round.

**Every phase opens on a title card** (5.1), and it is the phase **header** — the `system`
line that names the room as a structure (1.15) — that carries it. The ending screen is the
one exception, because it writes no header at all. See "A title card is not a ceremony"
under the stage's layers: the card is a derived lookup and an HTML layer, not a sixth entry
on the ceremony registry, so it composes with whatever animation the beat already has.

**Day 1 selects standard phases by id, never by index** (2.31). It used to slice
`STANDARD_PHASES` — `slice(2, 5)` and `[6]` — which is a trap that springs in total
silence: inserting the result phase at index 4 turned that slice into "morning chats,
competition, the result" with the afternoon **dropped**, and `[6]` into a second Round
Table instead of the evening, so day 1 voted twice and had no evening with nothing red
anywhere. `standard(...ids)` throws on an id the list does not have, and
`tests/index.html` spells the whole ordered id list out for both days.

**Molly does not attend every phase.** `host: false` on a phase keeps her off the stage and
out of the room's audience. She attends exactly the phases she has a `HOST_TASKS` entry
for — breakfast (which *is* the greeting, 3.7), the competition, **the result**, the
**Interviews** and the Round Table; the
arrival by boats, the morning chats, the **afternoon**, the evening, the Toads Meeting and
the **ending screen** happen without her.

**And she is drawn where the *shot* says she was, not where the phase says she is** (section
7 point 1). `buildScene({host})` takes `true`/`false`/`null`, and `null` — "ask the phase" —
is what a stage with no shot behind it must do. `stageFor` answers it from the shot's own
audience (`present.has('molly')`), which is where "who was in this room" has lived since the
first commit. For every phase before the Interviews the two answers are identical, because a
phase she attends places her in `rooms[0]` and leaves her there, so every entry of it carries
her. The Interviews are the first phase in which she **moves between rooms**, and from
`phase.host` alone she would stand at the head of the breakfast table for the rest of the
afternoon while the log said she was next door. The ending is the odd one: she is the only figure
on it, but she is drawn by the animation as a `robe()` node rather than seated as an
occupant, the way `paintSealing` already brings its own robed Molly into a room she does not
attend.
Miss the flag and she is silently placed in `rooms[0]`: listed as a passenger in every
prompt and standing on the stage. That put her in boat one (2.6), and then in the afternoon
for a whole phase (2.28) — where, having no host task and not being in `livingPlayers`, she
never spoke and never acted, which is exactly what hid it. **A phase with no `HOST_TASKS`
entry needs `host: false`**; the schedule test asserts the whole guest list, not one flag.
**And the other direction, since 3.7: a `HOST_TASKS` entry needs a phase.** Merging
breakfast into the greeting left `HOST_TASKS.breakfast` pointing at nothing, which is dead
text that reads as live and that the next phase to take that id would silently inherit; it
was deleted, and `tests/index.html` now asserts both directions of the correspondence.

**And a room she is not in says so out loud** (section 18 point 1). A player asked her a
question in the morning chats, where `host: false` means she is not. The peer list was
already right in both directions — `peersIn` reads occupancy, so she is listed as
`Molly (id: molly)` where she is and absent where she is not, checked on a real generated
day — but her absence was **negative information**, one line she was missing from, while
the personal log twenty lines below it carries her name on nine to eleven lines of a
morning-chats prompt (her welcome, the seven rules, the tease, the result) and **nothing
anywhere says she then left**. A model reading that reasonably concludes she is about.

So `peersIn` states it: "Molly is not here and cannot hear you." The second half is the
load-bearing one and it is true by the same mechanism that fires the clause — an entry
takes its `audience` from occupancy, so a question put to her in that room reaches nobody.
It is never in her **own** prompt, because `mollyTurn` asks for the room she is standing in.
Seven words, no new placeholder, no call. `tests/sim.html` asserts it from both sides on a
real day: listed where she is, and the clause where she is not.

**What is deliberately not fixed is that a line can still be addressed to her while she is
absent.** `applyAction` accepts `to: 'molly'` because `names.molly` always resolves;
refusing it would replace a line addressed to an absent host with a line addressed to the
room, which is a worse record of what the model actually did. A dry run cannot produce the
case at all — `fakeModel` never sets `to` — so this is Konrad's live run to judge.

**The result (11:30am)** is its own phase (2.31), on the grounds, between the competition
and the walk back to the castle. Molly judges the competition privately and then announces
it there, over the equipment the competition's epilogue just put back down. It gets an
ordinary floor loop like every other phase — the players reacting to the verdict is the
point of it, and "nobody wants the floor" already ends a quiet phase.

Two phases carry the game's state transitions:
- **Round Table (4:00pm)** — open nomination (players self-select speaking order, silence is allowed, Molly may cut off off-topic discussion or call time at 5:00pm), then a secret written vote revealed in order. Plurality leaves; role revealed at the exit door.
- **Toads Meeting (7:00pm)** — Toads-only; their sealed decision is revealed at the *next* morning's breakfast, not immediately.

**The Envelope (8:00pm)** is the ending screen (2.40), and it is a phase for three reasons
rather than a line tacked onto the Toads Meeting: phase behaviour belongs in `schedule.js`,
the meeting **returns early** when one side has already won (which is exactly the day an
ending matters most), and `uncutCut` groups shots by room, so a phase in a room of its own is
its own shot. It is the cheapest phase in the day: `roomsForPhase` seats nobody on the stair,
so the floor loop finds an empty room and stops before asking anything, there is no host turn
and no ceremony, and even the phase **header** is skipped — a header names the room as a
*structure* and the stair has no walls, no objects and no floor to name. One entry means one
shot, which is what the animation hangs on. `estimateCalls` mirrors that with
`present = 0`; without an editor the whole phase costs nothing at all.

**On the night that gives the Toads the castle the same phase is the season's last ending**
(section 21, iteration 72; the rule is in `game-rules.md`, the drawing in `animation.md`). The
phase does not change — same id, same time, same title — and `phase.finale` (`pond-at-night`)
names the room it is played in instead of the stair, because the stair seats nobody and this
ending has a cast to show. The engine decides at the ending, where `day.overnight` is the name
tonight's meeting sealed: `decisiveNight` → `finaleRooms(phase, alive)` seats everyone still
playing, Molly stays out of occupancy (`host: false` holds), and `runFinale` writes four lines.
Three things keep it as cheap as the stair, and the first was learned by spending: **the floor
loop is skipped explicitly** (`legs = []` when `finale`) — the stair is free only because its
room is empty, and the finale's room is not, so its first run asked two metaprompts after "The
end."; **the editor is not asked** — `cutting = editor && !finale`, the four beats go on camera
whole as an uncut shot and the editing room records "Kept whole"; and there is no header, so
no title line. `estimateCalls` charges the ending's cut unless the walk *starts* at an ending
that `decisiveNight` says is the finale — the one case where it can know, and the one the
Regenerate dialog on the ending's line asks about.

**On the day the Round Table's vote gives the Toads the castle, the day ends at the table**
(section 21 point 3, iteration 73; the rule is in `game-rules.md`). Two phase fields carry it,
both read by the engine *and* the estimate *and* the Regenerate dialog:

- **`endsAtTheTable: true`** on `evening` and `toads-meeting` — the phases not played once
  `wonAtTheTable(season, day.number)` holds. `runDay` `continue`s past them, asked at every
  phase of the cast as it stands, so a resume from the vote's checkpoint skips them too; a
  skipped phase leaves no checkpoint, so the vote's phase checkpoint (named for `evening`) is
  followed directly by the ending's. Day 1 shares the `evening` object and carries the flag
  harmlessly: day 1 has no vote, so nothing can be won at a table.
- **`tableFinale: {room, time, title}`** on the ending — the room (`pond-by-day`), the hour (the
  Round Table's 16:00, held to it by a test) and the name ("The last count") the finale is played
  under, since there is no envelope and it is not eight o'clock. The view captions the finale's
  shot from it (by the shot's room) and the timeline relabels the ending step from it.

`phasesForDay` stays the schedule: the phase list, every index and every id are unchanged, and
what a day *played* is `playedPhases(dayNumber, endedAtTable)` — answered by the log
(`tableFinaleIn`) once the day is written, never by the season (see `wonAtTheTable`'s contract).

**The night is applied before the day is staged** (3.1). `overnightPhaseId(dayNumber)` in
`engine.js` is the phase that opens the envelope: `phasesForDay(n)[0].id`, and `null` on day
1, which has no breakfast and no night behind it. Read off the schedule, never hardcoded to
`'breakfast'` — 2.31 inserted a phase mid-schedule and broke day 1 in silence, and 3.7 then
deleted the id `'breakfast'` altogether. A literal would have been wrong twice over; this
needed no change at all.

Two orderings inside that phase are the whole of the bug it fixes, and both must hold:

- **`applyToadsChoice` + `remove` run above `const alive = livingPlayers(season)`**, before
  occupancy is set and before the phase header is appended. `append` captures an entry's
  `audience` from occupancy at append time — the right rule, and it must not change — and
  `stageCast` in `day.js` builds a shot's cast from the **union** of its beats' audiences.
  So a player still in occupancy for the header is drawn for the whole scene, however early
  the removal line comes afterwards. Deleting the occupancy just before the announcement (the
  obvious fix) is one line too late and does nothing.
- **The announcement itself stays after the header**, so the log still reads as a room being
  told something. It is written from the same `overnight` outcome, and a shielded target is
  in its audience because they are standing there.

**A sealed name that has already left opens nothing** (section 21): the morning skips a target
whose `removed` is set, because a night that won the season was opened the evening before. The
season page offers no day after a finale, but a caller can still run one, and without the guard
it would take the same player out a second time and announce it. `estimateCalls` skips them the
same way.

Removing at the greeting instead ran the entire breakfast with the taken player alive:
metaprompted every round, on the stage, and greeted by Molly at a table she was about to
announce was one chair short. `estimateCalls` decrements `alive` at the same phase, or day 2
is charged a breakfast for somebody who is not at it. (Since 3.7 there is only the one
morning phase, so the two can no longer drift apart — but both still read the phase off
`overnightPhaseId`, which is what makes that true rather than lucky.)

**Molly is told what was in the envelope, never asked to remember.** `hostTaskFor` folds the
outcome into her task the same way it folds in the competition result, and for the same
reason: the announcement must be the thing the log already says happened. Her standing task
used to read "reveal who was removed last night *if anyone was*", which is a question, and
she answered it wrong in a room that had just been told otherwise. **The standing task stays
neutral about the night** — a standing "open last night's envelope" is the same question
again, and a lie on a day that has no envelope. That rule outlived the phase it was written
for: 3.7 merged breakfast into the greeting, and the merged `HOST_TASKS['molly-greeting']`
inherited the neutrality rather than the greeting's old "the envelope was opened at
breakfast and the room already knows", which the merge made false.

**Molly's title-card line is the one thing she says that is not a host turn** (5.1). She
speaks over the card of every phase, the ones she does not attend included, and it reaches no
`HOST_TASKS` entry, places her nowhere and puts her in no audience — see "A title card is not
a ceremony". Do not be tempted to route it through `hostTaskFor`: that would put her in the
room, which is the bug `host: false` exists to prevent.

Day 1 is special: arrival by boats of five (chat opportunity), no breakfast, Molly's introduction, and Toads selected that evening.

### Players are configured as models, not characters

A player is **an OpenRouter model in a numbered seat** — that is all season configuration collects. Players **choose their own names during the first day**, so `player.name` is `null` until the game sets it, and every view must fall back to `Player {seat}`. Do not reintroduce a name field in configuration or seed placeholder names. Two seats may share the same model; that is a legitimate matchup, not a validation error.

**The size of the cast is a field, and it refuses to destroy a pick** (6.2). `setPlayerCount`
in `seasonForm.js` grows by appending empty seats and shrinks by dropping empty seats off the
end, **stopping at the last assigned one** and saying where it stopped. That is
`applyDefaults`' rule from the other side — nothing may overwrite a model the user chose —
and the per-row ✕ is still the deliberate way to take an assigned seat out. Three things go
with it:

- **The floor is `MIN_PLAYERS`, and there is only one floor message in the app.** The field
  carries `min` from that constant, exactly as the ✕ button has always refused below it; the
  wording belongs to `validateSeasonConfig` and must not be repeated in a view.
- **`MAX_SEATS` (40) is a ceiling on what the *field* will build**, so a slipped keystroke
  cannot ask for a thousand model pickers. It is not a rule about the game — there is no
  legal maximum — which is why it lives in the view and nothing else reads it.
- **The count commits on `change`, not `input`.** Seats are rebuilt on commit and the page is
  remounted, so a per-keystroke handler typing "12" clamps the "1" to the floor and lands the
  "2" on a five. The remount then hands the caret back with
  `focus({ preventScroll: true })` — a plain `focus()` scrolls the page to the field somebody
  is already looking at, which is how it was caught in a screenshot.


