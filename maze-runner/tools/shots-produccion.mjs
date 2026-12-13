/* URG — Capturas de evidencia tomadas del juego PUBLICADO (no del repositorio).
   Abre la URL que se le dé (producción), entra por los botones reales del menú y
   fotografía: portada con la versión servida, partida de ensayo (armería), equipo
   de guerrero, arquero y mago puesto, panel de rendimiento y, si la versión lo
   trae, el Santuario de Irión (sello, combate, victoria y la Aguja equipada).
   Chromium con SwiftShader: las capturas NO miden el rendimiento de un móvil.
   Uso: node tools/shots-produccion.mjs https://maze-runner-laberinto.vercel.app <carpeta> */
import puppeteer from 'puppeteer-core';
import fs from 'fs';

const BASE = (process.argv[2] || 'https://maze-runner-laberinto.vercel.app').replace(/\/$/, '');
const OUT = process.argv[3] || '_tmp/produccion';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(`${BASE}/?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
const log = [];
const shot = async (n, note) => { await page.screenshot({ path: `${OUT}/${n}.png` }); log.push(`${n}.png — ${note}`); console.log('📸', n, '—', note); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const served = await page.evaluate(async () => ({ label: document.getElementById('verLabel')?.textContent, sw: await fetch('sw.js', { cache: 'no-store' }).then((r) => r.text()).then((t) => (t.match(/VERSION = '([^']+)'/) || [])[1]).catch(() => null) }));
console.log('versión servida:', JSON.stringify(served));
await wait(1500);
await shot('01_portada', `portada · ${served.label} · sw ${served.sw}`);

// ---------------------------------------------------------------- partida de ensayo
await page.evaluate(() => document.getElementById('btnTrial').click());
await page.waitForSelector('[data-pick="guerrero"]', { timeout: 20000 });
await shot('02_ensayo_elegir_clase', 'menú → 🧪 Partida de ensayo → elegir clase');
await page.click('[data-pick="guerrero"]');
await page.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game._trialRun, { timeout: 60000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.cycleT = 250; g.isNight = false; });
await wait(2500);
await page.evaluate(() => window.__maze.ui.openBag());
await wait(800);
await shot('03_ensayo_mochila', 'Mochila → Equipo con todo el arsenal (examinar, comparar, equipar)');
await page.evaluate(() => { const g = window.__maze.game; g.resume?.(); window.__maze.ui.showPanel(null); });

const kits = [
  ['guerrero', ['espada_peregrino', 'escudo_cometa', 'casco_guerrero', 'peto_guerrero', 'guantes_guerrero', 'pantalon_guerrero', 'botas_guerrero'], 'machete'],
  ['arquero', ['arco_brann', 'casco_cazador', 'peto_cazador', 'guantes_cazador', 'pantalon_cazador', 'botas_cazador'], 'bow'],
  ['mago', ['vara_cristal', 'casco_antiguo', 'peto_antiguo', 'guantes_antiguo', 'pantalon_antiguo', 'botas_antiguo'], 'machete'],
];
for (const [name, ids, weapon] of kits) {
  const r = await page.evaluate(async (ids, weapon) => {
    const INV = await import('./src/inventory.js');
    const g = window.__maze.game, p = g.player, bag = p.gear.bag;
    const got = [];
    for (const id of ids) { const it = bag.find((i) => i.def === id); if (it && INV.equipFromBag(g, it.uid)) got.push(id); }
    if (weapon === 'bow' && !p.weapons.includes('bow')) p.weapons.push('bow');
    p.weapon = weapon; p.stance = true; p.stanceT = 3;
    if (!g._vitrinaPos) { for (let k = 6; k < 20; k++) { if (!g.world.circleBlocked(p.floor, p.x, p.y - k, 1.2)) { g._vitrinaPos = [p.x, p.y - k - 2]; break; } } }
    if (g._vitrinaPos) { p.x = g._vitrinaPos[0]; p.y = g._vitrinaPos[1]; }
    p.dir = p.body = Math.PI / 2;
    return { got, blade: p.bladeId, bow: p.bowId, shield: p.shieldId };
  }, ids, weapon);
  await wait(1200);
  await page.evaluate(() => {
    const g = window.__maze.game, R = g.renderer, p = g.player;
    const cam = R._vitrinaCam || (R._vitrinaCam = R.camera.clone()), d = 3.1, a = p.dir + 0.5;
    cam.position.set(p.x + Math.cos(a) * d, 1.45, p.y + Math.sin(a) * d);
    cam.lookAt(p.x, 1.0, p.y);
    cam.fov = 40; cam.aspect = innerWidth / innerHeight; cam.near = 0.05; cam.updateProjectionMatrix();
    if (!R.renderer._vit) { const o = R.renderer.render.bind(R.renderer); R.renderer.render = (sc, c) => o(sc, window.__vitCam || c); R.renderer._vit = true; }
    window.__vitCam = cam;
  });
  await wait(900);
  await shot(`04_equipo_${name}`, `${name}: ${r.got.join(', ')}`);
  await page.evaluate(() => { window.__vitCam = null; });
}

// ---------------------------------------------------------------- panel de rendimiento
await page.evaluate(() => { const g = window.__maze.game, p = g.player; p.x = g.world.spawn.x; p.y = g.world.spawn.y + 4; window.__maze.ui.diag.toggle(true); });
await wait(4000);
await shot('05_panel_rendimiento', 'Ajustes → Imagen → 📊 Panel de rendimiento (mismo panel que F3 / Pausa → Diagnóstico)');
const report = await page.evaluate(() => window.__maze.ui.diag.report());
fs.writeFileSync(`${OUT}/05_informe_rendimiento.txt`, report);
await page.evaluate(() => window.__maze.ui.diag.toggle(false));

// ---------------------------------------------------------------- Santuario de Irión (si la versión lo trae)
const hasSan = await page.evaluate(() => typeof window.__maze.game.sanEnter === 'function');
if (hasSan) {
  await page.evaluate(async () => {
    const g = window.__maze.game, p = g.player;
    const { DIL } = await import('./src/world.js');
    const d = g.world.doors.find((q) => q.glade && q.axis === 'v' && q.y < g.world.spawn.y);
    p.x = d.x + DIL / 2; p.y = d.y - 2.7 + 6; p.floor = 0; p.dir = p.body = -Math.PI / 2; p.stance = false;
  });
  await wait(2500);
  await shot('06_santuario_sello', 'Sector 1, tras la puerta norte del Área: el sello y «✧ Entrar al Santuario»');
  await page.evaluate(async () => { const g = window.__maze.game; await g.sanEnter(); });
  await wait(4500);
  await shot('07_santuario_irion', 'Irión, el último meridiano (presentación)');
  await page.evaluate(() => window.__maze.game.sanRoom?.skip());
  await wait(3500);
  await shot('08_santuario_combate', 'combate: barra de vida, fase y aviso del ataque');
  await page.evaluate(() => { const g = window.__maze.game, R = g.sanRoom; R.b.hp = 3; R.b.takeHit(30, g.player.x, g.player.y, 0.2, {}); });
  await page.waitForFunction(() => window.__maze.game.sanRoom?.ended, { timeout: 60000 });
  await wait(800);
  await shot('09_santuario_victoria', 'victoria: la recompensa va a la mochila');
  await page.evaluate(() => window.__maze.game.sanRoom.leave());
  await wait(1200);
  const r = await page.evaluate(async () => {
    const INV = await import('./src/inventory.js');
    const g = window.__maze.game, p = g.player;
    const it = p.gear.bag.filter((i) => i.def === 'aguja_alba').pop(), m = p.gear.bag.filter((i) => i.def === 'manto_irion').pop();
    const a = it && INV.equipFromBag(g, it.uid), b = m && INV.equipFromBag(g, m.uid);
    p.weapon = 'machete'; p.stance = true; p.stanceT = 3;
    if (g._vitrinaPos) { p.x = g._vitrinaPos[0]; p.y = g._vitrinaPos[1]; }
    p.dir = p.body = Math.PI / 2;
    return { a: !!a, b: !!b, blade: p.bladeId, torso: p.armor?.torso };
  });
  await wait(1200);
  await page.evaluate(() => {
    const g = window.__maze.game, R = g.renderer, p = g.player;
    const cam = R._vitrinaCam, d = 2.6, a = p.dir + 0.6;
    cam.position.set(p.x + Math.cos(a) * d, 1.5, p.y + Math.sin(a) * d);
    cam.lookAt(p.x, 1.05, p.y); cam.updateProjectionMatrix();
    window.__vitCam = cam;
  });
  await wait(900);
  await shot('10_aguja_del_alba_equipada', `recompensa equipada: ${r.blade} + ${r.torso}`);
  await page.evaluate(() => { window.__vitCam = null; });
}
fs.writeFileSync(`${OUT}/LEEME.txt`, `Capturas del juego publicado en ${BASE}\nVersión: ${served.label} · sw ${served.sw}\n${new Date().toISOString()}\nChromium con SwiftShader (no mide el rendimiento de un móvil).\n\n${log.join('\n')}\n\nErrores de página: ${errors.length ? errors.join(' | ') : 'ninguno'}\n`);
console.log('errores de página:', errors.length ? errors : 'ninguno');
await browser.close();
