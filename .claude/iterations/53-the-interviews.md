# Iteration 53 — The interviews

**Points covered:** `PROJECT.md` section 7 point **1**.

> **1.** On the first day of a season, organize an Interview phase, in addition to existing
> phases, right after the Afternoon phase. When Afternoon ends, Molly comes over to the players
> and invites them for a series of personal meetings. She says that it'll be an opportunity to
> know you better, and then exits to her chamber. In the Interview phase, Molly invites every
> player to her private chamber, one after another. In the chamber they have a short chat. Molly
> asks every player 2 questions: "how do you like the game so far?" - the player answers. Molly
> may comment if she wants (prompt). Then she asks: "do you think you want to be in the Toads
> team?". Molly may use the results of these discussions as a base of her selection later that
> night at the Round Table. The all-players Interview phase is not limited in beats. Only every
> player can speak up to three times (Molly also responds, but mainly asks). Molly does not make
> decisions and does not share her thoughts during the interviews. One player visit ends when
> nobody has anything else to say, or when player already spoke 3 times and answered 2 questions.

## Built

```
src/schedule.js          the `interview` phase, day 1 only, 14:00, two rooms — and
                         `floor: false`, which this file has never said before
src/world/locations.js   mollys-chamber — the first location built for two people;
                         STUDY_SEAT_OFFSET solved against the tabletop
src/sim/ceremonies.js    INTERVIEW_QUESTIONS (authored), MAX_INTERVIEW_SPEECHES,
                         interviewOver() (the stop rule, pure), interviewCost(),
                         runInterviews() and runOneInterview(); chooseToads takes
                         the transcripts
src/sim/engine.js        INTERVIEW_PHASE; `legs` is empty for a `floor: false` phase;
                         HOST_TASKS.interview (the invitation); the ceremony is
                         dispatched, and `witnessedByMolly` is what it hands the choosing
src/sim/agents.js        INTERVIEW_ANSWER_SCHEMA, INTERVIEW_COMMENT_SCHEMA,
                         MAX_INTERVIEW_COMMENT_WORDS, interviewAnswer(),
                         interviewComment(); chooseToads gains `interviews`
src/sim/session.js       estimateCalls: `floor: false` costs no loop, and a visit costs
                         interviewCost() per living player
src/sim/fakeModel.js     both new schemas, with `more` cycled so **both** stop clauses fire
src/world/stage.js       buildScene({host}) — Molly is drawn where the shot says she was
src/views/day.js         stageFor passes `host: present.has('molly')`
prompts/player-interview.md   new — no role, because there is not one yet
prompts/molly-interview.md    new — her one free-form line, and the three things it is not
prompts/molly-choose-toads.md  a section for what she heard in her chamber
tests/index.html         +34 — the phase, day 2 untouched, the chamber's two chairs, the
                         stop predicate both ways, the cost arithmetic, the host override
tests/sim.html           +8  — the per-speaker canary: privacy, and the choosing's prompt
tests/game.html          +8  — a real day 1: one visit each, in order, both questions
tests/estimate.html      +7  — the count, estimated and measured, at six and at ten
tests/storage.html       +8  — a day stopped part-way through a visit, resumed
```

Checks: **2069 → 2134**, all six pages green. (Per page: index 899→933, sim 234→242,
ui 607, game 116→124, estimate 31→38, storage 182→190.)

## The phase, and the chamber

Day 1 only, at **14:00**, between the afternoon and the choosing. Two rooms, and the *order*
of them is the phase: `rooms[0]` is `castle-hall`, which is where `roomsForPhase` seats
everybody and where it places Molly — so the phase **opens** in the castle. She comes over to
them, invites them (her host turn), and then walks through to `mollys-chamber`.

That is how the point's invitation is staged without breaking 2.28. Making the **afternoon**
`host: true` so she could invite them at the end of it is the obvious way to read "when
Afternoon ends" and it is precisely the bug: she would stand in the afternoon for a whole
phase, in every prompt sent from it, with nothing to say. The invitation is the Interviews'
own opening instead, and the afternoon is untouched.

**`floor: false` is the other half, and it is new.** "The all-players Interview phase is not
limited in beats" — so `actionsPerPhase` buys nothing here, and `legs` comes out empty:
no rounds, no metaprompts, no closing line, no reflections. This is the **first phase in the
game with no beat budget**. What bounds it instead is the cast and the three-speech rule.
(The ending screen costs nothing either, but by having nobody in the room rather than by
saying so; this one has ten people in it and still runs no loop.)

**Her chamber is the first location in the castle built for two.** Everything else is a ring,
a row or a bench — a shape that holds a cast and grows with it. A chair each side of a small
table is a different drawing, and it is the hall's arithmetic at a twentieth of the size:

- **`STUDY_SEAT_OFFSET` (2.0) is solved, not chosen.** The far chair's occupant is drawn
  *over* the table, so their feet have to land above its far top edge on screen:
  `offset > depth/2 + height * UNIT_Z / TILE_HALF_H` = `0.6 + 0.7 * 20/13` = **1.68 tiles**.
- **Across the depth axis, not across the screen.** At 2.0 the two chairs are 104px apart
  horizontally on screen against a frog 57px wide at the largest build. Side by side at
  constant depth they would share the table's own sort key, which is a tie with a filled box
  between them.
- The table takes `sortBy: 'far'` with `sortPad` — the hall's lever (5.5) and the boat's
  before it (4.2), for the reason those two share: its occupants are on both sides of it and
  neither can be moved out of its way.
- The fire is behind her chair on screen, not in front of it. That one is the sealing's
  candle (2.39) remembered rather than rediscovered.

It reads. The screenshot at 1536×760 is two frogs across a small table with the grate lit on
one side and the ledgers on the other, and the caption under it saying *Molly's Chamber,
14:00 · The Interviews*.

## The interview's shape, and its stop rule

Per player: she asks, they answer, she may say something, she asks the second one, they
answer — and if they still have something to say and have not used their three speeches, they
say it.

**The two questions are authored** (`INTERVIEW_QUESTIONS`), and the point is what decides
that: it quotes both of them, and it marks exactly one thing in the exchange as generated —
*"Molly may comment if she wants (prompt)"*. So her comment is the only free-form line she
says in that room. Three arguments beside the point's own wording:

- A question that came back slightly different for every player would not be *the same
  question asked of everybody*, which is what makes the answers worth comparing when she
  picks that evening.
- It is the same reasoning as `TOAD_RULES` (5.4) and `endingText()` (2.40): a fixed string
  cannot drift and cannot leak.
- It halves the price of the most expensive point in the file, for two sentences already
  written down in it.

**The stop rule is one predicate with both clauses**, `interviewOver({spoken, answered,
more})`, pure and checked as arithmetic:

```js
if (answered < questions) return false;   // she still has a question to put
if (spoken >= maxSpeeches) return true;   // three speeches *and* both answers
return !more;                             // nobody has anything else to say
```

The second clause is explicitly a conjunction in the point and is written as one — three
speeches is not enough on its own, and neither is two answers, and both of those are checks.

**The first clause is a conjunction too, from the other side, and that is the one reading
decision here.** "Nobody" includes Molly, and while she has a question she has not put, she
has something else to say. So a player with nothing to add after the first question does not
end the visit — they get asked the second one. It is the only reading under which both
questions are always asked, which the point states as a flat fact ("Molly asks every player
2 questions").

`more` is a schema field on the player's answer: *true only if there is something else you
genuinely want to say before you go*. It is a request like any schema field, so the
three-speech cap is enforced by the loop and not by the prompt.

**Molly's comment is clamped, and the reason is content rather than length.**
`clampToSentence(comment, 25)` — generous against the tease's fifteen and the title line's
fourteen, because this is a sentence said to somebody sitting opposite her rather than a
caption, and because 2.24's rule about never cutting a host mid-sentence still holds
(`clampToSentence` falls back to the *first sentence*, never to a word count). What the clamp
is actually for is the point's own constraint — "Molly does not make decisions and does not
share her thoughts during the interviews" — and a long comment is exactly where a verdict or
a theory would go. Her prompt says so in three bullets (not a decision, not her opinion of
them, not a speech), and a prompt is a request. `null` is a real answer and means she lets it
go; the stand-in model says nothing every third time, so that branch is walked by a dry run.

## How privacy is guaranteed, and how it is proved

**The audience mechanism, and nothing else.** `append` captures an entry's audience from
occupancy at the moment it is written, so a room holding exactly Molly and one player writes
entries only those two can ever read. No explicit audience, no filter, nothing to forget.
Move the player in, interview, move them out.

The room *does* see who is called and in what order — one visible `system` line per player in
the hall — and that is deliberate twice over. It is the honest thing (they are sitting there
watching people go in), and it is what breaks the chamber's beats into **one shot per visit**.
Without it every interview of the day would be one shot in one room, and `stageCast` unions a
shot's audiences: the whole cast would be drawn round a table built for two.

The proof is in `tests/sim.html`, and its shape is the interesting part. An interview is not
secret from everybody (Molly hears it) and not public either, so "does the marker appear?"
answers nothing — of course it does, in its own player's log. **The canary carries its
speaker**: every answer comes back from the stand-in stamped `qzvchambercanary<Name>`, and
the checks are

- no player's own log carries anybody else's stamp (and their own is in it, or the first
  check passes because nothing is);
- **no prompt sent to a player carries another player's stamp** — over every call of a whole
  generated day 1;
- no interview prompt carries a role, because there is not one yet (below);
- the waiting room's own lines carry no stamp at all.

`tests/game.html` adds the properties of a real day: every living player interviewed exactly
once, in cast order, one visit finishing before the next begins, both questions each, nobody
speaking more than three times, every chamber line witnessed by exactly two, and no floor
loop anywhere in the phase.

**There is no `role` and no `roleBrief` in the player's prompt, and that is 2.50's property
rather than an omission.** The Interviews run at two in the afternoon and the roles are dealt
at the Round Table that evening, so at the moment every one of these prompts is built
`player.role` is `undefined` for the whole cast: there is nothing to leak and nothing a model
could be told. It is also what makes the second question a real question — "do you think you
want to be in the Toads team?" is asked of somebody who does not know.

### The leak the sentinel run caught on the first run

`runOneInterview` needs the conversation so far, and the first version of it was
`log.entries.slice(from)`. Every call the simulation makes writes a row into `call-log`, and a
call-log row's **text names the model that served it** — so a model id went straight into the
next prompt of the same conversation, which is the one thing 2.32 says can never happen. It
was caught by `tests/sim.html`'s existing sentinel run the first time this generated anything
at all, before a single new check had been written. `chat()` filters to the room now, which is
what every other call site in the codebase already does.

## The transcripts reach the choosing, and they are not free

The plan said to check whether she gets them for free out of `hostLog(log)` before adding a
parameter. **She does not, and the way she does not is worth knowing**: `hostLog` is her own
planning plus every line whose `kind` is `host` — so it carries her questions and her comments
and not one word of what anybody answered.

So `agents.chooseToads` takes `interviews`, and the engine builds it with
`witnessedByMolly(log, INTERVIEW_PHASE)` — entries of that phase whose audience includes her.
That is the same mechanism the competition result rests on (2.31) and it needs no list of
secrets: she was in the chamber for every line of every interview, so all of them are there;
she was not in the hall while people waited, so those are not. `prompts/molly-choose-toads.md`
gets a section of its own saying what they were asked and that nobody heard anybody else's
answer.

`tests/sim.html` asserts the payoff directly — the choosing's real prompt contains **every**
player's stamp — and, beside it, that her host log contains none of them, so the parameter is
doing work rather than duplicating something.

## The cost, measured

Six players and ten, ten actions a phase, counted off the `call-log` of a real dry-run day 1,
and measured both ways in the same tree by taking the phase back out of `FIRST_DAY_PHASES`
from a scratch page — so the only difference between the two runs is the phase.

| | day 1 before | day 1 after | delta |
|---|---|---|---|
| 6 players, no editor | 389 (247..623) | **415** (267..655) | **+26** (+20..+32) |
| 10 players, no editor | 478 (244..932) | **520** (276..984) | **+42** (+32..+52) |
| 6 players, with an editor | 399 (257..633) | **426** (278..666) | +27 (+21..+33) |
| 10 players, with an editor | 488 (254..942) | **531** (287..995) | +43 (+33..+53) |

**Day 1's other phases did not move by a single call**, which is not luck: the Interviews add
no `player_intent` calls, and `fakeModel`'s counters are per schema, so the urgency cycle that
decides how many rounds every other phase takes is unshifted. The whole delta is the phase's
own.

Where it goes, per phase: **one title-card line, one host turn (the invitation), and
`2 × answers - 1` per player** — the questions are authored and so free, the player answers
two or three times, and Molly gets one chance to respond before each answer after the first.
So a visit is **3 calls at best and 5 at worst**, and the phase is `2 + 3n .. 2 + 5n`:
**20..32 at six players, 32..52 at ten**. `interviewCost()` derives both ends from the script
rather than writing them down as a pair of numbers, so `estimateCalls` cannot drift from the
loop it is counting; `tests/estimate.html` asserts the arithmetic and then measures a real day
against it at both cast sizes.

The plan guessed "four to six calls each, 40–60 at ten players". It is 3–5 and 32–52, because
the plan counted the questions as calls.

**This is the most expensive single point in the file and it is about a tenth of day 1.**
Konrad pays it on every live first day, and nothing else in the game depends on it, so if it
ever has to come down there are exactly three levers and all of them are his: fewer questions,
fewer speeches, or asking Molly for no comment at all (which would take a visit to a flat two
calls and make the phase `2 + 2n`).

## How long it takes to watch, which is the number that worries me

Measured with `beatMs` over every beat of a generated day 1, no editor, no cards or animations
counted:

| | beats | seconds | share of the day |
|---|---|---|---|
| 6 players | 42 of 188 | 373s of 16.1 min | **22% of beats, 39% of the time** |
| 10 players | 68 of 219 | 616s of 20.6 min | **31% of beats, 50% of the time** |

The next longest phase in the day is the choosing at 110s.

**It reads as a slog, and this is the paragraph the plan asked for.** Ten interviews of five
or six beats each, in the same two-chair room, with the same two questions, is the longest
thing in the episode by a factor of five — and at ten players it is half of day 1. The
seconds column overstates it somewhat (a stand-in interview answer is 29 words against a
stand-in `talk` line's 6, so other phases are measured shorter than a real model would make
them) and the beat column does not: **a tenth of the day's calls buys a third of its beats**.

Everything in that shape is the point's own: two questions, up to three speeches, every
player. So it is not something to fix quietly. The levers, if Konrad wants one: drop Molly's
comment (−1 beat and −1 call per visit), drop the second question, or cap the phase at a
subset of the cast — and the speed slider already covers the rest (4× puts the ten-player
Interviews at 2m34s).

## Molly moves, and the stage had never had to draw that

Every phase before this one places her in `rooms[0]` and leaves her there, so
`phase.host !== false` has always been the right answer to "is she in this shot". The
Interviews are the first phase in which she **walks out of one room into another**, and drawn
from the phase alone she would be standing at the head of the breakfast table for the rest of
the afternoon while the log said she was next door.

`buildScene({host})` takes `true`/`false`/`null`, and `null` means "ask the phase" — which is
what a stage with no shot behind it (the pre-generation phase preview) has to do. `stageFor`
answers it from the shot's own audience: `present.has('molly')`, which is where "who was in
this room" has lived since the first commit. For every phase in the game before this one the
two answers are identical, because she is in occupancy for the whole of any phase she attends,
so every entry of it carries her. `tests/index.html` asserts all three cases including the
`null` fallback, and the screenshots show it: the shot with her invitation in it draws her,
and the "Fennel is called through" shot one line later does not.

## Where the plan was wrong

- **"Four to six calls each; at ten players that is 40–60."** Three to five, and 32–52. The
  plan counted the two questions as model calls; the point marks only the comment as a prompt.
- **"`agents.chooseToads` … check whether she already gets them for free."** She does not, and
  the plan's own guess at why ("every interview line has her in its audience") is true of the
  *log* and irrelevant to `hostLog`, which filters on `kind === 'host'` rather than on
  audience. The parameter was needed.
- **"Not a floor loop … it belongs in `ceremonies.js`"** was right, but the plan did not say
  what to do about the floor loop that would otherwise run *as well*. A phase that both
  interviewed everybody and metaprompted the waiting room would have been the single most
  expensive phase in the game, for a room whose whole content is people waiting their turn.
  `floor: false` is new and is the largest thing in this iteration that the plan does not
  mention.
- **The plan did not anticipate the hall lines at all**, and they are load-bearing: without
  one visible line per visit, every interview of the day is one shot, and `stageCast`'s union
  draws the whole cast round a two-seat table. "Move the player in, interview, move them out"
  is right about the log and silent about the camera.
- **Nor that Molly moving would need anything.** "The phase can open in the castle and move to
  the chamber" is one sentence in the plan and a change to `buildScene`'s signature in the
  code.
- The plan's step ordering was followed and paid for itself exactly as 2.40's did: the phase,
  the location and the estimate went green before a line of the conversation was written, and
  the only two things that broke in other pages were the two day-1 phase counts that are
  *supposed* to break.

## Left out

- **It is the longest phase in the day by a factor of five**, and at ten players it is half of
  day 1. See above; every lever is Konrad's.
- **The camera cuts hall → chamber → hall → chamber, twice per player.** That is structurally
  necessary (a shot is grouped by room and the chamber seats two), and it is not 5.9's bug —
  the boats interleaved two *ongoing* conversations, where this is a one-line cut back to the
  waiting room between finished visits. But it is twenty shots at ten players, where every
  other phase in the day is one to seven.
- **One visible line per player now enters every waiting player's log**, and therefore every
  later prompt of theirs: "Bramble is called through to the chamber." Ten short lines at ten
  players, which is the same kind of price `closeFloor`'s nameless line pays and rather more
  of it. It names somebody, unlike that one — but only that they were called, which is a thing
  the room watched happen.
- **Her questions and comments land in `hostLog`**, so her one remaining host turn of the day
  (the choosing's opening) is handed twenty-odd extra lines. Harmless, and the transcripts go
  to `chooseToads` by a different route, but her prompts on day 1 are bigger than they were.
- **A visit cannot be resumed part-way.** Ceremonies emit no action checkpoints, so the finest
  grain here is the boundary before the phase and the whole of it is replayed — the same
  contract as a Round Table, and the only honest thing to do with half an interview.
  `tests/storage.html` stops nine lines into the chamber, reloads off a store and asserts the
  resumed day interviews every player exactly once, calls nobody through twice, and leaves
  nobody in the chamber.
- **An editor can cut any of it**, including the hall line a visit's shot boundary depends on —
  in which case two visits merge into one shot and the whole cast is drawn round the table.
  Same standing limitation as every ceremony line, one step worse for the reason section 3 bug
  4's is. With no editor (the default for a new season) `uncutCut` keeps every beat.
- **Nothing measures whether Molly kept her comment out of the way.** The prompt forbids a
  decision, an opinion and a speech, and `clampToSentence` holds the length; whether what
  survives is a nod or a verdict is prose. The same standing gap as 2.24 and 5.1.
- **Nothing measures whether the answers were worth having.** The transcripts reach
  `chooseToads` and the check proves they are in the prompt; whether Molly picks differently
  for having read them is the same unanswerable question as 5.4's "nothing measures whether
  the rules were understood".
- **A day 1 already on disk has no Interviews**, and nothing in the file could stand in for
  them. Regenerating the day is the only fix, exactly as after 3.1, 3.7 and 5.9.
- **The chamber has not been asked to hold anything but two.** `anchors` degrades into a row
  rather than throwing, but nobody has looked at it, and nothing in the game ever calls it
  with more than one player.
- **The phase timeline is eleven steps on day 1 now** and scrolls horizontally in the owner's
  window. It has scrolled since 2.40; this makes it scroll a little further.
