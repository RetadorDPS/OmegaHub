/* M6B-2 §23 — Recorrido real por los sectores (navegador).
   Se visitan los contenedores que hay de verdad en el mundo generado (cofres y restos
   de las Ruinas, alijos y guaridas de las especies, alijos y cámaras del tesoro), se
   abren con la acción normal de cada sistema y se comprueba:
   1. que el botín cae al suelo en una bolsa (no salta a la mochila);
   2. que respeta la etapa del sitio (temprana: nada por encima de raro y nivel 1–2);
   3. que en las etapas superiores aparece equipo mejor que en la temprana;
   4. que la bolsa se dibuja en 3D al acercarse y se recoge pasando por encima;
   5. sin errores de JavaScript.
   Uso: node tools/test-walk6b2.mjs (servidor en :8010) */
import puppeteer from 'puppeteer-core';

let fail = 0;
const ok = (c, m, extra = '') => { console.log(`${c ? '✅' : '❌'} ${m}${extra ? ' — ' + extra : ''}`); if (!c) fail++; };
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Recorrido'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.graceTime = -1; });

const R = await page.evaluate(async () => {
  const { stageAt } = await import('/src/data/territory.js');
  const INV = await import('/src/inventory.js');
  const { ARMOR } = await import('/src/camp.js');
  const g = window.__maze.game, p = g.player, G = INV.ensureGear(p);
  const out = { visits: 0, opened: 0, kinds: {}, byStage: {}, bad: [], kills: 0, killBags: 0, killToPack: 0 };
  const RANK = { comun: 0, poco_comun: 1, raro: 2, epico: 3, legendario: 4, mitico: 5 };
  const groundInsts = () => (g.items || []).filter((it) => it.type === 'lootbag' && !it.taken).flatMap((it) => it.pack.filter((e) => e.k === 'inst').map((e) => e.inst));
  const tally = (where, stage, inst) => {
    const d = INV.defOf(inst.def) || {};
    const S = out.byStage[stage] || (out.byStage[stage] = { open: 0, kills: 0, gear: 0, maxRar: -1, maxTier: 0, sets: {}, weapons: {} });
    S.gear++; S.maxRar = Math.max(S.maxRar, RANK[inst.rar] ?? 0); S.maxTier = Math.max(S.maxTier, d.tier || 1);
    if (ARMOR[inst.def]) S.sets[ARMOR[inst.def].set || inst.def] = 1; else S.weapons[inst.def] = 1;
    if (stage === 'temprana' && ((RANK[inst.rar] ?? 0) > RANK.raro || (d.tier || 1) > 2)) out.bad.push(`temprana (${where}): ${inst.def} ${inst.rar} n${d.tier}`);
  };
  const stageOf = (S) => (out.byStage[S] || (out.byStage[S] = { open: 0, kills: 0, gear: 0, maxRar: -1, maxTier: 0, sets: {}, weapons: {} }));
  // 0) la primera mejora: Griever de la Región 1, uno tras otro, hasta la primera pieza
  delete G.firstGear; G.dry = 0;
  {
    const early = g.grievers.filter((gr) => !gr.dead && !gr.spec && !gr.bossId && gr.variant !== 'bruto' && !gr.elite && !gr.guards && stageAt(g, gr.floor, gr.x, gr.y).stage === 'temprana');
    out.firstTries = null;
    for (let i = 0; i < early.length && out.firstTries == null; i++) {
      const gr = early[i], n0 = groundInsts().length;
      p.floor = gr.floor; p.x = gr.x + 1.5; p.y = gr.y;
      gr.dead = true; g.onKill(gr);
      if (groundInsts().length > n0) { out.firstTries = i + 1; for (const inst of groundInsts().slice(n0)) tally('primera', 'temprana', inst); stageOf('temprana').kills++; }
      else stageOf('temprana').kills++;
    }
  }
  // 1) contenedores reales del mundo, abiertos con la acción de cada sistema (van a la mochila)
  const spots = [];
  for (const q of g.world.pois || []) if (q.kind === 'chest' || q.kind === 'remains') spots.push({ q, sys: g.wx });
  for (const q of g.fauna?.pop?.lairs || []) spots.push({ q, sys: g.fauna });
  for (const q of g.fauna?.pop?.stashes || []) spots.push({ q, sys: g.fauna });
  for (const q of g.disc?.layer?.pois || []) if (q.kind === 'cache' || q.kind === 'vault') spots.push({ q, sys: g.disc });
  // Región 1: restos de los corredores caídos y cofres en alto del parkour
  for (const q of g.explore?.remains || []) if (!q.edda) spots.push({ q: { ...q, kind: 'caído' }, sys: g.explore });
  for (const c of g.pk?.layer?.caches || []) spots.push({ q: { id: c.id, kind: 'cofre alto', floor: c.f, x: c.x, y: c.y, z: c.z }, sys: { interact: () => g.pk.openCache(c) } });
  if (g.disc) g.disc.isOpenSecret = () => true;   // los secretos de las cámaras, resueltos
  out.spots = spots.length;
  for (const { q, sys } of spots) {
    for (const gr of g.grievers) if (gr.lair === q.id || gr.guards === q.id) { gr.dead = true; gr.active = false; }
    p.floor = q.floor; p.x = q.x; p.y = q.y; p.z = q.z || 0;
    const had = new Set(G.bag.map((i) => i.uid));
    out.visits++;
    let used = false; try { used = sys.interact(); } catch (e) { out.bad.push(`${q.kind}: ${e.message}`); }
    if (!used) continue;
    out.opened++; out.kinds[q.kind] = (out.kinds[q.kind] || 0) + 1;
    const st = stageAt(g, q.floor, q.x, q.y).stage; stageOf(st).open++;
    for (const inst of G.bag) if (!had.has(inst.uid)) tally(q.kind, st, inst);
  }
  // 2) bajas reales: cada criatura en su sitio; el equipo cae al suelo en una bolsa
  const foes = g.grievers.filter((gr) => !gr.dead && !gr.bossId && (gr.floor === 0 || gr.floor === 1));
  for (const gr of foes) {
    p.floor = gr.floor; p.x = gr.x + 1.5; p.y = gr.y;
    const had = new Set(groundInsts().map((i) => i.uid)), pack0 = G.bag.length;
    const st = stageAt(g, gr.floor, gr.x, gr.y).stage;
    gr.dead = true; try { g.onKill(gr); } catch (e) { out.bad.push(`baja: ${e.message}`); continue; }
    out.kills++; stageOf(st).kills++;
    if (G.bag.length > pack0) out.killToPack++;
    let got = 0; for (const inst of groundInsts()) if (!had.has(inst.uid)) { tally('baja', st, inst); got++; }
    if (got) out.killBags++;
  }
  for (const S of Object.values(out.byStage)) { S.sets = Object.keys(S.sets).length; S.weapons = Object.keys(S.weapons).length; }
  // 3) una bolsa del recorrido: se dibuja al acercarse y se recoge pasando por encima
  const bag = (g.items || []).find((it) => it.type === 'lootbag' && !it.taken && it.pack.some((e) => e.k === 'inst'));
  out.bag = !!bag;
  if (bag) {
    p.floor = bag.floor; p.x = bag.x + 3; p.y = bag.y; p.dir = Math.PI;
    for (let i = 0; i < 6; i++) g.update(1 / 30);
    g.renderer.render?.(g);
    out.drawn = g.renderer.lootBags ? g.renderer.lootBags.map.size : 0;
    const n0 = G.bag.length, want = bag.pack.filter((e) => e.k === 'inst').length;
    p.x = bag.x; p.y = bag.y;
    for (let i = 0; i < 10; i++) g.update(1 / 30);
    out.picked = bag.taken && !bag.pack.length; void n0; void want;
  }
  return out;
});
console.log(`   contenedores en el mundo: ${R.spots} · abiertos: ${R.opened} · ${JSON.stringify(R.kinds)} · bajas: ${R.kills} (${R.killBags} con equipo)`);
const NM = ['común', 'poco común', 'raro', 'épico', 'legendario', 'mítico'];
for (const [k, S] of Object.entries(R.byStage)) console.log(`   ${k}: ${S.open} contenedores, ${S.kills} bajas · ${S.gear} piezas · rareza máx ${NM[S.maxRar] || '—'} · nivel máx ${S.maxTier} · ${S.weapons} armas distintas · ${S.sets} conjuntos`);
const T = R.byStage.temprana, up = Object.entries(R.byStage).filter(([k]) => k !== 'temprana').map(([, S]) => S);
ok(R.opened >= 20 && Object.keys(R.kinds).length >= 7, `Se abren contenedores reales de todos los tipos (${R.opened} de ${R.spots})`, JSON.stringify(R.kinds));
ok(R.kills > 50 && R.killBags > 0 && R.killToPack === 0, `Las bajas dejan el equipo en el suelo, en bolsas (${R.killBags} de ${R.kills}); nada salta a la mochila`, `a la mochila: ${R.killToPack}`);
ok(R.firstTries != null && R.firstTries <= 4, `La primera mejora llega pronto: a la ${R.firstTries}.ª baja en la Región 1 (como mucho la 4.ª)`);
ok(T && T.gear >= 2 && !R.bad.some((b) => b.startsWith('temprana')), `Etapa temprana: hay equipo básico (${T?.gear || 0} piezas) y nada por encima de raro ni de nivel 2`, R.bad.filter((b) => b.startsWith('temprana')).slice(0, 3).join(' | '));
ok(up.length > 0 && up.some((S) => S.maxTier > (T?.maxTier || 0)) && up.some((S) => S.maxRar > (T?.maxRar ?? -1)), 'Las etapas superiores dan equipo de más nivel y más rareza que la temprana', up.map((S) => `n${S.maxTier}/${NM[S.maxRar]}`).join(' '));
ok(R.bag && R.drawn > 0 && R.picked, `Una bolsa del recorrido se dibuja (${R.drawn} a la vista) y se recoge pasando por encima`);
ok(!R.bad.some((b) => !b.startsWith('temprana')), 'Ningún contenedor ni baja falla', R.bad.filter((b) => !b.startsWith('temprana')).slice(0, 3).join(' | '));
ok(!errors.length, 'Sin errores de JavaScript', errors.slice(0, 3).join(' | '));
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Recorrido real: todo correcto');
await browser.close();
process.exit(fail ? 1 : 0);
