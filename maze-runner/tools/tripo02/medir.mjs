/* M13 · Recorrido reproducible: selector → partida → primer combate (lobos).
   Mide tiempo hasta control, descargas, fotograma p50/p95, llamadas de dibujo,
   triángulos, geometrías, texturas y montón JS.
   Uso: node tools/tripo02/medir.mjs <url-base> <etiqueta> [salida.json]
   Q='&t2=0' añade parámetros a la URL (p. ej. el interruptor del lote Tripo 02).
   (p. ej. http://127.0.0.1:8010). Semilla 4242, Mateo, normal, Área de día.
   ATENCIÓN: en este equipo el navegador va sin GPU (SwiftShader). Las cifras
   sirven para comparar versiones en el MISMO equipo, no son las de un móvil. */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const [BASE = 'http://127.0.0.1:8010', TAG = 'actual', OUT] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const ctx = await browser.createBrowserContext();   // sin caché ni service worker de otras pasadas
const page = await ctx.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 915, height: 412 });

// descargas: bytes en la red por fase (arranque, selector, partida, combate)
const cdp = await page.createCDPSession(); await cdp.send('Network.enable');
const reqs = new Map(), fase = { n: 'arranque' }, bajadas = [];
cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, fase: fase.n }));
cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) bajadas.push({ ...r, bytes: e.encodedDataLength }); });
const resumen = () => {
  const by = {};
  for (const b of bajadas) { const f = (by[b.fase] ??= { n: 0, kb: 0, glb: [] }); f.n++; f.kb += b.bytes / 1024; if (/\.glb/.test(b.url)) f.glb.push(b.url.replace(/^.*?\/models\//, 'models/').replace(/\?.*$/, '') + ` (${Math.round(b.bytes / 1024)} KB)`); }
  for (const f of Object.values(by)) f.kb = Math.round(f.kb);
  // por tipo, para ver qué pesa antes de tener el control
  for (const [k, f] of Object.entries(by)) {
    const t = {};
    for (const x of bajadas.filter((b) => b.fase === k)) { const e = (x.url.match(/\.(\w+)(\?|$)/)?.[1] || 'otro'); const q = (t[e] ??= { n: 0, kb: 0 }); q.n++; q.kb += x.bytes / 1024; }
    for (const q of Object.values(t)) q.kb = Math.round(q.kb);
    f.tipos = t;
    f.mayores = bajadas.filter((b) => b.fase === k).sort((a, b) => b.bytes - a.bytes).slice(0, 12).map((b) => b.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '') + ' ' + Math.round(b.bytes / 1024) + ' KB');
  }
  return by;
};

const t0 = Date.now();
await page.goto(`${BASE}/index.html?x=${Date.now()}${process.env.Q || ''}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
const tTitulo = Date.now() - t0;
// selector de personaje (visor 3D incluido), como lo abre el jugador
fase.n = 'selector';
await page.evaluate(() => { localStorage.clear(); document.getElementById('btnNewGame')?.click(); });
await page.waitForFunction(() => document.querySelector('#panelNew')?.offsetParent, { timeout: 30000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 4000));
const tSelector = Date.now() - t0;
fase.n = 'partida';
const R0 = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  const s0 = performance.now();
  await g.startRun({ name: 'Medida', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, personaje: 'mateo' });
  const arranque = Math.round(performance.now() - s0);
  g.skipIntro(true); ui._inRun = true; ui.showPanel(null);
  return { arranque };
});
const tControl = Date.now() - t0;
await new Promise((r) => setTimeout(r, 10000));   // asentamiento: modelos del entorno cercano
// primer combate: la manada de lobos más cercana en la superficie, jugador a ~7 m de su jefe
fase.n = 'combate';
const C = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, w = g.world;
  const lobos = g.grievers.filter((x) => x && x.spec === 'lobo' && !x.dead && x.floor === p.floor);
  if (!lobos.length) return { error: 'sin lobos en este piso' };
  lobos.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const L = lobos[0];
  let spot = null;
  for (let r = 6; r < 12 && !spot; r += 0.5) for (let k = 0; k < 24 && !spot; k++) {
    const a = (k / 24) * Math.PI * 2, x = L.x + Math.cos(a) * r, y = L.y + Math.sin(a) * r;
    if (!w.circleBlocked(p.floor, x, y, 0.6)) spot = { x, y };
  }
  if (!spot) return { error: 'sin hueco libre junto al lobo' };
  p.x = spot.x; p.y = spot.y; p.health = Math.max(p.health, 100);
  // la manada te ha olido (como en tools/test-species.mjs): persecución inmediata, sin esperar a la noche
  for (const c of lobos) if (c === L || (L.pack && c.pack === L.pack)) { c.sleeping = false; c.state = 1; c.aware = 1; c.alertTimer = 8; c.lastX = p.x; c.lastY = p.y; }
  const t1 = performance.now(); let primero = null;
  const RR = g.renderer.renderer, frames = []; let calls = 0, tris = 0, n = 0, last = performance.now();
  const until = last + 15000;
  while (performance.now() < until) {
    await new Promise((r) => requestAnimationFrame(r));
    const now = performance.now(); frames.push(now - last); last = now;
    calls += RR.info.render.calls; tris += RR.info.render.triangles; n++;
    if (primero == null && g.grievers.some((x) => x && x.spec === 'lobo' && x.atk && x.atk.phase !== 'wind')) primero = Math.round(now - t1);
    if (p.health < 30) p.health = 100;   // la medida no termina en la pantalla de muerte
  }
  frames.sort((a, b) => a - b);
  window.gc?.();
  const vistos = [...(g.renderer.gModels?.values?.() || [])].filter((m) => m.spec === 'lobo');
  return {
    lobos: lobos.length, primerAtaqueMs: primero,
    malla: vistos.map((m) => m.wild ? (m.wild.id || 'lobo05') : 'procedural').reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {}),
    fps: +(1000 / (frames.reduce((a, b) => a + b, 0) / frames.length)).toFixed(1),
    p50: +frames[frames.length >> 1].toFixed(1), p95: +frames[Math.floor(frames.length * 0.95)].toFixed(1), peor: +frames[frames.length - 1].toFixed(1),
    llamadas: Math.round(calls / n), triangulos: Math.round(tris / n),
    geometrias: RR.info.memory.geometries, texturas: RR.info.memory.textures, programas: RR.info.programs?.length || 0,
    monticuloMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
  };
});
const out = { etiqueta: TAG, base: BASE, motor: 'Chrome sin cabeza + SwiftShader (sin GPU). No es un móvil.', tTituloMs: tTitulo, tSelectorMs: tSelector, tControlMs: tControl, ...R0, combate: C, descargas: resumen(), errores: errors };
console.log(JSON.stringify(out, null, 1));
if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 1));
await browser.close();
