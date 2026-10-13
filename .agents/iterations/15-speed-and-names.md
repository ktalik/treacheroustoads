# Iteration 15 — Speed, and an emotion that says its name

**Points covered:** milestone 2 points 17 (karaoke half speed, a slider for it behind a new
Settings button, and the highlighted word white rather than tinted) and 18 (the emotion's
name beside its graphic).

Both are things noticed while watching an episode, and both are presentation — the last
two points of milestone 2 as written.

## Built

```
src/world/iso.js        the emotion label; emotionLabelWidth(); no tint on the lit word
src/components/popup.js openPopup({renderBody}) — one pane instead of the split
src/views/day.js        WORD_MS doubled; wordMs(); the Settings popup
assets/styles.css       .iso-emotion-name, .settings-*, .is-now is white
```

## Point 17 — speed

Three parts, one theme.

- **The 1× pace is 520ms a word**, double the first attempt's 260. ~115 words a minute,
  which is a readable following pace rather than a skim.
- **A Settings popup** on the `POPUPS` registry from 2.4, next to Players. It is the first
  popup that is not master-detail, so `openPopup` gained a `renderBody` option that skips
  the split and gives one pane. The slider runs over `KARAOKE_SPEEDS`, seven discrete
  multiples from ¼× to 4×, so 1× is a place the thumb actually lands and the label can
  always name an honest multiple ("4× slower", "Normal", "3× faster"). It shows the
  milliseconds and what a twelve-word line costs, because a multiplier alone means nothing
  until you have watched one.
- **The lit word is white and bold.** It had been taking the speaker's colour, which is
  darker than the near-white text around it — so the highlight read as the word being
  *dimmed*. The inline fill is gone and the stylesheet does it.

The setting persists through `getPref`/`setPref`, alongside the log width — it is how this
person likes to watch, not part of the season. Moving the slider restarts the karaoke
ticker, so it takes effect on the line already playing rather than the next one.

## Point 18 — the name

`emotionFace()` now draws the emotion's name to the left of the circle: capitalised, in the
same colour the face is drawn in (the player's colour — faces have never had a colour of
their own, and giving them one would hint at role), with a white stroke *under* the fill.
`paint-order: stroke fill` is the whole trick; without it a 2px stroke on a 15px glyph
covers the letter rather than outlining it.

Because it lives in `emotionFace`, it covers both places a face appears — the standalone
pop on an `emote` beat, and the badge riding a speech bubble. The badge is the awkward one
and cost two fixes found by looking at a screenshot:

- **`emotionLabelWidth()`** so `speechBubble()` can shift the badge right by the width of
  the name. The badge sits at the bubble's bottom-left corner; unshifted, the label hung
  off the left edge of the scene and was clipped.
- **The badge moved below the bubble** (`top + height + 6` rather than `- 6`). Once it was
  no longer at the corner, sitting half inside the box meant it clipped the last line of
  speech.

`label: false` turns the name off, for any future caller that has no room for it.

## Decisions

- **Capitalised, not uppercase.** "Capitalized font" reads either way; "Suspicious" beside
  a small face is calmer than "SUSPICIOUS", and it matches how the emotion ids are written
  everywhere else. A one-word change if that was not the intent.
- **The name is in the face's colour, which is the player's colour.** The alternative
  reading — a colour per emotion — would be a new concept, and a per-emotion palette on a
  frog's badge is one step from hinting at who is a Toad. The rule that a face never says
  anything about role is worth more than the extra hue.

## Tests

`sh run-tests.sh` — all six pass.

- **index** — the existing "a face is strokes, never text" now scopes to
  `.iso-emotion-face`, because there is legitimately text in the group; plus six checks on
  the label: every face carries its own name, capitalised, filled in the face's colour,
  stroked white, positioned left of the circle with `text-anchor: end`, and suppressible.
- **ui** — the Settings button sits with the other popup buttons and opens a single-pane
  popup with a slider; the ends read "4× slower" and "4× faster" and write 0.25 and 4 to
  the pref; the middle writes 1; Escape closes it.

Looked at as well as tested: rendering six faces and a speech bubble showed the outline
was too heavy at 3px (now 2) and caught both badge-placement problems, neither of which
any assertion would have noticed.

## Note

Milestone 2 is now complete as written — all 18 points `[DONE]`. `PROJECT.md` was edited
by me, so reload it before adding more.

## Follow-up — pacing by word length

Asked for after the first pass: time each word by its length rather than a flat rate, and
give the last word of a sentence two extra characters' worth of time.

- `speechWords()` joins `speechWordCount()` as an export, returning the words themselves —
  the player needs their lengths, and re-splitting in the view would drift from the wrap
  the bubble draws. Each word carries `endsSentence`, which looks past trailing quotes and
  brackets (`alone."` ends a sentence as much as `alone.` does).
- A word is held `WORD_BASE_MS + chars * WORD_CHAR_MS` — 220 + 60 each — so a five-letter
  word still lands on the 520ms 1× pace, "a" gets 280ms and "cartographer" 940ms.
- `SENTENCE_PAUSE_CHARS = 2` is added to a sentence-ending word's length, so every full
  stop gets a short rest instead of running on.
- The ticker became a **chain of timeouts** rather than one interval, since there is no
  longer a single tick to run on, and `beatDuration` sums the same durations so the beat
  ends exactly when the last word has had its time.

Seven more checks in `tests/index.html` cover `speechWords` and the sentence-end rule,
including the quote case and the `→ Name:` prefix not being mistaken for a sentence.

One test-suite fix fell out of it: the throwaway seasons the new UI blocks create were
filling `localStorage` and later saves failed with `QuotaExceededError`. They are deleted
at the end of their blocks now.
