// Every LLM call in the simulation goes through OpenRouter (PROJECT.md 1.7).
//
// The catalogue lives in openrouter.js; this is the completion side. Nothing
// here runs on its own — the simulation loop (milestone 1.8) and the Video
// Editor (1.6) are the callers, and each call costs the user money.

import { openRouterKey, envStatus } from './env.js';

const CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * How long one completion may take before we give up on it.
 *
 * A non-streaming OpenRouter request holds the connection open for as long as
 * the upstream provider takes, and a queued or wedged provider simply never
 * answers. Without a deadline the whole day stops on that one call with no
 * error and no way to tell a slow model from a dead one, so every request
 * carries one.
 */
export const CALL_TIMEOUT_MS = 180_000;

export class MissingKeyError extends Error {
  /** `detail` explains which URL was tried and what came back, so the message
   *  is something the user can act on rather than a dead end. */
  constructor(detail) {
    super(detail || 'No OpenRouter API key.');
    this.name = 'MissingKeyError';
  }
}

/**
 * A refusal from OpenRouter, with the whole body kept (2.7).
 *
 * The interesting part of one of these is usually the last thing in it —
 * `metadata.raw` naming the provider and telling you to retry, or to add your
 * own key. Truncating the body cut that off, so `message` now leads with the
 * readable summary and `body` holds the payload verbatim for the UI to show.
 */
export class OpenRouterError extends Error {
  constructor(status, body) {
    const { summary, detail } = readErrorBody(body);
    super(`OpenRouter responded ${status}: ${summary}`);
    this.name = 'OpenRouterError';
    this.status = status;
    /** The response exactly as it arrived, however long. */
    this.body = typeof body === 'string' ? body : JSON.stringify(body);
    /** Parsed fields worth showing on their own, when the body was JSON. */
    this.detail = detail;
  }
}

/**
 * Pulls the human sentence out of an OpenRouter error body.
 *
 * The shape is `{error: {message, code, metadata: {raw, provider_name, ...}}}`,
 * where `message` is often the useless half ("Provider returned error") and
 * `metadata.raw` is the half that says what to do about it. Both are kept.
 */
export function readErrorBody(body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body ?? '');
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { summary: text, detail: null };
  }
  const error = parsed?.error ?? parsed;
  if (!error || typeof error !== 'object') return { summary: text, detail: null };

  const raw = error.metadata?.raw;
  const parts = [error.message, typeof raw === 'string' ? raw : null].filter(Boolean);
  return {
    summary: parts.length ? parts.join(' — ') : text,
    detail: {
      message: error.message ?? null,
      code: error.code ?? null,
      provider: error.metadata?.provider_name ?? null,
      raw: typeof raw === 'string' ? raw : null,
    },
  };
}

/** A call that ran out of time. Distinct from an abort, which the user asked for. */
export class TimeoutError extends Error {
  constructor(model, ms) {
    super(`${model} did not answer within ${Math.round(ms / 1000)}s — the provider never responded.`);
    this.name = 'TimeoutError';
  }
}

/**
 * A model answered, but not with anything usable. Carries what came back so the
 * call log can show it: "the model said nothing" is a diagnosis, not a mystery.
 */
export class EmptyResponseError extends Error {
  constructor(model, reason, text = '') {
    super(`${model} returned no usable content (${reason}).`);
    this.name = 'EmptyResponseError';
    this.model = model;
    /** Whatever did arrive, verbatim — usually the other half of the diagnosis. */
    this.body = typeof text === 'string' ? text : String(text ?? '');
  }
}

/**
 * A structured request answered with something that is not JSON at all.
 *
 * **It carries what the model actually said** (2.35). This used to keep only
 * the parser's complaint — "unexpected character at line 1 column 1" — and
 * throw the content away, so ten failures in a row taught nobody anything:
 * whether it was a markdown fence, a "Here is the JSON:" preamble or a flat
 * refusal was invisible. `body` is the raw content verbatim, never truncated,
 * which is the same rule as 2.7 and is what the error card's "show the raw
 * response" button and the copy-debug block both read.
 */
export class InvalidJsonError extends Error {
  constructor(model, reason, { text = '', failures = 0 } = {}) {
    super(invalidJsonMessage(model, reason, failures));
    this.name = 'InvalidJsonError';
    this.model = model;
    /** What came back, exactly as it came back. */
    this.body = typeof text === 'string' ? text : String(text ?? '');
    /** How many times this model has done this in this session. */
    this.failures = failures;
    this.hopeless = failures >= HOPELESS_AFTER;
  }
}

/**
 * How many structured answers a model may botch before we say so out loud.
 *
 * Three is one call's worth of retries — that is a bad moment, not a verdict.
 * Six is two whole calls lost to the same model, which is the point at which
 * the honest thing to tell the user is "swap that seat", not "try again".
 */
export const HOPELESS_AFTER = 6;

function invalidJsonMessage(model, reason, failures) {
  const base = `Model ${model} returned invalid JSON for a structured request: ${reason}`;
  if (failures < HOPELESS_AFTER) return base;
  // Never substitute a model — the cast is the user's configuration. Say it
  // plainly instead, so they can change the seat rather than retry for ever.
  return `${base}\n\n${model} has now failed structured output ${failures} times in this `
    + 'session. It is not honouring the JSON contract on any provider we could reach — '
    + 'give that seat a different model rather than trying again.';
}

/**
 * Attempts a failing call gets before the user is asked (2.11).
 *
 * A model that answers a structured request with prose, or a provider that
 * 429s, is usually fine on the next try — and a day is thirty to six hundred
 * calls, so one bad answer used to throw the whole thing away. Three is enough
 * to ride out a hiccup without quietly spending a fortune on a model that is
 * simply broken.
 */
export const CALL_ATTEMPTS = 3;

/**
 * Whether a failure is worth trying again.
 *
 * Retryable: the model misbehaved (bad JSON, empty answer, a missing field) or
 * the provider was momentarily unavailable. Not retryable: there is no key, the
 * user pressed Stop, or OpenRouter refused for a reason that will not change on
 * its own — a 400, a 401, a 404 will say the same thing three times.
 */
export function isRetryable(err) {
  if (!err) return false;
  if (err.name === 'AbortError' || err.name === 'MissingKeyError') return false;
  if (err.name === 'InvalidJsonError' || err.name === 'EmptyResponseError') return true;
  if (err.name === 'TimeoutError') return true;
  if (err.name === 'OpenRouterError') {
    // A 4xx normally says the same thing three times — except when it is our
    // own `require_parameters` leaving the model with no provider to route to.
    // That one is worth another go, because the next attempt drops it (2.35).
    if (err.providerConstraint) return true;
    return err.status === 429 || err.status >= 500;
  }
  // A network failure reaches us as a bare TypeError from fetch.
  return err instanceof TypeError;
}

/**
 * Runs `attempt` until it succeeds or runs out of tries (2.11).
 *
 * `onRetry({error, attempt, attempts})` is called between tries so the caller
 * can put the failure on the record — three silent retries look exactly like
 * one very slow call, which is the thing the transport line exists to prevent.
 * The error that escapes is the last one, with `attempts` on it so the message
 * can say how hard it tried.
 */
export async function withRetry(attempt, { attempts = CALL_ATTEMPTS, onRetry = null, delayMs = 800 } = {}) {
  let last = null;
  for (let tries = 1; tries <= attempts; tries += 1) {
    try {
      return await attempt(tries);
    } catch (err) {
      last = err;
      if (tries >= attempts || !isRetryable(err)) break;
      onRetry?.({ error: err, attempt: tries, attempts });
      // A moment between tries: an upstream rate limit needs a breath, and
      // hammering it is what got us throttled in the first place.
      await new Promise((resolve) => { setTimeout(resolve, delayMs * tries); });
    }
  }
  if (last && isRetryable(last)) last.attempts = attempts;
  throw last;
}

/**
 * Checks a parsed answer against the schema we asked for.
 *
 * A JSON schema is a request, not a guarantee: `strict` is honoured by the
 * provider, not by OpenRouter, so a model can answer with well-formed JSON that
 * is missing half the contract. Every caller then reads `undefined` off it and
 * puts that into a log entry, and the crash surfaces in the log renderer, a
 * long way from the model that caused it. Checking here keeps the blame where
 * it belongs — and the required-field list is already sitting in the schema.
 *
 * Only presence and non-null-ness are checked, and only for fields the schema
 * declares as a plain string. A field typed `['string', 'null']` is allowed to
 * be null: that is the schema saying "nothing" is a legitimate answer.
 *
 * @returns {string[]} the offending field names, empty when the answer is fine.
 */
export function schemaViolations(data, schema) {
  const body = schema?.schema ?? schema;
  const required = body?.required;
  if (!Array.isArray(required)) return [];
  return required.filter((field) => {
    const declared = body.properties?.[field]?.type;
    const nullable = Array.isArray(declared) ? declared.includes('null') : declared === 'null';
    if (!Object.hasOwn(data, field)) return true;
    return !nullable && (data[field] === null || data[field] === undefined);
  });
}

// --- salvaging an answer that is nearly JSON (2.35) ----------------------
//
// "unexpected character at line 1 column 1" does not mean the model said
// nothing — an empty answer is caught above as an EmptyResponseError. It means
// there is a character there and it is not `{`: a ```json fence, a "Here is the
// JSON:" preamble, or a paragraph of reasoning with the object at the end of
// it. All three carry a perfectly good object that we were throwing away.
//
// The rule is *salvage, never repair*: we look for JSON in the text, and what
// we find still has to parse on its own. Nothing here guesses at a missing
// brace or a trailing comma — a half-understood answer is worse than a failed
// one, because it reaches the log as a line somebody said.

/** How many `{` positions are worth trying in one answer. */
const MAX_CANDIDATES = 40;

/**
 * The index of the `}` closing the `{` at `start`, or -1.
 *
 * Braces inside strings do not count, and neither does an escaped quote, so
 * this is a scanner rather than a regex.
 */
function matchBrace(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Every balanced `{...}` span in `text`, outermost first. */
function balancedObjects(text) {
  const out = [];
  let tries = 0;
  for (let i = 0; i < text.length && out.length < MAX_CANDIDATES; i += 1) {
    if (text[i] !== '{') continue;
    // A `{` that never closes — one written in prose, or a truncated answer —
    // is not the end of the search: the real object may be further along. It is
    // capped, though, because each miss scans to the end of the text.
    tries += 1;
    if (tries > MAX_CANDIDATES) break;
    const end = matchBrace(text, i);
    if (end < 0) continue;
    out.push(text.slice(i, end + 1));
    // Skip past this object: its inner braces are not separate answers.
    i = end;
  }
  return out;
}

/** The contents of every ``` fenced block, `json`-tagged or not. */
function fencedBlocks(text) {
  const out = [];
  const fence = /```[a-zA-Z]*\s*\n?([\s\S]*?)```/g;
  let match = fence.exec(text);
  while (match) {
    out.push(match[1]);
    match = fence.exec(text);
  }
  return out;
}

/**
 * Finds the answer inside whatever the model wrapped it in (2.35).
 *
 * Candidates are tried in order of how likely they are to be the answer: the
 * whole text, then each fenced block, then each balanced object embedded in the
 * prose. The first one that parses wins — unless a later one satisfies the
 * schema and it does not, which is how a reasoning model that shows its working
 * ("first I considered {"action": "talk"} …") lands on the real answer rather
 * than on an example it talked about.
 *
 * @returns {?{data: *, source: 'raw'|'fence'|'embedded'}} null when there is no
 *   JSON in there at all, which is the only case worth failing on.
 */
export function extractJson(text, schema = null) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return null;

  /** @type {{text: string, source: string}[]} */
  const candidates = [{ text: trimmed, source: 'raw' }];
  for (const block of fencedBlocks(trimmed)) {
    const inner = block.trim();
    if (inner) candidates.push({ text: inner, source: 'fence' });
    for (const span of balancedObjects(block)) candidates.push({ text: span, source: 'fence' });
  }
  for (const span of balancedObjects(trimmed)) candidates.push({ text: span, source: 'embedded' });

  let first = null;
  for (const candidate of candidates) {
    let data;
    try {
      data = JSON.parse(candidate.text);
    } catch {
      continue;
    }
    const found = { data, source: candidate.source };
    if (!first) first = found;
    // A candidate that answers the contract beats one that merely parses.
    const usable = data !== null && typeof data === 'object' && !Array.isArray(data)
      && (!schema || schemaViolations(data, schema).length === 0);
    if (usable) return found;
  }
  return first;
}

/** A one-line description of an answer that is not JSON, for the message. */
function describeContent(text) {
  const trimmed = String(text ?? '').trim();
  const opening = trimmed.slice(0, 80).replace(/\s+/g, ' ');
  return `${trimmed.length} characters of text beginning “${opening}${trimmed.length > 80 ? '…' : ''}”`;
}

// --- escalating across retries (2.35) ------------------------------------
//
// The three attempts used to send a byte-identical request, so a model that
// formats its answers wrongly failed three identical times — and then ten times
// in a row, because nothing about the next call was different either. Each
// attempt now asks in a way that addresses the previous failure.

/** The last rung of the ladder. */
export const MAX_ESCALATION = 2;

const JSON_ONLY = 'Formatting requirement: reply with a single JSON object and nothing else. '
  + 'No markdown code fences, no ``` characters, no explanation, no reasoning, '
  + 'and no text before or after the object. The first character of your reply must be {.';

/** model → the rung its calls start on, once it has shown it needs one. */
const structuredModes = new Map();
/** model → how many structured answers it has botched this session. */
const structuredFailures = new Map();
/** Models whose provider could not take `require_parameters`. */
const constraintRejected = new Set();

/** Forgets everything learned about the models. Only the tests need this. */
export function resetLlmMemory() {
  structuredModes.clear();
  structuredFailures.clear();
  constraintRejected.clear();
}

/** The rung this model's calls start on — 0 until it earns worse. */
export function structuredModeFor(model) {
  return structuredModes.get(model) ?? 0;
}

/**
 * Which rung attempt `attempt` of a call to `model` uses.
 *
 * Two inputs, because there are two failure shapes. A one-off bad answer is
 * handled by the attempt number climbing within the call; a model that formats
 * everything wrongly is handled by the remembered floor, so the *next* call
 * starts where the last one ended up instead of paying for the climb again.
 */
export function escalationFor(model, attempt = 1) {
  const fromAttempt = Math.max(0, (Number(attempt) || 1) - 1);
  return Math.min(MAX_ESCALATION, Math.max(fromAttempt, structuredModeFor(model)));
}

/** Records that a model needs at least this rung from now on. */
function rememberMode(model, level) {
  const next = Math.min(MAX_ESCALATION, level);
  if (next > structuredModeFor(model)) structuredModes.set(model, next);
}

function noteStructuredFailure(model) {
  const count = (structuredFailures.get(model) ?? 0) + 1;
  structuredFailures.set(model, count);
  return count;
}

/** How many structured answers each model has botched, worst first (2.35). */
export function modelHealth() {
  return [...structuredFailures.entries()]
    .map(([model, failures]) => ({ model, failures, hopeless: failures >= HOPELESS_AFTER }))
    .sort((a, b) => b.failures - a.failures);
}

/** Appends an instruction to the prompt without mutating the caller's array. */
function withInstruction(messages, instruction) {
  const copy = messages.map((message) => ({ ...message }));
  const last = copy.at(-1);
  if (last && last.role === 'user' && typeof last.content === 'string') {
    last.content = `${last.content}\n\n${instruction}`;
    return copy;
  }
  copy.push({ role: 'user', content: instruction });
  return copy;
}

/** The field list, so `json_object` mode still knows what to produce. */
function fieldNote(schemaBody) {
  const required = Array.isArray(schemaBody?.required) ? schemaBody.required : null;
  const keys = required ?? Object.keys(schemaBody?.properties ?? {});
  if (!keys.length) return '';
  return `The JSON object must contain exactly these keys: ${keys.join(', ')}.`;
}

/**
 * How attempt `level` asks for structured output (2.35).
 *
 * - **0** — a `json_schema` response format, strict. What every call has always
 *   sent, and what works for a provider that honours it.
 * - **1** — the same, plus `provider: {require_parameters: true}` so OpenRouter
 *   routes only to providers that will actually apply the response format, plus
 *   an instruction in the prompt for the ones that half-apply it. CLAUDE.md
 *   already records that `strict` is honoured by the provider and not by
 *   OpenRouter; this is the request that says which providers are acceptable.
 * - **2** — `json_object` with the schema's keys written into the prompt. Some
 *   providers support the simple JSON mode and not the schema one, and this rung
 *   is also the widest routing: no provider constraint, so it cannot be starved.
 *
 * Pure and exported, so the ladder is checked as data rather than by watching
 * three real calls fail.
 */
export function buildStructuredRequest({ model, messages, schema, level = 0 }) {
  if (!schema) {
    return { messages, responseFormat: null, provider: null, mode: 'free', level: 0 };
  }
  const name = schema.name ?? 'response';
  const body = schema.schema ?? schema;
  const jsonSchema = { type: 'json_schema', json_schema: { name, strict: true, schema: body } };

  if (level <= 0) {
    return { messages, responseFormat: jsonSchema, provider: null, mode: 'json_schema', level: 0 };
  }
  if (level === 1) {
    return {
      messages: withInstruction(messages, JSON_ONLY),
      responseFormat: jsonSchema,
      // A model that has already been refused for this constraint never gets it
      // again — being starved of providers is a worse failure than the one we
      // are fixing.
      provider: constraintRejected.has(model) ? null : { require_parameters: true },
      mode: 'json_schema',
      level: 1,
    };
  }
  return {
    messages: withInstruction(messages, `${JSON_ONLY} ${fieldNote(body)}`.trim()),
    responseFormat: { type: 'json_object' },
    provider: null,
    mode: 'json_object',
    level: 2,
  };
}

/** How a request asked, in one phrase, for the call log and the debug block. */
function describeMode(request) {
  const parts = [request.mode];
  if (request.provider?.require_parameters) parts.push('require_parameters');
  return `${parts.join(' + ')} (escalation ${request.level})`;
}

/**
 * The identity of one call, for the error card and the copy-debug block (2.35).
 *
 * `payload.id` is the generation id — it is what the owner types into
 * openrouter.ai/activity to see the call itself — and `payload.provider` is the
 * one field that says *who actually served it*, which for a routed request is
 * not knowable from the model id. Both used to be dropped on the floor.
 */
function callInfoFrom({ model, payload, choice, request }) {
  const usage = payload?.usage ?? null;
  return {
    generationId: payload?.id ?? null,
    provider: payload?.provider ?? null,
    servedModel: payload?.model ?? model,
    requestedFormat: describeMode(request),
    finishReason: choice?.finish_reason ?? null,
    nativeFinishReason: choice?.native_finish_reason ?? null,
    promptTokens: usage?.prompt_tokens ?? null,
    completionTokens: usage?.completion_tokens ?? null,
    totalTokens: usage?.total_tokens ?? null,
  };
}

/** Hangs the call's identity on an error on its way out. */
function annotate(error, info) {
  if (error && info) error.callInfo = info;
  return error;
}

/**
 * One chat completion.
 *
 * @param {object}  options
 * @param {string}  options.model     OpenRouter model id
 * @param {Array}   options.messages  [{role, content}]
 * @param {?object} options.schema    JSON schema for a structured response
 * @param {number}  [options.temperature]
 * @param {?AbortSignal} [options.signal]
 * @param {number}  [options.timeoutMs]
 * @param {number}  [options.attempt]  which try this is (2.35) — attempt 2 and 3
 *   ask for the same thing in a harder way, because repeating an identical
 *   request three times is how ten runs in a row failed identically.
 * @returns {Promise<{text: string, data: ?object, usage: ?object}>}
 */
export async function chat({
  model, messages, schema = null, temperature = 0.9, signal = null, timeoutMs = CALL_TIMEOUT_MS,
  attempt = 1,
}) {
  const key = await openRouterKey();
  if (!key) throw new MissingKeyError((await envStatus()).message);

  // How hard this attempt asks (2.35). Attempt 1 of a model that has never
  // misbehaved is exactly the request this has always sent.
  const request = buildStructuredRequest({
    model, messages, schema, level: escalationFor(model, attempt),
  });
  const body = { model, messages: request.messages, temperature };
  // Structured output — how the Video Editor returns episode entries.
  if (request.responseFormat) body.response_format = request.responseFormat;
  if (request.provider) body.provider = request.provider;

  // The caller's signal (the Stop button) and our own deadline both have to be
  // able to cut the request, and we must be able to tell them apart afterwards:
  // an abort is the user's decision, a timeout is a fault worth reporting.
  const deadline = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; deadline.abort(); }, timeoutMs);
  const onAbort = () => deadline.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  let response;
  try {
    response = await fetch(CHAT_URL, {
      method: 'POST',
      signal: deadline.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        // OpenRouter attributes traffic with these; both are optional.
        'X-Title': 'TreacherousToads',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      // The whole body, not a slice of it: what the provider actually said is
      // the point of showing an error at all (2.7).
      const failure = new OpenRouterError(response.status, await response.text());
      // Asking for `require_parameters` can leave a model with no provider at
      // all, which comes back as a 4xx that would otherwise be final. Drop the
      // constraint for this model, and mark the failure retryable so the next
      // attempt — which does not send it — gets its turn (2.35).
      if (request.provider && response.status >= 400 && response.status < 500) {
        constraintRejected.add(model);
        failure.providerConstraint = true;
      }
      throw failure;
    }
  } catch (err) {
    if (timedOut && err.name === 'AbortError') throw new TimeoutError(model, timeoutMs);
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const payload = await response.json();

  // OpenRouter answers 200 with an `error` object when the upstream provider
  // fails mid-request. Reading `choices` off that yields "" and a silent null
  // answer downstream, so it is caught here where the cause is still legible.
  if (payload.error) {
    // Hand it the whole object, so `metadata.raw` survives here too.
    throw annotate(
      new OpenRouterError(payload.error.code ?? 200, JSON.stringify({ error: payload.error })),
      callInfoFrom({ model, payload, choice: null, request }),
    );
  }

  const choice = payload.choices?.[0];
  const text = choice?.message?.content ?? '';
  const info = callInfoFrom({ model, payload, choice, request });

  let data = null;
  let salvaged = null;
  if (schema) {
    if (!text.trim()) {
      // A reasoning model that spent its whole budget thinking, or a refusal,
      // leaves content empty. `finish_reason` usually says which.
      throw annotate(new EmptyResponseError(model, choice?.finish_reason
        ? `finish_reason: ${choice.finish_reason}`
        : 'the response carried no message content', text), info);
    }

    // Salvage before failing (2.35): a fenced block, a preamble or a paragraph
    // of reasoning around the object is a formatting fault, not a lost answer.
    const found = extractJson(text, schema);
    if (!found) {
      let complaint = 'the answer contained no JSON object';
      try {
        JSON.parse(text);
      } catch (err) {
        complaint = err.message;
      }
      const failures = noteStructuredFailure(model);
      // It ignored the response format, so the next call to this model asks
      // harder from the start rather than paying for the climb again.
      rememberMode(model, request.level + 1);
      const failure = new InvalidJsonError(
        model,
        `${complaint} — it replied with ${describeContent(text)}`,
        { text, failures },
      );
      failure.modelHealth = modelHealth();
      throw annotate(failure, info);
    }
    data = found.data;
    salvaged = found.source === 'raw' ? null : found.source;
    if (salvaged) {
      // The object was in there, but wrapped — the response format was not
      // applied. Nothing is lost this time; the next call asks harder.
      rememberMode(model, Math.max(request.level, 1));
    }

    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw annotate(new EmptyResponseError(model, `the structured answer was ${Array.isArray(data) ? 'an array' : typeof data}, not an object`, text), info);
    }
    const missing = schemaViolations(data, schema);
    if (missing.length) {
      throw annotate(new EmptyResponseError(
        model,
        `the answer had no ${missing.join(' or ')} — it said ${text.trim().slice(0, 160)}`,
        text,
      ), info);
    }
  }

  return {
    text,
    data,
    usage: payload.usage ?? null,
    model: payload.model ?? model,
    /** null when the model answered with bare JSON, 'fence' or 'embedded' otherwise. */
    salvaged,
    callInfo: info,
  };
}

/**
 * Cheapest possible round-trip, for the "test key" button in Settings. Returns
 * `{ok, message}` rather than throwing, so the UI can just show the result.
 */
export async function testConnection(model) {
  try {
    const result = await chat({
      model,
      messages: [{ role: 'user', content: 'Reply with the single word: ready' }],
      temperature: 0,
    });
    return { ok: true, message: `${result.model} replied: ${result.text.trim().slice(0, 60)}` };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}
