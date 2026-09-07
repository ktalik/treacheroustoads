# Iteration 2 — The world and the wiring

**Points covered:** 4 (locations, coordinates, isometric wireframe graphics, fixed colours),
6 in part (Molly's and the Video Editor's models chosen at configuration),
8 (all LLM calls via OpenRouter, key from `.env`).

## Built

- `src/world/` — `palette.js` (fixed per-seat colours), `locations.js` (six rooms as tile
  coordinates, props, anchor layouts), `iso.js` (2:1 projection + wireframe primitives),
  `stage.js` (`buildScene` data / `renderScene` SVG).
- Day-1 arrival splits the cast into boats of five, each its own room.
- Crew card in season configuration: a model for Molly and one for the Video Editor.
- `src/llm.js` — the only place that calls a model; `src/env.js` reads `.env` at runtime.
  `.env.example` is the template, `.env` is gitignored.

## Decisions

- **`buildScene` is pure coordinates.** The simulation reads the same placement data the
  renderer draws, so positions have one source.
- **Every frog is identical path data**, differing only in stroke colour — the silhouette
  must never hint at who is a Toad. Asserted in the tests.
- **`.env` is fetched at runtime.** No build step, so the key is readable by anything that
  can reach the dev server. Acceptable for a local simulator and what the spec asked for;
  revisit when storage moves to disk.
- **`openRouterKey()` returns `null` for a placeholder**, not an error — a missing key means
  "ask the user to fill in .env", never a retry.

## Layout rules discovered by looking at the render

The first version drew frogs as specks on a huge field; four visual passes fixed it.

- A frog is about **2.5 tiles wide** projected — anchor spacing below that overlaps.
- **Depth sorts whole objects**, so the cast must stand in front of a big prop, not level
  with it, or the prop paints over them.
- **Rings leave a gap at the top** (`{ gapTop: true }`) — that is where Molly stands and
  where tall props sit.
- **Names go in one layer above every body**; per-frog labels get hidden by whoever is in front.

## Left out

Nothing calls a model yet. The concurrent-boat presentation half of point 6 needs the
simulation loop and the Video Editor.
