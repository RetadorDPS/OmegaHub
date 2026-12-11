/* Misión 6C (E1) — el ecosistema vivo: caza entre especies, cadáveres, carroña,
   territorio, luz por especie, olfato, vegetación, rastros, límites y guardado.
   1) En Node: datos coherentes (parejas que comparten bioma, todas las especies con luz).
   2) En el navegador (juego completo): cada mecanismo por separado, con criaturas reales.
   Uso: node tools/test-eco.mjs   (servidor en :8010) */
import puppeteer from 'puppeteer-core';
import { SPECIES } from '../src/data/species.js';
import { DIET, RIVALS, LIGHT, SMELL, TRACK, SCAVENGERS } from '../src/data/ecology.js';

let fails = 0, n = 0;
const ok = (c, msg, extra = '') => { n++; if (!c) fails++; console.log(`${c ? '✅' : '❌'} ${msg}${extra ? ' — ' + extra : ''}`); };

/* ---------------------------------------------------------------- 1. Node */
const share = (a, b) => SPECIES[a].biomes.some((x) => SPECIES[b].biomes.includes(x));
const badDiet = [];
for (const [k, D] of Object.entries(DIET)) for (const q of D.prey) if (!SPECIES[k] || !SPECIES[q] || !share(k, q) || k === q) badDiet.push(`${k}>${q}`);
ok(!badDiet.length, `dieta: ${Object.values(DIET).reduce((a, D) => a + D.prey.length, 0)} parejas depredador-presa, todas comparten bioma`, badDiet.join(' '));
const badRiv = [];
for (const [k, L] of Object.entries(RIVALS)) for (const q of L) if (!SPECIES[k] || !SPECIES[q] || !share(k, q)) badRiv.push(`${k}/${q}`);
ok(!badRiv.length, `rivales de territorio coherentes (${Object.keys(RIVALS).length} especies)`, badRiv.join(' '));
const noLight = Object.keys(SPECIES).filter((k) => !LIGHT[k]);
ok(!noLight.length, 'cada especie tiene su reacción a la luz', noLight.join(' '));
ok(new Set(Object.values(LIGHT)).size >= 5, `reacciones a la luz distintas: ${[...new Set(Object.values(LIGHT))].join(', ')}`);
ok([...Object.keys(SMELL), ...Object.keys(TRACK), ...SCAVENGERS].every((k) => SPECIES[k]), 'olfato, huellas y carroñeros sólo de especies que existen');

/* ---------------------------------------------------------------- 2. navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
page.on('console', (m) => { if ((m.type() === 'error' || /ecosistema:/.test(m.text())) && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Eco'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.health = 100; g.player.maxHealth = 100; });
await new Promise((r) => setTimeout(r, 800));

const R = await page.evaluate(async () => {
  const g = window.__maze.game, w = g.world, p = g.player, X = g.wx, F = g.fauna, E = g.eco;
  const out = { errs: [] };
  const toasts = []; const t0 = g.on.toast; g.on.toast = (m, d) => { toasts.push(m); t0?.(m, d); };
  g.graceTime = -1;
  for (const k of Object.keys((await import('/src/data/species.js')).SPECIES)) F.st.best[k] = 1;   // bestiario ya visto: su descubrimiento da XP y aquí se mide la XP de la caza
  X._creatures = () => {};            // los escenarios controlan quién está despierto
  const setNight = (on) => { g.isNight = on; g.cycleT = on ? g.dayLen + 5 : 10; };
  const sp = () => g.grievers.filter((x) => x.spec);
  const reset = (c) => {
    c.dead = false; c.carcass = null; c.hp = c.maxHp; delete X.state.kills[c.cid]; if (c.parked || c.dormant) X._unpark(c);
    c.x = c.home.x; c.y = c.home.y; c.state = 0; c.atk = null; c.stun = 0; c.hitT = 0; c.retreatT = 0; c.warnT = 0; c.actHold = 0; c.wakeT = 0;
    c.aware = 0; c.attackCd = 0; c.fleeUntil = 0; c.foe = null; c.ecoFlee = null; c.ecoEat = null; c.ecoWarn = null; c.ecoCd = 0; c.rivalCd = 0;
    c.lightCd = 0; c.smellCd = 0; c.freezeT = 0; c.hunger = 0; c.fatigue = 0; c.fear = 0; c.sleeping = false; c.ambush = false; c.ecoScavCd = 0;
  };
  const isolate = (keep) => {
    const K = new Set(keep);
    for (const o of g.grievers) if (!K.has(o) && !o.dormant && o.sid) { o.sleep(); o.parked = true; }
    for (const o of g.grievers) if (!o.sid && !o.dormant) o.sleep();
    for (const c of keep) reset(c);
    F.t = 0; F.update(0.3);
  };
  const run = (list, frames, every = null) => {
    for (let i = 0; i < frames; i++) {
      g.time += 1 / 30;
      for (const c of list) c.update(1 / 30, g);
      if (i % 8 === 0) { F.t = 0; F.update(0.25); }
      if (every && every(i)) return i;
    }
    return frames;
  };
  const spot = (cx, cy, f, d, los = true) => {
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2 + d * 0.01, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (w.circleBlocked(f, x, y, 0.7)) continue;
      if (los && !w.hasLineOfSight(f, cx, cy, x, y, d + 2)) continue;
      return { x, y };
    }
    return null;
  };
  const putP = (q, f) => { p.floor = f; p.x = q.x; p.y = q.y; p.vx = p.vy = 0; p.moving = false; p.crouch = false; p.sprinting = false; p.running = false; p.flashOn = false; p.lampOn = false; p.z = 0; p.health = 100; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const first = (spec) => sp().find((x) => x.spec === spec && !x.guardian);
  // pone a la criatura `c` en un punto libre a `d` u de `at` (con línea de vista)
  const near = (c, at, d) => { const s = spot(at.x, at.y, at.floor, d); if (!s) return false; c.floor = at.floor; c.x = s.x; c.y = s.y; c.home = { x: s.x, y: s.y }; c.spawnX = s.x; c.spawnY = s.y; c._tx = null; return true; };
  const farFrom = (c, d = 45) => spot(c.x, c.y, c.floor, d, false) || { x: c.x + d, y: c.y };

  try {
    /* A. caza: un lobo hambriento caza una liebre; la liebre huye de él (no de ti) */
    setNight(false);
    const wolf = first('lobo'), hare = first('liebre');
    const xp0 = g.progress?.xp || 0, kills0 = g.kills;
    if (wolf && hare) {
      isolate([wolf, hare]);
      near(hare, wolf, 9);
      putP(farFrom(wolf), wolf.floor);
      wolf.hunger = 1;
      let hunted = false, fled = false, fledFrom = null;
      const end = run([wolf, hare], 1500, () => {
        if (wolf.foe?.isEco) hunted = true;
        if (hare.ecoFlee) { fled = true; fledFrom = hare.ecoFlee.from === wolf ? 'lobo' : 'otro'; }
        return hare.dead;
      });
      out.hunt = { hunted, fled, fledFrom, dead: hare.dead, carcass: !!hare.carcass, secs: +(end / 30).toFixed(1), eat: !!wolf.ecoEat,
        killKey: E.metrics.kills['lobo>liebre'] || 0, regen: X.state.kills[hare.cid] != null, xp: (g.progress?.xp || 0) - xp0, kills: g.kills - kills0,
        today: JSON.stringify(E.st.eco.k), wolfState: wolf.state };
      // el lobo come (cabeza gacha) y no le interesas si pasas a cierta distancia
      run([wolf, hare], 240);
      out.hunt.feeding = wolf.posture === 'feed';
      out.hunt.meat = +(E.carcasses[0]?.meat ?? -1).toFixed(2);
      out.hunt.bodyStays = hare.dead && !!hare.carcass;
      // rastros: huellas de lobo y de liebre por la persecución
      const kinds = new Set(E.signs.map((s) => `${s.k}:${s.spec}`));
      out.tracks = { n: E.signs.length, kinds: [...kinds].slice(0, 8).join(' ') };

      /* B. despiezar el cadáver: con el lobo comiendo, no; después, algo de material y sin XP */
      const c = E.carcasses[0];
      if (c) {
        putP(spot(c.x, c.y, c.floor, 1.6, false) || { x: c.x + 1.2, y: c.y }, c.floor);
        const busy = E.interact();
        const msgBusy = toasts[toasts.length - 1] || '';
        wolf.ecoEat = null; wolf.sleep(); wolf.parked = true;
        const m0 = JSON.stringify(p.mats), inv0 = JSON.stringify(p.inv), xp1 = g.progress?.xp || 0;
        const hint = F.hint();
        const did = E.interact();
        out.butcher = { busy, msgBusy: /comiendo/.test(msgBusy), hint, did, looted: c.looted, got: m0 !== JSON.stringify(p.mats) || inv0 !== JSON.stringify(p.inv), msg: toasts[toasts.length - 1], xp: (g.progress?.xp || 0) - xp1, again: E.interact() };
      }
    }

    /* C. límite diario por sector: no se cobra más presas */
    if (wolf && hare) {
      isolate([wolf, hare]);
      near(hare, wolf, 8); putP(farFrom(wolf), wolf.floor);
      E.st.eco.d = g.dayCount || 0; E.st.eco.k[hare.sid] = 2;
      wolf.hunger = 1;
      run([wolf, hare], 300);
      out.cap = { canKill: E.canKill(hare), hunted: !!wolf.foe, alive: !hare.dead };
      E.st.eco.k = {};
    }

    /* D. carroñero: acude al cadáver (y espera si come uno más fuerte) */
    {
      const sc = first('carronero'), prey = sp().find((x) => x.spec === 'liebre' && x !== hare) || hare;
      if (sc && prey) {
        isolate([sc, prey]);
        near(prey, sc, 14);
        putP(farFrom(sc), sc.floor);
        prey.hp = 0; prey.dead = true; prey.deadT = 0;
        E.onKill(prey, sc.spec === 'lobo' ? sc : { spec: 'lobo', x: prey.x, y: prey.y, floor: prey.floor, pack: null });
        sc.ecoEat = null; sc.hunger = 0.2;
        const c2 = E.carcasses.find((q) => q.g === prey);
        const d0 = c2 ? dist(sc, c2) : -1;
        run([sc], 300);
        out.scav = { went: !!sc.ecoEat?.scav || sc.posture === 'feed', d0: +d0.toFixed(1), d1: c2 ? +dist(sc, c2).toFixed(1) : -1, posture: sc.posture };
      }
    }

    /* E. territorio: un jabalí y un ariete se disputan el sitio (sin muertes) */
    {
      const boar = first('jabali'), ram = first('ariete');
      if (boar && ram) {
        isolate([boar, ram]);
        near(ram, boar, 5); ram.home = { x: ram.x + 40, y: ram.y };   // el ariete es el intruso
        putP(farFrom(boar), boar.floor);
        const r0 = Math.random; Math.random = () => 0.9;
        let warned = false, fought = false;
        run([boar, ram], 900, () => { if (boar.posture === 'warn' && boar.ecoWarn) warned = true; if (boar.foe?.isEco || ram.foe?.isEco) fought = true; return false; });
        Math.random = r0;
        out.rival = { warned, fought, conflicts: E.metrics.conflicts, boarDead: boar.dead, ramDead: ram.dead, boarHp: Math.round(100 * boar.hp / boar.maxHp), ramHp: Math.round(100 * ram.hp / ram.maxHp), fled: !!(boar.ecoFlee || ram.ecoFlee) || E.metrics.escapes > 0 };
      }
    }

    /* F. luz por especie (de noche, linterna en la cara) */
    setNight(true);
    const lightTest = (spec, frames = 30) => {
      const c = first(spec); if (!c) return null;
      isolate([c]);
      const s = spot(c.x, c.y, c.floor, 8); if (!s) return null;
      putP(s, c.floor); p.dir = Math.atan2(c.y - p.y, c.x - p.x); p.crouch = true;
      run([c], 10);
      const d0 = dist(c, p);
      p.flashOn = true; E._flash.on = false;      // encendido brusco
      let post = null, st = null;
      run([c], frames, () => { if (!post && (c.posture === 'flee' || c.posture === 'freeze')) post = c.posture; if (!st && (c.state === 1 || c.state === 4 || c.state === 3)) st = c.state; return false; });
      const r = { post, st, d0: +d0.toFixed(1), d1: +dist(c, p).toFixed(1) };
      p.flashOn = false;
      return r;
    };
    out.light = { lobo: lightTest('lobo'), liebre: lightTest('liebre', 12), jabali: lightTest('jabali'), sapo: lightTest('sapo'), caiman: lightTest('caiman') };

    /* G. olfato: herido, el carroñero te huele sin verte */
    {
      const sc = first('carronero');
      if (sc) {
        isolate([sc]);
        const s = spot(sc.x, sc.y, sc.floor, 20, false);
        putP(s, sc.floor); p.health = 30;
        run([sc], 20);
        out.smell = { state: sc.state, smell: E.metrics.smell, d: +dist(sc, p).toFixed(1) };
        p.health = 100;
      }
    }

    /* H. vegetación: agachado en un matorral te tapa */
    {
      let bush = null;
      outer: for (let iy = 0; iy < w.H / 32; iy++) for (let ix = 0; ix < w.W / 32; ix++) {
        let ch = null; try { ch = w.bio?.chunk(0, ix, iy); } catch { ch = null; }
        const q = (ch?.props || []).find((o) => (o.k === 'bush' || o.k === 'fern') && !(o.z > 1) && !w.circleBlocked(0, o.x, o.y, 0.3));
        if (q) { bush = q; break outer; }
      }
      if (bush) {
        putP({ x: bush.x, y: bush.y }, 0); p.crouch = true;
        const cv = E.playerCover();
        const open = spot(bush.x, bush.y, 0, 9, false) || { x: bush.x + 9, y: bush.y };
        putP(open, 0); const cv0 = E.playerCover();
        out.cover = { kind: bush.k, inBush: +cv.toFixed(2), open: +cv0.toFixed(2) };
      } else out.cover = { none: true };
    }

    /* I. leer un rastro (agachado) */
    {
      const s = E.signs.find((q) => q.spec && !q.read) || null;
      if (s) {
        const n0 = E.metrics.signsRead;
        putP({ x: s.x + 0.6, y: s.y }, s.floor); p.crouch = true; E._readT = 0;
        F.t = 0; F.update(0.25);
        out.read = { read: E.metrics.signsRead > n0, msg: toasts.find((m) => /Rastro/.test(m)) || '' };
      } else out.read = { none: true };
      const q = w.pop.lairs[0];
      if (q) { putP(spot(q.x, q.y, q.floor, 4, false) || { x: q.x, y: q.y }, q.floor); F.t = 0; F.update(0.25); out.lairSigns = E.fixed.filter((s) => s.spec === q.spec).length; }
    }

    /* J. guardado: wx.state.eco y wx.state.know viajan con la partida */
    {
      const sv = X.save();
      out.save = { eco: !!sv.eco, know: Object.keys(sv.know || {}).length };
      const keep = JSON.stringify(sv.know);
      X.load(JSON.parse(JSON.stringify(sv)));
      out.save.reload = JSON.stringify(X.state.know) === keep;
      const old = JSON.parse(JSON.stringify(sv)); delete old.eco; delete old.know;
      X.load(old); out.save.oldOk = !!E.st.eco && typeof E.st.know === 'object';
    }

    /* K. rendimiento: la ecología con todas las criaturas de un sector despiertas */
    {
      setNight(true);
      const s = w.sectors.find((x) => (w.pop.spawns[x.id] || []).length >= 10) || w.sectors[12];
      const list = sp().filter((c) => c.sid === s.id);
      for (const c of list) reset(c);
      putP({ x: list[0].x, y: list[0].y }, list[0].floor);
      const tt = [];
      for (let k = 0; k < 40; k++) { const a = performance.now(); E.update(0.25); tt.push(performance.now() - a); g.time += 0.25; }
      tt.sort((a, b) => a - b);
      out.perf = { n: list.length, med: +tt[20].toFixed(3), max: +tt[39].toFixed(3) };
    }
  } catch (e) { out.errs.push(String(e && e.stack || e)); }
  out.report = F.report().eco;
  { const s0 = E.signs[E.signs.length - 1] || E.fixed[0]; if (s0) { putP({ x: s0.x + 1, y: s0.y }, s0.floor); out.renderAt = s0.k; } }
  out.toasts = toasts.filter((m) => /🩸|👁|⚔|💡|👃|🐾|🦴|🔪/.test(m)).slice(0, 12);
  return out;
});

// el render de los rastros (calcos instanciados)
await page.evaluate(() => { const g = window.__maze.game; g.resume?.(); });
await new Promise((r) => setTimeout(r, 1500));
const S3 = await page.evaluate(() => { const R = window.__maze.game.renderer; const s = R?.signs3d; if (!s) return null; let n = 0; for (const m of s.meshes.values()) n += m.count; return { meshes: s.meshes.size, n }; });

console.log(JSON.stringify(R, null, 1));
ok(!R.errs.length, 'escenarios sin excepciones', R.errs.join(' | '));
const H = R.hunt || {};
ok(H.hunted && H.fled && H.fledFrom === 'lobo', 'el lobo hambriento sale tras la liebre y la liebre huye DE ÉL (no de ti)', JSON.stringify({ hunted: H.hunted, fled: H.fled, from: H.fledFrom }));
ok(H.dead && H.carcass && H.killKey >= 1, `la caza termina con la liebre muerta y su cadáver en el suelo (${H.secs} s)`);
ok(H.xp === 0 && H.kills === 0, 'una caza entre criaturas no te da experiencia ni cuenta como baja tuya', `xp ${H.xp}, bajas ${H.kills}`);
ok(H.regen && /\d/.test(H.today || ''), 'la presa cuenta para la regeneración y para el límite del sector', H.today);
ok(H.eat && H.feeding && H.meat < 1 && H.bodyStays, `el lobo come del cadáver (carne ${H.meat})`);
ok((R.tracks?.n || 0) > 0 && /pata:lobo/.test(R.tracks?.kinds || ''), `la persecución deja huellas (${R.tracks?.n})`, R.tracks?.kinds);
const B = R.butcher || {};
ok(B.busy && B.msgBusy, 'con el cazador comiendo no puedes despiezar');
ok(B.did && B.looted && B.xp === 0 && /cadáver/.test(B.hint || ''), 'despiezas el cadáver una sola vez, sin experiencia', `${B.msg}`);
ok(B.again === false, 'un cadáver despiezado no se vuelve a despiezar (sin granjeo)');
ok(R.cap && !R.cap.canKill && !R.cap.hunted && R.cap.alive, 'con el límite diario del sector cubierto no hay más caza', JSON.stringify(R.cap));
ok(R.scav && R.scav.went && R.scav.d1 < R.scav.d0, 'el carroñero acude al cadáver', JSON.stringify(R.scav));
const V = R.rival || {};
ok(V.warned && V.fought && V.conflicts >= 1, 'jabalí y ariete: aviso y pelea por el territorio', JSON.stringify(V));
ok(!V.boarDead && !V.ramDead && V.fled, 'la pelea de territorio no es a muerte: el que pierde huye', `jabalí ${V.boarHp} %, ariete ${V.ramHp} %`);
const L = R.light || {};
ok(L.lobo?.post === 'flee' && L.lobo.d1 > L.lobo.d0, 'luz: el lobo retrocede ante la linterna', JSON.stringify(L.lobo));
ok(L.liebre?.post === 'freeze', 'luz: la liebre se queda helada', JSON.stringify(L.liebre));
ok(L.jabali?.st === 1, 'luz: el jabalí se enfurece y carga', JSON.stringify(L.jabali));
ok(L.sapo?.st === 4 || L.sapo?.st === 3, 'luz: el sapo se acerca a mirar', JSON.stringify(L.sapo));
ok(L.caiman && !L.caiman.post && L.caiman.st !== 1, 'luz: al caimán le da igual', JSON.stringify(L.caiman));
ok(R.smell && R.smell.state === 2 && R.smell.smell >= 1, 'olfato: herido, el carroñero te huele a 20 u y viene a buscarte', JSON.stringify(R.smell));
ok(!R.cover?.none && R.cover.inBush > 0.3 && R.cover.open === 0, 'vegetación: agachado en el matorral te tapa; al descubierto, no', JSON.stringify(R.cover));
ok(R.read?.read && /Rastro/.test(R.read.msg), 'se lee un rastro al pasar agachado', R.read?.msg);
ok((R.lairSigns || 0) >= 1, `señales junto a la guarida (arañazos, excrementos): ${R.lairSigns}`);
ok(R.save?.eco && R.save.know >= 1 && R.save.reload && R.save.oldOk, 'guardado: presas del día y conocimiento de especies; partidas viejas sin ellos', JSON.stringify(R.save));
ok(R.perf && R.perf.max < 4, `rendimiento: tick de ecología con ${R.perf?.n} criaturas, mediana ${R.perf?.med} ms, máx ${R.perf?.max} ms (SwiftShader)`);
ok(S3 && S3.meshes >= 8 && S3.n > 0, `render de rastros: ${S3?.n} calcos en ${S3?.meshes} tipos`);
ok(!errors.length, 'sin errores en la consola', errors.slice(0, 3).join(' | '));
console.log(`\n${n - fails}/${n} comprobaciones correctas`);
await browser.close();
process.exit(fails ? 1 : 0);
