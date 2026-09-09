# Iteration 24 — Thinking out loud

**Points covered:** milestone 2 points 41, 42 and 49.

> **41.** Introduce display of "reasoning". For now, just show a popup whenever "who acts
> next" ends up with everyone choosing "quiet". In such case, take half of the cast at random
> (pseudo-random, reproducible on plays), and show their "because" thinking as a popup,
> enlarged message bubble, but not a bubble coming from the player. Re-use the karaoke
> feature. Just a bigger popup, containing the player graphic itself inside, so that it
> indicates as if the player talks to themselves, inside their head. Show these one by one,
> and then continue the episode. On UI — add small title to the popup saying ("Showing the
> internal thoughts of {player name} ({model short name}).")
>
> **42.** The same reasoning screen for the following scenarios: When a new phase is starting,
> and first "who acts next" is done, pick the winner as now, and show their message. But then
> (only after their message), show the "reasoning" popup with their "because" text. This will
> be interesting in many situations. Only the beginning of every phase.
>
> **49.** The "reasoning" popup will also be made in an additional way. During each scene,
> collect statistics of: how much intent (urgency) in total during the scene has every player
> reported. When the scene ends, ask the player with the highest intent, and player with the
> lowest intent a new prompt asking — "how do you feel? what do you think?". As usual, take
> one player at pseudorandom if there are ex aqueous.

## Built

```
src/world/thoughts.js     new — the whole feature's presentation half: thoughtsFor()
                          reads the log and answers with cards, pickHalf() is the
                          reproducible half-the-room, thoughtCard() is the card and
                          owns its own karaoke repaint
src/sim/engine.js         closeFloor() — the two reflections and the one line that ends
                          a floor loop; floorRounds / urgencyTotals / reflectionBands
                          exported as the arithmetic behind who gets asked
src/sim/agents.js         REFLECTION_SCHEMA + agents.reflection(), purpose 'reflection'
src/sim/logs.js           THOUGHTS_ROOM — a fifth invisible room
src/sim/session.js        estimateCalls: +2 for every phase that runs a floor loop
src/sim/fakeModel.js      an answer for player_reflection
prompts/player-reflection.md  new
src/views/day.js          the interlude playhead: state.thought beside state.word,
                          beatThoughts / currentThought, advance / stepLine / hasLine,
                          and the card on the stage instead of the bubble
assets/styles.css         .thought-layer and its parts
tests/index.html          +49 checks — the three sources, the seeded half, the card
tests/ui.html             +21 checks — the interlude played through the real day view
tests/sim.html            +11 checks — the leak test, on two whole generated days
run-tests.sh              TT_PORT, so a worktree can be tested while the main
                          checkout is the thing being served on 8777
```

Checks: **1069 → 1150**, all six pages green. One day of six players at ten actions a
phase went from **355 calls to 373**, and the estimate from 211..605 to **229..623** — +18
at both ends, which is two reflections × nine phases and nothing else.

## Three points, one object

All three put the same thing on screen: one frog, alone, saying what it was thinking. They
differ only in when the card appears and where the words come from — `because`, which every
metaprompt has produced since 2.5 and which had never once been shown, for 41 and 42; a new
call for 49. So the card was built once, the playback slot was built once, and three sources
feed them. `thoughtsFor(entries, entryId, ctx)` returns an **ordered list** of cards, and
which of the three made a card is not a distinction anything downstream has to know about.

## The card is HTML, not SVG — the plan was wrong about this

The plan said to build it as SVG appended to the scene's `<svg>`, over a translucent
full-frame rect, on the grounds that `frog()` and `speechWords()` are both in there. That is
the wrong half of the precedent. The right one is written at the top of `chart.js`: anything
drawn into the isometric SVG is scaled by the viewBox, so a card of prose would be small in
a wide room and enormous in a narrow one, and the point of this card is that it is *readable*.

So it follows the chart exactly: an HTML layer over `.stage-frame`, geometry in px, only the
type in `rem` — and the frog is an inline `<svg>` of its own with a viewBox taken from
`FROG_REACH`, `FROG_RISE` and `frogScale({build: MAX_BUILD})`, so it is the same size in
every room and the widest build in the catalogue cannot grow out of its frame. The karaoke
is genuinely re-used: `speechWords()` is still the one place the player and the box agree
how a line splits, and `wordDurations`/`beatMs` pace and hold the card with no new constant.

Two things fell out of that choice for free. The card shows the **whole** thought rather
than a two-line window, which is the standing complaint about a paused speech bubble; and it
needed no headroom at all, so `BUBBLE_HEADROOM` — the number that sets every scene's zoom —
was not touched.

## The playhead is `(cursor, beat, card)`

A card is not a beat. Nothing about it reaches the episode, a scene, a beat or a caption, so
it cannot be one. But it takes time on screen and the day carries on afterwards, so it is an
**interlude**: `state.thought` sits beside `state.word` and `state.walkT` in view state, and
`advance()` steps into the next card of the beat before it moves to the next beat.

Everything else follows from making that a real position rather than a special case:

- `stepLine(±1)` walks cards too, and stepping back lands on the *previous* beat's last card
  so the two directions are inverses. `hasLine()` had to learn about them as well, or the
  transport would grey out its own next step.
- `beatWordDurations` and `beatDuration` ask `currentThought()` first, so the karaoke and the
  hold are driven by the card's words when a card is up — the same "three places have to
  agree" rule `bubbleKind` exists for (2.29).
- `poppedBeatKey` gained the card index. A card arriving *is* the playhead moving, and
  without it the emotion pop would not replay when you stepped off a card back onto its line.
- The log panel is deliberately **not** scrolled for a card: the row it belongs to is already
  the highlighted one, so `followLog` stays where it was.
- `play()` and `goToScene()` reset it to null. Coming back to a paused day on card two of
  three is a stranger place to start than the line.

`tests/ui.html` proves the trap that has now caught four animations rather than asserting the
intent: it plays into a card, clicks an invisible log row (which expands a payload and
rebuilds the whole stage without moving the playhead), and checks the card is still there
with the highlight on the same word and `is-settled` on its entrance.

## 2.41 needed a line to hang on, and that line has a cost

An all-quiet round is what *ends* a phase, and it lives in `the-floor`, which is never on
camera. There was no beat to hang the cards on. Looking forward from the last visible line
was rejected for the reason 2.36 wrote down: while a day is generating, the player is handed
each line as it arrives, so a card that had to look ahead would sometimes simply not appear.

So the floor loop ends with a visible line. Half of that already existed — the loop has
always written "Nobody has anything they want to say, and the moment passes." when a round
came back empty. `closeFloor()` now writes it for **both** ways a loop can end, carrying
`detail: {floorEnd, quiet}`, because 49 needs a beat at the end of every phase and not only
the quiet ones. The other wording is "The talk here runs itself out, and the hour moves on."

**The cost, stated plainly: one extra nameless line per phase now enters every player's log**
and therefore every later prompt — nine short lines a day. That is the price of never looking
forward. It is true (the room did stop talking), it names nobody, and the leak test asserts
both.

The other thing that moved for it: the quiet line used to be appended inside the loop and is
now appended after the reflections, because **the order is load-bearing** — the marker looks
backwards and must see them.

## Reproducible, without a new PRNG

The plan said there is no seeded generator in the codebase and to add a `mulberry32`. There
is one: `seededShuffle(items, seed)` and `hashSeed(text)` in `intent.js`, which the floor's
own tie-breaks have used since 2.5. Both `pickHalf` (seeded from the round's **entry id**)
and `reflectionBands`' tie-break (seeded from the phase id and day number) use those. A
second generator would have been a second thing to keep deterministic, and the ids are
stable across a reload, a rewind and a day reopened tomorrow.

`urgencyTotals` is read back off the `the-floor` entries rather than accumulated in a
variable, for the same reason: a phase resumed from a mid-phase checkpoint then totals
everything it has ever asked instead of only the rounds this run happened to make.

## 49 is a new kind of secret, so it got a new room

`because` was already safe by construction — `the-floor` has an empty audience. A
*reflection* is generated content, and two players' unedited thoughts about each other are
the most poisonous thing that could reach a prompt in this codebase. It goes into
`the-thoughts`, registered in `INVISIBLE_ROOMS`, which is what gives every entry in it an
empty audience; `formatForPrompt` reads the entries a player was *present for*, so it cannot
be reached from a prompt or a personal log at all.

`tests/sim.html` proves that rather than arguing it. The sentinel harness's wrapper now
stamps `THOUGHT_CANARY` into the `because` of every metaprompt answer and the `thoughts` of
every reflection as they come back from the model, and two whole days are then searched for
it: not in any of the 365 prompts sent, not in any player's personal log, not in any entry a
room can see, not in a scene the editor kept, not in anybody's notes. It also checks the
canary was really produced, so the block cannot pass vacuously.

A failed reflection is skipped, not fatal — the day has never stopped for a decoration — but
an `AbortError` is rethrown, because that is the user pressing Stop.

## Two things the screenshot decided

Both were invisible in the DOM and obvious at 1536×760, which is the whole argument for
CLAUDE.md's screenshot rule.

- **The floor chart gives way to a card.** Left in, it showed through the veil at full
  strength and the card cut across its rows, which reads as a rendering fault rather than as
  two overlays. The round is on screen for every *line* it produced; a card is an interlude
  between them, so nothing is lost.
- **The frog started at 104px and read as a decoration beside the text.** At 148px it reads
  as the person thinking, which is the entire point of putting it in the box.

The third thing the card gained is a **face**: `REFLECTION_SCHEMA` asks for an emotion, and
`thoughtCard` draws it with the stage's own `emotionFace()` in the bottom-right corner. It is
the cheapest possible answer to "ceremonies have no faces", and it is only ever on a
reflection card — a `because` has no emotion field to carry one.

## Left out

- **A scripted day never goes quiet, so 2.41's own trigger is not exercised end to end.**
  `INTENT_URGENCIES` is a cycle with one zero in eight, so a whole round of stand-in answers
  cannot come back empty — which was true before this iteration too, and is why the quiet
  branch of the *engine* is only asserted as "every closing line says how it ended". The
  branch itself is exercised against hand-built logs in `tests/index.html` and through the
  real day view in `tests/ui.html`. Adding a second zero to the cycle would change every
  call count in the suite to test one predicate.
- **Nine phases of cards is a lot of screen time.** A quiet phase with a cast of six plays
  three `because` cards and two reflections, each read out word by word — roughly a minute
  on top of the phase. There is no "skip thoughts" preference, because that is a decision for
  the owner rather than for this iteration; the karaoke speed slider already scales all of it.
- **The half is half of the frogs who wrote themselves something.** A row with an empty
  `because` makes no card, so it is excluded before the half is taken rather than after —
  otherwise "half the cast" would sometimes be one card and sometimes three for no visible
  reason. Every real answer has one: it is a required field.
- **The 49 totals are per phase, not per room.** One closing line is written per phase, in
  `rooms[0]`, and the pair asked are the loudest and quietest of the *whole* phase. In the
  boats — the one multi-room phase — that can put a frog from boat three on a card shown over
  boat one. 2.41's cards *are* narrowed to the room, the way the chart is.
- **A card is view state, so a reload loses which one was up.** The same trade-off as the
  choosing's walk (2.36): putting it on the day would be storing presentation in the episode.
- **The card can cover the caption.** It is centred in the frame and a four-line reflection
  reaches down over the bottom-left corner. Nothing is lost — the caption says where and
  when, and both are unchanged while a card is up — but they do overlap.
- **An editor can cut the line the cards hang on.** Exactly as with the choosing's walk: with
  no editor (the default) `uncutCut` keeps every visible beat, but a season with one hands the
  phase to a model that may drop that `system` line, and 41 and 49 then never play in it.
