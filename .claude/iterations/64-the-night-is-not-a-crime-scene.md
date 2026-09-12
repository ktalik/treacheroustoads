# Iteration 64 — The night is not a crime scene

**Points covered:** `PROJECT.md` section 17 — the whole section.

> The current games generate something what I'd like to call an "Agatha Christie effect". It is
> often the case that the players, during the breakfast and morning chats of day 2, start
> interrogating each other like detectives in the famous criminal story writer, Agatha Christie.
>
> **1.** Review the current prompts, and make sure that the players know that when the Toads
> select one player for removal from the castle, it happens clearly during a scheduled nighttime
> "Toads Meeting". Inform the players that the selection happens in secrecy from other players,
> and then the selected removed player is just simply leaving the castle early in the morning,
> before breakfast.

Read it from `PROJECT.md`. **This is a prompt iteration — almost no code — and the hard part is
register, not content.**

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly in one repeating way: confident assertions from reading
rather than running. **Contradicting this plan is a success.** Carry a **"Where the plan was
wrong"** section in the record.

---

## Start from what the players are already told, because it is more than you would guess

`REMOVAL_NOTE` at `src/sim/agents.js:724` is on **both** entries of `ROLE_BRIEFS`, so it is in
every player's turn, metaprompt, vote and reflection prompt:

```
A removal is a departure. The Toads meet in secret each evening and settle on one
Frog, and the next morning that player leaves the castle and is out of the game. The
Round Table does the same thing by vote in the afternoon. Everyone goes home safe and
well; what they lose is the game. Write about it as leaving, and as being out.
```

And `WELCOME_RULES` (section 8 point 3) says it again out loud on day 1, including "every night
the Toads meet on their own and settle on one Frog. That name goes into an envelope, and I open
it at breakfast."

**So the facts the point asks for are largely present already.** That is the most important thing
in this plan: the iteration is **not** "add the missing explanation". Audit first, write down
exactly what is and is not said, and then work out why being told is not enough. What is
genuinely missing against the point's wording is narrower — that the meeting is a **scheduled**
part of the day rather than something that happens when the Toads feel like it, and that the
departure is **early in the morning, before breakfast**, rather than vaguely "the next morning".

## Why knowing is not enough, and where the real lever is

The behaviour comes from the *shape* of the situation, not from a gap in the briefing: a secret
choice made overnight, a person missing in the morning, and a room full of suspects. Every model
has read ten thousand pages of that, and it will reach for the genre unless something else is
more salient.

`CLAUDE.md` already records the governing lesson, from 5.8, and it cuts directly against the
obvious fix:

> **It says what a removal is, never what it is not** … **naming the danger in order to deny it
> is what puts the idea of it in the room.** Describing the departure carries the same
> instruction without ever raising the alternative.

So **"do not behave like detectives", "this is not a murder mystery", "there is no crime to
solve" are the wrong shape** — they name the frame in order to forbid it, which is how the
codebase's own history says you install it. The same paragraph records that nothing here has ever
said "kill", and that `tests/sim.html` asserts **no violent word appears in any prompt of two
whole generated days, with no exception list** — a check that only reached that strength because
the text was rewritten positively.

The positive version is the work of this iteration, and it is worth thinking about properly
rather than paraphrasing. Sketch, to be improved on:

- **The night is a fixture, like breakfast.** It is on the schedule at seven in the evening; it
  happens every night; the Toads meet, agree a name, and seal it. Nobody else is there and
  nobody else hears anything.
- **There is nothing to find.** No door was forced, nobody saw anything, there is no scene and no
  evidence — because there was nothing to witness. Molly reads a name from an envelope, and that
  is the whole of what the castle knows.
- **What the morning is actually for.** This is the half most likely to be missing: if the
  players are not investigating, they need to know what they *are* doing. They are deciding who
  to vote for this afternoon, from how people talk and what they do **today** — the vote is a
  judgement about the living, not a deduction about the night.

## Where to put it

Four candidates, and they are not equivalent:

- **`REMOVAL_NOTE`** — reaches every player prompt, every day, for both roles, and is where the
  subject already lives. The obvious home for the extra specifics.
- **`WELCOME_RULES`** — day 1 only, and **a day 1 already on disk has none**, so anything that
  only goes here does not help the seasons Konrad has. Worth remembering: this effect shows up
  on *day 2*, which reads a brief, not a welcome.
- **The morning phase's own task** — `HOST_TASKS['molly-greeting']` and the note `hostTaskFor`
  folds in with the night's outcome. `CLAUDE.md` is emphatic that this stays *neutral about the
  night* and that the announcement must be a fact she has performed, never a question — do not
  turn her greeting into a lecture about what not to do.
- **`prompts/player-intent.md` / `player-action.md`** — the two that actually drive the morning.
  A line here reaches the moment the behaviour happens, which nothing else does. But they are
  sent hundreds of times a day, so **every word costs tokens on ~70% of the day's calls**
  (`player-intent` goes to every living player every round). Say what it costs if you put it
  there.

Prefer the fewest places. The brief is shared by both roles and cannot drift between them, which
is exactly why `REMOVAL_NOTE` was put on the brief rather than into the four prompts that use it.

## What must not break

- **No violent word in any prompt, with no exception list** (`tests/sim.html`). This iteration
  rewrites the one paragraph most likely to trip it. The check must stay in its strongest form —
  if you find yourself wanting an exception, the text is wrong, not the check.
- **The removal wording stays positive** (5.8). Both `REMOVAL_NOTE` and `TOAD_RULES` once opened
  with "Nobody is killed and nobody is harmed" and both were changed *at Konrad's request*; do
  not reintroduce that shape in a new coat.
- **Molly's greeting stays neutral about the night** and keeps its 2.24 / 5.6 constraints on the
  competition tease. `tests/sim.html` asserts those as a pair, because either alone can pass
  while the other rots.
- **Token cost.** Nothing here should add a call, and `estimateCalls` must not move — assert it.
  But words on `player-intent` are not free; quote the arithmetic the way iteration 62 had to.
- **The suite stays green**, six pages, **2622 checks or more**.
- **No live generation, ever** — which means **nothing in this iteration can be verified by
  watching it work.** That is the honest limitation and it belongs in the record: the same
  standing gap as 2.24's "nothing measures whether Molly kept the morning short" and 5.4's
  "nothing measures whether the rules were understood". What *can* be checked is that the words
  are in the real prompts of a real generated day, which is what `tests/sim.html` does for every
  other authored text.
- **Nothing in `PROJECT.md` gets renumbered.** Mark the point `[DONE]` in place. Sections 18–20
  are the owner's; section 18 is being worked on by another agent right now — **do not touch
  `src/world/`, `src/views/` or the interview code.**
