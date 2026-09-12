# Iteration 57 — Let them answer her question, and say which player was asked

**Points covered:** `PROJECT.md` section 10 (Another fixes), points **1** and **2** — the
whole section. Both `[DONE]`.

> **1.** During The Interviews phase, it usually looks like this:
>    1. Molly asks the player how they like the game
>    2. The player answers
>    3. Molly comments, or ask question.
>   The point 3. is problematic when Molly asks a question and player is not allowed to answer.
>   Let them answer and then continue the Molly's second question.
>
> **2.** In "Asked the player with the lowest/highest intent..." make the word "lowest intent"
> and "highest intent" bold and white. Make the entire text bigger, too.

Two unrelated points in one iteration because both are small and they touch no file in
common. Point 1 landed and was committed on its own before point 2 was started.

**Suite: 2240 → 2261 checks, six pages green** (index 976→985, sim 260→260, ui 636→645,
game 130→133, estimate 48, storage 190), run against this worktree on `TT_PORT=8793`.

---

## Point 1 — the player answers her question

### What was wrong

`runOneInterview` in `src/sim/ceremonies.js` put her comment at the **end** of its
iteration, so the loop went straight back to the top and her next scripted question came
out on top of it. When the comment was itself a question — which is most of the time, since
a host "mainly asking" phrases a nudge as one — it was simply never answered.

### What it is now

```
Q1 → answer → (comment) → the answer to that → Q2 → answer → out
```

`replyTo` is the whole of it: a turn is either one of her two scripted questions or the
player answering the comment she has just made, never both. `question` is null on a reply
turn, `answered` does not advance on one, and the player's prompt gained a **third** case
for it — the comment quoted back the way a scripted question already is, with "answer her,
and if that was a question, answer the question". A `null` comment (she says nothing, which
is a real answer to `INTERVIEW_COMMENT_SCHEMA`) leaves the loop exactly where it was: on to
her next question.

### The bound, which was the whole risk

`interviewOver` returns **false** for as long as a question of hers is unasked. That is
deliberate and is what makes 7.1's "Molly asks every player 2 questions" true rather than
likely — but it means the three-speech cap **cannot fire in that window**. If a comment
earned a reply *and* a reply earned a comment, a visit could have chatted for ever between
question one and question two, bounded by nothing at all.

`mollyMayComment({ spoken, answered, answeredQuestion })` is the rule, pure and exported
beside `interviewOver`, with two clauses:

- **A reply never earns a comment.** One reply per comment, and then back to the script —
  which is also literally what the point asks for ("let them answer and then continue the
  Molly's second question").
- **The reply and the questions still to come both have to fit inside the cap.**
  `spoken + 1 + (questions - answered) <= maxSpeeches`. A reply *is* a speech and it spends
  the cap, so `maxSpeeches` must be at least `questions + 1` for the shape to fit. Derived
  rather than asserted somewhere, so tightening either constant suppresses the comment
  instead of quietly pushing a visit past its own limit.

The second clause is **inert at the real constants** — after Q1 it is `1 + 1 + 1 <= 3` and
after Q2 `2 + 1 + 0 <= 3`, both landing exactly on 3 — which is why nothing about the
visible shape changed for it. Every path through the loop was enumerated and the longest is
three speeches, the same as before:

| path | speeches | calls |
|---|---|---|
| Q1→a, comment null, Q2→a, no more | 2 | 3 (min) |
| Q1→a, comment said, reply, Q2→a | 3 | 4 |
| Q1→a, comment null, Q2→a, more, comment, reply | 3 | 5 (max) |

### The cost — the plan's least confident claim, and it holds

`interviewCost()` still returns **3..5**. The reply is paid for out of the three-speech cap
rather than added to it.

But its **derivation had to change even though the number did not**, and that is the thing
worth writing down. The old one was `2 * answers - 1` — "the player answers between
`questions` and `maxSpeeches` times, and Molly gets one chance to respond before each
answer after the first" — and a reply is now an answer with *no* comment before it, so that
sentence is false. The honest derivation is two separate bounds:

- `min = questions + (questions - 1)` — she gets her chance after every answer but the
  last, which is the one that ends the visit.
- `max = max(questions, maxSpeeches) + questions` — the whole speech cap, plus every chance
  she has to comment, and there are exactly `questions` of those because a comment is only
  ever offered after an answer to a question.

At (2, 3) that is 3..5 and at the parameterised (3, 4) the existing check asks for 5..7,
which both forms happen to give — the two disagree only when `questions` and `maxSpeeches`
are not adjacent (at (2, 5) the old form says 9 and the reachable maximum is 7).

**Measured**, day 1 at ten actions a phase, no editor: **495 → 496** at six players and
**620 → 621** at ten (with an editor, 506 → 507 and 631 → 632). The estimate's bracket did
not move at all (305..845 at six, 316..1287 at ten). That **+1 is the stand-in cycle landing
differently, not the shape costing more**: interview calls went 26 → 27 at six players with
answers 15 → 17 and comment calls 9 → 8 — three of the six visits changed which of the two
stop clauses ended them. `fakeModel`'s counters are per schema, so nothing else in the day
shifted; the visible beats of the phase went 42 → 43 at six and 68 → 69 at ten.

The per-visit shapes on a dry run, before and after, are the clearest picture of it:

```
before:  [say3 c1] [say2 c1] [say3 c1] [say2 c1] [say3 c1] [say2 c1]
after:   [say3 c1] [say3 c1] [say2 c0] [say3 c1] [say3 c1] [say3 c1]
```

### What was kept

- **`chat()`'s filter on `roomId` is untouched.** A bare `log.entries.slice(from)` includes
  `call-log` rows and a call-log row's *text* names the model that served it, which is how
  the first version of this phase put a model id into the next prompt of the same
  conversation. Reshaping the loop did not go near it.
- A failed answer still ends the visit rather than the day; an `AbortError` is still
  rethrown.
- Both questions are still always asked, and nobody speaks more than three times —
  `tests/game.html` asserts both on a real generated day, as it already did.

### Checks

- `tests/index.html` — `mollyMayComment` both ways, each clause on its own, and
  `MAX_INTERVIEW_SPEECHES >= INTERVIEW_QUESTIONS.length + 1` so the arithmetic clause is
  provably the reason the shape fits.
- `tests/game.html` — on the generated day: she commented at all (non-vacuous), the next
  line after **every** comment is the player speaking, and a comment that falls between the
  two questions is answered *and* followed by the second question two lines later. Read per
  visit, because "the next line is a say" alone cannot tell an early comment from a late
  one.

---

## Point 2 — the card's title says which band, loudly

### Parts, not a sentence

`innerTitle` and `askedTitle` in `src/world/thoughts.js` return **a list of runs**
(`{text, strong?}`) rather than a string, `titleRuns` is the one normaliser and `titleText`
the one joiner. 6.2a's `estimateNote` is the precedent and its reasoning transfers whole:
building markup into the string puts HTML where a `textContent` reads it, and matching the
band back out of the finished sentence is a regex over your own prose.

A list rather than named slots, so a later title wanting two emphasised runs needs no new
shape, and the renderer is one `map` with no branch about which kind of title it has. A
plain run is a bare text node, so the 2.42 card — which has no band in it — draws exactly
the markup it always did.

`card.title` was asserted as a string in five places across four test pages; all now go
through `titleText`, and the **sentences are byte-identical**, which is the thing those
checks are actually about. Two `tests/ui.html` fixtures that hand-wrote a title string now
call `innerTitle`, which is better anyway: a fixture cannot drift from the real wording.

### "Bold and white" is `var(--text)`, and that was settled by precedent

`.thought-title-strong { color: var(--text); font-weight: 800 }`. `--text` (#e7f2ec) is what
this stylesheet calls full-strength text and is what 5.7 gave the **ballot's own title** for
exactly this reason — the same kind of uppercase label, one panel over. Not `#fff`: that
literal belongs to the karaoke's lit word (2.17), where white is one rung of a three-way
ladder and means "this word, now". And `--text-muted` is untouched, which is 5.11's rule —
the muted remainder of the sentence is what makes the band stand out at all, and darkening
every caption in the app to emphasise two words is the trade that point forbids.

### "Bigger" has two ceilings and they are different numbers

Both measured at the owner's real frame (1030 × 330), with a probe built to that size —
**not** `tests/ui.html`'s own layout, whose frame is 670px tall because that page mounts the
day view outside the fixed-height player shell. That distinction matters: the existing "the
card fits its frame" check has been passing against 670px of room.

**The height ceiling is zero, and it is worse than `CLAUDE.md` said.** A long reflection
with an emotion face on it wants **317px** inside a `max-height` of **298px**. The card has
*no* slack — it is already over — and the face hangs 20.5px below the card's bottom border
at the owner's viewport. That is pre-existing (4.7's note, one step worse for 4.9's identity
row and 5.12's chip) and is recorded under "Left out" below.

**The size ceiling is the wrap, not the height.** The card is `min(860px, 92%)` and its
padding leaves the title **812px** of measure. The longest line the game produces — "Asked
the player with the highest intent what they are thinking." — measures:

| size | plain | band bold | one line? |
|---|---|---|---|
| .66rem (16.47px) | 618.1 | 634.4 | yes |
| .72rem (17.97px) | 674.4 | 692.2 | yes |
| .78rem (19.47px) | 730.3 | 749.6 | yes |
| **.8rem (19.97px)** | 749.1 | **768.9** | **yes** |
| .85rem (21.22px) | 796.0 | **817.0** | **no** |
| .9rem (22.46px) | 842.9 | 865.1 | no |

So **.8rem** is the largest size that keeps this on one line — a 21% increase — and the
emphasis is what decides it: at .85rem the plain sentence fits and the bold one does not.
Two lines would be worse than small type; it is the thing 4.7's wider card was bought to
stop, because a second line pushes the card into its own cap.

### …and the 21% is funded out of the leading, not taken

`.thought-title` carried no `line-height` of its own, so it inherited the body's 1.6 —
ten pixels of leading a single uppercase label cannot use. The same lever
`.stage-chart-title` pulled for 5.7, with the same comment already in the file. At
`line-height: 1.2`:

| | old | new |
|---|---|---|
| font | 16.47px | **19.97px** |
| line box | 25.53px | **23.96px** |
| worst card, natural height | 317px | **315px** |

The title is a fifth larger and the card is 1.5px **shorter** than before. Nothing else on
it moved, and the pre-existing overflow is 2px smaller than it was.

### Screenshot verdict

Taken at the owner's frame geometry: **HIGHEST INTENT** / **LOWEST INTENT** read
unmistakably as emphasised against the muted remainder, the whole line is visibly larger,
and it stays on one row in both bands. The one thing the picture also shows is the emotion
badge sitting on the card's bottom border — the pre-existing overflow, unchanged in kind and
2px better in degree.

### Checks

`tests/index.html` (data): the runs' shape, that the band is the one emphasised run in each
of the two titles, that the 2.42 title is a single plain run, that an emphasised run is a
node of its own while a plain one is not, and that `titleText` joins them to the wording the
point asked for.

`tests/ui.html` (computed style and a layout, in a 1030 × 330 probe): the band is bold and
`var(--text)` against a muted remainder, `--text-muted` is what it always was, the type is
bigger than the .66rem it was, the leading is a label's 1.2, the widest title lands on one
line — **and** a `nowrap` clone of the same node is within 10% of the measure it has, so the
one-line check cannot pass by the type being tiny — and the bigger row is shorter than the
smaller one was at the body's leading, which is the whole of "funded".

---

## Where the plan was wrong

- **Point 1 does not cost "nothing", it costs +1 call on a dry run**, and the plan was right
  about the reason and wrong about the reading. `interviewCost` is unchanged at 3..5 and the
  *estimate* did not move a single call — but the measured day did, 495 → 496 and 620 → 621,
  because three of six visits now end on the other stop clause and the stand-in answers land
  differently. The plan said "this point costs nothing"; the honest sentence is "the bracket
  is unchanged and the measured count moves by one, for a reason that is the harness rather
  than the shape".
- **`interviewCost`'s derivation had to change even though its numbers did not**, which the
  plan did not consider as a possibility — it framed the question as "if it is wrong,
  `interviewCost` must move". The formula moved; the answer did not.
- **The plan's recommended rule was one clause and the right rule is two.** "At most one
  player response per comment" is necessary and not sufficient: it says nothing about the
  reply *spending* the speech cap, so at a tighter `maxSpeeches` a visit would silently run
  to `questions + 1` speeches past its own limit. The arithmetic clause is inert today and
  is the half that makes the bound derived rather than asserted.
- **`CLAUDE.md`'s "within a few pixels of its own max-height" understates it.** The card is
  **over** its cap by 19px in the worst realistic case, and the emotion badge hangs 20.5px
  below the border. The plan repeated the "few pixels" figure; the measurement says the slack
  is negative.
- **The plan expected the height to be the binding constraint on the title's size. It is the
  wrap.** Height turned out not to bind at all once the leading was corrected — the new
  title is *shorter* than the old one. What actually stops .85rem is 817px of ink in 812px of
  measure, and the bold half of the point is what puts it over.
- **The plan pointed at the wrong risk for `.thought-text`.** It warned that the title might
  push on the 215px window's commensurability with its line boxes. It could not: the title is
  a grid row of its own and the window has a `max-height` in px. Nothing about `lineScroll`
  was touched and no check of iteration 29's moved.
- **The plan's file list for point 2 was short by two pages.** It named
  `tests/index.html` and `tests/ui.html`; `tests/sim.html` also read `card.title.startsWith`
  (inside 5.10's per-leg card tally) and threw at check 245, which reported as `CUT OFF`
  rather than `FAIL` — the failure mode `CLAUDE.md` documents. That is the same shape of
  miss iteration 56's plan made about which test file its warning applied to.
- **The plan said `tests/ui.html` is where the card's frame fit is measured**, which is true
  and misleading: that page's frame is 670px, not the owner's 330px, so the check there is
  much weaker than it looks. The measurements in this record come from a probe sized to the
  owner's frame, and the new ui.html block builds one.

---

## Left out

- **The thought card overflows its own `max-height` at the owner's viewport, and did before
  this iteration.** A long reflection with a face wants 315px against a cap of 298 (317
  before), so the emotion badge is drawn about 17px below the card's bottom border. It is
  legible and reads almost as a deliberate hanging badge, which is presumably why nobody has
  reported it. The levers are the 215px text window (four line boxes instead of five gives
  back 43px), the face row, or 4.9's identity row. Not touched here: the point was the title,
  and this iteration made the number 2px better rather than worse.
- **`tests/ui.html`'s "the card fits its frame" checks run against a 670px frame**, because
  that page mounts the day view outside the fixed-height player shell. They are true and they
  are not the owner's case. The new block in that file uses a 1030 × 330 probe for exactly
  that reason; the older checks were left as they are.
- **In a frame narrower than about 883px the title takes two lines.** The card is
  `min(860px, 92%)`, so below that the measure drops under the 813px the bold line needs. The
  owner's frame is 1030px and a narrower one is a dragged log column. Same shape of
  limitation as 5.13's "in a frame narrower than about 780px the two cards touch"; making the
  title responsive would be a change to every card in the game.
- **There is nothing left to give the title.** .85rem wraps, and the height it would want is
  no longer available either — the leading has now been spent, so a further increase has to
  come out of the text window, the frog column or the card's own cap. That is a decision to
  put to Konrad with the number rather than to take.
- **Molly's comment prompt still says "You have two questions to ask and you have just heard
  an answer."** That is true of every beat it is sent on — a comment is only ever offered
  after an answer to a question — but it was already slightly off for the *second* comment,
  where she has no questions left. Pre-existing and untouched.
- **Nothing measures whether the reply is a reply.** The prompt quotes her comment and asks
  for an answer to it; whether the model answers the question or changes the subject is
  prose. Same standing gap as 2.24, 5.1 and the rest of 7.1.
- **A visit still cannot be resumed part-way** (7.1). Ceremonies emit no action checkpoints,
  so the whole phase is replayed — and a visit is now up to two lines longer, which makes the
  replay marginally more expensive and no less correct.
- **A day 1 already on disk still has the old interview shape**, with her comments
  unanswered, because that is what its log says happened. Regenerating the day is the only
  fix, exactly as after 3.1, 3.7, 5.9 and 7.1. **The card's title, by contrast, needs no
  regeneration at all** — it is derived at render time, so every day already on disk shows the
  new one on the next reload.
- **The title's emphasis cannot be turned off**, like everything else on this stage.
- **`titleRuns` tolerates a bare string**, which nothing in the game produces — `card.title`
  is always built by `innerTitle` or `askedTitle` and is never stored. It is there so the
  joiner and the renderer cannot disagree about what a title is, not for a legacy case.
