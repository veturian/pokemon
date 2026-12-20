/* ROMDocs service worker: online first, saved copy when offline.
   Each page is saved the first time it is opened, so guides you have
   visited keep working without a connection. */
const CACHE = 'romdocs-v2';
const CORE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const OFFLINE_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ROMDocs · Offline</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#10161a;color:#f1efe8;font:17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}
.b{max-width:24rem;padding:24px}img{width:96px;height:96px}h1{margin:12px 0 6px;font-size:1.3rem}p{margin:0 0 18px;color:#c2c6c4}
a{display:inline-block;padding:8px 16px;border-radius:10px;background:#6868d9;color:#fff;font-weight:700;text-decoration:none}</style></head>
<body><div class="b"><img src="/pokemon/icons/icon-192.png" alt=""><h1>You're offline</h1><p>This guide hasn't been saved yet. Open it once while you're online and it will work offline after that.</p><a href="/pokemon/">Back to ROMDocs</a></div></body></html>`;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // analytics and outside links go straight to the network
  // One saved copy per page: tracking tails such as ?fbclid=... never create their own copy.
  const key = url.origin + url.pathname;
  e.respondWith(
    // 'no-cache' makes the browser check with the server every time (a quick
    // 304 when nothing changed) instead of reusing its 10-minute HTTP copy.
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(key, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(key) || await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          return new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
        return new Response('', { status: 503 });
      })
  );
});
