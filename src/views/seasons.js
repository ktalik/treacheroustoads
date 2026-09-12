// Main menu: every season, with its days nested underneath, and where all of
// it is being kept.

import { el } from '../dom.js';
import { getSeasons, deleteSeason, folderStatus, connectFolder, reloadFolder, disconnectFolder,
  saveStatus, retrySave, storageReport, refreshStorage, requestPersistence,
  onExternalChange, tabReport, catchUp,
  importSeasonFile } from '../store.js';
import { downloadSeason } from '../storage/transfer.js';
import { navigate } from '../router.js';

/**
 * What the last import did, so the page can say so (6.7).
 *
 * Module-level for the same reason `rolesShown` is in `season.js`: the import
 * finishes by re-rendering the page, and a result kept inside the view would be
 * thrown away by the very render that is meant to show it.
 */
let lastImport = null;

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
        // 6.7: the second copy a Firefox user can actually have. It is
        // per-season deliberately — a single file of every season would be
        // tens of megabytes and is not something anybody wants back.
        el(
          'button',
          {
            class: 'btn btn-ghost btn-sm',
            title: 'Save this whole season — cast, days, logs — to a file',
            onclick: () => downloadSeason(season),
          },
          'Export',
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

/**
 * How an import went, on screen (6.7).
 *
 * A silent success is how 6.3's whole problem started, so this says all three
 * things the result carries: how many days came in, how many were dropped, and
 * what the season is called now — the name matters because an import never
 * overwrites, so a re-import is a second copy under a suffixed name and nothing
 * else on the page would say which one is new.
 */
export function importSummary(result) {
  if (!result) return null;
  if (!result.ok) return result.reason;
  const parts = [`Imported "${result.season.name}"`];
  parts.push(result.reopened
    ? 'with no readable days, so it opens on a fresh day 1'
    : `with ${result.days} day${result.days === 1 ? '' : 's'}`);
  if (result.dropped) {
    parts.push(`${result.dropped} day${result.dropped === 1 ? ' was' : 's were'} unreadable and dropped`);
  }
  if (result.withoutLog) {
    parts.push(`${result.withoutLog} came in without ${result.withoutLog === 1 ? 'its' : 'their'} log`);
  }
  if (result.renamed) parts.push('renamed, because a season of that name is already here');
  return `${parts.join(' — ')}.`;
}

function importResult(rerender) {
  if (!lastImport) return null;
  const message = importSummary(lastImport);
  return el(
    'div',
    { class: `card import-result${lastImport.ok ? '' : ' is-bad'}` },
    el('p', {}, message),
    el(
      'div',
      { class: 'modal-actions' },
      lastImport.ok
        ? el('a', { class: 'btn btn-primary btn-sm', href: `#/seasons/${lastImport.season.id}` }, 'Open it')
        : null,
      el(
        'button',
        { class: 'btn btn-ghost btn-sm', onclick: () => { lastImport = null; rerender(); } },
        'Dismiss',
      ),
    ),
  );
}

/**
 * Loading a season back from a file (6.7).
 *
 * It sits with the storage bar, because that region is "where your data lives"
 * and this is the only second copy a browser without the File System Access API
 * can have. It is deliberately nowhere near the day-removal control on the
 * season page, which 6.4 put behind a disclosure and a typed phrase.
 */
function importBar(rerender) {
  const field = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'import-field',
    onchange: async () => {
      const file = field.files?.[0];
      if (!file) return;
      try {
        lastImport = importSeasonFile(await file.text());
      } catch (err) {
        lastImport = { ok: false, reason: `That file could not be read — ${err?.message || String(err)}` };
      }
      // A second import of the same file must fire `change` again.
      field.value = '';
      rerender();
    },
  });

  return el(
    'div',
    { class: 'storage-bar transfer-bar' },
    el(
      'span',
      { class: 'muted small' },
      // Said out loud, so nobody expects a merge: importing the season you
      // exported ten minutes ago gives you two seasons, not one updated one.
      'An imported season is always a new season — nothing already here is overwritten or merged.',
    ),
    el(
      'button',
      {
        class: 'btn btn-ghost btn-sm',
        title: 'Load a season from a file exported from this app',
        onclick: () => field.click(),
      },
      'Import a season…',
    ),
    field,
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

/**
 * How full the browser's store is, and whether the browser has agreed to keep
 * it (6.5, 6.6) — the same silence that lost a day, only further away.
 *
 * It is deliberately in the storage bar's own quiet register and **not** a
 * `.save-fault` card: a store that is 60% full has failed at nothing, and the
 * loud, non-dismissible one is reserved for a write that really did fail.
 *
 * Both answers arrive asynchronously and neither is polled. The estimate is
 * read when this page draws and only when something has been written since
 * (`refreshStorage` decides), and a reading that moved the numbers re-renders
 * once — by which time the cache is fresh, so the next draw reads nothing.
 * `requestPersistence()` is memoised in the store and was already fired at
 * boot; calling it here waits on that one request rather than making a second.
 */
function storageRoom(rerender) {
  const report = storageReport();
  refreshStorage().then((result) => { if (result.changed) rerender(); });
  if (report.persistenceState === 'unknown') {
    requestPersistence().then((answer) => { if (answer.state !== 'unknown') rerender(); });
  }

  const lines = [];
  // An estimate that came back without numbers says so; one that has not come
  // back at all says nothing, because a page must not report an answer it does
  // not have.
  if (report.read) lines.push(report.space.text);
  if (report.persistence) lines.push(report.persistence.text);
  if (!lines.length) return null;

  const warn = Boolean(report.space?.warn);
  return el(
    'p',
    { class: `storage-room small${warn ? ' is-warn' : ''}` },
    lines.join(' '),
    warn ? el('strong', {}, ` ${report.space.advice}`) : null,
  );
}

/**
 * What two tabs can and cannot do (section 16 point 3).
 *
 * A line under the storage bar, in `.storage-room`'s register and never
 * `.save-fault`'s: two tabs being open is normal and the list is merged now,
 * so nothing has failed. The wording is `describeTabs`', not this view's, and
 * it says nothing at all when there is nothing to say.
 *
 * The button is for the case the channel cannot cover — a browser without
 * `BroadcastChannel`, or a message that was missed while this tab was busy.
 */
function tabNotice(rerender) {
  const report = tabReport();
  if (!report) return null;
  return el(
    'p',
    { class: 'storage-room tab-notice small' },
    report.text,
    report.advice ? el('strong', {}, ` ${report.advice}`) : null,
    ' ',
    el(
      'button',
      {
        class: 'btn btn-ghost btn-sm',
        title: 'Re-read every season from this browser’s own store',
        onclick: async () => { await catchUp(); rerender(); },
      },
      'Catch up',
    ),
  );
}

export function seasonsView({ rerender }) {
  const node = seasonsPage(rerender);
  // Another tab wrote, or turned up (section 16 point 2). A whole re-render is
  // what every button on this page already does, and the season list is
  // precisely what the point is about.
  const stopWatchingTabs = onExternalChange(() => rerender());
  node.addEventListener('view:teardown', stopWatchingTabs);
  return node;
}

function seasonsPage(rerender) {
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
      importResult(rerender),
      storageBar(rerender),
      storageRoom(rerender),
      tabNotice(rerender),
      importBar(rerender),
    );
  }

  return el(
    'section',
    { class: 'page' },
    header,
    el('div', { class: 'season-grid' }, seasons.map((season) => seasonCard(season, rerender))),
    saveFault(rerender),
    importResult(rerender),
    storageBar(rerender),
    storageRoom(rerender),
    tabNotice(rerender),
    importBar(rerender),
  );
}
