# Iteration 62 — Notes that last five days

**Points covered:** `PROJECT.md` section 15 (Personal notes that last), points **1** and **2**
— the whole section. Both `[DONE]`.

> **1.** Raise the personal notes limit from 1000 to 5000 characters, and document what that
> number is for. It is a budget, not a page size…
>
> **2.** Carry the notes over between days.

---

## What landed

**The notebook holds 5000 characters and survives the night.** `NOTES_LIMIT` is 5000;
`createLog({notes})` takes a seed; `carriedNotes(season, dayNumber)` in `checkpoint.js` is the
lookup — the previous day's own `log.notes`, off `season.days` — and `createSession` calls it
for a fresh day and never for a resume or a rewind. `prompts/player-action.md` argues the
budget, and the action schema's `notes` description restates it.

### Files touched

| File | What |
|---|---|
| `src/sim/logs.js` | `NOTES_LIMIT` 1000 → **5000**, documented as a five-day budget; `createLog({notes})` takes and **copies** a seed |
| `src/sim/checkpoint.js` | **`carriedNotes(season, dayNumber)`** — new, pure, exported, beside `logFromStored`, with the whole design argument in its doc comment |
| `src/sim/session.js` | one import and one expression: a fresh day's log is `createLog({notes: carriedNotes(season, day.number)})` |
| `src/sim/agents.js` | the `notes` schema field's description now names the limit and says the notebook carries over |
| `prompts/player-action.md` | the notebook section says it is not today's; the write paragraph became three: the budget, compactness, and that the remainder is gone |
| `tests/index.html` | +15 checks — the constant, the prompt's three claims, the schema field, `setNotes`' clamp, and `carriedNotes` as arithmetic |
| `tests/game.html` | day 2's log is seeded; +9 checks at the day boundary, including the carried note reaching a real day-2 prompt |
| `tests/storage.html` | `generate` seeds like the app; +5 checks driving `createSession` itself |
| `CLAUDE.md` | a new section, the token and storage arithmetic, six new "Still to build" bullets, and the stale `day.checkpoints` bullet replaced with measurements |

**Nothing in `engine.js`, `views/day.js`, `store.js`, `vault.js` or `transfer.js` changed** —
which was a design goal rather than luck, because 60 is in `engine.js` and `session.js` at the
same time and the stores are where a lost day comes from.

---

## The design choice: where carried notes live

Three candidates, and the third is the one nobody wrote down beforehand.

**(a) Put the notes on the season**, beside the roles and the Shield, carried by
`saveOutcome`. **Rejected**, and it is the trap 5.12 records for `roleAt`: season state is
*current* state, so rewatching day 2 would show today's notebook beside day 2's lines — and
`views/day.js` really does display notes in the Players popup (`state.session?.log?.notes ??
day.log?.notes`), so it is not hypothetical. It would also give `removeLastDay` a new field to
roll back, which is exactly the class of bug 6.1 exists to prevent.

**(b) Freeze a copy onto the day record** — a `day.carriedNotes` field written by
`addNextDay`, which already carries `overnight` from the previous day for precisely this kind
of reason. **Rejected**, on two grounds that only became clear with the numbers in hand:

- It is a second place the same string lives, in the one iteration where that string became
  five times bigger. At ten players a full set of notebooks is 50 KB, and the day *record* is
  already the largest thing the app writes.
- A frozen copy disagrees with day N-1's log the moment day N-1 is regenerated, and `overnight`
  having that same staleness is a pre-existing wart rather than a precedent worth spreading.
- It also costs changes in `makeDay`, `addNextDay`, `episodeOf` and the read side of
  `vault.js` — persistence, which is the riskiest area in this codebase.

**(c) Read the previous day's log at session time. Chosen.** `carriedNotes(season, n)` finds
`season.days` entry `n-1` and copies its `log.notes`. Zero new persisted state, one source of
truth, and nothing for `episodeOf`, `logOf`, `transfer.js`, `snapshotDay` or either store to
learn.

**The seam is `createSession`, and the reason is that it needs no store.** `createSession` is
already handed the `season`, and `readAll` loads every season with every day's log into memory
eagerly (`vault.js:124`), so the previous day's notes are available synchronously from the
argument the session already has. **The plan proposed passing the notes in from
`views/day.js`; that turned out to be unnecessary** — see "Where the plan was wrong".

Four rules fall out and all four are checked:

- **Only a fresh day.** A resume or a rewind is the *same* day and goes through
  `logFromStored`, which holds the notes the day had reached; seeding on top would throw the
  morning away.
- **A day regenerated from scratch opens with what it opened with the first time**, because
  the lookup is the previous day's log rather than the run being replaced.
- **Copied, never shared.** Two days writing into one notebook object would make day 1's own
  record change while day 2 was played — the exact lie keeping the notes day-scoped prevents.
- **Nothing is filtered.** A removed player's notebook comes across and is never read again.
  Filtering on `player.removed` would read the *current* cast, which is `roleAt`'s trap one
  field over, and would make the carried notes depend on when the day was generated.

### Overflow

`setNotes` still slices silently. **Left as it is**, and the honest reason is that the model is
told four times — the prompt states the number, says the notebook is replaced whole, says the
end is cut off, and the schema description says it again — so a truncation is the model's own
doing. 5.2's "do not clamp a private thought" was weighed and does not reach this: that rule is
about an *answer* being trimmed on its way to a card, where `clampToSentence` cut mid-phrase;
this is **stored** state with a hard budget, and the clamp predates the rule. What is not done
is making the loss *visible*; it is a "Still to build" bullet, and the lever named there is a
line in an invisible room, which is a new kind of entry for a thing no player did.

---

## The measurements

All from a purpose-built page (`tests/measure-62.html`, deleted afterwards) rendered
headlessly against this worktree: **10 players, `actionsPerPhase` 10, no editor, day 1**, 969
entries, 621 calls, 110 action checkpoints. "seeded" means every notebook is full from the
first line, which is what every day after day 1 now looks like. `JSON.stringify(...).length`
is safe under virtual time in a way `performance.now()` is not.

| notebooks | prompt chars | `day.checkpoints` | whole day |
|---|---|---|---|
| the stand-in's own (~14 chars) | 4.85 MB | 212 KB | **5.76 MB** |
| 1000 chars, carried (the old limit) | 5.42 MB | 1.30 MB | **7.55 MB** |
| 1500 chars, carried (plausible) | — | 1.85 MB | **8.36 MB** |
| 5000 chars, carried (the new worst case) | 7.74 MB | 5.70 MB | **14.79 MB** |

**Tokens.** `estimateCalls` counts calls and did not move by one. What moved is input:
**580 of the day's 621 calls carry a notebook** — intent 406, turn 110, interview answer 28,
reflection 20, passing 10, toad reaction 3, toads decision 3 — so at ~4 characters to a token a
maximal notebook adds ~1000 tokens to nearly every call there is. The two arithmetics agree:
580 × 1000 ≈ 580k, and the measured prompt weight goes 5.42 MB → 7.74 MB of characters ≈ +580k
tokens **on one day**. Nothing in the app will ever show this.

**Storage, and the decision.** The worst case is 5.70 MB of action checkpoints in a 14.79 MB
day — 39%, against 212 KB on the unpadded run, and `CLAUDE.md` had been saying "a few KB each,
a couple of hundred KB over a day" for a dozen iterations. Carrying the notes is what makes a
day's *first* snapshot as heavy as its last: `oneActionCp` went 1.3 KB → 51.4 KB.

**Thinning was considered and not done.** The lever `CLAUDE.md` already named — keep every
action in the last phase, every fifth before that — leaves about 30 of 110 snapshots and would
take roughly 4.1 MB off that worst case. Three reasons against:

- It spends 2.2's finest restart grain, which is a feature Konrad asked for, to buy storage
  IndexedDB has. The 5 MB `localStorage` budget that lost a day is gone since 6.3, and 6.5/6.6
  now report how full the store is rather than failing silently.
- The worst case is a *worst* case: every player rewriting a maximal notebook on every one of
  110 turns. At a plausible 1500 characters the day is 8.36 MB with 1.85 MB of snapshots,
  which is barely above where it already stood at the old limit (7.55 / 1.30).
- It is a behaviour change to a third point, decided inside an iteration about two others.

The `day.checkpoints` bullet in `CLAUDE.md` now carries all of these numbers and the reason,
so the next person to look at it starts from a measurement rather than from a stale sentence.

---

## Where the plan was wrong

- **"The `NOTES_LIMIT` clamp checks in `tests/index.html` (four of them) are keyed to 1000."**
  There were **no** notes checks in `tests/index.html` at all. The two that exist are in
  `tests/sim.html` and both already assert against the constant rather than a literal, so
  neither needed touching. The plan's own warning about untested behaviour was truer than it
  knew: `tests/index.html` had nothing about notes, and nothing anywhere asserted the limit's
  value, the prompt's wording, or what happened at a day boundary.
- **"`tests/storage.html` already covers the save/restore round trip for notes (twelve
  checks)"** — two, and both are `'notes' in x` presence checks. **"`tests/sim.html` covers
  their secrecy (eight)"** — the canary block searches notes among several other places; there
  is no block of eight.
- **"The carried notes should be passed in, beside `resume` and `scenes`, rather than the
  session reaching for them, because `createSession` does not read the store."** It does not
  need to. `createSession` is already handed the `season`, and `readAll` loads every day's log
  into memory with it, so the previous day's notes are reachable from an argument it already
  has. Passing them in would have added a parameter, a line in `views/day.js`, and a third
  place to keep in step — and would have made the checks in `tests/storage.html` about the
  test's wiring instead of the app's.
- **The plan did not consider `day.carriedNotes`** — freezing the notes onto the day record the
  way `addNextDay` already freezes `overnight` — which is the strongest alternative and the one
  that took the longest to reject. Its existence is the reason (c) needed an argument rather
  than just a shrug.
- **The plan's storage guess was the right order of magnitude and the wrong part of the
  sentence.** It said "~50KB per snapshot before anything else… this could be several megabytes
  a day of notes alone". The per-snapshot figure is right (51.4 KB) and the total is right
  (5.70 MB) — but it missed that the notes also ride the **prompts**, which are stored in the
  `call-log`, so the *log* grew 5.42 → 7.74 MB independently of the checkpoints. That half is
  bigger than the storage story and is the same number as the token story.
- **"`day.checkpoints` … a few KB each, a couple of hundred KB over a day"** (quoted from
  `CLAUDE.md` rather than invented by the plan) is true only when nobody writes notes. At the
  *old* limit with notebooks in use it was already 1.30 MB.
- **The plan assumed `tests/game.html` could simply assert the new behaviour.** It drives
  `runDay` directly with its own `createLog()`, as does every other block on every page except
  `createSession`'s own, so the assertion there necessarily seeds by hand. The fix was to make
  `carriedNotes` a pure exported function so that page checks the *rule* and `tests/storage.html`
  checks the *seam*.

---

## Left out

- **Thinning `day.checkpoints`.** Measured, costed, and deliberately deferred — see above.
- **Making a truncated notebook visible.** Silent, as it always was.
- **Telling the other seven prompts that the notebook is not today's.** Only
  `player-action` can write one, so only `player-action` explains it; a reader of
  `player-intent` sees five days of notes with nothing saying so.
- **Filtering removed players out of the carried notes.** Deliberate; the reasoning is in
  `carriedNotes`' own comment.
- **Any change to `estimateCalls`.** Correct — this costs no calls, which is exactly why the
  token arithmetic had to be written down instead.
- **Any change to a store.** Nothing new is persisted, so `episodeOf`, `logOf`,
  `transfer.js`, `snapshotDay` and `removeLastDay` are byte-identical.

---

## Verification

`TT_PORT=8798 sh run-tests.sh`, this worktree served on its own port. Master was **2433**
checks; this is **2462**, all green (index 1089, sim 269, ui 710, game 147, estimate 52,
storage 195). The +29 are 15 in `index`, 9 in `game`, 5 in `storage`.

`tests/live-store.html` was **not** run: nothing in `storage/state.js` or the persistence half
of `store.js` changed. What it exists to measure — what a day weighs — was measured instead
with `JSON.stringify` lengths, which are honest under virtual time where its timings would not
be.

No live generation was run at any point.
