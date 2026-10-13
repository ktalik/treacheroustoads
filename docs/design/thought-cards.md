# Inner-thought cards

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 1001-1314). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### A frog thinks out loud, on a card (2.42, 2.49 — three a loop since 5.10)

`src/world/thoughts.js` is the third module in the `chart.js` / `choosing.js` shape — pure,
derived, and reading a room no player can see. `thoughtsFor(entries, entryId, ctx)` returns
an **ordered list** of cards for a beat (`[]` for almost every beat in the day) and
`thoughtCard(card, {word, animate})` returns a node with its own `update(word)`. **Two**
sources feed the same object, and nothing downstream knows which:

- **2.42, as 5.10 leaves it** — the first round of the loop that gave somebody the floor to
  **speak**: one card after that one player's line, holding their `because`. Only their
  *first* appearance since that round, or it would fire on every later line of a frog who
  happened to open the phase.
- **2.49** — the loudest and the quietest of that loop, asked "how do you feel, what do you
  think?" and answered into `the-thoughts`.

**Three cards a floor loop, and 5.10 is the whole of that number.** Konrad watched a
ten-player competition put **six** boxes on screen and the point is a *reduction*: it lists
what survives, and two things are not on the list.

- **2.41's half-the-room is deleted**, and `pickHalf` with it — a quiet round is now worth
  nothing on its own, only the two reflections the engine wrote before the closing line. Do
  not reintroduce it without a point that asks for it.
- **`won` is not who won the floor.** `chooseFloor` pushes *every* non-speaker into the
  winners — three frogs can haul on the same rope, which is the point of that rule — so
  testing `row.won` gave a card to everybody who moved, handled something or pulled a face,
  four of them in Konrad's round and one of them an `idle` frog explaining why it wanted a
  floor it never used. `tookTheFloor` wants `won && canTalk`, highest urgency, and on an
  **exact** tie — the one case that legitimately puts two voices in a room, where urgency
  cannot separate them by definition — the one who was **not** interrupting.
- **The unit is the floor loop, not the phase**, because since 5.9 those differ: the arrival
  runs one leg per boat and `closeFloor` writes a closing line at the end of each.
  `legStart` walks back to the previous `detail.floorEnd` of the same phase and bounds both
  sources; nothing new is recorded for it, because 5.9 already put the boundary on the log.
  Unbounded, boat two replayed boat one's reflections underneath its own — **four** asked
  cards on one beat, since a reflection carries no room of its own.
- **The opening winner is picked across the round, not per room.** A leg can hold two rooms
  (the morning chats span the hall and the quiet corner), and per-room would make "three a
  loop" true of one room while the phase quietly showed four. Across the round, such a leg
  opens on exactly one card, in whichever room the loudest voice was in.
- **`detail.floorEnd` and `detail.quiet` stay on the log.** The closing line is a real beat
  that 2.49's cards hang on and that `chart.js` reads the round behind; what 5.10 changed is
  only what the viewer is shown on it.
- **It needs no regeneration.** A card is a lookup over `detail.floor` (since 2.33),
  `because` (since 2.5) and `the-thoughts` (since 2.49), so a day already on disk plays three
  cards a loop on the next reload — the opposite standing position from a marker written at
  generation time.

**The room is not what decides that something is a card** (2.50). `the-thoughts` says *who may
read this*, and 2.50's "how do you feel, with Molly passing?" answers that the same way while
being explicitly not a card — only a face over a frog's head. So `detail.thought.kind` says
which sort it is and `CARD_KINDS` is the positive list of the kinds `askedCards` builds from:
an unknown kind gets no card rather than needing to be excluded, and an entry with no `kind`
is a reflection, which is all the room used to hold.

**It is HTML over the stage, not SVG inside it** — the same decision `chart.js` made and for
the same reason: the viewBox would make a card of prose tiny in a wide room. Only the frog is
SVG, in a viewBox of its own taken from `FROG_REACH`, `FROG_RISE` and
`frogScale({build: MAX_BUILD})`, so it is the same size in every room. It costs no headroom,
so `BUBBLE_HEADROOM` — the number that sets every scene's zoom — was not touched.

The karaoke is genuinely re-used: `speechWords()` still splits the line, `wordDurations` and
`beatMs` pace and hold it, and no new pacing constant exists. **The card owns its own
repaint**, like the bubble, and the ticker looks for `.thought-layer` first — a card is up
*instead* of the bubble, never beside it.

**The card is as large as the frame allows, and that means wide** (4.7). `.thought-card` is
`min(860px, 92%)`, up from `min(660px, 80%)` — and it was the *percentage* that bound, so
raising the pixel cap alone would have done nothing. It grew sideways because at the owner's
1536 × 718 the stage frame is about 330px and the card is already at its own
`max-height: calc(100% - 32px)`: the **frog column** sets the height (148px of drawing plus
4.9's identity row), not the text, so the text window has room it was not using and the card
has none at all. The type went 1.05 → 1.15rem with it.

**A card is held longer than a line of the same words** (4.7): `cardMs()` is `beatMs()` plus
`CARD_TAIL_MS / speed`. A card is an interlude and the viewer has just been shown the inside
of somebody's head; the beat's own 900ms tail is tuned for a line with the next one already
coming. Divided by the playback speed like every other duration in the player — **never a
fixed wait** — and pure and exported so the pacing is checked as arithmetic. `beatRemainingMs`
uses it too: a card resumed part-way still owes its pause at the end.

**And it scrolls, by 2.8's rule** (section 3, bug 2). `.thought-text` is a 215px window over
the thought — exactly five line boxes, and it wants to stay a whole number of them because
`lineScroll` snaps `scrollTop` to them — and for three iterations nothing scrolled it, so a long
thought was lit word by word past the bottom edge where nobody could see it. `lineScroll()`
is the arithmetic (pure, five numbers in, a `scrollTop` out) and `followWord()` the one
layout read that applies it; `paint` ends by calling it, so the window follows the highlight.
Five things it rests on:

- **Derived from the lit word, never remembered.** The card is a *fresh node* on every
  render, so there was never anywhere to keep an offset. Same argument as `state.word` living
  in the view.
- **`offsetTop`, never `getBoundingClientRect`.** A rect is in *screen* pixels and
  `scrollTop`/`clientHeight`/`scrollHeight` are in *layout* pixels, and `.thought-card`
  animates `thought-in` from `scale(.94)` — so for the first 320ms of every card the mixed
  arithmetic is wrong by exactly that factor and the window scrolled a line late. That is
  also why `.thought-text` is `position: relative`: unpositioned, a word's `offsetParent` is
  `.thought-card` and every offset is taken from the wrong box.
- **`render()` has to ask again after mounting.** Every render builds the card off-document,
  where `clientHeight` is 0 and there is nothing to measure, so `node.follow()` exists and
  `followThought()` sits at the tail of `render()` beside `restoreDetailScroll()` — the same
  shape and the same reason, one level down. Without it a *paused* card that a wait-ticker
  frame rebuilt came up at line one of a thought lit six lines down.
- **A thought that fits never moves.** `scrollHeight <= clientHeight` returns 0. Most
  thoughts are two lines and a jump on one of those is worse than the bug.
- **`paint` emptying the box does *not* reset `scrollTop`**, which is worth knowing because it
  looks as though it must. It empties and refills in one synchronous block with no layout read
  between, and Blink clamps lazily — force a layout mid-rebuild and the offset does collapse.
  The hazard is real; the code never reaches it.

**The highlight is italic, because everything in the box is** (4.10). `.thought-word.is-now`
carried `font-style: normal`, so the lit word stood upright in a paragraph of italics and
read as a different voice rather than as the same sentence being read out. 2.17 survives it
untouched — the word is still white, and still never tinted with the seat colour; only the
slant changed. And since 4.8 the weight is set once on `.thought-text` rather than on the
lit word, so **colour is now the whole of the highlight** in both boxes.

**The card says whose head it is, under the frog** (4.9). The title line at the top already
says it in a sentence, but the frog is where a viewer's eye is: `.thought-who` is the name in
the seat's own colour with `card.model` in bold capitals under it — the same two parts as the
bubble's tab, so the two boxes that hold text agree. `card.model` arrives **already
shortened** (`modelOf` in `day.js` runs it through `shortModelName`), so this must not
shorten it again. One thing it broke: the two thought-trail dots were absolutely positioned
against `.thought-frog`, and a name row makes that column both taller and — a long model id
is wider than 148px of frog — wider, so the dots drifted up and right off the head. They live
in `.thought-frog-art` now, which is the drawing's own box. Seen in a screenshot, which is
the only way it shows.

**The card says which team, and the moment is what makes that hard** (5.12). A chip above the
frog's head: green ground for Frogs, red for Toads, black text, the **words** on it because
red and green alone are no distinction to a viewer who cannot tell them apart. `TEAM_COLORS`
and `TEAM_INK` are in `palette.js` **outside** the player palette — the third pair after
`ROBE_COLOR` and `SPOTLIGHT_COLOR`, for the third time on the same argument: a seat colour is
what says *who* somebody is, so what says *what* they are comes from somewhere else. Chosen
so black is legible on each (5.0:1 and 4.8:1), so neither shouts louder than the other (their
luminances are within 5%, which a pair picked by eye never is, because a saturated red is much
darker than a saturated green), and so neither is anybody's seat.

**`season.players[n].role` is the wrong answer that looks right.** It is *current* state, so a
card from day 1's morning rewatched today would carry a team the player did not have at that
beat. `roleAt(entries, entryId, playerId, {roleBefore})` takes the **moment** off the log
always, and the **answer** off the log where the log has it:

- `mollys-mind` carries `detail.toads` (the whole list, written the instant Molly's pick
  settles) and one `detail.touched` per shoulder. Either is read; the first has been written
  since the initial commit, so every day 1 on disk has one.
- Both sit **inside** 2.36's eyes-shut window, so a role read from them is withheld until
  `detail.eyes: 'open'`. That is what the point's "only when already after the Round Table"
  asks for — once the choosing has happened at all, not once *today's* Round Table is over.
- A day whose log holds no choosing is either a day 1 that has not reached the evening (null,
  which is the whole point) or a later day, where it is simply not in this file. Only the
  caller can tell those apart, so `day.js`'s `roleBeforeToday` supplies it **and only when
  `day.number > 1`**. From day 2 the season's record is exact rather than merely current,
  because nothing after the choosing ever changes a role.

**It must not colour the frog**, which is 1.4: the badge is a separate object beside the head,
like 2.18's emotion, and `tests/index.html` renders the card with each role and with none and
asserts all three `.iso-frog` drawings are byte-identical. **And it must not widen what a
player can read**: `tests/sim.html` generates two days and asserts every entry `roleAt` can
read a role out of is invisible with an empty audience, that no personal log and no kept beat
carries either field, and that day 2 holds no choosing at all — which is why the fallback
exists there and is forbidden on day 1.

The chip is **20px** and deliberately the smallest thing that holds two words: the frog column
already sets the card's height (4.7) and the card is within a few pixels of its own
`max-height` at the owner's viewport. `tests/ui.html` measures it and asserts the card still
fits its frame.

**A title is runs, not a sentence, and the band is one of them** (section 10 point 2).
`innerTitle` and `askedTitle` return a list of `{text, strong?}`; `titleRuns` is the one
normaliser and `titleText` the one joiner. 6.2a's `estimateNote` is the precedent and its
reasoning transfers whole — building markup into the string puts HTML where a `textContent`
reads it, and matching the band back out of the finished sentence is a regex over your own
prose. A **list** rather than named slots, so a later title wanting two emphasised runs
needs no new shape; a plain run is a bare text node, so the 2.42 card draws exactly the
markup it always did. Anything that wants the words goes through `titleText` — four test
pages did, and one of them (`tests/sim.html`, inside 5.10's per-leg tally) threw at check
245 and reported as `CUT OFF` rather than `FAIL`.

**"Bold and white" is `var(--text)`, and "bigger" is `.8rem` with `line-height: 1.2`** —
both settled by precedent and measurement rather than taste.

- **The colour is 5.7's**, which gave the ballot's own title full-strength text for the same
  reason. Not `#fff`: that literal belongs to the karaoke's lit word (2.17), one rung of a
  three-way ladder meaning "this word, now". `--text-muted` is untouched, which is 5.11 —
  the muted remainder is what makes the band stand out, and darkening every caption in the
  app to emphasise two words is the trade that point forbids.
- **The size is bounded by the wrap, not by the height.** The card is `min(860px, 92%)` and
  its padding leaves the title **812px** of measure; the longest line the game produces
  measures 618.1px at the old .66rem, **768.9px at .8rem** with the band bold, and
  **817.0px at .85rem**, which wraps. So .8rem is the ceiling, and the *emphasis* is what
  decides it — at .85rem the plain sentence fits and the bold one does not. Two lines is
  what 4.7's wider card was bought to stop.
- **And the 21% of size is funded out of the leading.** This rule carried no `line-height`
  of its own, so it inherited the body's 1.6 — ten pixels a single uppercase label cannot
  use, exactly what `.stage-chart-title` gave up for 5.7. At 1.2 the line box goes
  25.5px → **24.0px**, so the title is a fifth larger and the card is 1.5px *shorter*.
  **There is nothing left to pay with**: .85rem wraps and the leading is now spent, so a
  further increase has to come out of the text window, the frog column or the card's cap.
- **Measure at 1030 × 330, not on `tests/ui.html`'s own frame.** That page mounts the day
  view outside the fixed-height player shell, so its frame is **670px** and its "the card
  fits its frame" checks have far more room than the owner does. The new block builds a
  probe at the owner's real geometry; everything measured about this card belongs there.
- **The card is over its own cap and was before this** (4.7's note, one step worse for 4.9's
  identity row and 5.12's chip). A long reflection with a face wants **315px** inside a
  `max-height` of 298, so the emotion badge is drawn about 17px below the card's bottom
  border. It was 317px before; this iteration made it 2px better, not worse.

**And it marks a name it mentions, in that player's colour** (section 12 point 1). 8.2's chip
framed `→ Corvin:`, which is a **structured field** — `entry.toId` — so the run of text was
known before it was drawn. A thought has no addressee, so "the player name is outlined" here
can only mean **finding cast names inside free prose**, which is a mechanism this codebase did
not have. `mentionsOf(words, cast)` is it, over the split `speechWords` already made for the
karaoke, so there is no second split to drift from the first.

- **The marking may not change a word's box, and that is the whole of the design.** The card's
  window is 215px of exactly five line boxes and its scroll is `offsetTop` arithmetic (section
  3 bug 2), so anything that moved a word would change which line it lands on and the window
  would follow the wrong one. So the chip is an **`outline`** — drawn outside the box, no part
  in layout, and Chrome follows `border-radius` with it — plus `padding: 0 .18em` **cancelled
  by `margin: 0 -.18em`**, because on an inline box both contribute to the advance width and
  so sum to nothing. A `border` of any width pushes every word after it along.
  **Measured, not argued**: `tests/ui.html` renders the same thought with and without a cast
  in a real 1030 × 330 frame and asserts every `offsetTop` is identical, the line count is
  identical and `followWord` scrolls to the same pixel. One unmarked word drifts sideways by
  1px, which the check allows as a rounding unit.
- **The chip is nested inside the karaoke's span, round the name alone.** `splitToken` returns
  `{before, name, after}`, so `Fennel's` is a chip on `Fennel` with the `'s` outside it and
  `"Reed,` a chip on `Reed` — and there is still exactly **one `.thought-word` per token**,
  which is what `state.word`, `is-now` and `followWord` all count.
- **Three matching rules, each a hazard.** *Whole tokens only*, so `Reed` inside `Reedling`
  cannot match and the longest-match question disappears rather than being answered.
  *Case-sensitively, against the name as chosen*, because players pick their own names and
  "a sage remark" must not light up for somebody called Sage — the names this game produces
  are capitalised proper nouns and ordinary use is not. *A multi-token name never matches*,
  which is exactly `nameOf`'s `Player 3` placeholder; the alternative, matching across spans,
  would put the marking's box across a line break.
- **It sets no `color`.** 2.17's white lit word, 5.11's ladder of said / being said / not yet
  said and 4.10's italic all live on the text; the chip is a channel behind it, exactly as 8.2
  decided for the bubble. A word wearing a seat colour is a word the reader cannot tell has
  been said. It does not dim with the sentence either — it is pointing at a name rather than
  reading one out.
- **The cast is an option on `thoughtCard`, not a field on the card.** A card carries the
  seat, the seat's colour and — with the argument made in writing — the team (5.12), and
  `tests/index.html` pins that key list exactly so a fourth thing cannot drift onto it. The
  cast is a rendering input, in the same register as `animate`; `mentionableCast()` in
  `day.js` builds it from the **season**, not from `stageCast`, because a thought can name
  somebody who is not in the room or who left yesterday. Molly is on it (`seatColorOf` already
  answers `HOST_COLOR` for her) and `player.removed` is deliberately not filtered, which is
  `roleAt`'s trap one field over.
- **`withAlpha` is in `palette.js`**, because every colour in this game comes out of that file
  and that is what makes "a six-digit hex" a fact about the input rather than a hope. An SVG
  chip needed nothing like it — `fill-opacity` is a separate attribute, which is what 8.2
  used; HTML has no such split. Anything it cannot read becomes `transparent`, **never the
  colour itself**: an opaque wash would hide the word the wash exists to point at, and the
  outline still marks the name.

**A reflection wears a face.** `REFLECTION_SCHEMA` asks for an emotion and the card draws it
with the stage's own `emotionFace()`, bottom-right. It is the one private moment in this game
that has one (see "Ceremonies have no faces"); a `because` has no emotion field, so those
cards have no badge.

**The floor chart gives way while a card is up.** Behind the veil it showed through at full
strength and the card cut across its rows — visible only in a screenshot. The round is on
screen for every *line* it produced; a card is an interlude between them.

### A card is a position of the playhead (2.41)

The playhead is `(cursor, beat, card)`. `state.thought` sits beside `state.word` and
`state.walkT` in view state — a card is derived from the log every time and nothing about it
reaches the episode, a scene, a beat or a caption, so it cannot be a beat. Five things this
rests on:

- **`advance()` steps into the beat's next card before moving to the next beat**, which is
  what "show these one by one, and then continue the episode" means.
- **`stepLine(±1)` walks cards too**, and stepping back lands on the previous beat's *last*
  card so the two directions are inverses; `hasLine()` counts them, or the transport greys
  out its own next step.
- **`beatWordDurations` and `beatDuration` ask `currentThought()` first.** Same rule as
  `bubbleKind` (2.29): the bubble, the karaoke and the hold have to agree, or a line goes out
  fully lit and vanishes in `MIN_BEAT_MS`.
- **`poppedBeatKey` carries the card index.** A card arriving *is* the playhead moving.
- **The log panel is not scrolled for a card.** The row it belongs to is already highlighted.
  `goToScene()` resets it to null.
- **`advance()` clears it only where it really moves on**, which is the fix for the card
  that kept popping up (section 3, bug 6). It used to clear it the moment the last card had
  played, before finding out whether there *was* a next beat — so both of the "caught up
  with generation" retries came back to a null `thought` and stepped into card 0 again. It
  is now reset beside `state.word = 0`, on the one path that lands on another beat; the
  two retries and the end-of-episode stop leave the playhead exactly where it was. One
  visible consequence beyond the bug: playback that runs out of episode now stops **on** the
  card it was showing rather than dropping it and putting the line back underneath.
- **`play()` clears neither the card nor the word** (section 3, bug 3). It used to clear both,
  documented as "play resumes on the *line*, never in the middle of an interlude" — but that
  is the rule for putting the playhead somewhere **fresh**, which is `goToScene()`'s job and
  still exactly what it does. Pressing Play after deliberately pausing on a card is the
  opposite request, and clearing the card answered it by dropping the playhead onto the line
  the card hangs off: the line you had already heard was read out again, and the whole
  interlude played again after it. So **the two now differ deliberately** — a log-row click
  means "take me to that line" and a card is not the line; Play means "carry on from here" —
  and `play()` writes no playhead state at all, which is iteration 28's rule from the other
  side: *play does not move the playhead, it starts the clock.* `beatRemainingMs()` is the
  other half: resuming holds the beat for the words that are **left**, or the playhead would
  sit on a line that finished reading itself out seconds earlier. A beat with no words —
  a ceremony, a move, a face — has nothing to be part-way through and keeps `beatDuration`'s
  hold, animation stretch and all.
- **This has nothing to do with when a day was generated**, which the bug report guessed it
  might. Cards are derived from the log at render time and nothing about one is stored in an
  episode, so an old day and a new day behave identically. A day logged before 2.41 has no
  `floorEnd` marker and no `the-thoughts` room, so it has no asked cards — but `detail.floor`
  has been written since 2.33 and `because` since 2.5, which is all 2.42's opening card
  reads, so old days do show cards and were reachable by exactly this bug.
  `tests/index.html` builds such a day and asserts it. **The same property is what makes
  5.10 free**: cutting a source cuts what an old day shows too, with nothing regenerated.


