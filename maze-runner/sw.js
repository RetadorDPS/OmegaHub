/* =============================================================
   Maze Runner Mobile — Service Worker (v2: RED PRIMERO)

   La v1 servía primero lo que tenía guardado y nunca cambiaba de
   nombre de caché: en los móviles se mezclaban archivos de versiones
   distintas (index.html viejo + código nuevo) y el juego se quedaba en
   negro. Ahora:
     · siempre se pide a la red primero; la caché sólo se usa sin conexión
     · al activarse borra TODAS las cachés anteriores y recarga las
       pestañas abiertas una vez, para que carguen la versión nueva
   Nunca toca peticiones a otro origen (Supabase).
   ============================================================= */

const VERSION = 'v11-2';
const CACHE = 'maze-runner-' + VERSION;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    // las pestañas abiertas con la versión mezclada se recargan una vez
    const wins = await self.clients.matchAll({ type: 'window' });
    for (const c of wins) {
      try { c.navigate(c.url); } catch { /* algunos navegadores no lo permiten */ }
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase y otros: siempre a la red

  event.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (e) {
      const cached = await caches.match(req);
      if (cached) return cached;
      throw e;
    }
  })());
});
