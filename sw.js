// Cotizador 3D — permite instalar la app y usarla sin internet.
const CACHE = 'cotizador-3d-v42-mesa-impresion';
const BASE = ['./recuperar.html', './css/recuperar.css', './js/recuperar.js', './js/mirror-guard.js', './', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './css/curso.css', './js/curso.js', './css/quiron.css', './css/workspace.css', './css/taller.css', './css/design.css', './css/grafito.css', './js/grafito.js', './css/mesa-impresion.css', './js/mesa-impresion.js', './fonts/figtree-latin-wght-normal.woff2', './fonts/bricolage-grotesque-latin-wght-normal.woff2', './js/file-parser.js', './js/file-worker.js', './js/lib/xmldom-0.9.12.min.js', './js/lib/jszip-3.10.1.min.js', './js/lib/three-r128.min.js', './js/persistence.js', './js/model3mf.js', './js/firebase-config.js', './js/account.js', './js/google.js', './fonts/poppins-latin-400-normal.woff2', './fonts/poppins-latin-700-normal.woff2', './fonts/ibm-plex-mono-latin-400-normal.woff2', './fonts/ibm-plex-mono-latin-600-normal.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                       // las llamadas a Google (POST) van directo
  if (url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  const libs = url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/') || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (libs) {                                             // librerías y fuentes: primero caché
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })));
    return;
  }
  if (url.origin === location.origin) {                   // la app: primero red (para tener siempre la última versión)
    e.respondWith(fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
  }
});
