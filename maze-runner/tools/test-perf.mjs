/* Misión 3 — rendimiento y regresión del ciclo de vida:
   carga · memoria (y liberación tras reiniciar) · cambio de pestaña · pausa
   y reanudación · reinicio · persistencia (guardar → recargar → continuar).
   Todas las cifras son de ESTE equipo (Chrome sin GPU, SwiftShader): sirven
   para comparar versiones, no para prometer fps en un móvil.
   Uso: node tools/test-perf.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 300000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 900, height: 420 });

const mem = () => page.evaluate(() => { window.gc?.(); const R = window.__maze.game.renderer.renderer; return { heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576), geos: R.info.memory.geometries, tex: R.info.memory.textures, progs: R.info.programs?.length || 0 }; });

// ---------------------------------------------------------------- carga
const t0 = Date.now();
await page.goto(`${process.env.BASE || "http://localhost:8010/"}index.html?x=${Date.now()}`, { waitUntil: 'load' });
const tLoad = Date.now() - t0;
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
const tTitle = Date.now() - t0;
await page.evaluate(() => localStorage.clear());
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Perf'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
const tPlay = Date.now() - t0;
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(4000);
const m0 = await mem();
t('Carga: página, título y partida', tTitle < 20000 && tPlay < 30000, `load ${tLoad} ms · título ${tTitle} ms · partida ${tPlay} ms`);

// ---------------------------------------------------------------- pausa / reanudación
const pr = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  ui.togglePause(); const s1 = g.state, time1 = g.time;
  await new Promise((r) => setTimeout(r, 1500));
  const time2 = g.time, audioPaused = g.audio.e?.paused ?? null;
  ui.togglePause(); await new Promise((r) => setTimeout(r, 1200));
  return { s1, frozen: time2 === time1, audioPaused, s2: g.state, advanced: g.time > time2 };
});
t('Pausa congela el tiempo y la reanudación lo devuelve', pr.s1 === 'paused' && pr.frozen && pr.s2 === 'play' && pr.advanced, JSON.stringify(pr));

// ---------------------------------------------------------------- cambio de pestaña
const before = await page.evaluate(() => { const g = window.__maze.game; return { time: g.time, hp: g.player.health, saved: localStorage.getItem('mazerunner.slot.' + (JSON.parse(localStorage.getItem('mazerunner.slots.meta') || '{}').active || 1))?.length || 0 }; });
const other = await browser.newPage();
await other.goto('about:blank');
await other.bringToFront();
await wait(400);
const hidden = await page.evaluate(() => document.visibilityState);
// el juego guarda al ocultarse (también se fuerza el evento por si el modo sin cabeza no lo emite)
await page.evaluate(() => { if (document.visibilityState !== 'hidden') { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; } });
await wait(3000);
const savedAfterHide = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('mazerunner.slot.' + (JSON.parse(localStorage.getItem('mazerunner.slots.meta') || '{}').active || 1)) || 'null'); } catch { return null; } });
await page.bringToFront();
await other.close();
await wait(1500);
const after = await page.evaluate(() => { const g = window.__maze.game; return { state: g.state, time: g.time, hp: g.player.health }; });
t('Cambio de pestaña: guarda al ocultarse y sigue al volver sin saltos', !!savedAfterHide && after.state === 'play' && after.hp >= before.hp - 1 && after.time - before.time < 12,
  `visibilidad=${hidden} · guardado=${!!savedAfterHide} · tiempo ${before.time.toFixed(1)}→${after.time.toFixed(1)} s · vida ${before.hp}→${after.hp}`);

// ---------------------------------------------------------------- reinicio ×3: liberación de recursos
const runs = [];
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => { const g = window.__maze.game, ui = window.__maze.ui; g.state = 'menu'; ui.start('random'); });
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
  await page.evaluate(() => window.__maze.game.skipIntro(true));
  // M4A: 4 s de juego, no de reloj (con SwiftShader cargado el juego va a 1-3 fps y la
  // primera muestra caía a mitad de la construcción de bloques)
  const t0 = await page.evaluate(() => window.__maze.game.time);
  await page.waitForFunction((t) => window.__maze.game.time - t >= 4, { timeout: 120000, polling: 250 }, t0).catch(() => {});
  await wait(1000);
  runs.push(await mem());
}
const grow = runs[2].geos - runs[0].geos, growHeap = runs[2].heapMB - runs[0].heapMB;
t('Reinicio: geometrías y texturas no crecen partida tras partida', grow < 60 && runs[2].tex - runs[0].tex < 20,
  `geometrías ${runs.map((r) => r.geos).join('→')} · texturas ${runs.map((r) => r.tex).join('→')} · heap ${runs.map((r) => r.heapMB).join('→')} MB (inicio ${m0.heapMB})`);
t('Reinicio: la memoria JS no se dispara', growHeap < 60, `${growHeap >= 0 ? '+' : ''}${growHeap} MB entre la 1ª y la 3ª partida nueva`);

// ---------------------------------------------------------------- persistencia
const st = await page.evaluate(() => { const g = window.__maze.game, p = g.player; p.x += 0; g.saveNow(); return { x: Math.round(p.x), y: Math.round(p.y), seed: g.seed, day: g.dayCount, level: p.level }; });
await page.goto(`${process.env.BASE || "http://localhost:8010/"}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await wait(600);
const hasCont = await page.evaluate(() => !document.getElementById('btnContinue')?.classList.contains('hidden'));
await page.evaluate(() => window.__maze.ui.continueRun());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => window.__maze.game.skipIntro?.(true));
await wait(1500);
const rs = await page.evaluate(() => { const g = window.__maze.game, p = g.player; return { x: Math.round(p.x), y: Math.round(p.y), seed: g.seed, day: g.dayCount, level: p.level }; });
t('Persistencia: guardar → recargar la página → continuar', hasCont && rs.seed === st.seed && Math.hypot(rs.x - st.x, rs.y - st.y) < 3 && rs.level === st.level, `antes ${JSON.stringify(st)} · después ${JSON.stringify(rs)}`);

// ---------------------------------------------------------------- ajustes nuevos persisten
const sets = await page.evaluate(async () => {
  const ui = window.__maze.ui, g = window.__maze.game, el = (i) => document.getElementById(i);
  el('selQuality').value = 'bajo'; el('selQuality').dispatchEvent(new Event('change'));
  el('rngCamShake').value = '0'; el('rngCamShake').dispatchEvent(new Event('input'));
  el('rngFxAmb').value = '0.3'; el('rngFxAmb').dispatchEvent(new Event('input'));
  const s = JSON.parse(localStorage.getItem('mazerunner.settings.v1') || localStorage.getItem(Object.keys(localStorage).find((k) => /settings/.test(k))) || '{}');
  const r = { gfx: s.gfx, camShake: s.camShake, fxAmb: s.fxAmb, profile: g.renderer.profileName, rShake: g.renderer.camShake, rFx: g.renderer.fxAmb };
  el('selQuality').value = 'auto'; el('selQuality').dispatchEvent(new Event('change'));
  el('rngCamShake').value = '1'; el('rngCamShake').dispatchEvent(new Event('input'));
  el('rngFxAmb').value = '1'; el('rngFxAmb').dispatchEvent(new Event('input'));
  return r;
});
t('Ajustes de imagen y accesibilidad se guardan y se aplican', sets.gfx === 'bajo' && sets.profile === 'bajo' && sets.camShake === 0 && sets.rShake === 0 && Math.abs(sets.fxAmb - 0.3) < 1e-6, JSON.stringify(sets));

t('0 errores JS', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ ciclo de vida correcto');
await browser.close();
process.exit(fails ? 1 : 0);
