// Searchable model combobox. OpenRouter serves hundreds of models, so a plain
// <select> is unusable \u2014 this filters as you type and supports keyboard nav.

import { el, clear } from '../dom.js';
import { formatContext, formatPrice } from '../openrouter.js';

const MAX_VISIBLE = 60;

/**
 * @param {object} options
 * @param {Array} options.models       catalogue to choose from
 * @param {string} [options.value]     currently selected model id
 * @param {(model: object|null) => void} options.onChange
 */
export function modelPicker({ models, value, onChange }) {
  let selected = models.find((model) => model.id === value) ?? null;
  let activeIndex = -1;
  let filtered = [];

  const input = el('input', {
    type: 'text',
    class: 'model-input',
    placeholder: 'Search OpenRouter models\u2026',
    autocomplete: 'off',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-autocomplete': 'list',
    value: selected ? selected.name : '',
  });

  const list = el('ul', { class: 'model-list', role: 'listbox', hidden: true });
  const root = el('div', { class: 'model-picker' }, input, list);

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    activeIndex = -1;
  }

  function open(query = '') {
    const needle = query.trim().toLowerCase();
    filtered = needle
      ? models.filter(
          (model) =>
            model.name.toLowerCase().includes(needle) || model.id.toLowerCase().includes(needle),
        )
      : models;

    clear(list);
    if (!filtered.length) {
      list.append(el('li', { class: 'model-empty' }, 'No model matches that search.'));
    }

    filtered.slice(0, MAX_VISIBLE).forEach((model, index) => {
      const meta = [formatContext(model), formatPrice(model)].filter(Boolean).join(' \u00b7 ');
      const option = el(
        'li',
        {
          class: 'model-option' + (model.id === selected?.id ? ' is-selected' : ''),
          role: 'option',
          dataset: { index: String(index) },
          onmousedown: (event) => {
            // mousedown, not click: blur would close the list first.
            event.preventDefault();
            choose(model);
          },
        },
        el('span', { class: 'model-option-name' }, model.name),
        el('span', { class: 'model-option-meta' }, `${model.id}${meta ? ` \u2014 ${meta}` : ''}`),
      );
      list.append(option);
    });

    if (filtered.length > MAX_VISIBLE) {
      list.append(
        el(
          'li',
          { class: 'model-empty' },
          `${filtered.length - MAX_VISIBLE} more \u2014 keep typing to narrow it down.`,
        ),
      );
    }

    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    activeIndex = -1;
  }

  function highlight(next) {
    const options = [...list.querySelectorAll('.model-option')];
    if (!options.length) return;
    activeIndex = (next + options.length) % options.length;
    options.forEach((option, index) => option.classList.toggle('is-active', index === activeIndex));
    options[activeIndex].scrollIntoView({ block: 'nearest' });
  }

  function choose(model) {
    selected = model;
    input.value = model ? model.name : '';
    root.classList.toggle('has-value', Boolean(model));
    close();
    onChange(model);
  }

  input.addEventListener('focus', () => open(''));
  input.addEventListener('input', () => open(input.value));
  input.addEventListener('blur', () => {
    // Restore the label of whatever is actually selected \u2014 a half-typed
    // search string is not a selection.
    input.value = selected ? selected.name : '';
    close();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (list.hidden) open(input.value);
      else highlight(activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(activeIndex - 1);
    } else if (event.key === 'Enter') {
      if (!list.hidden && activeIndex >= 0 && filtered[activeIndex]) {
        event.preventDefault();
        choose(filtered[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      close();
      input.blur();
    }
  });

  root.classList.toggle('has-value', Boolean(selected));
  return root;
}
