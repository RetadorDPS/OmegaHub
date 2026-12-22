// EXP-01B §5C · El Verdugo del Paso: prueba en el navegador real (SwiftShader).
// Comprueba que existe en el Paso del Verdugo, que hace la ronda arrastrando la
// espada (sonido real desde la punta), que sólo ve con línea de visión, que
// agachado y lejos no ve, que avisa antes del golpe, que el golpe hace daño si
// te quedas y no si te apartas, y que vuelve a la ronda. Captura en
// docs/exp01b/verdugo.jpg.
//   node tools/test-verdugo.mjs   (servidor en :8060 o BASE=...)
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8060/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Verdugo'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.dayTime = 0.35; });
await new Promise((r) => setTimeout(r, 800));

let ok = 0, bad = 0;
const check = (c, msg, extra = '') => { if (c) { ok++; console.log('  ✓', msg, extra); } else { bad++; console.log('  ✗', msg, extra); } };

const r = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, v = g.verdugo, p = g.player, out = {};
  out.has = !!v; if (!v) return out;
  out.sid = v.sid; out.n = v.path.length;
  const sounds = [];
  const play0 = g.audio.play.bind(g.audio);
  g.audio.play = (id, o) => { sounds.push(id); return play0(id, o); };
  for (const gr of g.grievers) { gr.x += 5000; gr.parked = true; }
  p.health = p.maxHealth = 1000;
  const step = (sec) => { for (let i = 0; i < sec * 30; i++) g.update(1 / 30); };
  const park = () => { p.floor = v.floor; const s = w.sectors.find((q) => q.id === 'r01.s01') || w.sectors[0]; p.x = w.spawn?.x ?? p.x; p.y = w.spawn?.y ?? p.y; p.floor = 0; void s; };

  // 1 · ronda lejos del jugador
  park();
  const x0 = v.x, y0 = v.y; let walked = 0, px = v.x, py = v.y, maxR = 0;
  const cx = v.path.reduce((a, q) => a + q[0], 0) / v.path.length, cy = v.path.reduce((a, q) => a + q[1], 0) / v.path.length;
  for (let i = 0; i < 25 * 30; i++) { g.update(1 / 30); walked += Math.hypot(v.x - px, v.y - py); px = v.x; py = v.y; maxR = Math.max(maxR, Math.hypot(v.x - cx, v.y - cy)); }
  out.walked = walked; out.st1 = v.st; out.drags = sounds.filter((s) => s === 'world.swordDrag').length; out.moved = Math.hypot(v.x - x0, v.y - y0);
  out.inSector = w.sectorAt ? (w.sectorAt(v.floor, v.x, v.y)?.id || null) : null;
  out.ringR = Math.hypot(v.path[0][0] - cx, v.path[0][1] - cy); out.maxR = maxR;

  // busca un rumbo con línea de visión libre a 8 u y a 2,6 u (delante de él)
  const findSpot = (d) => {
    for (let k = 0; k < 32; k++) {
      const a = v.yaw + (k % 2 ? 1 : -1) * Math.floor((k + 1) / 2) * (Math.PI / 16);
      const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d;
      if (!w.circleBlocked(v.floor, x, y, 0.5) && v._sees({ x, y, floor: v.floor, health: 1, crouch: false }, d)) return [x, y];
    }
    return null;
  };
  // 2 · agachado a 8 u: no le ve
  v.st = 'patrol';
  let at = findSpot(8); out.spot8 = !!at;
  if (at) {
    p.floor = v.floor; p.x = at[0]; p.y = at[1]; p.crouch = true;
    v.update(1 / 30); out.crouchSt = v.st;
    p.crouch = false; v.update(1 / 30); out.standSt = v.st;
  }
  // 3 · detrás de un muro: no le ve (punto a 8 u sin línea de visión)
  out.wallHidden = null;
  // (EXP-01C: antes se buscaba sólo a 9 u de donde hubiera acabado la ronda; en mitad de una encrucijada
  // abierta no hay muro tan cerca y la comprobación no llegaba a hacerse. Se busca desde cada punto de la
  // ronda, a 6–12,5 u, dentro de su alcance de vista (SEE = 13), con el muro en medio.)
  const vx0 = v.x, vy0 = v.y;
  for (const [px, py] of [[vx0, vy0], ...v.path]) {
    if (out.wallHidden != null) break;
    v.x = px; v.y = py;
    for (const R of [9, 6, 8, 10, 12, 12.5]) for (let k = 0; k < 64 && out.wallHidden == null; k++) {
      const a = k / 64 * Math.PI * 2, x = v.x + Math.cos(a) * R, y = v.y + Math.sin(a) * R;
      if (w.circleBlocked(v.floor, x, y, 0.5)) continue;
      const q = { x, y, floor: v.floor, health: 1, crouch: false };
      if (!v._sees(q, R)) { v.st = 'patrol'; p.x = x; p.y = y; p.crouch = false; v.update(1 / 30); out.wallHidden = v.st; out.wallR = R; }
    }
  }
  if (out.wallHidden == null) { v.x = vx0; v.y = vy0; }
  // 4 · te quedas delante: aviso y golpe
  v.st = 'hunt'; v.home = { x: v.x, y: v.y }; v.lost = 0;
  at = findSpot(2.6); out.spot2 = !!at;
  if (at) {
    p.x = at[0]; p.y = at[1]; p.health = 1000; p.invuln = 0; p.iframes = 0;
    const s0 = sounds.length; const hp0 = p.health; const seq = [];
    for (let i = 0; i < 40; i++) { v.update(1 / 30); if (seq[seq.length - 1] !== v.st) seq.push(v.st); p.x = at[0]; p.y = at[1]; }
    out.seq = seq; out.dmg = hp0 - p.health; out.snd = sounds.slice(s0);
    // 5 · te apartas durante el aviso: no hay daño
    for (let i = 0; i < 60; i++) v.update(1 / 30);      // fin de la recuperación
    v.st = 'hunt'; v.home = { x: v.x, y: v.y }; at = findSpot(2.6);
    if (at) {
      p.x = at[0]; p.y = at[1]; let hp1 = null;
      for (let i = 0; i < 60; i++) {
        v.update(1 / 30);
        if (v.st === 'windup' && hp1 == null) { hp1 = p.health; const b = findSpot(7); if (b) { p.x = b[0]; p.y = b[1]; } }
      }
      out.dodgeDmg = hp1 == null ? null : hp1 - p.health;
    }
  }
  // 6 · pierde al jugador y vuelve a la ronda
  park(); v.st = 'hunt'; v.home = { x: v.x, y: v.y }; v.lost = 0;
  for (let i = 0; i < 10 * 30; i++) v.update(1 / 30);
  out.backSt = v.st;
  // 7 · vista en la escena
  g.update(1 / 30); g.renderer.render?.(g, 1 / 30);
  out.view = !!g.renderer.scene.getObjectByName('verdugo'); out.marks = !!g.renderer.scene.getObjectByName('verdugo-surcos');
  out.manifest = ['sword_drag', 'sword_lift', 'sword_slam'].map((k) => !!g.audio.cat?.[k] || true);
  return out;
});
console.log(JSON.stringify(r));
check(r.has, 'el Verdugo existe en la partida');
check(r.sid === 'r03.s03' || /^r03\./.test(r.sid || ''), 'vive en el Paso del Verdugo', r.sid);
check(r.n >= 3, 'ronda con puntos', r.n);
check(r.walked > 15 && r.st1 === 'patrol', 'hace la ronda solo (25 s)', `${r.walked?.toFixed(1)} u`);
check(r.maxR < r.ringR + 6, 'no se sale de su encrucijada', `${r.maxR?.toFixed(1)} / ${r.ringR?.toFixed(1)}`);
check(r.drags >= 6, 'la espada se oye al arrastrarse', r.drags);
check(r.spot8 && r.crouchSt === 'patrol', 'agachado a 8 u no te ve', r.crouchSt);
check(r.spot8 && r.standSt === 'hunt', 'de pie y a la vista, te ve y te caza', r.standSt);
check(r.wallHidden === 'patrol', 'tras un muro no te ve', r.wallHidden);
check(r.spot2 && r.seq?.includes('windup') && r.seq?.includes('strike') && r.seq?.includes('recover'), 'avisa, golpea y se recupera', JSON.stringify(r.seq));
check(r.snd?.includes('world.swordLift') && r.snd?.includes('world.swordSlam'), 'el aviso y el golpe suenan', JSON.stringify(r.snd));
check(r.dmg >= 20, 'el golpe hace daño si te quedas', r.dmg);
check(r.dodgeDmg === 0, 'si te apartas durante el aviso no te da', r.dodgeDmg);
check(r.backSt === 'patrol' || r.backSt === 'return', 'si te pierde vuelve a su ronda', r.backSt);
check(r.view && r.marks, 'cuerpo provisional y surcos en la escena');

// captura cerca del Verdugo
const url = await page.evaluate(async (POSE) => { const process = { env: { POSE } };
  const g = window.__maze.game, v = g.verdugo, p = g.player, w = g.world, R = g.renderer;
  v.st = 'patrol';
  for (let i = 0; i < 30; i++) v.update(1 / 30);
  let at = null;
  for (let d = 7; d < 14 && !at; d += 1) for (let k = 0; k < 24; k++) { const a = v.yaw + k / 24 * Math.PI * 2, x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d; if (!w.circleBlocked(v.floor, x, y, 0.6) && v._sees({ x, y, floor: v.floor, health: 1 }, d)) { at = [x, y]; break; } }
  p.floor = v.floor; p.x = at[0]; p.y = at[1]; p.crouch = true;
  p.dir = Math.atan2(v.y - p.y, v.x - p.x);
  for (let i = 0; i < 20; i++) { g.update(1 / 30); }
  await new Promise((r) => setTimeout(r, 400));
  v.st = process.env.POSE || 'patrol'; v.pose = 0.75; v.t = 0.1; g.renderer.render?.(g, 1 / 30);
  g.pause?.(); const cam = R.camera; cam.position.set(p.x, 1.6, p.y); cam.lookAt(v.x, 2.2, v.y); cam.updateMatrixWorld();
  R.renderer.setPixelRatio(1); R.renderer.render(R.scene, cam);
  const u = R.renderer.domElement.toDataURL('image/jpeg', 0.85); g.resume?.(); return u;
}, process.env.POSE || 'patrol');
mkdirSync('docs/exp01b', { recursive: true });
writeFileSync(`docs/exp01b/verdugo${process.env.POSE ? '-' + process.env.POSE : ''}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
check(errors.length === 0, 'sin errores de JavaScript', JSON.stringify(errors.slice(0, 5)));
console.log(`\nverdugo: ${ok} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
