// Abre sin internet y sirve las fotos guardadas en el teléfono.
const V = 'mi-closet-app-269b26bb9d', FOTOS = 'mi-closet-fotos', LIB = 'mi-closet-lib-1';
const BASE = ["css/app.css","icono-180.png","icono-512.png","index.html","js/app.js","js/clima.js","js/datos.js","js/local.js","js/logica.js","js/movimiento.js","js/recorte-worker.js","js/recorte.js","letra.woff2","lib/ort.js","manifest.webmanifest"];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mi-closet-') && ![V, FOTOS, LIB].includes(x)).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), raiz = new URL('./', registration.scope).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(raiz)) return;
  const r = u.pathname.slice(raiz.length);
  if (r.startsWith('_foto/')) return e.respondWith(caches.open(FOTOS).then(c => c.match(u.href)).then(x => x || new Response('', { status: 404 })));
  if (/^lib\/.*\.(wasm|json)$/.test(r)) return e.respondWith(caches.open(LIB).then(async c => { const x = await c.match(u.href); if (x) return x; const n = await fetch(e.request); if (n.ok) e.waitUntil(c.put(u.href, n.clone())); return n; }));
  e.respondWith(caches.open(V).then(c => c.match(r === '' ? 'index.html' : u.pathname)).then(x => x || fetch(e.request)));
});
