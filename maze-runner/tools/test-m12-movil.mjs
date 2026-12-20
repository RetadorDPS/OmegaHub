/* M12 · «Nueva partida» y listas en un móvil, sujeto en vertical (el juego se gira solo: html.force-land)
   y en horizontal. Todo lo que hay que tocar se ve y responde a un toque, el visor gira con el dedo,
   la ranura 3 se alcanza deslizando, se empieza con Iria; y Configuración se desplaza con el dedo
   también con el juego girado (src/rotscroll.js).
   Uso: servidor en :8010 y  node tools/test-m12-movil.mjs [carpeta de capturas] */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
const BASE = process.env.BASE || 'http://127.0.0.1:8010';
const OUT = process.argv[2] || `${tmpdir()}/m12-movil`;
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fail = 0;
for (const [name, w, h] of [['vertical', 390, 844], ['horizontal', 844, 390], ['vertical-pequeno', 360, 740], ['horizontal-pequeno', 740, 360]]) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await page.evaluate(() => localStorage.clear());
  await new Promise((r) => setTimeout(r, 2500));
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await new Promise((r) => setTimeout(r, 7000));
  await page.screenshot({ path: `${OUT}/${name}.png` });
  // ¿Se ve todo lo que hay que tocar sin desplazar? (rectángulos en pantalla física; la app puede estar girada)
  const R = await page.evaluate(() => {
    const vis = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect();
      const inside = r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      // ¿es lo que hay debajo del centro? (no tapado ni recortado por el desplazamiento)
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, top = document.elementFromPoint(cx, cy);
      return { inside, hit: !!top && (top === e || e.contains(top)) }; };
    const body = document.querySelector('#panelNew .win-body');
    return { force: document.documentElement.classList.contains('force-land'),
      scroll: body ? [body.scrollHeight, body.clientHeight] : null,
      start: vis('#btnStart'), iria: vis('[data-char="iria"]'), mateo: vis('[data-char="mateo"]'), name: vis('#inpName'),
      slot: vis('#newSlots .slot-card'), diff: vis('[data-diff="dificil"]'), cv: vis('#charCanvas') };
  });
  const need = ['start', 'iria', 'mateo', 'name', 'slot', 'diff', 'cv'];
  const bad = need.filter((k) => !(R[k]?.inside && R[k]?.hit));
  if (bad.length || errors.length) fail++;
  console.log(name, bad.length ? 'FALLA: ' + bad.join(',') : 'OK', JSON.stringify(R), errors.length ? errors : '');
  // tocar Iria y empezar, con toques reales
  if (!bad.length) {
    const tap = async (sel) => { const b = await (await page.$(sel)).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    // girar al personaje arrastrando sobre el visor (en la dirección que el jugador ve como horizontal)
    const yaw0 = await page.evaluate(() => { const v = window.__maze.ui.charView; v.auto = false; return v.yaw; });
    const cb = await (await page.$('#charCanvas')).boundingBox();
    const force = R.force, cx = cb.x + cb.width / 2, cy = cb.y + cb.height / 2;
    await page.touchscreen.touchStart(cx, cy);
    for (let i = 1; i <= 8; i++) await page.touchscreen.touchMove(force ? cx : cx + i * 10, force ? cy + i * 10 : cy);
    await page.touchscreen.touchEnd();
    const yaw1 = await page.evaluate(() => window.__maze.ui.charView.yaw);
    await new Promise((r) => setTimeout(r, 700));   // una persona no toca a los pocos ms de soltar un arrastre
    console.log('   giro del visor:', +(yaw1 - yaw0).toFixed(2));
    if (!(yaw1 - yaw0 > 0.5)) fail++;
    // la ranura 3 se alcanza deslizando la columna (o ya se ve)
    const s3 = await page.evaluate(() => { const e = document.querySelectorAll('#newSlots .slot-card')[2]; const b = document.querySelector('#panelNew .win-body'), col = e.closest('.new-col'); const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(), c = col.getBoundingClientRect(); return { c: [c.left, c.top, c.right, c.bottom], r: [r.left, r.top, r.right, r.bottom], q: [q.left, q.top, q.right, q.bottom] }; });
    const fuera = (r, q) => r[0] < q[0] - 1 || r[1] < q[1] - 1 || r[2] > q[2] + 1 || r[3] > q[3] + 1;
    if (fuera(s3.r, s3.q)) {
      const sx = (s3.c[0] + s3.c[2]) / 2, sy = (s3.c[1] + s3.c[3]) / 2;
      await page.touchscreen.touchStart(sx, sy);
      for (let i = 1; i <= 10; i++) await page.touchscreen.touchMove(force ? sx + i * 15 : sx, force ? sy : sy - i * 15);
      await page.touchscreen.touchEnd();
      await new Promise((r) => setTimeout(r, 900));
    }
    const s3b = await page.evaluate(() => { const e = document.querySelectorAll('#newSlots .slot-card')[2]; const b = document.querySelector('#panelNew .win-body'); const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); return { top: e.closest('.new-col').scrollTop, r: [r.left, r.top, r.right, r.bottom], q: [q.left, q.top, q.right, q.bottom] }; });
    const ok3 = !fuera(s3b.r, s3b.q);
    console.log('   ranura 3 al alcance:', ok3, '(desplazado', Math.round(s3b.top), 'px)');
    if (!ok3) fail++;
    await new Promise((r) => setTimeout(r, 700));
    await tap('[data-char="iria"]');
    await new Promise((r) => setTimeout(r, 300));
    const on = await page.evaluate(() => document.querySelector('[data-char="iria"]').classList.contains('on'));
    await tap('#btnStart');
    const ok = await page.waitForFunction(() => window.__maze.game.state === 'play' || window.__maze.game.intro, { timeout: 120000 }).then(() => true, () => false);
    const pj = await page.evaluate(() => window.__maze.game.player?.personaje);
    console.log('   toque Iria:', on, '· empieza:', ok, '· personaje:', pj);
    if (!on || !ok || pj !== 'iria') fail++;
  }
  await page.close();
}
// Configuración (más larga que la pantalla) se desplaza con el dedo, con el juego girado y sin girar
for (const [name, w, h, dx, dy] of [['vertical', 390, 844, 1, 0], ['horizontal', 844, 390, 0, -1]]) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
  await new Promise((r) => setTimeout(r, 2000));
  await page.evaluate(() => document.getElementById('btnSettings').click());
  await new Promise((r) => setTimeout(r, 1200));
  const b = await page.evaluate(() => { const e = document.querySelector('#panelSettings .win-body'); const r = e.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, sh: e.scrollHeight, ch: e.clientHeight }; });
  const x0 = b.x - dx * 100, y0 = b.y - dy * 100;
  await page.touchscreen.touchStart(x0, y0);
  for (let i = 1; i <= 10; i++) await page.touchscreen.touchMove(x0 + dx * i * 20, y0 + dy * i * 20);
  await page.touchscreen.touchEnd();
  await new Promise((r) => setTimeout(r, 700));
  const top = await page.evaluate(() => document.querySelector('#panelSettings .win-body').scrollTop);
  const ok = b.sh <= b.ch || top > 100;
  console.log(`configuración ${name}: desplazado ${Math.round(top)} px de ${b.sh - b.ch}`, ok ? 'OK' : 'FALLA');
  if (!ok) fail++;
  await page.close();
}
await browser.close();
console.log(fail ? `FALLOS: ${fail}` : 'TODO OK');
process.exit(fail ? 1 : 0);
