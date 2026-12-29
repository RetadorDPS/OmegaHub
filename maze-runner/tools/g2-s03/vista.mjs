/* G2 · Sector 3 · capturas de la Ciudadela con la cámara del juego (diagonal), en puntos del trazado.
   Uso: servidor estático en :PORT (8010) sobre maze-runner/ y
        node tools/g2-s03/vista.mjs [semilla] [salida] [puntos separados por coma]
   Puntos: anclas del trazado (torno, cascada, farol, guardian…) o x:y. Con NIGHT=1 de noche.
   Escribe <salida>/<punto>.jpg y vista.json (llamadas, triángulos, cortes, errores). */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const SEED = +(process.argv[2] || 1234);
const OUT = process.argv[3] || 'docs/G2-S03/evidencia/vista';
const LIST = (process.argv[4] || 'entrada,torno,avenida,galerias,jardin,cruce,plaza,refugio').split(',');
const [W, H] = (process.env.SIZE || '1280x576').split('x').map(Number);
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?seed=${SEED}&x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate((seed) => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); window.__seedWant = seed; }, SEED);
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 500));
await page.evaluate((seed) => { const u = window.__maze.ui; u.seedMode = 'manual'; const i = document.getElementById('inpSeed'); if (i) i.value = String(seed); document.getElementById('btnStart').click(); }, SEED);
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});
const info0 = await page.evaluate(() => { const g = window.__maze.game, L = g.world.g2s03; return { seed: g.world.seed, g2: !!L, block: L && [L.x0, L.y0, L.w, L.h] }; });
console.log(JSON.stringify(info0));
const meta = { ...info0, viewport: [W, H], device: 'Chrome sin pantalla · SwiftShader (no es un móvil)', shots: [] };
for (const name of LIST) {
  const r = await page.evaluate((name, night, process_env_DEBUG) => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, R = g.renderer;
    const A = (k) => L.anchors.find((a) => a.kind === k || a.id === k || a.id.endsWith('.' + k));
    let q = null;
    if (/^-?\d+(\.\d+)?:-?\d+(\.\d+)?$/.test(name)) { const [x, y] = name.split(':').map(Number); q = { x, y }; }
    else if (name === 'entrada') { const c = L.comps.find((c) => c.kind === 'puerta' && c.side === 'w') || L.comps[0]; q = L.safeSpot(c.cx, c.cy); }
    else if (name === 'avenida' || name === 'galerias' || name === 'jardin' || name === 'cruce' || name === 'plaza' || name === 'refugio') {
      const V = L.valid || []; const zs = V.filter((i) => L.zoneAt(i % w.W, (i / w.W) | 0) === name); const pick = zs.length ? zs[(zs.length / 2) | 0] : null;
      if (name === 'refugio') { const R0 = A('fire') || A('bed'); q = R0 ? { x: R0.x + 1.5, y: R0.y + 1.5 } : null; }
      else if (pick != null) q = { x: (pick % w.W) + 0.5, y: ((pick / w.W) | 0) + 0.5 };
    } else { const a = A(name); if (a) q = L.safeSpot(a.x, a.y) || { x: a.x, y: a.y }; }
    if (!q) return { name, err: 'sin punto' };
    g.isNight = !!night; g.cycleT = night ? 0 : 250;
    p.floor = 0; p.x = q.x; p.y = q.y; p.z = 0; p.vz = 0; p.dir = p.body = -Math.PI / 4; R._camPos = null; R._camZ = null; R._pzVis = null; if (R.g2) { R.g2._pos = null; }
    for (let i = 0; i < 50; i++) { g.time += 1 / 30; R._lastT = performance.now() - 1000 / 30; R.render(g, 1 / 30); }
    const info = R.renderer.info.render, st = R.g2?.view?.stats?.() || null;
    const dbg = process_env_DEBUG ? { cut: R.g2?.lastFrame?.cutIds, near: [...(R.g2?.cuttables || [])].map(([id, h]) => ({ id, k: h.piece.kind, x: h.piece.x, y: h.piece.y, h: h.piece.h, H: h.piece.height, w: h.piece.width, s: h.piece.surfaceId, d: Math.hypot(h.piece.x - q.x, h.piece.y - q.y) })).filter((o) => o.d < 9 && (o.k === 'tree' || o.H > 4)).sort((a, b) => a.d - b.d).slice(0, 8) } : null;
    return { dbg, name, x: +q.x.toFixed(1), y: +q.y.toFixed(1), zone: L.zoneAt(Math.floor(q.x), Math.floor(q.y)), calls: info.calls, tris: info.triangles, k: R.g2?.k, cuts: R.g2?.lastFrame?.cutIds?.length, cam: R.camera.position.toArray().map((v) => +v.toFixed(1)), view: st && { mallas: st.mallas, tri: st.triangulos, zonas: st.zonas } };
  }, name, !!process.env.NIGHT, !!process.env.DEBUG);
  const f = `${OUT}/${process.env.NIGHT ? 'noche-' : ''}${name.replace(/:/g, '_')}.jpg`;
  if (!r.err) await page.screenshot({ path: f, type: 'jpeg', quality: 84 });
  meta.shots.push({ file: f, ...r });
  console.log(f, JSON.stringify(r));
}
meta.errors = errors;
writeFileSync(`${OUT}/vista${process.env.NIGHT ? '-noche' : ''}.json`, JSON.stringify(meta, null, 1));
console.log(errors.length ? `errores: ${errors.length}\n` + errors.slice(0, 8).join('\n') : 'sin errores');
await browser.close();
