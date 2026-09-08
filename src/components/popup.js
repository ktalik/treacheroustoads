// The title-bar popups (PROJECT.md 2.4).
//
// A popup is a modal with a master-detail body: a list down the left, the
// selected thing's details down the right. The spec says more of these are
// coming, so the shell knows nothing about players — it takes a list of items,
// a renderer for one of them, and gives back a node plus a `close`.
//
// It is deliberately not the generate dialog's `.modal`: that one is a narrow
// column of form fields, and this is a wide two-column reader.

import { el, mount } from '../dom.js';

/**
 * Opens a master-detail popup and returns a handle.
 *
 * The selection lives inside the popup, not in the caller's view state: the
 * player behind it keeps rendering every beat, and a selection stored out there
 * would be rebuilt — and reset — on every frame.
 *
 * @param {object} options
 * @param {string} options.title
 * @param {Array} options.items              anything with an `id`
 * @param {function} options.renderItem      (item, {selected}) => Node, for the list
 * @param {function} options.renderDetail    (item) => Node, for the right side
 * @param {?string} [options.empty]          shown instead of the body when there are no items
 * @param {?string} [options.selectedId]     which row starts selected
 * @param {?function} [options.renderBody]   one plain pane instead of the split;
 *   `items`/`renderItem`/`renderDetail` are ignored. Settings (2.17) is one
 *   pane of controls, not a list of things to pick between.
 * @returns {{node: Node, close: function}}
 */
export function openPopup({
  title, items = [], renderItem, renderDetail, empty = null, selectedId = null, renderBody = null,
}) {
  let selected = items.find((item) => item.id === selectedId) ?? items[0] ?? null;

  const body = el('div', { class: 'popup-body' + (renderBody ? ' is-plain' : '') });

  function draw() {
    if (renderBody) {
      mount(body, renderBody({ close: () => close() }));
      return;
    }
    if (!items.length) {
      mount(body, el('p', { class: 'muted' }, empty ?? 'Nothing to show yet.'));
      return;
    }
    mount(
      body,
      el(
        'div',
        { class: 'popup-split' },
        el(
          'div',
          { class: 'popup-list' },
          items.map((item) => {
            const row = renderItem(item, { selected: item.id === selected?.id });
            row.classList.add('popup-item');
            if (item.id === selected?.id) row.classList.add('is-selected');
            row.addEventListener('click', () => { selected = item; draw(); });
            return row;
          }),
        ),
        el('div', { class: 'popup-detail' }, selected ? renderDetail(selected) : null),
      ),
    );
  }
  draw();

  const backdrop = el(
    'div',
    {
      class: 'modal-backdrop',
      onclick: (event) => { if (event.target === backdrop) close(); },
    },
    el(
      'div',
      { class: 'popup card', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      el(
        'div',
        { class: 'popup-head' },
        el('h2', {}, title),
        el('button', { class: 'btn btn-ghost btn-sm', 'aria-label': 'Close', onclick: () => close() }, '✕'),
      ),
      body,
    ),
  );

  // Escape closes it. The listener is on the document because focus may be
  // anywhere inside — and it is removed on close, or it would outlive the view.
  function onKey(event) {
    if (event.key === 'Escape') close();
  }
  document.addEventListener('keydown', onKey);

  function close() {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
  }

  document.body.append(backdrop);
  return { node: backdrop, close };
}
