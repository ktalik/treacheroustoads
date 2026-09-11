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
