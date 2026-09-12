# Iteration 65 — Four bug fixes

**Points covered:** `PROJECT.md` section 18 — all four points.

> **1.** During the morning chats, one player asked a question to Molly, but Molly is not present
> in the room. Make sure the players have other present agents listed in the context. If this is
> simply a hallucination of a small model (that was a GLM-5.3-FLASH), then we can just simply
> ignore it for now. In the Afternoon chats, that same player again asks Molly.
>
> **2.** Make Molly inform players during the Competition phase that half of the time has passed
> (the action budget for Competition). This should prompt the players to work better than up to
> now.
>
> **3.** The tracking of the players preference - apply the tracking information on the existing
> top-left UI instead - remove the top-aligned position UI.
>
> **4.** The tracking of the preference also doesn't work correctly. No value should appear before
> Molly asks the "do you want to join Toads?" question. Apply the value only after that.

Read them from `PROJECT.md`. **Build in the order 4, 3, 1, 2** — 4 is a real bug with a small
fix, 3 removes what 4 was showing wrongly, 1 is mostly an investigation, and 2 is the only one
that adds behaviour.

---

## A note on this plan

**Everything below that is not a file path or a quoted line of existing code is a hypothesis.**
These plans have been wrong repeatedly in one repeating way: confident assertions from reading
rather than running. **Contradicting this plan is a success.** Carry a **"Where the plan was
wrong"** section in the record.

**Points 3 and 4 undo decisions iteration 61 made deliberately**, three days old, with reasons
written down in `.claude/iterations/61-who-wants-to-be-a-toad.md`. Read that record before
changing either. Konrad has now seen it running, which outranks any argument in it — but the
reasons tell you what will break.

---

## Point 4 — no value before the question is asked

`INTERVIEW_ANSWER_SCHEMA` carries `toad_preference` on **every** answer of a visit, and iteration
61 chose that deliberately: *"a field on one turn gives nothing for half a visit, nothing when
that call fails, and nothing on the comment-reply turn."* The consequence Konrad is reporting is
that a value appears as soon as a player answers **question 1** ("how do you like the game so
far?"), which is before they have been asked anything about the Toads at all.

**The fix that keeps 61's reason intact is to separate asking from showing.** Keep requesting the
field on every answer — that is what makes it robust to a failed call — and record or display it
only from the answer to the **second** authored question onward. The second question is
`INTERVIEW_QUESTIONS[1]`, and the loop already tracks `answered`; `interviewOver` and
`mollyMayComment` both take it, so the state exists.

Three things to decide rather than discover:

- **Where the gate goes: the write or the read?** Not writing `detail.preference` until question 2
  is answered makes the log itself honest and the panel needs no change — but it throws away what
  the model said earlier, and a rewatched day cannot show it. Gating in `preferencesFor` keeps the
  log complete and the panel correct. Prefer the second unless you find a reason; say which and
  why.
- **Which answer wins** once several carry the field. The last one is the obvious reading — a
  player may change their mind while talking — but say it out loud.
- **"Not asked yet" must stay distinct from "no preference".** 61 already separates those, and
  this point makes the first state last longer, so it is now the common case for most of the phase
  rather than a brief flicker.

## Point 3 — fold the values into the roster and delete the strip

`src/world/roster.js` is the top-left panel: `rosterOf(ids, {players, nameOf, modelOf, colorOf})`
returns a row per player with `name`, `model` and `color`, and `fitRoster` scales the type to the
band. `src/world/preferences.js` is iteration 61's strip.

The work is to put the preference (and the Toads plate) on the roster's rows and **remove the
top-centre panel entirely** — the module, its stylesheet block, its layer in `day.js`, its
`fitPrefs` call at the tail of `render()`, and the roster's yielding to it.

**The thing that makes this harder than it sounds is the roster's space budget**, which
`CLAUDE.md` documents with numbers:

> At the owner's 1536×718 the frame is 1030×235 and the caption starts 117px down, so the band is
> ~100px. Two columns need 340px and a bubble in a twenty-player hall reaches back to 32%
> (330px), so the band is one column wide. The type therefore **scales to fit**… `ROSTER_MIN_PX`
> (8) is set so a cast of **ten** is listed in full… Past the floor the last line becomes "and 10
> more".

So the roster is *already* at its limit at ten players with just a name and a model. Adding a
third thing per row makes each row wider (a name, a model, a preference word) or taller (a second
line). Either way the cap moves, and "and N more" arrives sooner — on the owner's own ten-player
cast, in the phase the point is about. **Measure it, at six and ten players, before choosing a
layout.** The levers are an abbreviation instead of the full phrase, the coloured dot idea from
section 19, or dropping the model id while the preference is up; all three are decisions, so put
the numbers in the record and pick one with a reason.

Two things to preserve while doing it:

- **`rosterCapacity` takes `rowPx` from the laid-out row, not from a constant** — the constant
  version was wrong by four tenths of a pixel and clipped the very line that said how many were
  missing.
- **The roster reads the stage's own labels** (`namedOccupants`), which is what keeps a hooded
  Toad off it with no clause about robes. Nothing about this point may make the roster read
  `built.occupants` instead.

And iteration 61's measurements become stale the moment the strip is gone: its clearance table
was about the strip, but the **roster's** own "yields to a title card / thought card / boat card"
rules are still live and now carry the preference too.

## Point 1 — probably not a bug, and the job is to find out

`{{roomPeers}}` is already in **both** `prompts/player-intent.md:20` and
`prompts/player-action.md:17`, filled from `peersIn(roomId, player.id)`. So "make sure the players
have other present agents listed in the context" is, on the face of it, already true — and the
point says so itself: *"If this is simply a hallucination of a small model … then we can just
simply ignore it for now."*

So **the deliverable is an answer, not necessarily a change.** Establish:

- What `roomPeers` actually renders as for a morning-chats prompt and an afternoon prompt — build
  one of each on a generated day and read it.
- **Whether Molly is in it.** She has `host: false` on the afternoon and the morning chats, so she
  is not in occupancy and should not be listed. Confirm that, because the failure mode Konrad saw
  is a player addressing somebody the prompt never mentioned.
- **Whether anything else in the prompt makes her feel present.** The personal log is the place to
  look: she spoke at breakfast, so her lines are in the transcript with her name on them, and
  nothing says she then left. That is a much more plausible cause than a missing peer list, and if
  it is the cause, the fix is a sentence about who is in the room *now* rather than a new field.
- Whether `toId` can even be set to her when she is absent. `applyAction` validates the target
  against `names`, and `names.molly` exists always — so a line addressed to an absent host may be
  *representable*, which would make it a validation question rather than a prompt question.

Report what you find either way. If the honest answer is "the context is correct and the model
made it up", say that and stop — Konrad has pre-authorised that outcome. If there is a real gap,
fix the smallest version of it.

## Point 2 — the halfway call

Molly says, mid-competition, that half the time has gone. Iteration 60 just built the machinery
this sits in: `phaseActions(phase, actionsPerPhase)` is the budget, the competition is judged at
the **top of each round** (`mayJudgeIn`, `mayJudgeTask`), and `actionBudgetNote` already folds the
total into her opening task for section 13 point 3.

Decisions the plan will not make for you:

- **Authored or generated?** An authored line with the number interpolated costs nothing; a host
  turn costs one call per competition. 13.3's number came through `hostTaskFor` as a fact folded
  into a turn she was already taking — there is no turn at the halfway point, so a generated line
  means a *new* call. Cheap either way, but say which and why, and remember `estimateCalls` must
  move with it if it is a call.
- **"Half" of what, exactly.** The budget is `phaseActions`, which since 13.1 is five times the
  configured number; half of that is the action count, not a clock. Fire it **once**, on the round
  where `actionsDone` crosses the half mark — and note that a phase that ends early (13.2) may
  never reach it, which is correct and worth a check.
- **It must not fight the early exit.** She is already being asked "are they finished?" at each
  round top; a halfway announcement is a second thing happening at the same seam. Keep them
  independent and make sure neither can suppress the other.
- **It is a visible line in the room**, so it enters every player's log and every later prompt —
  the price `closeFloor`'s line pays, one more time. Quote it.

---

## What must not break

- **The suite stays green**, six pages, **2622 checks or more** — check master when you branch.
- **No violent word in any prompt**, no exception list (`tests/sim.html`). Point 2 adds authored
  or generated text that enters every log.
- **The Pond Shield stays out of what Molly is shown mid-competition** — `witnessedByMolly`, never
  `log.entries`, the same rule iteration 60's judging call follows.
- **No live generation, ever.**
- **Another agent is working on section 17 right now**, in `prompts/` and `src/sim/agents.js`'s
  `REMOVAL_NOTE` / `ROLE_BRIEFS`. You will touch `prompts/player-interview.md` and possibly the
  two player prompts for point 1 — **keep your diff tight**, do not reformat, and expect somebody
  to merge both by hand.
- **Nothing in `PROJECT.md` gets renumbered.** Mark all four points `[DONE]` in place. Sections 19
  and 20 are the owner's and are not yours.
