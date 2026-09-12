# Iteration 62 — Notes that last five days

**Points covered:** `PROJECT.md` section 15 (Personal notes that last), points **1** and **2** —
the whole section.

> **1.** Raise the personal notes limit from 1000 to 5000 characters, and document what that
> number is for. It is a budget, not a page size: the notes are meant to hold what a player
> still needs from roughly the last 5 days, which is about 1000 characters a day. A player has
> to write compactly and drop what has stopped mattering, and the prompt should say so - tell
> them how much room they have, that it has to last, and that whatever they leave out is gone.
>
> **2.** Carry the notes over between days. Today a new day starts with an empty notebook for
> everybody, so nothing a player worked out on day 1 is available to them on day 2 - they only
> have the transcript of the day they are in. Notes written on one day must be there the next
> morning, and every morning after that, until the player edits them or leaves the game.

Read them from `PROJECT.md`, not from here.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly and in one repeating way: confident assertions from
reading rather than from running. 55's was wrong about text measurement in a way that changed
its whole design; 57's about which dimension bound the thing it was about; 58's specified a
mechanism that turned out to be dead code. **Contradicting this plan is a success.** Carry a
**"Where the plan was wrong"** section in the record.

---

## What is there now

- **`NOTES_LIMIT = 1000`** at `src/sim/logs.js:42`. `setNotes` (line 191) **replaces** the whole
  string, sliced to the limit — notes are not appended to, so every write is the player's entire
  notebook.
- **Only one thing writes them**: `applyAction` at `src/sim/engine.js:1586`, from the optional
  `notes` field on a player's turn. A reflection, a vote or an intent cannot write notes.
- **Eight prompts read them** — `player-action`, `player-intent`, `player-interview`,
  `player-passing`, `player-reflection`, `round-table-vote`, `toad-reaction`, `toads-decision`.
  Only `player-action.md` carries `{{notesLimit}}` and the instruction to rewrite them.
- **They are day-scoped.** `createSession` at `src/sim/session.js:213`:
  ```js
  const log = rewinding ? logFromStored(day.log) : createLog();
  ```
  `rewinding` means a resume or a regenerate-from-here — both the *same* day. Any fresh day gets
  `createLog()`, whose `notes` is `{}`. So day 2 opens with
  `_You have not written anything down yet._` for the whole cast.
- **Nothing carries them onto the season.** `saveOutcome` writes `role`, `removed`, `pondShield`,
  `overnight`, `winner` and `pastCompetitions`, and is the only thing a day writes onto a season.

---

## Point 2: where the carried notes should live

Two designs, and the choice has consequences well beyond this iteration.

**(a) Seed a new day's log from the previous day's log.** Notes stay day-scoped: each day's
record holds the notes as they were *that day*, and a new day starts by copying the last day's
into its own fresh log.

**(b) Put notes on the season**, the way roles and the Shield live there, and have `saveOutcome`
carry them.

**Recommendation: (a), and the reason is a trap this codebase has already been bitten by.** 5.12
records it at length under `roleAt`: *"`season.players[n].role` is the wrong answer that looks
right. It is current state, so a card from day 1's morning rewatched today would carry a team
the player did not have at that beat."* Notes are exactly the same shape of thing. Under (b),
rewatching day 2 would show today's notebook next to day 2's lines — and the Players popup
already displays notes (`views/day.js`, the personal-log popup), so that is not hypothetical.
Under (a) every day keeps its own, and a rewatch is honest.

(a) has two more advantages worth stating:

- **`removeLastDay` needs no new rollback.** Under (b), taking back day 5 would have to restore
  day 4's notebooks from a checkpoint, and 6.1's whole design is that a day's writes onto the
  season are the thing that must be undone. Under (a) day 4's log still holds day 4's notes and
  there is nothing to undo.
- **`saveOutcome`'s contract does not change**, so nothing else that reads it has to learn about
  notes.

### The seam

`createSession` is handed `{season, day, resume, scenes, from}` and does not read the store.
The caller (`src/views/day.js`) does have the store and `getDay(seasonId, n)`. So the carried
notes should be **passed in**, beside `resume` and `scenes`, rather than the session reaching for
them. Three rules:

- **Only on a fresh day.** A resume or a rewind goes through `logFromStored`, which already has
  the day's own notes; seeding on top of that would overwrite what the day had reached with what
  it started from.
- **Day 1 carries nothing**, and there is no previous day to ask.
- **A day regenerated from scratch must carry the same notes it carried the first time**, which
  is the previous day's — not whatever the current run has reached. Check that regenerating day 3
  twice gives day 3 the same starting notebooks both times.

### Two questions the point does not answer

- **A removed player's notes.** Harmless to carry — notes are keyed by player id and a removed
  player is never prompted — but say what happens rather than leaving it to fall out. The point
  says "until the player edits them or leaves the game".
- **A player who never wrote anything** has no key, and the eight prompts already fall back to
  `_You have not written anything down yet._`. That must still read correctly on day 4.

---

## Point 1: the number, and the sentence

`NOTES_LIMIT` 1000 → **5000**, and `player-action.md` gains the argument: how much room there is,
that it has to last about five days, that they should write compactly and drop what has stopped
mattering, and that whatever they leave out is gone. The limit is already interpolated as
`{{notesLimit}}`, so the number must come from the constant and not be written into the prose
twice — `fill()` throws on a missing placeholder, which is the safety here.

**5.2's rule applies and must not be broken:** *"do not add a word budget to a private thought…
If the answers come back too long, lengthen the argument in the prompt rather than cutting the
result."* A notebook is different from a thought — it is *stored* state with a hard limit, and
`setNotes` has always clamped it — but the clamp is a silent truncation at 5000 characters, and a
model that writes 6000 loses the end without being told. Say in the record what happens on
overflow and whether that is acceptable; the honest options are to leave it (the model was told
the limit) or to make the loss visible somewhere the owner can see it.

---

## The two costs, and the second one is the one to worry about

**Neither is a call.** `estimateCalls` will not move, and that is correct — but it is also why
neither of these shows up anywhere.

- **Tokens.** Notes ride **eight** different prompts, and one of them (`player-intent`) is sent
  to every living player every round, which `CLAUDE.md` calls "~70% of a day's calls". Going from
  1000 to 5000 characters adds up to ~1000 tokens to each of a few hundred calls a day. Nothing
  in this codebase models tokens; the estimate counts calls. **Quote the arithmetic in the
  record** — worst case characters per day — so the owner has a number even though no test can
  assert one.
- **`day.checkpoints`, and this may need a decision.** `CLAUDE.md` already flags it:
  > `day.checkpoints` grows with the day. One snapshot per action, each carrying the cast,
  > occupancy, notes and items — a few KB each, a couple of hundred KB over a day… If it ever
  > matters, thinning old ones (keep every action in the last phase, every fifth before that) is
  > the obvious lever.

  **Every action checkpoint carries a full copy of every player's notes** (`checkpoint.js:61`).
  At ten players and 5000 characters that is ~50KB per snapshot before anything else, against a
  couple of hundred KB for the whole day today. With one snapshot per action and a day's worth of
  actions — and section 13 has just taken the competition to five times its budget — this could
  be several megabytes a day of notes alone, in a store where **a lost day has already happened
  once** because a 3MB day met a 5MB quota (6.3).

  **Measure it.** `tests/storage.html` puts a 30MB day through the store and `tests/live-store.html`
  times a real IndexedDB. If the number is bad, the thinning lever above is the fix and it is
  arguably part of this point rather than a follow-up — but measure first and say the number,
  rather than optimising on a guess or shipping a day that will not fit.

---

## What to check

- **The behaviour that exists today is untested**, which is worth fixing while you are here:
  nothing asserts that a fresh day starts with empty notebooks. `tests/game.html` generates two
  whole days and mentions notes nowhere. Whatever the new behaviour is, assert it there — day 2's
  cast starts with day 1's notes, and a player who wrote nothing still has nothing.
- The `NOTES_LIMIT` clamp checks in `tests/index.html` (four of them) are keyed to 1000 and will
  need the new number; keep them asserting the *constant* rather than a literal.
- `tests/storage.html` already covers the save/restore round trip for notes (twelve checks) and
  `tests/sim.html` covers their secrecy (eight). Neither should need to change — if they do, that
  is a signal.

## What must not break

- **The suite stays green**, six pages, **2433 checks or more** — check master when you branch.
- **Notes stay invisible to everyone but their owner.** `tests/sim.html`'s existing checks are
  what hold this; carrying them across days must not widen who can read them.
- **No live generation, ever.**
- **Two other iterations are in flight** (60 on the competition's budget, 61 on a preferences
  panel). You touch `logs.js`, `session.js`, `engine.js`, a prompt and the tests; 60 also touches
  `engine.js` and `session.js`. Keep your diff tight and reformat nothing you did not have to
  change — somebody merges all three by hand.
- **Nothing in `PROJECT.md` gets renumbered.** Mark both points `[DONE]` in place.
