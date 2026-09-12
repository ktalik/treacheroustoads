# Iteration 61 — Who wants to be a Toad

**Points covered:** `PROJECT.md` section 14 (Track the interviews and results), points **1** and
**2** — the whole section.

> **1.** When Molly conducts the first day interviews, show an UI at the top center of the
> screen - permanently floating until the Round Table ends. The UI shows player names, similar
> to the top left UI section. Every name is updated with players' interview answer - whether
> they are interested in joining the Toads team: "wants to join", "doesn't want to join", "no
> preference", colored: red, green, blue. Every value is asked as a structured strict output
> from every model.
>
> **2.** When Molly selects the Toads at the Round Table, the "preferences" UI is updated with
> assigned label: "Toads" (with red background) - similar look to what we use during the
> thoughts box "reasoning" popup.

Read them from `PROJECT.md`, not from here.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly and in one repeating way: confident assertions from
reading rather than from running. 55's was wrong about text measurement in a way that changed
its whole design; 57's about which dimension bound the thing it was about; 58's specified a
mechanism that turned out to be dead code. **Contradicting this plan is a success.** Carry a
**"Where the plan was wrong"** section in the record.

---

## The shape this belongs in

`src/world/roster.js` is the closest precedent and the point names it ("similar to the top left
UI section"). This is the **seventh** module in the `chart.js` / `thoughts.js` / `title.js` /
`roster.js` family, and the family contract is what to follow: **pure, derived from the log,
an HTML layer over `.stage-frame`, an `is-settled` contract, no ticker, and nothing written
anywhere.**

Two consequences worth stating up front:

- **It needs no regeneration.** Everything it shows comes off the log, so a day already
  generated shows the panel on the next reload — provided the preference is on the log, which
  is the whole of point 1's "structured strict output". A day 1 generated before this has no
  preference field and must degrade to something sensible rather than to an empty box.
- **Nothing about it may reach a prompt, a beat, a scene or a personal log.** Same rule as the
  floor chart and the team badge.

---

## Point 1, part one: where the value comes from

`INTERVIEW_ANSWER_SCHEMA` in `src/sim/agents.js:166` already asks for `speech`, `emotion` and
`more` on **every** answer in the chamber. The point says the preference is "asked as a
structured strict output from every model", and the cheapest honest reading is **one more field
on that schema** — an enum of the three values. It costs **no extra call**, which matters
because the Interviews are already the most expensive phase in the game (at ten players, half
of day 1). 2.38's lesson is the precedent: *"it cost one enum, so the rest are cheap too."*

Five things to get right, and the third is the one that will be missed:

- **A schema is a request, not a guarantee.** `schemaViolations()` checks the `required` list,
  but an enum can still come back as something else. Normalise to the three values the way
  `normalizeEmotion` does, and decide what an unusable answer becomes.
- **"No preference" and "not asked yet" are different states**, and conflating them is a bug
  the panel will show on screen for a whole phase. The Interviews are sequential — one player
  at a time — so while the phase runs, most of the cast has no value at all. The panel must
  distinguish *nothing yet* from *no preference*, and a day generated before this iteration is
  the same case as *nothing yet* for the entire cast.
- **Which answer's field counts?** A visit is up to three speeches, and the preference is the
  answer to the **second authored question** — "Do you think you want to be in the Toads team?"
  A player may then speak again. So the field arrives on more than one answer and may change
  between them. Decide the rule (the answer to question 2? the last answer of the visit?), say
  why, and make it a lookup over the log rather than a variable in the loop — iteration 56's
  `askedAgain` is the precedent for reading state back off the log so a resume remembers.
- **Privacy is already correct and must stay so by construction.** The chamber holds Molly and
  one player, so the answer entry's audience is those two; `formatForPrompt` reads only
  `entry.text`, so a value in `detail` reaches no prompt and no other player's log. Put it in
  `detail`. Do **not** put it in the speech text.
- **It must not change what Molly is shown when she picks.** The transcripts already reach
  `chooseToads` through `witnessedByMolly(log, INTERVIEW_PHASE)`. A structured preference in
  `detail` is invisible to that path because it formats `text` — which is right, and worth an
  assertion either way: if she should now see the structured value, that is a different and
  larger change to how she chooses, and nobody asked for it.

---

## Point 1, part two: top centre is the hardest real estate on the stage

This is the part of the iteration most likely to come out wrong, and `CLAUDE.md` has the
numbers:

- **The top third of the frame belongs to the speech bubbles.** *"A bubble is always drawn
  above its frog and the cast stands centre-floor, so the top third belongs to the bubbles"* —
  which is why 2.33 put the floor chart bottom-right rather than top-right, a fault visible
  only in a screenshot.
- **Bubbles reach a long way in.** 5.7 walked a whole Round Table: *"no bubble's right edge
  passes 69% of the frame's width — except Molly's, at 72%"*, and in a twenty-player hall a
  bubble *"reaches back to 32%"*. So the middle of the top band is exactly where a bubble is.
- **The frame is about 1030 × 235 at the owner's viewport**, the caption starts 117px down, and
  the roster's band is about 100px. The roster is **one column** for that reason, and its type
  **scales to fit** with a floor of 8px, past which it prints "and 10 more".
- **The roster yields** to a thought card, a title card and a boat card. The point says this
  panel is "permanently floating", which is the opposite instruction.

So: a ten-row list at top centre, permanently, will sit on top of somebody's speech. Three
directions, and the choice wants measuring rather than taste:

- **A horizontal strip** rather than a column — names in a row with a coloured chip each,
  which is what "top center" can afford. Ten names is plausible at the frame's width; a cast of
  forty is not, and `MAX_SEATS` is 40.
- **Yield like the roster does**, to the cards at least, and accept that "permanently" means
  "for these two phases" rather than "in front of everything".
- **Take the top band and push the bubbles down**, which is `BUBBLE_HEADROOM`'s business and is
  the one option that rezooms every scene in the game. `CLAUDE.md` is explicit that there is
  *nothing left to pay with* there and that a change of that kind is a decision to put to
  Konrad with a number rather than to take.

**Measure the overlap before choosing**, screenshot the result at 1536×760, and if the honest
answer is that it cannot be both permanent and clear of the bubbles, say so with the
measurement and pick the lesser evil rather than quietly shipping an overlap.

**Which phases is it up for?** "Until the Round Table ends" — on day 1 the choosing *is* the
Round Table, and its phase id is `toad-selection` (day 2's voting phase is `round-table`; day 1
has no vote). So the panel spans the **Interviews** and the **choosing**, and is gone by the
evening. Read that off the schedule rather than hardcoding a pair of ids, the way
`overnightPhaseId` reads its phase off `phasesForDay`.

**Three colours, and they go where the other non-seat colours go.** `TEAM_COLORS`, `TEAM_INK`,
`ROBE_COLOR` and `SPOTLIGHT_COLOR` are all in `palette.js` **outside** the player palette on
one argument: a seat colour is what says *who* somebody is, so what says something else comes
from elsewhere. The point's mapping reads as wants-to-join → red, doesn't → green, no
preference → blue, which lines up with Toad red and Frog green. Choose them so the ink on each
is legible (`TEAM_COLORS` records its own 5.0:1 and 4.8:1) and so none is anybody's seat, and
**do not rely on colour alone** — 5.12's chip carries the words for exactly this reason: *"red
and green alone are no distinction to a viewer who cannot tell them apart."*

---

## Point 2: the "Toads" label, and `roleAt` already solves the hard half

The label must appear only once Molly has chosen — and "once she has chosen" is a question
about a moment in the log, which `thoughts.js` already answers:

```js
roleAt(entries, entryId, playerId, { roleBefore })
```

5.12's write-up is worth reading in full, because it contains the trap: **`season.players[n].role`
is the wrong answer that looks right.** It is *current* state, so a panel drawn while rewatching
an earlier beat would show a role the player did not have then. `roleAt` takes the moment off the
log, reads `mollys-mind`'s `detail.toads` or `detail.touched`, and — this is the part that
matters here — **withholds the answer until `detail.eyes: 'open'`**, because both of those sit
inside 2.36's eyes-shut window. That is exactly "when Molly selects the Toads at the Round
Table", already implemented and already tested.

So reuse it rather than writing a second answer to the same question. It lives in `thoughts.js`
today; importing it from there is a little odd but is better than a copy, and if it wants moving
somewhere shared, move it and update both callers in one edit.

**The look is the thought card's chip**: `TEAM_COLORS.Toad` ground, `TEAM_INK` text, the word on
it. Point 2 says "similar look", so use the same tokens rather than new ones.

**The secrecy rule for this phase is the sharpest in the codebase** and it is not relaxed by
this point: *"the stage may show who was touched, the log the players read may not — never add a
room-visible entry, beat or caption that names a Toad here."* This panel is a derived overlay
like the team badge, so it is allowed to show the viewer what the players do not know. Nothing
about it may become an entry. `tests/sim.html` asserts this across a whole generated day 1 by
comparing what a line *says* rather than its audience; keep that check honest.

---

## Cost

**Point 1 should cost nothing** if the preference rides the answer schema, and point 2 nothing
at all. Assert it: `tests/estimate.html` already asserts the choosing's authored rules are free
and that the Interviews' bracket is derived from `interviewCost()`. If the Interviews' bracket
moves, something has gone wrong with the design rather than with the arithmetic.

---

## What must not break

- **The suite stays green**, six pages, **2433 checks or more** — check master when you branch.
  Note that **iteration 60 is in flight** on the competition's budget, `hostTaskFor` and
  `estimateCalls`; you touch `agents.js`, a new world module and the day view, so the overlap
  should be small, but keep your diff tight because somebody merges both by hand.
- **No violent word in any prompt**, no exception list (`tests/sim.html`).
- **No live generation, ever.**
- **`palette.js` keeps the player palette separate** from everything that is not a seat.
- **Nothing in `PROJECT.md` gets renumbered.** Mark both points `[DONE]` in place. Section 15 is
  the owner's and is not yours; he may add more while you run.
