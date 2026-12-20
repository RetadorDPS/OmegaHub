/* URG E2 — Santuario de Irión integrado en la partida individual (sector 1).
   Entrada real junto a la puerta norte del Área, sala propia, jefe con barra de
   vida, derrota (sales malherido, sin perder nada) y victoria (Aguja del Alba y
   Manto de Irión a la mochila, una sola vez), persistencia con la partida,
   equipar la hoja y ver su modelo. Partida de ensayo: marcador en el mapa y
   nada se guarda. Cooperativo/expedición: sin sello.
   Uso: node tools/test-irion.mjs [http://127.0.0.1:8013] [carpeta-capturas]   */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const BASE = process.argv[2] || 'http://127.0.0.1:8013';
const SHOTS = process.argv[3] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}/index.html?x=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
let fails = 0;
const ok = (c, m, x = '') => { console.log(`${c ? 'OK  ' : 'FAIL'} ${m} ${x}`); if (!c) fails++; };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const frames = (n) => page.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); }, n);

// ---------------------------------------------------------------- partida normal
const A = await page.evaluate(async () => {
  localStorage.clear();
  const g = window.__maze.game;
  await g.startRun({ name: 'Irion', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, cls: 'guerrero' });
  g.skipIntro(true);
  window.__maze.ui.showPanel(null);
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  const before = { mapStar: !!g.sanPoint };
  // a 20 m del sello: queda «visto»
  const tries = []; for (let i = 0; i < 4; i++) { g.sanGate(); await new Promise((r) => requestAnimationFrame(r)); }
  return { before, seenAtStart: !!g.wx.state.irion?.seen, nGr: g.grievers.length };
});
ok(!A.before.mapStar && !A.seenAtStart, 'partida normal: el sello no sale en el mapa hasta verlo');
const B = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const d = g.world.doors.find((q) => q.glade && q.axis === 'v' && q.y < g.world.spawn.y);
  const { DIL } = await import('./src/world.js');
  const pt = { x: d.x + DIL / 2, y: d.y - 2.7 };
  p.x = pt.x; p.y = pt.y + 5; p.floor = 0; p.dir = p.body = -Math.PI / 2;
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  const seal = g.renderer.scene.getObjectByName('irionSeal');
  const btn = document.querySelector('#san button')?.textContent || '';
  return { seen: !!g.wx.state.irion?.seen, star: !!g.sanPoint, seal: !!seal?.visible, btn, sector: g.world.regionLabel(0, p.x, p.y), grieversRef: g.grievers.length };
});
ok(B.seen && B.star && B.seal, 'al acercarse: sello visible en el mundo y marcado en el mapa', B.sector);
ok(/Entrar al Santuario/.test(B.btn), 'botón «Entrar al Santuario» junto al sello', B.btn);
await shot('irion_01_sello');

// entrar y perder
const C = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const before = { lvl: p.level, hp: p.health, arrows: p.arrows, bag: p.gear?.bag?.length || 0, grievers: g.grievers.length, world: g.world };
  await g.sanEnter();
  for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
  const R = g.sanRoom; if (!R) return { entered: false };
  R.skip();
  const boss = R.b, hp0 = boss.hp, hpMax = boss.maxHp;
  for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
  const bar = !!document.querySelector('#san .bar i');
  // un golpe real del jugador al jefe
  const dmg = boss.takeHit(25, p.x, p.y, 0.2, {});
  const hitOk = boss.hp < hpMax;
  // derrota
  p.health = 0;
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  const lostCard = /El sol se apaga/.test(document.querySelector('#san')?.textContent || '');
  R.leave();
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  return { entered: true, hpMax, bar, hitOk, lostCard, back: { state: g.state, world: g.world === before.world, grievers: g.grievers.length === before.grievers, hp: p.health, maxHp: p.maxHealth, bag: p.gear?.bag?.length || 0, bagBefore: before.bag, room: !!g.sanRoom, won: !!g.wx.state.irion?.won } };
});
ok(C.entered && C.bar && C.hitOk, 'la sala se abre dentro de la partida, con barra de vida, y el jefe recibe daño', `vida ${C.hpMax} (nivel 1: la mitad)`);
ok(C.hpMax === 390, 'Irión escala con el nivel del corredor (780 a nivel 15+, 390 a nivel 1)');
ok(C.lostCard && C.back.state === 'play' && C.back.world && C.back.grievers && !C.back.room, 'derrota: «El sol se apaga» y vuelves a la partida tal como estaba');
ok(C.back.hp > 0 && C.back.hp <= Math.ceil(C.back.maxHp * 0.25) + 1 && C.back.bag === C.back.bagBefore && !C.back.won, 'derrota: malherido (25 %), sin recompensa ni pérdidas');

// entrar y ganar
const D = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  p.health = p.maxHealth;
  await g.sanEnter();
  for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
  const R = g.sanRoom; R.skip();
  R.b.hp = 5;
  R.b.takeHit(50, p.x, p.y, 0.2, {});
  for (let i = 0; i < 120 && !R.ended; i++) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => setTimeout(r, 300));
  const card = document.querySelector('#san')?.textContent || '';
  return { ended: R.ended, card };
});
ok(D.ended && /juramento se rompe/.test(D.card) && /mochila/.test(D.card), 'victoria: «El juramento se rompe» y la recompensa ya está en la mochila');
await shot('irion_02_victoria');
await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  g.sanRoom.leave();
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const bag = p.gear.bag.map((i) => i.def);
  const st = g.wx.state.irion;
  const { equipFromBag } = await import('./src/inventory.js');
  const a = p.gear.bag.find((i) => i.def === 'aguja_alba'), m = p.gear.bag.find((i) => i.def === 'manto_irion');
  const eqA = equipFromBag(g, a?.uid), eqM = equipFromBag(g, m?.uid);
  p.weapon = 'machete';
  // en el claro del Área, en guardia, para la captura
  p.x = g.world.spawn.x + 3; p.y = g.world.spawn.y + 2; p.floor = 0; p.stance = true; p.stanceT = 2; g.isNight = false; g.cycleT = 250;
  for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r));
    const ch = g.renderer.charGroup, sock = ch?.userData.weapons?.machete;
  const bladeModel = sock?.children?.[0]?.userData?.bladeId || null;
  let gold = 0; sock?.traverse((o) => { if (o.isMesh && o.visible) gold++; });   // M12: el modelo de Codex ya no lleva el dorado plano efac53 (va con textura): cuenta sus mallas
  window.__E = { bag, won: st?.won, eqA: !!eqA, eqM: !!eqM, bladeId: p.bladeId, torso: p.armor?.torso, bladeModel, gold };
  return null;
});
await shot('irion_03_aguja_equipada');
const E2 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  // persistencia
  const { snapshot } = await import('./src/save.js');
  const snap = JSON.parse(JSON.stringify(snapshot(g, 'irion')));
  await g.startRun({ resume: snap, sound: false });
  g.skipIntro?.(true);
  window.__maze.ui.showPanel(null);
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const pt = g.sanPoint || null;
  const d = g.world.doors.find((q) => q.glade && q.axis === 'v' && q.y < g.world.spawn.y);
  const { DIL } = await import('./src/world.js');
  g.player.x = d.x + DIL / 2; g.player.y = d.y - 2.7 + 4; g.player.floor = 0;
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  const btn = document.querySelector('#san button')?.textContent || '';
  await g.sanEnter();
  const reenter = !!g.sanRoom;
  const bag2 = g.player.gear.bag.map((i) => i.def).concat(Object.values(g.player.gear.on || {}).map((i) => i?.def));
  return { ...window.__E, savedWon: snap.wx?.irion?.won, btn, reenter, keep: bag2.filter((x) => x === 'aguja_alba').length, star: !!pt };
});
const E = E2;
ok(E.bag.includes('aguja_alba') && E.bag.includes('manto_irion') && E.won === 1, 'recompensa en la mochila de verdad: Aguja del Alba y Manto de Irión', E.bag.slice(-2).join(', '));
ok(E.eqA && E.eqM && E.bladeId === 'aguja_alba' && E.torso === 'manto_irion', 'se equipan desde Mochila → Equipo (hoja y torso)');
ok(E.bladeModel === 'aguja_alba' && E.gold > 0, 'equipada, se ve el modelo de Codex en la mano', `${E.gold} mallas del modelo`);
ok(E.savedWon === 1 && /vencido/.test(E.btn) && !E.reenter && E.keep === 1 && !E.star, 'persistencia: al continuar, Irión sigue vencido, sin segunda recompensa y sin marcador');

// ---------------------------------------------------------------- partida de ensayo y expedición
const F = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  g.quit();
  localStorage.clear(); localStorage.setItem('marca', '1');
  ui.startTrial('mago');
  await new Promise((r) => { const t = setInterval(() => { if (g.state === 'play' && g._trialRun) { clearInterval(t); r(); } }, 50); });
  g.skipIntro(true);
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  const star = !!g.sanPoint, hint = document.querySelector('#san button')?.textContent || '';
  await g.startRun({ name: 'Exp', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, expedition: true });
  g.skipIntro(true);
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  const expStar = !!g.sanPoint, expPanel = !document.getElementById('san')?.hidden;
  g.quit();
  return { star, hint, expStar, expPanel, keys: Object.keys(localStorage).filter((k) => !/settings|cls|diff|name|expedition|exp/i.test(k)).join(',') };
});
ok(F.star && /Santuario/.test(F.hint), 'partida de ensayo: marcador en el mapa y aviso de distancia desde el Área', F.hint);
ok(!F.expStar && !F.expPanel, 'expedición: sin sello ni marcador');
ok(!errors.length, 'sin errores de página', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todas las comprobaciones OK');
process.exit(fails ? 1 : 0);
