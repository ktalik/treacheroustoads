import { el, mount } from './dom.js';
import { route, resolve, currentPath, onRouteChange } from './router.js';
import { getSeason, reconnectFolder, ready } from './store.js';
import { seasonsView } from './views/seasons.js';
import { seasonFormView } from './views/seasonForm.js';
import { seasonView } from './views/season.js';
import { dayView } from './views/day.js';

const app = document.getElementById('app');
const crumbs = document.getElementById('crumbs');

route('/', seasonsView);
route('/seasons/new', seasonFormView);
// Copying a configuration is the same screen, pre-filled (PROJECT.md 1.5).
route('/seasons/:seasonId/copy', seasonFormView);
route('/seasons/:seasonId', seasonView);
route('/seasons/:seasonId/days/:dayNumber', dayView);

let currentNode = null;

function breadcrumbs(path, params) {
  const trail = [];
  if (path !== '/') trail.push({ label: 'Seasons', href: '#/' });

  if (params.seasonId) {
    const season = getSeason(params.seasonId);
    if (season) trail.push({ label: season.name, href: `#/seasons/${season.id}` });
  }
  if (params.dayNumber) trail.push({ label: `Day ${params.dayNumber}`, href: null });
  if (path === '/seasons/new') trail.push({ label: 'New season', href: null });
  if (path.endsWith('/copy')) trail.push({ label: 'Copy', href: null });

  mount(
    crumbs,
    el(
      'div',
      { class: 'crumb-trail' },
      trail.flatMap((crumb, index) => [
        index > 0 ? el('span', { class: 'crumb-sep' }, '/') : null,
        crumb.href
          ? el('a', { class: 'crumb', href: crumb.href }, crumb.label)
          : el('span', { class: 'crumb is-current' }, crumb.label),
      ]),
    ),
  );
}

function render() {
  // Let the outgoing view stop timers and listeners.
  currentNode?.dispatchEvent(new CustomEvent('view:teardown'));

  const path = currentPath();
  const match = resolve(path);

  if (!match) {
    currentNode = el(
      'section',
      { class: 'page' },
      el(
        'div',
        { class: 'card empty-state' },
        el('h2', {}, 'Lost in the reeds'),
        el('p', { class: 'muted' }, `Nothing lives at ${path}.`),
        el('a', { class: 'btn btn-primary', href: '#/' }, 'Back to seasons'),
      ),
    );
    mount(app, currentNode);
    breadcrumbs(path, {});
    return;
  }

  currentNode = match.handler({ params: match.params, rerender: render });
  mount(app, currentNode);
  breadcrumbs(path, match.params);
  window.scrollTo({ top: 0 });
}

onRouteChange(render);

// The seasons live in IndexedDB now (6.3), so reading them is asynchronous
// even though every getter in `store.js` is not. Mounting before they are in
// memory would show an empty seasons page and, worse, a day view that thinks
// its day does not exist — so the first render waits, and only the first.
await ready();
render();

// If the user picked a folder on an earlier visit and Chrome still holds the
// grant, the seasons on disk are the ones to show — that is what makes
// "restart and carry on generating" work (PROJECT.md 1.10). No prompt: asking
// for the folder back needs a click, and the seasons page offers one.
reconnectFolder()
  .then((result) => { if (result) render(); })
  .catch((err) => console.warn('[app] could not reopen the saved folder', err));
