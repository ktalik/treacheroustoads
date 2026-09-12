// The models a new season starts with, so configuring one is a glance rather
// than eleven searches. The user can change any of them before creating.
//
// Ids are matched against the live OpenRouter catalogue: a model that has been
// retired simply leaves its slot empty rather than silently substituting
// something else. The `:batch` variants are deliberately avoided — they run
// through the batch API and are no use for an interactive simulation.

/** Molly and the Video Editor both start here. */
export const DEFAULT_CREW_MODEL = 'deepseek/deepseek-v4-flash-0731';

/** Seat 1..5, in order. Beyond five the list starts again — see below. */
export const DEFAULT_CAST_MODELS = [
  'xiaomi/mimo-v2.5',
  'openai/gpt-5.6-luna',
  'z-ai/glm-5.3-flash',
  'deepseek/deepseek-v4-flash-0731',
  'qwen/qwen3.7-flash',
];

/**
 * The default for a seat, **cycling** the list (6.2b). Seat 6 takes the first
 * model again, seat 7 the second, and so on, so a cast of any size opens with
 * every seat filled rather than five filled and the rest blank.
 *
 * Two seats sharing a model is a legitimate matchup by the game's own rules
 * (see "Players are configured as models, not characters"), not a validation
 * error, which is the whole reason a five-model list may be cycled at all.
 *
 * @param {number} index 0-based seat index.
 */
export function defaultCastModel(index) {
  return DEFAULT_CAST_MODELS[index % DEFAULT_CAST_MODELS.length];
}

/**
 * Looks an id up in the catalogue.
 * @returns {?{modelId: string, modelName: string}} null when it is not served.
 */
export function resolveModel(models, id) {
  const match = models.find((model) => model.id === id);
  return match ? { modelId: match.id, modelName: match.name } : null;
}

/**
 * Fills empty slots in a season draft. Only touches what the user has not set,
 * so it is safe to call whenever the catalogue arrives.
 *
 * @returns {{applied: number, missing: string[]}}
 */
export function applyDefaults(draft, models) {
  const missing = [];
  let applied = 0;

  const fill = (target, id) => {
    if (!id || target.modelId) return;
    const resolved = resolveModel(models, id);
    if (!resolved) {
      if (!missing.includes(id)) missing.push(id);
      return;
    }
    Object.assign(target, resolved);
    applied += 1;
  };

  fill(draft.molly, DEFAULT_CREW_MODEL);
  // A Video Editor the user switched off does not want a default.
  if (draft.editor?.enabled !== false) fill(draft.editor, DEFAULT_CREW_MODEL);
  // Cycled, so a cast of twelve is twelve filled seats. `fill` still skips any
  // slot the user has set, and a retired id still leaves its slots empty and
  // lands in `missing` — cycling means one retired default empties seats 3, 8
  // and 13 rather than only seat 3.
  draft.players.forEach((player, index) => fill(player, defaultCastModel(index)));

  return { applied, missing };
}

// --- preset line-ups (section 11) -------------------------------------------
//
// Two whole configurations, named by `PROJECT.md` section 11: a cheap one for
// testing and the one Konrad means to run. They live here rather than in the
// view because this is where a model line-up lives, and because applying one is
// then a pure function that can be checked as arithmetic.
//
// The point names models by their **display names**; every entry below is the
// id that name resolves to in the live catalogue, checked against it rather
// than guessed. No `:batch` twins, for `DEFAULT_CAST_MODELS`' reason — several
// of these have one.
//
// **Two seats do not match the name `PROJECT.md` writes down**, and both are
// Konrad's own substitutions rather than transcription slips. Each is commented
// where it sits, because an id alone cannot say why it differs.

export const PRESETS = [
  {
    id: 'cheap',
    // The point's own name. It is what the user recognises, so do not improve it.
    name: 'Cheap default test',
    summary: 'small, fast models, for trying a season out.',
    molly: 'openai/gpt-5.6-luna',
    players: [
      'deepseek/deepseek-v4-flash-0731',  // DeepSeek V4 Flash 0731
      'openai/gpt-5.6-luna',              // GPT-5.6 Luna — also Molly, which is legal
      'z-ai/glm-5.3-flash',               // Z.ai GLM 5.3 Flash
      'anthropic/claude-haiku-4.5',       // Claude Haiku 4.5
      'google/gemini-3.7-flash',          // Gemini 3.7 Flash
      'moonshotai/kimi-k2.7-code',        // Kimi K2.7 Code
      'x-ai/grok-4.6',                    // Grok 4.6
      'meta/muse-spark-1.3-contributor',  // Muse Spark 1.3 Contributor
      'qwen/qwen3.7-flash',               // Qwen3.7 Flash
      'minimax/minimax-m3',               // MiniMax M3
    ],
  },
  {
    id: 'production',
    name: 'Target config (production)',
    summary: 'the line-up a real season is meant to be played on.',
    molly: 'openai/gpt-5.6-luna',
    players: [
      'deepseek/deepseek-v4-pro',         // DeepSeek V4 Pro 0423
      'openai/gpt-5.6-sol',               // GPT-5.6 Sol
      'z-ai/glm-5.3',                     // GLM 5.3
      'anthropic/claude-sonnet-5',        // Claude Sonnet 5
      // The point says "Gemini 3.7" and there is no such model: every 3.x
      // Gemini the catalogue serves is a Flash or a Lite. Konrad settled it —
      // the *tier* is what the seat is for, so a production line-up takes the
      // nearest Pro and gives up the version number. The mismatch with
      // `PROJECT.md` is deliberate, not a transcription slip.
      'google/gemini-3.1-pro-preview',    // Gemini 3.1 Pro Preview
      'nvidia/nemotron-3-ultra-550b-a55b',// Nemotron 3 Ultra
      'moonshotai/kimi-k3',               // Kimi K3
      // The point says "Ox Alpha" and the catalogue has no match of any kind.
      // Konrad replaced it, asked for a Qwen3.7 Pro, and there is no Pro tier
      // either — Qwen3.7 ships as Flash, Plus and Max. He took **Plus** on the
      // prices: $0.32/$1.28 per million in/out against Max's $1.475/$4.425, so
      // about a quarter of the flagship and still a clear step up from the
      // cheap preset's Qwen3.7 Flash ($0.03/$0.13) at its seat 9. A deliberate
      // mid-tier pick.
      'qwen/qwen3.7-plus',                // Qwen3.7 Plus
      'poolside/laguna-s-2.1',            // Laguna S 2.1
      'minimax/minimax-m3',               // MiniMax M3
    ],
  },
];

/** @returns {?object} the preset with that id, or null. */
export function presetById(id) {
  return PRESETS.find((preset) => preset.id === id) ?? null;
}

/**
 * Applies a preset to a season draft, **overwriting** Molly and the whole cast
 * and setting the cast to the preset's own size.
 *
 * Those are the two things the configuration form is otherwise built to refuse.
 * `applyDefaults` above never touches a slot the user has set, and
 * `setPlayerCount` in `seasonForm.js` will not shrink past an assigned seat —
 * and both rules stand, because they exist to stop the *form* destroying a pick
 * behind the user's back. Applying a preset is the user's own request, which is
 * the distinction those rules turn on. That is also why this does not go
 * through `setPlayerCount`: loosening that function would change what the count
 * field means for every other caller.
 *
 * Two smaller rules:
 *
 * - **An unresolvable id empties its slot and is reported, never substituted**
 *   — `applyDefaults`' rule for a retired default, and for the same reason. It
 *   also empties the slot rather than leaving the old model in it: half a
 *   preset over half a draft is a cast that is neither one. Both presets
 *   resolve whole today, so this has no live case in the data and is checked
 *   against a catalogue with a model taken out of it.
 * - **The Video Editor is left exactly as it is.** The point says nothing about
 *   it, so a preset says nothing about it; `applyDefaults` already treats that
 *   slot as the user's to switch on.
 *
 * @returns {{seats: number, filled: number, molly: boolean, missing: string[]}}
 *   `filled` counts player seats that got a model; `missing` names every id or
 *   name the catalogue could not serve, **once** however many slots wanted it.
 */
export function applyPreset(draft, preset, models) {
  const missing = [];

  const set = (target, id) => {
    const resolved = id ? resolveModel(models, id) : null;
    if (resolved) {
      target.modelId = resolved.modelId;
      target.modelName = resolved.modelName;
      return true;
    }
    target.modelId = '';
    target.modelName = '';
    if (id && !missing.includes(id)) missing.push(id);
    return false;
  };

  const molly = set(draft.molly, preset.molly);

  while (draft.players.length > preset.players.length) draft.players.pop();
  while (draft.players.length < preset.players.length) {
    draft.players.push({ modelId: '', modelName: '' });
  }
  let filled = 0;
  draft.players.forEach((player, index) => {
    if (set(player, preset.players[index])) filled += 1;
  });

  return { seats: draft.players.length, filled, molly, missing };
}
