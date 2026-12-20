/* M6B-2 §20–22 — Diario del explorador, catálogo de diagnóstico y equipo de la escuadra (navegador).
   1. Diario: al empezar no revela regiones, criaturas, guardianes ni secretos que no conoces.
   2. Diario: lo que descubres aparece (sector visitado, especie vista, reliquia, guardián, legado).
   3. Catálogo de diagnóstico: cuenta el contenido real y NO cambia la partida (guardado idéntico).
   4. Escuadra: ver su equipo y su bolsa; darle una pieza a su bolsa y recoger UNA pieza; sin duplicados.
   5. Escuadra: la experiencia del Custodio se reparte con los compañeros que pelearon.
   Uso: node tools/test-journal.mjs (servidor en :8010) */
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
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Diario'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.graceTime = -1; });
await new Promise((r) => setTimeout(r, 600));

const A = await page.evaluate(async () => {
  const J = await import('/src/journal.js');
  const g = window.__maze.game, out = {};
  const j0 = J.journalData(g);
  out.r02hidden = j0.regions.find((r) => r.id === 'r02')?.hidden;
  out.creatures0 = j0.creatures.known.length; out.unknown0 = j0.creatures.unknown;
  out.guardians0 = j0.guardians.length; out.legacy0 = j0.legacy.length; out.secrets0 = j0.secrets;
  // el panel: pestaña «Exploración»
  window.__maze.ui.openLore();
  document.querySelector('[data-lore="atlas"]')?.click();
  const html = document.getElementById('loreAtlas')?.innerHTML || '';
  out.tab = !!document.querySelector('[data-lore="atlas"]') && !document.getElementById('loreAtlas').classList.contains('hidden');
  out.noSpoil = !/Custodio|Ruinas Exteriores|Lobo de corteza/.test(html);
  g.resume(); window.__maze.ui.showPanel(null);
  // descubrir cosas
  g.visited.add(3);
  const first = Object.keys(g.wx.state ? (g.wx.state.best = g.wx.state.best || {}) : {}).length;
  g.wx.state.best.lobo = 2;
  const sec = (await import('/src/sectors.js')).regionSectors('r02')[0];
  g.wx.state.disc[sec.id] = 2;
  g.player.mats.vestigio = 1;
  g.legacy.reached = true; g.legacy.read.mural = true;
  const j1 = J.journalData(g);
  out.r02 = j1.regions.find((r) => r.id === 'r02');
  out.s3 = j1.regions.find((r) => r.id === 'r01')?.known.some((s) => s.name === 'Sector 3');
  out.lobo = j1.creatures.known.some((c) => c.id === 'lobo');
  out.frag = j1.relics.known.some((r) => r.id === 'vestigio');
  g.player.mats.vestigio = 0;
  out.fragKept = J.journalData(g).relics.known.some((r) => r.id === 'vestigio');
  out.guard = j1.guardians[0]?.name; out.legacyN = j1.legacy.length;
  void first;
  return out;
});
ok(A.tab, 'La Bitácora tiene la pestaña «Exploración» (diario del explorador)');
ok(A.r02hidden && A.guardians0 === 0 && A.legacy0 === 0 && A.creatures0 === 0, 'Al empezar no revela regiones, criaturas, guardianes ni el legado', `criaturas por conocer ${A.unknown0}`);
ok(A.noSpoil, 'El panel no nombra nada que no conozcas (ni el guardián, ni la región, ni las especies)');
ok(A.s3 && A.r02 && !A.r02.hidden && A.r02.known.length === 1, 'Los sectores visitados aparecen (Región 1 y Ruinas Exteriores)', `${A.r02.name}: ${A.r02.known.map((s) => s.name).join(', ')} · ${A.r02.unknown} sin descubrir`);
ok(A.lobo, 'Una especie vista entra en el diario');
ok(A.frag && A.fragKept, 'Una reliquia se apunta y no se olvida al gastarla');
ok(A.guard === 'Custodio de la Cámara' && A.legacyN >= 4, 'Al llegar a la cámara: el guardián y «El legado de los exploradores»', `${A.legacyN} entradas`);

const B = await page.evaluate(async () => {
  const C = await import('/src/catalog.js');
  const SV = await import('/src/save.js');
  const g = window.__maze.game, out = {};
  const strip = (d) => { delete d.savedAt; return JSON.stringify(d); };
  const before = strip(JSON.parse(JSON.stringify(SV.snapshot(g, 't'))));
  const cat = C.contentCatalog();
  const txt = C.catalogText(cat);
  const after = strip(JSON.parse(JSON.stringify(SV.snapshot(g, 't'))));
  out.same = before === after;
  out.counts = { weapons: cat.weapons.total, playable: cat.weapons.playable, sets: cat.armor.sets, creatures: cat.creatures.total, guardians: cat.guardians.total, regions: cat.regions.playable };
  out.txt = txt.split('\n')[0];
  return out;
});
ok(B.same, 'El catálogo de diagnóstico no cambia nada de la partida (guardado idéntico)');
ok(B.counts.weapons >= 40 && B.counts.weapons <= 76 /* 6B2: 40-60, + armas de clase de la 7B (bastones), + 7 élite de la M11 */ && B.counts.playable === B.counts.weapons && B.counts.sets >= 8 && B.counts.sets <= 12 && B.counts.guardians === 1, 'Cuenta el contenido real', JSON.stringify(B.counts));

const D = await page.evaluate(async () => {
  const INV = await import('/src/inventory.js');
  const g = window.__maze.game, p = g.player, crew = g.crew, out = {};
  // un compañero reclutado, a tu lado
  const cand = crew.candidates()[0];
  const r = crew.recruit(cand.id);
  out.recruit = r.ok;
  const c = r.rec;
  for (let i = 0; i < 4; i++) g.update(1 / 30);
  const m = g.squad.members.find((o) => o.id === c.id);
  if (m) m.place(p.x + 1, p.y, p.floor);
  const G = INV.ensureGear(p);
  const inst = INV.makeInstance(p, 'maza_rebordes', { rar: 'raro', from: 'test' });
  G.bag.push(inst);
  const total = () => G.bag.filter((x) => x.uid === inst.uid).length + c.bag.filter((e) => e.k === 'inst' && e.inst.uid === inst.uid).length + Object.values(c.gear).filter((x) => x && x.uid === inst.uid).length;
  out.t0 = total();
  out.give = crew.giveInst(c.id, inst.uid);
  out.t1 = total(); out.inBag = c.bag.some((e) => e.k === 'inst' && e.inst.uid === inst.uid);
  out.giveAgain = crew.giveInst(c.id, inst.uid);   // ya no la tienes: no se duplica
  out.t2 = total();
  const idx = c.bag.findIndex((e) => e.k === 'inst' && e.inst.uid === inst.uid);
  out.take = crew.takeEntry(c.id, idx);
  out.t3 = total(); out.back = G.bag.some((x) => x.uid === inst.uid);
  out.takeAgain = crew.takeEntry(c.id, idx);
  out.t4 = total();
  // el panel de la escuadra muestra su bolsa con «Coger» y «Guardar en su bolsa»
  out.give2 = crew.giveInst(c.id, inst.uid);
  window.__maze.ui.openCrew?.() ?? window.__maze.ui.squadUi?.openCrew?.();
  const html = document.getElementById('crewBody')?.innerHTML || '';
  out.ui = /data-takeone/.test(html);
  G.bag.push(INV.makeInstance(p, 'estilete', { rar: 'comun', from: 'test' }));
  window.__maze.ui.squadUi?.renderCrew?.();
  document.querySelector(`[data-give="${c.id}"]`)?.click();
  out.uiStore = /data-store/.test(document.getElementById('crewBody')?.innerHTML || '');
  const est = G.bag.find((x) => x.def === 'estilete');
  document.querySelector(`[data-store="${c.id}"][data-uid="${est?.uid}"]`)?.click();
  out.clickStore = !G.bag.some((x) => x.uid === est?.uid) && c.bag.some((e) => e.k === 'inst' && e.inst.uid === est?.uid);
  const iEst = c.bag.findIndex((e) => e.k === 'inst' && e.inst.uid === est?.uid);
  document.querySelector(`[data-takeone="${c.id}"][data-i="${iEst}"]`)?.click();
  out.clickTake = G.bag.some((x) => x.uid === est?.uid) && !c.bag.some((e) => e.k === 'inst' && e.inst.uid === est?.uid);
  g.resume(); window.__maze.ui.showPanel(null);
  // experiencia del Custodio repartida
  const ch = g.world.chamber, BOSS = await import('/src/boss.js');
  p.floor = ch.floor; p.x = ch.center.x - 6; p.y = ch.center.y;
  if (m) m.place(ch.center.x - 5, ch.center.y + 1, ch.floor);
  const b = BOSS.spawnBoss(g, ch);
  g.legacy.reached = true; g.legacy.fight = true; b._brain.wake(1);
  const xp0 = c.xp || 0, pxp0 = g.progress.xp;
  b.dead = true; g.legacy.onBossKill(b);
  out.crewXp = (c.xp || 0) - xp0; out.playerXp = g.progress.xp - pxp0;
  return out;
});
ok(D.recruit, 'Un compañero en la escuadra');
ok(D.give && D.t1 === 1 && D.inBag, 'Le das una pieza para su bolsa (sale de tu reserva, entra en la suya)');
ok(!D.giveAgain && D.t2 === 1, 'Darla otra vez no la duplica');
ok(D.take && D.back && D.t3 === 1, 'Recoges UNA pieza de su bolsa (vuelve a tu reserva)');
ok(!D.takeAgain && D.t4 === 1, 'Recogerla otra vez no la duplica');
ok(D.ui && D.uiStore && D.clickStore && D.clickTake, 'El panel de la escuadra deja coger una pieza suelta y guardar una en su bolsa');
ok(D.crewXp > 0 && D.playerXp > 0, `La experiencia del Custodio se reparte (tú +${D.playerXp}, compañero +${D.crewXp})`);
ok(!errors.length, 'Sin errores de JavaScript', errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Diario, catálogo y escuadra: todo correcto');
process.exit(fail ? 1 : 0);
