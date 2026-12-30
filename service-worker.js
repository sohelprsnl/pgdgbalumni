/**
 * Offline support for the app's own files only.
 *
 * Network first, cache as fallback: members always get the newest version when
 * online. Member data is never cached here: real records for a local check stay out too. In Phase 2 the Supabase requests go
 * to another origin, and the origin check below leaves them alone.
 *
 * Raise VERSION with every release, and add new files to SHELL.
 */
const VERSION = 'online-202612300150';
const CACHE = `pgdgb-${VERSION}`;
const js = (dir, names) => names.map((n) => `assets/js/${dir}${n}.js`);
const SHELL = [
  ...['index', 'login', 'register', 'claim', 'home', 'dashboard', 'directory', 'events', 'gallery', 'batches', 'companies', 'industries', 'careers', 'profile', 'settings', 'admin', 'privacy', 'terms', 'delete-account'].map((p) => `${p}.html`),
  'manifest.json', 'assets/css/app.css', 'assets/fonts/source-serif-4-latin-wght-normal.woff2', 'assets/icons/icon.svg', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png', 
  ...js('', ['api', 'config']),
  ...js('core/', ['choices', 'csv', 'cv', 'docx', 'download', 'extras', 'fields', 'format', 'history', 'html', 'image', 'names', 'preview', 'universities', 'url', 'whatsapp', 'xlsx', 'zip']),
  ...js('backend/', ['importer', 'search', 'visibility']),
  ...js('backend-supabase/', ['admin', 'auth', 'captcha', 'client', 'connection', 'gallery', 'members', 'posts', 'safety', 'shared']),
  ...js('ui/', ['album', 'auth-layout', 'batch', 'charts', 'components', 'history', 'icons', 'id-card', 'lists', 'posts', 'pwa', 'safety', 'shell', 'suggest']),
  ...js('pages/', ['claim', 'dashboard', 'delete-account', 'directory', 'events', 'gallery', 'groups', 'home', 'login', 'profile', 'register', 'settings']),
  ...js('pages/admin/', ['cv', 'import', 'index', 'lists', 'members', 'names', 'overview', 'photos', 'reports', 'review', 'system']),
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('pgdgb-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** Some hosts serve login.html as /login. Then the copy sits under the other name, or carries a redirect that a browser does not accept for a page. */
async function stored(cache, address) {
  const res = (await cache.match(address)) || (await cache.match(`${address}.html`));
  return res?.redirected ? new Response(await res.blob(), { headers: res.headers }) : res;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || /\/(local-data|DATABASE)\//i.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      // Page addresses can carry a search text or a member id, so they are stored without it.
      if (res.ok && res.type === 'basic') e.waitUntil(cache.put(url.origin + url.pathname, res.clone()));
      return res;
    } catch {
      return (await stored(cache, url.origin + url.pathname)) || (e.request.mode === 'navigate' && (await stored(cache, new URL('index.html', self.registration.scope).href))) || Response.error();
    }
  })());
});
