# Speech bubbles

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 713-908 1703-1730 1746-1762). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### Speech bubbles read themselves out (2.8)

`wrap()` **never truncates**. It used to cut at two lines and add an ellipsis, so a long
speech was simply lost. Instead the bubble is a **two-line window over the whole line**
(`BUBBLE_MAX_LINES`), and the words light one at a time like karaoke:

- **The window is fixed, the text scrolls.** Height stays `visible * lineHeight`, so
  `BUBBLE_HEADROOM` — and therefore the stage's zoom — never has to grow. The current line
  is held at the *bottom* of the window, so the line before it stays readable.
- **It scrolls by whole lines, and only when the highlight leaves the window.** The spec
  says "not continuously": there is no CSS transition on the words either, because a fade
  smears two words together.

  **This rule now covers two renderers, and it is the rule rather than the code that is
  shared.** The bubble is SVG and lays its own text out by measuring characters (`wrap()`,
  `BUBBLE_MAX_LINES`); the inner-thought card is HTML with real line boxes, so the same
  behaviour comes out of `lineScroll()` and `followWord()` in `thoughts.js` — `scrollTop`
  snapped to a multiple of the line height. Fixed window, whole lines, lit line at the
  bottom, no smooth scroll, and nothing at all if the text already fits. **Anything else
  that ever reads a line out word by word gets the same four rules and a third
  implementation**; see "A frog thinks out loud, on a card" for the traps the HTML one paid
  for (screen pixels versus layout pixels, and a card built off-document having no layout to
  measure).
- **The bubble owns its own repaint.** `speechBubble()` returns a node with an
  `update(word)` method that redraws *only* the text group. Going through `render()`
  instead would rebuild the whole stage five times a second — and restart the emotion pop
  with it, which is why the badge is deliberately outside what `update` touches.
- **Width comes from the longest line of the whole speech**, not the visible ones, so the
  box does not jitter as it scrolls.
- **`state.word` lives in the view**, so a re-render caused by a generation event redraws
  the bubble where the highlight had got to instead of snapping back to word one. Every
  place that changes the beat resets it — and **only** those places (section 3, bug 3).
  `play()` used to reset it too, which restarted a paused line from its first words and
  threw a paused *card* back to the top of a thought lit six lines down, since both windows
  are derived from the lit word. It changes no beat, so it now resets nothing; `goToScene`
  and `stepLine` still do, because landing somewhere fresh starts at word one.
- **A word is held for as long as it is long.** `WORD_BASE_MS + chars * WORD_CHAR_MS`,
  tuned so a five-letter word lands on the ~520ms 1× pace. A flat rate gave "a" and
  "cartographer" the same moment, which stutters on the short ones and skims the long ones.
  A word that ends a sentence is timed as if it had `SENTENCE_PAUSE_CHARS` more, which is
  what makes the line breathe at every full stop.
- **The karaoke is a chain of timeouts, not an interval**, because every word now waits a
  different length. `state.word` indexes the durations, so restarting mid-line — which the
  speed slider does — picks up from wherever the highlight is.
- **A beat lasts exactly as long as its words take**, plus a tail: `beatMs()` sums the
  same per-word durations from `wordDurations()`, with a `MIN_BEAT_MS` floor and **no upper
  cap** — the old 5.2s ceiling was the other half of why long lines were unreadable. Both
  are pure and exported, so the pacing is checkable without a running player.
  `speechWords()` is the one place the player and the bubble agree on how the line splits;
  re-splitting in the view would drift from the wrap.
- **A word not yet reached is `--word-unsaid`, and it is one token for both boxes** (5.11).
  It was `--text-muted` in the bubble and `#a9c2b9` on the card — which had no rule of its
  own and simply inherited `.thought-text` — so the same sentence receded a third further in
  one box than in the other. `#718d83` is 32% darker than the bubble's old value and 52%
  darker than the card's, and 5.3:1 against both fills. It is deliberately **not**
  `--text-muted`: that token is every caption, label, log row and timestamp in the app, and
  darkening it would restyle the game to fix two karaoke boxes. `tests/ui.html` asserts both
  boxes resolve to the token, that the three-way ladder still climbs, and that
  `--text-muted` is untouched.
- **The current word is white, and every word is bold** (2.17, 4.8). It briefly took the
  speaker's colour, which is darker than the text around it — so the "highlight" read as
  the word being dimmed. It was then the *only* bold word, which was the other half of the
  problem: bold is wider, so lighting a word grew it and shoved its neighbours along, five
  times a second. `.iso-bubble-text` carries `font-weight: 700` for the whole box now and
  `is-now` sets colour alone, so the advance is constant and nothing reflows. Same in the
  card (`.thought-text`). `wordMs()` combines `WORD_MS` (520, the 1× pace) with the speed
  the user picked; it is the only place the two meet.

### The bubble says who is talking, on a tab (2.32, 4.4, 4.11)

The speaker's name in their own seat colour, then `shortModelName(player.modelId)` in bold
**capitals** in parentheses. Molly gets one too — she is a configured model like anybody.
`speechBubble({speaker: {name, model}})`; omit it and the box is the size it always was.

- **It is a tab glued to the top of the box, not a row inside it.** 2.32 chose the opposite
  — "above costs the same headroom and reads as a separate object" — and **4.4 reverses that
  on purpose**: Konrad wants the title read as a separate object, divided from what was
  said. The half of 2.32 that was engineering rather than taste is kept, and is a rule: the
  tab carries **the box's own dark fill**, because a transparent label over a lit scene is
  illegible; and it is **glued**, sharing the box's top edge with no gap. The tab's path has
  no bottom segment at all — what closes it, and what fills it, is the line the box already
  draws — so there can never be a second line between the two, or a gap to tune.
- **It is measured into the box width.** On a short line the name plus the model is easily
  the widest thing there, and `width` takes a maximum over `tabW` too. A tab wider than the
  box's top edge would hang off the corner; `tests/index.html` walks four name/model pairs
  and asserts it never does.
- **The headroom went 145 → 150 → 154, and both steps are decisions, not slips.** 4.3 + 4.4:
  the old header cost `15 + 6 = 21` *inside* the box, the tab costs `BUBBLE_TAB_H`
  *outside* it, `BUBBLE_PAD_TOP` came down 9 → 6 (the 9 was tuned to clear a header cap that
  is no longer there), and `BUBBLE_PAD_BOTTOM` went 9 → 15 to get the emotion badge off the
  last line. Then **4.12 took the name to 21px**, which took the tab 23 → 27 and the headroom
  150 → 154. `BUBBLE_HEADROOM` is still written as arithmetic on those constants so
  they cannot drift, and the test asserts a two-line bubble *with a tab* lands exactly on it.
  **2.32's claim that "in most rooms the tallest wall binds `minY`" is optimistic** and has
  now been measured twice: of the ten day-1/day-2 scenes, six are bound by the headroom — they
  rezoomed 1.1–1.5% for 4.4 and another 0.9–1.2% for 4.12, invisible in a screenshot but real.
  Only the castle hall (greeting, chats, afternoon) and the ending card are wall-bound, and
  the hall's slack is down to 8.7 units. See `.agents/iterations/34-the-two-text-boxes.md` and
  `36-five-small-tweaks.md` for the two tables.

  **There is nothing left to pay with.** 4.4's five units were funded out of the header row it
  replaced and the top padding; **4.12's four are not funded at all**, because `BUBBLE_PAD_TOP`
  is already at the six units a line of speech needs and `BUBBLE_PAD_BOTTOM` is *solved*
  against the badge (`padBottom >= EMOTION_BADGE_R - 5`). A third increase for this box has to
  come out of the frogs, the two-line window or the badge, and that is a decision to put to
  Konrad with the number rather than to take.
- **The header text is outside `lineGroup`.** `bubble.update(word)` rebuilds only that
  group, five times a second; a header inside it would flicker on every word.
- **The name is bigger than the model, and now bigger than the speech** (4.11, 4.12): 21px
  against the model's 14 and the line's 18. All three were 14px and the name read as small
  print; only the name has grown, which is what makes it the bigger rather than everything
  being louder, and a *label* is allowed to outrank the prose beside it. `HEADER_CHAR_W` moved
  8.8 → 10.7 → **13.2** in the same edits, each time re-measured rather than scaled: the widest
  name the game has produced measures 12.09 units a character at 21px, and 13.2 keeps the 9%
  of margin the constant has always had. `HEADER_BOLD_CHAR_W` has never moved, because the
  model has never moved.
- The emotion badge still rides the box's *bottom*-left corner, and the act variant (2.29)
  gets a tab too — dotted, like its box.

### The addressee's name is framed, and it had to be measured (section 8 point 2)

A line aimed at somebody reads `→ Corvin: …`, and that run now sits in a chip in **the
target's** seat colour — a stroked rounded rect with the same colour behind it at
`fill-opacity: .16`. `speechBubble({to, toColor})`; omit `toColor` and the run is drawn
exactly as it always was.

- **It is measured off the glyphs, never counted in characters, and that is the whole of the
  design.** The arithmetic version was written first and cannot work. A line is one
  `<text x="0" text-anchor="middle">`, so the browser centres it on its *rendered* width —
  `CHAR_W` is 11.1 and a real bold 18px line measures about 8 units a character, so a frame
  placed from `-line.length * CHAR_W / 2` starts a couple of characters left of the text and
  is a third too wide. And the error is content-dependent: a line of `i`s and a line of `W`s
  centre in different places, so no single per-glyph constant fixes both the origin and the
  width. `frameTo()` takes `getBBox()` on the words it marked and there is no constant at all.
- **So it needs a layout, and `day.js` has the place for one.** `renderScene` builds
  detached, where every bbox is zeroes; the bubble node carries a `fit()` and
  `frameAddressee()` sits at the tail of `render()` beside `followThought()` and
  `fitRoster()` — **the fourth and last thing at that tail, same shape, same reason**
  (there were five until section 18 point 3 took `fitPrefs` away with the strip it sized).
  The karaoke's
  own `bubble.update(word)` runs mounted and re-measures itself, so a scroll needs nothing.
  Detached, the frame is simply absent (which is what `tests/index.html` sees, so markup goes
  there and every measurement goes in `tests/ui.html`).
- **It costs no headroom, and could not have been allowed to.** The rect is drawn behind
  glyphs that are already placed, so the box's path is byte-identical with and without it —
  asserted on both pages. `BUBBLE_HEADROOM` sets every scene's zoom, 4.12 spent the last of
  the slack, and `BUBBLE_PAD_BOTTOM` is solved against the emotion badge (4.3).
- **`BUBBLE_TO_PAD_X` is 2.5 because of the space after the colon.** A space of this face at
  18px advances about 4.7 units and the frame is measured to the run's *ink*, so at 4 either
  side the frame's right edge landed on the first glyph of the next word — measured at
  **-0.0 units of gap**, and the sentence read as starting inside the chip. 2.5 leaves about
  1.7. `tests/ui.html` prints that gap in its own label.
- **The words are marked, not tinted.** Painting them in the target's colour was the obvious
  other half and it fights the karaoke: a word is `--word-unsaid` before it is spoken,
  `--text` after and white while (2.17, 5.11), and a word wearing a seat colour instead is a
  word the reader cannot tell has been said. The **chip** carries the colour; the words stay
  part of the sentence. A hairline outline alone is almost nothing at the size a bubble is
  drawn, which is what the wash is for.
- **`data-to` carries the wrapped line, and there is one rect per line.** The run can in
  principle straddle the wrap (it takes a name of about 32 characters, since `wrap` breaks on
  whole words and the prefix is always at the start of the line), and a run scrolled out of
  the two-line window has no glyphs drawn and so gets no rect at all — which falls out of
  `paint` only drawing the visible lines rather than needing a rule.
- **How many words the run is is counted, never assumed to be two.** `toPrefix(to)` is the
  one place the prefix is spelled — `speechBubble`, `speechWords` and the log row all go
  through it — and `→ Player 2:` is **three** words, which is what the day player passes for
  every seat until somebody introduces themselves.
- **The colour comes from the season's seat, not from the stage.** `seatColorOf` (2.33) is
  already that lookup, `HOST_COLOR` for Molly included: she has no seat and she can be spoken
  to, and a line addressed to somebody the shot does not draw still has a colour.

### The badge stopped biting the last line (4.3)

The badge is centred `6` under the box's bottom edge with `EMOTION_BADGE_R = 19`, so it
reaches **thirteen units back up into the box**. With one `padY` of 9 the last line's
descenders were inside that arc, and the badge is *filled* and drawn after the text, so it
took a bite out of them.

The lever chosen was **more bottom padding**, which is what the point asks for in words, and
the vertical padding is therefore two constants rather than one doubled:
`BUBBLE_PAD_BOTTOM = 15`. Solved rather than nudged — `48 + padBottom + 6 - R >= padTop + 46
+ 3` reduces to `padBottom >= R - 5`, so 15 leaves four units clear of a measured 5.0-unit
descent, independently of the top padding. **It cost five units of headroom** (see the table
above); the two levers not taken were moving the badge down, which spends its clearance
against the frog's own head, and shrinking it, which 2.18 sized deliberately for the stage.

**Model names are secret to the players, and there is a test that proves it.** Nothing has
ever put a model id into a prompt — `agents.call()` takes `who` (a name) separately from
`model` — but "prompt-wise" is a safety property, so `tests/sim.html` runs two whole days on
a season of sentinel model ids, captures every `{messages, schema, who}` the simulation would
send, and asserts the sentinel appears in none of them, in no personal log, in no private
note, and nowhere in the day's entries except the debug `call-log`. It also asserts every one
of the call purposes was exercised, so the block cannot pass vacuously — and since
2.41 the same harness carries a second canary, in every private thought (see "A frog thinks
out loud, on a card").


### An act gets a bubble too (2.29)

`kind: 'act'` — "Hazel picks up the coil of rope." — used to be a caption only. It is now
the same bubble in a **variant**: `speechBubble({variant: 'act'})` adds `is-act`, which the
stylesheet turns into a dotted box and italic words, and draws a big `<` and `>` either
side in the speaker's colour. It is narration, so it must never be mistaken for a line
somebody said.

- **`bubbleKind(beat)` is the one predicate**, exported from `day.js`, and it returns the
  variant. Three places have to agree — the stage draws the bubble, `beatWordDurations`
  paces the karaoke through it, `beatMs` holds the beat for exactly that long. When the
  bubble said yes and the pacing said no, the line went out fully lit and was gone in
  `MIN_BEAT_MS`. `move`, `emote` and `idle` stay captions.
- **The chevrons are horizontal because `BUBBLE_HEADROOM` is not for a decoration to grow.**
  (4.3 and 4.4 did grow it, by five units, but that was a costed decision about the two
  things a viewer *reads* — see the tab section.) The act
  variant's box top is identical to a spoken one's, and the test asserts it. The width does
  grow by ~40px; measured across a whole dry-run day, act bubbles overflow the viewBox by
  **0px** (the worst overflow in a day is 36px and it comes from an existing *speech*
  bubble, which is left alone — fitting the viewBox to bubble extents would rezoom every
  scene).
- **Italic needed no second constant.** `CHAR_W` (11.1) is deliberately generous: a full
  34-character line measures ~272 user units against the 411 it reserves. Measured, not
  assumed — and this is the check AGENTS.md's rule above is asking for.
- **`tests/index.html` carries no app stylesheet**, only its own inline one, so
  `getComputedStyle` there sees none of the `.iso-*` rules. Markup and geometry go there;
  anything that reads computed style belongs in `tests/ui.html`.


### An emotion says its own name (2.18)

`emotionFace()` draws the name to the left of the circle, capitalised, in the same colour
as the face, with a **dark** stroke under the fill (`paint-order: stroke fill` — without
it the stroke swallows a 15px glyph). It was white first (2.18) and that was wrong (2.23):
every seat colour is light against this scene, so a white halo blurred into the letters
instead of separating them. The test asserts darkness by luminance, not one literal hex.
Two things the label forced:

- **`emotionLabelWidth()`** exists so `speechBubble()` can shift its badge right by the
  width of the name. The badge rides the bubble's bottom-left corner, and the label reaches
  further left still — unshifted it hung off the left edge of the scene.
- **The badge sits below the bubble now**, not half inside it. Once it moved in off the
  corner it started clipping the last line of speech — and it still reached thirteen units
  back up into the box, which is what 4.3 finally paid for with `BUBBLE_PAD_BOTTOM`; see
  "The badge stopped biting the last line".


