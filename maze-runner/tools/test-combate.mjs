/* M7A — Combate avanzado: prueba automática del núcleo.
   Parte 1 (Node): los arcos de golpe son coherentes y cada familia tiene
   pesado, guardia y esquivas por peso.
   Parte 2 (navegador, el juego real con g.update a mano):
     1 El daño sale cuando la hoja llega (no al empezar) y no a distancia
     2 Un muro entre medias frena la hoja: no daña a lo de detrás
     3 Mantener ATACAR = golpe pesado: se carga, pega más y cuesta más
     4 Combo de ligeros con ventana; no hay cadena infinita
     5 Guardia: tocar ESQUIVA sin dirección la sube; parada justo a tiempo
       (sin daño, criatura aturdida y expuesta, contraataque más fuerte)
     6 Bloqueo fuera de la ventana: para una parte a cambio de aguante;
       sin aguante, guardia rota
     7 Los ataques imparables rompen la guardia
     8 Esquivas por peso: ligera más larga, pesada más corta y cara;
       invulnerable sólo un instante; no atraviesa criaturas
     9 El aguante no se recupera mientras atacas
    10 Las criaturas sin turno de ataque rondan en vez de apilarse delante
    11 Aviso de ataque sobre la criatura: ámbar (se para) / rojo (imparable)
    12 En un pasillo estrecho los tajos anchos pasan a estocada o tajo vertical
   Requiere servidor en :8010. Uso: node tools/test-combate.mjs */
import puppeteer from 'puppeteer-core';
import { validateStrikes, STRIKES_1H, STRIKES_2H } from '../src/strikes.js';
import { HEAVY, GUARD, DODGES, MOVES } from '../src/combat.js';
import * as K from '../src/combatkit.js';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

/* ============================================================ Node */
{
  const errs = validateStrikes();
  t('Arcos de golpe coherentes (agarre al alcance del brazo, orden del recorrido)', errs.length === 0, errs.join(' · ') || `${Object.keys(STRIKES_1H).length} a una mano, ${Object.keys(STRIKES_2H).length} a dos`);
  const keys = Object.keys(MOVES);
  const noH = keys.filter((k) => !HEAVY[k]), noG = keys.filter((k) => !GUARD[k]);
  t('Cada familia tiene golpe pesado y guardia propios', !noH.length && !noG.length, `${keys.length} familias${noH.length ? ' · sin pesado: ' + noH : ''}${noG.length ? ' · sin guardia: ' + noG : ''}`);
  const okD = DODGES.light.roll.dur < DODGES.heavy.roll.dur && DODGES.light.roll.speed > DODGES.heavy.roll.speed && DODGES.light.roll.iframes > DODGES.heavy.roll.iframes && DODGES.light.roll.cost < DODGES.heavy.roll.cost;
  t('Esquivas por peso: ligera rápida y barata, pesada lenta y cara', okD, JSON.stringify({ l: DODGES.light.roll, h: DODGES.heavy.roll }));
  const heavier = keys.filter((k) => HEAVY[k].dmg > Math.max(...MOVES[k].map((m) => m.dmg)));
  t('El pesado pega más que cualquier ligero de su familia', heavier.length === keys.length, `${heavier.length}/${keys.length}`);
}

{
  // kit de la 7B: modificadores, recargas, efectos y registro de habilidades
  const p = { stamina: 50 };
  const base = K.mod(p, 'dmg');
  K.addMod(p, 'clase:prueba', { dmg: 1.2, guardCost: 0.8 });
  K.addMod(p, 'pasiva:prueba', { dmg: 1.5 });
  const two = K.mod(p, 'dmg');
  K.removeMod(p, 'pasiva:prueba');
  const one = K.mod(p, 'dmg');
  K.addEffect(p, 'animo', 2, { mods: { atkSpeed: 1.25 } });
  const fxOn = K.hasEffect(p, 'animo') && K.mod(p, 'atkSpeed') === 1.25;
  K.tickKit(p, 2.1);
  const fxOff = !K.hasEffect(p, 'animo') && K.mod(p, 'atkSpeed') === 1;
  let used = 0;
  K.registerSkill({ id: 'prueba', cd: 3, cost: 10, use: () => { used++; } });
  const game = { player: p, events: null };
  const a = K.useSkill(game, 'prueba'), b = K.useSkill(game, 'prueba');
  K.tickKit(p, 3.01);
  const c = K.useSkill(game, 'prueba');
  delete K.SKILLS.prueba;
  t('Base de la 7B: modificadores por fuente (se suman y se quitan)', base === 1 && Math.abs(two - 1.8) < 1e-9 && one === 1.2, `${base} → ${two} → ${one}`);
  t('Base de la 7B: efectos con duración y sus modificadores caducan', fxOn && fxOff);
  t('Base de la 7B: habilidades con recarga y coste de aguante', a && !b && c && used === 2 && p.stamina === 30, JSON.stringify({ a, b, c, used, st: p.stamina }));
}

/* ============================================================ navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|supabase/i.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 900, height: 450 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.type('#inpName', 'Combate');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(async () => {
  const g = window.__maze.game;
  g.skipIntro(true);
  g.pause();
  window.__inv = await import('/src/inventory.js');
  // paso fijo (sin la cámara lenta ni la micro-pausa del bucle real)
  window.__step = (sec, each) => { for (let k = 0; k < Math.round(sec / 0.02); k++) { g.state = 'play'; g.update(0.02); each?.(); } g.state = 'paused'; };
  // azar con semilla (críticos y variación del daño) para comparar golpes
  window.__seed = (a) => { Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  window.__ev = []; for (const k of ['combat.hit', 'combat.parry', 'combat.wall', 'combat.charged']) g.events.on(k, (d) => window.__ev.push([k, g.time, d]));
  window.__equip = (id) => {
    const p = g.player, inv = window.__inv;
    if (!p.weapons.includes('machete')) p.weapons.push('machete');
    if (id) inv.equipNew(g, inv.makeInstance(p, id, { rar: 'comun', aff: [] }));
    p.weapon = 'machete'; g.syncGear(true);
  };
  // duelo: el jugador en el centro del Área mirando a +x, una criatura delante
  window.__duel = (dist = 1.9, ang = 0) => {
    const p = g.player, w = g.world;
    p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.z = 0; p.dir = p.body = ang; p.health = p.maxHealth; p.stamina = p.maxStamina || 100;
    p.atk = null; p.dodge = null; p.guard = null; p.graceT = 0; p.comboNext = 0; p.stamPause = 0; p.dodgeCd = 0; p.guardBreakT = 0; p.counterT = 0;
    const gv = g.grievers.find((x) => x.floor === 0 && !x.dead);
    for (const o of g.grievers) if (o !== gv && o.floor === 0) o.sleep();
    gv.variant = 'comun'; gv.elite = false;
    gv.wake(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist, 110);
    gv.hp = gv.maxHp = 5000; gv.atk = null; gv.attackCd = 99; gv.stun = 0; gv.exposedT = 0;
    window.__pin = { gv, x: gv.x, y: gv.y };
    window.__ev.length = 0;
    return gv;
  };
  // la criatura del duelo se queda quieta donde se puso (su IA no la mueve)
  window.__hold = (gv) => { gv.atk = null; gv.attackCd = 99; gv.vx = 0; gv.vy = 0; const P = window.__pin; if (P && P.gv === gv) { gv.x = P.x; gv.y = P.y; } };
});

// ---------------------------------------------------------------- 1
const r1 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  window.__equip('espada_peregrino');
  // a 1,9 m: el golpe llega y el daño sale durante el impacto, no al pulsar
  let gv = window.__duel(1.9);
  const hp0 = gv.hp;
  g.combat.startMove(0);
  const m = p.atk.move; let tHit = null, tt = 0;
  while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); if (tHit == null && gv.hp < hp0) tHit = +tt.toFixed(2); }
  const near = { dmg: Math.round(hp0 - gv.hp), tHit, wind: m.wind };
  // a 4 m: ni con el paso del golpe llega → nada
  gv = window.__duel(4.0);
  const hp1 = gv.hp; g.combat.startMove(0); tt = 0;
  while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); }
  const far = { dmg: Math.round(hp1 - gv.hp) };
  // de lado (90°): el golpe no corrige tanto → nada
  gv = window.__duel(1.6, 0); gv.x = p.x; gv.y = p.y + 1.6; gv.wake(gv.x, gv.y, 110); window.__pin = { gv, x: gv.x, y: gv.y }; window.__hold(gv);
  const hp2 = gv.hp; g.combat.startMove(0); tt = 0;
  while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); }
  const side = { dmg: Math.round(hp2 - gv.hp) };
  return { near, far, side };
});
t('El daño sale cuando la hoja llega (después de la preparación)', r1.near.dmg > 0 && r1.near.tHit > r1.near.wind, JSON.stringify(r1.near));
t('A 4 m el golpe no alcanza: sin daño a distancia', r1.far.dmg === 0, JSON.stringify(r1.far));
t('Una criatura a un lado (90°) no recibe el golpe dado al frente', r1.side.dmg === 0, JSON.stringify(r1.side));

const r1b = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const K = await import('/src/combatkit.js');
  window.__equip('espada_peregrino');
  const hit = () => { const gv = window.__duel(1.9); const hp0 = gv.hp; g.combat.startMove(0); let tt = 0; while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); } return hp0 - gv.hp; };
  let a = 0, b = 0; window.__seed(11); for (let k = 0; k < 4; k++) a += hit();
  K.addMod(p, 'prueba', { dmg: 2 }); window.__seed(11); for (let k = 0; k < 4; k++) b += hit(); K.removeMod(p, 'prueba');
  return { a: Math.round(a), b: Math.round(b) };
});
t('Los modificadores de la 7B llegan al golpe real (×2 daño)', r1b.b > r1b.a * 1.7 && r1b.b < r1b.a * 2.6, JSON.stringify(r1b));

// ---------------------------------------------------------------- 2
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  window.__equip('mandoble_ruinas');
  // busca un muro fino cerca de la salida: jugador delante, criatura detrás
  const sx = w.spawn.x, sy = w.spawn.y;
  let spot = null;
  // sólo muros altos (a la altura del golpe, no un cajón por el que pasa la hoja)
  const pk0 = w.pkCtx; w.pkCtx = { who: 'player', z: 1.2, crouch: false };
  for (let r = 3; r < 140 && !spot; r += 1.5) {
    for (let k = 0; k < 24 && !spot; k++) {
      const ang = (k / 24) * Math.PI * 2;
      const px = sx + Math.cos(ang) * r, py = sy + Math.sin(ang) * r;
      if (w.circleBlocked(0, px, py, 0.45)) continue;
      for (let q = 0; q < 8 && !spot; q++) {
        const a2 = (q / 8) * Math.PI * 2, fx = Math.cos(a2), fy = Math.sin(a2);
        // pared a 0,7–1,0 m y hueco libre detrás a ≤ 2 m
        let wallAt = null, freeAt = null;
        for (let s = 0.3; s <= 3.0; s += 0.05) {
          const b = w.circleBlocked(0, px + fx * s, py + fy * s, 0.02);
          if (b && wallAt == null) wallAt = s;
          if (!b && wallAt != null && !w.circleBlocked(0, px + fx * (s + 0.55), py + fy * (s + 0.55), 0.5)) { freeAt = s + 0.55; break; }
        }
        // un muro de verdad (no un poste): también tapado a ±0,7 m de lado
        const wide = wallAt != null && [-0.7, -0.35, 0.35, 0.7].every((o) => { for (let s = 0.3; s <= wallAt + 0.3; s += 0.05) if (w.circleBlocked(0, px + fx * s - fy * o, py + fy * s + fx * o, 0.02)) return true; return false; });
        if (wide && wallAt > 0.6 && wallAt < 1.0 && freeAt && freeAt < 3.0 && !w.hasLineOfSight(0, px, py, px + fx * freeAt, py + fy * freeAt, 3)) spot = { px, py, a2, freeAt, wallAt };
      }
    }
  }
  w.pkCtx = pk0;
  if (!spot) return { spot: null };
  const gv = window.__duel(1.5);
  p.x = spot.px; p.y = spot.py; p.dir = p.body = spot.a2;
  gv.wake(p.x + Math.cos(spot.a2) * spot.freeAt, p.y + Math.sin(spot.a2) * spot.freeAt, 110); window.__pin = { gv, x: gv.x, y: gv.y }; window.__hold(gv);
  const hp0 = gv.hp;
  g.combat.startMove(0); let tt = 0; const anim = p.atk?.move.anim, x0 = p.x, y0 = p.y; let stopped = false, maxH = 0;
  while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); if (p.atk?.bladeStopped) stopped = true; }
  return { anim, moved: +Math.hypot(p.x - x0, p.y - y0).toFixed(2), stopped, seed: g.seed, spot: { wall: +spot.wallAt.toFixed(2), behind: +spot.freeAt.toFixed(2) }, dmg: Math.round(hp0 - gv.hp), wall: window.__ev.some((e) => e[0] === 'combat.wall') };
});
// (la semilla del mapa es la fecha: el muro cambia cada día; si choca cerca del
// puño la hoja se frena igual, sin chispas: wallStrike con f < 0,4)
t('Un muro entre medias frena la hoja (sin daño detrás)', r2.spot && r2.dmg === 0 && (r2.wall || r2.stopped), JSON.stringify(r2));

// ---------------------------------------------------------------- 3
const r3 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  // ligero (tocar)
  // f7c4: aguante lleno antes de cada golpe. Antes el ligero salía a veces «cansado» (×0,7,
  // combat.js) según lo que dejaban las pruebas anteriores, y sólo así superaba el ×1,8.
  const full = () => { p.stamina = p.maxStamina ?? p.staminaMax ?? p.stamina; };
  full();
  let gv = window.__duel(1.8); let hp0 = gv.hp, s0 = p.stamina; window.__seed(5);
  inp.press.attack = true; inp.attackHeld = true; window.__step(0.06); inp.attackHeld = false;
  let tt = 0; while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; window.__hold(gv); }
  const light = { dmg: Math.round(hp0 - gv.hp), cost: +(s0 - p.stamina).toFixed(1) };
  // pesado cargado (mantener 1,2 s)
  full();
  gv = window.__duel(1.8); hp0 = gv.hp; s0 = p.stamina; window.__seed(5);
  inp.press.attack = true; inp.attackHeld = true;
  let heavy = false, charging = false;
  window.__step(1.2, () => { window.__hold(gv); if (p.atk?.heavy) heavy = true; if (p.atk?.charging) charging = true; });
  const hpHeld = gv.hp;
  inp.attackHeld = false; tt = 0;
  while (p.atk && tt < 3) { window.__step(0.02); tt += 0.02; window.__hold(gv); }
  const charged = window.__ev.some((e) => e[0] === 'combat.charged');
  return { light, heavy: { dmg: Math.round(hp0 - gv.hp), cost: +(s0 - p.stamina).toFixed(1), isHeavy: heavy, charging, noDmgWhileHolding: hpHeld === hp0, charged } };
});
t('Tocar ATACAR = golpe ligero', r3.light.dmg > 0, JSON.stringify(r3.light));
t('Mantener ATACAR = pesado: se carga (sin daño mientras se mantiene) y suelta al soltar', r3.heavy.isHeavy && r3.heavy.charging && r3.heavy.noDmgWhileHolding && r3.heavy.charged, JSON.stringify(r3.heavy));
// diseño: pesado = su golpe base × hasta 1,55 por carga → ~1,75× el ligero fresco
t('El pesado cargado pega bastante más y cuesta más aguante', r3.heavy.dmg > r3.light.dmg * 1.6 && r3.heavy.cost > r3.light.cost, `ligero ${r3.light.dmg}/${r3.light.cost} · pesado ${r3.heavy.dmg}/${r3.heavy.cost}`);

// ---------------------------------------------------------------- 4
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  const gv = window.__duel(1.8);
  const seq = [];
  // machacar el botón: cada golpe entra en la ventana del anterior; tras el
  // último del combo hay una pausa (no se encadena eternamente)
  let tt = 0;
  while (tt < 3) {
    inp.press.attack = true;
    window.__step(0.04, () => window.__hold(gv)); tt += 0.04;
    if (p.atk && (seq.length === 0 || seq[seq.length - 1].id !== p.atk.id)) seq.push({ id: p.atk.id, i: p.atk.i, t: +tt.toFixed(2) });
  }
  const list = p.atk?.list?.length || 3;
  const resets = seq.filter((s, k) => k > 0 && s.i === 0).length;
  const gaps = seq.slice(1).map((s, k) => +(s.t - seq[k].t).toFixed(2));
  return { n: seq.length, idx: seq.map((s) => s.i).join(''), resets, gaps, list };
});
t('Combo: los golpes encadenan 0→1→2… y vuelve a empezar tras el último', r4.idx.startsWith('012') && r4.resets >= 1, JSON.stringify(r4));

// ---------------------------------------------------------------- 5
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  const gv = window.__duel(1.6);
  // tocar ESQUIVA sin dirección y mantenerla: sube la guardia
  inp.moveX = 0; inp.moveY = 0;
  inp.press.dodge = true; inp.dodgeHeld = true;
  window.__step(0.04, () => window.__hold(gv));
  const guardUp = !!p.guard;
  // el golpe llega justo al subirla: parada
  gv.atk = { kind: 'swipe', ph: 'strike', t: 0 };
  const h0 = p.health;
  g.damagePlayer(25, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  const parry = { lost: h0 - p.health, stun: +(gv.stun || 0).toFixed(2), exposed: gv.exposedT > 0, counter: p.counterT > 0, ev: window.__ev.some((e) => e[0] === 'combat.parry') };
  inp.dodgeHeld = false; window.__step(0.04, () => window.__hold(gv));
  // contraataque: más daño que un golpe normal contra una criatura expuesta
  const hpA = gv.hp;
  inp.press.attack = true; window.__step(0.02);
  const kind = p.atk?.special;
  let tt = 0; while (p.atk && tt < 2) { window.__step(0.02); tt += 0.02; gv.atk = null; gv.attackCd = 99; }
  return { guardUp, parry, counter: { kind, dmg: Math.round(hpA - gv.hp) } };
});
t('Tocar ESQUIVA sin dirección sube la guardia', r5.guardUp);
t('Parada a tiempo: sin daño, criatura aturdida y expuesta, ventana de contraataque', r5.parry.lost === 0 && r5.parry.stun > 0.5 && r5.parry.exposed && r5.parry.counter && r5.parry.ev, JSON.stringify(r5.parry));
t('Contraataque tras la parada: golpe especial y fuerte', r5.counter.kind === 'counter' && r5.counter.dmg > r1.near.dmg * 1.3, JSON.stringify(r5.counter) + ` (normal ${r1.near.dmg})`);

// ---------------------------------------------------------------- 6 y 7
const r6 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  const out = {};
  // bloqueo (guardia alzada hace rato): para una parte, cuesta aguante
  let gv = window.__duel(1.6);
  inp.press.dodge = true; inp.dodgeHeld = true; window.__step(0.6, () => window.__hold(gv));
  gv.atk = { kind: 'swipe', ph: 'strike', t: 0 };
  let h0 = p.health, s0 = p.stamina;
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  out.block = { up: !!p.guard, lost: +(h0 - p.health).toFixed(1), stam: +(s0 - p.stamina).toFixed(1) };
  // sin aguante: guardia rota
  p.graceT = 0; p.stamina = 3; p.hitT = 0;
  if (!p.guard) { inp.press.dodge = true; window.__step(0.6, () => window.__hold(gv)); }
  gv.atk = { kind: 'swipe', ph: 'strike', t: 0 };
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  out.broken = { guard: !!p.guard, breakT: p.guardBreakT > 0 };
  inp.dodgeHeld = false; window.__step(0.1);
  // sin guardia, el mismo golpe
  gv = window.__duel(1.6); p.graceT = 0; h0 = p.health;
  gv.atk = { kind: 'swipe', ph: 'strike', t: 0 };
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  out.bare = { lost: +(h0 - p.health).toFixed(1) };
  // imparable (embestida): rompe la guardia aunque esté alzada a tiempo
  gv = window.__duel(1.6);
  inp.press.dodge = true; inp.dodgeHeld = true; window.__step(0.04, () => window.__hold(gv));
  gv.atk = { kind: 'charge', ph: 'strike', t: 0 };
  h0 = p.health; p.graceT = 0;
  g.damagePlayer(30, 1, Math.cos(p.dir), Math.sin(p.dir), gv);
  out.unblock = { lost: +(h0 - p.health).toFixed(1), guard: !!p.guard, breakT: p.guardBreakT > 0 };
  inp.dodgeHeld = false; window.__step(0.1);
  return out;
});
t('Bloqueo: para una parte del golpe a cambio de aguante', r6.block.up && r6.block.lost < r6.bare.lost && r6.block.stam > 0, JSON.stringify({ ...r6.block, sinGuardia: r6.bare.lost }));
t('Sin aguante la guardia se rompe', !r6.broken.guard && r6.broken.breakT, JSON.stringify(r6.broken));
t('Los ataques imparables (embestida) rompen la guardia y hacen daño', !r6.unblock.guard && r6.unblock.breakT && r6.unblock.lost > 0, JSON.stringify(r6.unblock));

// ---------------------------------------------------------------- 8
const r8 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  const out = {};
  const run = (armor) => {
    window.__equip('espada_peregrino');
    p.armor = armor; window.__inv.reconcile(g); g.syncGear?.(true);
    const gv = window.__duel(6, Math.PI);   // la criatura lejos, detrás
    const x0 = p.x, y0 = p.y, s0 = p.stamina;
    inp.keys.add('KeyW');   // hacia delante: voltereta
    inp.press.dodge = true;
    let inv = 0, tt = 0, kind = null;
    window.__step(0.02); kind = p.dodge?.kind; const D = { ...p.dodge };
    while (p.dodge && tt < 1.5) { if (g.combat.invulnerable && !(p.graceT > 0)) inv += 0.02; window.__step(0.02); tt += 0.02; window.__hold(gv); }
    inp.keys.delete('KeyW');
    return { kind, reach: +(D.speed * D.dur).toFixed(2), dist: +Math.hypot(p.x - x0, p.y - y0).toFixed(2), dur: +tt.toFixed(2), iframes: +inv.toFixed(2), cost: +(s0 - p.stamina).toFixed(1), kg: p.gearMods?.kg };
  };
  out.light = run({});
  out.heavy = run({ head: 'casco_brann', torso: 'alpha', arms: 'bracers', hands: 'guantes_brann', legs: 'pantalon_brann', feet: 'botas_brann' });
  // no atraviesa criaturas: voltereta contra una a 1,4 m
  p.armor = {}; window.__inv.reconcile(g); g.syncGear?.(true);
  const gv = window.__duel(6, Math.PI);
  inp.keys.add('KeyW'); inp.press.dodge = true;
  window.__step(0.02);
  inp.keys.delete('KeyW');
  // la criatura, justo en la trayectoria de la voltereta (a 1,2 m), sin sujetarla
  const ux = p.dodge.dx, uy = p.dodge.dy;
  gv.wake(p.x + ux * 1.2, p.y + uy * 1.2, 110); window.__pin = null; window.__hold(gv);
  let minD = 9, tt = 0;
  while (p.dodge && tt < 1.5) { minD = Math.min(minD, Math.hypot(p.x - gv.x, p.y - gv.y)); window.__step(0.02); tt += 0.02; window.__hold(gv); }
  const ahead = (p.x - gv.x) * ux + (p.y - gv.y) * uy;
  out.through = { minD: +minD.toFixed(2), passed: ahead > 0.2, bodyR: +((p.radius || 0.28) + (gv.rad || 0.7) * 0.72 * 0.95).toFixed(2) };
  return out;
});
t('Esquiva con dirección: voltereta', r8.light.kind === 'roll', JSON.stringify(r8.light));
t('Con armadura pesada la esquiva llega menos lejos, es más lenta y cuesta más', r8.heavy.cost > r8.light.cost && r8.heavy.reach < r8.light.reach && r8.heavy.kg > 16 && r8.light.dist > 1.5, `ligera ${JSON.stringify(r8.light)} · pesada ${JSON.stringify(r8.heavy)}`);
t('Invulnerable sólo un instante (menos que la esquiva entera)', r8.light.iframes > 0.1 && r8.light.iframes < r8.light.dur * 0.75 && r8.heavy.iframes < r8.light.iframes, `${r8.light.iframes}/${r8.light.dur} · pesada ${r8.heavy.iframes}`);
t('La voltereta no atraviesa a la criatura (como mucho la rodea)', r8.through.minD > r8.through.bodyR - 0.12, JSON.stringify(r8.through));

// ---------------------------------------------------------------- 9
const r9 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  const gv = window.__duel(1.8);
  p.stamina = 50;
  const samples = [];
  let tt = 0;
  while (tt < 1.4) { inp.press.attack = true; window.__step(0.04, () => window.__hold(gv)); tt += 0.04; samples.push(p.stamina); }
  const rising = samples.slice(1).filter((s, k) => s > samples[k] + 0.01).length;
  // al parar, vuelve a subir (tras la pausa)
  const s0 = p.stamina; window.__step(1.6, () => window.__hold(gv));
  return { rising, after: +(p.stamina - s0).toFixed(1), spent: +(50 - s0).toFixed(1) };
});
t('El aguante no se recupera mientras golpeas; sí al parar', r9.rising === 0 && r9.after > 3 && r9.spent > 10, JSON.stringify(r9));

// ---------------------------------------------------------------- 10
const r10 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  window.__equip('espada_peregrino');
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.dir = p.body = 0; p.health = p.maxHealth = 9999; p.graceT = 0; p.atk = null; p.guard = null;
  const pool = g.grievers.filter((x) => x.floor === 0 && !x.dead).slice(0, 4);
  for (const o of g.grievers) if (o.floor === 0 && !pool.includes(o)) o.sleep();
  pool.forEach((o, k) => { o.variant = 'comun'; o.elite = false; o.wake(p.x + 4.5 + k * 0.5, p.y + (k - 1.5) * 0.9, 110); o.hp = o.maxHp = 5000; });
  let maxSame = 0, circled = 0; const starts = []; const seen = new Set();
  window.__step(10, () => {
    p.health = 9999; p.x = w.spawn.x; p.y = w.spawn.y; p.graceT = 0;
    let striking = 0;
    for (const o of pool) {
      if (o.atk && o.atk.phase === 'strike') striking++;
      if (o.atk && !seen.has(o.atk)) { seen.add(o.atk); starts.push(g.time); }
      if (o.waitT > g.time && !o.atk && Math.hypot(o.x - p.x, o.y - p.y) < 4.4) circled++;
    }
    maxSame = Math.max(maxSame, striking);
  });
  let minGap = 9; for (let k = 1; k < starts.length; k++) minGap = Math.min(minGap, starts[k] - starts[k - 1]);
  const ds = pool.map((o) => +Math.hypot(o.x - p.x, o.y - p.y).toFixed(2));
  return { attacks: starts.length, minGap: +minGap.toFixed(2), maxStriking: maxSame, circled, ds, diff: g.difficulty };
});
t('Con 4 criaturas los ataques llegan de uno en uno (respiro entre inicios)', r10.attacks >= 3 && r10.minGap >= 0.45 && r10.maxStriking <= 1, JSON.stringify(r10));
t('Las que esperan turno rondan alrededor en vez de apilarse delante', r10.circled > 0, JSON.stringify(r10));

// ---------------------------------------------------------------- 11 y 12
const r11 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, w = g.world;
  const R = await import('/src/rules.js');
  window.__equip('espada_peregrino');
  // aviso: ámbar para un zarpazo, rojo para una embestida (imparable)
  const gv = window.__duel(3);
  const FX = () => { g.renderer._dt = 0.016; g.renderer.render(g); return g.renderer.combatFx; };
  gv.atk = { kind: 'swipe', phase: 'wind', t: 0.2, wind: 0.42, dur: 0.13, rec: 0.35, dx: -1, dy: 0 };
  let fx = FX(); const amber = { shown: fx.shown, red: fx.pool[0].material.map === fx.tex.red };
  gv.atk = { kind: 'charge', phase: 'wind', t: 0.2, wind: 0.85, dur: 0.6, rec: 1, dx: -1, dy: 0 };
  fx = FX(); const red = { shown: fx.shown, red: fx.pool[0].material.map === fx.tex.red };
  gv.atk = null; fx = FX(); const none = fx.shown;
  // pasillo estrecho: el tajo pasa a estocada
  let spot = null;
  for (let r = 4; r < 160 && !spot; r += 1) for (let k = 0; k < 32 && !spot; k++) {
    const a = (k / 32) * Math.PI * 2;
    p.x = w.spawn.x + Math.cos(a) * r; p.y = w.spawn.y + Math.sin(a) * r;
    if (w.circleBlocked(0, p.x, p.y, 0.45)) continue;
    g._spaceW = null; g.time += 1;
    const wd = R.spaceWidth(g);
    if (wd < 2.0) spot = { x: p.x, y: p.y, wd };
  }
  let narrow = null;
  if (spot) {
    for (const o of g.grievers) if (o.floor === 0) o.sleep();
    p.atk = null; p.stamina = 100; g.combat.startMove(0);
    narrow = { wd: +spot.wd.toFixed(2), anim: p.atk?.move.anim, flag: !!p.atk?.move.narrow };
    p.atk = null;
  }
  p.x = w.spawn.x; p.y = w.spawn.y; g._spaceW = null; g.time += 1;
  p.atk = null; g.combat.startMove(0); const open = p.atk?.move.anim; p.atk = null;
  return { amber, red, none, narrow, open };
});
t('Aviso de ataque: ámbar si se puede parar, rojo si es imparable', r11.amber.shown === 1 && !r11.amber.red && r11.red.shown === 1 && r11.red.red && r11.none === 0, JSON.stringify(r11));
t('En un pasillo estrecho el tajo ancho se vuelve estocada (en abierto, tajo)', r11.narrow && r11.narrow.anim === 'thrust' && r11.narrow.flag && r11.open === 'slashR', JSON.stringify({ narrow: r11.narrow, open: r11.open }));

// ---------------------------------------------------------------- 13 · arco
const r12 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world, inp = g.input;
  for (const o of g.grievers) if (o.floor === 0) o.sleep();
  if (!p.weapons.includes('bow')) p.weapons.push('bow');
  p.weapon = 'bow'; p.arrows = 99; p.arrowType = 'flecha_comun'; g.syncGear(true);
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.dir = p.body = 0; p.pitch = 0; p.dodge = null;
  window.__seed(77);
  const shoot = (hold) => {
    p.stamina = p.maxStamina || 100; p.stamPause = 0; p.dir = 0;
    inp._hold('cap', true); window.__step(hold, () => { p.dir = 0; });
    g.state = 'play'; g.updateHud(0.02); g.state = 'paused';
    const fullT = p.drawFullT || 0, st = p.stamina, ready = document.getElementById('btnAttack')?.classList.contains('bowready');
    inp._hold('cap', false); window.__step(0.04);
    const a = g.combat.arrows[g.combat.arrows.length - 1];
    return { dev: Math.abs(Math.atan2(a.vy, a.vx)), prepared: !!a.prepared, dmg: a.dmgMax, fullT, st, ready };
  };
  const quick = [], prep = [];
  for (let k = 0; k < 8; k++) quick.push(shoot(0.22));
  for (let k = 0; k < 4; k++) prep.push(shoot(1.6));
  const tired = shoot(5.5);
  const R = inp.constructor.padRoom(880, 300, 900, 450);
  p.weapon = 'machete'; g.syncGear(true);
  const mx = (L, f) => Math.max(...L.map(f));
  return {
    quickMaxDev: +mx(quick, (x) => x.dev).toFixed(4), quickPrepared: quick.some((x) => x.prepared),
    prepMaxDev: +mx(prep, (x) => x.dev).toFixed(4), prepAll: prep.every((x) => x.prepared), prepReady: prep.every((x) => x.ready),
    dmgQuick: Math.round(quick[0].dmg), dmgPrep: Math.round(prep[0].dmg),
    tiredPrepared: tired.prepared, tiredStam: Math.round(tired.st), tiredMax: Math.round(p.maxStamina || 100), padRight: R.r, padLeft: R.l,
  };
});
t('Arco: disparo rápido (poca tensión) se desvía; preparado (a tope) sale exacto y con más daño', r12.quickMaxDev > 0.01 && !r12.quickPrepared && r12.prepAll && r12.prepMaxDev < 0.003 && r12.dmgPrep > r12.dmgQuick && r12.prepReady, JSON.stringify(r12));
t('Arco: mantenerlo a tope demasiado cansa (aguante) y deja de ser preparado', !r12.tiredPrepared && r12.tiredStam < r12.tiredMax - 5, JSON.stringify({ tiredPrepared: r12.tiredPrepared, stam: r12.tiredStam, max: r12.tiredMax }));  // M7B: el máximo depende de RES
t('Arco: el joystick de apuntar se adapta al borde (ATACAR pegado a la derecha)', r12.padRight === 40 && r12.padLeft === 85, JSON.stringify({ r: r12.padRight, l: r12.padLeft }));

// ---------------------------------------------------------------- 14 · fijación
const r13 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, inp = g.input;
  window.__equip('espada_peregrino');
  const gv = window.__duel(5, 0.7);
  p.dir = p.body = 0; p.lookT = 9;
  // doble toque en la zona de cámara (derecha) del lienzo
  const cv = g.renderer.renderer?.domElement || document.querySelector('canvas');
  const R = cv.getBoundingClientRect(), x = R.left + R.width * 0.75, y = R.top + R.height * 0.4;
  const ev = (type, id) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  ev('pointerdown', 41); ev('pointerup', 41); ev('pointerdown', 42); ev('pointerup', 42);
  const pressed = inp.press.lockOn;
  window.__step(0.04, () => window.__hold(gv));
  const locked = p.lockOn === gv;
  window.__step(1.2, () => { window.__hold(gv); });
  const want = Math.atan2(gv.y - p.y, gv.x - p.x);
  const turned = Math.abs(Math.atan2(Math.sin(want - p.dir), Math.cos(want - p.dir)));
  // mover la cámara a mano manda: el giro se pausa
  const d0 = p.dir;
  window.__step(0.6, () => { window.__hold(gv); inp.lookX -= 0.03; });
  const manual = p.dir - d0;
  // la cámara encuadra a la fijada
  if (g.renderer._ctxC) g.renderer._ctxC.t = 0;
  g.renderer._dt = 0.016; g.renderer.render(g);
  const cam = g.renderer._ctxC ? { fight: +g.renderer._ctxC.fight.toFixed(2) } : null;
  // si muere, se suelta sola
  gv.dead = true; window.__step(0.1); const dropped = p.lockOn === null; gv.dead = false;
  // L sin nada delante: no fija
  for (const o of g.grievers) if (o.floor === 0) o.sleep();
  inp.press.lockOn = true; window.__step(0.04); const none = p.lockOn;
  return { pressed, locked, turned: +turned.toFixed(3), manual: +manual.toFixed(3), cam, dropped, none: none === null };
});
t('Fijación: doble toque en la zona de cámara fija la criatura y la cámara gira hacia ella', r13.pressed && r13.locked && r13.turned < 0.08 && r13.cam && r13.cam.fight >= 0.6, JSON.stringify(r13));
t('Fijación: mover la cámara a mano manda; se suelta si muere; sin nada delante no fija', r13.manual < -0.2 && r13.dropped && r13.none, JSON.stringify(r13));

t('Sin errores en la consola', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
