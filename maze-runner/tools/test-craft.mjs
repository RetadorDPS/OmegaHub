/* M6B-2 §24–34 — Fabricación, herrería, reparación, mejoras, fusión, flechas y luces (navegador, juego real).
   1. Panel: se abre desde la mochila, cuatro pestañas, recetas con lo que falta.
   2. Sin materiales no se puede; con ellos, se fabrica y se cobra exactamente una vez.
   3. Idempotencia: repetir la misma operación (mismo id) no duplica ni cobra dos veces.
   4. Estaciones: lejos de una hoguera/forja, lo del banco y la forja no se puede; en el Área, sí.
   5. Objetos fabricados: piedra de afilar y remiendos reparan; el cepo se arma y atrapa; la antorcha se clava y alumbra.
   6. Flechas nuevas: reforzada (empuja, apenas se rompe) y luminosa (deja una luz que asusta poco).
   7. Luces: farol reforzado seleccionable; lentes y celdas cambian alcance y gasto.
   8. Mejoras +1…+N: suben el daño/protección dentro de los topes; máximo por rareza.
   9. Fusión: exige confirmación, crea la pieza nueva antes de consumir las dos, no duplica.
  10. Reparación en forja; lo forjado respeta el techo de rareza de la dificultad.
  11. Guardar y cargar conserva lo fabricado (munición, mejoras, luces, cepos).
  12. Yunques visibles en el mundo y en suelo libre; diagnóstico ampliado; migración de bengalas antiguas.
   Uso: node tools/test-craft.mjs (servidor en :8010) */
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
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Herrero'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.graceTime = -1; });
await new Promise((r) => setTimeout(r, 600));

// ---------------------------------------------------------------- 1–4
const A = await page.evaluate(async () => {
  const C = await import('/src/crafting.js');
  const { RECIPES } = await import('/src/data/recipes.js');
  const g = window.__maze.game, ui = window.__maze.ui, p = g.player, out = {};
  // 1. panel desde la mochila
  ui.openBag();
  document.getElementById('btnCraft').click();
  out.panel = !document.getElementById('panelCraft').classList.contains('hidden');
  out.tabs = document.querySelectorAll('#craftTabs [data-ctab]').length;
  out.rows = document.querySelectorAll('#craftBody .craft-list li').length;
  out.missShown = /falta/.test(document.getElementById('craftBody').innerHTML);
  for (const t of ['repair', 'upgrade', 'fusion', 'make']) { document.querySelector(`#craftTabs [data-ctab="${t}"]`).click(); out['tab_' + t] = document.getElementById('craftBody').innerHTML.length > 20; }
  // 2. sin materiales
  for (const k of Object.keys(p.mats)) p.mats[k] = 0;
  const a0 = p.arrows;
  out.noMats = C.craft(g, 'r_flechas').ok === false && p.arrows === a0;
  // con materiales
  p.mats.madera = 3; p.mats.chatarra = 3;
  const r1 = C.craft(g, 'r_flechas', 'op-test-1');
  out.made = r1.ok && p.arrows === Math.min(99, a0 + 5) && p.mats.madera === 2 && p.mats.chatarra === 2;
  // 3. la misma operación otra vez: ni entrega ni cobra
  const r2 = C.craft(g, 'r_flechas', 'op-test-1');
  out.dup = r2.ok === false && r2.dup === true && p.arrows === Math.min(99, a0 + 5) && p.mats.madera === 2;
  // 4. estaciones: fuera del Área y lejos de una hoguera
  const all = new Set(); for (const r of RECIPES) { for (const k of Object.keys(r.mats || {})) all.add(k); }
  for (const k of all) p.mats[k] = 60;
  p.coins = 9999; p.level = 12;
  out.stHere = C.stationsHere(g);
  // una celda del laberinto lejos de todo
  const W = await import('/src/world.js');
  const w = g.world; let far = null;
  for (let ly = 2; ly < w.lh - 2 && !far; ly += 3) for (let lx = 2; lx < w.lw - 2 && !far; lx += 3) {
    const x = lx * W.DIL + W.DIL / 2, y = ly * W.DIL + W.DIL / 2;
    if (w.regionAt(0, x, y) > 0 && w.regionAt(0, x, y) < 9 && !w.circleBlocked(0, x, y, 0.4) && !g.pk?.fireNear?.({ x, y, floor: 0 }, 8)) far = { x, y };
  }
  const home = { x: p.x, y: p.y };
  p.x = far.x; p.y = far.y;
  const st = C.stationsHere(g);
  out.farSt = { banco: !!st.banco, forja: !!st.forja };
  out.farBench = C.craft(g, 'r_cepo').ok === false;
  out.farForge = C.craft(g, 'f_hacha_hueso').ok === false;
  out.farPortable = C.craft(g, 'r_afilador').ok === true;
  p.x = home.x; p.y = home.y;
  const st2 = C.stationsHere(g);
  out.areaSt = { banco: !!st2.banco, forja: !!st2.forja };
  return out;
});
ok(A.panel && A.tabs === 4 && A.rows > 10 && A.tab_repair && A.tab_upgrade && A.tab_fusion, '1 panel de fabricación: se abre desde la mochila, 4 pestañas, recetas', `${A.rows} recetas · ${JSON.stringify({ p: A.panel, t: A.tabs, r: A.tab_repair, u: A.tab_upgrade, f: A.tab_fusion })}`);
ok(A.missShown, '1 las recetas dicen lo que falta');
ok(A.noMats && A.made, '2 sin materiales no se fabrica; con ellos se entrega y se cobra una vez');
ok(A.dup, '3 la misma operación repetida no duplica ni cobra dos veces');
ok(!A.farSt.banco && !A.farSt.forja && A.farBench && A.farForge && A.farPortable, '4 lejos de hoguera y forja: solo lo portátil', JSON.stringify(A.farSt));
ok(A.areaSt.banco && A.areaSt.forja, '4 en el Área hay banco y forja', JSON.stringify(A.areaSt));

// ---------------------------------------------------------------- 5–7
const B = await page.evaluate(async () => {
  const C = await import('/src/crafting.js');
  const { ensureGear, makeInstance, give } = await import('/src/inventory.js');
  const { lampDef } = await import('/src/lightsources.js');
  const g = window.__maze.game, p = g.player, out = {}, G = ensureGear(p);
  // espacio en la mochila (con la mochila grande, como en una partida avanzada)
  p.hasBackpack = true; p.inv.length = 0;
  for (const id of ['r_afilador', 'r_remiendos', 'r_cepo', 'r_antorcha']) { const r = C.craft(g, id); out['mk_' + id] = r.ok; if (!r.ok) out.why = (out.why || '') + id + ':' + r.msg + ' '; }
  out.inv = p.inv.map((s) => s.type).sort().join(',');
  // 5a. piedra de afilar: el arma en la mano recupera durabilidad
  const blade = G.on.blade || (() => { const i = makeInstance(p, 'espada_machete_area', { rar: 'comun' }); give(g, i); return i; })();
  if (!G.on.blade) { G.on.blade = blade; G.bag = G.bag.filter((x) => x !== blade); p.bladeId = blade.def; }
  p.weapon = 'machete'; blade.dur = Math.round(blade.durMax * 0.3);
  const d0 = blade.dur;
  out.sharpen = g.useItem('kit_afilar') && blade.dur > d0;
  out.sharpenGone = !p.inv.some((s) => s.type === 'kit_afilar');
  // 5b. cepo: se arma y atrapa a la primera criatura que lo pisa
  out.cepoUse = g.useItem('cepo');
  const sn = g.snares.list[0];
  out.armed = !!sn?.armed && g.snares.armedCount() === 1;
  const gr = g.grievers.find((x) => !x.dead && !x.bossId && !x.stone && x.floor === 0);
  if (gr && sn) {
    gr.active = true; gr.dormant = false; gr.x = sn.x; gr.y = sn.y; gr.hp = Math.max(gr.hp, 400); gr.maxHp = Math.max(gr.maxHp || 0, 400);
    const hp0 = gr.hp;
    g.snares.update(0.05);
    out.trapped = !sn.armed && gr.slowT > 0 && gr.hp < hp0;
  }
  // 5c. antorcha: se clava y es una luz del mundo que asusta
  const nf = g.flares.length;
  out.torch = g.useItem('antorcha') && g.flares.length === nf + 1 && g.flares[g.flares.length - 1].kind === 'antorcha';
  const tf = g.flares.find((f) => f.kind === 'antorcha');
  out.torchLife = tf?.life; out.torchRepel = tf?.repel;
  // 6. flechas nuevas
  out.reforzada = C.craft(g, 'r_flecha_reforzada').ok && (p.ammo.flecha_reforzada | 0) === 4;
  p.arrows = Math.max(p.arrows, 6);
  out.luminosa = C.craft(g, 'c_flecha_luminosa').ok && (p.ammo.flecha_luminosa | 0) === 3;
  const { ARROWS } = await import('/src/gearstats.js');
  out.arrowData = ARROWS.flecha_reforzada?.stats.effect === 'empuje' && ARROWS.flecha_reforzada.stats.breakChance < 0.2 && ARROWS.flecha_luminosa?.stats.effect === 'luz';
  const nf2 = g.flares.length;
  g.combat.arrowEffect({ type: 'flecha_luminosa', x: p.x + 3, y: p.y, vx: 0, vy: 0, h: 1, floor: p.floor }, null);
  const lf = g.flares[g.flares.length - 1];
  out.lumFlare = g.flares.length === nf2 + 1 && lf.kind === 'luz' && lf.life === 45 && lf.repel < 0.5;
  // la flecha reforzada empuja más que la común
  const g2 = g.grievers.find((x) => !x.dead && !x.bossId && x !== gr && x.floor === 0);
  out.cycleHas = (await import('/src/gearstats.js')).ARROW_ORDER.includes('flecha_luminosa');
  // 7. luces: farol reforzado (forja) y mejoras de la linterna
  out.farolR = C.craft(g, 'l_farol_reforzado').ok && p.lampId === 'farol_reforzado' && lampDef(p).range > 9;
  out.lens = C.craft(g, 'u_lente').ok && (p.upgrades.lens | 0) === 1;
  p.mats.ambar = 5; ensureGear(p).seenMats = { ...(ensureGear(p).seenMats || {}), ambar: true };
  out.cell = C.craft(g, 'u_pila').ok && (p.upgrades.cell | 0) === 1;
  // gasto de la linterna con una celda (antes 0,85 por segundo)
  p.flashOn = true; p.battery = 100; const b0 = p.battery;
  const fl0 = p.floor; p.floor = 0;
  p.update(1, g.input, g);
  out.drain = +(b0 - p.battery).toFixed(3);
  p.flashOn = false; p.floor = fl0;
  // el panel de la mochila deja elegir farol
  window.__maze.ui.renderBag();
  out.lampBtns = document.querySelectorAll('#bagLights [data-lamp]').length;
  document.querySelector('#bagLights [data-lamp="farol"]')?.click();
  out.lampSel = p.lampId === 'farol';
  void g2;
  return out;
});
ok(B.mk_r_afilador && B.mk_r_remiendos && B.mk_r_cepo && B.mk_r_antorcha, '5 se fabrican piedra de afilar, remiendos, cepo y antorcha', B.inv + (B.why ? ' · ' + B.why : ''));
ok(B.sharpen && B.sharpenGone, '5 la piedra de afilar repara el arma en la mano y se gasta');
ok(B.cepoUse && B.armed && B.trapped, '5 el cepo se arma y atrapa a la criatura que lo pisa (daño y frenado)');
ok(B.torch && B.torchLife >= 200 && B.torchRepel > 0.3, '5 la antorcha se clava: luz del mundo que dura y asusta', `vida ${B.torchLife} · miedo ${B.torchRepel}`);
ok(B.reforzada && B.luminosa && B.arrowData && B.cycleHas, '6 flechas reforzadas y luminosas fabricadas y en el ciclo del arco');
ok(B.lumFlare, '6 la flecha luminosa deja una luz verdosa de 45 s que asusta poco');
ok(B.farolR, '7 el farol reforzado se forja y se lleva (más alcance)');
ok(B.lens && B.cell && Math.abs(B.drain - 0.85 * 0.8) < 0.02, '7 lente y celda: la linterna gasta un 20 % menos con una celda', `gasto ${B.drain}/s`);
ok(B.lampBtns >= 2 && B.lampSel, '7 la mochila deja elegir el farol', `${B.lampBtns} faroles`);

// ---------------------------------------------------------------- 8–10
const D = await page.evaluate(async () => {
  const C = await import('/src/crafting.js');
  const { ensureGear, makeInstance, give } = await import('/src/inventory.js');
  const { weaponStats, pieceReduction, CAPS } = await import('/src/gearcalc.js');
  const { UPGRADE } = await import('/src/data/recipes.js');
  const g = window.__maze.game, p = g.player, out = {}, G = ensureGear(p);
  for (const k of [...Object.keys(p.mats), 'hierro', 'chatarra', 'acero', 'vestigio', 'filo', 'placa', 'cuero', 'hueso', 'madera']) p.mats[k] = 80;
  p.coins = 99999;
  // 8. mejoras
  const blade = G.on.blade;
  blade.rar = 'raro'; blade.upg = 0; blade.dur = blade.durMax;
  const dm0 = weaponStats(p, 'blade').dmg;
  const u1 = C.upgrade(g, blade.uid, 'upg-a');
  const dm1 = weaponStats(p, 'blade').dmg;
  out.upg1 = u1.ok && blade.upg === 1 && dm1 > dm0;
  out.upgDup = C.upgrade(g, blade.uid, 'upg-a').dup === true && blade.upg === 1;
  C.upgrade(g, blade.uid); C.upgrade(g, blade.uid);
  out.upgN = blade.upg;
  out.upgMax = blade.upg === UPGRADE.max.raro && C.upgrade(g, blade.uid).ok === false;
  out.dmgCap = weaponStats(p, 'blade').dmg <= CAPS.dmg * 2.5;
  out.dmgRatio = +(weaponStats(p, 'blade').dmg / dm0).toFixed(3);
  // armadura
  const helm = makeInstance(p, 'casco_cuero', { rar: 'poco_comun' });
  if (helm) { give(g, helm); }
  const hi = G.bag.find((x) => x.def === 'casco_cuero') || (G.on.head?.def === 'casco_cuero' ? G.on.head : null) || helm;
  if (hi && G.on.head !== hi) { G.on.head = hi; G.bag = G.bag.filter((x) => x !== hi); }
  if (hi) { p.armor.head = hi.def; g.syncGear?.(); }
  const r0 = pieceReduction(p, 'head');
  const ua = hi ? C.upgrade(g, hi.uid) : { ok: false, msg: 'sin casco' };
  out.armorWhy = `${ua.msg} · r0 ${r0.toFixed(3)} · r1 ${pieceReduction(p, 'head').toFixed(3)} · ${hi?.def}`;
  out.armorUp = ua.ok && pieceReduction(p, 'head') > r0;
  // 9. fusión
  const mk = () => { const i = makeInstance(p, 'hacha_area', { rar: 'comun' }); give(g, i); return i; };
  const a = mk(), b = mk();
  const nBag = G.bag.length;
  out.noConfirm = C.fuse(g, a.uid, b.uid, false).ok === false && G.bag.includes(a) && G.bag.includes(b);
  const fr = C.fuse(g, a.uid, b.uid, true, 'fus-1');
  out.fused = fr.ok && fr.inst.rar === 'poco_comun' && !G.bag.includes(a) && !G.bag.includes(b) && G.bag.length === nBag - 1;
  out.fuseDup = C.fuse(g, a.uid, b.uid, true, 'fus-1').ok === false && G.bag.length === nBag - 1;
  // las únicas no se funden
  const u = makeInstance(p, 'quiebramuros', { rar: 'legendario' }), u2 = makeInstance(p, 'quiebramuros', { rar: 'legendario' });
  if (u && u2) { give(g, u); give(g, u2); out.noUnique = C.fusionQuote(g, u.uid, u2.uid).ok === false; } else out.noUnique = true;
  // 10. reparación en la forja (Área): entera
  blade.dur = Math.round(blade.durMax * 0.2);
  const rp = C.repair(g, blade.uid);
  out.repair = rp.ok && blade.dur === blade.durMax;
  // techo de rareza: en Fácil lo forjado no pasa de épico (aquí: no supera maxRarFor)
  const { maxRarFor } = await import('/src/loot.js');
  const { RARITY_ORDER } = await import('/src/data/items.js');
  const n0 = G.bag.length;
  const fh = C.craft(g, 'f_hacha_hueso');
  const made = G.bag.slice(n0);
  out.forged = fh.ok && made.length === 1;
  out.cap = made.every((i) => RARITY_ORDER.indexOf(i.rar) <= RARITY_ORDER.indexOf(maxRarFor(g)));
  return out;
});
ok(D.upg1 && D.upgDup, '8 una mejora sube el daño y no se repite con la misma operación', `×${D.dmgRatio} tras +3`);
ok(D.upgMax && D.dmgCap, '8 máximo por rareza (raro +3) y dentro de los topes', `+${D.upgN}`);
ok(D.armorUp, '8 mejorar una pieza de armadura sube su protección', D.armorWhy);
ok(D.noConfirm && D.fused && D.fuseDup, '9 la fusión exige confirmación, da la rareza siguiente y no duplica');
ok(D.noUnique, '9 las únicas no se funden');
ok(D.repair, '10 la forja del Área repara entera');
ok(D.forged && D.cap, '10 lo forjado respeta el techo de rareza de la dificultad');

// ---------------------------------------------------------------- 11 guardar y cargar
const E = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const before = { ref: p.ammo.flecha_reforzada | 0, lum: p.ammo.flecha_luminosa | 0, lens: p.upgrades.lens | 0, cell: p.upgrades.cell | 0, lights: (p.lights || []).join(','), snares: g.snares.list.length, upg: p.gear.on.blade?.upg | 0 };
  g.snares.place();
  before.snares = g.snares.list.length;
  g.saveNow();
  const S = await import('/src/save.js');
  const d = S.loadRunData();
  return { before, has: !!d, snap: d ? { ref: d.player?.ammo?.flecha_reforzada | 0, lum: d.player?.ammo?.flecha_luminosa | 0, lens: d.player?.upgrades?.lens | 0, cell: d.player?.upgrades?.cell | 0, lights: (d.player?.lights || []).join(','), snares: (d.snares || []).length, upg: d.player?.gear?.on?.blade?.upg | 0 } : null };
});
ok(E.has && JSON.stringify(E.before) === JSON.stringify(E.snap), '11 el guardado conserva munición, mejoras, luces, cepos y +N', JSON.stringify(E.snap));

// ---------------------------------------------------------------- 12 yunques, diagnóstico y migración de bengalas
const F = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, ui = window.__maze.ui;
  const C = await import('/src/crafting.js');
  const list = C.anvils(g);
  const out = { nAnvils: list.length, blockedAnvils: list.filter((q) => g.world.circleBlocked(q.floor, q.x, q.y, 0.5)).map((q) => q.id) };
  const a = list[0];
  if (a) {
    p.floor = a.floor; p.x = a.x + 1.4; p.y = a.y + 0.6;
    for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
    const m = g.renderer?.snareView?.anvils?.get(a.id);
    out.anvilMesh = !!m && m.visible && Math.abs(m.position.x - a.x) < 0.01;
    out.forjaHere = C.stationsHere(g).forja?.kind === 'yunque';
    out.dbg = { a, p: [p.x, p.y, p.floor], st: g.state, sv: !!g.renderer?.snareView, keys: [...(g.renderer?.snareView?.anvils?.keys() || [])], fin: [p.x, p.y].every(Number.isFinite) };
  }
  // diagnóstico ampliado
  const d = ui.diag; d.toggle(true);
  d.setMark();
  g.events.emit('snare.trigger', { test: 1 });
  for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
  g.events.emit('loot.test', {});
  const rep = d.report();
  out.rep = { compas: /compañeros: \d+ contigo/.test(rep), luces: /luces dinámicas: \d+ de \d+/.test(rep), cepos: /cepos: \d+ armados/.test(rep), cmp: /Antes\/después \(marca/.test(rep), ev: /loot\.test/.test(rep) };
  out.panel = /luces \d+\/\d+/.test(document.getElementById('diagTxt')?.textContent || '');
  d.toggle(false);
  // una bengala de alijo de una versión anterior (en la mochila) pasa al contador al cargar
  const S = await import('/src/save.js');
  g.saveNow();
  const data = S.loadRunData();
  data.player.inv = [...(data.player.inv || []), { type: 'flare', n: 3 }];
  data.player.flares = 6;
  S.restoreRun(g, data);
  out.mig = { flares: p.flares, inBag: (g.player.inv || []).some((s) => s.type === 'flare') };
  return out;
});
ok(F.nAnvils >= 1 && F.anvilMesh && F.forjaHere, '12 el yunque se ve en el mundo y es una forja', JSON.stringify(F.dbg));
ok(!F.blockedAnvils.length, '12 todos los yunques están en suelo libre (no dentro de un muro)', `${F.nAnvils} yunques · ${F.blockedAnvils.join(',')}`);
ok(F.panel && Object.values(F.rep).every(Boolean), '12 el diagnóstico muestra compañeros, luces, cepos, eventos y antes/después', JSON.stringify(F.rep));
ok(F.mig.flares === 8 && !F.mig.inBag, '12 una bengala antigua en la mochila pasa al contador (máx. 8)', JSON.stringify(F.mig));

ok(!errors.length, 'sin errores de JavaScript', errors.slice(0, 3).join(' | '));
console.log(fail ? `\n❌ ${fail} fallos` : '\n✅ Todo correcto');
await browser.close();
process.exit(fail ? 1 : 0);
