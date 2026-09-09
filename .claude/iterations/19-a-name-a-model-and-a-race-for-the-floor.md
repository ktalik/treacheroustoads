# Iteration 19 — A name, a model, and a race for the floor

**Points covered:** milestone 2 points 32 and 33.

- **32** — "At the top of each message bubble, show the name of the player (colored), but
  also model name in parentheses and bold (shortened model name). Remember that the model
  names are secret to all players (prompt-wise)."
- **33** — "Display intent 'voting' as an animated chart each time, on the video player, and
  animate the effect of who won the 'voting'. Show small font names and same colors of the
  players, on the chart you'll use."

Point 33 was read as **both** votes the game holds, on the owner's confirmation: the floor's
urgency round (2.5), which decides who talks next, and the Round Table ballot, which decides
who leaves. They are the same picture — who wanted this, and how much — so they are one
module and one visual language.

## Built

```
src/world/chart.js        new — chartFor / floorChartData / ballotChartData / chartPanel / barPct
src/sim/engine.js         the floor's round recorded as structured rows beside its sentence
src/openrouter.js         shortModelName(), MAX_SHORT_MODEL
src/world/iso.js          BUBBLE_PAD_Y / BUBBLE_HEADER_H / BUBBLE_HEADER_GAP; the header row
                          in speechBubble(); BUBBLE_HEADROOM rewritten as arithmetic on them
src/views/day.js          modelOf(), seatColorOf(), chartedKey, the chart on the stage frame,
                          the speaker passed into the bubble
assets/styles.css         .iso-bubble-header/-speaker/-model; the whole .stage-chart block
tests/index.html          +106 checks   tests/ui.html +35   tests/sim.html +11   tests/game.html +8
```

## Point 33 — how the floor's round reaches the screen without ever reaching a player

This is the decision worth writing down, because the floor's record is the one thing in the
game **no player may ever read** — CLAUDE.md and PROJECT.md 2.5 both say so, and it is the
only thing that explains why a phase went the way it did.

The chart is **derived, never stored**. Nothing about it exists in the episode, in a scene,
in a beat or in any entry a player can see. `chartFor(entries, entryId, ctx)` is a pure
lookup: give it the day log and the id of the beat on screen, and it returns plain data —
labels, values, colours — or null. `chartPanel(data)` turns that into a node. The view calls
both at render time and throws the result away.

Three properties fall out of that, all of them free:

- **It cannot leak.** The floor's record lives in the invisible `the-floor` room, which
  `logs.js` gives an empty audience by construction, and `formatForPrompt` only ever reads
  `entry.text` — never `detail`. So the structured data added to that entry is unreachable
  from a prompt or a personal log without a new code path being written to reach it.
  `tests/sim.html` asserts the record still has no audience and that no personal log
  contains one.
- **It survives save and reload.** The same rule as item state (`itemsUpTo` in `day.js`):
  reconstructed from the log at the playhead, not from session memory. A day generated
  yesterday, reloaded from disk, draws both charts again.
- **The editor changes nothing.** Invisible rooms never reach the cut either way, so the
  floor's record is not something the editor can keep or drop. What an editor *can* drop is
  the visible lines a round produced — and if it drops all of them, the round is simply
  never on screen, which is the correct outcome: the chart explains a line the audience is
  watching, and there is no line.

The one thing this had to add to `engine.js` is **structured rows beside the sentence**. The
round was already logged, but as formatted strings (`"Hazel 84 speak — because…"`). A chart
cannot be drawn from that, and re-parsing it would be a lie waiting to happen. `detail.floor`
now carries `{playerId, roomId, urgency, intent, act, because, won, canTalk, interjecting}`
per player, and the text is untouched — the log panel still prints exactly what it printed.

### Continuous, not an interstitial

The first cut hung the chart on the single beat that won the floor. The owner asked for it
**shown continuously** instead, so it is now a lookup of *state at a point in the log*: the
most recent round in this beat's phase, narrowed to this beat's room, up whether the winner
is talking, Molly is talking, or nobody is. It changes when the round changes. The ballot
half works the same way — once the first paper is read out the tally is up for the rest of
the ceremony, not only on the vote beats.

Two guards make "continuous" behave:

- **A round never crosses a phase boundary.** A new phase opens with no chart until its own
  first round is decided. Without that, the Round Table's discussion round would hang around
  behind the ceremony that follows it.
- **One room per chart.** A phase running in five boats asked all five boats at once; the
  camera is only ever in one of them.

### The empty round is charted like any other

The round where nobody wants the floor is what *ends a phase* — the anti-babbling mechanism,
not an edge case — and it is the only thing that explains why a phase stopped. Everyone
present keeps their row, at zero, marked `is-quiet`, with the word **quiet** where the number
would be, and the note says "Nobody wants the floor, and the moment passes." A row of zeroes
with nothing else on it would read as a chart that failed to load; a row of zeroes with a
sentence under it reads as the point.

### The ballot accumulates

`ceremonies.js` already writes every revealed vote as a `kind: 'say'` entry with
`detail: {vote: true, targetId}` in reveal order, and the closing entry carries
`detail: {tally}` (plus `tie` when Molly had to settle one). Verified against a real
generated day-2 log in `tests/game.html` before anything was built on it. So the tally
accumulates as the reveal plays, a bar at a time.

Two choices inside that:

- **Bars keep first-named order, not rank order.** A bar that jumps rows as the reveal goes
  on is much harder to follow than one that simply grows.
- **Nobody gets a bar before the room has heard their name.** The whole day's log is
  in memory during playback, so filtering to entries at or before the playhead is what stops
  the chart spoiling a vote that has not been read out yet.

### Where it sits, and why not where it sat first

Bottom-right of the stage frame. It started top-right, and the screenshot of Molly announcing
the vote showed exactly why that was wrong: a speech bubble is always drawn **above** its
frog, the cast stands in the middle of the floor, so the top third of the frame belongs to
the bubbles and anybody speaking from the right of the room runs straight into the panel. The
bottom-right corner is empty in every room for the same reason the caption uses the
bottom-left one — the floor is a centred diamond. Absolutely positioned, so on a fixed-height
page it can never move the stage; `tests/ui.html` asserts the frame is exactly as tall with a
chart as without.

`line-height: 1.3` on a row rather than the body's 1.6 is not cosmetic: eight or nine frogs
in one room is a legal cast, and at the inherited leading the panel grew tall enough to climb
back up into the bubbles it was moved down here to avoid.

### The animation plays once per *round*, not once per render

Same bug as the emotion pop (2.21), one level out. The stage is rebuilt on every render and
the wait ticker renders once a second while generating, so an unguarded animation loops for
ever. But the chart is continuous, so keying it on the beat would replay the bars on every
line of the round. `chartedKey` in the view holds the chart's own key —
`floor:<roundId>:<room>` or `ballot:<lastBallotId>:<closingId>` — and `is-settled` turns the
animation off on any render where it has not changed. The bars rise when a round is decided;
the winner's row is picked out on a delay, *after* they have finished rising, because the
point of the chart is that you watch the race and then see who took it.

## Point 32 — a header that did not zoom the stage out

The bubble's height feeds `BUBBLE_HEADROOM`, and `BUBBLE_HEADROOM` sets **every scene's
zoom**. So a caption at the top of the box is not a free decoration.

The header is a row **inside** the box, not a caption riding above it. Above would have cost
the same headroom and read as a separate object; inside is what the spec asks for ("at the
top of each message bubble") and it takes the box's own dark background, so it stays legible
over a lit scene.

The cost was paid down rather than simply added:

| | before | after |
|---|---|---|
| vertical padding | 13 | **9** |
| header row | — | 15 |
| gap under the header | — | 6 |
| **`BUBBLE_HEADROOM`** | **132** | **145** |

Thirteen units, not the ~40 a whole extra line plus margin would have been. Two screenshots
at 1536×760, before and after, are indistinguishable: in most rooms the tallest wall binds
`minY`, not the headroom, and where the headroom does bind the change is about 3% of the
frame height. `BUBBLE_HEADROOM` is now written as arithmetic on the three constants rather
than as a literal, so they cannot drift apart, and `tests/index.html` asserts that a two-line
bubble with a header lands exactly on it.

Four things the header had to be careful about:

- **It is outside `lineGroup`.** `bubble.update(word)` redraws only that group, five times a
  second while the karaoke runs; a header inside it would be torn down and rebuilt on every
  word. The test asserts the header node is the same object after `update()`.
- **It is measured into the box width.** `width` takes a maximum over the speech and the
  header, because a name plus a model is easily the longest line in the box on a short line
  of speech, and it would otherwise overflow its own bubble.
- **The gap is its own constant.** With the two rows flush, only the four pixels between a
  descender and a cap separated the title from the message, and the header read as the first
  line of what was said. `BUBBLE_HEADER_GAP` is the thing that gets tuned.
- **The emotion badge is untouched.** It rides the bubble's *bottom*-left corner and is
  shifted right by `emotionLabelWidth()`; the header is at the top. Checked with and without
  a face, on `say`, `host` and `act` bubbles — the act variant (2.29) gets a header too, and
  the dotted box and chevrons compose with it unchanged.

**The model is set in capitals** — `text-transform: uppercase`, so `claude-haiku-4.5` reads
as `CLAUDE-HAIKU-4.5`. That is a typographic treatment of the id; title-casing it would make
it a *different string* from the thing it names. Capitals are much wider, so
`HEADER_BOLD_CHAR_W` was re-measured in the same edit: `(claude-haiku-4.5)` goes from 6.83 to
7.87 units a character, and the widest realistic id measured 9.08, against the 9.9 the
constant reserves. `tests/ui.html` measures the *rendered* header with
`getComputedTextLength()` against the *rendered* box, which is the check that actually keeps
the CSS and the constants honest.

### `shortModelName()`

Pure and exported from `openrouter.js`, so the shortening is checked as a string function
rather than by looking at a bubble. Three cuts, each removing something nobody says out loud:
the routing suffix (`:free`, `:nitro`, `:batch`), the vendor prefix, and a trailing build
date. The vendor's echo of itself is deliberately **kept** — `deepseek/deepseek-v4-flash`
must not become `v4-flash`, which names nothing. Capped at 18 characters, chosen against the
owner's real line-up rather than as a round number: all five fit uncut.

```
anthropic/claude-haiku-4.5       -> claude-haiku-4.5
openai/gpt-5.6-luna              -> gpt-5.6-luna
z-ai/glm-5.3-flash               -> glm-5.3-flash
deepseek/deepseek-v4-flash-0731  -> deepseek-v4-flash
xiaomi/mimo-v2.5                 -> mimo-v2.5
```

## The secrecy half of point 32 — proved, not assumed

"Remember that the model names are secret to all players (prompt-wise)." Putting a model on
screen is presentation; letting it into a prompt would be a live information leak — a Toad
who knows which seat is a cheap model plays a different game.

**No leak was found, and there is now a test that would catch one.** `tests/sim.html` runs
two whole days with a season whose model ids all contain a sentinel token
(`zqxleakcanary-vendor/zqxleakcanary-cast-N`), wrapping the model function so that every
`{messages, schema, who}` the simulation would send over the wire is captured. Every LLM call
in the codebase goes through `agents.call()`, so that wrapper sees *everything*: the prompt
bodies, the schemas, the roster and candidate lines, `formatForPrompt`, the metaprompt,
Molly's briefs and the editor's batch. Two days rather than one, so the day-1-only calls
(introductions, the choosing) and the day-2-only ones (the vote, the exit statement) are both
exercised — the run covers all eleven purposes and the test asserts so, and asserts that
every call really did run on a sentinel model, because otherwise the whole block could pass
vacuously.

It then asserts the sentinel appears in no prompt, in no player's personal log, in no private
note, and nowhere in either day's entries **except** the debug `call-log`, which is where the
model belongs and which no player can read.

## Left out

- **The chart shares the frame with the speech bubble.** That is what the owner asked for
  ("for now"), and at the owner's viewport the two are cleanly separated — bubbles live in
  the upper middle, the chart in the lower right. The residual risk is a very large cast: at
  the `MAX_CHART_ROWS` ceiling of nine the panel is about 300px tall, which starts to reach
  back into the bubble band. Tightened leading buys most of that back; a cast that big would
  want a two-column chart or a smaller row.
- **A round of six still looks like one long wait, but a shorter one.** The chart does not
  fix the gap CLAUDE.md names — nothing reaches the screen *while* the metaprompt round is
  outstanding, because that is one `Promise.all`. What it does is pay the wait off: the
  moment the round lands, the screen shows what all six of them wanted and why the winner
  won, instead of one line with no context. The dead time is unchanged; what follows it is
  worth much more.
- **No timing rule of any kind.** A version of this was briefly specified where the chart
  held the screen for four adjustable seconds and blocked the line behind it. That was
  withdrawn in favour of "continuous", and no part of it is in the code — there is no chart
  duration, no setting, and no coupling to the karaoke speed.
- **The Toads Meeting is not charted.** Their picks are logged as plain speech with no
  `detail.vote`, so there is nothing to accumulate. It is also a sealed decision the room
  never hears, which is a different kind of thing from a vote read out loud.
- **`chartFor` walks the whole log per call.** It is called a handful of times per render on
  a list of a few hundred, which does not register. If a day ever gets long enough to matter,
  memoising per entry id is the obvious lever.
