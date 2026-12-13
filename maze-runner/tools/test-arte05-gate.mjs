/* Integración Arte 05 (Claude) — las altas de Arte 05 L3 (zorro, lince, oso y
   terrazas) no entran en partidas nuevas. Una partida guardada con
   wx.art053 === true (creada en la Preview de Codex) las conserva al reanudar.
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
  const look = () => ({ flag: g.world.art053, wx: !!g.wx.state.art053, visitors: (g.world.pop?.visitors || []).length,
    wild: g.grievers.filter((e) => e.cid?.includes('.wild.')).map((e) => e.cid).sort(),
    terr: g.world.pk.feats.length });
  await g.startRun({ name: 'Puerta', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false });
  const fresh = look(), snap = JSON.parse(JSON.stringify(snapshot(g, 'gate')));
  await g.startRun({ resume: snap, sound: false });
  const resumedOld = look();
  snap.wx.art053 = true;
  await g.startRun({ resume: snap, sound: false });
  const resumedFlag = look();
  const snap2 = JSON.parse(JSON.stringify(snapshot(g, 'gate')));
  await g.startRun({ name: 'Coop', seedMode: 'manual', seed: 4242, difficulty: 'normal', sound: false, expedition: true });
  const exp = look();
  return { fresh, savedFlag: snap.wx.art053, resumedOld, resumedFlag, keptFlag: snap2.wx.art053, exp };
});
console.log(JSON.stringify(R));
ok(R.fresh.flag === false && !R.fresh.wx && R.fresh.wild.length === 0, 'partida nueva: sin altas de Arte 05 L3', JSON.stringify(R.fresh));
ok(R.resumedOld.flag === false && R.resumedOld.wild.length === 0 && R.resumedOld.terr === R.fresh.terr, 'reanudar una partida sin marca: igual que al crearla');
ok(R.resumedFlag.flag === true && R.resumedFlag.wild.length === 3 && R.resumedFlag.terr > R.fresh.terr, 'reanudar una partida con wx.art053: conserva zorro, lince, oso y terrazas', R.resumedFlag.wild.join(','));
ok(R.keptFlag === true, 'la marca se vuelve a guardar');
ok(R.exp.flag === false && R.exp.wild.length === 0, 'expedición: sin altas');
ok(!errors.length, 'sin errores de página', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todas las comprobaciones OK');
process.exit(fails ? 1 : 0);
