/* M6A — Arsenal, armaduras, rarezas y evolución del equipamiento.
   Parte 1 (Node, sin navegador):
     1 Catálogo: cada definición con familia, agarre y modelo propio; las
       familias de la misión presentes; afijos y rarezas coherentes
     2 Identidad: con el equipo de siempre (común, sin afijos, sin desgaste)
       los números son los de antes de la M6A (hoja por defecto, armaduras)
     3 Topes: ninguna combinación pasa de CAPS
     4 Partidas antiguas: los campos de siempre se convierten en ejemplares
       comunes y la conversión es estable
     5 Dificultad: el mítico sólo en Pesadilla; Fácil sin legendarias;
       las exclusivas se deshacen fuera de su modo; únicas una sola vez
     6 Durabilidad, reparación, reserva llena, pesos y clases de armadura
     7 Escuadra: equipo del catálogo, aislado
   Parte 2 (navegador, el juego real con g.update a mano):
     8 Cada familia golpea con su lista y su identidad (daño, ritmo, aguante)
     9 Escudo: para de frente (aguante, desgaste, «Bloqueado»), no por detrás
    10 Desgaste en combate y armas rotas
    11 Muerte: la pieza que cae viaja con la mochila (sin duplicados) y vuelve
    12 Panel «Equipo»: tarjetas, comparación y equipar desde la reserva
    13 Arsenal de prueba de la expedición y escudo en 1ª persona; capturas
   Requiere servidor en :8010. Uso: node tools/test-arsenal.mjs */
import puppeteer from 'puppeteer-core';
import * as THREE from '../vendor/three.module.js';
import { WEAPON_DEFS, FAMILIES, RARITIES, RARITY_ORDER, AFFIXES, UNIQUE_IDS, armorWeight, weightClass, oneHanded, movesKey } from '../src/data/items.js';
import { WEAPON_GRIPS } from '../src/data/grips.js';
import { ensureGear, makeInstance, reconcile, sanitizeInstances, give, stash, wear, repairAll, repairCost, BAG_CAP, TEST_ARSENAL } from '../src/inventory.js';
import { weaponStats, armorReduction, armorMods, CAPS, wearMul, shieldStats } from '../src/gearcalc.js';
import { rollRarity, rollLoot } from '../src/loot.js';
import { SWORDS, DEFAULT_BLADE } from '../src/gearstats.js';
import { ARMOR } from '../src/camp.js';
import { SWORD_MODELS } from '../src/designs.js';
import { MOVES } from '../src/combat.js';
import { SQUAD, squadGear } from '../src/squad.js';
import { buildArsenal, buildShield, SPEAR_LOOKS } from '../src/designs/arsenal.js';
import { makeRng } from '../src/rng.js';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

// partida de mentira para la parte 1
const mockGame = (difficulty = 'normal', p = {}) => ({
  difficulty, toasts: [], diary: [],
  player: { weapons: ['fists', 'machete'], armor: {}, upgrades: {}, coins: 0, bladeId: null, bowId: null, spearId: null, shieldId: null, ...p },
  toast(m) { this.toasts.push(m); },
  progress: { addDiary(m) { this.g?.diary.push(m); }, discover() {} },
  audio: {},
});

/* ============================================================ 1 catálogo */
{
  const defs = Object.values(WEAPON_DEFS);
  const noFam = defs.filter((d) => !FAMILIES[d.family]).map((d) => d.id);
  t('Cada arma del catálogo tiene familia', noFam.length === 0, `${defs.length} armas${noFam.length ? ' · sin familia: ' + noFam.join(', ') : ''}`);
  const melee = defs.filter((d) => ['blade', 'shield'].includes(FAMILIES[d.family]?.slot));
  const noGrip = melee.filter((d) => !WEAPON_GRIPS[d.id]).map((d) => d.id);
  t('Cada hoja y escudo tiene su agarre (src/data/grips.js)', noGrip.length === 0, noGrip.join(', ') || `${melee.length} piezas`);
  const noModel = [];
  for (const d of melee) {
    const slot = FAMILIES[d.family].slot;
    const o = slot === 'shield' ? buildShield(THREE, d.id) : buildArsenal(THREE, d.id);
    let meshes = 0; o?.traverse((x) => { if (x.isMesh) meshes++; });
    if (!meshes && !SWORDS[d.id] && !SWORD_MODELS[d.id]) noModel.push(d.id);   // las hojas de siempre (src/designs/espadas.js) y las de Codex (p. ej. aguja_alba) tienen su diseño en SWORD_MODELS
  }
  t('Cada hoja nueva y cada escudo tiene modelo propio (procedural, sin recursos de licencia desconocida)', noModel.length === 0, noModel.join(', ') || 'ok');
  const spears = defs.filter((d) => d.family === 'lanza' && d.id !== 'spear');
  t('Las lanzas nuevas tienen su moharra', spears.every((d) => d.id in SPEAR_LOOKS), spears.map((d) => d.id).join(', '));
  const want = ['daga', 'cuchillo', 'machete', 'espada_corta', 'espada_larga', 'espada_pesada', 'hacha_ligera', 'hacha_guerra', 'maza', 'martillo', 'lanza', 'arco', 'arco_pesado', 'escudo', 'baston', 'improvisada'];
  const present = new Set(defs.map((d) => d.family));
  const missing = want.filter((f) => !present.has(f));
  t('Familias de la misión con al menos un arma', missing.length === 0, missing.length ? 'faltan: ' + missing.join(', ') : `${want.length} familias + antiguas (${defs.filter((d) => d.cat === 'antigua').length}) y excepcionales (${defs.filter((d) => d.cat === 'excepcional').length})`);
  const badMoves = defs.filter((d) => FAMILIES[d.family]?.slot === 'blade' && !MOVES[movesKey(d.id)]).map((d) => d.id);
  t('Cada hoja tiene una lista de golpes existente', badMoves.length === 0, badMoves.join(', ') || [...new Set(defs.filter((d) => FAMILIES[d.family]?.slot === 'blade').map((d) => movesKey(d.id)))].join(', '));
  t('Seis rarezas en orden, con multiplicadores crecientes', RARITY_ORDER.length === 6 && RARITY_ORDER.every((r, i) => i === 0 || RARITIES[r].mul > RARITIES[RARITY_ORDER[i - 1]].mul), RARITY_ORDER.join(' < '));
  t('El mítico sólo existe en Pesadilla', RARITIES.mitico.only === 'pesadilla' && RARITY_ORDER.slice(0, 5).every((r) => !RARITIES[r].only));
  const uq = UNIQUE_IDS.map((id) => WEAPON_DEFS[id]);
  t('Armas únicas con su sitio, su rasgo y su historia', uq.length >= 6 && uq.every((d) => d.unique?.where?.source && d.unique.traitDesc && d.desc), `${uq.length}: ${UNIQUE_IDS.join(', ')}`);
  const badAff = Object.entries(AFFIXES).filter(([, a]) => !a.desc || !['any', 'weapon', 'armor', 'bow', 'shield'].includes(a.kind)).map(([k]) => k);
  t('Afijos con efecto descrito', badAff.length === 0, `${Object.keys(AFFIXES).length} afijos`);
}

/* ============================================================ 2 identidad */
{
  const g = mockGame();
  const p = g.player;
  ensureGear(p); reconcile(g);
  const w = weaponStats(p, 'blade');
  const d = SWORDS[DEFAULT_BLADE];
  const old = { dmg: d.stats.dmg / 36, speed: d.stats.speed / 1.15, reach: d.stats.reach / 2.35 };
  t('Hoja de siempre: mismos daño, velocidad y alcance que antes', near(w.dmg, old.dmg, 1e-9) && near(w.speed, old.speed, 1e-9) && near(w.reach, old.reach, 1e-9),
    `dmg ${w.dmg.toFixed(4)}/${old.dmg.toFixed(4)} · vel ${w.speed.toFixed(4)}/${old.speed.toFixed(4)} · alc ${w.reach.toFixed(4)}/${old.reach.toFixed(4)} · pen ${w.pen}`);
  // armaduras: la fórmula de antes (camp.js de la M5B) frente a la central
  const oldRed = (pp) => { let r = 0; for (const id of Object.values(pp.armor)) if (id && ARMOR[id]) r += ARMOR[id].red; if (pp.upgrades?.rivets) r += 0.05; return Math.min(0.7, r); };
  const sets = [{}, { torso: 'vest' }, { head: 'helmet', torso: 'plate', arms: 'bracers' }, { head: 'helmet', torso: 'alpha', arms: 'bracers', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' }];
  let worst = 0;
  for (const s of sets) for (const riv of [false, true]) {
    const gg = mockGame('normal', { armor: { ...s }, upgrades: riv ? { rivets: true } : {} });
    ensureGear(gg.player); reconcile(gg);
    worst = Math.max(worst, Math.abs(armorReduction(gg.player) - oldRed(gg.player)));
  }
  t('Armaduras de siempre: la misma protección que antes', worst < 1e-9, `diferencia máx. ${worst}`);
  const m0 = armorMods(p);
  t('Sin armadura: sin penalización de peso', m0.speed === 1 && m0.drain === 1 && m0.noise <= 1, JSON.stringify(m0));
}

/* ============================================================ 3 topes */
{
  const g = mockGame('pesadilla');
  const p = g.player;
  ensureGear(p);
  let maxDmg = 0, maxCrit = 0, maxPen = 0, minSpd = 9, maxSpd = 0;
  const all = Object.keys(AFFIXES);
  for (const d of Object.values(WEAPON_DEFS)) {
    const slot = FAMILIES[d.family]?.slot;
    if (slot !== 'blade' && slot !== 'spear') continue;
    const inst = makeInstance(p, d.id, { rar: 'mitico', aff: all });
    p.gear.on[slot] = inst; if (slot === 'blade') p.bladeId = d.id; else p.spearId = d.id;
    const w = weaponStats(p, slot);
    maxDmg = Math.max(maxDmg, w.dmg / ((d.stats?.dmg || 36) / (slot === 'spear' ? 42 : 36)));
    maxCrit = Math.max(maxCrit, w.crit); maxPen = Math.max(maxPen, w.pen); minSpd = Math.min(minSpd, w.speed); maxSpd = Math.max(maxSpd, w.speed);
  }
  t('Topes: daño extra, crítico, penetración y velocidad dentro de CAPS',
    maxDmg <= CAPS.dmg + 1e-9 && maxCrit <= CAPS.crit + 1e-9 && maxPen <= CAPS.pen + 1e-9 && minSpd >= CAPS.speedMin - 1e-9 && maxSpd <= CAPS.speedMax + 1e-9,
    `×${maxDmg.toFixed(2)} (tope ${CAPS.dmg}) · crít ${maxCrit.toFixed(2)} · pen ${maxPen.toFixed(2)} · vel ${minSpd.toFixed(2)}–${maxSpd.toFixed(2)}`);
  const gg = mockGame('normal', { armor: { head: 'helmet', torso: 'alpha', arms: 'bracers', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' }, upgrades: { rivets: true } });
  ensureGear(gg.player); reconcile(gg);
  for (const inst of Object.values(gg.player.gear.on)) { inst.rar = 'legendario'; inst.aff = ['acolchada', 'robusta']; }
  t('La protección total nunca pasa del 70 %', armorReduction(gg.player) <= CAPS.red + 1e-9, `${(armorReduction(gg.player) * 100).toFixed(1)} %`);
}

/* ============================================================ 4 partidas antiguas */
{
  const g = mockGame('normal', { bladeId: 'espada_brann', bowId: 'arco_tallado', weapons: ['fists', 'machete', 'bow', 'spear'], armor: { head: 'helmet', torso: 'vest', arms: null }, gearVar: { torso: { base: 'vest', v: 'templada' } } });
  const p = g.player;
  ensureGear(p); const ch = reconcile(g);
  const on = p.gear.on;
  t('Partida antigua: cada pieza puesta se convierte en un ejemplar común', ch && on.blade?.def === 'espada_brann' && on.bow?.def === 'arco_tallado' && on.head?.def === 'helmet' && on.torso?.def === 'vest' && !on.arms && Object.values(on).every((x) => x.rar === 'comun' && x.dur === x.durMax),
    Object.entries(on).map(([s, x]) => `${s}:${x.def}`).join(' '));
  t('Partida antigua: la variante de la pieza viaja con su ejemplar', on.torso?.var?.v === 'templada' || p.gearVar?.torso?.v === 'templada');
  const snap = JSON.stringify(p.gear);
  t('La conversión es estable (otra pasada no cambia nada)', reconcile(g) === false && JSON.stringify(p.gear) === snap);
  // cambiar el campo de siempre (tienda, forja) mueve el ejemplar a la reserva
  p.bladeId = 'espada_cruel'; reconcile(g);
  t('Cambiar de hoja guarda la anterior en la reserva', on.blade.def === 'espada_cruel' && p.gear.bag.some((x) => x.def === 'espada_brann'));
  p.bladeId = 'espada_brann'; reconcile(g);
  t('…y volver a ella recupera el mismo ejemplar', on.blade.def === 'espada_brann' && p.gear.bag.filter((x) => x.def === 'espada_brann').length === 0 && p.gear.bag.some((x) => x.def === 'espada_cruel'));
}

/* ============================================================ 5 dificultad */
{
  const count = (diff, src, tier, n) => { const g = mockGame(diff); const rng = makeRng(7); const c = {}; for (let i = 0; i < n; i++) { const r = rollRarity(g, src, tier, rng); c[r] = (c[r] || 0) + 1; } return c; };
  const N = 20000;
  const nm = count('normal', 'vault', 5, N), fa = count('facil', 'vault', 5, N), pe = count('pesadilla', 'vault', 5, N), dif = count('dificil', 'crate', 5, N);
  t('Normal y Difícil: nunca mítico', !nm.mitico && !dif.mitico, `normal ${JSON.stringify(nm)}`);
  t('Fácil: ni legendario ni mítico', !fa.legendario && !fa.mitico, JSON.stringify(fa));
  t('Pesadilla: el mítico existe (raro)', pe.mitico > 0 && pe.mitico < N * 0.2, `${pe.mitico || 0} de ${N}`);
  const lowT = count('normal', 'cache', 1, N), hiT = count('normal', 'cache', 5, N);
  const rareShare = (c) => ((c.raro || 0) + (c.epico || 0) + (c.legendario || 0)) / N;
  t('Más nivel de la fuente, mejor rareza', rareShare(hiT) > rareShare(lowT), `${(rareShare(lowT) * 100).toFixed(1)} % → ${(rareShare(hiT) * 100).toFixed(1)} %`);
  // exclusivas fuera de su modo
  const g = mockGame('normal'); const p = g.player; ensureGear(p);
  g.progress.g = g;
  p.gear.bag.push(makeInstance(p, 'daga_hueso', { rar: 'mitico' }), makeInstance(p, 'daga_hueso', { rar: 'epico' }));
  const lost = sanitizeInstances(g);
  t('Una pieza de Pesadilla se deshace fuera de la Pesadilla', lost === 1 && p.gear.bag.length === 1 && p.gear.bag[0].rar === 'epico', `${lost} retirada(s)`);
  const g2 = mockGame('pesadilla'); ensureGear(g2.player); g2.player.gear.bag.push(makeInstance(g2.player, 'daga_hueso', { rar: 'mitico' }));
  t('…y en Pesadilla se queda', sanitizeInstances(g2) === 0 && g2.player.gear.bag.length === 1);
  // única una sola vez por partida
  const g3 = mockGame('normal'); ensureGear(g3.player);
  const rng = makeRng(11);
  let got = 0;
  for (let i = 0; i < 300; i++) { const s = rollLoot(g3, 'vault', { tier: 4, biome: 'cavernas', force: true, rng }); if (/Colmillo/.test(s)) got++; }
  t('Las armas únicas caen una sola vez por partida', got === 1 && g3.player.gear.uniq.colmillo_umbral, `${got} vez`);
  const g4 = mockGame('normal'); ensureGear(g4.player);
  let eco = 0; for (let i = 0; i < 200; i++) if (/Eco/.test(rollLoot(g4, 'kill', { tier: 5, elite: true, force: true, rng }))) eco++;
  t('El arma mítica única no cae fuera de la Pesadilla', eco === 0);
}

/* ============================================================ 6 durabilidad, reserva, pesos */
{
  const g = mockGame('normal'); const p = g.player; ensureGear(p); reconcile(g);
  const inst = p.gear.on.blade;
  const full = weaponStats(p, 'blade').dmg;
  wear(g, 'blade', inst.durMax * 0.8);
  const worn = weaponStats(p, 'blade').dmg;
  wear(g, 'blade', inst.durMax);
  const broken = weaponStats(p, 'blade').dmg;
  t('Desgaste: gastada pega algo menos y rota mucho menos (avisa)', worn < full && broken < worn && near(broken / full, wearMul({ dur: 0, durMax: 1 }), 1e-6) && g.toasts.length >= 2, `${full.toFixed(3)} → ${worn.toFixed(3)} → ${broken.toFixed(3)} · ${g.toasts.join(' | ')}`);
  const cost = repairCost(p);
  repairAll(p);
  t('Reparación básica: tiene coste y deja todo como nuevo', cost > 0 && inst.dur === inst.durMax && weaponStats(p, 'blade').dmg === full, `${cost} monedas`);
  const coins0 = p.coins || 0;
  for (let i = 0; i < BAG_CAP + 3; i++) stash(g, makeInstance(p, 'cuchillo_monte', { rar: i % 2 ? 'raro' : 'comun' }));
  t('Reserva llena: se desmonta lo de menos valor a cambio de monedas', p.gear.bag.length === BAG_CAP && (p.coins || 0) > coins0 && p.gear.bag.filter((x) => x.rar === 'raro').length === 7, `${p.gear.bag.length}/${BAG_CAP}, +${(p.coins || 0) - coins0} monedas`);
  // pesos: ligera, media y pesada con sus compensaciones
  const kit = (armor) => { const gg = mockGame('normal', { armor }); ensureGear(gg.player); reconcile(gg); return { red: armorReduction(gg.player), m: armorMods(gg.player) }; };
  const light = kit({ head: 'casco_cuero', hands: 'guantes_cuero', legs: 'pantalon_cuero', feet: 'botas_cuero' });
  const heavy = kit({ head: 'casco_brann', torso: 'alpha', arms: 'bracers', hands: 'guantes_brann', legs: 'pantalon_brann', feet: 'botas_brann' });
  t('Armadura ligera: esquiva más barata, sin ruido extra', light.m.dodge < 1 && light.m.noise <= 1 && light.m.speed === 1, JSON.stringify(light.m));
  t('Armadura pesada: protege y aguanta empujones, pero pesa, cansa y suena', heavy.red > light.red && heavy.m.poise > 0 && heavy.m.noise > 1 && (heavy.m.speed < 1 || heavy.m.drain > 1 || heavy.m.dodge > 1), `${(heavy.red * 100).toFixed(0)} % · ${JSON.stringify(heavy.m)}`);
  t('Clases de peso por pieza', weightClass(armorWeight('bracers')) === 'ligera' && weightClass(armorWeight('vest')) === 'media' && weightClass(armorWeight('plate')) === 'pesada');
  // escudo: sólo con puños o una mano
  const gs = mockGame('normal', { shieldId: 'escudo_tablas', bladeId: 'mandoble_ruinas', weapon: 'machete' }); ensureGear(gs.player); reconcile(gs);
  const s2 = shieldStats(gs.player);
  gs.player.bladeId = 'espada_peregrino'; reconcile(gs);
  const s1 = shieldStats(gs.player);
  t('El escudo sólo sirve con puños o un arma de una mano', !s2?.usable && s1?.usable && s1.block > 0, `mandoble: ${JSON.stringify(s2)} · espada: ${JSON.stringify(s1)}`);
}

/* ============================================================ 7 escuadra */
{
  const gear = SQUAD.map((d) => ({ id: d.id, ...squadGear(d.gear) }));
  const ok = gear.every((m) => [m.bladeId, m.spearId, m.bowId, m.shieldId].filter(Boolean).every((id) => WEAPON_DEFS[id])) && gear.some((m) => m.shieldId) && gear.filter((m) => m.shieldId).every((m) => oneHanded(m.bladeId));
  t('Escuadra: equipo del catálogo (con escudo sólo a una mano)', ok, gear.map((m) => `${m.id}:${[m.bladeId, m.spearId, m.bowId, m.shieldId].filter(Boolean).join('+')}`).join(' · '));
  t('Escuadra: un id desconocido no rompe nada', JSON.stringify(squadGear({ blade: 'no_existe', shield: 'escudo_tablas' })) === JSON.stringify({ bladeId: null, spearId: null, bowId: null, shieldId: 'escudo_tablas' }));
  const fams = new Set(TEST_ARSENAL.map(([id]) => WEAPON_DEFS[id]?.family));
  t('Arsenal de prueba: todas las familias de cuerpo a cuerpo, escudos y lanzas', ['daga', 'cuchillo', 'espada_corta', 'espada_larga', 'espada_pesada', 'hacha_ligera', 'hacha_guerra', 'maza', 'martillo', 'baston', 'improvisada', 'lanza', 'escudo'].every((f) => fams.has(f)), `${TEST_ARSENAL.length} piezas`);
}

/* ============================================================ navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 900, height: 450 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.type('#inpName', 'Arsenal');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(async () => {
  const g = window.__maze.game;
  g.skipIntro(true);
  g.pause();
  window.__inv = await import('/src/inventory.js');
  window.__step = (sec) => { for (let k = 0; k < sec / 0.05; k++) { g.state = 'play'; g.update(0.05); } g.state = 'paused'; };
  // duelo: el jugador en el centro del Área, un Griever quieto delante
  window.__duel = (dist = 1.9) => {
    const p = g.player, w = g.world;
    p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.health = p.maxHealth; p.stamina = p.maxStamina || 100; p.atk = null; p.dodge = null; p.graceT = 0;
    const gv = g.grievers.find((x) => x.floor === 0 && !x.dead);
    for (const o of g.grievers) if (o !== gv && o.floor === 0) o.sleep();
    gv.variant = 'comun'; gv.elite = false;
    gv.wake(p.x + Math.cos(p.dir) * dist, p.y + Math.sin(p.dir) * dist, 110);
    gv.hp = gv.maxHp = 5000; gv.atk = null; gv.attackCd = 99; gv.stun = 0;
    return gv;
  };
});

// ---------------------------------------------------------------- 8
const fam = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  if (!p.weapons.includes('machete')) p.weapons.push('machete');
  const out = [];
  for (const id of ['espada_machete_area', 'daga_hueso', 'espada_peregrino', 'mandoble_ruinas', 'hachuela', 'hacha_barbada', 'maza_rebordes', 'martillo_asedio', 'baston_viajero', 'tuberia']) {
    inv.equipNew(g, inv.makeInstance(p, id, { rar: 'comun', aff: [] }));
    p.weapon = 'machete'; g.syncGear(true);
    const gv = window.__duel();
    const hp0 = gv.hp, st0 = p.stamina;
    g.combat.startMove(0);
    const cost = st0 - p.stamina;
    const list = p.atk?.list?.length || 0;
    let tt = 0; while (p.atk && tt < 3) { window.__step(0.05); tt += 0.05; gv.atk = null; gv.attackCd = 99; }
    out.push({ id, hits: list, dmg: Math.round(hp0 - gv.hp), t: +tt.toFixed(2), cost: +cost.toFixed(1) });
  }
  return out;
});
const F = Object.fromEntries(fam.map((x) => [x.id, x]));
t('Cada familia golpea (todas hacen daño con su primer golpe)', fam.every((x) => x.dmg > 0 && x.hits > 0), fam.map((x) => `${x.id}: ${x.dmg} en ${x.t}s, ${x.cost} aguante, ${x.hits} golpes`).join(' · '));
t('Identidades: la daga es la más rápida y barata; el martillo, lento y caro', F.daga_hueso.t < F.espada_machete_area.t && F.daga_hueso.cost < F.espada_machete_area.cost && F.martillo_asedio.t > F.espada_machete_area.t && F.martillo_asedio.cost > F.espada_machete_area.cost);
t('Identidades: las armas a dos manos pegan más por golpe que las ligeras', F.mandoble_ruinas.dmg > F.daga_hueso.dmg && F.hacha_barbada.dmg > F.hachuela.dmg);
t('Identidades: combos distintos (daga 4, a dos manos 2)', F.daga_hueso.hits === 4 && F.hacha_barbada.hits === 2 && F.espada_machete_area.hits === 3);

// penetración contra el Bruto de frente
const bruto = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  const res = {};
  for (const id of ['espada_machete_area', 'maza_rebordes']) {
    inv.equipNew(g, inv.makeInstance(p, id, { rar: 'comun', aff: [] }));
    p.weapon = 'machete'; g.syncGear(true);
    const gv = window.__duel(1.8);
    gv.variant = 'bruto'; gv.dir = Math.atan2(p.y - gv.y, p.x - gv.x);
    const hp0 = gv.hp;
    g.combat.startMove(0);
    let tt = 0; while (p.atk && tt < 3) { window.__step(0.05); tt += 0.05; gv.atk = null; gv.attackCd = 99; gv.dir = Math.atan2(p.y - gv.y, p.x - gv.x); }
    res[id] = Math.round(hp0 - gv.hp);
    gv.variant = 'comun';
  }
  return res;
});
t('La maza atraviesa la guardia del Bruto mejor que el machete', bruto.maza_rebordes > bruto.espada_machete_area, JSON.stringify(bruto));

// ---------------------------------------------------------------- 9
const block = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  inv.equipNew(g, inv.makeInstance(p, 'espada_peregrino', { rar: 'comun', aff: [] }));
  inv.equipNew(g, inv.makeInstance(p, 'escudo_cometa', { rar: 'comun', aff: [] }));
  p.weapon = 'machete'; g.syncGear(true);
  const toasts = []; const tt = g.toast.bind(g); g.toast = (m, d) => { toasts.push(m); tt(m, d); };
  const gv = window.__duel(1.6);
  p.moving = false; p.atk = null; p.dodge = null; p.draw = 0;
  const h0 = p.health, s0 = p.stamina, d0 = p.gear.on.shield.dur, b0 = p.blocks || 0;
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  const front = { lost: h0 - p.health, stam: s0 - p.stamina, dur: d0 - p.gear.on.shield.dur, blocks: (p.blocks || 0) - b0, up: p.shieldUpT > 0 };
  p.health = h0; p.graceT = 0;
  // por detrás: el escudo no para
  const bx = p.x - Math.cos(p.dir) * 1.6, by = p.y - Math.sin(p.dir) * 1.6;
  gv.x = bx; gv.y = by;
  g.damagePlayer(30, 1, -Math.cos(p.dir), -Math.sin(p.dir), gv);
  const back = { lost: h0 - p.health };
  // sin escudo, el mismo golpe de frente
  p.health = h0; p.graceT = 0;
  inv.unequip(g, 'shield'); g.syncGear(true);
  gv.x = p.x + Math.cos(p.dir) * 1.6; gv.y = p.y + Math.sin(p.dir) * 1.6;
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  const bare = { lost: h0 - p.health, shieldInBag: p.gear.bag.some((x) => x.def === 'escudo_cometa') };
  g.toast = tt; p.health = h0; p.graceT = 0;
  return { front, back, bare, toasts };
});
t('Escudo: para de frente (menos daño, cuesta aguante, se desgasta, sube el brazo)', block.front.lost < block.bare.lost && block.front.stam > 0 && block.front.dur > 0 && block.front.blocks === 1 && block.front.up, JSON.stringify(block.front) + ' · ' + block.toasts.slice(-2).join(' | '));
t('Escudo: por la espalda no para', block.back.lost > block.front.lost, JSON.stringify(block.back));
t('Quitar el escudo lo deja en la reserva', block.bare.shieldInBag);

// ---------------------------------------------------------------- 10
const wearT = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  inv.equipNew(g, inv.makeInstance(p, 'hachuela', { rar: 'comun', aff: [] }));
  p.weapon = 'machete'; g.syncGear(true);
  const inst = p.gear.on.blade, d0 = inst.dur;
  const gv = window.__duel();
  g.combat.startMove(0);
  let tt = 0; while (p.atk && tt < 3) { window.__step(0.05); tt += 0.05; gv.atk = null; gv.attackCd = 99; }
  const used = d0 - inst.dur;
  // rota: sigue sirviendo, peor
  inst.dur = 0; g.syncGear(true);
  const gv2 = window.__duel(); const hp0 = gv2.hp;
  g.combat.startMove(0);
  tt = 0; while (p.atk && tt < 3) { window.__step(0.05); tt += 0.05; gv2.atk = null; gv2.attackCd = 99; }
  const brokenDmg = hp0 - gv2.hp;
  inst.dur = inst.durMax;
  return { used, brokenDmg };
});
t('Golpear gasta el arma; rota sigue sirviendo (con menos daño)', wearT.used > 0 && wearT.brokenDmg > 0, JSON.stringify(wearT));

// ---------------------------------------------------------------- 11
const death = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  // dos piezas de rareza: una cae con la mochila (la de menos protección)
  inv.equipNew(g, inv.makeInstance(p, 'bracers', { rar: 'epico', aff: [] }));
  inv.equipNew(g, inv.makeInstance(p, 'plate', { rar: 'raro', aff: [] }));
  g.syncGear(true);
  const uid = p.gear.on.arms.uid;
  const policy = g.diffK?.death || g.policy;
  return { uid, policy: !!policy, armLoss: g.diffK?.death?.armorLoss ?? null };
});
const death2 = await page.evaluate(async (uid) => {
  const g = window.__maze.game, p = g.player;
  const D = await import('/src/death.js');
  const pack = { inv: [], mats: {}, ammo: {}, arrows: 0, flares: 0, armor: {}, gearVar: {} };
  // la penalización de armadura, con una política que hace caer una pieza
  const before = JSON.stringify(Object.keys(p.gear.on));
  D.__penaltyForTest?.('armor', { game: g, p, policy: { armorLoss: 1 }, pack, report: { lost: [], kept: [] } });
  const inPack = pack.gearInst?.arms?.uid === uid;
  g.syncGear(true);
  const dup = p.gear.bag.some((x) => x.uid === uid) || p.gear.on.arms?.uid === uid;
  const res = D.recoverPack(g, { contents: pack });
  g.syncGear(true);
  return { hook: !!D.__penaltyForTest, inPack, dup, back: p.gear.on.arms?.uid === uid && p.armor.arms === 'bracers', got: res.got, before };
}, death.uid);
t('Muerte: la pieza que cae viaja con la mochila con su rareza (sin duplicarse en la reserva)', death2.hook && death2.inPack && !death2.dup, JSON.stringify(death2));
t('Muerte: al recuperar la mochila vuelve el mismo ejemplar', death2.back, death2.got.join(', '));

// ---------------------------------------------------------------- 12
await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  for (const [id, r] of [['espada_bronce', 'raro'], ['maza_rebordes', 'epico'], ['rodela_cuero', 'poco_comun'], ['la_paciente', 'legendario'], ['casco_cuero', 'raro']]) inv.give(g, inv.makeInstance(p, id, { rar: r }));
  g.state = 'play';
  g.on.bag();
});
await new Promise((r) => setTimeout(r, 500));
const ui = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('#bagGear [data-gear]')];
  const bagCard = cards.find((b) => !b.dataset.on && /Paciente/.test(b.textContent + (b.title || '')));   // cuadritos: el nombre va en title
  bagCard?.click();
  const cmp = document.getElementById('bagCmp');
  const txt = cmp.innerText;
  return { cards: cards.length, open: !cmp.classList.contains('hidden'), arrows: (txt.match(/[▲▼]/g) || []).length, trait: /Paciente/.test(txt), hasEquip: !!cmp.querySelector('button') };
});
await page.evaluate(() => document.getElementById('bagCmp').scrollIntoView());
await page.screenshot({ path: 'docs/fase6/m6a_panel_equipo.png' });
const eq = await page.evaluate(() => {
  const b = [...document.querySelectorAll('#bagCmp button')].find((x) => /Equipar/.test(x.textContent));
  b?.click();
  const g = window.__maze.game;
  return { blade: g.player.bladeId, rar: g.player.gear.on.blade?.rar };
});
t('Panel «Equipo»: cuadritos con rareza y durabilidad', ui.cards >= 6, `${ui.cards} cuadros`);
t('Panel «Equipo»: comparación con lo puesto (▲/▼) y rasgo de la única', ui.open && ui.arrows >= 2 && ui.trait, JSON.stringify(ui));
t('Panel «Equipo»: equipar desde la reserva', eq.blade === 'la_paciente' && eq.rar === 'legendario', JSON.stringify(eq));

// ---------------------------------------------------------------- 13
// EXP-01 (arreglo de la prueba): el personaje con esqueleto se monta de forma
// asíncrona (compila sombreadores y sube texturas fotograma a fotograma); con los
// pasos síncronos de arriba a veces aún no estaba y se medía el cuerpo de reserva,
// que no tiene encaje de escudo. Se espera a que esté (es lo que se comprueba).
await page.waitForFunction(() => window.__maze.game.renderer.charGroup?.userData.actor, { timeout: 90000 }).catch(() => {});
await page.evaluate(() => { const g = window.__maze.game; g.ui?.closeAll?.(); document.querySelectorAll('.panel').forEach((x) => x.classList.add('hidden')); });
const fp = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inv = window.__inv;
  inv.equipNew(g, inv.makeInstance(p, 'espada_peregrino', { rar: 'raro' }));
  inv.equipNew(g, inv.makeInstance(p, 'escudo_cometa', { rar: 'epico' }));
  p.weapon = 'machete'; g.syncGear(true);
  g.renderer.setCameraMode('third'); g.renderer.orbit = 1;   // M6A: de lado, para ver el escudo
  p.shieldUpT = 5;
  // para la captura: nada delante, sin sangre en pantalla
  for (const o of g.grievers) if (o.floor === 0) { o.sleep(); o.x += 400; }
  p.x = g.world.spawn.x; p.y = g.world.spawn.y; p.health = p.maxHealth; p.hitT = 0;
  g.bloodFx?.clear?.(); p.dir = 0.4; p.pitch = 0;
  g.state = 'play'; g.update(0.05); g.renderer.render?.(g);
  let act = null; g.renderer.charGroup.traverse((o) => { if (o.userData?.actor && o.userData.actions) act = o.userData; });
  const sh = act?.shield;
  return { shield: !!sh?.children.length, vis: !!sh?.visible, enMano: sh?.parent === act?.sockets?.shield, fp: 'viewmodel' in g.renderer };
});
t('Escudo en el antebrazo (3.ª persona; la 1.ª persona ya no existe)', fp.shield && fp.vis && fp.enMano && !fp.fp, JSON.stringify(fp));
await page.evaluate(() => { window.__maze.game.state = 'play'; });
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: 'docs/fase6/m6a_escudo_3p.png' });
await page.evaluate(() => { window.__maze.game.renderer.orbit = 0; });
await page.evaluate(() => window.__maze.game.pause());

// expedición asistida: arsenal de prueba (guardado aparte)
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
const slots0 = await page.evaluate(() => { localStorage.removeItem('mazerunner.expedicion.v1'); const o = {}; for (const k of Object.keys(localStorage)) if (/^mazerunner\.(slot\.|scores|run\.)/.test(k)) o[k] = localStorage.getItem(k); return o; });
await page.evaluate(() => document.getElementById('btnExpedition').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
const exp = await page.evaluate(() => {
  const g = window.__maze.game; g.skipIntro(true); g.pause();
  const fams = new Set(g.player.gear.bag.map((x) => x.def));
  const sq = g.squad.members.map((m) => [m.id, m.body.bladeId || m.body.spearId || m.body.bowId, m.body.shieldId].filter(Boolean).join(':'));
  g.saveNow();
  const o = {}; for (const k of Object.keys(localStorage)) if (/^mazerunner\.(slot\.|scores|run\.)/.test(k)) o[k] = localStorage.getItem(k);
  return { n: g.player.gear.bag.length, cap: g.player.gear.bag.length > 12, has: ['daga_hueso', 'martillo_asedio', 'escudo_cometa', 'la_paciente'].every((id) => fams.has(id)), sq, slots: o, saved: !!localStorage.getItem('mazerunner.expedicion.v1') };
});
t('Expedición: arsenal de prueba en la reserva (todas las familias)', exp.has && exp.n >= 18, `${exp.n} piezas`);
t('Expedición: la escuadra lleva equipo del catálogo', exp.sq.length === 4 && exp.sq.every((s) => s.includes(':')), exp.sq.join(' · '));
t('Expedición: el arsenal de prueba no toca las ranuras ni la clasificación', exp.saved && JSON.stringify(exp.slots) === JSON.stringify(slots0));
await page.evaluate(() => localStorage.removeItem('mazerunner.expedicion.v1'));

t('Sin errores en la consola', errors.length === 0, errors.slice(0, 4).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO CORRECTO');
process.exit(fails ? 1 : 0);
