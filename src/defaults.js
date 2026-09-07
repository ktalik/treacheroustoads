// The models a new season starts with, so configuring one is a glance rather
// than eleven searches. The user can change any of them before creating.
//
// Ids are matched against the live OpenRouter catalogue: a model that has been
// retired simply leaves its slot empty rather than silently substituting
// something else. The `:batch` variants are deliberately avoided — they run
// through the batch API and are no use for an interactive simulation.

/** Molly and the Video Editor both start here. */
export const DEFAULT_CREW_MODEL = 'deepseek/deepseek-v4-flash-0731';

/** Seat 1..5, in order. Seats beyond this start empty. */
export const DEFAULT_CAST_MODELS = [
  'xiaomi/mimo-v2.5',
  'openai/gpt-5.6-luna',
  'z-ai/glm-5.3-flash',
  'deepseek/deepseek-v4-flash-0731',
  'qwen/qwen3.7-flash',
];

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
  draft.players.forEach((player, index) => fill(player, DEFAULT_CAST_MODELS[index]));

  return { applied, missing };
}
