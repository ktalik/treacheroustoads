# Iteration 21 — The answer was in there all along

**Point covered:** milestone 2 point 35.

> I think I tried 10 times in a row for this model, and it always returns wrong JSON like
> this. How to solve this?
>
> "Generation failed. Model anthropic/claude-haiku-4.5 returned invalid JSON for a
> structured request: JSON.parse: unexpected character at line 1 column 1 of the JSON data
> — Try again (gave up after 3 attempts)"
>
> Btw. do you think this debug info is sufficient?

Two deliverables in one point: **stop the failure happening**, and **answer the question
about the debug block by fixing it**. The short version of the answer is *no, it was not
sufficient* — see the last section.

## Built

```
src/llm.js            extractJson() and the brace scanner; buildStructuredRequest() and the
                      three rungs; escalationFor / structuredModeFor / modelHealth /
                      resetLlmMemory; InvalidJsonError keeps the raw text; callInfo on
                      every error; the provider-constraint escape hatch in isRetryable
src/sim/agents.js     the attempt number goes down to the call; the FAILED row keeps the
                      response and the call's identity; a salvaged answer says so
src/sim/session.js    callModel forwards `attempt` to chat()
src/views/day.js      debugReport(): the "OpenRouter call" section, the model-health
                      section, and the raw response for a parse failure; the error card
                      falls back to callInfo when there is no refusal to parse
tests/index.html      +34 checks: salvage, the evidence on the error, the three rungs
tests/sim.html        +21 checks: chat() against a stubbed fetch, and a whole session
                      failing through to the view
tests/ui.html         +8 checks: the new fields in the debug block
```

## Diagnosis — why ten in a row

The error message is more precise than it looks. **"Unexpected character at line 1 column
1" means there *is* a character there and it is not `{`.** An empty answer gives a
different complaint ("unexpected end of data"), and `chat()` catches that case separately
as `EmptyResponseError`. So the model was not silent and it was not truncated: it replied
with **prose, a markdown fence, or reasoning wrapped around a perfectly good object**.

Four things then conspired:

1. **`chat()` parsed the content completely raw.** `JSON.parse(text)` with no fence
   stripping and no attempt to find the object inside the text. A ` ```json ` fence — the
   single most common way a model formats JSON — failed on character one.
2. **`response_format: json_schema` was sent with no provider constraint.** CLAUDE.md
   already records that `strict` is honoured by the *provider*, not by OpenRouter. A
   request routed to a provider that ignores the response format comes back as ordinary
   chat prose, and which provider serves a given model id is not fixed.
3. **The three retries sent a byte-identical request.** `withRetry` repeated the same
   attempt, so a deterministic formatting failure failed three deterministic times. That
   is why the owner's "10 times in a row" always lost: it was one failure repeated thirty
   times, not thirty chances.
4. **The evidence was thrown away.** `InvalidJsonError` kept the *parser's* complaint and
   discarded the content, so ten failures taught nobody whether it was a fence, a
   preamble, a refusal or a wall of reasoning.

The two quoted blocks confirm it is not a model problem: one is
`anthropic/claude-haiku-4.5` on a `turn` call, the other `z-ai/glm-5.3-flash` on an
`intent` call. Two vendors, two providers, the same character position. That is the
*request* and the *parse*, not one bad model.

## The fix, in four layers

Each layer defends against a different thing, and they are deliberately ordered cheapest
first.

### 1. Salvage before failing — `extractJson()`

Candidates are tried in order of how likely they are to be the answer: the whole text,
then each ``` fenced block, then each balanced `{…}` span embedded in prose. The first one
that parses wins — **unless a later one satisfies the schema and it does not**, which is
how a reasoning model that shows its working ("first I considered `{"action":"nothing"}`
but…") lands on the real answer rather than on an example it talked about.

Two rules it keeps:

- **Salvage, never repair.** Whatever is extracted still has to `JSON.parse` on its own.
  Nothing guesses at a missing brace or a trailing comma. A half-understood answer is
  worse than a failed one, because it reaches the log as a line somebody said.
- **A brace inside a string is not a brace.** The extractor is a scanner, not a regex: it
  tracks string state and escapes. `{"speech":"a { and a } "}` is one object, and a test
  says so.

A salvaged answer is a working call *and* a warning: the call-log row says "JSON recovered
from a fence", and the model's escalation floor rises so the next call asks harder.

### 2. Escalate across retries — `buildStructuredRequest()`

Attempt 1 is byte-for-byte the request that has always been sent. After that:

| Rung | What it asks |
|---|---|
| 0 | `response_format: json_schema`, `strict: true`. |
| 1 | the same, **plus `provider: {require_parameters: true}`** so OpenRouter routes only to providers that will actually apply the response format, **plus** an instruction in the prompt for the ones that half-apply it. |
| 2 | **`response_format: {type: 'json_object'}`** with the schema's keys written into the prompt. Some providers support the simple JSON mode and not the schema one — and this rung carries no provider constraint, so it is also the widest routing. |

`require_parameters` is a real OpenRouter provider-routing field ("Only use providers that
support all parameters in your request"), confirmed against their provider-routing
documentation rather than invented; `json_object` appears in OpenRouter's own example
alongside it.

The constraint has one failure mode worth naming: asking for it can leave a model with
**no** eligible provider, which comes back as a 4xx that would otherwise be final. So when
we sent the constraint and got a 4xx, the model is added to `constraintRejected` (it never
gets the constraint again) and the error is marked `providerConstraint`, which is the one
4xx `isRetryable()` says yes to — the next attempt does not send it.

**The ladder has a memory.** `structuredModeFor(model)` is the rung a model's calls *start*
on. A model that ignored the response format once starts the next call one rung higher, so
a day does not pay for the climb on all 313 calls. This is the part that most directly
answers "ten times in a row": after the first failure, every later call to that model is
already asking differently.

### 3. Keep the evidence

`InvalidJsonError` now carries `body` — the raw content, **verbatim, never truncated**,
which is the 2.7 rule applied to a parse failure instead of a refusal. `EmptyResponseError`
carries it too. Every error thrown from `chat()` after the response arrives also carries
`callInfo`: the generation id, the provider that served it, the model actually served, the
response-format mode and rung, the finish reason and the token counts. The error card
shows those as boxes (falling back to `callInfo` when there is no OpenRouter refusal to
parse), and the `FAILED` row in the call log keeps the response and the call info too — the
card is one screen, but the saved day log is what is still there tomorrow.

### 4. Say which model is hopeless

`llm.js` counts structured-output failures per model for the session. Past
`HOPELESS_AFTER` (6 — two whole calls' worth of retries, not one bad moment) the error
message gains a paragraph naming the model and saying to give that seat a different one.
Because `agents.call()` logs each retry's `error.message`, that sentence appears in the
call log *during* the day, not only when it stops. `modelHealth()` rides on the error as a
table, so the debug block lists every model that is failing and how often.

**Nothing substitutes a model.** The cast is the user's configuration; the code says
plainly what is broken and leaves the choice where it belongs.

## "Is this debug info sufficient?" — no, and here is what was missing

The block had the *context* right and the *evidence* missing. It could tell you which
season, which day, which phase, which seat and which model — and then, at the moment it
mattered, it said only what the JSON parser thought. Reading it, you could not answer any
of the three questions you actually need:

- **What did the model say?** The single most important fact, and it was not in there at
  all. It is now, whole, under `Raw response (n chars)`.
- **Which call was this?** `payload.id` is the OpenRouter generation id — paste it into
  openrouter.ai/activity and you see the exact call, its cost and its raw response.
  `payload.provider` names who actually served it, which for a routed request is not
  knowable from the model id. Both were being read off the payload and dropped. Both are
  in now.
- **What did we ask for, and how hard?** The response-format mode and the escalation rung
  reached, so a report says whether the day had already tried the harder forms.

Also added: the prompt/completion/total token counts (a completion of 14 tokens against a
prompt of 1200 is a refusal, and looks nothing like a truncation), the finish reason, and
the per-model failure tally.

What was already right and is untouched: the timestamp, season and day, the phase, the
failing call's who/model/purpose, the attempt count, dry-run vs live, the cast and crew,
the progress counters and the browser. The two reports the owner sent would now each be
about twenty lines longer, and the extra twenty lines are the diagnosis.

## What could not be proved without spending money

Everything here is exercised offline against a stubbed `fetch` — a fenced answer, a
preamble, reasoning around the object, a bare object, genuine prose with no object in it,
a 200 carrying an `error`, three attempts asserted to be three *different* request bodies,
and a whole session failing through to the view with the raw text intact. What that cannot
prove:

- **That `provider: {require_parameters: true}` improves the hit rate in practice.** It is
  the documented mechanism and the request is well-formed, but whether the model in the
  owner's cast has a provider that passes the filter is a live question. The escape hatch
  exists precisely because it might not.
- **That the real failure was a fence rather than a refusal.** The evidence was discarded,
  so this iteration is also the instrument that will tell us: the next occurrence carries
  the text. If it turns out to be a *refusal* — a model declining to play a game about
  deception — the answer is a prompt change, not a parser.
- **That a real provider's `json_object` mode accepts our prompt-level key list.** The
  request shape is right; only a live call sees the answer.

## Left out

- **No per-model provider pinning.** `provider: {only: [...]}` would nail a model to a
  provider known to honour schemas, but choosing that provider is a decision about the
  user's money and routing, not a bug fix.
- **No "hopeless model" UI.** The verdict is a sentence in the error and a section in the
  report. Offering to swap the seat from the error card would be putting a configuration
  editor inside a failure dialog.
- **`HOPELESS_AFTER` counts a session, not a day.** Reloading the page forgets what it
  learned about a model — including the escalation floor, which then has to be
  rediscovered at one wasted call per model. Persisting it is a `getPref` away if it ever
  matters.
