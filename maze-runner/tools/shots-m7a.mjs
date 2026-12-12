/* Misión 7A — capturas del agarre y del combate DENTRO del juego, una arma por
   familia: reposo, andar, correr, guardia y golpe (preparación, impacto y
   recuperación), desde dos lados. No es una prueba: sirve para revisar a ojo
   manos, muñecas, brazos y armas con el personaje real.
   Uso: [OUT=carpeta] [W=daga_corredor,…] [P=reposo,andar,…] node tools/shots-m7a.mjs
   (servidor en :8010; BASE=…). Hace una hoja de contactos por arma si hay ImageMagick. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = process.env.OUT || '_tmp/m7a/antes';
const WEAPONS = (process.env.W || 'daga_corredor,espada_machete_area,espada_brann,mandoble_ruinas,hacha_area,hacha_doble,maza_clavos,martillo_forja,baston_viajero,lanza_tosca,arco_rama,espada_chapa+escudo_tablas').split(',');
const POSES = new Set((process.env.P || 'reposo,andar,correr,guardia,wind,mid,act,rec,pesado').split(','));
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 520, height: 520 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => window.__maze.game.startRun({ name: 'Agarre', seedMode: 'manual', seed: 4242, quality: 1, sound: false, difficulty: 'normal' }));
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = g.player.maxHealth = 1e6; });
await page.waitForFunction(() => window.__maze.game.renderer.charGroup?.userData?.actor, { timeout: 90000, polling: 500 }).catch(() => {});
await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, R = g.renderer;
  g.pause();
  g.wx && (g.wx._creatures = () => {}); for (const o of g.grievers) { o.sleep?.(); o.parked = true; }
  p.maxStamina = p.stamina = 1e6; p.arrows = 50;
  window.__inv = await import('./src/inventory.js');
  // un sitio despejado (para que la cámara libre no choque con muros)
  const w = g.world;
  let spot = null;
  for (let y = 20; y < w.H - 20 && !spot; y += 2) for (let x = 20; x < w.W - 20 && !spot; x += 2) {
    let ok = true; for (let a = 0; a < 6.28 && ok; a += 0.5) for (let k = 0; k <= 6; k += 1) if (w.circleBlocked(0, x + Math.cos(a) * k, y + Math.sin(a) * k, 0.4)) { ok = false; break; }
    if (ok && !(w.pk?.groundAt?.(0, x, y) > 0.05)) spot = { x, y };
  }
  window.__spot = spot || g.world.spawn;
  const orig = R._updateCamera.bind(R);
  R._updateCamera = (game) => {
    orig(game);
    const ph = window.__photo; if (!ph) return;
    const q = game.player, c = Math.cos(q.body ?? q.dir), s = Math.sin(q.body ?? q.dir);
    // posición relativa al cuerpo: f adelante, r derecha, h altura
    const at = (f, r, h) => [q.x + c * f - s * r, h, q.y + s * f + c * r];
    const P = at(...ph.pos), L = at(...ph.look);
    R.camera.position.set(P[0], P[1] + (q.z || 0), P[2]); R.camera.lookAt(L[0], L[1] + (q.z || 0), L[2]);
    if (R.camera.fov !== 40) { R.camera.fov = 40; R.camera.updateProjectionMatrix(); }
  };
  // sólo el lienzo 3D (fuera menús y mandos)
  const cv = R.renderer?.domElement || document.querySelector('canvas');
  for (const el of document.body.querySelectorAll('*')) if (el !== cv && !el.contains(cv) && el.nodeName !== 'SCRIPT') el.style.visibility = 'hidden';
  if (cv) cv.style.visibility = 'visible';
  window.__step = (sec) => { for (let k = 0; k < Math.round(sec / 0.033); k++) { g.state = 'play'; g.update(0.033); R._dt = 0.033; R.render(g); } g.state = 'paused'; };
});
const step = (s) => page.evaluate((s) => window.__step(s), s);
const keys = (on, ...ks) => page.evaluate((on, ks) => { const k = window.__maze.game.input.keys; for (const c of ks) on ? k.add(c) : k.delete(c); }, on, ks);
const VIEWS = process.env.V ? JSON.parse(process.env.V) : { d: [[2.7, 1.7, 1.45], [0, 0, 1.0]], i: [[2.7, -1.7, 1.45], [0, 0, 1.0]] };   // V='{"x":[[f,r,h],[f,r,h]]}'
const shots = [];
const snap = async (name) => {
  for (const [v, [pos, look]] of Object.entries(VIEWS)) {
    await page.evaluate((ph) => { window.__photo = ph; }, { pos, look });
    await page.evaluate(() => { const g = window.__maze.game; g.renderer._dt = 0.0001; g.renderer.render(g); });
    await page.screenshot({ path: `${OUT}/${name}_${v}.png` }); shots.push(`${name}_${v}`);
  }
};
for (const wk of WEAPONS) {
  const [wid, shid] = wk.split('+');
  const kind = await page.evaluate((wid, shid) => {
    const g = window.__maze.game, p = g.player, I = window.__inv;
    if (shid) I.equipNew(g, I.makeInstance(p, shid, { rar: 'comun' })); else { p.shieldId = null; if (p.gear?.on) p.gear.on.shield = null; }
    I.equipNew(g, I.makeInstance(p, wid, { rar: 'comun' }));
    const slot = I.slotOf ? I.slotOf(wid) : null;
    p.weapon = slot === 'spear' ? 'spear' : slot === 'bow' ? 'bow' : 'machete';
    const s = window.__spot; p.x = s.x; p.y = s.y; p.floor = 0; p.z = 0; p.dir = 0; p.body = 0; p.atk = null; p.draw = 0; p.stanceT = 0;
    return p.weapon;
  }, wid, shid);
  await step(1.2);
  if (POSES.has('reposo')) await snap(`${wk}_1reposo`);
  if (POSES.has('andar')) { await keys(true, 'KeyW'); await step(1.0); await snap(`${wk}_2andar`); }
  if (POSES.has('correr')) { await keys(true, 'KeyW', 'ShiftLeft'); await step(1.0); await snap(`${wk}_3correr`); }
  await keys(false, 'KeyW', 'ShiftLeft');
  await page.evaluate(() => { const s = window.__spot, p = window.__maze.game.player; p.x = s.x; p.y = s.y; p.dir = 0; p.body = 0; });
  await step(0.8);
  if (kind === 'bow') {
    await page.evaluate(() => window.__maze.game.input._hold('cap', true)); await step(0.3); await snap(`${wk}_5tensando`);
    await step(1.0); await snap(`${wk}_6tensado`);
    await page.evaluate(() => window.__maze.game.input._hold('cap', false)); await step(0.05); await snap(`${wk}_7suelta`);
    await step(1.0);
  } else {
    if (POSES.has('guardia')) { await page.evaluate(() => { window.__maze.game.player.stanceT = 9; }); await step(0.6); await snap(`${wk}_4guardia`); }
    for (const ph of ['wind', 'mid', 'act', 'rec']) {
      if (!POSES.has(ph)) continue;
      await page.evaluate(() => { const g = window.__maze.game; g.player.atk = null; g.combat.startMove(0); });
      await page.evaluate((ph) => { const g = window.__maze.game, p = g.player; for (let k = 0; k < 200; k++) { const A = g.combat.constructor && p.atk; if (!A) break; const m = A.move, t = A.t; const tgt = ph === 'wind' ? m.wind * 0.8 : ph === 'mid' ? m.wind + m.act * 0.22 : ph === 'act' ? m.wind + m.act * 0.6 : m.wind + m.act + m.rec * 0.4; if (t >= tgt) break; g.state = 'play'; g.update(0.01); } g.renderer._dt = 0.01; g.renderer.render(g); g.state = 'paused'; }, ph);
      await snap(`${wk}_5${ph}`);
      await step(1.0);
    }
    // M7A: golpe pesado cargando (arriba, al tope de la preparación)
    if (POSES.has('pesado')) {
      await page.evaluate(() => { const g = window.__maze.game, p = g.player; p.atk = null; g.input.attackHeld = true; g.combat.startHeavy(); for (let k = 0; k < 80; k++) { g.state = 'play'; g.update(0.01); } g.renderer._dt = 0.01; g.renderer.render(g); g.state = 'paused'; });
      await snap(`${wk}_6pesado`);
      await page.evaluate(() => { const g = window.__maze.game; g.input.attackHeld = false; });
      await step(1.4);
    }
    await page.evaluate(() => { window.__maze.game.player.stanceT = 0; });
  }
  try { execSync(`montage ${shots.filter((s) => s.startsWith(wk + '_')).map((s) => `${OUT}/${s}.png`).join(' ')} -tile 4x -geometry 260x260+2+2 -title ${wk.replace(/[^a-z_+]/g, '')} ${OUT}/_hoja_${wk.replace('+', '_')}.jpg`); } catch { /* sin ImageMagick */ }
  console.log('✔', wk);
}
fs.writeFileSync(`${OUT}/capturas.json`, JSON.stringify({ shots, errors }, null, 1));
console.log(`${shots.length} capturas en ${OUT}${errors.length ? ' · errores: ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
