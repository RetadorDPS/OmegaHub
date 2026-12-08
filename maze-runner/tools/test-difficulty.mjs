/* Fase 2 · Entrega 2: las 10 pruebas obligatorias del sistema de
   dificultad, muerte, progresión y recompensas, sobre el JUEGO REAL
   (Chrome sin cabeza + el mismo index.html que se publica).
   Uso: node tools/test-difficulty.mjs   (servidor en :8010)
   La prueba 5 consulta además el servidor REAL (Supabase) desde Node,
   como cliente independiente, con la llave del dispositivo de la prueba. */
import puppeteer from 'puppeteer-core';
import { COOP_BACKEND as B } from '../src/config.js';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.setViewport({ width: 1000, height: 460 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mazerunner.')) localStorage.removeItem(k); });

let ok = 0, bad = 0;
const check = (c, m, d = '') => { console.log(`  ${c ? '✓' : '✗'} ${m}${c || !d ? '' : '  → ' + d}`); c ? ok++ : bad++; };
const DIFFS = ['facil', 'normal', 'dificil', 'pesadilla'];

// arranca una partida programáticamente (misma semilla → mismo mundo)
await page.evaluate(() => {
  window.__t = {
    async start(difficulty, seed = 4242, slot = 1) {
      const { game: g } = window.__maze;
      const S = await import('/src/save.js');
      S.setActiveSlot(slot); S.clearRun();
      if (g.state === 'play' || g.state === 'paused' || g.state === 'dead') g.state = 'menu';
      await g.startRun({ name: 'Prueba', seedMode: 'manual', seed, difficulty, sound: false });
      g.skipIntro?.(true);
      return g.difficulty;
    },
    fill(g) {
      const p = g.player;
      p.coins = 100; p.inv = [{ type: 'medkit', n: 4 }, { type: 'food', n: 4 }];
      p.mats.hierro = 4; p.mats.cuero = 4; p.arrows = 10; p.flares = 2;
      if (!p.weapons.includes('machete')) p.weapons.push('machete');
      p.bladeId = p.bladeId || 'espada_machete_area';
    },
  };
});

/* ------------------------------------------------------------------ 1 */
console.log('1) Selección de las cuatro dificultades');
for (const id of DIFFS) {
  const r = await page.evaluate((id) => {
    const { ui } = window.__maze;
    document.querySelector(`#diffChips .dchip[data-diff="${id}"]`).click();
    const on = document.querySelector('#diffChips .dchip.on')?.dataset.diff;
    const html = document.getElementById('diffDesc').innerHTML;
    return { on, ui: ui.difficulty, perma: html.includes('UNA SOLA VIDA'), dlines: (html.match(/dd-d/g) || []).length, risk: (html.match(/●/g) || []).length };
  }, id);
  const wantRisk = DIFFS.indexOf(id) + 1;
  check(r.on === id && r.ui === id && r.risk === wantRisk && r.dlines > 0 && r.perma === (id === 'pesadilla'),
    `${id}: chip activo, ficha con riesgo ${wantRisk}/4, penalizaciones por morir${id === 'pesadilla' ? ' y «UNA SOLA VIDA»' : ''}`, JSON.stringify(r));
}
// Pesadilla: aviso antes de crear el corredor (cancelar no crea nada; aceptar sí)
await page.evaluate(() => { window.__maze.ui.openNew(); document.querySelector('#diffChips .dchip[data-diff="pesadilla"]').click(); document.getElementById('btnStart').click(); });
await page.waitForFunction(() => !document.getElementById('confirm').classList.contains('hidden'), { timeout: 5000 });
const warn = await page.evaluate(() => document.getElementById('cfTitle').textContent + ' | ' + document.getElementById('cfMsg').textContent);
check(/PESADILLA/.test(warn) && /PARA SIEMPRE/.test(warn), 'Pesadilla muestra la advertencia antes de crear el corredor', warn);
await page.evaluate(() => document.getElementById('cfNo').click());
await new Promise((r) => setTimeout(r, 300));
check(await page.evaluate(() => window.__maze.game.state !== 'play'), 'Cancelar la advertencia no crea la partida');
await page.evaluate(() => document.getElementById('btnStart').click());
await page.waitForFunction(() => !document.getElementById('confirm').classList.contains('hidden'), { timeout: 5000 });
await page.evaluate(() => document.getElementById('cfYes').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
check(await page.evaluate(() => window.__maze.game.difficulty === 'pesadilla'), 'Aceptar crea el corredor en Pesadilla');

/* ------------------------------------------------------------------ 2 */
console.log('2) Cada dificultad aplica sus propias estadísticas');
const stats = {};
for (const id of DIFFS) {
  stats[id] = await page.evaluate(async (id) => {
    await window.__t.start(id);
    const g = window.__maze.game, p = g.player;
    const { xpForLevel } = await import('/src/rpg.js');
    const gs = g.grievers.filter((x) => !x.elite);
    const hp = gs.map((x) => x.maxHp).sort((a, b) => a - b);
    return { maxHealth: p.maxHealth, maxStamina: p.maxStamina, dmg: p.lvlDmg, regen: p.lvlRegen, stamRegen: p.dMods.staminaRegen, armor: p.dMods.armor,
      xp2: xpForLevel(2), defMul: gs[0]?.defMul, aggr: gs[0]?.aggr, resil: gs[0]?.resil, medHp: hp[hp.length >> 1], n: gs.length,
      speedK: g.diffK.speed, maxAtk: g.diffK.enemy.maxAttackers, coinsK: g.diffK.progression.coins };
  }, id);
}
const T = await page.evaluate(async () => (await import('/src/data/difficulty.js')).DIFFICULTY_TABLE);
const N = stats.normal;
for (const id of DIFFS) {
  const s = stats[id], D = T[id];
  const near = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.02);
  check(near(s.maxHealth, N.maxHealth * D.player.maxHealth) && near(s.regen, N.regen * D.player.healthRegen) && s.stamRegen === D.player.staminaRegen && s.armor === D.player.armor,
    `${id}: jugador (vida ${s.maxHealth}, regeneración ${s.regen.toFixed?.(2)}, aguante ×${s.stamRegen}, armadura ×${s.armor})`, JSON.stringify(s));
  check(s.defMul === D.enemy.defense && s.aggr === D.enemy.aggression && s.resil === D.enemy.resilience && s.speedK === D.enemy.speed && s.maxAtk === D.enemy.maxAttackers,
    `${id}: Grievers (defensa ×${s.defMul}, agresividad ×${s.aggr}, resistencia ×${s.resil}, velocidad ×${s.speedK}, máx. ${s.maxAtk} a la vez)`, JSON.stringify(s));
  check(near(s.xp2, N.xp2 * D.progression.xpCurve), `${id}: experiencia para nivel 2 = ${s.xp2} (curva ×${D.progression.xpCurve})`, `${s.xp2} vs ${N.xp2}`);
}
check(stats.facil.medHp < stats.normal.medHp && stats.normal.medHp < stats.dificil.medHp && stats.dificil.medHp < stats.pesadilla.medHp,
  'Vida de los Grievers creciente (misma semilla): ' + DIFFS.map((d) => `${d} ${stats[d].medHp}`).join(' < '));
check(stats.normal.maxHealth === stats.pesadilla.maxHealth && stats.normal.dmg === stats.pesadilla.dmg,
  'Pesadilla no infla al jugador: misma vida y daño base que Normal');

/* ------------------------------------------------------------------ 3 */
console.log('3) Penalizaciones por morir');
const deaths = {};
for (const id of ['facil', 'normal', 'dificil']) {
  deaths[id] = await page.evaluate(async (id) => {
    await window.__t.start(id);
    const g = window.__maze.game, p = g.player;
    const { xpForLevel, applyLevel } = await import('/src/rpg.js');
    window.__t.fill(g);
    g.progress.xp = xpForLevel(4) + 10; applyLevel(p, 4);   // recién subido a nivel 4
    const lvl0 = p.level, x0 = p.x, y0 = p.y;
    p.health = 0; g.die();
    const r = g.lastDeath;
    const pack = g.items.find((it) => it.type === 'lostpack' && !it.taken);
    return { state: g.state, coins: p.coins, medkit: p.inv.find((s) => s.type === 'medkit')?.n || 0, hierro: p.mats.hierro, arrows: p.arrows,
      lvl0, lvl: p.level, injury: !!p.injury, pack: !!pack, packAt: pack ? Math.hypot(pack.x - x0, pack.y - y0) < 0.01 : false,
      health: Math.round(p.health), maxHealth: p.maxHealth, lost: r.lost, canRevive: !r.permadeath };
  }, id);
}
const F = deaths.facil, Nn = deaths.normal, Dd = deaths.dificil;
check(F.coins === 90 && F.medkit >= 3 && F.hierro === 4 && F.lvl === F.lvl0 && !F.injury && !F.pack, `Fácil: pierde poco (100→${F.coins} piezas, botiquines ${F.medkit}/4), conserva materiales y nivel`, JSON.stringify(F));
check(Nn.coins === 50 && Nn.medkit < 4 && Nn.hierro < 4 && Nn.lvl === Nn.lvl0 && !Nn.injury, `Normal: pierde más (100→${Nn.coins} piezas, botiquines ${Nn.medkit}/4, hierro ${Nn.hierro}/4) y conserva el nivel`, JSON.stringify(Nn));
check(Dd.coins === 25 && Dd.medkit === 0 && Dd.hierro === 0 && Dd.arrows === 0 && Dd.pack && Dd.packAt, `Difícil: 100→${Dd.coins} piezas y la mochila entera se queda donde cayó`, JSON.stringify(Dd));
check(Dd.lvl < Dd.lvl0 && Dd.lvl >= Dd.lvl0 - 1 && Dd.injury, `Difícil: baja como mucho 1 nivel (${Dd.lvl0}→${Dd.lvl}) y queda convaleciente`, JSON.stringify(Dd));
check([F, Nn, Dd].every((d) => d.canRevive && d.health > 0 && d.health < d.maxHealth), 'Fácil/Normal/Difícil: reaparece en el Área con parte de la vida');
check(F.health > Nn.health && Nn.health > Dd.health, `Vida al reaparecer: Fácil ${F.health} > Normal ${Nn.health} > Difícil ${Dd.health}`);
const quit = await page.evaluate(async () => {
  // muerte NO parcial: cerrar en la pantalla de muerte (sin pulsar «Revivir») no evita las pérdidas
  await window.__t.start('normal', 777, 2);
  const g = window.__maze.game, S = await import('/src/save.js');
  window.__t.fill(g); g.saveNow();
  g.player.health = 0; g.die();
  const d = S.loadSlot(2);   // lo que hay en disco justo después de morir
  return { coins: d.player.coins, seq: d.saveSeq, dead: g.state };
});
check(quit.coins === 50 && quit.dead === 'dead', 'La muerte queda guardada al instante: cerrar en la pantalla de muerte no evita las pérdidas', JSON.stringify(quit));

/* ------------------------------------------------------------------ 4 */
console.log('4) Las partidas guardadas conservan su dificultad');
for (const id of DIFFS) {
  const r = await page.evaluate(async (id) => {
    await window.__t.start(id, 999, 3);
    const g = window.__maze.game, S = await import('/src/save.js'), I = await import('/src/integrity.js');
    g.player.coins = 33; g.saveNow();
    const d = S.loadSlot(3);
    const lockOk = d.lock === I.diffLock(d.runId, d.difficulty, d.runCreated);
    // cargar de verdad con «Continuar»
    g.state = 'menu'; S.setActiveSlot(3);
    await window.__maze.ui.continueRun();
    await new Promise((r) => setTimeout(r, 300));
    // manipular la dificultad en el guardado → no se carga
    const t = { ...d, difficulty: id === 'facil' ? 'normal' : 'facil' };
    const tam = I.checkLocal(t, []);
    return { diff: d.difficulty, lockOk, loaded: g.difficulty, coins: g.player.coins, runId: g.runId === d.runId, tam: tam.reason };
  }, id);
  check(r.diff === id && r.lockOk && r.loaded === id && r.coins === 33 && r.runId, `${id}: se guarda, se carga con la misma dificultad e identidad`, JSON.stringify(r));
  check(r.tam === 'tampered', `${id}: editar la dificultad en el guardado impide cargarlo`, JSON.stringify(r));
}
const legacy = await page.evaluate(async () => {
  // partida anterior a la E2 (sin runId ni huella): se carga y recibe identidad
  const S = await import('/src/save.js'), g = window.__maze.game;
  await window.__t.start('dificil', 31, 1); g.saveNow();
  const d = S.loadSlot(1); delete d.runId; delete d.lock; delete d.runCreated; delete d.saveSeq;
  if (d.game) { delete d.game.runId; delete d.game.runCreated; delete d.game.saveSeq; }
  localStorage.setItem('mazerunner.slot.1', JSON.stringify(d)); localStorage.removeItem('mazerunner.slot.1.prev');
  g.state = 'menu'; S.setActiveSlot(1);
  await window.__maze.ui.continueRun();
  await new Promise((r) => setTimeout(r, 300));
  g.saveNow();
  const d2 = S.loadSlot(1);
  return { state: g.state, diff: g.difficulty, uuid: /^[0-9a-f-]{36}$/.test(d2.runId || ''), lock: !!d2.lock };
});
check(legacy.state === 'play' && legacy.diff === 'dificil' && legacy.uuid && legacy.lock, 'Una partida guardada antes de esta entrega se sigue cargando (migración sin pérdida)', JSON.stringify(legacy));

/* ------------------------------------------------------------------ 5 */
console.log('5) Pesadilla registra la muerte permanente');
const pd = await page.evaluate(async () => {
  await window.__t.start('pesadilla', 5150, 2);
  const g = window.__maze.game, S = await import('/src/save.js'), I = await import('/src/integrity.js');
  // dar tiempo al registro en el servidor
  for (let i = 0; i < 40 && !g._srv; i++) await new Promise((r) => setTimeout(r, 100));
  g.player.coins = 50; g.saveNow();
  window.__t.copy = localStorage.getItem('mazerunner.slot.2');   // copia hecha ANTES de morir
  // Último aliento: el primer golpe mortal del día deja 1 de vida
  g.player.health = 5; g.damagePlayer(500);
  const lb = { hp: g.player.health, grace: g.player.graceT > 0, state: g.state };
  g.player.graceT = 0; g.damagePlayer(500);
  g.update?.(0.016);
  if (g.state !== 'dead') g.die();
  for (let i = 0; i < 40 && I.graveyard().some((e) => e.pending); i++) await new Promise((r) => setTimeout(r, 100));
  const e = I.graveyard().find((x) => x.runId === g.runId);
  const { coopKey } = await import('/src/coopnet.js');
  return { lb, state: g.state, tomb: !!S.readTomb(2), load: !!S.loadSlot(2), buried: !!e, pending: e?.pending, runId: g.runId, key: coopKey(), srv: g._srv, end: document.getElementById('endTitle').textContent, revive: !document.getElementById('reviveBox').classList.contains('hidden') };
});
check(pd.lb.hp === 1 && pd.lb.grace && pd.lb.state === 'play', 'Último aliento: el primer golpe mortal del día deja 1 de vida e invulnerabilidad breve', JSON.stringify(pd.lb));
check(pd.state === 'dead' && pd.tomb && !pd.load && pd.buried, 'Al morir: cementerio local + lápida en la ranura (la partida ya no se puede cargar)', JSON.stringify({ ...pd, key: '…' }));
check(/PARA SIEMPRE/.test(pd.end) && !pd.revive, 'Pantalla de muerte: «HAS CAÍDO PARA SIEMPRE» y sin botón de revivir', pd.end);
// servidor REAL, consultado desde Node (cliente independiente del navegador)
let srv = null;
try {
  const res = await fetch(`${B.url}/rest/v1/rpc/mr_run_register`, { method: 'POST', headers: { apikey: B.key, Authorization: `Bearer ${B.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_key: pd.key, p_run: pd.runId, p_diff: 'pesadilla', p_seed: '5150', p_seq: 999 }) });
  srv = await res.json();
} catch (e) { srv = { error: String(e) }; }
check(pd.pending === false && srv?.status === 'dead' && srv?.difficulty === 'pesadilla', 'El servidor (Supabase) registra la muerte y no la deshace al volver a registrar', JSON.stringify(srv));

/* ------------------------------------------------------------------ 6 */
console.log('6) No se puede recuperar un corredor muerto por el flujo normal');
const rec = await page.evaluate(async () => {
  const S = await import('/src/save.js'), I = await import('/src/integrity.js'), { ui, game: g } = window.__maze;
  const out = {};
  out.revive = g.revive();
  ui.refreshContinue();
  out.contHidden = document.getElementById('contBox').classList.contains('hidden') || ui._contSlot !== 2;
  // restaurar la copia de antes de morir en otra ranura y «Continuar»
  localStorage.setItem('mazerunner.slot.3', window.__t.copy); localStorage.removeItem('mazerunner.slot.3.prev');
  S.setActiveSlot(3); g.state = 'menu';
  const p1 = ui.continueRun();
  await new Promise((r) => setTimeout(r, 400));
  out.modal1 = document.getElementById('cfMsg').textContent; document.getElementById('cfYes').click(); await p1;
  out.loaded1 = g.state === 'play';
  out.slot3Tomb = !!S.readTomb(3);
  // borrar el cementerio local (como quien limpia datos) y volver a probar la copia: manda el servidor
  localStorage.removeItem('mazerunner.graveyard');
  localStorage.setItem('mazerunner.slot.3', window.__t.copy);
  S.setActiveSlot(3); g.state = 'menu';
  const p2 = ui.continueRun();
  for (let i = 0; i < 60 && document.getElementById('confirm').classList.contains('hidden'); i++) await new Promise((r) => setTimeout(r, 100));
  out.modal2 = document.getElementById('cfMsg').textContent; document.getElementById('cfYes').click(); await p2;
  out.loaded2 = g.state === 'play';
  out.reburied = I.isBuried(JSON.parse(window.__t.copy).runId);
  return out;
});
check(rec.revive === false && rec.contHidden, '«Revivir» no hace nada y «Continuar» no ofrece al corredor muerto', JSON.stringify(rec));
check(!rec.loaded1 && /murió/.test(rec.modal1) && rec.slot3Tomb, 'Una copia del guardado hecha antes de morir se rechaza (cementerio local)', rec.modal1);
check(!rec.loaded2 && /servidor/.test(rec.modal2) && rec.reburied, 'Aunque se borre el cementerio local, el servidor la rechaza y se vuelve a enterrar', rec.modal2);

/* ------------------------------------------------------------------ 7 */
console.log('7) Recompensas y estadísticas no se mezclan entre dificultades');
const mix = await page.evaluate(async () => {
  const S = await import('/src/save.js'), V = await import('/src/variants.js'), R = await import('/src/rules.js'), { game: g, ui } = window.__maze;
  const out = {};
  // en Pesadilla: forja exclusiva con corazón
  await window.__t.start('pesadilla', 61, 1);
  window.__t.fill(g);
  out.heartPes = R.grantRelic(g, 'corazon');
  out.applyPes = V.canApply(g, 'blade', 'pesadilla') === '' && V.applyVariant(g, 'blade', 'pesadilla');
  out.mulPes = V.dmgMul(g.player, 'blade', 'pesadilla');
  out.shopPes = g.camp.shopList(g, g.camp.vendor('brann')).some((it) => it.id === 'var_p_blade');
  // trasplantar ese equipo a una partida Normal (editando el guardado)
  await window.__t.start('normal', 61, 2);
  window.__t.fill(g); g.saveNow();
  const d = S.loadSlot(2);
  d.player.gearVar = { blade: { v: 'pesadilla', base: g.player.bladeId, origin: 'pesadilla', day: 0 } };
  d.player.mats.corazon = 5;
  localStorage.setItem('mazerunner.slot.2', JSON.stringify(d));
  g.state = 'menu'; S.setActiveSlot(2);
  await ui.continueRun(); await new Promise((r) => setTimeout(r, 300));
  out.mulNormal = V.dmgMul(g.player, 'blade', g.player.runDiff);
  out.heartNormal = g.player.mats.corazon || 0;
  out.gearNormal = Object.keys(g.player.gearVar || {}).length;
  out.grantNormal = R.grantRelic(g, 'corazon');
  out.applyNormal = V.canApply(g, 'blade', 'pesadilla');
  out.shopNormal = g.camp.shopList(g, g.camp.vendor('brann')).some((it) => it.id === 'var_p_blade');
  // una variante «templado» hecha en Difícil tampoco viaja a Fácil
  await window.__t.start('facil', 61, 3);
  g.player.gearVar = { blade: { v: 'templado', base: g.player.bladeId || 'x', origin: 'dificil', day: 0 } };
  out.sanFacil = V.sanitizeGear(g);
  // en Fácil no hay reliquias de cajas
  let got = 0; for (let i = 0; i < 200; i++) if (R.crateRelic(g)) got++;
  out.relicFacil = got;
  return out;
});
check(mix.heartPes && mix.applyPes && mix.mulPes > 1 && mix.shopPes, `Pesadilla: corazón y forja exclusiva (daño ×${mix.mulPes}), a la venta en Brann`, JSON.stringify(mix));
check(mix.mulNormal === 1 && mix.heartNormal === 0 && mix.gearNormal === 0, 'Equipo y corazones de Pesadilla trasplantados a una partida Normal se retiran al cargar', JSON.stringify(mix));
check(!mix.grantNormal && mix.applyNormal !== '' && !mix.shopNormal, 'En Normal no se consiguen ni se venden recompensas exclusivas de Pesadilla', JSON.stringify(mix));
check(mix.sanFacil >= 1 && mix.relicFacil === 0, 'Una variante forjada en otra dificultad no vale aquí; Fácil no da reliquias', JSON.stringify(mix));

/* ------------------------------------------------------------------ 8 */
console.log('8) El inventario no se duplica ni se pierde mal');
const inv = await page.evaluate(async () => {
  const S = await import('/src/save.js'), { game: g, ui } = window.__maze;
  await window.__t.start('dificil', 88, 1);
  window.__t.fill(g); g.player.armor = { head: 'casco_cuero', torso: null };
  const count = () => { const p = g.player; return { med: p.inv.find((s) => s.type === 'medkit')?.n || 0, food: p.inv.find((s) => s.type === 'food')?.n || 0, hierro: p.mats.hierro, cuero: p.mats.cuero, arrows: p.arrows, flares: p.flares, head: p.armor.head || null }; };
  const before = count();
  g.player.health = 0; g.die(); g.revive();
  const after = count();
  const packs = () => g.items.filter((it) => it.type === 'lostpack' && !it.taken);
  const pack = packs()[0], c = pack?.contents || {};
  const inPack = { med: c.inv?.find((s) => s.type === 'medkit')?.n || 0, food: c.inv?.find((s) => s.type === 'food')?.n || 0, hierro: c.mats?.hierro || 0, cuero: c.mats?.cuero || 0, arrows: c.arrows || 0, flares: c.flares || 0, head: c.armor?.head || null };
  // guardar y cargar: la mochila sigue siendo UNA
  g.saveNow(); g.state = 'menu'; S.setActiveSlot(1);
  await ui.continueRun(); await new Promise((r) => setTimeout(r, 300));
  const nPacksAfterLoad = packs().length;
  // recogerla
  const pk = packs()[0];
  const took = g.pickup(pk); if (took) pk.taken = true;
  const recovered = count();
  const twice = packs().length;
  // morir otra vez sin recogerla: la anterior se pierde (no se acumulan dos)
  window.__t.fill(g); g.player.health = 0; g.die(); g.revive();
  const firstPack = packs().length;
  window.__t.fill(g); g.player.health = 0; g.die(); g.revive();
  return { before, after, inPack, nPacksAfterLoad, took, recovered, twice, firstPack, packsAfter2: packs().length, packLost: g.lastDeath === null };
});
const sum = (a, b, k) => (a[k] || 0) + (b[k] || 0);
check(['med', 'food', 'hierro', 'cuero', 'arrows', 'flares'].every((k) => sum(inv.after, inv.inPack, k) === inv.before[k]) && inv.inPack.head === inv.before.head,
  'Difícil: lo que llevas = lo que te queda + lo que queda en la mochila (nada se duplica ni desaparece)', JSON.stringify({ b: inv.before, a: inv.after, p: inv.inPack }));
check(inv.nPacksAfterLoad === 1, 'Guardar y cargar no duplica la mochila perdida', String(inv.nPacksAfterLoad));
check(inv.took && inv.twice === 0 && ['med', 'food', 'hierro', 'cuero', 'arrows', 'flares'].every((k) => inv.recovered[k] === inv.before[k]) && inv.recovered.head === inv.before.head,
  'Recogerla devuelve exactamente lo perdido, y sólo una vez', JSON.stringify(inv.recovered));
check(inv.firstPack === 1 && inv.packsAfter2 === 1, 'Morir de nuevo sin recogerla: la mochila anterior se pierde (nunca hay dos)', JSON.stringify(inv));

/* ------------------------------------------------------------------ 9 */
console.log('9) El guardado sigue funcionando');
const sv = await page.evaluate(async () => {
  const S = await import('/src/save.js'), { game: g, ui } = window.__maze;
  await window.__t.start('normal', 1234, 2);
  const p = g.player; p.coins = 77; p.x += 0; const x = p.x, y = p.y, t = g.time;
  const okSave = g.saveNow();
  const seq1 = S.loadSlot(2).saveSeq;
  g.saveNow();
  const seq2 = S.loadSlot(2).saveSeq;
  g.state = 'menu'; S.setActiveSlot(2);
  await ui.continueRun(); await new Promise((r) => setTimeout(r, 300));
  const L = S.listSlots();
  return { okSave, seqUp: seq2 === seq1 + 1, coins: g.player.coins, pos: Math.hypot(g.player.x - x, g.player.y - y) < 2, state: g.state, slots: L.map((s) => s.empty ? (s.tomb ? 'tumba' : 'vacía') : s.summary.difficulty) };
});
check(sv.okSave && sv.seqUp && sv.coins === 77 && sv.pos && sv.state === 'play', 'Guardar → Continuar restaura la partida; el número de guardado sube', JSON.stringify(sv));
check(sv.slots.length === 3, `Las tres ranuras siguen independientes: ${sv.slots.join(' · ')}`);

/* ------------------------------------------------------------------ 10 */
console.log('10) Mecánicas existentes');
const ex = await page.evaluate(async () => {
  const { game: g } = window.__maze;
  await window.__t.start('normal', 2024, 1);
  const p = g.player;
  // combate, curación, recogida y ciclo día/noche siguen
  const h0 = p.health; g.damagePlayer(10); const hurt = p.health < h0;
  p.inv = [{ type: 'medkit', n: 1 }]; const healed = g.useItem('medkit');
  for (let i = 0; i < 120; i++) g.update?.(1 / 30);
  const kills0 = g.kills;
  const gr = g.grievers.find((x) => !x.elite);
  if (gr) { gr.hp = 1; g.combat?.hitGriever ? g.combat.hitGriever(gr, 999) : (gr.takeHit?.(999, 0, 0, g)); }
  return { hurt, healed, state: g.state, grievers: g.grievers.length, items: g.items.length };
});
check(ex.hurt && ex.healed && ex.state === 'play' && ex.grievers > 0 && ex.items > 0, 'Daño, botiquín, actualización del mundo y entidades siguen funcionando', JSON.stringify(ex));
check(errors.length === 0, 'Sin errores de JavaScript en toda la prueba', errors.slice(0, 3).join(' | '));

console.log(`\n${ok} correctas, ${bad} fallidas`);
await browser.close();
process.exit(bad ? 1 : 0);
