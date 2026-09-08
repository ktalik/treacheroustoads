// Prompts live as Markdown in /prompts and are referenced by name from the code
// (PROJECT.md milestone 1.14), so they can be edited without touching JS.
//
// Templating is deliberately dumb: `{{name}}` is replaced by the value from the
// context. A missing key is a bug, not an empty string, so it throws.

const PROMPT_DIR = new URL('../prompts/', import.meta.url);

const cache = new Map();

/** Fetches and caches a prompt file. `name` omits the .md extension. */
export function loadPrompt(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(new URL(`${name}.md`, PROMPT_DIR))
        .then((response) => {
          if (!response.ok) throw new Error(`Prompt "${name}" not found (${response.status})`);
          return response.text();
        })
        .catch((err) => {
          cache.delete(name);
          throw err;
        }),
    );
  }
  return cache.get(name);
}

/**
 * Substitutes `{{key}}` placeholders. Throws on an unknown placeholder.
 *
 * `name` is only for the error message, and it earns its place: a missing
 * placeholder stops the whole day, and "Prompt placeholder "floorNote" has no
 * value" does not say which of nine prompt files asked for it (2.9). Naming the
 * file turns that into a one-line diagnosis.
 */
export function fill(template, context, name = null) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in context)) {
      throw new Error(
        name
          ? `Prompt "${name}" has no value for placeholder "${key}"`
          : `Prompt placeholder "${key}" has no value`,
      );
    }
    const value = context[key];
    return value === null || value === undefined ? '' : String(value);
  });
}

export async function renderPrompt(name, context) {
  return fill(await loadPrompt(name), context, name);
}

/** Every placeholder a template expects — used by the tests to catch drift. */
export function placeholdersIn(template) {
  return [...new Set([...template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
}
