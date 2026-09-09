// The expandable payload on a log entry, as boxes instead of a JSON dump.
//
// The interesting entries are in the hidden rooms — an LLM call carries
// `model`, `purpose`, `prompt`, `response`, `data`, `usage` — and the values
// that matter are Markdown documents. One box per property, with the property
// name as a small header and the value rendered rather than stringified.

import { el } from '../dom.js';
import { renderMarkdown } from './markdown.js';

/** Past this depth a nested object is shown as JSON rather than more boxes. */
const MAX_DEPTH = 2;

/** Values this long get their own scroll box, so one prompt cannot fill the panel. */
const LONG_VALUE = 400;

/**
 * @param {*} detail
 * @param {object} [options]
 * @param {number} [options.depth]  how deep this box already is
 * @param {?string} [options.path]  a stable name for this subtree, used to key
 *   the scroll offset of every box inside it (2.26). The caller supplies the
 *   scope — which entry, in which panel — and the property names are appended
 *   as the recursion descends, so `log:e42.prompt` names the same box on every
 *   render even though the node itself is thrown away and rebuilt each time.
 *   Omit it and nothing is keyed: a bare `prompt` would be the same key for
 *   every entry in the panel, which is worse than remembering nothing.
 */
export function detailBoxes(detail, { depth = 0, path = null } = {}) {
  if (detail === null || detail === undefined) return null;
  if (typeof detail !== 'object') return valueNode(detail, depth, path);

  const entries = Array.isArray(detail)
    ? detail.map((item, index) => [`${index + 1}`, item])
    : Object.entries(detail);

  if (!entries.length) {
    return el('p', { class: 'detail-empty muted small' }, Array.isArray(detail) ? 'Empty list' : 'Nothing');
  }

  return el(
    'div',
    { class: `detail-boxes${depth ? ' is-nested' : ''}` },
    entries.map(([key, value]) => el(
      'div',
      { class: 'detail-box' },
      el('div', { class: 'detail-key' }, key),
      valueNode(value, depth, path === null ? null : `${path}.${key}`),
    )),
  );
}

/**
 * A box that scrolls inside itself has to be findable again after the render
 * that replaced it (2.26). Boxes with no scrollbar are left unkeyed — there is
 * nothing to remember, and an attribute on every value node would be noise.
 */
function scrollable(path) {
  return path ? { dataset: { scrollKey: path } } : {};
}

function valueNode(value, depth, path = null) {
  if (value === null || value === undefined) {
    return el('div', { class: 'detail-value is-empty' }, value === null ? 'null' : '—');
  }

  if (typeof value === 'string') {
    const long = value.length > LONG_VALUE;
    return el(
      'div',
      {
        class: `detail-value is-md${long ? ' is-long' : ''}`,
        ...(long ? scrollable(path) : {}),
      },
      renderMarkdown(value),
    );
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return el('div', { class: 'detail-value is-scalar' }, String(value));
  }

  // A flat list of ids or names reads better as chips than as a nested box.
  if (Array.isArray(value) && value.every((item) => item === null || typeof item !== 'object')) {
    if (!value.length) return el('div', { class: 'detail-value is-empty' }, 'none');
    return el(
      'div',
      { class: 'detail-value is-chips' },
      value.map((item) => el('span', { class: 'detail-chip' }, String(item))),
    );
  }

  if (depth >= MAX_DEPTH) {
    return el('pre', { class: 'detail-value is-json', ...scrollable(path) }, JSON.stringify(value, null, 2));
  }

  return el(
    'div',
    { class: 'detail-value is-object' },
    detailBoxes(value, { depth: depth + 1, path }),
  );
}
