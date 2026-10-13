# Iteration 39 — How long will this season be?

**Points covered:** `PROJECT.md` section 6 (Improve the management) point **2**.

> **2.** When creating a season, add a field for setting the total number of players. When
> changing the number of players, provide a quick calculation what will be the estimated number
> of episodes, assuming: 2 Toads are selected day 1, and every day one Frog is removed, and the
> Toads win.

## Built

```
src/sim/rules.js       estimateEpisodes(playerCount) — the walk, stepped day by day against
                       the rules already in the file; REMOVALS_PER_DAY = 2; DAY_REMOVALS
src/views/seasonForm.js  the total-players field; setPlayerCount(n) — grow, or shrink to the
                       last assigned seat and say so; estimateNote(n), exported and pure;
                       MAX_SEATS; the focus the field is handed back after a remount
assets/styles.css      .cast-size / .cast-size-field / .cast-estimate / .cast-size-note
tests/index.html       +15 checks — the table, hand-walked; the agreement with winner()
tests/ui.html          +16 checks — the field, the estimate, and the shrink that refuses
```

Checks: **1501 → 1532**, all six pages green. Both numbers measured on this tree with
`TT_BUDGET=200000`; master was at 1501, not the 1494 the plan quoted — iteration 36 landed in
between.

## The estimate is a walk, not a formula

`estimateEpisodes(n)` builds a cast of `n` seats, deals `toadCountFor(n)` Toads into it, and
then steps:

- **Day 1 removes nobody.** There is no vote (1.23) and no night behind it.
- **From day 2 it removes two Frogs**, in order: the name in last night's envelope, opened in
  the day's *first* phase since 3.1, and then the Round Table's vote.
- **It stops the moment `winner()` says somebody has won**, and it asks after every single
  removal, not once a day — so the last day of a season takes one Frog rather than two
  whenever the second would be a removal past the end of the game.

The last of those three is the point of the whole thing. The loop does not re-implement the
win condition, it *calls* it, so `toads.length >= frogs.length` exists in exactly one place
and the estimate cannot drift from the game the way a closed form would. That is also why
the return value carries `season` — the cast as the walk left it — and why the structural
check in `tests/index.html` is:

```js
check('the estimate ends on a state winner() calls a Toad win',
  EPISODE_TABLE.every(([cast]) => winner(estimateEpisodes(cast).season) === TOAD));
```

The table itself is hand-walked in the test file, never taken from the function's output, and
`REMOVALS_PER_DAY` is asserted day by day off `removalsByDay`.

## The table it produces

| cast | Toads | Frogs | episodes |
|---|---|---|---|
| 5 | 2 | 3 | 2 |
| 6 | 2 | 4 | 2 |
| 7 | 2 | 5 | **3** |
| 8 | 3 | 5 | **2** |
| 9 | 3 | 6 | 3 |
| 10 | 3 | 7 | **3** |
| 11 | 3 | 8 | 4 |
| 12 | 3 | 9 | 4 |
| 13 | 3 | 10 | 5 |
| 14 | 3 | 11 | 5 |
| 15 | 3 | 12 | 6 |
| 16 | 3 | 13 | 6 |
| 20 | 3 | 17 | 8 |

Ten players, which is the season Konrad is running:

```
day 1     7 Frogs, 3 Toads dealt, a name sealed      3 >= 7?  no
day 2     7 -> 6 -> 5                                3 >= 5?  no
day 3     5 -> 4 -> 3                                3 >= 3,  the Toads win
```

## Which reading shipped, and the two numbers

**Shipped: 3 episodes for ten players** — the game as built. The point's own arithmetic gives
a different answer, and it is worth writing all of them down, because this is Konrad's call
and it is a one-line change either way now that both are on screen.

| reading | Toads | Frogs a day | ten players |
|---|---|---|---|
| the game as built (**shipped**) | `toadCountFor(n)` → 3 | 2, from day 2 | **3** |
| the point, read literally | 2 | 1, from day 1 | 6 |
| the point, with the code's day-1 exception | 2 | 1, from day 2 | 7 |
| the point's Toad count replaced by the code's | 3 | 1, from day 2 | 5 |

Two places the point and the code part company, and neither is a rounding difference:

- **"2 Toads are selected day 1."** `toadCountFor` has dealt **three** above eight players
  since 1.23 landed, so the point is exactly right for every cast of 5–7 and wrong for
  precisely the seasons a total-players field is most useful for.
- **"every day one Frog is removed."** A day from day 2 onward removes **two**: the Frog the
  Toads took last night, whose name is opened at breakfast (3.1, and 3.7 merged breakfast
  into the greeting), and the Frog the Round Table votes out that afternoon. Day 1 removes
  neither.

And "the Toads win" is not "no Frogs left" — `winner()` calls it as soon as the Toads are no
longer outnumbered, which is the only definition of winning anywhere in the codebase.

**So the UI says what it assumed**, in a sentence under the number:

> That is **about 3 episodes.**
> Assuming 3 Toads dealt on day 1 for a cast of 10, 2 Frogs leaving every day from day 2 —
> the name in last night's envelope, then the Round Table's vote — and the Toads winning as
> soon as they are no longer outnumbered.

Every figure in that sentence is read back out of the walk (`toadCount`, `removalsPerDay`),
so it cannot describe an estimate other than the one on screen. `estimateNote()` is exported
and pure, and its wording is checked, the way `removalWarning()`'s is.

## Shrinking the cast refuses rather than drops

**Chosen behaviour: the field will never destroy a model the user has already assigned.**
Growing appends empty seats. Shrinking drops empty seats off the end and **stops at the last
assigned one**, then says where it stopped and why:

> Stopped at 8: player 8 has a model assigned. Take assigned players out with ✕ to go lower.

That is `applyDefaults`' rule from the other side — nothing may overwrite a pick — and the
per-row ✕ is still the explicit, deliberate way to take an assigned seat out. The field then
re-reads `draft.players.length`, so it snaps back to the count it really kept rather than
sitting on a number that is not true. The common flow costs nothing: a fresh form has five
seats filled by `applyDefaults` and `DEFAULT_CAST_MODELS` has exactly five entries, so
growing to twelve and back to five drops only empty seats and prints nothing.

The floor is `MIN_PLAYERS`, read from `store.js` and expressed as the input's own `min`
attribute — the same rule the ✕ button has always enforced, not a second one. **No floor
message was added to the view**; the one in the app is still
`validateSeasonConfig`'s, and `tests/ui.html` asserts the attribute rather than any new text.

`MAX_SEATS` (40) is a ceiling on what the *field* will build, so a slipped keystroke cannot
ask for a thousand model pickers. It is not a rule about the game — there is no legal
maximum — which is why it lives in the view and nothing else reads it.

## Two small things the screenshots found

- **The count commits on `change`, not on `input`.** Seats are rebuilt on commit and the whole
  page is remounted, so a per-keystroke handler typing "12" would clamp the "1" to the floor
  and land the "2" on a five. Blur, Enter and the spinner all fire `change`.
- **`focus({ preventScroll: true })`, and the flag that hands the focus back at all.** The
  node the `change` came from is thrown away by the remount, so a field driven from the
  keyboard needs its caret back — and the first version's plain `focus()` scrolled the page
  to the input, which is how it was found: the headless screenshot came back as a blank field
  of dark green with the Cast card scrolled off the top. The user is already looking at the
  field they just typed in; nothing should move.

## Where the plan was wrong

Two places.

### 1. The estimate is not monotonic in cast size

The plan asked for a check that it is. It is not, and the check failed on the first run.
**An eighth player shortens the season**: it buys a third Toad, and a third Toad needs one
fewer Frog removed to stop being outnumbered. Seven players run three episodes and eight run
two.

That is not a bug to smooth over — it is `toadCountFor`'s step showing through, and it is the
most surprising thing the table says — so it is asserted as itself, with `toadCountFor(7)`
and `toadCountFor(8)` named in the same check, and monotonicity is asserted **within** each
Toad-count band instead.

### 2. The plan's own "five" does not come from the point's own numbers

The plan wrote "The point's literal reading — 2 Toads, one Frog a day — gives **five**." Two
Toads and one Frog a day gives **six** (removing from day 1) or **seven** (day 1 exempt); the
five requires the *code's* three Toads combined with the *point's* one removal a day, which
is a mixed reading, not a literal one. The shipped answer of 3 and the disagreement it
records are both unaffected — the gap is 3 against 5, 6 or 7, whichever mixture is meant —
but the record should not quote arithmetic it cannot reproduce. All four readings are in the
table above.

## Left out

- **Nothing in the app uses the estimate outside the configuration screen.** A season already
  running does not carry "3 episodes expected" anywhere, and the season page does not compare
  the days played against it. `estimateEpisodes` takes a player *count*, not a season, so
  giving it a live cast — dealt roles, real removals, a Frog carrying The Pond Shield — would
  be a different function that seeds the walk from `livingToads`/`livingFrogs` rather than
  from `toadCountFor`.
- **The walk assumes the Toads never lose one of their own.** That is what the point asks for
  ("and the Toads win"), and it is the shortest possible season; the *longest* is the Frogs
  voting out a Toad every afternoon, which is a second number nobody asked for. `winner()`
  would answer both; only one is on screen.
- **The Pond Shield is not modelled.** It blocks one Toads Meeting removal, so a season in
  which it is found and used runs one day longer than the estimate. It is optional, it is
  hidden state, and whether Molly hides one at all is a decision a model makes on the
  morning of a day that does not exist yet.
- **A tie at the Round Table is not modelled either.** `tallyVotes` leaves `decided` null and
  hands the call to Molly, who still removes somebody, so the count is unaffected — but a
  vote that removed a *Toad* is the case above.
- **Shrinking is a refusal, not an offer.** A user who wants to go from twelve assigned seats
  to six has to press ✕ six times; the field will not do it for them. The alternative — drop
  from the end and name what was dropped — was rejected because a model in a seat is the
  user's own configuration and `applyDefaults` has never overwritten one. If it becomes
  annoying, the honest version is a confirmation naming the seats, not a silent truncation.
- **`MAX_SEATS` is arbitrary and unenforced anywhere else.** `createSeason` will still make a
  season of any size from a draft built some other way, and nothing has measured what a cast
  of forty does to the isometric rooms, to `estimateCalls`, or to the Round Table's ring.
  The field is the only thing that will not build one.
- **The estimate does not appear in the copy screen's prose.** Copying a season opens the
  same form, so the field and the number are both there and both correct; the page's own
  paragraph still talks only about what does not come across.
