# Iteration 1 — Scaffolding

**Points covered:** 1 (dashboard, season list, day player), 2 (season configuration).

## Built

- Dependency-free vanilla ES modules, hash routing, views as functions returning a DOM node.
- Season list with empty state; season configuration; season detail; day player with transport and a phase timeline.
- `store.js` over `localStorage` (`treacheroustoads.state.v1`), the single door to persistence.
- `openrouter.js`: live model catalogue from the public `GET /api/v1/models`, 24h cache, small offline fallback.
- `tests/index.html` — a page of behaviour checks, run headlessly.

## Decisions

- **Vanilla, no framework or build step.** The spec asks for HTML+JS playable locally; nothing has needed more.
- **Views own their teardown.** `app.js` fires `view:teardown` on the outgoing node so the day player's timer cannot outlive it.
- **The day schedule is data** (`schedule.js`), not inline view logic, because the simulation and the playback timeline both hang off it.
- **Players are models in numbered seats, with no names.** Corrected mid-iteration on the owner's instruction: players choose their own names on day 1, so `player.name` stays `null` and views fall back to `Player {seat}`.

## Left out

Episode generation (point 3) — days exist but always carry `status: 'pending'`.

## Notes

Bash heredocs in this environment collapse `\` to `\`, which silently corrupted a
regex in `router.js`. Files containing double backslashes go through Write/Edit.
