# Iteration 46 — What the game says

**Points covered:** `PROJECT.md` section 5 (Improving the experience) points **2, 4, 6** and
**8**.

> **2.** In the "what are you thinking/feeling" prompt, ask the models to reply with one very
> short sentence.
>
> **4.** After Molly selects the first Toads on the Round Table, make her saying a clear
> statement that she choose "2 or 3 of you as the Toads.", also adding a short explanation that
> the team of Toads, in order to win the game, has to hide their identity, and pretend to be in
> the team of Frogs. For the team of Frogs to win, they need to correctly eliminate all Toads
> during Round Table meetings. The first voting will be the next night. - Make it a static text
> that could be repeated every episode, like hard rules.
>
> **6.** When Molly is prompted to say a riddle/puzzle/short text about upcoming competition
> (saying at the breakfast), prompt her to explicitly say that today there will be a
> competition, and then say her creative line.
>
> **8.** Make sure the prompts explain to the players that the "killing" of the Frogs team is
> not real, is just a removal that happens during the secret meeting of the Toads team, in the
> evening.

## Built

```
src/sim/ceremonies.js   TOAD_RULES — five authored lines, appended after the eyes open
src/sim/engine.js       hostTaskFor: the plain sentence before the tease (6)
src/sim/agents.js       REMOVAL_NOTE on both ROLE_BRIEFS (8); MAX_FEELING_WORDS +
                        shortFeeling(); the clamp on reflection() and passingFeeling();
                        two schema descriptions now ask for one very short sentence
prompts/player-reflection.md   one very short sentence, and why brevity is not caution
prompts/player-passing.md      the same, in the dark
tests/index.html        +13 checks — the rules as text, the shared brief, the clamp
tests/sim.html          +10 checks — the rules inside the choosing's own leak window,
                        the morning's two sentences, the length of a thought, and the
                        one word no other prompt is allowed
tests/estimate.html      +2 checks — the choosing states the rules and spends nothing
```

Checks: **1804 → 1829**, all six pages green (index 766, sim 225, ui 542, game 106,
estimate 31, storage 159). No file changed that a season on disk reads, so nothing here needs
a regeneration to take effect — except, of course, a day 1 that already happened, which has no
rules statement in it because Molly never made one.

Four points, one subsystem: the words the game speaks. Three of them are the same judgement in
different places — **say the rule plainly rather than hoping a model infers it** — and the
fourth is the same judgement inverted: ask for less, and then enforce it.

## Point 4 — the rules, authored, and after the eyes open

`TOAD_RULES` in `ceremonies.js`, five lines, appended as `host` entries immediately after the
line that opens everybody's eyes:

> Two or three of you are Toads now. I will not say which, and I will not say how many — that
> part is the game.
>
> Toads: you win by not being found. Pass for a Frog until there are as many of you left as
> there are of them.
>
> Frogs: you win by voting the Toads out at this table, one name at a time, until none are
> left.
>
> Nobody is killed here and nobody is harmed. A name is read out and that player leaves the
> castle — this table in the afternoon, the Toads in their meeting at night.
>
> The first vote is tomorrow. Sleep well.

**It is a fixed string and that is the whole design.** Konrad asked for "a static text that
could be repeated every episode, like hard rules", which settles it on its own; `endingText()`
(2.40) is the precedent and its second reason applies here twice over. Molly has just this
second decided who the Toads are and she is the only person in the castle who knows. A
generated speech at exactly that moment would be a prompt with the answer in it, asking a
model not to say a name — and a schema description is a request, not a guarantee. There is
nothing to leak from a constant.

Three properties fall out of it being a constant, and the tests state all three rather than
trusting them:

- **It names nobody.** No id, no chosen name, no cast at all reaches the text.
- **It gives no count.** "Two or three of you" is the point's own phrasing and it is a
  *secrecy* property, not a stylistic one: `toadCountFor` knows whether this cast has two
  Toads or three, and the room is deliberately not told which. The check asserts no line
  contains a digit.
- **It says what a removal is** — which is point 8, arriving from the other side. The players
  are each told privately in their brief; this is the room being told out loud, once, by the
  host, on the night it starts to matter. The two texts have to agree, and now do.

**Where it sits was the one real constraint.** `choosingFor` (2.36) reads the window between
`detail.eyes: 'closed'` and `detail.eyes: 'open'` to decide which beat Molly's two circuits
play across, and `beatDuration` holds that beat open for eighteen seconds. A line inside the
window would be a beat she walks through rather than one she speaks. So the statement is
**after** the eyes open, and `tests/sim.html` asserts the first rules line is at exactly
`openAt + 1`.

The secrecy check is the existing one, widened rather than duplicated. `tests/sim.html`'s
choosing block sliced the ceremony `shutAt .. openAt + 1`; it now runs to the last entry
carrying `detail.rules`, so **"nothing the room can see, in the whole ceremony, names a Toad"**
covers the new lines without a word of it being rewritten. That is deliberate: a new check
written specially for these lines could have been written more leniently than the one it sits
beside. There is a restatement of the same predicate on the rules alone underneath it, so a
mis-sliced window cannot make the block pass vacuously.

**It costs nothing**, and `tests/estimate.html` says so rather than assuming it: day 1 is run
for real at two cast sizes with the floor loop switched off, and the `toad-selection` phase is
asserted to make exactly `3 + players` calls — its title line, Molly's host turn, her pick and
one "how do you feel?" each — while the log carries the rules lines. Point 4 adds no call at
either end of the estimate.

One small edit to text that was already there: the eyes-open line used to end "Sleep well."
and now does not, because the statement's last line does. Her sign-off should be the last
thing she says.

## Point 2 — one very short sentence, asked for and then enforced

Both prompts changed together, because it is one question asked in two places: 2.49's
reflection at the end of a phase and 2.50's feeling as Molly passes behind a chair. Both now
lead their instruction list with **"One very short sentence"** in bold, both schema
descriptions say the same, and both had a tail that actively encouraged length — "nothing to
be careful about and no reason to be coy" — which now says the sharper thing instead: *being
brief here is not being careful; say the sharp thing, and say it in one line.*

A prompt is a request, so `shortFeeling()` is the enforcement, and it is `clampToSentence`
with a budget of its own (`MAX_FEELING_WORDS = 16`) — the same mechanism `shortTease` (2.24)
and the title line (5.1) already share, cutting back to the **first sentence** rather than
chopping mid-phrase. A thought cut mid-phrase reads as a fault in the game; a short thought
reads as a short thought.

**One constant for both, not two.** The brief allowed two if one was obviously right, and the
argument for it is that 2.50's answer is never read out — only the emotion is drawn — so its
length "does not matter". That is an argument for not clamping it at all, not for clamping it
differently, and the words are what make the answer a feeling rather than a pick from a list
of twelve. The same question gets the same budget.

The `emotion` field is untouched on both calls; the clamp only ever rewrites the string field
beside it, and only when it is a string.

`fakeModel`'s stand-in reflection is longer than the budget and its passing feeling is not, so
every dry run in the suite walks both branches: `tests/sim.html` asserts every entry in
`the-thoughts` across two generated days is at most sixteen words, and prints the worst one in
the label.

## Point 6 — one plain sentence, then the mystery

2.24 exists because Molly, handed a hint, would talk her way through the entire competition
before anybody had finished eating; `hostTaskFor` therefore gives her the teasing words with
an explicit instruction that they are the *entire* subject. Point 6 adds a fact in front of
that, and the risk was reopening the door 2.24 closed.

It does not, because the added sentence is bounded by the same instruction that bounds the
tease:

> Say two things and nothing else. First, plainly, that there is a competition today: one
> short sentence, no name for it, no time, no hint of what it involves. Then the teasing words
> above, as they are. Then stop. Do not explain the tease, expand it, …

The tease is still clamped by `shortTease`, the morning is still not handed the title, the
plan or the equipment, and the two checks in `tests/sim.html` are written as the pair: one
asserts the plain sentence appears *before* the tease in the real prompt, the other asserts
2.24's constraints are all still in it and that the plan is still absent.

## Point 8 — a removal is a departure

Nothing in the codebase has ever said "kill" — that was checked first, and the grep came back
empty — so this is not about removing violent language. It is about being explicit, because
the *shape* of the thing is a night, a secret meeting and a name, and a model given nothing
will reach for the language it has read a thousand times.

`REMOVAL_NOTE` is one paragraph appended to both entries of `ROLE_BRIEFS`:

> Nobody is killed in this game and nobody is harmed. A removal is a departure: the Toads meet
> in secret each evening and settle on one Frog, and the next morning that player leaves the
> castle and is out of the game. The Round Table does the same thing by vote in the afternoon.
> Talk about it as leaving, never as killing or dying.

On the *brief* rather than in the four prompts that use it, so the two roles cannot drift
apart and a fifth call site gets it free. It reaches the turn, the metaprompt, the vote and
the reflection. `toads-decision.md` needed nothing — it already says "the Frog you want
removed" — and neither did Molly's prompts.

The check worth having is not that the constant contains the sentence (`tests/index.html` does
that, and also that the two briefs' tails are byte-identical) but that it reaches the prompts
of **both** roles on a day where roles exist, which `tests/sim.html` asserts off the day-2 call
log. Alongside it: across every prompt of two whole generated days, the only occurrences of
"kill" at all are the three authored ones — two in the brief and one in Molly's statement.

## Where the plan was wrong

- **"the existing choosing leak checks … a new visible line lands inside a check that already
  exists."** It did not. The ceremony window was `slice(shutAt, openAt + 1)` and the point's
  own instruction is that the statement goes *after* `openAt`, so the new lines fell outside
  the existing checks entirely — the two halves of the brief contradicted each other. Widening
  the slice is what makes the sentence true, and it had to be done deliberately.
- **"Write it beside `endingText` in `engine.js`, or in `ceremonies.js`."** Only the second is
  available: `engine.js` imports `ceremonies.js`, so the reverse would be a cycle.
- **The first draft was three times too long.** Written to the plan's list of four facts it
  came to about 150 words, which at the karaoke's pace is a minute and a half of one frog
  talking — a beat has no upper cap since 2.8, and this is five of them. The point asks for "a
  short explanation". It is about a hundred words now, five lines, one fact each.
- **"Consider whether Molly's and the Toads' own prompts need it too."** They do not, but the
  reason is better than the plan's: Molly now *says* it, so the room hears it and it enters
  every player's log — which is also why the "no prompt says kill" check had to be written as
  three authored phrases rather than two. Her statement reaches the prompts by the ordinary
  route, from the evening of day 1 onwards.

## Left out

- **Nothing measures whether the rules were *understood*.** They are said, they are in every
  personal log from that evening, and the briefs repeat the removal half privately — but
  whether a model plays differently for having been told is prose, the same standing gap as
  "nothing measures whether Molly kept the morning short" (2.24) and whether a title line was
  catchy (5.1).
- **An editor can cut them.** Five visible beats like any others: with no editor — the default
  — `uncutCut` keeps every one, and a season with an editor hands the phase to a model that may
  drop some or all of them, in which case the season has no statement of its rules and no
  partial one either. Protecting particular lines from the cut would be a new rule about what
  an editor is for. Worse here than for a ceremony animation, because a *half*-cut statement
  says the rules wrong rather than not at all.
- **A day 1 already on disk has no statement in it.** It is written at generation time and
  there is nothing in the file to fall back to — unlike section 3 bug 4's marker, there is no
  earlier line that means the same thing. Regenerating the day is the only fix.
- **The rules carry no emotion**, like every other ceremony line (see "Most ceremonies still
  have no faces"). Five host beats with the same `HOST_APPEARANCE` face is the most consecutive
  the game has, and the one place an emotion field would be worth its enum.
- **The statement is day 1 only**, which is what "after Molly selects the first Toads" asks
  for, but the point's own phrase is "repeated every episode". Read as "the same words every
  season", which is what a static text *is*; read as "said again on day 2" it would be a phase
  that recites the rules every morning, which nobody asked for and which the title cards
  already partly do.
- **`shortFeeling` cannot make a model say something short**, only stop it saying something
  long. A model that answers with one 40-word sentence loses everything after the first full
  stop — which is the right failure, but it is still a sentence the viewer half sees on a card.
- **The clamp does not apply to `because`**, the metaprompt's private reason, which is the
  third thing that ends up on an inner-thought card (2.42, 2.41). Point 2 names the "what are
  you thinking/feeling" prompt and `player-intent.md` is a different question with a different
  job; a budget there would want its own number and its own argument.
