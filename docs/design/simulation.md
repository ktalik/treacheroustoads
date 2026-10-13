# Simulation

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 2959-3208 4361-4404 5422-5447). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Simulation

`src/sim/` runs a day. `runDay()` in `engine.js` is an **async generator**: the UI pulls
from it, which is what makes "step / phase / run to end" one code path and lets playback
start on the first cut scenes while generation continues.

- **Every log entry stores its own `audience`, captured when appended.** A player's
  personal log is the entries they were present for. People move, so presence cannot be
  recomputed later — never try to derive it from current occupancy.

  **The stage reads those audiences as a union, and that is the trap** (3.1).
  `stageCast(scene)` — exported and pure from `day.js`, and the only thing `stageFor` uses —
  is every id any beat of the shot was witnessed by, plus whoever spoke. So anybody who was
  in the room for one line is drawn for the whole shot. Whenever somebody stops being in a
  room, the fix is to take them out of occupancy **before** anything is appended, not to
  append and then tidy up. `tests/game.html` generates two whole days and asserts that at
  every line of day 2 the stage draws only players the simulation still counts as playing —
  the one exception being a player in that very line's own audience, which is the Round
  Table's loser standing at the exit door.

  **The beat this bites on is almost always the phase header**, and it has now cost two
  bugs (3.1, then section 3 bug 4). A header is appended before anything else in the phase
  and its audience is the whole room, so it single-handedly sets the shot's cast: 3.1's
  taken player was back in the breakfast shot however early the removal line came
  afterwards, and the Toads Meeting's header drew the three Toads seated, unhooded and
  **named** one beat before the arrival that exists to introduce them. Two fixes and they
  are not interchangeable — **change the state before the header when somebody is not there
  at all** (3.1: the night's removal moved above `alive`), and **mark the header when
  somebody is there but must not be seen yet** (bug 4: `detail.robes: 'before'`, and the
  stage draws frame zero of the arrival). Reaching for the second where the first is right
  would leave a removed player in every prompt.

  **A marker written at generation time does not reach a day already on disk**, and bug 4
  came back for exactly that reason: Konrad's Season 3 night was generated before the
  `'before'` marker existed, so its header carried none and drew the Toads seated and named
  all over again. The rule that fixes it, and the one qualification 2.36's "look backwards
  only" has ever taken:

  > **Looking forward is safe when, and only when, it is a fallback for something already
  > recorded.** A marker written at generation time answers the live case; a search of the
  > log answers the replay case. Neither can be wrong about the other, because the search
  > only fires when the entry it needs is already there — while a day generates, the header
  > reaches the player before the arrival exists, the search finds nothing, and the marker
  > is what answers.

  Three conditions come with it, and none is an optimisation. **Bound it** — `arrivalAhead`
  in `robes.js` takes the same `phaseId` and the same `roomId`, forwards only, and stops at
  the arrival; an entry with no `phaseId` cannot satisfy a phase bound and so is not
  searched forward from at all. **Fall back, never replace** — the marker is read first and
  the search is only reached when there is none, or the live case has been traded away for
  the replay one. And **only for something the log already means**: the fallback makes the
  stage agree with the arrival line the log holds. It is not a licence to draw a stage that
  contradicts what the log *says* — 3.1's taken player is in the header's own audience, was
  greeted and spoke, so hiding her would put the stage back into exactly the disagreement
  3.1 was reported as.
- **Invisible rooms** (`mollys-mind`, `editing-room`, `call-log`, `the-floor`,
  `the-thoughts`) are ordinary entries with an empty audience, filtered at the edges. Molly's
  planning, the editor's decisions, every LLM call, every round of the floor and every private
  thought — a reflection (2.49) or a feeling at the choosing (2.50) — live there.
- **A phase is a floor loop, not a fixed number of turns** — see below.
- Prompts are Markdown in `prompts/`, filled with `{{placeholder}}`. `fill()` throws on a
  missing key — a silently empty prompt section is worse than a crash.

**A removal is a departure, and every player is told so in the same words** (5.8).
`REMOVAL_NOTE` in `agents.js` is one paragraph on **both** entries of `ROLE_BRIEFS`: the Toads
meet in secret each evening and settle on one Frog, that player leaves the castle in the
morning, the Round Table does the same by vote in the afternoon, everyone goes home safe and
well, and what they lose is the game. It goes on the *brief* rather than into the four prompts
that use it (the turn, the metaprompt, the vote, the reflection), so the two roles cannot
drift apart and a fifth call site gets it free.

**It says what a removal is, never what it is not**, and that is Konrad's call rather than a
style choice. Both this paragraph and Molly's statement at the choosing (5.4) opened with
"Nobody is killed…and nobody is harmed"; both were changed, because **naming the danger in
order to deny it is what puts the idea of it in the room**. Describing the departure carries
the same instruction without ever raising the alternative.

Nothing in this codebase has ever said "kill" — that was checked before the point was built,
and the grep came back empty — so this is about being **explicit**, not about removing violent
language: the shape of the thing is a night, a secret meeting and a name, and a model given
nothing will reach for the language it has read a thousand times. `tests/sim.html` holds the
line from the other side, and saying it positively is what let that check reach its strongest
form: across every prompt of two whole generated days, **no violent word appears at all** —
with no authored phrases struck out first. It used to need an exception list of the three
sentences that said "nobody is killed", and an exception list is a place a fourth use can
hide.

### The night is a fixture, not a discovery (section 17)

5.8 stopped a model reaching for the language of a killing. **Section 17 stopped it reaching for
the *genre*** — players were spending day 2's breakfast and morning chats interrogating each
other like detectives — and it is the same lesson one register up, with one new thing learned
about where a prompt comes from.

**The audit came first and it moved the whole iteration.** Generating a day 1 and a day 2 with
`fakeModel` and dumping the first `player-intent` prompt of day 2's breakfast showed that the
facts were nearly all present and still not enough, and that **the loudest sentence about the
night was not in any prompt file at all**. A day log is day-scoped, so at breakfast a player's
whole personal log is three lines: the phase header, the envelope being opened, and Molly's
greeting. That middle line read `X was taken by the Toads in the night and has left the castle`
— a body found at dawn, a name and an implication and nothing else. **The log is a prompt**: a
personal log is rendered straight into every later prompt of the day, so a `system` line in
`engine.js` was setting the register for the phase the bug was reported in. `WELCOME_RULES` and
`TOAD_RULES` both describe the night and **neither reaches day 2**.

**A habit is not a fixture, and that is what was missing.** "The Toads meet in secret each
evening" is a habit. What a player needs is something already on the timetable beside the
competition and the Round Table: **a named meeting, at an hour, with the name sealed until
breakfast and the departure done before the table is laid.** "The Toads Meeting" was only ever a
phase *title* at 19:00, and a Frog is never in that phase, so no player prompt in the history of
this codebase had ever contained the phrase. Four texts say the same thing now — the envelope's
own line, `hostTaskFor`'s parallel fact, `REMOVAL_NOTE`, and one line each in `WELCOME_RULES` and
`TOAD_RULES` — and `tests/index.html` holds the hour they promise against `phasesForDay`, so the
prose cannot come to promise a time the schedule does not keep.

**Both new sentences are positive, and finding them was the work.** "Do not act like detectives",
"this is not a murder mystery" and "there is no crime here" all name the frame in order to rule it
out, which is how it gets installed — 5.8's rule exactly. So:

- the positive form of *"there is nothing to investigate"* is a statement of what **is** known:
  **"The only thing the castle ever learns about a night is the name Molly reads out in the
  morning."** That is the complete information set; the absence of evidence follows from it and is
  never asserted.
- the positive form of *"stop interrogating each other"* is a statement of what the day **is
  for**: **"So what the afternoon's vote is decided on is the living: how people talk today, what
  they choose to do, and what they are like to be in a room with."** This is the sentence the
  point does not ask for in words and is the whole of it in practice — a player told only to stop
  has nothing to do instead. It has to be neutral between the roles to live on a shared brief: a
  Frog reads it as where to look, a Toad as what to be.

**The codebase was already doing the forbidden thing in one place.** `hostTaskFor`'s night branch
ended "do not guess who did it" — whodunnit, in the host's own task. The room takes its register
from her, and a line telling her not to solve it is a line telling her there is something to
solve; it is now "you opened an envelope and read a name, and that is the whole of what you have
to tell them".

**And the genre check is nearly as strong as 5.8's, with one judgement in it.**
`detective`, `whodunnit`, `crime`, `interrogat`, `alibi`, `culprit`, `murder mystery` and
`suspect` appear in no prompt of two whole generated days, with nothing struck out — but
**`mystery` alone is deliberately not on the list**: it is an ordinary English word for a teasing
riddle and Molly's competition tease (2.24, 5.6) legitimately ends "the mystery is the point".
That judgement is written into the check rather than left to be rediscovered. The two halves are
**a pair** — the prompts say positively what the night was and what the day is for, *and* nothing
names the genre — because a prompt forbidding "acting like detectives" satisfies the first alone.

**A regex over a hand-wrapped constant silently tests nothing.** `REMOVAL_NOTE` is source with a
two-space indent, so `/seal that name in an envelope/` spans a newline and matches nothing. Both
new blocks normalise whitespace through a `flat` helper first. It cost two failing checks rather
than a green run, which is the right way round.

**It costs no calls and a great many tokens** — measured, and unchanged brackets are asserted
rather than assumed; see "Cost".

**"How do you feel?" asks for one very short sentence, and asking is the whole mechanism**
(5.2, revised). Both calls — 2.49's reflection at the end of a phase and 2.50's feeling as
Molly passes — say so in bold in the prompt, give a number to aim under, say that nothing
trims the answer, and say it again in the schema description. Nothing enforces it in code.

**There was a clamp and it was removed, because of how `clampToSentence` ends.** Its last
rung is `text.split(' ').slice(0, maxWords)` with an ellipsis appended, reached whenever the
answer's *first sentence* is itself over budget — so a player who replied in one long flowing
sentence, which is most of them, got chopped mid-phrase on the card. The intended behaviour
(fall back to a whole first sentence) only ever fired for an answer that opened with a short
one. A long thought reads as a player with a lot on their mind and the card scrolls; a clamped
one reads as the game being broken.

So the rule here is narrow: **do not add a word budget to a private thought.** If the answers
come back too long, lengthen the argument in the prompt rather than cutting the result. The
two clamps that remain are Molly's — `shortTease` (2.24) and `MAX_TITLE_WORDS` (5.1) — and
they survive on a distinction worth keeping: those lines are *spoken aloud* to the room, where
a host who will not stop talking is a real problem, and they are hers rather than a player's.
`clampToSentence` itself is unchanged and still has the same last rung, so anything new
pointed at it inherits the same failure. The `emotion` beside a feeling was never touched by
any of this.

### The notebook is a budget, and it survives the night (section 15)

`NOTES_LIMIT` is **5000** characters, and the number is a *budget rather than a page size*:
since the notebook now crosses a day boundary it has to hold what a player still needs from
roughly their **last five days**, at about a thousand characters a day. `prompts/player-action.md`
says all three of those things in words — how much room there is, that it has to last, and
that whatever is left out is gone — and it says the number as `{{notesLimit}}` from the
constant, so the prose and the clamp cannot come to disagree. `tests/index.html` asserts the
placeholder is there and that no literal `5000` is written into the file beside it.

**Only `player-action` may write one.** `applyAction` is the single call site
(`if (action?.notes) setNotes(...)`), so a reflection, a vote, an intent or an interview
answer reads the notebook and cannot touch it. Eight prompts read it; one writes it, and that
is where the argument lives.

**A fresh day opens with the notebooks the day before it ended on** (point 2).
`carriedNotes(season, dayNumber)` in `checkpoint.js` is the lookup — the previous day's own
`log.notes`, off `season.days`, which `readAll` has already loaded — and `createSession` hands
it to `createLog({notes})`. Five things hold it up:

- **The notes stay day-scoped, and rejecting the season was the whole decision.** Putting them
  on the season beside the roles and the Shield, carried by `saveOutcome`, is the obvious
  alternative and it is 5.12's `roleAt` trap exactly: season state is *current* state, so
  rewatching day 2 would show today's notebook beside day 2's lines — and the Players popup
  really does display notes, so it is not hypothetical. Per day, every day holds the notes as
  they were **that** day and a rewatch is honest. `removeLastDay` (6.1) therefore needs no new
  rollback, because day N-1's log still holds day N-1's notes, and `saveOutcome`'s contract
  does not change.
- **Read off the previous log, never copied onto the day record.** `addNextDay` carrying
  `overnight` is the precedent for the other design — a `day.carriedNotes` field — and it was
  rejected for two reasons: a second place the same string lives, in the one iteration where
  that string got five times bigger; and a frozen copy that disagrees with day N-1's log the
  moment day N-1 is regenerated. There is nothing new for `episodeOf`, `logOf`,
  `transfer.js`, `snapshotDay` or either store to learn.
- **Only a fresh day.** A resume or a rewind is the *same* day and goes through
  `logFromStored`, which already holds the notes it had reached by lunchtime; seeding on top of
  that would throw the morning away. `tests/storage.html` asserts both directions through
  `createSession` itself.
- **A day regenerated from scratch opens with the same notebooks it opened with the first
  time**, because the lookup is the previous day's log rather than whatever the run being
  replaced had got to.
- **Nothing is filtered.** A removed player's notebook comes across and is never read again —
  a removed player is never prompted — and `player.removed` is exactly the current state this
  lookup exists not to read. It is copied in rather than shared, so two days can never write
  into one notebook object; `tests/index.html` and `tests/game.html` both assert that.

**Overflow is silent, and that is a decision rather than an oversight.** `setNotes` has always
sliced to the limit and still does, so a model that writes 6000 characters loses the end
without being told. It is said four times before that can happen — the prompt gives the number,
says the notebook is replaced whole, and says the end is cut off; the schema description says
it again — and 5.2's rule is the other half: *do not clamp a private thought, lengthen the
argument in the prompt*. This clamp predates that rule and is different in kind (it is
**stored** state with a hard budget, not an answer being trimmed on its way to a card), which
is why it stays. What is not done is making the loss visible; see "Still to build".

**Nothing about this is a call, so nothing shows it** (see "Cost"). It is **tokens**, and the
arithmetic is worth writing down because `estimateCalls` counts calls and will never move:
notes ride **eight** prompts, one of which (`player-intent`) goes to every living player every
round and is ~70% of a day's calls. At ~4 characters to a token a full notebook is ~1250
tokens against the old ~250, so a maximal notebook adds **~1000 tokens to each call that reads
one** — and that is nearly every call there is. Measured at 10 players, budget 10, no editor,
day 1: **580 of 621 calls carry a notebook** (intent 406, turn 110, interview answer 28,
reflection 20, passing 10, toad reaction 3, toads decision 3), and with every notebook at the
limit the day's prompts weigh **7.74 MB of characters against 5.42 MB at the old limit** —
about **+580k tokens of input on one day**, which is also 580 calls × 1000 from the other
direction. Nothing in the app will ever say this; the generate dialog quotes calls.

**The storage cost is real and was measured before anything was decided about it.** Same
run, the whole day as it is written to disk: **5.76 MB** with the stand-in's own near-empty
notes, **7.55 MB** with every notebook carried and held at the old 1000, **14.79 MB** at 5000.
Of that last figure **5.70 MB is `day.checkpoints`** — one snapshot per action, 110 of them,
each carrying every notebook — against 212 KB on the unpadded run. Carrying the notes is what
makes the *first* snapshot of a day as heavy as the last: `oneActionCp` went 1.3 KB → 51.4 KB.
**Thinning was considered and not done**; see "Still to build" for the number and the reason.


### The Video Editor is optional

**A new season starts with no editor** — the checkbox on the configuration screen is off
by default, so the episode keeps every beat unless the user opts in. Switching it on
applies the default model at that moment, since `applyDefaults` skipped the slot while it
was off.

`hasEditor(season)` in `rules.js` is the single check — a season with `editor.enabled ===
false`, or no model, has none. A season created before the flag existed has no `enabled`
field and counts as **on**, so old seasons keep working.

With no editor, `uncutCut()` in `engine.js` becomes the cut: every visible beat reaches
the episode, in order, grouped into shots by room. The grouping matters — a scene names
the one room the player stages, so a phase spanning the hall and the quiet corner, or
several boats, has to become several shots or the camera shows the wrong place. Invisible
rooms stay out either way, and no editor model is called, which saves one call per phase.

**It is a stream, not a batch** (2.3). The editor path has to wait for the phase, because
the phase *is* the batch it is given; the uncut path has nothing to wait for, so
`drainEntries` cuts as it drains and the player is never more than one drain behind the
log. Three things this rests on:

- **`cut.add()` returns only the shots it had to open.** A beat belonging to the shot
  already open is pushed into it *in place*, and the view holds that same object — the
  player re-reads `scene.beats` on every frame, so a beat appended after the shot went out
  reaches the screen with no second event.
- **`sceneCount` moves as shots open, not at the phase end**, or a resumed day would
  replay a phase already on camera. The cut is reset at every phase boundary so a
  completed phase's last shot is never extended afterwards and the count stays true.
- **Entries are yielded before the shot they belong to.** The player rebuilds the field
  from the log (`itemsUpTo`), so a scene arriving ahead of its lines would stage an empty
  field. `session.step()` therefore stops on `scenes` as well as `entry`.

`passthroughScenes()` is the same cut taken in one go, kept because it is the shape a
whole phase should produce — `tests/game.html` asserts the streamed shots match it exactly.

Two rules that bite if forgotten:

- **`alive` must be recomputed every phase.** Both the vote and the night remove people
  mid-day; a day-level snapshot puts them back in the room.
- **Validate every model answer against the living cast.** A vote for a hallucinated or
  dead id falls back to a random legal choice — a bad answer must never stall the day or
  remove someone who is not in the game.


### A beat carries no `detail` — read the log

`toBeat()` in `engine.js` copies a fixed set of fields onto an episode beat and deliberately
**not** `detail`: an episode would otherwise carry every prompt and response in the day.
So anything in the player that decides *how a beat behaves* has to look the entry up in
`state.entries`, the way `itemsUpTo()` and every ceremony's `for()` — `choosingFor`,
`robesFor`, `sealingFor`, `endingFor` — already do. That is why the registry's contract takes
`(entries, entryId)` and not a beat.

This is written down because it cost the choosing's walk. `beatDuration` tested
`beat?.detail?.walk` to decide whether to hold the beat open for Molly's two circuits —
undefined on every beat that has ever existed, so the hold never once fired, the walk fell
back to `MIN_BEAT_MS` and was cut at three seconds, a sixth of the way round the table.
The comment above it claimed to be preventing exactly that. It goes through
`choosingFor(state.entries, beat.id)` now, which is also the predicate the *stage* uses, so
the hold and the animation cannot disagree again. `tests/index.html` asserts `toBeat` drops
`detail`, which is the trap rather than the symptom.

The walk is then held to **`walkEnd`**: the later of two full laps and the last hand coming
off the last Toad. Both conditions matter — a chosen seat close to the gap she sets off
from is touched at `when` approaching 1, and half that arc falls past the lap, so a cast of
eight overruns by 82ms and a cast of six by nothing at all. `walkPose` clamps at one
lap-pair, so those frames hold her still at the gap rather than walking a third circuit.

Keep event generation and scene presentation separate: an episode is "day events" *plus*
"how they are presented on camera."

### The finale and 3.1's audience rule (section 21)

3.1's rule is that somebody who has left must be out of occupancy **before** the phase header,
because `stageCast` unions a shot's audiences and anyone in one beat's audience is drawn for
the whole shot. The finale is the one place that union is wanted: the player the envelope
names *is* in the room while it is opened and read, so they are placed with everyone else and
are in the audience of the first three lines, and are taken out of occupancy after the line
that says they leave — the closing line's audience is the castle as it now stands. They are
therefore drawn for the whole shot, and `finale.js` takes them away as an animation (the walk
to the exit, the fade, and the frog and tag removed on the closing beat). Their removal is made
on the season at the top of `runFinale`, before any line, exactly as the morning makes it; no
prompt follows it in the same day, and a day after it (which the season page does not offer)
is day-scoped and carries no word of it — `tests/sim.html` runs one and looks.

**The Round Table's finale brings a player back into occupancy** (section 21 point 3, iteration
73). The vote's loser left at the exit door — removed on the season and deleted from occupancy
by `runRoundTable`, as always — and the day then skips its evening and meeting. At the ending
the engine seats them in the finale's room with everyone still playing
(`finaleRooms(phase, alive ∪ {loser}, tableFinale.room)`), so they are in the audience of the
first three lines and out of it from the "leave" line on, exactly as point 1's leaver is. That is
the one place a removed player is placed anywhere, and it is safe for the reason point 1 is: no
prompt is built after the vote on such a day (the finale asks no model, and nothing follows it),
and `tests/sim.html` counts the calls after the vote's checkpoint — none, with or without an
editor, and none on a resume from that checkpoint.
