/* Integración Arte 05 (Claude) — URG E1: zorro, lince, oso y terrazas (L3) en
   toda partida individual, también al continuar una anterior (migración que no
   desplaza índices); los recintos de L4 sólo en partidas nuevas (cambian el
   trazado). Expedición y cooperativo, sin altas. Y la partida de ensayo
   (armería): todo el equipo, sin guardar, sin puntuar.
   Uso: node tools/test-arte05-gate.mjs [http://127.0.0.1:8012]   */
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://127.0.0.1:8010';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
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
const R = await page.evaluate(async () => {
  try { localStorage.clear(); } catch { /* */ }
  const g = window.__maze.game, { snapshot } = await import('./src/save.js');
  const look = () => ({ flag: g.world.art053, wx: !!g.wx.state.art053, court: g.world.courtVersion, courts: g.world.courts?.length || 0,
    wild: g.grievers.filter((e) => e.cid?.includes('.wild.')).map((e) => e.cid).sort(),
    terr: g.world.pk.feats.length, cells: g.world.grid ? Array.from(g.world.grid.slice(0, 4000)).join('').length : 0 });
  await g.startRun({ name: 'Puerta', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false });
  const fresh = look(), snap = JSON.parse(JSON.stringify(snapshot(g, 'gate')));
  // una partida guardada ANTES de Arte 05 (sin marca y sin recintos)
  const old = JSON.parse(JSON.stringify(snap)); delete old.wx.art053; delete old.wx.courts;
  await g.startRun({ resume: old, sound: false });
  const migrated = look(), snapM = JSON.parse(JSON.stringify(snapshot(g, 'gate')));
  await g.startRun({ resume: snapM, sound: false });
  const migratedAgain = look();
  await g.startRun({ resume: snap, sound: false });
  const resumedNew = look();
  const off = JSON.parse(JSON.stringify(snap)); off.wx.art053 = false; delete off.wx.courts;
  await g.startRun({ resume: off, sound: false });
  const respectedOff = look();
  await g.startRun({ name: 'Exp', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, expedition: true });
  const exp = look();
  return { fresh, savedFlag: snap.wx.art053, savedCourts: snap.wx.courts, migrated, migFlag: snapM.wx.art053, migCourts: snapM.wx.courts ?? null, migratedAgain, resumedNew, respectedOff, exp };
});
console.log(JSON.stringify(R));
ok(R.fresh.flag === true && R.fresh.wx && R.fresh.wild.length === 3 && R.fresh.court === 1 && R.fresh.courts > 0, 'partida nueva: zorro, lince, oso, terrazas y recintos de L4', JSON.stringify(R.fresh));
ok(R.savedFlag === true && R.savedCourts === 1, 'la partida nueva guarda art053 y courts');
ok(R.migrated.flag === true && R.migrated.wild.length === 3 && R.migrated.court === 0 && R.migrated.courts === 0, 'partida anterior: recibe los visitantes y terrazas, SIN cambiar el trazado (sin recintos)', JSON.stringify(R.migrated));
ok(R.migFlag === true && R.migCourts == null && R.migratedAgain.court === 0 && R.migratedAgain.wild.length === 3, 'la migración se guarda y al volver a cargar el trazado sigue igual');
ok(R.resumedNew.court === 1 && R.resumedNew.wild.length === 3, 'reanudar una partida nueva conserva los recintos');
ok(R.respectedOff.flag === false && R.respectedOff.court === 0 && R.respectedOff.terr === R.exp.terr, 'una partida con art053:false explícito se respeta (sin terrazas ni recintos)');
ok(R.exp.flag === false && R.exp.wild.length === 0, 'expedición: sin altas');

// URG E1: partida de ensayo (armería): todo el equipo, nada se guarda
const T = await page.evaluate(async () => {
  const g = window.__maze.game, ui = window.__maze.ui;
  localStorage.clear();
  localStorage.setItem('mazerunner.marca', 'x');
  const before = Object.keys(localStorage).sort().join(',');
  const scores0 = JSON.stringify(localStorage.getItem('mazerunner.scores'));
  ui.startTrial('arquero');
  await new Promise((r) => { const t = setInterval(() => { if (g.state === 'play' && g._trialRun) { clearInterval(t); r(); } }, 50); });
  g.skipIntro(true);
  const gear = g.player.gear, bag = gear.bag.length;
  const defs = new Set(gear.bag.map((i) => i.def));
  const { equipFromBag } = await import('./src/inventory.js');
  const pick = (id) => gear.bag.find((i) => i.def === id);
  const eqW = equipFromBag ? equipFromBag(g, pick('mandoble_ruinas')?.uid) : null;
  const eqA = equipFromBag ? equipFromBag(g, pick('peto_guerrero')?.uid) : null;
  for (let i = 0; i < 5; i++) g.update?.(0.016);
  const saved = g.saveNow();
  g.player.health = 0; g.die();
  const dead = g.state;
  const rev = g.revive();
  const scored = g.recordEscapeScore();
  g.quit();
  const after = Object.keys(localStorage).filter((k) => !/settings|cls|diff|name/.test(k)).sort().join(',');
  return { trial: g._trialRun, cls: g.player.cls?.id, bag, n: defs.size, eqW: !!eqW, eqA: !!eqA, bladeId: g.player.bladeId, torso: g.player.armor?.torso, saved, dead, rev, scored,
    before, after, scores: JSON.stringify(localStorage.getItem('mazerunner.scores')) === scores0, diff: g.difficulty };
});
console.log(JSON.stringify(T));
ok(T.trial && T.cls === undefined && T.diff === 'normal', 'ensayo (interno): arranca en normal y sin clases (M12)');
ok(T.bag >= 110 && T.n >= 110, 'ensayo: todas las armas y armaduras en la reserva', `${T.bag} piezas`);
ok(T.eqW && T.eqA, 'ensayo: se equipan arma y armadura desde la reserva', `${T.bladeId} · ${T.torso}`);
ok(T.saved === false && T.dead === 'dead' && T.rev === true && T.scored === false, 'ensayo: no guarda, la muerte no cuesta nada y no puntúa');
ok(T.after === T.before.split(',').filter((k) => !/settings|cls|diff|name/.test(k)).join(',') && T.scores, 'ensayo: no escribe ranuras, expedición ni clasificación', `${T.before} → ${T.after}`);
ok(!errors.length, 'sin errores de página', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todas las comprobaciones OK');
process.exit(fails ? 1 : 0);
