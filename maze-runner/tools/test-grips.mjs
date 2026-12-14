/* Misión 5A — agarre de armas del personaje (ADR-016).
   1) En Node: los datos de src/data/grips.js son coherentes (validateGrips),
      cada diseño de arma del juego tiene su familia y cada golpe propio
      tiene sus dos posturas.
   2) En el navegador, con el banco tools/armas.html (el mismo actor que el
      juego): para cada arma y cada estado (reposo, andar, trote, carrera,
      guardia, agotado, cada golpe en varias fases y el tensado del arco):
        - la mano está en la empuñadura (el encaje es hijo del hueso de la mano);
        - el arma no atraviesa el cuerpo (detector de cápsulas, tolerancia 1,5 cm);
        - la muñeca no se dobla de forma imposible (≤ 80°);
        - las armas que no se empuñan van guardadas (vaina / espalda) y no
          atraviesan el cuerpo;
        - al cambiar de hoja, el agarre cambia de familia (hacha doble: dos manos).
      Y que la cuerda del arco vuelve al reposo después de soltar.
   Uso: node tools/test-grips.mjs   (servidor en :8010; BASE=… para otro) */
import puppeteer from 'puppeteer-core';
import { GRIP_FAMILIES, WEAPON_GRIPS, gripFor, validateGrips } from '../src/data/grips.js';
import { SWORD_DATA } from '../src/gearstats.js';
import { MOVES } from '../src/combat.js';
import { movesKey } from '../src/data/items.js';
// M6A: cada familia de hoja golpea con su propia lista (src/combat.js movesFor)
const movesOf = (w, blade) => (w === 'machete' && MOVES[movesKey(blade || 'espada_machete_area')]) || MOVES[w];

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' · ' + info : ''}`); };

// ---------- 1) datos
const errs = validateGrips();
check('datos de agarre válidos (validateGrips)', errs.length === 0, errs.slice(0, 3).join(' | '));
const missing = SWORD_DATA.filter((d) => !WEAPON_GRIPS[d.id]).map((d) => d.id);
check('cada diseño de hoja del juego tiene agarre propio', missing.length === 0, missing.join(', '));
const famOf = (id) => gripFor(id).family;
check('hachas y martillos con familia pesada, daga con la suya',
  famOf('hacha_area') === 'heavy1h' && famOf('martillo_forja') === 'heavy1h' && famOf('hacha_doble') === 'heavy2h' && famOf('daga_corredor') === 'dagger',
  ['hacha_area', 'martillo_forja', 'hacha_doble', 'daga_corredor'].map(famOf).join(', '));
const movesOk = Object.values(GRIP_FAMILIES).every((f) => !f.attack?.moves || Object.values(f.attack.moves).every((m) => m.wind?.at && m.wind?.dir && m.act?.at && m.act?.dir));
const spearAnims = MOVES.spear.map((m) => m.anim);
check('golpes propios de la lanza completos (estocadas y barrido)', movesOk && spearAnims.every((a) => gripFor('spear').attack.moves[a]), spearAnims.join(', '));

// ---------- 2) navegador
const BASE = process.env.BASE || 'http://localhost:8010/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 360, height: 360 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.goto(`${BASE}tools/armas.html?w=machete`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.bench && window.bench.ready, { timeout: 240000, polling: 500 });

const TOL = 1.5, WRIST = 80;
const WEAPONS = ['machete', 'espada_brann', 'espada_cruel', 'daga_corredor', 'hacha_area', 'martillo_forja', 'hacha_doble', 'spear', 'bow',
  // M6A: familias nuevas del arsenal (src/data/items.js)
  'daga_hueso', 'cuchillo_monte', 'espada_bronce', 'espada_peregrino', 'mandoble_ruinas', 'hachuela', 'hacha_barbada',
  'maza_rebordes', 'martillo_asedio', 'baston_viajero', 'tuberia', 'garrote', 'la_paciente', 'eco_laberinto'];
const LOCO = ['idle', 'walk', 'jog', 'sprint', 'ready', 'tired'];
const worst = { cm: 0, where: '' }, bend = { deg: 0, where: '' };
let poses = 0;
const fails = [];
for (const wk of WEAPONS) {
  const base = ['machete', 'spear', 'bow'].includes(wk);
  const w = base ? wk : 'machete', blade = base ? '' : wk;
  await page.evaluate((w, blade) => window.bench.set({ w, blade, bow: '' }), w, blade);
  // la mano está en la empuñadura: el encaje cuelga del hueso de la mano
  const att = await page.evaluate((w) => {
    const u = window.bench.actor().userData, wpn = u.weapons[w];
    const hand = (w === 'bow' ? u.armL : u.armR).bones[2];
    return { inSocket: wpn.parent === u.sockets[w], socketOnHand: u.sockets[w].parent === hand, grip: u.gripIds[w] };
  }, w);
  check(`${wk}: el arma cuelga de la mano que la empuña`, att.inSocket && att.socketOnHand && att.grip === (blade || w), `agarre ${att.grip}`);
  const states = [...LOCO.map((st) => ({ st, ph: 0.25 })), ...LOCO.slice(1, 4).map((st) => ({ st, ph: 0.75 }))];
  if (w === 'bow') for (const ph of [0.2, 0.5, 1]) states.push({ st: 'draw', ph });
  else for (let atk = 0; atk < movesOf(w, blade).length; atk++) for (const ph of [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 0.9]) states.push({ st: 'atk', atk, ph });
  for (const o of states) {
    const r = await page.evaluate((o) => window.bench.pose({ atk: 0, ...o }), o);
    poses++;
    const tag = `${wk} ${o.st}${o.st === 'atk' ? o.atk : ''}@${o.ph}`;
    // al tensar, la cuerda toca el pecho y la cara en el anclaje: es lo correcto
    const hits = r.hits.filter((h) => !(o.st === 'draw' && /^bow:/.test(h.arma) && /pecho|cuello/.test(h.cuerpo)));
    for (const h of hits) if (h.cm > worst.cm) { worst.cm = h.cm; worst.where = `${tag} ${h.arma}→${h.cuerpo}`; }
    const bad = hits.filter((h) => h.cm > TOL);
    const main = w === 'bow' ? r.muneca.izq : r.muneca.der;
    if (main > bend.deg) { bend.deg = main; bend.where = tag; }
    if (bad.length) fails.push(`${tag}: ${bad.map((h) => `${h.arma}→${h.cuerpo} ${h.cm} cm`).join(', ')}`);
    if (main > WRIST) fails.push(`${tag}: muñeca ${main}°`);
  }
}
check(`sin brazos ni cuerpo atravesados y muñecas posibles (${poses} posturas)`, fails.length === 0, fails.slice(0, 6).join(' | ') || `peor contacto ${worst.cm} cm (${worst.where}); muñeca máx. ${bend.deg}° (${bend.where})`);

// el otro cuerpo (Corredora, cooperativo): mismo sistema, medido en su esqueleto
const femFails = [];
for (const [w, blade] of [['machete', ''], ['machete', 'hacha_doble'], ['machete', 'mandoble_ruinas'], ['machete', 'daga_hueso'], ['spear', ''], ['bow', '']]) {
  await page.evaluate((w, blade) => window.bench.set({ kind: 'player_f', w, blade, bow: '' }), w, blade);
  const fem = [{ st: 'idle' }, { st: 'walk' }, { st: 'sprint' }, { st: 'ready' }];
  if (w === 'bow') fem.push({ st: 'draw', ph: 1 });
  else for (let atk = 0; atk < movesOf(w, blade).length; atk++) for (const ph of [0.15, 0.2, 0.25, 0.3, 0.5, 0.8]) fem.push({ st: 'atk', atk, ph });
  for (const o of fem) {
    const r = await page.evaluate((o) => window.bench.pose({ ph: 0.25, atk: 0, ...o }), o);
    const hits = r.hits.filter((h) => h.cm > TOL && !(o.st === 'draw' && /^bow:/.test(h.arma) && /pecho|cuello/.test(h.cuerpo)));
    const main = w === 'bow' ? r.muneca.izq : r.muneca.der;
    if (hits.length || main > WRIST) femFails.push(`${blade || w} ${o.st}${o.st === 'atk' ? o.atk + '@' + o.ph : ''}: ${hits.map((h) => `${h.arma}→${h.cuerpo} ${h.cm}`).join(', ')} muñeca ${main}°`);
  }
}
check('cuerpo de la Corredora (player_f): sin atravesar y muñecas posibles', femFails.length === 0, femFails.slice(0, 4).join(' | '));
await page.evaluate(() => window.bench.set({ kind: 'player' }));

// armas guardadas: con la lanza en la mano, el machete en la vaina y el arco a la espalda
await page.evaluate(() => window.bench.set({ w: 'spear', blade: '', bow: '' }));
const st = await page.evaluate(() => {
  const u = window.bench.actor().userData;
  return ['machete', 'bow'].map((k) => ({ k, stowed: u.weapons[k].parent === u.stows[k] && u.weapons[k].visible, bone: u.stows[k]?.parent?.name }));
});
check('las armas que no se empuñan van guardadas (vaina y espalda)', st.every((x) => x.stowed), st.map((x) => `${x.k}→${x.bone}`).join(', '));

// hacha doble: en guardia, la otra mano en el mango (a ≤ 6 cm del punto de
// agarre secundario). M7A: explorando la lleva baja con una mano.
await page.evaluate(() => window.bench.set({ w: 'machete', blade: 'hacha_doble', bow: '' }));
const two = await page.evaluate(() => {
  window.bench.pose({ st: 'ready', ph: 0.25 });
  const u = window.bench.actor().userData;
  const a = u.offSockets.machete.getWorldPosition(u.offSockets.machete.position.clone());
  const main = u.sockets.machete, tip = main.localToWorld(main.position.clone().set(0, 0, -0.32));
  return a.distanceTo(tip);
});
check('hacha doble: en guardia la mano izquierda agarra el mango', two < 0.06, `${(two * 100).toFixed(1)} cm del punto de agarre`);

// arco: después de soltar, la cuerda vuelve al reposo
const rel = await page.evaluate(async () => {
  const b = window.bench;
  b.set({ w: 'bow', blade: '', bow: '' });
  const bg = b.actor().userData.weapons.bow.userData.inner.userData.bowGroup;
  const z = () => bg.userData.bow.strings[0].position.z;
  b.pose({ st: 'draw', ph: 1 });
  const drawn = z();
  b.pose({ st: 'idle', ph: 0.25 });
  const snap = z();
  await new Promise((res) => setTimeout(res, 400));
  b.pose({ st: 'idle', ph: 0.25 });
  const rest = z();
  b.pose({ st: 'idle', ph: 0.25 });
  return { drawn, snap, rest, rest2: z() };
});
check('arco: la cuerda se suelta, vibra y vuelve al reposo', Math.abs(rel.drawn - rel.rest) > 0.05 && Math.abs(rel.rest - rel.rest2) < 1e-6 && Math.abs(rel.snap - rel.rest) > 1e-4,
  `tensa ${rel.drawn.toFixed(3)} · al soltar ${rel.snap.toFixed(3)} · reposo ${rel.rest.toFixed(3)}`);

// M6A: escudo en el antebrazo izquierdo con puños y con hoja de una mano;
// con una de dos manos (mandoble) va a la espalda. Sin atravesar el cuerpo.
const shFails = [];
const shPlace = [];
for (const [w, blade] of [['fists', ''], ['machete', 'espada_peregrino'], ['machete', 'maza_rebordes'], ['machete', 'mandoble_ruinas']]) {
  await page.evaluate((w, blade) => window.bench.set({ kind: 'player', w, blade, bow: '', shield: 'escudo_cometa' }), w, blade);
  const where = await page.evaluate(() => { const u = window.bench.actor().userData; return u.shield?.parent === u.sockets.shield ? 'brazo' : u.shield?.parent === u.stows.shield ? 'espalda' : 'nada'; });
  shPlace.push(`${blade || w}→${where}`);
  const want = blade === 'mandoble_ruinas' ? 'espalda' : 'brazo';
  if (where !== want) shFails.push(`${blade || w}: escudo en ${where} (debía: ${want})`);
  for (const o of [{ st: 'idle' }, { st: 'walk' }, { st: 'sprint' }, { st: 'block' }, ...(w === 'fists' ? [] : [0, 1].map((atk) => ({ st: 'atk', atk, ph: 0.3 })))]) {
    const r = await page.evaluate((o) => window.bench.pose({ ph: 0.25, atk: 0, ...o }), o);
    const hits = r.hits.filter((h) => h.cm > TOL && /shield|escudo/i.test(h.arma));
    if (hits.length) shFails.push(`${blade || w} ${o.st}: ${hits.map((h) => `${h.arma}→${h.cuerpo} ${h.cm}`).join(', ')}`);
  }
}
await page.evaluate(() => window.bench.set({ shield: '' }));
check('escudo: en el brazo con puños o arma de una mano, a la espalda con dos manos; sin atravesar el cuerpo', shFails.length === 0, shFails.slice(0, 4).join(' | ') || shPlace.join(', '));

check('sin errores en la página', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} comprobaciones correctas`);
process.exit(bad.length ? 1 : 0);
