// Every LLM call in the simulation goes through OpenRouter (PROJECT.md 1.7).
//
// The catalogue lives in openrouter.js; this is the completion side. Nothing
// here runs on its own — the simulation loop (milestone 1.8) and the Video
// Editor (1.6) are the callers, and each call costs the user money.

import { openRouterKey, envStatus } from './env.js';

const CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

export class MissingKeyError extends Error {
  /** `detail` explains which URL was tried and what came back, so the message
   *  is something the user can act on rather than a dead end. */
  constructor(detail) {
    super(detail || 'No OpenRouter API key.');
    this.name = 'MissingKeyError';
  }
}

export class OpenRouterError extends Error {
  constructor(status, body) {
    super(`OpenRouter responded ${status}: ${body}`);
    this.name = 'OpenRouterError';
    this.status = status;
  }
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
 * @returns {Promise<{text: string, data: ?object, usage: ?object}>}
 */
export async function chat({ model, messages, schema = null, temperature = 0.9, signal = null }) {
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

  const response = await fetch(CHAT_URL, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      // OpenRouter attributes traffic with these; both are optional.
      'X-Title': 'TreacherousToads',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new OpenRouterError(response.status, (await response.text()).slice(0, 400));
  }

  const payload = await response.json();
  const text = payload.choices?.[0]?.message?.content ?? '';

  let data = null;
  if (schema && text) {
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error(`Model ${model} returned invalid JSON for a structured request: ${err.message}`);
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
