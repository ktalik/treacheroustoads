// The OpenRouter model catalogue. `GET /api/v1/models` is public (no API key),
// so the picker can list every model OpenRouter currently serves.

const MODELS_URL = 'https://openrouter.ai/api/v1/models';
const CACHE_KEY = 'treacheroustoads.models.v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Used only when the live fetch fails (offline development). Deliberately
// short: the live catalogue is the source of truth, and this list goes stale.
const FALLBACK_MODELS = [
  { id: 'anthropic/claude-opus-5', name: 'Anthropic: Claude Opus 5' },
  { id: 'anthropic/claude-sonnet-5', name: 'Anthropic: Claude Sonnet 5' },
  { id: 'anthropic/claude-haiku-4.5', name: 'Anthropic: Claude Haiku 4.5' },
  { id: 'openai/gpt-5', name: 'OpenAI: GPT-5' },
  { id: 'google/gemini-2.5-pro', name: 'Google: Gemini 2.5 Pro' },
  { id: 'meta-llama/llama-3.3-70b-instruct', name: 'Meta: Llama 3.3 70B Instruct' },
  { id: 'mistralai/mistral-large', name: 'Mistral: Mistral Large' },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek: DeepSeek Chat' },
];

function normalise(raw) {
  return {
    id: raw.id,
    name: raw.name || raw.id,
    contextLength: raw.context_length ?? raw.top_provider?.context_length ?? null,
    promptPrice: Number.parseFloat(raw.pricing?.prompt ?? '') || 0,
    completionPrice: Number.parseFloat(raw.pricing?.completion ?? '') || 0,
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { fetchedAt, models } = JSON.parse(raw);
    if (!Array.isArray(models) || !models.length) return null;
    return { fetchedAt, models, stale: Date.now() - fetchedAt > CACHE_TTL_MS };
  } catch {
    return null;
  }
}

function writeCache(models) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), models }));
  } catch (err) {
    console.warn('[openrouter] could not cache model list', err);
  }
}

let inFlight = null;

/**
 * Resolves to `{models, source}` where source is 'network' | 'cache' | 'fallback'.
 * Pass `{force: true}` to bypass a fresh cache.
 */
export function loadModels({ force = false } = {}) {
  const cached = readCache();
  if (!force && cached && !cached.stale) {
    return Promise.resolve({ models: cached.models, source: 'cache', fetchedAt: cached.fetchedAt });
  }

  inFlight ??= fetch(MODELS_URL, { headers: { Accept: 'application/json' } })
    .then((response) => {
      if (!response.ok) throw new Error(`OpenRouter responded ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      const models = (payload.data ?? [])
        .filter((raw) => raw && raw.id)
        .map(normalise)
        .sort((a, b) => a.name.localeCompare(b.name));
      if (!models.length) throw new Error('OpenRouter returned an empty model list');
      writeCache(models);
      return { models, source: 'network', fetchedAt: Date.now() };
    })
    .catch((err) => {
      console.warn('[openrouter] live model list unavailable', err);
      if (cached) return { models: cached.models, source: 'cache', fetchedAt: cached.fetchedAt, error: err };
      return { models: FALLBACK_MODELS.map(normalise), source: 'fallback', error: err };
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function formatPrice(model) {
  if (!model.promptPrice && !model.completionPrice) return 'free / unpriced';
  const perMillion = (price) => `$${(price * 1_000_000).toFixed(2)}`;
  return `${perMillion(model.promptPrice)} in / ${perMillion(model.completionPrice)} out per 1M`;
}

export function formatContext(model) {
  if (!model.contextLength) return null;
  return `${Math.round(model.contextLength / 1000)}K ctx`;
}
