// Configuration. The OpenRouter key comes from the project's .env file
// (PROJECT.md milestone 1.8), with a paste-in override for the case where the
// dev server will not serve a dotfile.
//
// There is no build step, so .env is fetched at runtime from the served project
// root. That means anything able to reach the dev server can read it — fine for
// a local simulator, not a place for a key you care about. When this grows a
// backend, move the key behind it and delete this module.

const ENV_URL = new URL('../.env', import.meta.url);
const OVERRIDE_KEY = 'treacheroustoads.apikey';

const PLACEHOLDERS = new Set(['', 'your-openrouter-key-here', 'sk-or-v1-...', 'changeme']);

/** True for an unfilled key, so callers never send one to OpenRouter. */
export function isPlaceholder(value) {
  return PLACEHOLDERS.has(String(value ?? '').trim());
}

let cache = null;
/** Why the last .env read went the way it did — surfaced in the UI. */
let diagnosis = { url: ENV_URL.href, status: null, error: null };

function parse(text) {
  const values = {};
  // A file saved by a Windows editor can carry a UTF-8 BOM on the first key.
  const clean = text.replace(/^﻿/, '');
  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

/** Resolves to a plain object of the .env values; `{}` if the file is absent. */
export function loadEnv({ force = false } = {}) {
  if (cache && !force) return cache;
  cache = fetch(ENV_URL, { cache: 'no-store' })
    .then((response) => {
      diagnosis = { url: ENV_URL.href, status: response.status, error: null };
      return response.ok ? response.text() : '';
    })
    .then(parse)
    .catch((err) => {
      diagnosis = { url: ENV_URL.href, status: null, error: err.message };
      console.warn('[env] could not read .env', err);
      return {};
    });
  return cache;
}

/** A key pasted into the UI, for servers that refuse to serve dotfiles. */
export function getKeyOverride() {
  try {
    return localStorage.getItem(OVERRIDE_KEY) || null;
  } catch {
    return null;
  }
}

export function setKeyOverride(value) {
  try {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) localStorage.removeItem(OVERRIDE_KEY);
    else localStorage.setItem(OVERRIDE_KEY, trimmed);
  } catch (err) {
    console.warn('[env] could not store the key override', err);
  }
}

/**
 * The OpenRouter key, or null when it is missing or still the placeholder.
 * Callers must treat null as "ask the user for a key", never as an error to
 * retry. A pasted override wins over .env, because someone who typed a key in
 * means to use it.
 */
export async function openRouterKey() {
  const override = getKeyOverride();
  if (override && !isPlaceholder(override)) return override;

  const env = await loadEnv();
  const key = (env.OPENROUTER_API_KEY ?? '').trim();
  return isPlaceholder(key) ? null : key;
}

/**
 * A message specific enough to act on: which URL was tried, what came back, and
 * what to do about it.
 */
export async function envStatus() {
  if (getKeyOverride()) {
    return { ok: true, source: 'override', message: 'Using the key you pasted in (stored in this browser).' };
  }

  const env = await loadEnv();
  const key = (env.OPENROUTER_API_KEY ?? '').trim();
  if (key && !isPlaceholder(key)) {
    return { ok: true, source: 'env', message: 'OPENROUTER_API_KEY loaded from .env.' };
  }

  if (diagnosis.error) {
    return {
      ok: false,
      source: 'none',
      message: `Could not fetch ${diagnosis.url} (${diagnosis.error}). `
        + 'Serve the project over http, or paste a key below.',
    };
  }
  if (diagnosis.status && diagnosis.status !== 200) {
    return {
      ok: false,
      source: 'none',
      message: `${diagnosis.url} returned ${diagnosis.status} — this server will not serve dotfiles. `
        + 'Use `py -m http.server`, or paste a key below.',
    };
  }
  if ('OPENROUTER_API_KEY' in env) {
    return {
      ok: false,
      source: 'none',
      message: 'OPENROUTER_API_KEY in .env is still the placeholder — paste a real key there, then reload.',
    };
  }
  return {
    ok: false,
    source: 'none',
    message: `No OPENROUTER_API_KEY found at ${diagnosis.url}. Copy .env.example to .env and add your key, `
      + 'then reload — or paste a key below.',
  };
}
