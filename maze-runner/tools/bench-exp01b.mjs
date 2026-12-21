/* EXP-01B §13 · Rendimiento por zona y en una exploración larga.
   Uso: [BASE=http://localhost:8010/] node tools/bench-exp01b.mjs [etiqueta] [vueltas=3]

   Chrome sin GPU (SwiftShader): las cifras sirven para COMPARAR versiones y
   zonas en este equipo; no son fps de un móvil.

   Para cada parada (centro de la R1, un sector de la R2, los 6 de la R3 y el
   piso 2, si existen en la versión servida) mide, con el bucle real del juego
   (requestAnimationFrame):
     · fotograma mediano, p95 y el peor en los 3 s tras llegar (el «tirón» al
       entrar en una zona) y fps;
     · llamadas de dibujo, triángulos, geometrías y texturas de la GPU,
       bloques cargados y memoria JS.
   Luego repite el recorrido `vueltas` veces y compara la memoria y las
   geometrías al volver al inicio: si crecen vuelta a vuelta, hay fuga. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const label = process.argv[2] || 'actual';
const LAPS = +(process.argv[3] || 3);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 900, height: 420 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Medida').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro?.(true); g.player.maxHealth = g.player.health = 1e6; });
await new Promise((r) => setTimeout(r, 3000));

const stops = await page.evaluate(() => {
  const w = window.__maze.game.world, out = [];
  const free = (f, x, y) => { for (let r = 0; r < 40; r += 2) for (let a = 0; a < 12; a++) { const px = Math.floor(x + Math.cos(a / 12 * Math.PI * 2) * r), py = Math.floor(y + Math.sin(a / 12 * Math.PI * 2) * r); if (px > 1 && py > 1 && px < w.W - 1 && py < w.H - 1 && w.grid[f][py * w.W + px] === 0 && !w.circleBlocked(f, px + 0.5, py + 0.5, 0.6)) return [px + 0.5, py + 0.5]; } return null; };
  out.push({ id: 'R1 · centro', f: 0, at: [w.spawn.x, w.spawn.y] });
  for (const id of ['r02.s05', 'r03.s01', 'r03.s02', 'r03.s03', 'r03.s04', 'r03.s05', 'r03.s06', 'r04.s01']) {
    const s = w.sectorById?.get(id); if (!s) continue;
    const at = free(s.floor, s.center.x, s.center.y); if (at) out.push({ id: `${id} · ${s.def.name}`, f: s.floor, at });
  }
  return out;
});

const measure = (stop) => page.evaluate(async (stop) => {
  const g = window.__maze.game, R = g.renderer, p = g.player, info = R.renderer.info;
  p.floor = stop.f; p.x = stop.at[0]; p.y = stop.at[1]; p.vx = p.vy = 0;
  const ft = []; let last = performance.now(), calls = 0, tris = 0, n = 0;
  await new Promise((res) => { const t0 = performance.now(); const tick = (t) => { ft.push(t - last); last = t; calls += info.render.calls; tris += info.render.triangles; n++; if (t - t0 < 3000) requestAnimationFrame(tick); else res(); }; requestAnimationFrame(tick); });
  const settled = []; last = performance.now();
  await new Promise((res) => { const t0 = performance.now(); const tick = (t) => { settled.push(t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(tick); else res(); }; requestAnimationFrame(tick); });
  const q = (a, k) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * k))]; };
  window.gc?.();
  return {
    id: stop.id, arriveMax: Math.round(Math.max(...ft.slice(1))), med: Math.round(q(settled, 0.5)), p95: Math.round(q(settled, 0.95)), fps: +(1000 / q(settled, 0.5)).toFixed(1),
    calls: Math.round(calls / n), tris: Math.round(tris / n), geos: info.memory.geometries, tex: info.memory.textures, blocks: R.stream?.loaded?.size ?? null,
    heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576), profile: R.profile?.name || g.settings?.gfx || null,
  };
}, stop);

const laps = [];
for (let l = 0; l < LAPS; l++) {
  const rows = [];
  for (const s of stops) rows.push(await measure(s));
  rows.push({ ...(await measure(stops[0])), id: 'R1 · vuelta al inicio' });
  laps.push(rows);
  console.log(`vuelta ${l + 1}: memoria al volver ${rows[rows.length - 1].heapMB} MB, geometrías ${rows[rows.length - 1].geos}, bloques ${rows[rows.length - 1].blocks}`);
}
const first = laps[0];
console.log(`\n${label} · ${BASE}\nparada | llegada (peor ms) | mediana ms | p95 ms | fps | llamadas | triángulos | geometrías | texturas | bloques | memoria MB`);
for (const r of first) console.log([r.id, r.arriveMax, r.med, r.p95, r.fps, r.calls, r.tris, r.geos, r.tex, r.blocks, r.heapMB].join(' | '));
const back = laps.map((rows) => rows[rows.length - 1]);
console.log('\nvuelta al inicio (memoria MB / geometrías / texturas):', back.map((r) => `${r.heapMB}/${r.geos}/${r.tex}`).join(' → '));
console.log('errores de página:', errors.length ? errors.slice(0, 5) : 'ninguno');
fs.writeFileSync(new URL(`../docs/exp01b/bench-${label}.json`, import.meta.url), JSON.stringify({ label, BASE, laps, errors }, null, 1));
await browser.close();
