# Game rules and ceremonies

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 4058-4360). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Game rules

`src/sim/rules.js` holds the decisions (toad count, tallying, the Pond Shield, win
conditions) and `src/sim/ceremonies.js` the three moments that change who is playing — plus
the one that changes nothing and is the longest phase in the day:

- **The Interviews** (section 7 point 1) — day 1 only, at 14:00, between the afternoon and
  the choosing. `runInterviews` walks the cast: she goes through to `mollys-chamber`, and one
  at a time a player is called through, interviewed and sent back. It is a **ceremony rather
  than a floor loop** because it is a script — the floor loop is for a room where anybody
  might speak, and this is two people taking turns in a fixed order.

  **The phase carries `floor: false`**, which nothing else in `schedule.js` does. "The
  all-players Interview phase is not limited in beats", so `actionsPerPhase` buys nothing:
  `legs` comes out empty, and there are no rounds, no metaprompts, no closing line and no
  reflections. `estimateCalls` reads the same flag rather than testing the id.

  Five things hold it up:

  - **The two questions are authored** (`INTERVIEW_QUESTIONS`), and the point is what decides
    it: it quotes both and marks exactly one thing as generated — "Molly may comment if she
    wants (prompt)". So her comment is the only free-form line she says in that room. Same
    reasoning as `TOAD_RULES` and `endingText()`, plus one of its own: a question that came
    back different every time would not be *the same question asked of everybody*, which is
    what makes the answers worth comparing at the choosing.
  - **`interviewOver({spoken, answered, more})` is the stop rule, and it is one predicate
    with both of the point's clauses.** Three speeches **and** two answers, or nobody has
    anything else to say — and while Molly still has a question she has not put, *she* has
    something else to say, which is the only reading under which both questions are always
    asked. Pure and exported; both clauses are checked, and so is each half of the
    conjunction failing on its own.
  - **Her comment is answered, and `mollyMayComment` is what bounds that** (section 10 point
    1). A visit is question, answer, comment, **the answer to that**, question, answer, out.
    The comment used to be the last thing in the loop's iteration, so the loop went straight
    back to the top and her next scripted question came out on top of it — and when the
    comment was itself a question, which is most of the time, nobody ever answered it.
    `replyTo` is the fix: a turn is either one of her scripted questions or the player
    answering her last comment, never both, and the player's prompt has a **third** case for
    it that quotes the comment the way a scripted question is quoted.

    The bound is the whole risk, and it is why this is a predicate rather than a flag.
    `interviewOver` returns **false** for as long as a question is unasked — which is what
    makes "both questions are always asked" true rather than likely — so **the three-speech
    cap cannot fire in that window**. A comment that earned a reply which earned a comment
    would chat for ever between question one and question two, bounded by nothing.
    `mollyMayComment({spoken, answered, answeredQuestion})` has two clauses: a **reply never
    earns a comment** (one reply, then back to the script, which is literally what the point
    asks for), and **the reply and the questions still to come both have to fit the cap** —
    `spoken + 1 + (questions - answered) <= maxSpeeches`. A reply *is* a speech and spends
    the cap, so `maxSpeeches` must be at least `questions + 1`; derived here rather than
    asserted elsewhere, so tightening either constant suppresses the comment instead of
    quietly pushing a visit past its own limit. Inert at the real constants — `1+1+1` and
    `2+1+0` both land exactly on 3 — which is why the longest visit is still three speeches.

    **`interviewCost` still says 3..5, and its derivation had to change anyway.** The reply
    is paid for out of the cap rather than added to it, but the old sentence ("one comment
    before each answer after the first") is now false, because a reply is an answer with no
    comment before it. It is two bounds now: `questions + (questions - 1)` and
    `max(questions, maxSpeeches) + questions`. **A number not moving while its reasoning
    does is worth writing down** — the two forms disagree the moment `questions` and
    `maxSpeeches` stop being adjacent.

    Measured on a dry run, day 1 at ten actions a phase, no editor: **495 → 496** at six
    players and **620 → 621** at ten, with the estimate's bracket unmoved. That +1 is
    `fakeModel`'s cycle landing differently — three of six visits now end on the other stop
    clause — not the shape costing more.
  - **Privacy is the audience mechanism and nothing else.** A chamber holding exactly Molly
    and one player writes entries only those two can read. But the *camera* needs the visible
    hall line per visit as much as the room does: a shot is grouped by room and `stageCast`
    unions a shot's audiences, so without it every interview of the day is one shot and the
    whole cast is drawn round a table built for two.
  - **The player's prompt carries no role, and that is 2.50's property.** The Interviews run
    at two and the roles are dealt that evening, so `player.role` is `undefined` for the whole
    cast while every one of those prompts is built. It is also what makes the second question
    a real question.
  - **And the answer to that question is also a structured field** (section 14 point 1).
    `toad_preference` rides every answer of the visit, lands in `detail` on the player's own
    line, and is drawn on the roster's own row — see "Who wants to be a Toad, on the
    roster". It is shown only once she has actually asked for it (section 18 point 4), it
    costs no call, it reaches no prompt, and Molly still picks from the transcript.
  - **The transcripts reach the choosing by parameter, not by `hostLog`.** `hostLog` is her
    planning plus every line whose `kind` is `host` — her questions and her comments, and not
    one word of any answer. The engine passes `witnessedByMolly(log, INTERVIEW_PHASE)`, the
    same mechanism the competition result rests on (2.31).

  **The conversation slice must be narrowed to the room.** A bare `log.entries.slice(from)`
  includes `call-log` rows, and a call-log row's *text* names the model that served it — so
  the first version of this put a model id straight into the next prompt of the same
  conversation. `tests/sim.html`'s sentinel run caught it before a new check had been written.

- **The welcome rules** (section 8 point 3) — day 1, `molly-introduction` at nine, straight
  after Molly's own welcome. `WELCOME_RULES` in `ceremonies.js` is seven authored `host`
  lines carrying `detail: { rules: 'welcome' }`, appended by `runDay` in the same opening
  region as her competition plan and under the same `!resumingMidPhase` guard.

  **"At the castle" is the introduction, not the arrival.** Molly is not in a boat (2.6,
  `host: false`) and there is no room on the river holding the cast and the host at once, so
  nine o'clock is the first moment they are all in one place. The boats are still small talk
  between people who have not been told anything, and that is what the point asks for.

  **Authored, and 5.4's argument is reused whole**: a rule that came back different every
  season would not be one, and half the value of stating the rules is that every player of
  every season is told exactly the same thing. It has one of its own too — at nine on day 1
  `player.role` is `undefined` for the whole cast, so unlike the choosing there is nothing to
  leak, which is why this text may be as long as it is. **It costs no calls**, and
  `tests/estimate.html` asserts the introduction still costs exactly three (its title line,
  her competition plan, her host turn) on the real engine and in the estimate.

  Four things about it are rules rather than wording:

  - **It names nobody and gives no count.** "Two or three of you" is `TOAD_RULES`' own
    phrasing and the same secrecy property.
  - **It says what a removal is, never what it is not** (5.8). Every one of these lines
    enters every player's personal log and therefore every prompt of the day —
    `tests/sim.html` asserts **no violent word in any prompt of two whole days, with no
    exception list**, so one careless word here fails that check. `tests/index.html` says it
    again on the constant, so the failure lands on the line that caused it.
  - **It must not contradict `TOAD_RULES`**, which is why the two live in one file, and a
    check walks both for the same two win conditions and the same two removals.
  - **It goes *after* her welcome, and her task was changed to make room for it.**
    `HOST_TASKS['molly-introduction']` now says "do not explain how the game works: the rules
    are stated to the room the moment you stop talking" — without that she explains them
    herself, in her own version, and the room hears everything twice. Her turn still ends on
    2.24's tease.

  **`detail.rules` is no longer a single-valued field**, and one check had to learn it:
  `tests/sim.html` took the choosing's ceremony window as "up to the last entry carrying
  `detail.rules`", which was right only while the choosing's block was the only one. It is
  `=== 'toads'` now.

The three that change who is playing:

- **Day 1 has no vote** (point 23). Molly touches 2 or 3 shoulders at the Round Table; the
  roles land in `mollys-mind`, which no player can read.

  **The choosing is animated (2.36), and the animation is the sharpest secrecy problem in
  the codebase.** The ceremony writes four markers and nothing else changed: `detail.eyes`
  is `'closed'` / `'open'` on the two host lines that bracket it, each per-shoulder entry in
  `mollys-mind` carries `detail: { touched: <playerId> }`, and **one** visible `system` line
  carries `detail: { walk: … }` — a chair going back and feet on stone, naming nobody, which
  is the beat the walk plays across. `src/world/choosing.js` reads all of that back
  (`choosingFor`) and draws it; nothing about the walk is ever written into the episode, a
  scene, a caption or a player's log, so a reload and a rewind both reproduce it exactly.
  The rule to hold: **the stage may show who was touched, the log the players read may
  not** — never add a room-visible entry, beat or caption that names a Toad here.
  `tests/sim.html` asserts it across a whole generated day 1, comparing what a line *says*
  (text, detail, actor, addressee) rather than its `audience`, which of course lists
  everyone in the room.

  **The first lap is a face on every frog** (2.50). Before Molly's pick is asked for, every
  player is asked "how do you feel, with her passing behind your chair?" and the emotion they
  answer with is drawn over their head at the moment she goes by — on the **first** circuit,
  where nothing used to happen. Three rules, and the first is the point:

  - **The round is dispatched before `agents.chooseToads()` resolves**, from
    `askHowTheyFeel()` in `ceremonies.js`, so `player.role` is `undefined` for the whole cast
    while those prompts are built: there is nothing to leak and nothing to infer. It is a
    **new** call (`PASSING_SCHEMA`, `agents.passingFeeling`, purpose `passing`,
    `prompts/player-passing.md`) and deliberately not `agents.reflection`, which fills
    `roleBrief` from `ROLE_BRIEFS`. `tests/sim.html` asserts the ordering off the call log,
    and asserts the reflection prompts of the same day *do* carry a role brief, so the claim
    is about the difference between the calls.
  - **`passAt(angle) = touchAt(angle) - 1 / WALK_LAPS`**, written as that and not derived
    again, which makes "the first loop, not the second" true by construction. It bounds only
    the *centre* of the badge window: whether the window's edges fit inside the lap depends on
    the cast size (seats are `TAU/n` apart), so `FIRST_LAP` is a **gate** — no face is drawn
    once she has started the second lap, whatever the seat's own arithmetic says. `PASS_ARC`
    (1.2 rad, ~1.7s) is therefore free to be wider than a seat step, which is what lets a
    badge be read; two neighbours are briefly lit together and never three, because that would
    need twice the step even at a cast of nine.
  - **The badge's pop is answered from the frame, not from a key.** A badge node is built once
    when its window opens, which is only "once" within one stage — a render rebuilds the whole
    stage and the wait ticker renders once a second. So `paintWalk` passes
    `animate: face.p < PASS_POP`: past a quarter of its window a badge is not arriving, so a
    rebuild draws it settled. Fifth thing on this stage to animate once per moment, and the
    first with no view state at all.

  The answers go into `the-thoughts` — the same invisible room as a reflection, because the
  room says *who may read this* and the answer is the same. What differs is presentation, and
  **that is a marker**: `detail.thought.kind` is `'passing'` or `'reflection'`, and
  `thoughts.js` holds `CARD_KINDS` — the kinds a card is made **from** — so this one draws a
  face and no card, which is what "do not show popup" asks for. Add a private thought of a new
  kind and it gets no card until it is on that list; an entry with no `kind` at all is a
  reflection, which is what days saved before 2.50 hold.

  The visible walk line is a beat like any other, so **an editor may cut it** — with no
  editor (the default) `uncutCut` keeps it and the ceremony always plays, faces included.

  **Then she states the rules, and that text is authored** (5.4). `TOAD_RULES` in
  `ceremonies.js` is five fixed lines appended as `host` entries — she has chosen two or three
  of them, the Toads win by passing for Frogs, the Frogs win by voting the Toads out, a removal
  is a departure and not a killing, and the first vote is tomorrow. `endingText()` is the
  precedent and the second half of its reasoning is what decides this one: **Molly has just
  this second decided who the Toads are**, so a generated speech here would be a prompt with
  the answer in it, asking a model not to say a name. A constant has nothing to leak.

  Three things about it are rules rather than wording, and the tests state all three:

  - **It names nobody**, gives **no count** — "two or three of you" is the point's own phrasing
    and is a secrecy property; `toadCountFor` knows which, and the room is not told — and it
    costs **no call**, which `tests/estimate.html` asserts rather than assumes.
  - **It goes after the line that opens everyone's eyes.** Inside that window it would be a
    beat the *circuit* plays across, since `choosingFor` reads exactly `detail.eyes: 'closed'`
    to `'open'` and `beatDuration` holds that beat open for two laps. `tests/sim.html` pins the
    first rules line to `openAt + 1`.
  - **It is covered by the choosing's own leak checks, not by checks of its own.**
    `tests/sim.html`'s ceremony window was widened to the last entry carrying `detail.rules`,
    so "nothing the room can see, in the whole ceremony, names a Toad" covers it unchanged. A
    check written specially for these lines could have been written more leniently than the one
    beside it — which is the whole argument for widening the window instead.

  It is **day 1 only** and it is written at generation time, so a day 1 already on disk has no
  statement in it and nothing in the file could stand in for one.
- **From day 2** the Round Table takes secret ballots (written to `mollys-mind`), reads
  them out in order as room speech, and removes the plurality. The departing player may
  lie about their role at the exit door; Molly's correction is final.
- **The Toads Meeting** is Toads-only and seals a name that Molly opens at the next
  greeting — or that same evening, when the name gives the Toads the castle (section 21, "The
  season's last ending" below). It is **two** generators, not one, and the split is the point of 2.37:
  `runToadsArrival` is the phase's *opening* and `runToadsMeeting` its epilogue.

  **A ceremony runs after the floor loop, which is wrong for an arrival.** That ordering is
  right for the vote, the exit door and the sealed envelope — all of which conclude
  something — and completely wrong for point 37's "before the Toads Meeting begins": the
  hooded figures would file in *after* an evening of talking to each other. So the arrival
  line and the first-night reactions are dispatched from `runDay`'s opening region, under the
  same `!resumingMidPhase` guard as Molly's competition plan and the equipment.
  `tests/sim.html` asserts the arrival lands before a word is said in the chamber, which is
  what proves it is in the opening rather than the epilogue.

  The two markers are flags, and each rides on as little as possible. `detail.robes` is the
  string `'arrival'` on **one** visible `system` line that names nobody and gives no count —
  a door and footsteps is what the room sounds like from outside it, and how many Toads there
  are is the game. `detail.sealing` is added beside the `sealed` target id that was already on
  the closing entry rather than on a new one; the chamber is Toads-only, so the name in it is
  no new leak. A day saved before 2.39 has `sealed` and no `sealing`, so it does not animate.

  **A first night is not like the others** (2.38). `newToads(season, day)` in `rules.js` is
  the rule — a function rather than a `day.number === 1` test at the call site, because the
  day log is day-scoped and "has this Toad sat in this room before?" cannot be read off it.
  Roles are only ever dealt on the evening of day 1, so it returns every living Toad on day 1
  and none afterwards; recruiting a Toad mid-season is the one change that would need a
  marker on the player, and this is the one place it would go. The reaction is asked
  **before** any decision call, because the decision prompt asks for strategy and a first
  unguarded reaction is what comes before one, and it **carries an emotion** — the first
  ceremony line in the game that does. A failed call skips that Toad and the night carries on.
  `estimateCalls` counts it: the Toads Meeting costs `toads + (day 1 ? toads : 0)`.

  The sealing's props — a sheet, an envelope, a red candle — are drawn by `sealing.js` from
  primitives in `iso.js` and are deliberately **not** in `ITEM_KINDS`: that catalogue is what
  a model may name for a competition, and an envelope has no business on the field. Molly is
  not an occupant of this room (`host: false`), so `paint` brings her own `robe()` node and
  takes it away again.

  Three placements in the sealing came out of screenshots, and all three are the isometric
  rules biting: the candle had to move round to the **near** side of the table, because back
  and to the left it was nearer the camera than the frog behind the table and a lit candle
  grew out of that frog's chest; the props are separated along **`x - y`**, the
  screen-horizontal axis, because the table is 70px across on screen and the envelope alone
  is 36 of them; and Molly stops **beside** the table rather than at it (inside its 1.35
  radius she was drawn standing on it) or in front of it (her opaque robe put the candle out
  for the last quarter of the shot).

**How long a season will be is walked, never solved** (6.2). `estimateEpisodes(playerCount)`
in `rules.js` deals `toadCountFor(n)` Toads, removes `REMOVALS_PER_DAY` Frogs a day from day
2, and stops the moment **`winner()`** says somebody has won — it calls the win condition
rather than restating it, so `toads.length > frogs.length` lives in one place and the
estimate cannot drift from the game. It asks after *every* removal, not once a day, so the
last day of a season takes one Frog rather than two. It returns the cast as it left it, and
the check that matters feeds that straight back to `winner()` and asserts `TOAD`.

**It disagrees with `PROJECT.md` §6.2 in two places, and the UI says so rather than hiding
it.** The point says "2 Toads are selected day 1, and every day one Frog is removed": the
code has dealt **three** above eight players since 1.23, and a day from day 2 removes
**two** — the name in last night's envelope, opened in the day's first phase (3.1), and the
Round Table's vote. Ten players is **3** episodes here and 5, 6 or 7 on various readings of
the point, so `estimateNote()` prints the Toad count, the two removals a day and "the Toads
winning once they outnumber the Frogs" underneath the number, every figure read
back out of the walk. Konrad has both numbers now and either is a one-line change.

**The estimate is not monotonic in cast size**, and that is asserted rather than smoothed
over: an eighth player *shortens* the season, because it buys a third Toad and a third Toad
needs one fewer Frog removed. Seven players run three episodes and eight run two.
`tests/index.html` holds the whole 5..20 table hand-walked, never taken from the function's
own output. (Section 21's first draft, on the old "not outnumbered" rule, moved that table —
five players to one episode — and Konrad's strict rule moved it back; see below.)

**A competition result is judged, not computed** (2.31). Nothing decides who won — see
"Still to build" — so `agents.competitionResult()` asks Molly, in the same shape as her
morning plan: a `competition_result` schema (`succeeded` yes/partly/no, a headline, `gold`,
the `prize`, a reason, `standouts`), written into `mollys-mind` as a `kind: 'plan'` entry,
and then folded into her host turn by `hostTaskFor` so the announcement is the verdict the
log already holds rather than a second improvised one. `gold` is a separate integer from
`prize` so the usual thousands-of-gold case is data while the spec's bonus and item prizes
still fit the string. Every id comes back through the living cast, as everywhere else.

**What she is shown is `witnessedByMolly(log, 'competition')`** — entries of that phase
whose `audience` includes her. That is the whole Shield defence and it needs no list of
secrets: invisible rooms have no audience, and the find was appended with an explicit
audience of one, so neither reaches her. The prompt and the host task also say it in words,
because a schema description is a request, not a guarantee. The result is persisted on the
day next to `day.competition` (`saveDayProgress` takes `competitionResult`), not in the
checkpoint — replaying the phase re-judges it, exactly as replaying the greeting re-invents
the competition.


### The season's last ending (section 21, iteration 72)

**The night that gives the Toads the castle is opened at the end of its own day.** Before this,
`winner()` counted the living, so at the ending phase a sealed name that *would* leave the Toads
outnumbering the Frogs was not yet counted: the stair played its cliffhanger ("read out at breakfast…
Day N+1 begins at eight") and the season page offered a day whose only purpose was to open an
envelope and stop. Konrad's "5 Players Game 1" day 2 is exactly that day.

- **`decisiveNight(season, targetId)` in `rules.js` is the rule**: it runs `applyToadsChoice`
  and `remove` — the morning's own functions — on a *copy* of the cast and asks `winner()` of
  the copy. So The Pond Shield still blocks it (a shielded name is not removed, so the night is
  not decisive, the stair keeps its cliffhanger, and the Shield is unspent for the breakfast
  that really opens it), and "decisive" is the win condition itself, not a count restated.
  It returns null only for a Frog win (which never has a sealed name anyway), not whenever
  `winner()` already answers — a season already won before its night (a day after a finale,
  which only a caller can run) still opens its sealed name. The day that rule was written for,
  a Round Table that left two Toads against one Frog and a meeting that then sealed the last
  Frog (commit 8b7fe10, on "5 Players Game 1" day 2), no longer reaches the meeting at all:
  since iteration 73 it **ends at the table** (below). Asking spends nothing; `tests/index.html`
  asserts the cast is byte-identical after.
- **`runFinale` in `ceremonies.js` makes the removal and writes four authored `system` lines**
  (`FINALE_STEPS`: open, name, leave, end; `finaleText`) in `phase.finale`'s room
  (`pond-at-night`) with everyone still playing placed in it, the leaver included — they are
  sitting there when the name is read — and takes the leaver out of occupancy after the
  "leave" line, so the closing line's audience is the castle as it now stands. Each line
  carries `detail.finale: {step, target, day}` (+ `winner` on the last). No header, no title
  card, no floor loop, no host turn, **no model call** — the name comes from the log's sealed
  id, never from a model, for `endingText()`'s reason. The words keep the authored-text rules:
  say what a removal is (packs and leaves), no spaced em dash, nobody named but the leaver.
- **The season is won when the day's `done` is yielded** (`winner(season)` is now `TOAD`), so
  `saveOutcome` writes the winner and the removal and the season page shows its banner and
  offers no next day. `removeLastDay` inverts such a day exactly — `tests/storage.html` plays
  seven-player seasons until one's day 2 really ends on the finale and asserts the property.
- **The Toads win only when they outnumber the Frogs — strictly** (Konrad's ruling on this
  iteration; the rule was `>=`, "not outnumbered", before it). `winner()` is the one place it
  lives and everything asks it. A tie goes on, which settles what a tie reaches:
  - **a night entered level** — two and two, one and one — is always decisive (the Toads seal a
    Frog, and the next count is theirs), so it is the finale unless the Shield blocks the name;
  - **a Round Table of two** (one Toad, one Frog) votes one each, since nobody may vote for
    themselves; Molly settles the tie out loud with an authored line (`runRoundTable`, no model
    call), and whichever she sends to the door, the next count ends the season — the Toads' if
    it was the Frog, the Frogs' if it was the Toad. Sending the Frog is a Toad win **at the
    table**, so the day ends there on the Round Table's finale (below); sending the Toad is a
    Frog win, and that day still plays its evening, finds the meeting one-sided (it seals
    nothing) and ends on the stair's end-of-season card.
- **Which casts reach it.** Every day can end on it, day 1 included, but only a night entered
  level does. With two Toads (up to seven players) that is: six players on day 2 when the vote
  takes a Frog (two and two, then two and one); **five players only when the Shield has saved
  a name at a breakfast** — two and three after day 2's breakfast, two and two after a vote
  that takes a Frog, two and one at night; or, after a vote took a Toad on day 2, one and two,
  a Shield at day 3's breakfast, a vote that takes a Frog, one and one, one and none. Without a
  Shield a five-player season ends at a vote: day 2's (two and one) or day 3's Round Table of
  two. The largest cast a decisive night can hold is three and three.
- **Konrad's "5 Players Game 1" day 2 may not be one of those.** A five-player day 2 that
  breakfast left two and two and whose vote took a Toad has a night that leaves one and one —
  a tie, so the game goes on to day 3, and regenerating its ending writes the stair again. The
  Regenerate dialog on the ending's line now says which, in words, read off the checkpoint it
  restarts from (see `resume.md`). The old code had called two and two a win and would have
  ended such a season at day 2's breakfast, which is why these days look the way they do.
- **A day after a finale opens nothing.** The season page does not offer one, but a caller can
  still run it (the suites do): the morning's overnight application skips a sealed name that
  has already left, and `estimateCalls` does not count them out twice.

`estimateEpisodes` walks the same rule (see "How long a season will be" above): a night that
wins it is booked to its own day, anything else to the next morning. With the strict rule the
episode counts are exactly the table from before section 21 — a cast that needs an odd number
of Frogs removed now wins on a night, on the day it would otherwise have won at the next
morning's vote — and only the last day's make-up moved (a third removal, at night). The first
draft of section 21, still on `>=`, had moved it (five players to one episode); `estimateNote()`
says "once they outnumber the Frogs, on the night itself when it is their own envelope".

**Scope, stated:** a Toad win on the night's envelope ends on point 1's finale; a Toad win at
the Round Table ends the day at the table on point 3's (below). The stair's end-of-season card
is left for a Frog win.

### The castle won at the Round Table (section 21 point 3, iteration 73)

"When the Toads outnumber the Frogs team, as a result of The Round Table, show the final end game
sequence similar to the point 1." **Konrad's ruling, asked before planning: the day ends at the
table.** Once the vote leaves the Toads outnumbering the Frogs there is no Chimney Room and no
Toads Meeting that day — nothing is left to decide, and those phases would only spend calls — and
the finale plays straight after the vote, revealing the vote where point 1 opened the envelope.
The other reading (play every phase and only swap the stair for a finale) was rejected and is not
built.

- **`wonAtTheTable(season, dayNumber)` in `rules.js` is the rule**: the Toads have won, the table
  sent somebody out *today*, and it was that departure that did it (with them back in the cast
  the game would be open — "as a result of The Round Table"). The last clause keeps a season that
  was already over (a day after a finale) on its old path. **It answers about the cast it is
  handed, at the moment it is asked** — that is a contract: while a day runs, the engine asks it
  after the vote and before the night, the only moment it means anything. After the day the
  season has also lost the night's name, and an envelope-finale day would read as a table win, so
  a finished day is read off its log (`tableFinaleIn`, the `by: 'table'` marker) and a rewind asks
  the checkpoint's own cast. `seasonFinale(season, dayNumber, sealedId)` is the one question the
  engine, the estimate and the Regenerate dialog ask at the ending: **the table first** — a day the
  table won ran no meeting, so `overnight` still names *last* night's envelope, and asking
  `decisiveNight` of it would be asking about a breakfast already opened (a Shield holder who
  stayed would read as decisive).
- **The skip is a phase flag, `endsAtTheTable`** on `evening` and `toads-meeting` in
  `schedule.js`, and `runDay` `continue`s past a flagged phase whenever `wonAtTheTable` holds —
  asked of the cast at every phase rather than remembered from the vote, so a run resumed or
  rewound from the vote's checkpoint (whose phase id is `evening`) skips the same phases without
  being told. A skipped phase writes nothing, yields nothing and leaves no checkpoint.
  `phasesForDay` stays the schedule (every index and id still resolves against it);
  `playedPhases(dayNumber, endedAtTable)` is the list a day actually played, for the season page.
- **`runFinale` with `by: 'table'`** plays in `phase.tableFinale.room` (`pond-by-day`: the night
  room's geometry under the afternoon's name) at `tableFinale.time` (the Round Table's 16:00).
  The removal has already happened at the exit door, with the exit statement and Molly's word on
  the role, so nothing is removed and no second `removal` is yielded; the engine hands
  `finaleRooms` the player the vote sent out as well, in their seat order, so they are at the
  table when the vote is revealed and walk out on the third beat — the departure *shown*, not
  repeated (the plan's option (b)). Steps `TABLE_FINALE_STEPS` = vote, name, leave, end, written
  by `finaleText(step, who, {by: 'table', ballots, tie, names, target})`:
  - *vote*: "Molly keeps everyone at the Round Table and turns the papers face up once more:
    3 for Cinder, 1 for Dill." — the count, from `tableVote(entries)`, which reads the day's own
    `detail.vote` lines and Molly's tie line, never a stored copy;
  - *name*: "The Round Table sent Cinder out, with 3 of the 4 papers." or "… The papers were
    tied, and Molly settled it.";
  - *leave*: "Cinder gets up from the table, packs, and leaves the castle." (no "tonight": it is
    four o'clock);
  - *end*: point 1's own line, "With Cinder gone, the Toads outnumber the Frogs. The Toads have
    the castle. The end."

  The count names whoever got a paper — the one exception to "names nobody but the leaver", and
  no secret: every paper was read out at the table a few beats earlier. Each line carries
  `detail.finale: {step, target, day, by: 'table'}` (+ `winner`); the envelope's lines carry no
  `by`, exactly as before, so a day on disk reads the same.
- **No model call after the vote**, asserted on the engine with and without an editor, on a
  tied table of two, on a resume from the vote's checkpoint, in the estimate and through the day
  player. The editor is not asked about the finale (kept whole, as point 1); what it is asked
  about the Round Table itself is unchanged.
- **A Frog win at the table is out of scope** (point 3 is about the Toads): the last Toad voted
  out still plays the evening and an empty meeting and ends on the stair's end-of-season card.
  Whether it too should stop the day is Konrad's to ask for (`still-to-build.md`).
- **Which casts reach it**: a table entered level, *t* Toads and *t* Frogs, that sends a Frog out
  — five players on day 2 when breakfast took a Frog (two and two at the table: the 8b7fe10 day,
  and Konrad's "5 Players Game 1" day 2), and every Round Table of two that Molly settles against
  the Frog. Other casts get there only after a Toad has left or a Shield has saved a name; six
  players' day 2 never does (two and three at the table, then level at night: point 1). `estimateEpisodes` already booked a win at the table to its own day (its night block
  is skipped once `winner()` answers), so the season-length table did not move.
