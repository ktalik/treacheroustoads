# Iteration 59 — Four small fixes

**Points covered:** `PROJECT.md` section 12 (Small fixes), points **1–4** — the whole section.

> **1.** When someone mentions other player in their talk, the player name is outlined with a
> colored square nicely. Do it the same for thoughts - when thoughts are shared in the
> "reasoning" box.
>
> **2.** Add support for pressing "Spacebar" key to play and pause the video player.
>
> **3.** When nobody wants to act, and the query repeats, the ui indicator shows that
> operation in a colored font. Make that font background blink slowly for indication.
>
> **4.** If the Round Table starts with a silence (twice) then let Molly say a fixed line
> asking everybody if they are sure nobody has anything to say. To encourage them, say that
> it's their only opportunity, before the game moves forward.

Read them from `PROJECT.md`, not from here.

**Build them in the order 2, 3, 1, 4, committing each on its own.** 2 and 3 are small and
independent; 1 has a real design question in it; 4 touches the floor loop, which is the most
load-bearing thing in the simulation.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a
hypothesis.** The plans written for this project have been wrong repeatedly and in one
repeating way: confident assertions made from reading rather than from running. 55's was
wrong about text measurement in a way that changed its whole design; 57's was wrong about
which dimension bound the thing it was about; 58's built a mechanism that turned out to be
dead code. **Contradicting this plan is a success.** Carry a **"Where the plan was wrong"**
section in the record.

---

## Point 2 — Spacebar plays and pauses

The smallest one. `play()` is at `src/views/day.js:872` and `state.playing` is the flag; there
is already a transport button, and the key must go through **exactly** what that button does
rather than growing a parallel path.

Four things, and the first two are the ones that bite:

- **It must not fire while somebody is typing.** The day view has scroll boxes and the app
  has fields elsewhere; a Spacebar handler on `document` that does not check the event target
  will eat the space out of a text input. Check for an editable target (input, textarea,
  `contenteditable`, and a `<select>`) and let the key through.
- **It must `preventDefault`**, or the browser also scrolls. `body:has(.player-page)` sets
  `overflow: hidden`, so on the player page there may be nothing to scroll — but the guard is
  about the key's default action, not about whether it currently shows.
- **The listener goes on `document` and must be removed on teardown.** `src/app.js` fires
  `view:teardown` on the outgoing node and `day.js` already listens at line 1240. A document
  listener that outlives its view is the same bug class as a timer that does: the next view
  gets a Spacebar handler for a player that is gone.
- **A dialog must win.** The generate, regenerate and removal dialogs are modals; Spacebar
  with one open should not start playback behind it. Check how those dialogs are mounted and
  whether a guard is needed — this is a hypothesis, not a known fault.

Nothing about this is worth a new preference or a new piece of state.

---

## Point 3 — the silence label blinks

Iteration 56 built the label: `SILENCE_KICKER` in `src/world/chart.js`, rendered as
`.stage-chart-kicker`, which today is:

```css
.stage-chart-kicker {
  margin-bottom: 6px; font-size: .62rem; line-height: 1.3;
  letter-spacing: .02em; color: var(--gold);
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
  overflow: hidden;
}
```

The point asks for the **background** to blink slowly — so a background colour appears where
there is none now, and it pulses.

**The trap is the one this codebase has hit six times**, and it is written up at length in
`CLAUDE.md` under "Everything that animates does so once per beat": *"an animation that starts
on a render replays every second while generation runs, which reads as a loop."* The wait
ticker re-renders once a second while a day generates, the whole stage and its panels are
rebuilt each time, and a **fresh node restarts its CSS animation from zero**. A slow blink on
a node rebuilt every second would sit frozen near the start of its cycle for as long as
generation runs — which is exactly when this label is on screen.

Two shapes the codebase already trusts, and the second is my recommendation:

- **A pure function of progress**, like 4.6a's `ringPose(p)`: no CSS keyframe at all, the value
  computed per frame. That needs a ticker, and this label has none — it is not tied to the
  playhead and should not be.
- **A negative `animation-delay` computed from the wall clock**, so a rebuilt node resumes
  mid-cycle instead of restarting. Self-correcting across re-renders in the same way 4.6a is,
  and it needs no ticker and no view state. `animation-delay: -{(Date.now() % period)}ms`.

Whichever is chosen: **the text must stay legible at both ends of the blink.** The label is
`var(--gold)` on the panel's own ground; a background that pulses toward gold would wash the
text out at the peak. Check the contrast at both extremes rather than only at rest, and do not
restyle `--text-muted` or any shared token to make it work — 5.11's rule.

`.stage-chart-kicker` is already clamped to two lines and the panel has a measured height
budget (5.7, and `tests/ui.html` asserts the panel fits its frame). A background with padding
would grow it; if padding is wanted, measure the panel again.

---

## Point 1 — names outlined inside a thought

### The ambiguity, and it needs stating before any code

Iteration 55 (section 8 point 2) framed the **addressee** on a speech bubble: `entry.toId` is
a structured field, so `→ Corvin:` is a known run of text and the chip goes round it.

**A thought has no addressee.** A reflection or a `because` is private prose with no `toId` at
all, so "the player name is outlined" in a reasoning box can only mean **finding cast names
inside free text**. That is a different mechanism from anything built so far, and it is what
the point is asking for.

It also means the point's premise is only half true today: a bubble frames the person being
*addressed*, not names *mentioned* in the sentence. So there are two readings:

- **(a)** Outline mentioned names inside the thought card's text. This is what the words ask
  for and is the deliverable.
- **(b)** Also outline mentioned names inside spoken lines, which would make the bubble match
  the premise.

**Do (a).** Note (b) in the record as a question for Konrad rather than doing it unasked — it
changes every speech bubble in the game, and the bubble lays its text out by measuring
characters in SVG, which is what made 55 hard. The card is HTML with real line boxes and is a
much easier surface.

### What makes it work, and what makes it dangerous

The card already splits its text into `.thought-word` spans for the karaoke (`thoughts.js`
around line 540), each carrying `is-said` / `is-now`. So the outline lands on a span that
already exists — no new text splitting, and the colour comes from the mentioned player's seat
(`colorOf` / `seatColorOf`, the same source 55 used).

Five hazards, and the middle one is the reason to be careful:

- **Players choose their own names**, and nothing stops a model choosing a word that is also
  ordinary English. `player.name` is null until day 1 sets it, and the cast is whatever they
  picked. A naive match will outline the word "sage" in "that was a sage remark".
  **Match whole words only, case-sensitively against the name as chosen**, and say in the
  record what it does with a possessive (`Corvin's`) — which is a real case, since the span is
  one token including punctuation.
- **A name can be a substring of another name.** Prefer the longest match, or match only whole
  spans, and check both.
- **It must not disturb `followWord`.** The card's scrolling is `offsetTop`-based and
  documented at length: *"`offsetTop`, never `getBoundingClientRect`"*, because a rect is in
  screen pixels while `scrollTop` is in layout pixels and the card animates from
  `scale(.94)`. An outline that changes a word's box — padding, a border, an inline-block —
  changes line breaking and therefore which line a word is on. Keep the line boxes intact, or
  re-measure `.thought-text`'s 215px window, which *"wants to stay a whole number of line
  boxes"*.
- **The highlight must still read.** `is-now` is colour alone (2.17, 4.8, 4.10), and the lit
  word is white and italic. An outline in a seat colour over the lit word must not fight that.
- **Nothing about this may be stored.** `thoughts.js` is pure and derived; the outline is a
  function of the text and the cast, computed at render time like everything else on that card.

Molly can be mentioned too, and she has no seat colour — `HOST_COLOR` is outside the player
palette, exactly as it was for 55's chip.

---

## Point 4 — Molly breaks a Round Table that opens in silence

### What exists

Iteration 56 gave every leg one extra round when it falls silent: the room is told
(`SILENCE_NOTE`), the loop asks again, and a second empty round ends the leg.
`roundOutcome({took, askedAgain})` in `src/sim/intent.js` is the rule and `askedAgain` is read
back off the log.

### What this adds

**On the Round Table only**, and only when the *first* round pair of the phase both come back
empty, Molly says a **fixed line**: is everybody sure, this is their only chance, and then the
game moves on.

- **It is `round-table` and not day 1's choosing.** Day 1 has no vote and its ceremony phase
  is `toad-selection`; `round-table` is the day-2-onwards voting phase. Check the schedule
  rather than trusting this sentence, but do not apply it to both.
- **"Starts with" means the phase's opening**, not any silence later in it. A Round Table that
  talks for four rounds and then goes quiet has had its discussion; the point is about a table
  that says nothing at all.
- **The line is authored.** 5.4's argument, which by now has three precedents (`TOAD_RULES`,
  `WELCOME_RULES`, `INTERVIEW_QUESTIONS`): a generated line here would be a prompt asking a
  model to encourage a room without saying anything it should not, and a constant has nothing
  to leak. It costs no call, and `tests/estimate.html` should assert that the way it does for
  the choosing.
- **Does a third poll follow?** The point says she *asks* them something, which implies an
  answer, and it says "before the game moves forward", which implies the moving-forward has
  not happened yet. So my reading is **yes — one more round, and exactly one.** That is the
  plan's least confident claim and the one to think hardest about: state which reading you
  took and why, and make the bound explicit in the same pure-predicate style as
  `roundOutcome` and `mollyMayComment`. It must be impossible for this to fire twice.
- **The cost is one more metaprompt round on one phase of one day**, plus a free line. Derive
  it, make `estimateCalls` move with the engine (they are deliberately coupled), and quote
  day 2's before and after — noting that **day-2 counts are not reproducible** (iteration 56
  found `ceremonies.js` falls back to `Math.random()` for an illegal vote target, so a
  ten-player day 2 measured 418 and 412 on consecutive runs of the same tree). Day 1 is
  deterministic; if a stable number is wanted, that is where to get it.
- **A scripted day never goes quiet**, so this path is unreachable in a dry run without
  `setFakeSilence(...)`, which iteration 56 added to `fakeModel.js` for exactly this. Use it;
  do not touch `INTENT_URGENCIES`.

---

## What must not break

- **The suite stays green**, six pages, **2307 checks or more** — check master when you branch.
- **`intent.js`, `chart.js` and `thoughts.js` stay pure.** No log, no model, no engine in the
  first; nothing derived reaching the episode in the others.
- **No violent word in any prompt**, with no exception list (`tests/sim.html`). Point 4 adds
  authored text that enters every player's log, which is the same hazard section 8 point 3
  carried — say what a thing *is*, never what it is not (5.8).
- **No live generation, ever.**
- **Nothing in `PROJECT.md` gets renumbered.** Mark the four points `[DONE]` in place. Konrad
  adds sections while work is running — 13 and 14 are already there and are not yours.
