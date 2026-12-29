/* G2 · Sector 3 · capturas «antes» del Sector 3 tal como lo genera la revisión actual (referencia de partida
   para comparar con las seis láminas de docs/G2-S03/arte/). Partida normal, Mateo, de día y de noche, cámara del juego.
   Uso: servidor estático en :PORT (8010 por defecto) sobre maze-runner/ y
        node tools/g2-s03-antes.mjs   → docs/G2-S03/evidencias-arte/antes/*.jpg + antes.json */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = process.env.PORT || 8010;
const OUT = process.env.OUT || 'docs/G2-S03/evidencias-arte/antes';
mkdirSync(OUT, { recursive: true });
const W = 1280, H = 576;   // 20:9 horizontal, como las láminas (1870×841)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', 'mateo'); });
await page.evaluate(() => document.getElementById('btnNewGame').click());
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(() => document.getElementById('btnStart').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1e6; for (const o of g.grievers) o.sleep?.(); window.requestAnimationFrame = () => 0; });
await page.waitForFunction(() => window.__maze.game.renderer.charGroup.userData.tripo?.cuerpo, { timeout: 60000 }).catch(() => {});

// puntos del Sector 3: la celda más al oeste (entrada desde el Área), el centro, y las más al norte/sur/este
const pts = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, list = w.cellsByRegion[0][3] || [];
  const c = list.map((i) => ({ x: (i % w.W) + 0.5, y: Math.floor(i / w.W) + 0.5 })).filter((q) => !w.circleBlocked(0, q.x, q.y, 0.6));
  const by = (f) => c.reduce((a, b) => (f(b) < f(a) ? b : a));
  const mx = c.reduce((s, q) => s + q.x, 0) / c.length, my = c.reduce((s, q) => s + q.y, 0) / c.length;
  return { n: list.length, libres: c.length, oeste: by((q) => q.x), este: by((q) => -q.x), norte: by((q) => q.y), sur: by((q) => -q.y), centro: by((q) => Math.hypot(q.x - mx, q.y - my)), seed: w.seed ?? g.seed ?? null };
});
console.log('Sector 3:', JSON.stringify({ celdas: pts.n, libres: pts.libres, seed: pts.seed }));

const meta = { seed: pts.seed, viewport: [W, H], device: 'Chrome sin pantalla · SwiftShader (no es un móvil)', shots: [] };
for (const night of [false, true]) {
  for (const k of ['oeste', 'centro', 'norte', 'sur', 'este']) {
    const q = pts[k];
    const info = await page.evaluate((q, night) => {
      const g = window.__maze.game, p = g.player, R = g.renderer;
      g.isNight = night; g.cycleT = night ? 0 : 250;
      p.floor = 0; p.x = q.x; p.y = q.y; p.z = 0; p.vz = 0; p.dir = p.body = Math.PI * 0.25; R._camPos = null; R._camZ = null; R._pzVis = null;
      for (let i = 0; i < 40; i++) { g.time += 1 / 30; R._lastT = performance.now() - 1000 / 30; R.render(g, 1 / 30); }
      const info = R.renderer.info.render;
      return { label: g.world.regionLabel(0, p.x, p.y), calls: info.calls, tris: info.triangles };
    }, q, night);
    const f = `${OUT}/${night ? 'noche' : 'dia'}-${k}.jpg`;
    await page.screenshot({ path: f, type: 'jpeg', quality: 82 });
    meta.shots.push({ file: f, x: q.x, y: q.y, night, ...info });
    console.log(f, JSON.stringify(info));
  }
}
meta.errors = errors;
writeFileSync(`${OUT}/antes.json`, JSON.stringify(meta, null, 1));
console.log(errors.length ? `errores JS: ${errors.length}` : 'sin errores JS');
await browser.close();
