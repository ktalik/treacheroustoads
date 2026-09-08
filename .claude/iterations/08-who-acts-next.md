# Iteration 8 — Who acts next

**Points covered:** milestone 2 point 5 — the real conversational algorithm. Metaprompt
everyone with "do you perform an action?", order the answers by urgency, give one voice
per room to whoever wants it most, let an exact tie interrupt itself, and count
**actions per phase** instead of beats per phase.

One point, one iteration: it replaces the step loop that everything else in `engine.js`
hangs off, and it changes what a day costs by a factor of three.

## Built

```
src/sim/intent.js       new — the whole algorithm, pure and testable from numbers
prompts/player-intent.md new — the metaprompt, and the anti-babbling guidance
src/sim/agents.js       playerIntent(); actionSchema({canTalk}); the floor note
src/sim/engine.js       the step loop becomes a floor loop; canTalk enforced in applyAction
src/sim/session.js      actionsPerPhase; estimateCalls returns a range
src/sim/logs.js         a fourth invisible room, `the-floor`
src/sim/fakeModel.js    answers player_intent; per-schema counters
src/views/day.js        "Actions per phase", and an estimate that speaks in ranges
```

## The algorithm

Each round of a phase:

1. **Everyone present is asked** `{act, urgency 0-100, intent: speak|act|none, because}`.
   Nobody hears an intent, so the round goes out in one `Promise.all`.
2. **`chooseFloor()` picks who acts.** Non-speakers all act — three frogs can haul on the
   same rope at once. Speakers contend: one voice per room, highest urgency. An *exact*
   tie means all of them speak, in a random order, and every one after the first is
   marked `interjecting`.
3. **The chosen act one at a time, highest urgency first.** Each hears the one before, and
   the episode gets each line the moment it exists.

The phase ends when the action budget is spent **or when a round comes back with nobody
wanting anything**. That second condition is the point of the exercise, not an edge case.

## Decisions

- **The metaprompt has to be its own call.** The whole rule is that a frog who wanted the
  floor and lost it does not speak — which is only expressible if we know they wanted it
  *before* they say anything. Folding the intent into the turn would mean throwing away
  answers we had already paid for, and paying for them anyway.
- **`canTalk: false` removes `talk` from the schema enum.** Asking a model nicely not to
  speak gets ignored; taking the word out of the enum does not. `applyAction` refuses a
  `talk` from a floorless player as well, because a JSON schema is a request and not a
  guarantee — the one-voice rule must not depend on provider compliance.
- **Execution is sequential in global urgency order, not concurrent by room.** The old
  loop ran rooms under `Promise.all` for wall-clock parallelism. The spec asks for an
  ordering ("highest importance actions are done first"), and only a handful of frogs act
  per round anyway, so the ordering is now real and the drain happens after every single
  action. That is what finally makes 2.3 stream per line. The parallelism moved to where
  the calls actually are: the metaprompt round.
- **`actionsPerPhase` is a total, across every room.** The spec names the boats
  explicitly — "among 10 total actions in a phase (like 'arrival by boats')". So two boats
  share one budget of 10, where `stepsPerPhase: 2` used to mean two turns *each*. Tests
  that passed 1 had to become 8; at 1 the competition never got picked up and nobody ever
  found the Shield.
- **A ceremony is not a round.** The engine bumps `log.step` before dispatching one, so
  the Round Table's six voices in one room are not mistaken for the floor loop breaking
  its own rule. The test relies on this to tell them apart.
- **A fourth invisible room, `the-floor`.** The urgencies are the only thing that explains
  why a phase went the way it did, and reading them off six `call-log` rows per round is
  useless. One line per round: who was asked, what they claimed, who got it.
- **Per-schema counters in `fakeModel`.** Every branch cycles on `n`, and a single global
  counter made each branch's variety depend on how many unrelated calls the day happened
  to make. Putting a metaprompt in front of every turn moved that count, and "Molly wears
  a face" started failing because her `n` no longer landed on a multiple of three.

## The prompt

The spec asked for recommendations that reduce forced action. `prompts/player-intent.md`
carries: silence is normal and costs nothing; cutting into a two-way conversation is rude
and is remembered at the Round Table; there is no turn order, so "it has been a while" is
not a reason; repeating an unanswered point is low urgency, not high; a direct question or
an accusation is high; handling equipment does not compete with talking, so `act` freely;
and — the counterweight — if a room has just arrived somewhere and nobody has spoken,
someone has to start.

It also says plainly that only one frog holds the floor and that claiming high urgency
cheaply makes it worth nothing later, which is the only part of the mechanism a player
needs to know to play it well.

## Cost

This is the expensive change. Measured on a dry run, day 1:

| Cast | Actions/phase | Estimate | Actual | Breakdown |
|---|---|---|---|---|
| 6 | 10 | 187–533 | **313** | 220 intent + 80 turn |
| 8 | 10 | 220–686 | **381** | 285 intent + 80 turn |
| 6 | 4 | 91–221 | **135** | 90 intent + 32 turn |

Against roughly 96 calls under the old step loop at 2 beats each — about 3.3× — and
**70% of it is the metaprompt**. That is inherent to the design, so `estimateCalls` stops
pretending to be exact and returns `{min, calls}`: `min` assumes every round fills the
budget, `calls` assumes one action per round. The dialog shows both, and says that most
of them are the one-line question and that a quiet phase costs less.

## Tests

`sh run-tests.sh` — all six pages pass. New:

- **index** — 18 checks on `intent.js` alone: clamping, nonsense urgency, `intent: none`
  overriding an eager `act`, the loudest voice alone, an exact tie interjecting, the tie
  broken randomly but reproducibly from a seed, one speaker per room across two rooms,
  parallel non-speakers, global urgency ordering, and the budget cap. Plus seven on the
  metaprompt's text, so the anti-babbling guidance cannot be quietly deleted.
- **game** — never two voices in one room in one round unless the floor recorded an
  interruption; the floor is unreadable to players; every acting frog was metaprompted
  first; a frog without the floor is never offered the word in its prompt; interjections
  actually happen; and a stubbed all-quiet cast proves a silent round ends the phase after
  exactly one round of asking, with zero turn calls.
- **estimate** — rewritten around the bracket: the actual run never exceeds the ceiling,
  the floor rises with the budget, and the ceiling is more than twice the floor.

## What this does not do

A metaprompt round is still a batch. Everyone is asked at once and nothing reaches the
screen until all of them answer, so a round of six looks like one long wait even though
every *action* now streams. Asking them in sequence would make it worse, not better.
