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

export function detailBoxes(detail, depth = 0) {
  if (detail === null || detail === undefined) return null;
  if (typeof detail !== 'object') return valueNode(detail, depth);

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
      valueNode(value, depth),
    )),
  );
}

function valueNode(value, depth) {
  if (value === null || value === undefined) {
    return el('div', { class: 'detail-value is-empty' }, value === null ? 'null' : '—');
  }

  if (typeof value === 'string') {
    const long = value.length > LONG_VALUE;
    return el(
      'div',
      { class: `detail-value is-md${long ? ' is-long' : ''}` },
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
    return el('pre', { class: 'detail-value is-json' }, JSON.stringify(value, null, 2));
  }

  return el('div', { class: 'detail-value is-object' }, detailBoxes(value, depth + 1));
}
