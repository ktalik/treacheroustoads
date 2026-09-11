# Iteration 57 — Let them answer her question, and say which player was asked

**Points covered:** `PROJECT.md` section 10 (Another fixes), points **1** and **2** — the whole
section.

> **1.** During The Interviews phase, it usually looks like this:
>    1. Molly asks the player how they like the game
>    2. The player answers
>    3. Molly comments, or ask question.
>   The point 3. is problematic when Molly asks a question and player is not allowed to answer.
>   Let them answer and then continue the Molly's second question.
>
> **2.** In "Asked the player with the lowest/highest intent..." make the word "lowest intent"
> and "highest intent" bold and white. Make the entire text bigger, too.

Two unrelated points in one iteration because both are small and they touch **no file in
common** — 1 is `src/sim/ceremonies.js`, 2 is `src/world/thoughts.js` and the stylesheet. Do 1
first: it is the one with a real trap in it.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
The plans written for this project have been wrong repeatedly and in one repeating way:
confident arithmetic asserted from reading rather than from running. Iteration 55's plan was
wrong about `CHAR_W` in a way that changed the whole design, and 56's was wrong about which
test file its own warning applied to. **Contradicting this plan is a success.** Re-measure
every number in it, and carry a **"Where the plan was wrong"** section in the record.

---

## Point 1 — the player answers her question

### What happens today

`runOneInterview` in `src/sim/ceremonies.js` is one `for (;;)` loop, and the order inside it is:

```js
for (;;) {
  const question = answered < INTERVIEW_QUESTIONS.length ? INTERVIEW_QUESTIONS[answered] : null;
  if (question) { molly(question); … }          // 1. the scripted question, if one is left
  answer = await agents.interviewAnswer(…);     // 2. the player answers
  … spoken += 1; if (question) answered += 1;
  if (interviewOver({ spoken, answered, more })) return;
  comment = await agents.interviewComment(…);   // 3. "Molly may comment if she wants"
  if (comment?.comment) molly(comment.comment, …);
}
```

So after her comment the loop goes straight back to the top, `answered` is still 1, and **the
second scripted question is asked immediately**. Her comment and her next question come out
back to back, and the player answers the *scripted* one. If the comment was a question, it is
simply never answered — which is exactly what Konrad describes.

### What it must become

The player gets a turn after a comment, before the next scripted question. The shape to aim
for, per visit:

```
Q1 → answer → (comment) → answer → Q2 → answer → out
```

**The bound is the thing to get right, and it is the whole risk in this point.** Today
`interviewOver` returns `false` whenever `answered < questions`, and that is deliberate — it is
what guarantees both questions are always asked, which the point behind 7.1 states as a flat
fact ("Molly asks every player 2 questions"). Read the comment above `interviewOver`; it is
carefully argued and it must keep holding.

The hazard this point introduces: if every comment earns the player another turn, and she is
free to comment again after that turn, a visit can loop on comments and **never reach the
second question** — because `answered` never advances and the speech cap cannot stop it while
`answered < questions`. That would turn 7.1's guarantee off, silently, for a model that likes
to chat.

**Recommendation, to be checked rather than taken: at most one player response per comment.**
A comment earns exactly one answer, and after that answer the loop goes to the scripted
question rather than offering her another comment. That bounds the visit by construction and
keeps the "both questions asked" invariant true for the same reason it is true now.

Whatever the rule turns out to be, it belongs **in the same pure predicate style as
`interviewOver`** — that file's checked-as-arithmetic shape is worth keeping, and the record
should say which function states the rule.

### The cost — the plan's guess, and it may be wrong

`MAX_INTERVIEW_SPEECHES` is 3 and `interviewCost()` derives a visit's price as
`2 × answers - 1`, from "the player answers between `questions` and `maxSpeeches` times, and
Molly gets one chance to respond before each answer after the first".

**My arithmetic says this point costs nothing**, and I am not confident in it. Under the
recommended rule a visit is: answer 1, comment, answer 2 (to the comment), question 2, answer 3
— three player speeches and two comments, which is five calls, which is exactly what
`interviewCost` already calls the maximum. The speech cap absorbs the new turn rather than
adding to it.

**If that is right, it is worth saying out loud in the record**, because it means the point
changes the *shape* of a visit without changing its price. **If it is wrong, `interviewCost`
must move and `estimateCalls` with it** — the two are deliberately coupled so they cannot
drift, and `tests/estimate.html` asserts the Interviews' bracket. Derive it, then measure it,
and quote day 1's before/after counts either way.

Note that the Interviews are already the most expensive point in the file — at ten players,
half of day 1 — so a change that lengthened a visit would be felt.

### What must not break

- **Both questions are always asked.** That is 7.1's stated fact and `interviewOver`'s whole
  argument. Check it directly, on a real generated day, at the cast sizes the suite uses.
- **The chat slice stays narrowed to the room.** `chat()` filters
  `log.entries.slice(from)` by `roomId`, and the comment above it explains why in the
  strongest possible terms: a bare slice includes `call-log` rows, whose *text* names the model
  that served them, and the first version of this phase put a model id straight into the next
  prompt. `tests/sim.html`'s sentinel run caught it. Anything that reshapes this loop must
  leave that filter alone.
- **A failed answer ends the visit, not the day**; an `AbortError` is rethrown because that is
  the user pressing Stop.
- **A visit still cannot be resumed part-way** — ceremonies emit no action checkpoints. That is
  a standing limitation already in "Still to build", not something to fix here.

---

## Point 2 — the card's title says which band, loudly

### What is there now

`src/world/thoughts.js`:

```js
export function askedTitle(band) {
  return `Asked the player with the ${band} intent what they are thinking.`;
}
```

rendered by `el('div', { class: 'thought-title' }, card.title)` — a **plain text node** — and
styled:

```css
.thought-title {
  font-size: .66rem; letter-spacing: .06em; text-transform: uppercase;
  color: var(--text-muted); text-align: center;
}
```

### Two words cannot be emphasised inside a string

The title has to stop being one string and become **parts**, the way
`estimateNote()` does (6.2a): *"Parts rather than a string the view picks a number out of — a
regex over your own sentence breaks on the next pluralisation."* That precedent is exact and
the reasoning transfers without modification. Do not build markup inside the string and do not
match the band back out of the finished sentence.

Two things go with it:

- **`innerTitle` has no band**, so whatever shape is chosen must render a title with no
  emphasised part at all, and the 2.42 card must look untouched.
- **`card.title` is asserted as a whole string** in `tests/index.html` (around line 4554) and
  `tests/ui.html` (around line 1768). Those checks are about the **wording the point asked
  for**, so the sentence must still read identically; how they reach it is yours to change.

### "Bigger" has a ceiling, and it is measured

This is the part to be careful about. From `CLAUDE.md`:

- The card's height is set by the **frog column**, not the text (4.7), and the card is already
  at its own `max-height: calc(100% - 32px)` at the owner's viewport.
- 5.12's team chip is **20px** and "deliberately the smallest thing that holds two words"
  precisely because of that — *"the frog column already sets the card's height and the card is
  within a few pixels of its own max-height at the owner's viewport"*.
- `tests/ui.html` measures the chip and **asserts the card still fits its frame**.

So the title growing is not free. Measure the card at 1536×760 before and after, keep that
check green, and if the title cannot grow as much as it wants, say so with the number rather
than quietly picking a smaller one.

`.thought-text` is a **215px window that wants to stay a whole number of line boxes**, because
`lineScroll` snaps `scrollTop` to them. If anything about the title's size pushes on that
window, the window's height and the line height have to stay commensurate or the karaoke's
scrolling drifts. Check it rather than assuming the title and the body are independent.

### White, and what white means here

`--text-muted` is the token for every caption, label and timestamp in the app, and 5.11 is
emphatic that it must not be restyled to fix one box. The emphasised words want the plain text
colour, not a new token — check what the stylesheet already calls full-strength text and use
that. The unemphasised remainder of the title stays `--text-muted`, which is what makes the two
words stand out at all.

---

## What must not break, both points

- **The suite stays green**, six pages, **2240 checks or more** — check what master says when
  you branch.
- **No live generation, ever.** `fakeModel` answers every schema.
- **Nothing in `PROJECT.md` gets renumbered.** Mark both points `[DONE]` in place. The owner
  edits that file while work is going on — section 11 is his and is none of this iteration's
  business.
- **`thoughts.js` stays pure and derived.** Nothing about a card reaches the episode, a scene,
  a beat or a prompt.
