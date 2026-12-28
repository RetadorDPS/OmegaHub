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

const VERSION = 'f7c9-expedicion-1';   // M14.2–M14.3 (pasos bajos, pies sin patinar, traspaso de peso, cámara por situación y sus ajustes) sobre EXP-01C (f7c9-exp01c-1)
const CACHE = 'maze-runner-' + VERSION;
// lo mínimo para que la app instalada abra aunque la red falle al arrancar
const CORE = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
// si la red tarda más que esto y hay copia guardada, se usa la copia
const NET_WAIT_MS = 4500;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  // v13b: ya NO se recargan las ventanas abiertas (en la app instalada
  // cortaba el arranque); basta con borrar las cachés viejas
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

const fromCache = async (req, nav) => {
  const hit = await caches.match(req, { ignoreSearch: nav });
  if (hit) return hit;
  if (nav) return (await caches.match('index.html')) || (await caches.match('./'));
  return null;
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.destination === 'video' || req.headers.has('Range')) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase, fuentes…: siempre a la red
  const nav = req.mode === 'navigate';

  event.respondWith((async () => {
    // red primero (nunca mezcla versiones), pero sin quedarse colgado:
    // con mala cobertura, pasado NET_WAIT_MS se sirve la copia guardada
    const net = (nav ? fetch(req) : fetch(req, { cache: 'no-cache' })).then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    });
    const slow = new Promise((resolve) => setTimeout(resolve, NET_WAIT_MS, 'slow'));
    try {
      const first = await Promise.race([net, slow]);
      if (first !== 'slow') return first;
      const cached = await fromCache(req, nav);
      return cached || await net;
    } catch (e) {
      const cached = await fromCache(req, nav);
      if (cached) return cached;
      throw e;
    }
  })());
});
