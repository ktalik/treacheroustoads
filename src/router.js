// Hash routing. Routes are matched in order; `:name` captures a path segment.

const routes = [];

export function route(pattern, handler) {
  const keys = [];
  const source = pattern
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  routes.push({ regex: new RegExp(`^/${source}/?$`), keys, handler });
}

export function navigate(path) {
  window.location.hash = `#${path}`;
}

export function currentPath() {
  const hash = window.location.hash.replace(/^#/, '');
  return hash || '/';
}

export function resolve(path) {
  for (const { regex, keys, handler } of routes) {
    const match = path.match(regex);
    if (!match) continue;
    const params = Object.fromEntries(keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
    return { handler, params };
  }
  return null;
}

export function onRouteChange(callback) {
  window.addEventListener('hashchange', callback);
}
