# Iteration 14 — A run that survives, and one you can watch

**Points covered:** milestone 2 points 11 (retry a bad answer three times, then ask) and
14 (show an LLM call while it is still in flight).

Paired because both are the call layer: 11 is about a run surviving a hiccup, 14 about
being able to see one happening. Between them they turn a long generation from "a frozen
screen that might be dead" into something legible.

## Built

```
src/llm.js          InvalidJsonError, isRetryable(), withRetry(), CALL_ATTEMPTS
src/sim/agents.js   call() retries and logs every attempt; retryDelayMs seam
src/sim/session.js  inFlight is a Map of outstanding calls, not one
src/views/day.js    pending call rows; a count-aware wait label; "Try again"
assets/styles.css   .log-row.is-pending, .error-actions
```

## Point 11 — three tries, then ask

The reported failure was a model answering a structured request with prose, which threw a
bare `Error` and killed a day worth up to six hundred calls. It is now `InvalidJsonError`,
and `isRetryable()` sorts failures into two piles:

- **Worth another go:** bad JSON, an empty or short-of-contract answer, a timeout, a 429, a
  5xx, a bare `TypeError` from fetch (a network blip).
- **Not:** no key, the user pressing Stop, and any other 4xx — a 400 or a 401 will say the
  same thing three times.

`withRetry()` backs off (800ms, then 1600ms) and calls `onRetry` between tries, which
`agents.call()` uses to write each failure into the call log. That matters: three silent
retries are indistinguishable from one very slow call, which is the exact confusion the
transport line exists to prevent. The successful row then says "after 2 retry(s)", and a
final give-up says "FAILED after 3 attempts".

The "ask for manual retry confirmation" half is a **Try again** button on the error card.
It resumes from the last action checkpoint, so nothing already generated is remade — the
same machinery as "carry on generating" — and it reuses the dry-run flag and action budget
the failed run was started with, rather than silently reverting to a live run.

## Point 14 — calls you can see

Nothing is written to the log until an answer comes back, so a metaprompt round is five or
six calls and thirty seconds of blank screen. `session.inFlight` already existed for the
transport line, but it held **a single call** — whichever started last. That was wrong from
the day the floor loop began asking a whole room at once.

It is a `Map` now, keyed by a per-call id, each entry carrying `{model, who, purpose,
startedAt}`. The log panel draws the outstanding ones as dashed, dimmed `is-pending` rows
that count seconds, and they disappear when the real row is written in their place. The
transport says "5 calls — 12s", timing the oldest, because that is the one holding the
round up.

Two details:

- **The wait ticker re-renders unconditionally while generating.** It used to fire only
  when something was in flight, which meant the pending rows never got the render that
  would clear them.
- **Pending rows only show with hidden rooms on**, like the call log they belong to.

## Decisions

- **The retry policy lives in `llm.js`, the logging in `agents.js`.** `isRetryable` and
  `withRetry` are pure and testable on their own; `agents.call()` owns the call-log rows
  because it is the only place that knows who and why.
- **`createAgents({retryDelayMs})` exists for the tests alone.** A suite that waited out
  the real backoff spent so long that `sim.html` stopped finishing inside the runner's
  budget — which is how the seam got found.
- **In-flight calls are not log entries.** Making them entries would have meant a mutable
  log, and the log is append-only by design — entry ids travel into scenes and checkpoints.
  Drawing them from session state keeps that invariant.

## Tests

`sh run-tests.sh` — all six pass.

- **index** — 20 checks on the policy alone: every retryable and non-retryable class named
  individually; a call that works first time is not retried; one that fails once recovers;
  one that always fails is tried exactly `CALL_ATTEMPTS` times and escapes carrying
  `attempts`; an unretryable failure and an abort are thrown at once; and every retry is
  announced.
- **sim** — a day against a model that fails **every third call** finishes anyway, with the
  retries on the record and real dialogue produced. A model that never recovers stops the
  day after exactly three attempts and writes "FAILED after 3 attempts". And a live session
  against a stub that answers Molly but hangs on the metaprompt round shows **five calls
  outstanding at once**, each naming who and why, with nothing left in flight after `stop()`.
- **ui** — no pending row is left behind once a day finishes, and the call log fills with
  real rows. The in-flight side cannot be observed here: `fakeModel` resolves in a
  microtask, so nothing is ever outstanding across a render. That is why the real check
  lives in `sim.html` against a fetch held open.

## Note

Mid-iteration the disk filled up and writes started failing with ENOSPC. Cause: every
headless Chrome run in this session used a fresh `--user-data-dir=/tmp/x$RANDOM` and never
cleaned it up — about 130 profiles at ~50MB each. Cleared, and CLAUDE.md now says to reuse
one profile directory and delete it.
