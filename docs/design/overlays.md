# Stage overlays: charts, title cards, roster, team dots

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 909-1000 1315-1666). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Who acts next, and the vote, are drawn as charts (2.33)

`src/world/chart.js` is both charts and it is **pure**: `chartFor(entries, entryId, ctx)`
returns plain data or null, `chartPanel(data, {animate})` returns a node, and neither touches
a session, a player or a layout. Small names in seat colours, bars in the same colour.

- **Chart A, the floor.** The round of intents (2.5) behind whatever is on screen. `engine.js`
  now records the round **twice** in the same `the-floor` entry: the sentence the log panel
  prints, and `detail.floor` — `{playerId, roomId, urgency, intent, act, because, won,
  canTalk, interjecting}` per player. A chart cannot be drawn from a formatted string and
  re-parsing one would be a lie waiting to happen.
- **Chart B, the ballot.** Built from the **revealed** votes only, which `ceremonies.js`
  already writes as `detail: {vote, targetId}` in reveal order, with `detail: {tally}` (and
  `tie`) on the closing entry. It accumulates a bar at a time as the papers are read.

Five rules:

- **Derived, never stored.** No chart data reaches the episode, a scene, a beat or any entry.
  `the-floor` has an empty audience by construction and `formatForPrompt` only reads
  `entry.text`, so the structured round is unreachable from a prompt or a personal log — the
  hard rule of 2.5 is preserved by construction, and asserted. It also means a day reloaded
  from disk redraws both charts, exactly like `itemsUpTo` rebuilds the field.
- **Continuous, not an interstitial.** A lookup of state at a point in the log: the latest
  round in this beat's phase, narrowed to this beat's room, up whoever is talking. A round
  never crosses a phase boundary, and one chart shows one room (five boats are asked at once;
  the camera is in one of them).
- **The empty round is charted like any other.** A round where nobody wants the floor is what
  *ends* a phase, and a row of zeroes is the only thing that explains that. Everyone keeps
  their row, marked `is-quiet`, with the word "quiet" instead of a 0, and a note saying so —
  an empty chart with no sentence reads as one that failed to load. Since section 9 the
  **first** such round also wears `SILENCE_KICKER` above the panel, in gold, read off
  `detail.askAgain` and never re-derived from the bars: both empty rounds of a pair look
  identical in their own data and the label is true of only the first. It is the one thing
  drawn above the icon; `.stage-chart-kicker` is clamped to two lines like the note, because
  the floor chart is bottom-anchored and everything added to its head is height taken out of
  the band the bubbles live in. **And since section 12 point 3 its background blinks** — see
  "The silence label blinks, on the wall clock" below.
- **It animates once per *round*, not once per render or once per beat.** Same trap as the
  emotion pop (2.21), but keyed on `chart.key` in `chartedKey`, because a continuous chart on
  a beat key would replay its bars on every line of the round. `is-settled` turns it off.
- **Bottom-right, absolutely positioned.** Not top-right: a bubble is always drawn *above*
  its frog and the cast stands centre-floor, so the top third belongs to the bubbles and a
  right-hand speaker ran straight into the panel — visible only in a screenshot. The
  bottom-right corner is empty in every room for the same reason the caption owns the
  bottom-left one. Rows use `line-height: 1.3`, not the body's 1.6: nine frogs in one room is
  a legal cast and at the inherited leading the panel climbed back into the bubbles.

  **That rule is the floor chart's, and 5.7 measured where it holds.** The ballot is
  **top**-right now, and the difference between the two charts is the whole argument: the
  floor chart is up all day, in every room, while somebody is talking; the ballot is up in
  *one* room during *one* ceremony, and that room is a ring. So the question has an answer,
  and it was got by walking every beat of a real Round Table at 1536×760 and reading the
  bubble's rect off each: **no bubble's right edge passes 69% of the frame's width — except
  Molly's, at 72%**, because she stands at the ring's `gapTop`, which projects to the top of
  the frame and right of centre. The panel's left edge is at 76%. So the corner is free, and
  **the panel's 244px is a measured ceiling rather than taste**: Molly's box lands within a
  pixel of it, and every pixel of extra width would be a pixel taken out of what she says.
  `tests/ui.html` holds the ballot to the floor chart's width for exactly that reason.

### The tally is bigger, and it grew inwards (5.7)

"Bigger" had to come out of the panel rather than out of the frame, so `.stage-chart.is-ballot`
keeps the width and spends everything else: 13px bars against 8, `.78rem` names against `.7`,
a `.72rem` title in full-strength text, and a 116px name column. Four things worth keeping:

- **It grows downward.** `top: 12px; bottom: auto`, so a tally two papers long starts where a
  tally nine papers long starts — which is the direction an accumulating count should grow in,
  and is also what stops it reading as the floor chart's panel with different words in it.
- **The name column was measured, not guessed.** At 88px "Fennel" came out as "Fen…" and at
  100px "Bramble" as "Bram…", which is worse than the smaller name it replaced; the longest
  name this game has produced wants 103px and the winner's `▸` marker eats the rest. The
  **track** gives up the difference — a tally's bars are read against each other, and the
  count is printed beside every one of them. `tests/ui.html` asserts no name is cut short.
- **The head's icon is funded, not spent.** `.stage-chart-title` went to `line-height: 1.2`
  from the body's 1.6 in the same edit, which pays for all but 4px of the 24 the icon costs;
  and `.stage-chart-note` is clamped to **two lines**, which gives back 27px on the case that
  needed it most (a tie between eight candidates names all eight). Net, a five-bar ballot is
  **245px** tall where it used to be 277 — *shorter*, with bigger bars in it. Same rule as
  `BUBBLE_HEADROOM`: a panel that already reaches the frame's top edge at six rows cannot
  simply be given more.
- **The whole panel has to fit the frame**, and `tests/ui.html` asserts it. At nine players
  and eight candidates it is 330px against a 366px frame; top-anchored, an overflow clips the
  *note* off the bottom, which reads as a rendering fault rather than as a full panel.

**The two icons** are in `chart.js`, not `iso.js`: 24-unit stroke-only inline SVG on
`currentColor`, drawn above each title. `chartIcon(kind)` returns null for a kind with none.
The floor's is a speech balloon with an exclamation in it — the bars under it are *urgency* —
and the ballot's is a marked paper going into a box. A raised hand was drawn for the floor
first and is mush at 20px: a hand needs fingers, and four strokes inside twenty pixels is a
smudge. They are **not** world glyphs and must never be taken from `iso.js`'s catalogues;
only `s()`, the namespace helper, is borrowed.


### A title card is not a ceremony (5.1)

`src/world/title.js` is the fourth module in the `chart.js` / `thoughts.js` shape — pure,
derived, and drawn as HTML over `.stage-frame`. `titleFor(entries, entryId, ctx)` answers
with `{key, time, title, location, line}` on a phase **header** and null on every other beat
in the day; `titlePanel(data, {animate})` is the card: the hour, the phase name large, the
room under it, and Molly at the bottom with one line beside her.

- **It is deliberately not a registry entry, and the Toads Meeting is why.** That phase's
  header is already owned by `detail.robes: 'before'` and the hooded still frame (section 3
  bug 4), and the registry allows one animation per beat with first-in-the-list winning. A
  sixth entry claiming every header would have been a coin toss decided by array order. As a
  layer of its own the two **compose**: that header shows its empty chamber *and* its title
  card, which is what you would want anyway. `tests/ui.html` asserts both on the one beat,
  and it is the check that proves the design.
- **A header is recognised by the shape of its payload**, never by its sentence:
  `isPhaseHeader` wants `detail.location` beside `detail.walls` and `detail.objects`, which
  is what "this line names a room as a structure" *is*. The header's text carries a location
  name that may itself hold a comma, and re-parsing a formatted string is the lie `chart.js`
  was written to avoid.
- **No ticker, and no key of its own.** The entrance is CSS, `is-settled` turns it off, and
  the freshness key is `freshBeat` itself — a card is up for exactly one beat, so "the
  playhead moved" is the whole of "this card is arriving". `chartedKey` and `thoughtedKey`
  exist because those two outlive a beat; this one cannot.
- **`TITLE_HOLD_MS` is taken as a maximum with the ceremony hold, never instead of it.** A
  header has no words, so it would fall back to `MIN_BEAT_MS` — three seconds, which runs out
  in the middle of Molly's line. Scaled by the playback speed like every other duration.
- **Molly's line is not a host turn.** It goes through no `HOST_TASKS` entry, places her
  nowhere and puts her in no audience: she is speaking to camera, over a card, into an episode
  nobody in the castle is watching. `agents.phaseTitle()` (purpose `phase title`,
  `prompts/molly-title.md`, `TITLE_SCHEMA`) is told the hour, the phase, the room and the day
  number and **nothing else** — no host log, no plan, no envelope. 2.24's lesson is that given
  material she will use it, so the prompt with the fewest secrets in it is the one that cannot
  leak one; `clampToSentence` (shared with `shortTease`) cuts an over-long answer back to its
  first sentence, because a schema description is a request.
- **The line rides `detail.title` on the header, and the call is made before the header is
  appended.** `formatForPrompt` reads `entry.text` alone, so a line in `detail` reaches no
  prompt and no personal log; making the call first is what keeps the card a
  backwards-looking lookup, which is the rule that lets it appear while a day is still
  generating. `tests/sim.html` stamps a canary into every line and hunts it through two whole
  days: no prompt, no entry's `text`, nothing a personal log can read — and asserts it was
  really produced, on all seventeen headers, so the block cannot pass vacuously.
- **A failed line is skipped, not fatal**, exactly as a failed reflection is. One consequence
  worth knowing: a model that is simply broken now burns three attempts here before the call
  that actually stops the day burns three more.
- **A day already on disk shows the card**, because everything but the line comes off the
  schedule and the log. A header with no `detail.title` draws the full card with the line
  absent — not an empty box, which reads as a fault.

### And a quieter one says which boat this is (5.13)

`boatCardFor` / `boatPanel` sit beside them in `title.js` and are **the same layer in a
variant**, not a second card: the same `.title-layer` / `.title-card` / `.title-kicker` /
`.title-name` / `.title-where` classes with one `is-boat` modifier, the same `is-settled`
contract, the same absence of a ticker. Only where it hangs and how loud it is changes. Five
things:

- **The anchor was already in the log.** 5.9 made the arrival a leg per boat, so the boundary
  is the first time the camera is in that room — "is this the first entry of its room in its
  phase?", a question about the entries *before* it. No marker is written, which is why it
  reaches every arrival ever generated (the thing a generation-time marker cannot do, section
  3 bug 4).
- **How many boats there are comes off the size of the cast**, never counted out of the log:
  while a day generates the later boats have not been reached, so a count from the log would
  print "1 of 1" over boat one. `player.removed` is *current* state (`roleAt`'s trap) and the
  arrival is day 1 anyway, so `season.players.length` is exact and stable.
- **The two cards compose on one beat.** Boat one's first beat *is* the arrival's own header,
  so both are up together — the phase card centred with Molly under it, this one a small plate
  in the left band. That is 5.1's Toads-Meeting argument from the other side: being a layer
  rather than a registry entry is what lets two overlays share a beat.
- **No veil, because the beat under it has a line.** A phase header has no words; this rides
  somebody introducing themselves, so darkening the frame would put a plate over the bubble
  the beat exists for. It takes the **left band** instead — the strip the viewBox leaves empty
  (see "the stage frame wastes about 40% of its width") — and that band is provably clear:
  a played boat shot is one centred hull with at most five seats, so there are ten cases, and
  at the owner's 1030px frame the card settles at 1.5%..26.7% against a nearest bubble edge of
  **31.6%**. `wrap()` caps a line at 34 characters, so a longer speech is taller and never
  wider.
- **The roster yields this band to both cards** (section 7 point 3). 5.13's clearance table
  was measured against an *empty* left band, so a panel that is up all day in the same strip
  would make it false. See "Who is who, in the corner" below.
- **`.title-layer.is-settled *` must stay the last rule in that section of the stylesheet.**
  It and `.title-card.is-boat` have exactly the same specificity, so the one written later
  wins — written below it, the boat card wore `is-settled` and kept its entrance anyway. The
  check asserts the class *and* that every node computes `animationName: none`, which is what
  settled means; the class-only version passed the whole time.

### Who is who, in the corner (section 7 point 3)

`src/world/roster.js` is the sixth module in the `chart.js` / `thoughts.js` / `title.js`
shape — pure lookup, HTML layer over `.stage-frame`, `is-settled` contract, no ticker — and it
differs from all five in the one way that decides it: **the others read the log, this one reads
the stage.** `namedOccupants(svg)` returns the ids of `.iso-label[data-occupant]` nodes with
text in them, `rosterOf(ids, ctx)` is the data and `rosterPanel(data)` the node.

- **Reading the labels is what keeps 2.37 whole, and there is no clause about robes in the
  file.** `paintRobes` takes a hooded figure's name out of the DOM entirely, so a roster built
  from the *labels* cannot name one; a roster built from `built.occupants` would name every
  Toad a beat before the hoods come off. Same lesson as the robe itself — nothing to leak beats
  something covered up — and it means the ending screen (which seats nobody) and the Toads
  Meeting's still frame are handled with no code of their own. `tests/index.html` paints a real
  chamber at `robesFrame(0)` and asserts the roster is null, and asserts beside it that the
  scene's occupants really were three named players, so the check cannot pass vacuously.
- **It is computed after the ceremony has painted**, which is what makes the guarantee
  directional: within a beat an animation only runs forwards, so the roster can never name
  somebody the stage was not naming when it was built. It *can* lag — `paint` moves nodes
  without re-rendering — so the last fifth of the robed arrival has named Toads and no roster.
- **Seat order, never the stage's order.** `renderScene` sorts labels by depth, which changes
  whenever anybody moves; a list that re-sorted itself while being read is worse than no list.
- **It yields the frame to anything that owns a beat**: a thought card (the floor chart's rule),
  a phase title card (5.1 — the words are the picture), and a boat card (5.13 — whose whole
  placement rests on that band being empty). One beat per boat and one per phase header. It
  used to yield to a fourth thing for two whole *phases* — iteration 61's preferences strip —
  and since section 18 point 3 that strip's two values are a column on these rows instead; see
  "Who wants to be a Toad, on the roster".
- **Twenty names do not fit, and the numbers are the design.** At the owner's 1536×718 the
  frame is 1030×235 and the caption starts 117px down, so the band is ~100px. Two columns need
  340px and a bubble in a twenty-player hall reaches back to 32% (330px), so the band is one
  column wide. The type therefore **scales to fit** (2.22's `fitFontSize` lever one panel over):
  `ROSTER_MIN_PX` (8) is set so a cast of **ten** is listed in full, and is within a pixel of
  the 9px the stage draws a frog's own name at. Past the floor the last line becomes "and 10
  more" — a count, never an ellipsis, for the floor chart's reason.
- **The cap is measured, never a constant**, and the constant version was wrong by four tenths
  of a pixel: ten rows came to 104px in a 100px band and the belt clipped the very line that
  said how many were missing. `rosterCapacity(total, band, rowPx)` takes `rowPx` from the
  **laid-out** row rather than from `size * ROSTER_LINE`, with 1.5px of slack.
- **And the type gives ground on the *width* too** (section 18 point 3), because a row can now
  carry a third and fourth thing. `rosterWidthSize` is the arithmetic and `fitRoster` applies
  it in at most three passes, after the band has had its say and never above it. It is
  self-limiting: the panel is shrink-to-fit under its `max-width`, so the box's own width is
  the cap while the rows overflow it and the content's width the moment they do not. A row is
  `nowrap` inside `overflow: hidden`, so **an over-wide row does not wrap, it disappears** —
  which is what it did, by 58px, at a cast of six. The numbers are under "The column is
  width, where the band was height".
- **`fitRoster()` is this module's `followWord`.** The panel is built off-document, so the node
  carries a `fit()` and `day.js` calls it at the tail of `render()` beside `followThought()`.
  Third thing at that tail, same shape, same reason.
- **It animates once per *cast*** — `rosteredKey` beside `chartedKey`, because the roster is
  continuous like the floor chart rather than up for one beat like a title card.
- Nothing here is written anywhere. No entry, no beat, no scene, no prompt; the model behind a
  seat is a fact about the production, which is why 2.32 may put it on a speech bubble too.

### Who wants to be a Toad, on the roster (section 14, moved by section 18 point 3)

`src/world/preferences.js` **used to be an overlay and is now a lookup**, which is the
whole of section 18 point 3 as far as that file is concerned: iteration 61's strip across
the top of the frame is gone — the panel, its type ladder, its `fitPrefs`, its stylesheet
block and its layer in `day.js` — and its two values are a third and fourth thing on a
**roster** row. `preferencesFor(entries, entryId, {players, phaseOf})` is what is left, and
it is untouched in every respect that matters: pure, backwards-looking, and **nothing
written anywhere**. Its rows are `{id, preference, words, fresh, team}` and nothing else —
the name and the colour are the roster's, which already had them.

- **The value is one more field on an existing schema, so the phase costs the same.**
  `toad_preference` is a required enum of `TOAD_PREFERENCES` (`wants` / `declines` /
  `none`) on `INTERVIEW_ANSWER_SCHEMA` — 2.38's lesson, that an enum is cheap.
  `interviewCost` is untouched at 3..5 and the bracket has never moved (20..32 at six
  players, 32..52 at ten). It is asked on **every** answer of a visit rather than only on
  the one that answers her second question: a field on one turn needs a second schema,
  gives nothing for the first half of a visit, gives nothing at all when that one call is
  the one that fails, and gives nothing on the turn where the player is answering her
  comment.
- **…and asking is therefore separate from showing** (section 18 point 4). Konrad watched a
  row fill in the moment somebody answered "how do you like the game so far?", which is a
  preference from before the question. **The gate is on the read**: her first question
  resets the window (it opens a visit, exactly once, always first) and the Toads question
  opens it, both matched **exactly** against `INTERVIEW_QUESTIONS` — `molly()` appends a
  question as its own `text`, so a line either *is* the constant or is not one, which is
  the difference between this and the formatted-sentence parsing `chart.js` was written to
  avoid. `interviewQuestionIndex` and `TOAD_QUESTION_INDEX` in `ceremonies.js` are the pair.
  The **latest** answered value wins, because a player may change their mind while talking.
  **Gating the read rather than the write is what makes a day already on disk right**: a
  marker written at generation time answers nothing for the three day 1s that were generated
  with the field on every answer (section 3 bug 4's lesson), and this shows the correct
  value on the next reload with nothing regenerated.
- **`TOAD_PREFERENCES`, `PREFERENCE_WORDS` and `normalizePreference` live in
  `ceremonies.js`**, beside `INTERVIEW_QUESTIONS`: the question and the vocabulary of its
  answer belong in one place, and `agents.js` already imports that file for
  `MAX_INTERVIEW_SPEECHES`. Ids rather than the words, because the words are Konrad's and
  will be reworded one day; an enum a model reproduces should not move when a label does.
- **"No preference" and "not asked yet" are different states.** There is deliberately no
  null in the enum — a player who does not mind answers `none` — so the absence of a value
  means the absence of an answer. An unusable value normalises to null, and the field is
  **omitted** from `detail` rather than written as null. A day 1 generated before iteration
  61 is that state for the whole cast, for ever. The **strip** drew a muted dash for it; a
  roster row draws nothing, because a dash in a list of ten says "waiting" and a row here is
  one player the camera is looking at, whose row without a preference is the row this panel
  has always drawn.
- **Privacy is the audience mechanism and nothing else.** The chamber holds exactly Molly
  and one player, so the line the value rides is already private, and `formatForPrompt`
  reads `entry.text` alone. `tests/sim.html` says it from both ends: no other prompt in the
  day mentions the field, no other player's log can see the line, and **Molly still chooses
  from the transcript rather than from the field** — if the structured value should reach
  her that is a different and much larger change to how she picks.
- **Section 14 point 2 is `roleAt`, reused whole** (5.12). `season.players[n].role` is the
  wrong answer that looks right; `roleAt` takes the moment off the log and withholds the
  answer until `detail.eyes: 'open'`, which *is* that point's "only after Molly did the full
  2 laps" — the walk beat sits inside that window and the line that opens everyone's eyes is
  the first beat after it. `roleBefore` is deliberately not passed: it exists for a day whose
  log does not hold the choosing, and these values are only ever read on day 1.
- **Which phases carry a preference is data on the phase.** `preferences: true` on
  `interview` and `toad-selection` in `schedule.js`, read through the same `phaseOf` lookup
  5.1's title card takes. Day 1 takes no vote, so `toad-selection` *is* day 1's Round Table
  and the column is gone by the evening, which is what "until the Round Table ends" asks for.
  Outside those two phases a roster row is byte-identical to the row it drew before section
  14 existed, which `tests/index.html` asserts as an `innerHTML` comparison.
- **The rows are the stage's and the values are the log's, and that division is the point.**
  Who is on screen has to be read off the labels or a hooded Toad would be named (see "Who
  is who, in the corner"); what somebody told Molly is a question about the log. `day.js`
  composes the two, which is what it does with every overlay.
- **What the move cost, stated plainly.** The strip read the log, so it could name the whole
  cast while the camera sat in a chamber holding two people; a roster row exists only for
  somebody the stage is naming. So during the Interviews the panel now names the one player
  in the room with her and nobody else — which is the camera's own answer to "who is this"
  and is a different offer rather than a smaller one. At the choosing the whole cast is in
  the ring, so the whole cast is listed with their answers and the plates, and nothing is
  lost. Konrad has seen both running and asked for this one.
- **It animates once per *cast* and a value once per *beat*.** There is no `prefsKey` any
  more: the roster's own `rosteredKey` is what the panel animates on, and whether a value is
  *arriving* is answered from the data — `row.fresh` is "did this beat set it", 2.50's and
  4.6a's shape — combined with `day.js`'s own `freshBeat`, so the one new value does not
  pulse once a second while a day generates. That class must therefore **outlive
  `is-settled`**, because the cast does not change from her question to the answer and the
  panel is settled on the beat the value lands on; the exemption is written *into* the
  settled rule (`*:not(.stage-roster-pref)`) rather than as a louder rule below it, which is
  section 12 point 3's lesson.
- **It needs no regeneration for the column and does for the value.** Everything but the
  answer comes off the log and the schedule, so an old day 1 draws the cast and the Toads
  plates on the next reload.

**`PREFERENCE_COLORS` is the fourth set of colours outside the player palette** (after
`ROBE_COLOR`, `SPOTLIGHT_COLOR` and `TEAM_COLORS`), on the same argument and one sharper
version of it: these sit *directly beside a name drawn in a seat colour*, so a wish tinted
with somebody's seat would read as a second name. They are **text** colours rather than
grounds, which is what sets them: 6.3:1, 6.4:1 and 5.9:1 on the strip's old plate and 5.3,
5.4 and 5.0 against the bare frame, which is the number that matters now that the roster
draws them over the scene itself with only each line's own shadow behind them. Relative
luminances 0.295 / 0.299 / 0.275 — an 8.9% spread — and nothing nearer a seat than coral at
64 in RGB. A saturated red cannot be made as bright as a saturated green, so the **green** is
the one that had to come down, which lands it 23 from `TEAM_COLORS.Frog`; that is harmless and
arguably right, because this column draws no Frogs badge and green therefore means *froggish*
and nothing else. `wants` is 42 from `TEAM_COLORS.Toad` on purpose — red means toadish in both
places, and what tells a wish from a fact on one row is the **form**: coloured words against a
filled plate with black type. `TEAM_COLORS.Toad` could not have been used as text anyway; it
manages 4.1:1.

#### The column is width, where the band was height, and both are measured

Iteration 61's whole design problem was the 19px band above the bubbles at top centre. That
band is gone with the strip, and what is left is the roster's own **28% column** — measured
by 7.3 against a twenty-player hall's bubbles reaching back to 32% — into which a third thing
per row had to fit. Measured at 1536x760 (frame 1030x277, column 288px) before a layout was
chosen:

| | wanted | at | outcome |
|---|---|---|---|
| six players, name + model | ~185px | 14px | fitted, as it always did |
| six players, + preference | **346px** | 14px | **clipped by 58px, in silence** |
| ten players, + preference + 3 plates | 302px | 12.1px | clipped by 14px |

A row is `nowrap` inside an `overflow: hidden` box, so a third thing does not wrap — it
disappears off the right-hand edge with nothing to show it went.

**So the type gives ground on the width as well as on the band**, which is 2.22's
`fitFontSize` lever answering a second question rather than a new mechanism. `rosterWidthSize`
is the pure arithmetic, `fitRoster` applies it in at most `ROSTER_WIDTH_PASSES` (3) passes,
and the loop is **self-limiting**: the panel is shrink-to-fit under its own `max-width`, so
`box.clientWidth` is the cap while the rows overflow it and the content's own width the moment
they do not. A panel that was never too wide is not touched at all. Three passes rather than
one because a row's width is only *nearly* linear in its font size — the middot's margins and
the plate's padding are in px and do not scale.

After, at the same frame:

| | size | widest row | names shown |
|---|---|---|---|
| six players | **10.81px** | 288 of 288 | 6 of 6 |
| ten players, 3 plates, longest model name in the game | **9.22px** | 288 of 288 | 10 of 10 |
| twenty players | 8px (the floor) | 222 of 288 | 14 + "and 6 more" |

Both are above `ROSTER_MIN_PX` and above the 9px the stage draws a frog's own name at, and
**nobody is dropped at either cast size**. At the owner's real **1536x718** (frame 1030x235,
band ~107px) the *band* still binds first and the column is never reached: a ten-player
roster comes out at 8.69px with all ten names and its widest row at 222px, which is what it
was before the preference existed. **So the column costs a ten-player roster no size at all
on the owner's own viewport**; what it costs is at small casts, where there was slack.

And the column is clear of the speech: walked over every seat in the ring, the nearest bubble
edge at the choosing is **30.8% of the frame, 16.6px clear** of the panel's right edge (17.7px
at a cast of six), and in Molly's chamber it is 30.9%.

**The middot is drawn by the rule, not put in the markup** (`.stage-roster-pref::before`),
with a margin rather than literal spaces: white space in `content` is subject to the parent's
white-space processing and this row is `nowrap`, so a literal `' · '` is a width nothing can
predict.

### A team dot beside every name (section 19 point 1)

Green for Frogs, red for Toads, left of the name, in three places: the stage's name tags
(`frogLabel({mark})`), a speech bubble's tab (`speechBubble({speaker: {mark}})`, the act
variant included) and the roster's rows (`rosterOf({teamOf})`). The thought card keeps 5.12's
worded chip; the log panel and the Players popup are not "in-game" and have none.

- **The moment is `roleAt`, reused whole.** `teamsAt(beat)` in `day.js` is a memoised
  `roleAt(state.entries, beat.id, id, {roleBefore: roleBeforeToday})`, built once per render
  and handed to all three. So there is **no dot at all** before the choosing (not a grey one),
  none inside its eyes-shut window, one on every player from the line that opens their eyes,
  and from day 2 `roleBefore` supplies it. `season.players[n].role` is current state and would
  put dots on a rewatched day-1 morning — 5.12's trap, and 14.2 already took `roleAt` for the
  plate; a third lookup of the same fact would be the first to disagree with the other two.
- **Molly needs a clause.** `roleAt` calls everybody not touched a Frog once the choosing has
  happened, and asked about her it says `FROG` — so her own tab would wear a green dot.
  `teamsAt` answers null for anybody not in `season.players`.
- **`buildScene({teamOf})` carries the team to the tag and to nothing else.** `frog()` is still
  told a seat and nothing more (1.4, 2.34); `tests/index.html` renders one table with and
  without teams and asserts every `.iso-frog` byte-identical.
- **Three renderers, three shapes, and each is chosen by what that renderer can know.** A stage
  tag is centred and unmeasured SVG text, so its dot is a **glyph** (`TEAM_DOT`, U+25CF) in a
  `<tspan>` that flows with the name — 8.2's lesson is that a position computed from
  characters misses a centred run differently per name — and `moveOccupant` moves it by moving
  the text. **An invisible twin closes the run** (`visibility="hidden"`, same class, same `dx`)
  so the name stays the middle of it: measured 0.00 units off centre, where a lone dot pushes a
  name about five units off its frog. The bubble tab is start-anchored at a known x, so its dot
  is a **`<circle>`** and needs no font. The roster is HTML, so its dot is a **box in `em`**,
  which `fitRoster`'s width pass accounts for with no constant of its own.
- **It costs the bubble width and never height.** `BUBBLE_TAB_DOT_W` (18 units: a dot 11
  across and a 7-unit gap) is folded into `tabW`; the dot is sized to the 21px name's caps and
  centred on them, 4.9 and 2.0 units clear of the tab's edges. `BUBBLE_HEADROOM` did not move,
  and `tests/index.html` asserts the tab's vertical segments are byte-identical with and
  without a dot.
- **A hooded Toad's dot is blanked with its name** (2.37) — a red mark over one hooded figure
  is a per-figure fact about somebody the room cannot see yet. `paintRobes` parks the tag's
  child **nodes** in a module `WeakMap` and appends them back at the reveal; a string put back
  through `textContent` would have flattened the three runs into one, dot included.
- **`TEAM_COLORS` is reused unchanged**: it was chosen as a *ground*, and a dot is one. A red
  and a green dot are no distinction to a viewer who cannot tell them apart and a dot has no
  room for 5.12's words; the roster's `TOADS` plate is kept on the preference phases partly for
  that reason, so a Toad's row at the choosing carries both.
- **No entrance, so no key.** It is continuous state, not an arrival.

What it cost the roster, measured on `tests/ui.html`'s worst-case ten-player rows:

| frame | without dots | with dots |
|---|---|---|
| 1030 × 277 (1536 × 760), three plates | 9.22px | **8.92px** |
| 1030 × 277, no plates | 10.77px | 10.41px |
| 1030 × 235 (the owner's 1536 × 718), three plates | 8.52px, widest 267px | **8.52px, widest 275px** |

**On the owner's own viewport it costs nothing**: the band binds before the column does, and
the widest row is 275 of 288px. At 1536 × 760 the column binds and it costs 0.30px. Every name
is listed at every size. See `.agents/iterations/66-team-dots.md`.

**The finale leans on the dots rather than drawing its own** (section 21, iteration 72). "Show
all players with their names and Toad/Frog indicators" is what the stage already does once
everyone still playing is in the finale's room: each tag carries its `teamsAt` dot and the
roster lists them. The one thing the finale adds is taking the leaver *off* both: `paintFinale`
removes the leaver's frog and tag on the closing beat, because the roster is read off the tags
and a tag faded to nothing still has a name in it. The name card (`finaleCard`) draws the same
dot beside the name, from the `teamOf` lookup `day.js` now hands every `overlay`.

**The Round Table's vote card is a lookup backwards** (section 21 point 3, iteration 73). Its
rows — every paper, who wrote whom — come from `tableVote` over the entries *above* the finale's
line (`finaleFor` slices the log at the beat), the same `detail.vote` lines the ballot chart reads
at the table, so a paper can never appear on the card that the room had not heard. Every name on
it carries its seat colour and its `teamOf` dot; the player the table sent out is still in the
room on the first three beats (the engine seats them), so their tag and roster row are there too,
until `paintFinale` takes them off on the last. The timeline's struck-out steps and the finale's
caption are read off the log the same way (`tableFinaleIn`, and the shot's room), never off the
season.
