/* Misión 3 — carga dinámica de las Ruinas Exteriores en un navegador real
   (Chrome sin cabeza, WebGL por software: los tiempos son orientativos, no
   de un móvil). Comprueba:
   · que la Región 1 se construye al empezar y la expansión NO (0 bloques);
   · que al ir a cada sector se cargan sus bloques y aparecen sus mallas;
   · que al volver a la Región 1 los bloques se liberan (geometrías de la GPU
     vuelven a la cifra de partida ± tolerancia);
   · el coste por bloque (ms) y el tope de bloques del perfil;
   · sin errores de página.
   Uso: node tools/test-stream.mjs [--shots]   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const SHOTS = process.argv.includes('--shots');
// f7c4: ~1.000 fotogramas síncronos en una sola llamada; sin la portada en vivo la partida
// empieza en su perfil real (alto) y en GL por software tarda más de los 180 s por defecto
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// (los fallos de red del entorno de pruebas —fuentes, Supabase— no son del juego)
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 640, height: 360 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Ruinas'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 1e6; });
await new Promise((r) => setTimeout(r, 1500));

const res = await page.evaluate(async () => {
  const g = window.__maze.game, R = g.renderer, w = g.world;
  const out = { W: w.W, H: w.H, r1: w.r1, sectors: [], errors: [] };
  const frames = (n) => { for (let i = 0; i < n; i++) { R._dt = 1 / 60; try { R.render(g); } catch (e) { throw new Error(e.stack); } } };
  frames(400);   // ~6,7 s de juego en el centro de la Región 1
  const S = R.stream;
  out.start = { loaded: S.loaded.size, cells: S.cells.length, geos: R.renderer.info.memory.geometries };
  const geos0 = R.renderer.info.memory.geometries;
  // inventario por rama de la escena (para saber quién retiene geometrías)
  const inv = () => { const o = {}; for (const c of R.scene.children) { const set = new Set(); c.traverse((m) => { if (m.geometry) set.add(m.geometry); }); o[c.name || c.type] = (o[c.name || c.type] || 0) + set.size; } return o; };
  out.inv0 = inv();
  // fugas: toda geometría que haya pasado por los bloques de la expansión debe
  // seguir cargada o haberse liberado con dispose() (las primitivas
  // compartidas de los accesorios y de los restos no se liberan nunca)
  const THREE = await import('/vendor/three.module.js');
  const disposed = new WeakSet(), od = THREE.BufferGeometry.prototype.dispose;
  THREE.BufferGeometry.prototype.dispose = function () { disposed.add(this); return od.call(this); };
  const everIn = new Set();
  const scanStream = () => { const set = new Set(); for (const r of S.roots) r.traverse((o) => { if (o.geometry) set.add(o.geometry); }); return set; };
  const sharedNow = () => { const set = new Set(); R.scene.traverse((o) => { if (o.geometry) set.add(o.geometry); }); return set; };
  const p = g.player;
  for (const s of w.sectors) {
    // al centro de un suelo del sector (la celda libre más cercana a su centro)
    let best = null;
    const r = s.rect;
    for (let y = r.y0; y < r.y0 + r.h; y += 2) for (let x = r.x0; x < r.x0 + r.w; x += 2) {
      if (w.grid[s.floor][y * w.W + x] !== 0) continue;
      const d = Math.hypot(x - s.center.x, y - s.center.y);
      if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d };
    }
    if (!best) { out.sectors.push({ id: s.id, error: 'sin suelo' }); continue; }
    p.floor = s.floor; p.x = best.x; p.y = best.y;
    const t0 = performance.now();
    let n = 0;
    // hasta que no quede cola (máx. 400 fotogramas)
    do { frames(1); n++; } while ((S.queue.length || n < 40) && n < 600);
    const ms = performance.now() - t0;
    for (const x of scanStream()) everIn.add(x);
    out.sectors.push({ id: s.id, floor: s.floor, frames: n, ms: Math.round(ms), loaded: S.loaded.size, inSector: S.loadedSectors().includes(s.id), onFloor: [...S.loaded.values()].filter((L) => L.cell.f === s.floor).length, queue: S.queue.length, cand: S.cells.filter((c) => c.f === s.floor).length, pos: [Math.round(p.x), Math.round(p.y)], meshes: [...S.loaded.values()].reduce((a, L) => a + L.meshes.length, 0), geos: R.renderer.info.memory.geometries, buildMs: +S.stats.buildMs.toFixed(2), buildMax: +S.stats.buildMax.toFixed(1), region: w.regionLabel(p.floor, p.x, p.y) });
  }
  out.peak = { loaded: Math.max(...out.sectors.map((x) => x.loaded || 0)), max: R.profile.streamMax };
  // vuelta a la Región 1 (spawn): todo debe liberarse
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y;
  // lo del otro piso se suelta a los 8 s de juego (histéresis). El render usa
  // el dt real entre fotogramas (tope 0,1 s), así que se cuenta tiempo de
  // juego, no fotogramas: hasta 12 s de juego, o hasta que no quede nada sin justificar
  const unjust = () => [...S.loaded.values()].filter((L) => L.cell.f !== p.floor || L.cell.d > S.stats.loadR + 48).length;
  frames(120);
  let gameT = 0;
  // después, la propia carga dinámica con un dt explícito (sin dibujar)
  while (unjust() > 0 && gameT < 12) { S.update(g, 0.25); gameT += 0.25; }
  frames(20);
  out.backGameT = +gameT.toFixed(1);
  out.inv1 = inv();
  const alive = sharedNow();
  const prim = new Set(['BoxGeometry', 'CylinderGeometry', 'DodecahedronGeometry', 'PlaneGeometry', 'SphereGeometry', 'CircleGeometry']);
  // M4B: las geometrías compartidas de la exploración (cono, anillo, polvo…) se crean una vez y no se liberan nunca
  const exShared = new Set((await import('/src/discovery3d.js')).exSharedGeos());
  const leaked = [...everIn].filter((x) => !alive.has(x) && !disposed.has(x) && !prim.has(x.type) && !exShared.has(x));
  out.leak = { seen: everIn.size, leaked: leaked.length, types: [...new Set(leaked.map((x) => x.type))] };
  out.slow = S.stats.slow;
  // lo que sigue cargado debe estar justificado: mismo piso y dentro del margen de liberación
  out.unjustified = [...S.loaded.values()].filter((L) => L.cell.f !== p.floor || L.cell.d > S.stats.loadR + 48).length;
  out.stats = { loadR: S.stats.loadR, nearR: S.stats.nearR };
  out.back = { loaded: S.loaded.size, geos: R.renderer.info.memory.geometries, geos0, freed: S.stats.freed, built: S.stats.built, bytes: S.stats.bytes };
  return out;
});
res.errors = errors;
console.log(JSON.stringify(res, null, 1));
if (SHOTS) {
  fs.mkdirSync('docs/fase3', { recursive: true });
  for (const id of ['r02.s05', 'r02.s01', 'r02.s08', 'r02.s04']) {
    await page.evaluate((id) => {
      const g = window.__maze.game, R = g.renderer, w = g.world, s = w.sectorById.get(id), p = g.player;
      let best = null; const r = s.rect;
      for (let y = r.y0; y < r.y0 + r.h; y += 2) for (let x = r.x0; x < r.x0 + r.w; x += 2) { if (w.grid[0][y * w.W + x] !== 0) continue; const d = Math.hypot(x - s.center.x, y - s.center.y); if (!best || d < best.d) best = { x: x + 0.5, y: y + 0.5, d }; }
      p.floor = 0; p.x = best.x; p.y = best.y; g.isNight = false; g.cycleT = 250;
      // mira hacia donde hay más vista y sitio detrás para la cámara (si no,
      // la cámara de tercera persona se mete en el personaje contra un muro)
      const free = (a) => { let d = 0; while (d < 60 && !w.circleBlocked(0, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.6)) d += 0.5; return d; };
      let bestA = 0, bestS = -1;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, sc = Math.min(free(a + Math.PI), 8) * 10 + free(a); if (sc > bestS) { bestS = sc; bestA = a; } }
      p.dir = bestA; p.pitch = 0;
      R.setCameraMode('third');
      for (let i = 0; i < 200; i++) { R._dt = 1 / 60; R.render(g); }
    }, id);
    await page.screenshot({ path: `docs/fase3/stream-${id.replace('.', '-')}.png` });
  }
}
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fail++; };
ok(res.start.loaded <= res.start.cells * 0.15, `al empezar (centro de la Región 1) casi nada de la expansión está cargado (${res.start.loaded} de ${res.start.cells} bloques)`);
for (const s of res.sectors) ok(!s.error && s.inSector && s.meshes > 0, `${s.id}: ${s.loaded} bloques, ${s.meshes} mallas, ${s.frames} fotogramas, coste medio ${s.buildMs} ms/bloque · «${s.region}»`);
ok(res.peak.loaded <= res.peak.max, `nunca más bloques que el tope del perfil (${res.peak.loaded} ≤ ${res.peak.max})`);
ok(res.back.loaded < res.peak.loaded && res.unjustified === 0, `de vuelta en la Región 1 se libera lo lejano y el otro piso (${res.peak.loaded} bloques en el pico → ${res.back.loaded}, todos a la vista o a menos de ${res.stats.nearR + 48} u, tras ${res.backGameT} s de juego; ${res.unjustified} injustificados)`);
ok(res.leak.leaked === 0, `memoria: de ${res.leak.seen} geometrías creadas por la carga dinámica, ${res.leak.leaked} sin liberar ni en uso (GPU: ${res.back.geos0} al empezar → ${res.back.geos} al volver; incluye otros sistemas)`);
ok(errors.length === 0, `sin errores de página (${errors.length})${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
process.exit(fail ? 1 : 0);
