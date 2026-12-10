/* Misión 5A — capturas del personaje armado DENTRO del juego (cámara del
   juego en tercera persona y primera persona), en reposo, andando, corriendo
   y en combate, con cada arma. No es una prueba: sirve para revisar a ojo
   que el arma se agarra bien con la cámara de verdad.
   Se maneja con el teclado virtual del juego (input.keys) y el botón de
   atacar mantenido (input._hold), así que el jugador anda, golpea y tensa
   como lo haría una persona.
   Uso: [OUT=carpeta] [W=machete,espada_brann,hacha_doble,spear,bow] node tools/shots-juego-armas.mjs
   (servidor en :8010; BASE=…) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8010/';
const OUT = process.env.OUT || 'docs/fase5/m5a/juego';
const WEAPONS = (process.env.W || 'machete,espada_brann,hacha_doble,spear,bow').split(',');
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Armas'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  g.skipIntro(true); p.health = p.maxHealth = 1e6; p.maxStamina = p.stamina = 1e6; p.arrows = 50;
  g.wx._creatures = () => {}; for (const o of g.grievers) { o.sleep?.(); o.parked = true; }
  p.weapons = ['fists', 'machete', 'spear', 'bow'];
});
// espera en tiempo de JUEGO (con SwiftShader van 1–3 fps: el reloj de pared no sirve)
const waitGame = (sec) => page.evaluate((sec) => new Promise((res) => {
  const g = window.__maze.game, t0 = g.time;
  const tick = () => (g.time - t0 >= sec ? res() : setTimeout(tick, 50)); tick();
}), sec);
const keys = (on, ...ks) => page.evaluate((on, ks) => { const k = window.__maze.game.input.keys; for (const c of ks) on ? k.add(c) : k.delete(c); }, on, ks);
const hold = (on) => page.evaluate((on) => window.__maze.game.input._hold('capturas', on), on);
const shots = [];
const snap = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); shots.push(name); console.log('📸', name); };

for (const wk of WEAPONS) {
  const base = ['machete', 'spear', 'bow'].includes(wk);
  await page.evaluate((w, blade) => {
    const g = window.__maze.game, p = g.player;
    p.weapon = w; p.bladeId = blade || null;
    const sp = g.world.spawn; p.x = sp.x; p.y = sp.y; p.floor = 0; p.dir = 0.4; p.body = null; p.atk = null; p.draw = 0;
    g.renderer.setCameraMode('third');
  }, base ? wk : 'machete', base ? '' : wk);
  await waitGame(1.5);
  await snap(`${wk}_3p_reposo`);
  await keys(true, 'KeyW'); await waitGame(1.0); await snap(`${wk}_3p_andar`);
  await keys(true, 'ShiftLeft'); await waitGame(1.0); await snap(`${wk}_3p_correr`);
  await keys(false, 'ShiftLeft', 'KeyW'); await waitGame(0.8);
  if (wk === 'bow') {
    await hold(true); await waitGame(1.2); await snap(`${wk}_3p_tensado`);
    await hold(false); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); await snap(`${wk}_3p_suelta`);
  } else {
    await page.evaluate(() => window.__maze.game.combat.startMove(0));
    await page.evaluate(() => new Promise((res) => { const p = window.__maze.game.player; const tick = () => (!p.atk || p.atk.t >= p.atk.move.wind + p.atk.move.act * 0.5 ? res() : setTimeout(tick, 20)); tick(); }));
    await snap(`${wk}_3p_golpe`);
  }
  await waitGame(1.0);
  // M6A (complemento): la 1.ª persona ya no existe; vista de lado en su lugar
  await page.evaluate(() => { window.__maze.game.renderer.orbit = 1; });
  await waitGame(1.0);
  await snap(`${wk}_3p_lado`);
  await page.evaluate(() => { window.__maze.game.renderer.orbit = 0; });
}
await page.evaluate(() => window.__maze.game.renderer.setCameraMode('third'));
fs.writeFileSync(`${OUT}/capturas.json`, JSON.stringify({ shots, errors }, null, 1));
console.log(`${shots.length} capturas en ${OUT}${errors.length ? ' · errores: ' + errors.slice(0, 3).join(' | ') : ''}`);
await browser.close();
