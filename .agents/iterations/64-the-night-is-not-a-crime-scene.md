# Iteration 64 — The night is not a crime scene

**Points covered:** `PROJECT.md` section 17 — the whole section. Marked `[DONE]`.

> The current games generate something what I'd like to call an "Agatha Christie effect". It is
> often the case that the players, during the breakfast and morning chats of day 2, start
> interrogating each other like detectives in the famous criminal story writer, Agatha Christie.
>
> **1.** Review the current prompts, and make sure that the players know that when the Toads
> select one player for removal from the castle, it happens clearly during a scheduled nighttime
> "Toads Meeting". Inform the players that the selection happens in secrecy from other players,
> and then the selected removed player is just simply leaving the castle early in the morning,
> before breakfast.

A prompt iteration: four texts changed, no new behaviour, no new call, and the hard part was
register rather than content.

---

## The audit, done by running rather than by reading

The plan said to audit first and it was right to. The audit was a scratch page that generated a
whole day 1 and a whole day 2 with `fakeModel` and dumped the **first `player-intent` prompt of
day 2's breakfast** — the exact prompt the reported behaviour comes out of. That is what found
the real problem, and reading the source would not have.

### What a day-2 player was already told

`REMOVAL_NOTE` (5.8) is on **both** entries of `ROLE_BRIEFS`, so it was in every `intent`, `turn`,
`vote` and `reflection` prompt of every day, for both roles:

> A removal is a departure. The Toads meet in secret each evening and settle on one Frog, and the
> next morning that player leaves the castle and is out of the game. The Round Table does the same
> thing by vote in the afternoon. Everyone goes home safe and well; what they lose is the game.
> Write about it as leaving, and as being out.

`WELCOME_RULES` (section 8 point 3) said it out loud on day 1 — "every night the Toads meet on
their own and settle on one Frog. That name goes into an envelope, and I open it at breakfast" —
and `TOAD_RULES` (5.4) said "the Toads in their meeting at night". **Both are day-1 only.** A day
log is day-scoped, so neither is in a single prompt of day 2.

### What was genuinely missing

1. **The meeting had no name in any prompt.** "The Toads Meeting" is a phase *title* at 19:00 in
   `schedule.js`; a Frog is never in that phase, so no Frog prompt in the history of this codebase
   has ever contained the phrase.
2. **It had no hour**, and "each evening" / "at night" is a **habit**. A player needs a
   **fixture** — something already on the timetable beside the competition and the Round Table.
3. **The departure had no time.** "the next morning that player leaves" — nothing said *early*,
   nothing said *before breakfast*, and so nothing implied that nobody was there to see it.
4. **Nothing anywhere said what the morning is for.** Not one sentence, in any prompt.

### And the thing the plan never mentioned, which was most of the bug

The dump showed that a day-2 player's **whole personal log at breakfast is three lines**:

```
08:00 [08:00 — Breakfast, The Castle]
08:00 [Fennel was taken by the Toads in the night and has left the castle.]
08:00 Molly: "Stand-in host line 5."
```

That middle line — `engine.js`, the envelope being opened in front of the room — is *the* line
every player reads about the night, and it is **a body found at dawn**: a name, an implication,
and nothing else. No hour, no decision, no account of who was where. It reads as a discovery, and
a discovery is an invitation to investigate.

The point is phrased as "review the current prompts", and the plan followed that into
`REMOVAL_NOTE`, `WELCOME_RULES`, the host task and `player-intent`. None of those is where the
frame was actually being set. **The log is a prompt** — a personal log is rendered straight into
every later prompt of the day — and this was the loudest sentence in it.

---

## What was added, and where

Four places. The brief is the one that reaches every prompt; the announcement is the one that
reaches the moment.

### 1. The envelope's own line (`src/sim/engine.js`)

```
The envelope named Fennel. The Toads settled on it at their meeting at seven last night, and
Fennel packed and left the castle at first light, before the table was laid.
```

The three facts in the order they happened, so there is no room left for a discovery — the
decision has been accounted for. It names nobody but the departing player (whose name the room is
being told) and gives no count: "the Toads" is the team, exactly as before. The shielded branch
shares the first sentence and ends `…and Fennel produced The Pond Shield and stays in the castle.`

**Two sentences rather than one, on purpose**: a `system` line carrying a spaced em dash reads as a
phase header to anything walking the log back (2.40's note in `ceremonies.js`), and there is a
check for it now.

### 2. `hostTaskFor`'s parallel fact (`src/sim/engine.js`)

The same three facts in the same order, so what Molly says and what the log says cannot disagree
about the night. 3.1's rule is untouched: she is *told*, never asked to remember.

And its closing instruction read **"do not guess who did it"** — whodunnit, in the host's own
task. The room takes its register from her, and a line telling her not to solve it is a line
telling her there is something to solve. It is now "say nothing about the night, or about The Pond
Shield, beyond what is written above — you opened an envelope and read a name, and that is the
whole of what you have to tell them", which is the same instruction with no genre attached.

### 3. `REMOVAL_NOTE` (`src/sim/agents.js`) — 340 → 726 characters

```
A removal is a departure. The Toads Meeting is a fixture of every evening, at seven: the Toads
gather in a room of their own, agree on one Frog, and seal that name in an envelope for Molly to
open at breakfast. That player packs and leaves the castle at first light, before the table is
laid. The Round Table does the same thing by vote in the afternoon. Everyone goes home safe and
well; what they lose is the game. Write about it as leaving, and as being out.
The only thing the castle ever learns about a night is the name Molly reads out in the morning.
So what the afternoon's vote is decided on is the living: how people talk today, what they
choose to do, and what they are like to be in a room with.
```

On the **brief** rather than in the four prompts that use it, which is 5.8's own reason: the two
roles cannot drift apart and a fifth call site gets it free.

### 4. `WELCOME_RULES` and `TOAD_RULES` (`src/sim/ceremonies.js`) — one line each

So that all three authored texts and the log's own announcement call the same fixture the same
thing. The welcome now reads "And every evening, at seven, there is the Toads Meeting… I open it
at breakfast — by which time that player has packed and gone, before any of you are down", and
the choosing's fourth line ends "the Toads Meeting at seven in the evening". No digits, because
`tests/index.html` holds every line of both blocks to none.

---

## What was deliberately not written

**"Do not act like detectives", "this is not a murder mystery", "there is no crime here."** All
three were considered and all three are the wrong shape. 5.8 records, at Konrad's own instruction,
that **naming the danger in order to deny it is what puts the idea of it in the room** — which is
why `REMOVAL_NOTE` and `TOAD_RULES` both had "nobody is killed and nobody is harmed" taken out of
them. The genre is the same problem one register up.

So the two things that had to be said were said **positively**, and finding those two sentences was
the actual work of the iteration:

- The positive form of *"there is nothing to investigate"* is a statement of what **is** known:
  **"The only thing the castle ever learns about a night is the name Molly reads out in the
  morning."** That is the complete information set, stated as a fact, and the absence of evidence
  follows from it without ever being asserted.
- The positive form of *"stop interrogating each other"* is a statement of what the day **is for**:
  **"So what the afternoon's vote is decided on is the living: how people talk today, what they
  choose to do, and what they are like to be in a room with."** This is the sentence the plan
  sketched and did not finish, and it is the one the iteration is really about — a player told
  only to stop has nothing to do instead. It is also neutral between the roles, which it has to be
  to live on a shared brief: a Frog reads it as where to look, a Toad as what to be.

**Nothing was added to `prompts/player-intent.md` or `prompts/player-action.md`**, which the plan
listed as candidates. The brief already reaches both of those prompts, so a second statement of the
same thing in the same prompt is redundancy bought with tokens on ~70% of the day's calls — and the
plan's own instruction was to prefer the fewest places. The lever not taken, recorded because it is
the obvious next one: `player-intent.md`'s urgency ladder puts "someone has accused you" at 90-100,
and a detective round is one where urgency stays at 95 all morning. Nothing in this iteration
touches urgency.

**The Pond Shield was left out of all of it**, as section 8 point 3 already decided for the welcome.

---

## Where the plan was wrong

- **It looked for the bug in the prompt *files* and it was in the *log*.** Four candidate homes
  were listed (`REMOVAL_NOTE`, `WELCOME_RULES`, the host task, `player-intent.md`) and the
  envelope's own announcement was not one of them — yet that single line is two thirds of a day-2
  player's personal log at the moment the behaviour was reported, and it was the most
  crime-shaped sentence in the codebase. The plan's own instruction to audit by running is what
  found it; its list of places is what would have missed it.
- **"The facts are largely present already" was right about the facts and wrong about the
  conclusion.** The plan's reading was that being told is not enough because the *shape* of the
  situation overrides it. That is half true, and the other half is that what was told was
  materially thinner than the point asks for: a habit rather than a fixture, no name, no hour,
  and no time of departure. Three of the point's four asks were genuinely absent. The plan called
  the gap "narrower than the point implies"; it is narrower than the point's wording but wider
  than the plan's.
- **The plan did not anticipate that a prohibition was already in the code.** `hostTaskFor` said
  "do not guess who did it" — the codebase was, in one place, doing exactly the thing 5.8 forbids,
  in the host's own task. Found by reading the file the announcement lives in, not by looking for it.
- **"No violent word, with no exception list" needed a sibling and the sibling could not be
  exception-free in the same way.** The plan assumed a genre check would inherit 5.8's strength.
  It nearly does — `detective`, `whodunnit`, `crime`, `interrogat`, `alibi`, `culprit`,
  `murder mystery`, `suspect` appear in no prompt of two whole generated days, with nothing struck
  out. But `mystery` alone could not go on the list: Molly's competition tease (2.24, 5.6)
  legitimately ends "the mystery is the point", and that is an ordinary English word for a teasing
  riddle rather than the genre. That judgement is written into the check.
- **The plan expected the suite to need no repair and four checks broke.** Two were the removal
  phrase moving (`leaves the castle and is out of the game` → `at first light`) and two were the
  announcement predicate in `tests/game.html`, which used `/taken by the Toads/` as "the envelope
  was announced".
- **A regex over a wrapped constant silently tests nothing.** `REMOVAL_NOTE` is hand-wrapped
  source with a two-space indent, so `/seal that name in an envelope/` spans a newline and matches
  nothing. Both new blocks normalise whitespace through a `flat` helper now. This cost two failing
  checks rather than a green run, which is the right way round.

---

## Cost

**No calls.** Measured on the real engine rather than assumed, at 10 actions a phase with no
editor: day 1 is **600 calls at six players and 740 at ten**, and the brackets are
**357..1034 / 368..1045 / 360..1556 / 371..1567** (six and ten players, without and with an
editor) — every one of them byte-identical to the figures already in `CLAUDE.md`. `tests/estimate.html`
is unchanged and green.

**Tokens, and they are the whole of the price.** At ~4 characters to a token:

| | chars | ≈ tokens | rides |
|---|---|---|---|
| `REMOVAL_NOTE` | 340 → 726 (**+386**) | **+97 per call** | `intent`, `turn`, `vote`, `reflection` |
| the envelope's line | 65 → 165 (**+100**) | **+25 per call** | every day-2 prompt whose log covers breakfast |

Measured over whole generated days at 10 actions a phase, no editor:

| | calls | carry the brief | carry the night's line | prompt weight | section 17's share |
|---|---|---|---|---|---|
| 6 players, day 1 | 600 | 517 | — | 5.231 MB | +199,562 chars (**~50k tokens**) |
| 6 players, day 2 | 480 | 437 | 433 | 3.436 MB | +211,982 chars (**~53k tokens**) |
| 10 players, day 1 | 740 | 636 | — | 6.447 MB | +245,496 chars (**~61k tokens**) |
| 10 players, day 2 | 640 | 603 | 593 | 4.523 MB | +292,058 chars (**~73k tokens**) |

So about **+3.8% of a day 1's input and +6.9% of a day 2's**, at ten players. For scale, section
15's notebook was ~+580k tokens on one day; this is roughly a tenth of it. Nothing in the app will
ever say this — the generate dialog quotes calls, and calls did not move.

---

## Checks

`+13` checks over master's 2622, on three pages, and the suite is green at **2635**.

`tests/index.html` (+7) holds the **constants**: the briefs name the meeting, give its hour and
place the departure; they say what the morning is for; neither names the genre in order to forbid
it; the welcome and the choosing both name the Toads Meeting and its hour, and **that hour is the
hour `phasesForDay` actually holds it at**, so the texts cannot come to promise a time the schedule
does not keep.

`tests/sim.html` (+6) holds the **delivery**, on the real prompts of a real generated day 2 — which
is the day the point is about. Every briefed prompt of that day carries all four new facts; the
announcement is found on the day's first phase and asserted to carry the hour, to carry no spaced
em dash, to name exactly one player and no count, and to be **in the morning prompts of the day it
opens**. And the pair that makes it a rule: the prompts say positively what the night was and what
the day is for, *and* no prompt of two whole days reaches for the vocabulary of a crime. Either
half alone passes while the other rots — a prompt forbidding "acting like detectives" satisfies the
first.

`tests/game.html` (+0) had its announcement predicate moved to `/The envelope named /`, which is a
better statement of what those four checks mean than the old text was.

---

## Left out, and the standing limitations

- **Nothing here can be verified by watching it work, and that is the deliverable's own
  limitation.** A live generation is forbidden, so whether a real cast stops interrogating each
  other at breakfast on day 2 is **prose**. What is checked is that the words reach the real
  prompts of a real generated day, which is exactly what `tests/sim.html` does for every other
  authored text. Same standing gap as 2.24's "nothing measures whether Molly kept the morning
  short", 5.1's "nothing measures whether the title line was catchy", 5.4's "nothing measures
  whether the rules were understood" and section 9's "nothing measures whether being told changes
  an answer" — and here it is the gap that decides whether the iteration worked at all.
- **A day already on disk keeps its old night.** The announcement is written at generation time,
  so a day 2 generated before this still reads "X was taken by the Toads in the night"; and the
  brief is read at call time, so a *regenerated* day gets the new text but a played one keeps its
  own log. Regenerating the day is the only fix, exactly as after 3.1, 3.7, 5.9, 7.1, section 9
  and section 12 point 4.
- **Nothing was added to the urgency ladder**, which is where the decision to interrogate is
  actually priced. `player-intent.md` puts "someone has accused you" at 90-100, and a table where
  everybody accuses everybody keeps every urgency at 95 all morning. The brief tells a player what
  the day is for; it does not tell them that a fourth round of the same question is low urgency.
  That is the obvious next lever and it costs tokens on ~70% of the day's calls.
- **`mystery` is not on the forbidden list** (see above), so a future prompt could reach for it
  without the check noticing. The judgement is recorded in the check's own comment; the alternative
  was an exception list, which is the thing 5.8 bought its way out of.
- **The welcome and the choosing are day 1 only and still are.** The fixture is now named in three
  texts, but only the brief and the announcement reach day 2 — which is where the effect was
  reported, and is why the brief carries the whole thing rather than relying on the welcome.
- **An editor can cut the envelope's line.** It is one visible beat like any other; with no editor
  — the default — `uncutCut` keeps it, and the *brief* is unaffected either way. Same standing
  limitation as every ceremony line, and milder, because the words it carries are also in every
  prompt of the day by another route.
- **`REMOVAL_NOTE` is now nine lines of a prompt that already carries a five-day notebook.** It is
  the largest single block of text on the brief, and the brief is on the most expensive prompt
  there is. If the input bill ever needs cutting, the two sentences added here are the cheapest
  thing to move onto `player-action.md` alone — at the cost of the metaprompt, which is where the
  decision to speak is made, not seeing them.
