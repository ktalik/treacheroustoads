# Iteration 4 — The game becomes a game

**Points covered:** 23 (day 1 has no vote — Molly touches the Toads at the Round Table),
and the expansion point 9 deferred: the Round Table vote, removals, and the Toads' nightly
choice. Also the 25% type-scale bump and the full-width layout the owner asked for mid-run.

## Built

```
src/sim/rules.js        toad count, vote tallying, the Pond Shield, win conditions
src/sim/ceremonies.js   the three moments that change who is still playing
prompts/                molly-choose-toads, round-table-vote, exit-statement, toads-decision
tests/game.html         35 checks over two full days
```

- **Day 1 is the choosing** (1.23). Eyes close, Molly picks 2 or 3, and the roles land in
  an invisible room. Day 1's schedule lost `toads-selection` at 19:00 and gained
  `toad-selection` in the Round Table slot; it now ends with the Toads Meeting like every
  other day.
- **From day 2, the Round Table votes.** Secret ballots go to `mollys-mind` (no audience),
  are then read out in order as ordinary room speech, and the plurality leaves. The
  departing player makes a statement at the exit door and may lie about their role;
  Molly's correction is final, exactly as the rules say.
- **The Toads Meeting** runs with only Toads in the room, and seals one Frog's name.
  Molly opens the envelope at the next morning's greeting and that player leaves before
  the day starts.
- **Seasons advance.** `addNextDay` opens the next day once the current one is generated,
  carrying the sealed envelope forward. The season view shows who left and when, hides
  roles behind a "Reveal roles" toggle, and shows a banner when someone has won.

## Decisions

- **Ceremonies are async generators like the main loop**, so the engine hands control over
  and keeps streaming entries to the player. They live in their own module because they
  are the only code that removes people.
- **`alive` is recomputed every phase.** It used to be computed once per day, which would
  have put a voted-out player back in the room that evening.
- **Ties are Molly's call, out loud.** The spec does not cover a tie; she settles it and
  the log says so, rather than a silent coin-flip.
- **Every model answer is validated against the living cast**, with a random legal choice
  as the fallback — a malformed vote or a hallucinated id must never stall a day or
  remove someone who is not in the game.
- **Toads are told who their partners are** in their turn prompt; before this the role
  brief claimed they knew and never said.
- **Layout sizes moved from `rem` to `px`.** With the type scale raised, `18rem` became
  450px and the log column swallowed the stage. Only text scales now.

## Left out

- **The Pond Shield is implemented but never awarded** — `applyToadsChoice` spends it
  correctly and there is a test, but no competition hands one out yet (point 17).
- Competitions are still conversation, not tasks with items.
- Point 10's file persistence, and points 5, 15, 16, 20, 22.

## Notes

- Bash heredocs mangled `.join('\n')` into a literal newline in `agents.js`, breaking the
  module. Same class of bug as iteration 1's regex. Large JS edits now go through the
  Write tool or a Python script file, never a heredoc.
- A "Reveal roles" flag lived inside the view function and reset on every re-render.
  View-local `let` cannot hold UI state across a rebuild — it is module-level now.
