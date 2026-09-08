# Iteration 11 — What each player knows, and what actually went wrong

**Points covered:** milestone 2 points 4 (the Players popup), 6 (Molly off the boats),
7 (the whole error), 9 (the `floorNote` crash).

Grouped as one iteration because all four are about the app telling the truth: who is
really in the room, what a player actually knows, and what actually failed. Point 8 was
left out deliberately — the user rewrote it into a karaoke word-by-word highlight while
iteration 10 was being built, and that is an animation job wanting its own pass.

## Built

```
src/schedule.js           host: false on arrival
src/prompts.js            fill(template, context, name) — the error names the prompt
src/llm.js                OpenRouterError keeps the whole body; readErrorBody()
src/components/popup.js   new — the master-detail modal shell
src/views/day.js          renderEntryRow extracted; renderError; the POPUPS registry
assets/styles.css         .popup*, .error-message / .error-body, .head-actions
```

## Point 6 — Molly is not on the boats

One line, and a real bug. `runDay` does `if (phase.host !== false) place(log, 'molly',
rooms[0].id)`, and `arrival` had no flag — so Molly was placed in **boat one**. She never
spoke, because `HOST_TASKS` has no `arrival` entry, but she was in `peersIn()` for every
passenger's introduction prompt, in the `audience` of every line said in that boat, and
standing on the stage. `host: false` fixes all four at once.

## Point 9 — the `floorNote` crash

Did not reproduce, and still does not: there is one `player-action` call site, it passes
`floorNote`, and `tests/game.html` runs the arrival phase through it. Almost certainly a
cached `agents.js` served alongside the new `player-action.md` from running the app
mid-edit during iteration 8.

Rather than chase it, `fill()` now takes the prompt name and says
`Prompt "player-action" has no value for placeholder "floorNote"`. A missing placeholder
stops the whole day, so the message has to name which of nine files wanted it.

## Point 7 — the whole error

The truncation was `llm.js`: `(await response.text()).slice(0, 400)` — which is exactly
where the owner's pasted 429 stopped, mid-`remedy_hint`. Three parts:

- **Keep the body.** `OpenRouterError` now holds `body` verbatim and a parsed `detail`.
- **Lead with the sentence.** `readErrorBody()` pulls `error.message` and
  `error.metadata.raw` out of OpenRouter's shape. `message` alone is usually the useless
  half ("Provider returned error"); `raw` is the half that says *what to do* ("temporarily
  rate-limited upstream… or add your own key"). The summary joins both.
- **Make the card readable.** It was one unwrapped line of JSON in a card. Now: the
  sentence, then the parsed fields as `detailBoxes`, then the raw payload behind a
  "+ Show the raw response (N chars)" toggle. Both scrolling regions cap at `40vh`,
  because on a fixed-height page a wall of JSON otherwise shoves the stage off screen.

## Point 4 — the Players popup

`components/popup.js` is a master-detail modal that knows nothing about players: it takes
items, a row renderer and a detail renderer. `day.js` holds a `POPUPS` registry, so the
"we will add more later" in the spec is one entry plus one `open` function.

The Players detail shows seat, model, former profession, status, private notes and the
personal log. None of it needed new plumbing — `personalLog()` and `getNotes()` have been
in `logs.js` since 1.9.

### Decisions

- **The selection lives inside the popup.** The player behind it re-renders every beat; a
  selection held in view state would be rebuilt and reset on every frame.
- **`renderEntryRow` came out of `renderLogPanel`.** A personal log has to render exactly
  like the day log — same clipping, colours, expandable payload — and duplicating it would
  have guaranteed drift. It now takes `{activeIds, activeBeatId, jump}`.
- **Clicking a line in the popup expands it but does not jump the stage.** Moving the
  player under a dialog someone is reading, and closing it for them, is not what that
  click means.
- **Secret state rides the existing "hidden rooms" switch.** Role and the Pond Shield are
  shown only when Molly's notebook is, so opening the popup does not spoil the episode.
  Flagged in the plan; easy to change if the intent was always-visible.
- **The popup opens on whoever is speaking**, via `currentBeat()?.actorId`, so it usually
  lands on the player you were just watching.

## Tests

`sh run-tests.sh` — all six pages pass.

- **index** — arrival carries `host: false` and `molly-introduction` does not; `fill` names
  both prompt and placeholder, and `renderPrompt` passes the name through; and nine checks
  on the real 429 body, including that `remedy_hint` — the last field, past the old 400
  cap — survives, and that the message leads with the sentence rather than the JSON.
- **sim** — end to end: Molly is in no boat's audience, says nothing in a boat, appears in
  no introduction prompt's peer list, and is still there at `molly-introduction`.
- **ui** — the Players button opens a popup listing every player; selecting on the left
  changes the right; the personal log holds *only* and *all* of what that player was
  present for, and provably leaves out something another player saw; no role while hidden
  rooms are off; Escape closes it with the player intact underneath.

## Note

`[...host.querySelectorAll('button')].find(b => b.textContent.includes('Play'))` in
`tests/ui.html` started matching the new **Players** button. Fixed by targeting
`.btn-play`, which already existed. Worth remembering: substring matching on button labels
in the UI test is fragile, and every new label is a chance to break an old check.

The user added points 11–16 to `PROJECT.md` during this iteration, three of them follow-ups
on the 2.2 regenerate flow. `PROJECT.md` really is re-read, not remembered.
