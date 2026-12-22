/* Misión 5B — Capturas de las acciones nuevas en tercera persona y de la
   capa de parkour en cada bioma (docs/fase5/m5b/). La física se avanza a
   mano (pasos de 1/30 s) y se dibuja un fotograma en cada momento elegido.
   Uso: node tools/shots-parkour.mjs   (servidor en :8010, o PORT=…) */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';

const PORT = process.env.PORT || 8010;
const OUT = 'docs/fase5/m5b';
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Capturas');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s)
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(600);
await page.evaluate(() => {
  const g = window.__maze.game;
  g.update = function () {};
  g.cycleT = 30; g.isNight = false;
  g.renderer.setCameraMode('third');
  document.querySelectorAll('.toast, #toast').forEach((e) => (e.style.display = 'none'));
  const H = window.__pk = {};
  H.reset = (x, y, dir) => {
    const p = g.player;
    p.x = x; p.y = y; p.floor = 0; p.dir = dir; p.body = dir; p.z = 0; p.vz = 0; p.crouch = false; p.resting = null;
    p.mv.st = 'ground'; p.mv.t = 0; p.mv.landT = 0; p.mv.buf = 0; p.mv.cd = 0; p.pitch = -0.1;
    p.stamina = p.maxStamina; p.health = p.maxHealth;
    for (const k in g.input.press) g.input.press[k] = false;
    g.renderer._camPos = null; g.renderer._camD = undefined;
  };
  H.step = (n, o = {}) => { const p = g.player, inp = g.input; for (let i = 0; i < n; i++) { inp.moveX = 0; inp.moveY = o.my || 0; if (o.jumpAt === i) inp.press.jump = true; inp.keys.clear(); p.update(1 / 30, inp, g); g.time += 1 / 30; } };
  H.frames = (n) => { for (let i = 0; i < n; i++) { g.renderer._dt = 1 / 30; g.renderer.render(g); } };
  H.spot = (act, filter) => {
    const w = g.world, L = w.pk, p = g.player;
    const free = (x, y, z) => { const prev = w.pkCtx; w.pkCtx = { who: 'player', z, crouch: false }; const ok = !w.circleBlocked(0, x, y, p.radius); w.pkCtx = prev; return ok; };
    for (const ft of L.feats) {
      if (ft.f !== 0 || (filter && !filter(ft))) continue;
      const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
      for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const x = nx ? (nx < 0 ? ft.x0 - 0.9 : ft.x1 + 0.9) : cx, y = ny ? (ny < 0 ? ft.y0 - 0.9 : ft.y1 + 0.9) : cy;
        if (!free(x, y, 0) || L.groundAt(0, x, y, 0) > 0.05) continue;
        const r = L.probe(0, x, y, -nx, -ny, 0, free);
        if (r && r.act === act) return { x, y, dir: Math.atan2(-ny, -nx), h: ft.h, style: ft.style, b: ft.b };
      }
    }
    return null;
  };
});
const shot = async (name) => { await page.evaluate(() => window.__pk.frames(3)); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log('📸', name); };

// acciones: momento a mitad de cada una
for (const [act, steps, name] of [['vault', 7, 'superar'], ['mantle', 9, 'trepar'], ['hang', 6, 'agarre'], ['climb', 50, 'escalar']]) {
  const ok = await page.evaluate((act, steps) => {
    const H = window.__pk, s = H.spot(act); if (!s) return null;
    H.reset(s.x, s.y, s.dir); H.step(steps, { my: -1, jumpAt: 0 });
    return `${s.style} h=${s.h} b=${s.b} st=${window.__maze.game.player.mv.st}`;
  }, act, steps);
  console.log(act, ok);
  if (ok) await shot(name);
}
// salto
await page.evaluate(() => { const H = window.__pk, cf = window.__maze.game.world.decor.campfire; H.reset(cf.x + 7, cf.y + 7, 0.6); H.step(6, { my: -1 }); H.step(8, { my: -1, jumpAt: 0 }); });
await shot('salto');
// paso bajo (agachado dentro)
await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, L = g.world.pk;
  const ft = L.feats.find((f) => f.f === 0 && f.k === 'crawl' && Math.min(f.x1 - f.x0, f.y1 - f.y0) > 1.6);
  const long = ft.x1 - ft.x0 >= ft.y1 - ft.y0, cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
  H.reset(long ? ft.x0 - 1 : cx, long ? cy : ft.y0 - 1, long ? 0 : Math.PI / 2); g.toggleCrouch(); H.step(26, { my: -1 });
});
await shot('paso_bajo');
// descanso junto a una fogata de corredores
await page.evaluate(() => {
  const g = window.__maze.game, H = window.__pk, rf = g.world.pk.refuges[0];
  for (const q of g.grievers) if (Math.hypot(q.x - rf.x, q.y - rf.y) < 30) q.state = 0;
  H.reset(rf.x + 1.6, rf.y + 0.4, Math.PI); g.pk.startRest(); H.step(50);
  g.renderer.orbit = 1;
});
await shot('descanso');
await page.evaluate(() => { window.__maze.game.renderer.orbit = 0; window.__maze.game.pk.stopRest(); });
// un sitio de cada bioma, de lejos
const biomes = await page.evaluate(() => [...new Set(window.__maze.game.world.pk.sites.map((s) => s.b).filter(Boolean))]);
for (const b of biomes) {
  const ok = await page.evaluate((b) => {
    const g = window.__maze.game, H = window.__pk, L = g.world.pk;
    const ft = L.feats.find((f) => f.b === b && f.f === 0 && f.k === 'plat' && f.h > 1.5) || L.feats.find((f) => f.b === b && f.f === 0);
    if (!ft) return false;
    const cx = (ft.x0 + ft.x1) / 2, cy = (ft.y0 + ft.y1) / 2;
    for (let a = 0; a < 8; a++) {
      const ang = a / 8 * Math.PI * 2, x = cx + Math.cos(ang) * 6, y = cy + Math.sin(ang) * 6;
      if (!g.world.circleBlocked(0, x, y, 0.5) && g.world.pk.groundAt(0, x, y, 0) < 0.05) { H.reset(x, y, ang + Math.PI); H.step(2); return true; }
    }
    return false;
  }, b);
  if (ok) await shot(`bioma_${b}`);
}
console.log('errores', errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
