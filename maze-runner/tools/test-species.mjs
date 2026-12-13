/* Misión 6B, parte 1 (§17–31) — especies, comportamientos, población, guaridas y botín.
   1) En Node: catálogo, población determinista, callejones con contenido, nada en la Región 1.
   2) En el navegador (juego completo): cada comportamiento por separado (presa, territorial,
      dormida, estatua, manada que rodea y se retira, carroñero, embestida contra el muro,
      emboscada), día/noche, botín por especie y regla de equipo básico, guaridas y alijos
      con guardado, partidas antiguas, modelos 3D y métricas.
   Uso: node tools/test-species.mjs   (servidor en :8010) */
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { World } from '../src/world.js';
import { SPECIES, SPECIES_IDS, LEGACY_SPECIES, validateSpecies, speciesFor } from '../src/data/species.js';
import { VARIANTS, ATTACKS } from '../src/entities.js';

let fails = 0, n = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) fails++; console.log(`${c ? '✅' : '❌'} ${msg}${extra ? ' — ' + extra : ''}`); };

/* ---------------------------------------------------------------- 1. Node */
const errs = validateSpecies(Object.keys(ATTACKS), Object.keys(VARIANTS));
ok(!errs.length, 'catálogo de especies válido (ataques, variantes base, comportamientos, siluetas únicas)', errs.join('; '));
const total = SPECIES_IDS.length + Object.keys(LEGACY_SPECIES).length;
const visitors = SPECIES_IDS.filter(id=>SPECIES[id].layer===3).length;
ok(total-visitors >= 15 && total-visitors <= 25 && visitors === 3, `catálogo base y 3 visitantes: ${total}`, `${SPECIES_IDS.length} nuevas + ${Object.keys(LEGACY_SPECIES).length} de antes`);
const behs = new Set(); for (const S of Object.values(SPECIES)) for (const k of ['day', 'night']) for (const b of S[k].beh) behs.add(b);
ok(behs.size === 10, `los 10 comportamientos están en uso (${behs.size})`, [...behs].join(', '));
const dn = SPECIES_IDS.filter((id) => { const S = SPECIES[id]; return S.day.act !== S.night.act || S.day.beh.join() !== S.night.beh.join() || S.day.hidden !== S.night.hidden || (S.day.atk.far || null) !== (S.night.atk.far || null); });
ok(dn.length === SPECIES_IDS.length, `día y noche cambian la conducta, no sólo cifras: ${dn.length}/${SPECIES_IDS.length}`);
for (const b of ['bosque', 'pantano', 'ruinas', 'cavernas', 'fortaleza']) ok(speciesFor(b, 3).length >= 4, `bioma ${b}: ${speciesFor(b, 3).length} especies propias`, speciesFor(b, 3).join(', '));

const w1 = new World(12345), w2 = new World(12345);
const j1 = JSON.stringify({ s: w1.pop.allSpawns(), l: w1.pop.lairs, t: w1.pop.stashes }), j2 = JSON.stringify({ s: w2.pop.allSpawns(), l: w2.pop.lairs, t: w2.pop.stashes });
ok(j1 === j2, 'población determinista con la semilla');
const P = w1.pop;
ok(P.allSpawns().length >= 80, `criaturas de especie: ${P.allSpawns().length}`);
ok(P.encounters.length >= 50, `encuentros naturales: ${P.encounters.length}`, Object.entries(P.encounters.reduce((a, e) => ((a[e.type] = (a[e.type] || 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', '));
ok(new Set(P.encounters.map((e) => e.type)).size >= 6, 'tipos de encuentro: manada, guarida, pasto, carroña, cofre vigilado, emboscada, durmiente');
ok(P.lairs.length >= 5, `guaridas: ${P.lairs.length}`);
ok(P.dead.filled / P.dead.total >= 0.7, `callejones sin salida con contenido: ${P.dead.filled}/${P.dead.total} (${Math.round(100 * P.dead.filled / P.dead.total)} %)`);
const inR1 = P.allSpawns().filter((s) => { const r = w1.regionAt(s.floor, s.x, s.y); return r >= 0 && r <= 8; });
ok(!inR1.length, 'ninguna especie en la Región 1 (sus Grievers y su azar no cambian)');
const packs = P.allSpawns().filter((s) => s.pack);
ok(packs.some((s) => s.leader) && new Set(packs.map((s) => s.pack)).size >= 4, `manadas con jefe: ${new Set(packs.map((s) => s.pack)).size}`);
for (const seed of [12345, 777, 2024]) {
  const ww = seed === 12345 ? w1 : new World(seed), have = new Set(ww.pop.allSpawns().map((x) => x.spec));
  const miss = SPECIES_IDS.filter((id) => !have.has(id));
  ok(!miss.length, `semilla ${seed}: aparecen las ${SPECIES_IDS.length} especies`, miss.join(', '));
}
const blocked = P.allSpawns().filter((s) => w1.circleBlocked(s.floor, s.x, s.y, 0.4));
ok(!blocked.length, 'todas las apariciones en suelo libre', blocked.slice(0, 3).map((s) => s.id).join(' '));
const perSector = w1.sectors.map((s) => (P.spawns[s.id] || []).length);
ok(Math.max(...perSector) <= 22 && Math.min(...perSector) >= 3, `densidad por sector ${Math.min(...perSector)}–${Math.max(...perSector)} (sin saturar)`);

/* ---------------------------------------------------------------- 2. navegador */
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.setDefaultNavigationTimeout(180000);
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 180000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Fauna'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 180000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 100; g.player.maxHealth = 100; });
await new Promise((r) => setTimeout(r, 800));

const R = await page.evaluate(async () => {
  const BEH = await import('/src/behaviors.js');
  const g = window.__maze.game, w = g.world, p = g.player, X = g.wx, F = g.fauna;
  const out = {};
  g.graceTime = -1;
  const realCreatures = X._creatures.bind(X);
  X._creatures = () => {};            // los escenarios controlan quién está despierto
  const setNight = (on) => { g.isNight = on; g.cycleT = on ? g.dayLen + 5 : 10; };
  const sp = () => g.grievers.filter((x) => x.spec);
  const isolate = (keep) => {
    const K = new Set(keep);
    for (const o of g.grievers) if (!K.has(o) && !o.dormant && o.sid) { o.sleep(); o.parked = true; }
    for (const o of g.grievers) if (!o.sid && !o.dormant) o.sleep();   // la Región 1, quieta
    for (const c of keep) { c.dead = false; c.hp = c.maxHp; if (c.parked || c.dormant) X._unpark(c); c.x = c.home.x; c.y = c.home.y; c.state = 0; c.atk = null; c.stun = 0; c.hitT = 0; c.retreatT = 0; c.warnT = 0; c.actHold = 0; c.wakeT = 0; c.aware = 0; c.attackCd = 0; c.fleeUntil = 0; }
    F.t = 0; F.update(0.3);
  };
  const run = (list, frames) => {
    for (let i = 0; i < frames; i++) {
      g.time += 1 / 30;
      for (const c of list) c.update(1 / 30, g);
      if (i % 8 === 0) { F.t = 0; F.update(0.25); }
    }
  };
  const spot = (cx, cy, f, d, los = true) => {
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2 + d * 0.01, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (w.circleBlocked(f, x, y, 0.6)) continue;
      if (los && !w.hasLineOfSight(f, cx, cy, x, y, d + 2)) continue;
      return { x, y };
    }
    return null;
  };
  const putP = (q, f) => { p.floor = f; p.x = q.x; p.y = q.y; p.vx = p.vy = 0; p.moving = false; p.crouch = false; p.sprinting = false; p.running = false; p.flashOn = false; p.lampOn = false; p.z = 0; };
  const dist = (c) => Math.hypot(c.x - p.x, c.y - p.y);
  const findWith = (spec, fn) => { for (const c of sp().filter((x) => x.spec === spec)) { const s = fn(c); if (s) return [c, s]; } return [null, null]; };

  // --- A. presa: la liebre huye
  setNight(false);
  {
    const [c, s] = findWith('liebre', (c) => spot(c.home.x, c.home.y, c.floor, 6));
    if (c) {
      isolate([c]); putP(s, c.floor);
      const d0 = dist(c); let fled = false;
      for (let k = 0; k < 6; k++) { run([c], 10); if (c.posture === 'flee') fled = true; }
      out.prey = { d0: +d0.toFixed(1), d1: +dist(c).toFixed(1), fled, attacked: c.state === 1 };
    }
  }
  // --- B. territorial: el jabalí avisa y luego ataca; no te persigue fuera
  {
    const [c, s] = findWith('jabali', (c) => spot(c.home.x, c.home.y, c.floor, 6));
    if (c) {
      isolate([c]); putP(s, c.floor);
      run([c], 12);
      const warn = c.posture === 'warn' && c.warnT > 0 && c.state !== 1;
      run([c], 70);
      const chased = c.state === 1;
      const far = spot(c.home.x, c.home.y, c.floor, 32, false);
      if (far) putP(far, c.floor);
      const st = []; for (let k = 0; k < 6; k++) { run([c], 10); st.push(c.state); }
      out.terr = { warn, chased, gaveUp: c.state !== 1, far: !!far, pHome: +Math.hypot(p.x - c.home.x, p.y - c.home.y).toFixed(1), st: st.join('') };
    }
  }
  // --- C. dormida: el sapo de día duerme; agachado pasas, corriendo lo despiertas
  {
    const [c, s] = findWith('sapo', (c) => spot(c.home.x, c.home.y, c.floor, 3));
    if (c) {
      isolate([c]); c.act = 'sleep'; c.spawnAct = null; c.actHold = g.time + 999;
      putP(spot(c.home.x, c.home.y, c.floor, 40, false) || { x: c.home.x + 40, y: c.home.y }, c.floor);
      run([c], 10);
      const asleep = !!c.sleeping;
      putP(s, c.floor); p.crouch = true; p.moving = true;
      run([c], 30);
      const sneak = !!c.sleeping;
      const s5 = spot(c.home.x, c.home.y, c.floor, 4.5) || s;
      putP(s5, c.floor); p.sprinting = true; p.running = true; p.moving = true;
      run([c], 4);
      out.sleep = { asleep, sneak, woke: !c.sleeping };
      // golpe por sorpresa: ×2 dormida
      c.sleeping = true; c.state = 0; c.act = 'sleep';
      const hp0 = c.hp; c.takeHit(10, p.x, p.y, w, 0.1, 0.1);
      out.sleep.sneakDmg = +(hp0 - c.hp).toFixed(1);
      c.sleeping = false; c.state = 1; c.hp = c.maxHp;
      const hp1 = c.hp; c.takeHit(10, p.x, p.y, w, 0.1, 0.1);
      out.sleep.normalDmg = +(hp1 - c.hp).toFixed(1);
    }
  }
  // --- D. estatua: el centinela de día es de piedra; al tocar lo que guarda, despierta
  {
    const c = sp().find((x) => x.spec === 'centinela');
    if (c) {
      isolate([c]);
      putP(spot(c.home.x, c.home.y, c.floor, 9, false) || { x: c.home.x + 9, y: c.home.y }, c.floor);
      run([c], 10);
      const stone = !!c.stone && c.posture === 'stone';
      const hp0 = c.hp; c.takeHit(40, p.x, p.y, w, 0.3, 1);
      const dStone = hp0 - c.hp;
      run([c], 15);
      const wokeOnHit = !c.stone && c.state === 1;
      c.hp = c.maxHp; c.state = 1; const hp1 = c.hp; c.takeHit(40, c.x - c.fy * 3, c.y + c.fx * 3, w, 0.3, 1);   // de lado: sin coraza ni espalda
      out.stone = { stone, dStone: +dStone.toFixed(1), dAwake: +(hp1 - c.hp).toFixed(1), wokeOnHit };
      // de noche ya no es piedra: camina
      c.wakeT = 0; c.state = 0; setNight(true); run([c], 10);
      out.stone.night = !c.stone;
      setNight(false);
    }
  }
  // --- E. manada: alarma común, rodeo, retirada y reagrupamiento
  setNight(true);
  {
    const packIds = [...new Set(sp().filter((x) => x.pack && x.spec === 'lobo').map((x) => x.pack))];
    let mem = null;
    for (const id of packIds) { const m = sp().filter((x) => x.pack === id); if (m.length >= 3) { mem = m; break; } }
    if (mem) {
      isolate(mem);
      const L = mem.find((x) => x.leader) || mem[0];
      const s = spot(L.home.x, L.home.y, L.floor, 9) || spot(L.home.x, L.home.y, L.floor, 7);
      putP(s, L.floor);
      L.state = 1; L.aware = 1; L.alertTimer = 8; L.lastX = p.x; L.lastY = p.y;
      F.alarmPack(L, p);
      run(mem, 45);
      const hunting = mem.filter((x) => x.state === 1 || x.state === 2).length;
      // rodeo: los puntos de los que no son el jefe, distintos
      const slots = mem.filter((x) => !x.leader).map((x) => { const t = BEH.speciesChase(x, g, p, 8); return t ? `${t.x.toFixed(1)},${t.y.toFixed(1)}` : null; }).filter(Boolean);
      out.pack = { n: mem.length, hunting, slots: slots.length, distinct: new Set(slots).size === slots.length };
      // matamos a la mitad: los demás se retiran
      for (const m of mem) m.state = 1;
      const kill = mem.filter((x) => !x.leader).slice(0, Math.ceil(mem.length / 2));
      for (const m of kill) { m.hp = 0; m.dead = true; }
      F.t = 0; F.update(0.3);
      const alive = mem.filter((x) => !x.dead);
      out.pack.retreat = alive.every((x) => x.retreatT > 0);
      run(alive, 30);
      out.pack.fleeing = alive.every((x) => x.state === 5 || x.retreatT > 0 || x.state === 0);
      // muerto el jefe, otro toma el mando
      for (const m of mem) { m.dead = false; m.hp = m.maxHp; m.leader = false; }
      L.dead = true; F.t = 0; F.update(0.3);
      out.pack.newLeader = mem.filter((x) => !x.dead && x.leader).length === 1;
      L.dead = false; L.leader = true; for (const m of mem) if (m !== L) m.leader = false;
    }
  }
  // --- F. carroñero: acecha al herido a distancia y ataca cuando flaquea
  setNight(false);
  {
    const [c, s] = findWith('carronero', (c) => spot(c.home.x, c.home.y, c.floor, 14));
    if (c) {
      isolate([c]); putP(s, c.floor); p.maxHealth = 100; p.health = 40;
      run([c], 90);
      const stalk = c.posture === 'stalk' || c.stalking;
      const d = dist(c);
      p.health = 20; run([c], 10);
      out.scav = { stalk, keep: +d.toFixed(1), attacks: c.state === 1 };
      p.health = 100;
    }
  }
  // --- G. embestida contra un muro: aturdido
  {
    const c = sp().find((x) => x.spec === 'ariete' || x.spec === 'jabali');
    if (c) {
      isolate([c]);
      let dir = null;
      for (let k = 0; k < 16 && !dir; k++) { const a = (k / 16) * Math.PI * 2; for (let r = 1.5; r < 6; r += 0.5) if (w.circleBlocked(c.floor, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.rad)) { if (r > 2.5) dir = { a, r }; break; } }
      if (dir) {
        putP({ x: c.x + Math.cos(dir.a) * (dir.r + 3), y: c.y + Math.sin(dir.a) * (dir.r + 3) }, c.floor);
        c.state = 1; c.startAttack('charge', g, { dmg: 10, lunge: 20, chase: 5 });
        let stun = 0;
        for (let i = 0; i < 60; i++) { g.time += 1 / 30; c.updateAttack(1 / 30, g, { dmg: 10, lunge: 20, chase: 5 }); if (c.stun > stun) stun = c.stun; if (!c.atk) break; }
        out.charge = { stun: +stun.toFixed(2) };
      }
    }
  }
  // --- H. emboscada: el ciempiés de día espera en el muro y salta al pasar cerca
  {
    const [c, s] = findWith('ciempies', (c) => spot(c.home.x, c.home.y, c.floor, 3.2));
    if (c) {
      isolate([c]);
      putP(spot(c.home.x, c.home.y, c.floor, 14, false) || { x: c.home.x + 14, y: c.home.y }, c.floor);
      run([c], 20);
      const waiting = !!c.ambush && c.onWall && c.state === 0;
      putP(s, c.floor); run([c], 3);
      out.ambush = { waiting, sprung: c.state === 1 };
    }
  }
  // --- I. día / noche
  {
    const lobo = sp().find((x) => x.spec === 'lobo'), zan = sp().find((x) => x.spec === 'zancudo'), cai = sp().find((x) => x.spec === 'caiman' && !x.spawnAct) || sp().find((x) => x.spec === 'caiman');   // los de una emboscada se esconden también de día
    const res = {};
    setNight(false); if (lobo) { isolate([lobo]); res.loboDay = lobo.act; }
    setNight(true); if (lobo) { lobo.actHold = 0; F.t = 0; F.update(0.3); res.loboNight = lobo.act; }
    if (zan) { setNight(false); F.t = 0; F.update(0.3); res.zancudoDay = zan.dayActive; }
    if (cai) { setNight(true); isolate([cai]); F.t = 0; F.update(0.3); res.caimanNight = { ambush: cai.ambush, sub: cai.submerged }; setNight(false); cai.actHold = 0; F.t = 0; F.update(0.3); res.caimanDay = cai.act; res.caimanSpawnAct = cai.spawnAct || null; }
    out.dn = res;
  }
  // --- J. botín por especie y regla básica
  {
    const lobo = sp().find((x) => x.spec === 'lobo');
    const cu0 = p.mats.cuero || 0;
    for (let i = 0; i < 6; i++) F.onKill(lobo);
    out.loot = { cuero: (p.mats.cuero || 0) - cu0 };
    // en la Región 1: básico; en las ruinas: no
    out.loot.r1Basic = F.lootTier({ floor: 0, x: w.spawn.x + 30, y: w.spawn.y, danger: 1 }).basic;
    out.loot.xBasic = F.lootTier({ floor: lobo.floor, x: lobo.home.x, y: lobo.home.y, danger: 2 }).basic;
    out.loot.region = w.regionAt(lobo.floor, lobo.home.x, lobo.home.y);
  }
  // --- K. guaridas y alijos, con guardado
  {
    const lair = w.pop.lairs.find((q) => q.floor === 0) || w.pop.lairs[0];
    isolate([]);
    putP({ x: lair.x, y: lair.y }, lair.floor);
    const hint = F.hint();
    const okI = F.interact();
    const again = F.interact();
    const st = w.pop.stashes[0];
    putP({ x: st.x, y: st.y }, st.floor);
    const sh = F.hint(), si = F.interact();
    const saved = JSON.parse(JSON.stringify(X.save()));
    X.load(saved);
    out.lair = { hint: !!hint, ok: okI, again, stashHint: !!sh, stash: si, saved: !!X.state.lairs[lair.id] && !!X.state.stash[st.id] };
  }
  // --- L. partidas antiguas: estado sin claves nuevas y lista de criaturas sin especies
  {
    X.load({ disc: {}, chests: {} });
    const okSt = typeof F.st.lairs === 'object' && F.hint() !== undefined;
    const before = g.grievers.length, nsp = sp().length;
    g.grievers = g.grievers.filter((x) => !x.spec);
    const added = X.spawnCreatures();
    out.old = { okSt, readded: added === nsp, same: g.grievers.length === before };
  }
  // --- M. ciclo completo (día y noche) con la IA real y el aparcamiento
  X._creatures = realCreatures;
  {
    const enc = w.pop.encounters.find((e) => e.type === 'manada' && e.floor === 0) || w.pop.encounters[0];
    const s = spot(enc.x, enc.y, enc.floor, 12, false) || { x: enc.x, y: enc.y };
    putP(s, enc.floor); p.health = p.maxHealth = 1e6;
    let maxAct = 0, ms = 0;
    for (const night of [false, true]) {
      setNight(night);
      for (let i = 0; i < 150; i++) { const t0 = performance.now(); g.update(1 / 30); ms = Math.max(ms, performance.now() - t0); maxAct = Math.max(maxAct, X.active); }
    }
    out.full = { maxAct, activeSpecies: F.metrics.active, ms: +ms.toFixed(1), report: F.report() };
  }
  return out;
});

/* ---------------------------------------------------------------- resultados */
const x = R;
ok(x.prey && x.prey.fled && x.prey.d1 > x.prey.d0 + 2 && !x.prey.attacked, 'presa: la liebre huye y no ataca', JSON.stringify(x.prey));
ok(x.terr && x.terr.warn && x.terr.chased && x.terr.gaveUp, 'territorial: avisa, ataca si te quedas y no te persigue fuera', JSON.stringify(x.terr));
ok(x.sleep && x.sleep.asleep && x.sleep.sneak && x.sleep.woke, 'dormida: agachado pasas a su lado; corriendo la despiertas', JSON.stringify(x.sleep));
ok(x.sleep && x.sleep.sneakDmg > x.sleep.normalDmg * 1.6, 'golpe por sorpresa a una criatura dormida (×2)', `${x.sleep?.sneakDmg} frente a ${x.sleep?.normalDmg}`);
ok(x.stone && x.stone.stone && x.stone.dStone < x.stone.dAwake * 0.4 && x.stone.wokeOnHit && x.stone.night, 'estatua: de piedra apenas recibe daño, despierta al golpearla y de noche camina', JSON.stringify(x.stone));
ok(x.pack && x.pack.hunting >= 2 && x.pack.distinct && x.pack.slots >= 1, 'manada: la alarma llega a todos y los que no son el jefe te rodean (puestos distintos)', JSON.stringify(x.pack));
ok(x.pack && x.pack.retreat && x.pack.fleeing && x.pack.newLeader, 'manada: se retira al perder a la mitad y otro toma el mando', JSON.stringify(x.pack));
ok(x.scav && x.scav.stalk && x.scav.keep > 5 && x.scav.attacks, 'carroñero: acecha a distancia al herido y ataca cuando flaquea', JSON.stringify(x.scav));
ok(x.charge && x.charge.stun > 1, 'embestida contra un muro: queda aturdido', JSON.stringify(x.charge));
ok(x.ambush && x.ambush.waiting && x.ambush.sprung, 'emboscada: espera pegado al muro y salta al pasar cerca', JSON.stringify(x.ambush));
ok(x.dn && x.dn.loboDay === 'rest' && x.dn.loboNight === 'roam' && x.dn.zancudoDay === false && x.dn.caimanNight?.ambush && x.dn.caimanNight?.sub && x.dn.caimanDay === (x.dn.caimanSpawnAct || 'rest'), 'día/noche: el lobo descansa de día y caza de noche; el zancudo sólo sale de noche; el caimán toma el sol de día y acecha sumergido de noche', JSON.stringify(x.dn));
ok(x.loot && x.loot.cuero >= 3, 'botín por especie: el lobo da piel', JSON.stringify(x.loot));
ok(x.loot && x.loot.r1Basic === true && x.loot.xBasic === false, 'equipo básico en los ocho primeros sectores; normal en las Ruinas Exteriores');
ok(x.lair && x.lair.hint && x.lair.ok && !x.lair.again && x.lair.stashHint && x.lair.stash && x.lair.saved, 'guaridas y alijos: se registran una vez y el estado se guarda', JSON.stringify(x.lair));
ok(x.old && x.old.okSt && x.old.readded && x.old.same, 'partidas antiguas: carga sin claves nuevas y recibe las especies al final de la lista', JSON.stringify(x.old));
ok(x.full && x.full.maxAct <= 16 && x.full.ms < 400, `ciclo completo día y noche: máx. activas ${x.full?.maxAct} (tope 16), fotograma más lento ${x.full?.ms} ms (SwiftShader)`, JSON.stringify(x.full?.report));

// regla básica: ninguna pieza por encima de «raro» y lo común domina
const B = await page.evaluate(async () => {
  const { rollLoot } = await import('/src/loot.js');
  const g = window.__maze.game, cnt = {};
  const inv = JSON.stringify(g.player.gear);
  for (let i = 0; i < 300; i++) {
    const t = rollLoot(g, 'beast', { tier: 3, basic: true, force: true });
    const r = /✸|★|❖/.test(t) ? 'alta' : /◆/.test(t) ? 'raro' : /◇/.test(t) ? 'poco' : 'comun';
    cnt[r] = (cnt[r] || 0) + 1;
  }
  g.player.gear = JSON.parse(inv);
  return cnt;
});
ok(!B.alta && (B.comun || 0) > 150, 'en los ocho primeros sectores sale sobre todo equipo básico (nada por encima de raro)', JSON.stringify(B));

// modelos 3D: siluetas de especie en escena
const V = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player;
  g.isNight = false; g.cycleT = 10;
  const enc = w.pop.encounters.find((e) => e.floor === 0 && (e.type === 'manada' || e.type === 'pasto') && e.n >= 3) || w.pop.encounters[0];
  const mem = g.grievers.filter((x) => enc.members.includes(x.cid));
  for (const c of mem) { if (c.parked) g.wx._unpark(c); c.state = 0; }
  let best = null;
  for (let k = 0; k < 32; k++) { const a = k / 32 * 6.28, x = enc.x + Math.cos(a) * 9, y = enc.y + Math.sin(a) * 9; if (!w.circleBlocked(enc.floor, x, y, 0.6) && w.hasLineOfSight(enc.floor, x, y, enc.x, enc.y, 12)) { best = { x, y, a }; break; } }
  // Un encuentro en una curva puede carecer de retirada recta de nueve metros.
  if (!best) best = { x: enc.x, y: enc.y };
  if (best) { p.x = best.x; p.y = best.y; p.dir = Math.atan2(enc.y - best.y, enc.x - best.x); p.floor = enc.floor; }
  for (let i = 0; i < 20; i++) g.update(1 / 30);
  // Dibujar de forma explícita incluso si la pestaña está en pausa.
  g.renderer.render(g);
  g.renderer.render(g);
  const r3 = window.__maze.renderer || g.renderer || window.__maze.r3d;
  const models = r3 ? [...(r3.gModels || new Map()).values()].filter((m) => m.spec).map((m) => m.spec) : null;
  return { spec: enc.spec, models, present: mem.some(c => r3.gModels.get(c)?.root.visible) };
});
ok(V.present && V.models.includes(V.spec), `modelos de especie en escena: ${V.models ? V.models.length : '(renderer no expuesto)'}`, V.spec);
mkdirSync('_tmp',{recursive:true});
await page.screenshot({ path: '_tmp/species-ingame.png' });

ok(!errors.length, 'sin errores de JavaScript', errors.slice(0, 5).join(' | '));
console.log(`\n${fails ? '❌' : '✅'} test-species: ${n - fails}/${n}`);
await browser.close();
process.exit(fails ? 1 : 0);
