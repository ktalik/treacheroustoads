# LLM access

> Moved verbatim from `CLAUDE.md`, now `AGENTS.md` (source line ranges: 2342-2482 2957-2958). Section numbers such as "2.33" or "section 9" cite `PROJECT.md`; "above"/"below" may point into another file in this folder — see the index in `AGENTS.md`.

### LLM access

`src/llm.js` is the only place that calls a model. It reads the key through `src/env.js`, which fetches `.env` from the served root — no build step, so the key is readable by anything that can reach the dev server. `.env` is gitignored; `.env.example` is the template. `openRouterKey()` returns `null` for a missing file or an unfilled placeholder — treat that as "ask the user to fill in `.env`", never as a retryable error.

**Generation calls models for real**, and every call spends the user's money — do not run one to "check it works" without asking. See **Spending money** below: `fakeModel` answers every schema, and the UI exposes it as "dry run".

**A real run fails in ways a dry run never does**, and each one used to look like
the day quietly stopping. The rule now is that a day must always fail *loudly*:

- **Every request carries a deadline** (`CALL_TIMEOUT_MS`, 180s). A non-streaming
  OpenRouter call holds the connection for as long as the provider takes, and a
  queued one simply never answers — without a deadline the whole day waits for
  ever with the UI still saying "generating…". The caller's abort signal and the
  deadline are kept distinct: an abort is the user pressing Stop, a timeout is a
  fault worth reporting.
- **OpenRouter answers 200 with an `error` object** when the upstream provider
  fails mid-request. Reading `choices` off that yields `""`, so `chat()` checks
  for it explicitly.
- **A JSON schema is a request, not a guarantee.** `strict` is honoured by the
  provider, not by OpenRouter, so a model can return well-formed JSON missing
  half the contract. `schemaViolations()` checks the parsed answer against the
  `required` list that is already in the schema — which is why the check lives
  in `llm.js` and covers every call site for free. A field typed
  `['string', 'null']` is allowed to be null; a plain `string` is not.
- **A model that ignores the schema entirely is salvaged, not lost** (2.35).
  "Unexpected character at line 1 column 1" does not mean the model said nothing
  — an empty answer is `EmptyResponseError`, with a different complaint. It means
  the first character is not `{`: a ```` ```json ```` fence, a "Here is the
  JSON:" preamble, or reasoning wrapped round a perfectly good object.
  `extractJson()` tries the whole text, then each fenced block, then each
  balanced `{…}` span in the prose, and prefers a candidate that satisfies the
  schema over one the model merely talked about. Two rules: **salvage, never
  repair** — whatever comes out still has to `JSON.parse` on its own, because a
  half-understood answer reaches the log as a line somebody said — and **a brace
  inside a string is not a brace**, so it is a scanner with string and escape
  state, not a regex. A salvaged answer is a working call and a warning at once:
  the call-log row says so, and the model's escalation floor rises.
- **Never truncate what the model actually said, either** (2.35).
  `InvalidJsonError` carries the raw content in `body`, `EmptyResponseError` too
  — the same rule as 2.7 applied to a parse failure instead of a refusal. The old
  error kept only the parser's complaint, which is why ten identical failures
  taught the owner nothing. Every error thrown after the response arrives also
  carries `callInfo`: the generation id (`payload.id`, what you type into
  openrouter.ai/activity), the **provider that actually served it**
  (`payload.provider` — a routed request can reach any of a dozen under one model
  id), the served model, the response-format mode and rung, the finish reason and
  the token counts. Both reach the FAILED row in the call log as well as the
  error card: the card is one screen, the saved day log is still there tomorrow.
- **Never let an entry with a non-string `text` reach the log.** It renders
  once, then throws in `renderEntryRow` on *every* subsequent frame — and that
  crash is what actually froze the player, a long way from the model that caused
  it. The renderer is now defensive as well, so one bad line costs one bad line.
- **The view must not be able to stop generation.** `createSession` calls
  `onEvent` through a guard: a `render()` that throws used to escape the pump, so
  the caller's `await` rejected and the view never ran the line that clears its
  "generating…" flag. A broken presentation is a bug to fix, not a reason to lose
  the day.
- **A failing call writes its own explanation** — the `FAILED` row in the call
  log — and then throws, which skips the engine's next drain. The session flushes
  whatever the log holds but has not yet shown, or the day stops exactly one line
  short of its own reason.
- **Never truncate a provider's refusal** (2.7). The useful half of an OpenRouter
  error is the *end* of it — `metadata.raw` names the provider and says whether
  to retry or attach your own key — so a `slice(0, 400)` cut off the only
  actionable sentence. `OpenRouterError` now keeps `body` verbatim and
  `readErrorBody()` pulls out `message`, `code`, `provider` and `raw`; the card
  leads with the sentence, lists the fields, and puts the raw payload one click
  away. The card must also wrap and cap its height — on a fixed-height page a
  wall of JSON otherwise pushes the stage off screen.
- **The card copies itself** (2.27). `debugReport()` is pure and exported, and
  assembles everything a bug report needs: the message, the parsed provider
  fields, the raw body *whole*, the attempt count, and the context the error
  cannot carry — season, day, phase, the failing call, the run's terms, how far
  the day got. Since 2.35 it also carries **what the model actually said**, the
  OpenRouter generation id and serving provider, the response-format mode and
  rung reached, the token counts, and which models are failing structured output
  and how often. The failing call comes from the log, not the exception:
  `agents.call()` writes a FAILED row into `call-log` naming the model, the
  purpose and whose turn it was before it rethrows, so `failedCall()` walks the
  entries backwards for the last one with `detail.error` and no `retrying`.
  Copying has three rungs — `navigator.clipboard` (missing on an insecure
  origin, and it rejects when the document is unfocused), a hidden textarea and
  `execCommand`, then the text on screen in a selectable `<pre>` — and none of
  them may throw into the render.
- **`fill()` names the prompt in its error.** A missing placeholder stops the
  whole day, and "placeholder "floorNote" has no value" does not say which of
  nine files asked for it (2.9).

- **A bad answer is retried three times before the day stops** (2.11).
  `isRetryable()` says which failures are worth another go — bad JSON, an empty
  or short-of-contract answer, a timeout, a 429 or a 5xx, a network blip — and
  which are not: no key, the user pressing Stop, or a 4xx that will say the same
  thing three times. `withRetry()` backs off between tries and calls `onRetry`,
  so `agents.call()` can put each failure in the call log; three silent retries
  look exactly like one very slow call. The error that escapes carries
  `attempts`, and the error card offers **Try again**, which resumes from the
  last action checkpoint rather than remaking anything. `createAgents` takes
  `retryDelayMs` purely so the tests need not wait out the backoff.

- **A retry must differ from the try before it** (2.35). The three attempts used
  to send a byte-identical request, so a deterministic formatting failure failed
  three deterministic times — which is how the same model failed ten runs in a
  row. The attempt number now travels from `withRetry` through `agents.call()`
  and `session.callModel()` into `chat({attempt})`, and
  `buildStructuredRequest()` climbs a three-rung ladder: **0** the `json_schema`
  request that has always been sent; **1** the same plus
  `provider: {require_parameters: true}` (a real OpenRouter provider-routing
  field: only providers that support every parameter in the request) plus a
  "reply with a single JSON object and nothing else" instruction appended to the
  prompt; **2** `response_format: {type: 'json_object'}` with the schema's keys
  written into the prompt, and no provider constraint — the widest routing.
  Two things this rests on:
  - **The ladder has a memory.** `structuredModeFor(model)` is the rung a model's
    calls *start* on, raised whenever it ignores the response format. A day is
    300+ calls; paying for the climb on every one of them is the actual cost of
    "ten times in a row". `resetLlmMemory()` clears it, and only the tests need
    that.
  - **`require_parameters` can starve a model of providers**, which comes back as
    a 4xx that would otherwise be final. When we sent the constraint and got a
    4xx, the model goes into `constraintRejected` (it never gets the constraint
    again) and the error is marked `providerConstraint` — the one 4xx
    `isRetryable()` says yes to, because the next attempt does not send it.
- **A model that is simply broken is named, never replaced** (2.35). `llm.js`
  counts structured-output failures per model for the session; past
  `HOPELESS_AFTER` the `InvalidJsonError` message gains a paragraph naming the
  model and telling the user to give that seat a different one, and
  `modelHealth()` rides on the error so the debug block can list every offender.
  The cast is the user's configuration — silently substituting a model would be
  changing the game to hide a fault.

**`session.inFlight` is a list, not a single call** (2.14). It used to hold one —
whichever started last — which was wrong the moment the floor loop began asking
a whole room at once: five parallel calls looked like one. Each entry carries
`{id, model, who, purpose, startedAt}`; the log panel draws them as dashed
`is-pending` rows that tick, and they vanish when the real row is written.
Nothing is logged until an answer arrives, so without those rows a round of six
is thirty seconds of blank screen. The wait ticker re-renders every second while
generating — unconditionally, so the rows also clear on the tick *after* the
last call returns. The transport names the count and times the oldest call,
which is the one holding the round up.


**The OpenRouter catalogue** comes from the public `GET https://openrouter.ai/api/v1/models` (no API key needed — ~430 models). The hardcoded list in `openrouter.js` is an offline fallback only; it goes stale, so never treat it as the catalogue.


