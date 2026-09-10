// Main menu: every season, with its days nested underneath, and where all of
// it is being kept.

import { el } from '../dom.js';
import { getSeasons, deleteSeason, folderStatus, connectFolder, reloadFolder, disconnectFolder,
  saveStatus, retrySave } from '../store.js';
import { navigate } from '../router.js';

function dayChip(season, day) {
  const partial = day.status !== 'generated' && day.checkpoint;
  return el(
    'a',
    {
      class: `day-chip is-${day.status}` + (partial ? ' is-partial' : ''),
      href: `#/seasons/${season.id}/days/${day.number}`,
      title: day.status === 'generated'
        ? 'Generated'
        : partial ? 'Part-generated — can be carried on' : 'Not generated yet',
    },
    `Day ${day.number}`,
  );
}

function seasonCard(season, onChange) {
  const models = new Set(season.players.map((player) => player.modelId));
  return el(
    'article',
    { class: 'card season-card' },
    el(
      'header',
      { class: 'season-card-head' },
      el(
        'div',
        {},
        el('h2', {}, el('a', { href: `#/seasons/${season.id}` }, season.name)),
        el(
          'p',
          { class: 'muted' },
          `${season.players.length} players · ${models.size} distinct models · ${season.days.length} day${season.days.length === 1 ? '' : 's'}`,
        ),
      ),
      el(
        'div',
        { class: 'season-card-actions' },
        // 1.5: the line-up is the expensive part of setting a season up, so it
        // can be lifted into a new one and edited before anything is created.
        el(
          'a',
          {
            class: 'btn btn-ghost btn-sm',
            href: `#/seasons/${season.id}/copy`,
            title: 'Start a new season with this line-up',
          },
          'Copy',
        ),
        el(
          'button',
          {
            class: 'btn btn-ghost btn-sm btn-danger',
            onclick: () => {
              if (confirm(`Delete "${season.name}"? This cannot be undone.`)) {
                deleteSeason(season.id);
                onChange();
              }
            },
          },
          'Delete',
        ),
      ),
    ),
    el('div', { class: 'day-strip' }, season.days.map((day) => dayChip(season, day))),
  );
}

/**
 * Where the data lives (1.10). Without a folder everything is in this browser
 * and goes when its storage is cleared; with one, seasons, day logs and
 * episodes are real files that the app reads back on the next visit and carries
 * on generating from.
 */
/**
 * A store that is not taking writes (6.3). The day view has its own, louder
 * version of this — a day being generated is what a failed save costs most —
 * but the seasons page is where "where the data lives" is answered, so it says
 * so here too.
 */
function saveFault(rerender) {
  const status = saveStatus();
  if (status.ok) return null;
  return el(
    'div',
    { class: 'card save-fault' },
    el('h2', {}, 'Seasons are not being saved'),
    status.faults.map((fault) => el('p', {}, el('strong', {}, `${fault.where}: `), fault.message)),
    el(
      'div',
      { class: 'modal-actions' },
      el(
        'button',
        {
          class: 'btn btn-primary',
          onclick: async () => { await retrySave(); rerender(); },
        },
        'Try saving again',
      ),
    ),
  );
}

function storageBar(rerender) {
  const status = folderStatus();

  if (!status.supported) {
    return el(
      'p',
      { class: 'storage-bar muted small' },
      'Seasons are kept in this browser. This browser cannot open a folder, so there are no files on disk.',
    );
  }

  if (!status.connected) {
    return el(
      'div',
      { class: 'storage-bar' },
      el('span', { class: 'muted small' }, 'Seasons are kept in this browser only.'),
      el(
        'button',
        {
          class: 'btn btn-ghost btn-sm',
          onclick: async () => {
            try {
              await connectFolder();
              rerender();
            } catch { /* the picker was dismissed */ }
          },
        },
        'Save to a folder…',
      ),
    );
  }

  return el(
    'div',
    { class: 'storage-bar is-connected' },
    el('span', { class: 'small' }, `Saving to `, el('strong', {}, status.name), '/'),
    status.error ? el('span', { class: 'error small' }, status.error) : null,
    el(
      'button',
      { class: 'btn btn-ghost btn-sm', title: 'Discard what this browser holds and re-read the folder', onclick: async () => { await reloadFolder(); rerender(); } },
      'Reload from folder',
    ),
    el(
      'button',
      { class: 'btn btn-ghost btn-sm', onclick: async () => { await disconnectFolder(); rerender(); } },
      'Disconnect',
    ),
  );
}

export function seasonsView({ rerender }) {
  const seasons = getSeasons();

  const header = el(
    'div',
    { class: 'page-head' },
    el(
      'div',
      {},
      el('h1', {}, 'Seasons'),
      el('p', { class: 'muted' }, 'Every season is a run of the game. Open a day to watch it.'),
    ),
    el('a', { class: 'btn btn-primary', href: '#/seasons/new' }, 'New season'),
  );

  if (!seasons.length) {
    return el(
      'section',
      { class: 'page' },
      header,
      el(
        'div',
        { class: 'card empty-state' },
        el('div', { class: 'empty-mark' }, '◉'),
        el('h2', {}, 'The pond is empty'),
        el(
          'p',
          { class: 'muted' },
          'No seasons yet. Create one, cast the players, and give each of them a model to play with.',
        ),
        el(
          'button',
          { class: 'btn btn-primary', onclick: () => navigate('/seasons/new') },
          'Create the first season',
        ),
      ),
      saveFault(rerender),
      storageBar(rerender),
    );
  }

  return el(
    'section',
    { class: 'page' },
    header,
    el('div', { class: 'season-grid' }, seasons.map((season) => seasonCard(season, rerender))),
    saveFault(rerender),
    storageBar(rerender),
  );
}
