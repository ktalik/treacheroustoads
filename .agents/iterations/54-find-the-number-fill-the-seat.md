# Iteration 54 — Find the number, fill the seat

**Points covered:** `PROJECT.md` section 6 (Improve the management) points **2a** and **2b**.

> **2a.** Looks good, and the text is saying "That is about {N} episodes." - but I had quite a
> number of seconds until I could find it. Make the "{N}" string in green color from the theme,
> and also bigger.
>
> **2b.** When increasing the number of Players in the input field, "Player {N}" fields are added
> nicely. Make them automatically populated with model value - cycle through exiting default list
> of 5 models.

Both are follow-ups to iteration 39's cast field. With these two, `PROJECT.md` has no open
point left in it.

## Built

```
src/defaults.js          defaultCastModel(index) — the five-model list, cycled; applyDefaults
                         fills every seat from it instead of stopping at the fifth
src/views/seasonForm.js  estimateNote() returns {lead, count, unit, assumed} instead of a
                         pre-baked headline; fillDefaults() and the autoFilled WeakSet;
                         setPlayerCount grows *and fills*; "+ Add player" routed through it
assets/styles.css        .cast-estimate-line / .cast-estimate-count
tests/index.html         +11 checks — the parts, the cycle as arithmetic, a retired default
                         across three seats
tests/ui.html            +14 checks — block 16b, a fresh form: the colour and the size off
                         computed style, the fill on grow, the drop back down
```

Checks: **2134 → 2159**, all six green. `index` 933 → 944, `ui` 607 → 621.

## The estimate line

```
That is about 4 episodes.
Assuming 3 Toads dealt on day 1 for a cast of 12, 2 Frogs leaving every day from day 2 —
the name in last night's envelope, then the Round Table's vote — and the Toads winning as
soon as they are no longer outnumbered.
```

The `4` is `--accent` at `1.5em`, a `<strong class="cast-estimate-count">` of its own. The
assumptions under it are untouched — same size, same `.muted small`, same wording. Iteration
39 put them there because the estimate disagrees with 6.2's own arithmetic in two places, so
the only thing that changed is that the number stopped hiding.

`estimateNote()` now returns **parts**, not a sentence:

```js
{ lead: 'That is about', count: '3', unit: 'episodes.', assumed: '…' }
```

Pre-baking it and letting the view pick the number back out with a regex would have been a bug
waiting for a pluralisation — `unit` is where the `s` lives, and `lead` and `unit` are both
asserted to contain no digit at all. The spaces around the count are text nodes in the view,
so `textContent` still reads as the sentence it looks like, and `tests/ui.html` asserts exactly
that string.

**The line is inline flow, deliberately not flex.** `display: flex; align-items: baseline` is
the obvious way to line a big number up with small words, and it was written first — but a
flex item's trailing whitespace hangs off the end of its own line box, so the spaces around
the count would have vanished and it would have read "That is about3 episodes." Caught before
it rendered, not after; the comment in `styles.css` is there so it is not written again.
Inline flow puts the baselines together for free.

## The cycle, and what it does with a retired model

`defaultCastModel(index)` is `DEFAULT_CAST_MODELS[index % 5]`, and `applyDefaults` asks it for
every seat rather than indexing the list positionally. Seat 6 is Xiaomi MiMo-V2.5 again, seat 7
is GPT-5.6 Luna, and a cast of `MAX_SEATS` has no empty seat in it.

That is only legal because **two seats sharing a model is a legitimate matchup** —
`validateSeasonConfig` has never had a duplicate rule, and says so in a comment — so the check
that a cycled cast of twelve validates is the one that proves the cycle is allowed at all,
not just that it runs.

**A retired model behaves exactly as it did, only in more places.** `fill()` still resolves
each id against the live catalogue and refuses to substitute, so if the third default is gone
from OpenRouter, seats 3, 8 and 13 all stay empty, the status line names it, and the pill says
`12 / 15 assigned`. It is named **once**, not once per seat — `missing` already de-duplicated
— which is asserted, because a cast of forty could otherwise print the same id eight times.

## New seats fill themselves the moment they appear

`setPlayerCount` grows the array and then calls `fillDefaults()` in the same handler, so the
rows are drawn with models already in them. Not on the next `applyDefaults`: the point says
"added nicely… automatically populated", and a seat that fills itself a beat later reads as a
glitch.

`fillDefaults()` is the **only** route to `applyDefaults` in this view — the count field, the
"+ Add player" button, the Video Editor checkbox and the catalogue's own arrival all go
through it — which is what makes the next paragraph safe.

`+ Add player` is now `setPlayerCount(draft.players.length + 1)` rather than its own push. It
gains the fill, the `MAX_SEATS` ceiling and the shrink bookkeeping for free, and there is one
place that grows a cast instead of two.

## The plan missed the collision with iteration 39

**The plan's four "things that must survive" are mutually unsatisfiable as written**, and the
first run of `tests/ui.html` said so.

Iteration 39's shrink rule refuses to drop a seat with a model in it. 2b puts a model in every
seat the field adds. Together, typing 12 into the field is a **one-way door**: twelve seats
arrive filled, and going back to five now needs seven ✕ clicks to undo something the user
never asked for. The plan lists both rules and does not notice they meet.

The resolution is that *the form's own fill is not a pick*. `seasonForm.js` keeps an
`autoFilled` `WeakSet` of seat objects; `fillDefaults()` adds every seat it filled, the
picker's `onChange` deletes the seat it was called for ("whatever is in this seat now, the
user put it there"), and shrinking drops a seat that is empty **or** in that set, still
stopping at the last one the user assigned. Identity, not a flag on the player object — the
draft's players go straight into `createSeason`, and a `fromDefault: true` riding along into
the saved season would be presentation stored in game data.

The rejected alternative was stateless: treat a seat as the form's if its model *equals* what
the cycle would have put there. It needs no bookkeeping and it silently destroys the pick of a
user who deliberately chose the same model the default suggested — which is the one thing
iteration 39 exists to prevent.

A `WeakSet` rather than a `Set` so shrunk-away seats are not held alive by the view.

## The screenshots

1536×760, the real form, scrolled to the Cast card.

- **Five players.** `That is about` / a green **2** at half again the size / `episodes.` The
  eye lands on it before it reads the sentence, which is the whole of 2a. Five seats, five
  models, `5 / 5 assigned`.
- **Twelve players.** A green **4**, `12 / 12 assigned`, and Player 6 reading
  `Xiaomi: MiMo-V2.5` directly under Player 5's `Qwen: Qwen3.7 Flash` — the list starting
  again, visible without scrolling.

One thing the screenshots cost: **headless only rasterises the initial viewport**, so a shot
taken after `scrollIntoView` came back as a 5KB rectangle of pond-dark with nothing in it. The
scroll had happened — `window.scrollY` was 808 and the card's `top` was 0 — the compositor
simply had not painted there. `document.body.style.transform = translateY(-y)` shifts the
content into the viewport that *is* painted. Worth knowing the next time a screenshot of
anything below the fold comes back empty.

## Left out

- **`DEFAULT_CAST_MODELS` is still five entries, and the cycle is still positional.** Seat 6
  gets the first model because it is sixth, not because anything balanced the cast — a season
  of forty is eight of each of five models, which is a fine matchup and a completely arbitrary
  one. Nothing shuffles, and nothing would be reproducible if it did.
- **The estimate is still the only thing the count field says.** No call-count or cost
  estimate sits next to it, though `estimateCalls` exists and scales with the cast far more
  sharply than the episode count does. That is a different number and nobody asked for it.
- **`autoFilled` is view state and dies with the form.** Reopening a copy of a season built
  this way gives twelve seats that are all the user's, because by then they are — a saved
  season carries no memory of which seats the form filled, and it should not.
- **A seat cleared with the picker's ✕ (an empty `onChange`) leaves the set too**, so it is
  droppable again for the ordinary reason: it is empty. Nothing distinguishes "emptied on
  purpose" from "never filled", and nothing needs to.
- **The status line still names retired defaults in one flat list.** With cycling it could
  say which seats each one cost — "seats 3, 8 and 13" — and a cast of forty is exactly where
  that would help. The sentence is already long and the empty pickers are on screen right
  under it.
- **Nothing measures whether the green number is actually findable**, which is the thing 2a
  asked about. The tests assert the colour is `--accent` and the size is larger than the
  prose; the screenshot is the only evidence about the eye, and it is Konrad's eye that
  reported the problem.
- **`.cast-estimate-count` is `1.5em`, chosen by looking at it.** It is the one size in the
  form that is not the type scale, and there is no rule anywhere saying what a number pulled
  out of a sentence should measure.
