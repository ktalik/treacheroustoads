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
  constructor(model, reason) {
    super(`${model} returned no usable content (${reason}).`);
    this.name = 'EmptyResponseError';
  }
}

/** A structured request answered with something that is not JSON at all. */
export class InvalidJsonError extends Error {
  constructor(model, reason) {
    super(`Model ${model} returned invalid JSON for a structured request: ${reason}`);
    this.name = 'InvalidJsonError';
  }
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
  if (err.name === 'OpenRouterError') return err.status === 429 || err.status >= 500;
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
 * @returns {Promise<{text: string, data: ?object, usage: ?object}>}
 */
export async function chat({
  model, messages, schema = null, temperature = 0.9, signal = null, timeoutMs = CALL_TIMEOUT_MS,
}) {
  const key = await openRouterKey();
  if (!key) throw new MissingKeyError((await envStatus()).message);

  const body = { model, messages, temperature };
  if (schema) {
    // Structured output — how the Video Editor returns episode entries.
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: schema.name ?? 'response', strict: true, schema: schema.schema ?? schema },
    };
  }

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
      throw new OpenRouterError(response.status, await response.text());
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
    throw new OpenRouterError(payload.error.code ?? 200, JSON.stringify({ error: payload.error }));
  }

  const choice = payload.choices?.[0];
  const text = choice?.message?.content ?? '';

  let data = null;
  if (schema) {
    if (!text.trim()) {
      // A reasoning model that spent its whole budget thinking, or a refusal,
      // leaves content empty. `finish_reason` usually says which.
      throw new EmptyResponseError(model, choice?.finish_reason
        ? `finish_reason: ${choice.finish_reason}`
        : 'the response carried no message content');
    }
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new InvalidJsonError(model, err.message);
    }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new EmptyResponseError(model, `the structured answer was ${Array.isArray(data) ? 'an array' : typeof data}, not an object`);
    }
    const missing = schemaViolations(data, schema);
    if (missing.length) {
      throw new EmptyResponseError(
        model,
        `the answer had no ${missing.join(' or ')} — it said ${text.trim().slice(0, 160)}`,
      );
    }
  }

  return { text, data, usage: payload.usage ?? null, model: payload.model ?? model };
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
