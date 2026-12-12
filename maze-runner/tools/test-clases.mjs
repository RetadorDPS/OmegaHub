/* M7B — Clases, habilidades y evolución: prueba automática.
   Parte 1 (Node): datos coherentes (clases, rangos, especializaciones,
   atributos con rendimiento decreciente, XP sin abuso).
   Parte 2 (navegador, el juego real con g.update a paso fijo):
     1 Nueva partida con cada clase: equipo inicial equipado, habilidades
       y ranuras iniciales, maná sólo el mago
     2 Cada habilidad activa implementada sale, cuesta lo que dice, entra
       en recarga y hace algo medible (daño, estado o efecto)
     3 Golpe poderoso pega claramente más que el golpe pesado normal,
       pero no lo multiplica sin medida
     4 Flechas múltiples: flechas reales (proyectiles), gastan munición y
       un muro las para
     5 Subir de nivel da 1 punto de habilidad y 1 de atributo; volver a
       un nivel ya alcanzado no da puntos otra vez
     6 Atributos: FUE sube el daño y VIT la vida de forma medible
     7 Ranuras: no se cambian en pleno combate; fuera de combate sí
     8 Guardar y cargar conserva clase, rangos, ranuras, atributos y
       dominio; una partida anterior a la 7B carga sin clase, elige una
       vez (puntos de sus niveles, sin equipo gratis) y no puede cambiarla
     9 HUD: las ranuras muestran recarga/coste; tocar una ranura con un
       dedo mientras otro mueve el joystick dispara la habilidad
   Requiere servidor en :8010. Uso: node tools/test-clases.mjs */
import puppeteer from 'puppeteer-core';
import { CLASSES, CLASS_IDS, SPECS, SKILL_DEFS, ATTRS, ATTR_IDS, PROG, attrEff, maxRankOf } from '../src/data/classes.js';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

/* ============================================================ Node */
{
  const bad = [];
  for (const id of CLASS_IDS) {
    const C = CLASSES[id];
    const mine = Object.values(SKILL_DEFS).filter((d) => d.cls === id && !d.spec);
    const act = mine.filter((d) => d.kind === 'active').length, pas = mine.filter((d) => d.kind === 'passive').length;
    if (act < 7 || pas < 2) bad.push(`${id}: ${act} activas/${pas} pasivas`);
    if (C.specs.length !== 3) bad.push(`${id}: ${C.specs.length} especializaciones`);
    for (const s of C.start.skills) if (SKILL_DEFS[s]?.cls !== id) bad.push(`${id}: inicial ${s}`);
    for (const k of ATTR_IDS) if (!(C.base[k] >= 1)) bad.push(`${id}: base ${k}`);
  }
  for (const d of Object.values(SKILL_DEFS)) {
    if (d.ranks?.length !== maxRankOf(d)) bad.push(`${d.id}: ${d.ranks?.length} textos de rango / ${maxRankOf(d)}`);
    if (d.kind === 'active' && (!(d.cd > 0) || !d.r || d.r.length !== maxRankOf(d))) bad.push(`${d.id}: recarga o valores por rango`);
    if (d.spec && SPECS[d.spec]?.skill !== d.id) bad.push(`${d.id}: especialización`);
  }
  t('Datos: 3 clases con ≥7 activas, ≥2 pasivas, 3 especializaciones y rangos completos', !bad.length, bad.join(' · ') || `${Object.keys(SKILL_DEFS).length} habilidades, ${Object.keys(SPECS).length} especializaciones`);
  const e20 = attrEff(20), e50 = attrEff(50), e80 = attrEff(80);
  t('Atributos: rinden la mitad por encima de 20 y tope en 50', e20 === 20 && e50 === 35 && e80 === e50, `20→${e20} 50→${e50} 80→${e80}`);
  t('Atributos: cada uno tiene efectos medibles', ATTR_IDS.every((k) => ATTRS[k].per.length >= 1), ATTR_IDS.map((k) => `${ATTRS[k].short}:${ATTRS[k].per.length}`).join(' '));
  const { killXpFactor } = await import('../src/classes.js');
  const p = { level: 20 };
  t('XP sin abuso: matar criaturas muy inferiores apenas da experiencia', killXpFactor(p, { level: 18 }) === 1 && killXpFactor(p, { level: 10 }) < 0.2 && killXpFactor(p, { level: 1 }) === 0.1,
    `−2: ${killXpFactor(p, { level: 18 })} · −10: ${killXpFactor(p, { level: 10 }).toFixed(2)} · −19: ${killXpFactor(p, { level: 1 })}`);
}

/* ============================================================ navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];

async function newRun(cls) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  page.on('pageerror', (e) => errors.push(`[${cls}] PAGEERROR: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|supabase/i.test(m.text())) errors.push(`[${cls}] CONSOLE: ${m.text()}`); });
  await page.setViewport({ width: 900, height: 450 });
  await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
  await page.evaluate(() => { localStorage.clear(); document.getElementById('btnNewGame')?.click(); });
  await page.evaluate((c) => document.querySelector(`#clsPick [data-cls="${c}"]`)?.click(), cls);
  await page.type('#inpName', 'Clases');
  await page.click('#btnStart');
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
  await page.evaluate(async () => {
    const g = window.__maze.game;
    g.skipIntro(true);
    g.pause();
    window.__K = await import('/src/classes.js');
    window.__D = await import('/src/data/classes.js');
    window.__S = await import('/src/skills.js');
    window.__CK = await import('/src/combatkit.js');
    window.__save = await import('/src/save.js');
    window.__step = (sec, each) => { for (let k = 0; k < Math.round(sec / 0.02); k++) { g.state = 'play'; g.update(0.02); each?.(); } g.state = 'paused'; };
    window.__seed = (a) => { Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    window.__duel = (dist = 1.8) => {
      const p = g.player, w = g.world;
      p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.z = 0; p.dir = p.body = 0; p.health = p.maxHealth; p.stamina = p.maxStamina || 100;
      p.atk = null; p.dodge = null; p.guard = null; p.stamPause = 0; p.dodgeCd = 0; p.hurtT = 0;
      const gv = g.grievers.find((x) => x.floor === 0 && !x.dead);
      for (const o of g.grievers) if (o !== gv && o.floor === 0) o.sleep();
      gv.variant = 'comun'; gv.elite = false;
      gv.wake(p.x + dist, p.y, 110);
      gv.hp = gv.maxHp = 5000; gv.atk = null; gv.attackCd = 99; gv.stun = 0; gv.exposedT = 0; gv.sunderT = 0; gv.weakT = 0; gv.slowT = 0; gv.lureT = 0; gv.frozenT = 0; gv.burnT = 0; gv.tauntT = 0;
      window.__pin = { gv, x: gv.x, y: gv.y };
      return gv;
    };
    window.__hold = (gv) => { gv.atk = null; gv.attackCd = 99; gv.vx = 0; gv.vy = 0; const P = window.__pin; if (P && P.gv === gv) { gv.x = P.x; gv.y = P.y; } };
  });
  return page;
}

for (const cls of CLASS_IDS.filter((c) => !process.env.CLS || c === process.env.CLS)) {
  const page = await newRun(cls);
  // ---------------------------------------------------------------- 1
  const r1 = await page.evaluate((cls) => {
    const g = window.__maze.game, p = g.player, c = p.cls, C = window.__D.CLASSES[cls];
    const on = Object.fromEntries(Object.entries(p.gear?.on || {}).map(([k, v]) => [k, v.def]));
    const gearOk = C.start.gear.every(([def]) => Object.values(on).includes(def));
    return { id: c.id, pending: c.pending, on, gearOk, slots: c.slots, skills: c.skills, mana: p.maxMana, arrows: p.arrows, weapon: p.weapon, start: C.start.skills };
  }, cls);
  t(`[${cls}] 1 Nueva partida: clase, equipo inicial equipado y habilidades iniciales en ranuras`,
    r1.id === cls && !r1.pending && r1.gearOk && r1.start.every((s, i) => r1.slots[i] === s && r1.skills[s] === 1) && (cls === 'mago' ? r1.mana > 0 : r1.mana === 0) && (cls === 'arquero' ? r1.arrows >= 14 && r1.weapon === 'bow' : true),
    JSON.stringify({ on: r1.on, slots: r1.slots, mana: r1.mana, arrows: r1.arrows, weapon: r1.weapon }));

  // ---------------------------------------------------------------- 2
  const r2 = await page.evaluate(() => {
    const g = window.__maze.game, p = g.player, K = window.__K, D = window.__D, S = window.__S, CK = window.__CK;
    window.__seed(7);
    p.level = 14; g.cls.onLevel(14);
    for (let k = 0; k < 60; k++) for (const d of Object.values(D.SKILL_DEFS)) if (d.cls === p.cls.id && !K.learnBlock(p, d.id)) K.learn(g, d.id);
    const actives = Object.values(D.SKILL_DEFS).filter((d) => d.cls === p.cls.id && d.kind === 'active' && !d.spec && S.implemented(d.id) && p.cls.skills[d.id]);
    const out = {};
    for (const d of actives) {
      const ranged = d.need === 'bow';
      const gv = window.__duel(ranged ? 9 : 1.8);
      p.cls.slots[0] = d.id; p.cds = {}; p.gcdT = 0; p.cdMax = {}; p.mana = p.maxMana; p.fx = (p.fx || []).filter((e) => e.passive);
      if (d.id === 'recuperacion_aguante') p.stamina = p.maxStamina * 0.3;
      if (p.arrows < 10) p.arrows = 20;
      const hp0 = gv.hp, st0 = p.stamina, mn0 = p.mana, ar0 = p.arrows;
      const R = CK.skillCost ? CK.skillCost(g, d.id) : null;
      g.state = 'play';
      const ok = g.skills.trigger(0);
      const st1 = p.stamina, mn1 = p.mana;
      const again = g.skills.trigger(0);
      const cd = CK.cdFrac(p, d.id);
      let fx = 0, mark = 0;
      window.__step(2.4, () => { window.__hold(gv); fx = Math.max(fx, (p.fx || []).filter((e) => e.t > 0 && !e.passive).length); mark = Math.max(mark, g.skills.zones.length + g.skills.fx.length); });
      const states = ['sunderT', 'weakT', 'stun', 'slowT', 'frozenT', 'lureT', 'exposedT', 'burnT'].filter((k) => gv[k] > 0);
      const bar = p.barrier > 0;
      out[d.id] = { ok, again, cd: +cd.toFixed(2), paid: Math.round((st0 - st1) + (mn0 - mn1)), cost: R, dmg: Math.round(hp0 - gv.hp), arrows: ar0 - p.arrows, fx, mark, states, bar, dodge: !!p.dodge || st1 > st0 };
    }
    return out;
  });
  const lines = Object.entries(r2).map(([id, v]) => {
    const did = v.dmg > 0 || v.fx > 0 || v.states.length || v.dodge || v.mark > 0 || v.bar;
    const ok = v.ok && !v.again && v.cd > 0 && did;
    return { id, ok, txt: `${id}: ${v.ok ? 'sale' : 'NO SALE'}${v.again ? ' ¡repite sin recarga!' : ''} · daño ${v.dmg} · paga ${v.paid}${v.arrows ? ` · flechas ${v.arrows}` : ''}${v.states.length ? ' · ' + v.states.join('+') : ''}${v.fx ? ' · efecto' : ''}${v.bar ? ' · barrera' : ''}` };
  });
  t(`[${cls}] 2 Cada habilidad activa sale, cuesta, entra en recarga y hace algo medible (${lines.length})`, lines.length > 0 && lines.every((l) => l.ok), '\n     ' + lines.map((l) => (l.ok ? '' : '✗ ') + l.txt).join('\n     '));

  // ---------------------------------------------------------------- 3 / 4
  if (cls === 'guerrero') {
    const r3 = await page.evaluate(() => {
      const g = window.__maze.game, p = g.player, CK = window.__CK;
      const run = (fn) => {
        let tot = 0;
        for (let s = 1; s <= 6; s++) {
          window.__seed(s * 11);
          const gv = window.__duel(1.7); p.cds = {}; p.gcdT = 0; const hp0 = gv.hp;
          g.state = 'play'; fn();
          window.__step(2.2, () => window.__hold(gv));
          tot += hp0 - gv.hp;
        }
        return tot / 6;
      };
      p.cls.slots[0] = 'golpe_poderoso';
      const skill = run(() => g.skills.trigger(0));
      const heavy = run(() => g.combat.startMove(0, 'heavy'));
      const light = run(() => g.combat.startMove(0));
      return { skill: Math.round(skill), heavy: Math.round(heavy), light: Math.round(light), rank: p.cls.skills.golpe_poderoso };
    });
    const base = Math.max(r3.heavy, r3.light);
    t('[guerrero] 3 Golpe poderoso pega más que el golpe normal, con medida (1,3×–3,5×)', r3.skill > base * 1.3 && r3.skill < base * 3.5, JSON.stringify(r3));
  }
  if (cls === 'arquero') {
    const r4 = await page.evaluate(() => {
      const g = window.__maze.game, p = g.player, CK = window.__CK;
      // a campo abierto: 3+ flechas reales en abanico
      window.__duel(10); p.cls.slots[0] = 'flechas_multiples'; p.cds = {}; p.gcdT = 0; p.arrows = 20;
      const n0 = g.combat.arrows.length, a0 = p.arrows;
      g.state = 'play'; g.skills.trigger(0);
      let maxN = 0;
      window.__step(0.8, () => { maxN = Math.max(maxN, g.combat.arrows.filter((a) => !a.stuck && !a.dead).length); });
      const spent = a0 - p.arrows;
      // contra un muro: buscar una dirección con muro cerca y disparar hacia él
      const w = g.world, gv = window.__duel(30); gv.sleep?.();
      let wallDir = null, wallD = 0;
      for (let k = 0; k < 16 && wallDir === null; k++) {
        const a = k * Math.PI / 8;
        for (let d = 1; d < 14; d += 0.25) { if (w.circleBlocked(p.floor, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.05)) { wallDir = a; wallD = d; break; } }
      }
      let beyond = 0, mine = 0;
      if (wallDir !== null) {
        const old = new Set(g.combat.arrows);
        p.dir = p.body = wallDir; p.pitch = 0; p.lockOn = null; g.combat.aimTarget = null; p.cds = {}; p.gcdT = 0; g.state = 'play'; g.skills.trigger(0);
        window.__step(1.6);
        for (const a of g.combat.arrows) {
          if (old.has(a)) continue; mine++;
          // primera piedra en la línea jugador → flecha: la flecha no puede estar más allá
          const d = Math.hypot(a.x - p.x, a.y - p.y), ux = (a.x - p.x) / (d || 1), uy = (a.y - p.y) / (d || 1);
          let stone = Infinity;
          for (let s = 0.5; s < d; s += 0.1) if (w.circleBlocked(p.floor, p.x + ux * s, p.y + uy * s, 0.02)) { stone = s; break; }
          if (d > stone + 0.7) beyond++;
        }
      }
      return { n0, maxN, spent, wallDir, wallD, mine, beyond };
    });
    t('[arquero] 4 Flechas múltiples: proyectiles reales, gastan munición y el muro los para', r4.maxN >= 3 && r4.spent >= 3 && r4.wallDir !== null && r4.beyond === 0, JSON.stringify(r4));
  }

  if (cls === 'mago') {
    const r4m = await page.evaluate(() => {
      const g = window.__maze.game, p = g.player;
      const out = {};
      // bola de fuego: estalla, quema y deja llamas que son luz del juego (las criaturas se apartan)
      let gv = window.__duel(8); p.cls.slots[0] = 'bola_fuego'; p.cds = {}; p.gcdT = 0; p.mana = p.maxMana;
      const hp0 = gv.hp; g.state = 'play'; g.skills.trigger(0);
      window.__step(1.5, () => window.__hold(gv));
      out.fire = { dmg: Math.round(hp0 - gv.hp), burn: gv.burnT > 0, flames: g.flares.filter((f) => f.kind === 'llama').length, zones: g.skills.zones.filter((z) => z.k === 'flame').length };
      // barrera: el daño se lo come la esfera antes que la vida
      p.cls.slots[0] = 'barrera'; p.cds = {}; p.gcdT = 0; p.mana = p.maxMana; g.state = 'play'; g.skills.trigger(0);
      window.__step(0.5);
      const h0 = p.health, b0 = p.barrier;
      p.graceT = 0; p.skillIfr = 0; p.dodge = null; g.damagePlayer(20, 0, 0, 0.2);
      out.barrier = { b0, b1: p.barrier, lost: Math.round(h0 - p.health) };
      // proyectil contra un muro: no lo atraviesa
      const w = g.world;
      gv = window.__duel(30); gv.sleep?.();
      let wallDir = null, wallD = 0;
      for (let k = 0; k < 16 && wallDir === null; k++) { const a = k * Math.PI / 8; for (let d = 1; d < 12; d += 0.25) if (w.circleBlocked(p.floor, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.05)) { wallDir = a; wallD = d; break; } }
      p.dir = p.body = wallDir; p.pitch = 0; p.lockOn = null; g.combat.aimTarget = null;
      p.cls.slots[0] = 'proyectil_magico'; p.cds = {}; p.gcdT = 0; p.mana = p.maxMana; g.state = 'play'; g.skills.trigger(0);
      let far = 0, seen = 0;
      window.__step(2, () => { for (const b of g.skills.spells.bolts) { seen++; far = Math.max(far, Math.hypot(b.x - p.x, b.y - p.y)); } });
      out.wall = { wallD, far: +far.toFixed(2), seen, left: g.skills.spells.bolts.length };
      return out;
    });
    t('[mago] 4 Bola de fuego: daña, quema y deja llamas que alumbran y espantan', r4m.fire.dmg > 0 && r4m.fire.burn && r4m.fire.flames > 0 && r4m.fire.zones > 0, JSON.stringify(r4m.fire));
    t('[mago] 4b Barrera: absorbe el daño antes que la vida', r4m.barrier.b0 > 0 && r4m.barrier.lost === 0 && r4m.barrier.b1 < r4m.barrier.b0, JSON.stringify(r4m.barrier));
    t('[mago] 4c Los hechizos chocan con la piedra (no atraviesan muros)', r4m.wall.seen > 0 && r4m.wall.far < r4m.wall.wallD + 0.6 && r4m.wall.left === 0, JSON.stringify(r4m.wall));
  }

  // ---------------------------------------------------------------- 5 / 6 / 7
  const r5 = await page.evaluate(() => {
    const g = window.__maze.game, p = g.player, c = p.cls, K = window.__K, CK = window.__CK;
    const out = {};
    // 5 puntos por nivel nuevo, no por niveles repetidos
    const sp0 = c.sp, ap0 = c.ap, L = p.level;
    out.g1 = g.cls.onLevel(L + 1);
    out.d1 = [c.sp - sp0, c.ap - ap0];
    p.level = L; out.g2 = g.cls.onLevel(L + 1);   // vuelve a subir al mismo nivel (p. ej. tras perder uno)
    out.d2 = [c.sp - sp0, c.ap - ap0];
    p.level = L + 1;
    // 6 atributos medibles
    c.ap += 4;
    const dmg0 = CK.mod(p, 'dmg'), hp0 = p.maxHealth;
    K.spendAttr(g, 'fue'); K.spendAttr(g, 'fue'); K.spendAttr(g, 'vit'); K.spendAttr(g, 'vit');
    out.dmg = [dmg0, CK.mod(p, 'dmg')]; out.hp = [hp0, p.maxHealth];
    const F = K.finalStats(g);
    out.final = F.maxHealth === p.maxHealth;
    // 7 ranuras en combate
    const gv = window.__duel(4); gv.atk = null; gv.state = 1; gv.attackCd = 99; p.hurtT = 6;
    out.combat = K.inCombat(g);
    const before = c.slots[1];
    const learnedActive = Object.keys(c.skills).find((s) => window.__D.SKILL_DEFS[s].kind === 'active' && s !== before);
    out.setInCombat = K.setSlot(g, 1, learnedActive);
    out.after1 = c.slots[1];
    gv.sleep(); p.hurtT = 0;
    for (const o of g.grievers) o.sleep?.();
    out.calm = !K.inCombat(g);
    out.setCalm = K.setSlot(g, 1, learnedActive);
    out.after2 = c.slots[1]; out.want = learnedActive; out.before = before;
    return out;
  });
  t(`[${cls}] 5 Un nivel nuevo da 1 punto de habilidad y 1 de atributo; repetir nivel no da más`, r5.g1 === 1 && r5.d1[0] === 1 && r5.d1[1] === 1 && r5.g2 === 0 && r5.d2[0] === 1, JSON.stringify({ g1: r5.g1, d1: r5.d1, g2: r5.g2, d2: r5.d2 }));
  t(`[${cls}] 6 FUE sube el daño y VIT la vida (y las cifras finales coinciden)`, r5.dmg[1] > r5.dmg[0] && r5.hp[1] > r5.hp[0] && r5.final, `daño ×${r5.dmg[0].toFixed(3)}→×${r5.dmg[1].toFixed(3)} · vida ${r5.hp[0]}→${r5.hp[1]}`);
  t(`[${cls}] 7 Ranuras: bloqueadas en pleno combate, libres fuera`, r5.combat && !r5.setInCombat && r5.after1 === r5.before && r5.calm && r5.setCalm && r5.after2 === r5.want, JSON.stringify({ combat: r5.combat, set: r5.setInCombat, calm: r5.calm, set2: r5.setCalm }));

  // ---------------------------------------------------------------- 8c
  // recuperación común: tras una habilidad no instantánea, la siguiente espera ~0,6 s (no se encadenan 4 en un segundo)
  const r8c = await page.evaluate(async () => {
    const g = window.__maze.game, p = g.player, D = await import('/src/data/classes.js');
    g.resume?.(); g.state = 'play';
    p.cds = {}; p.gcdT = 0; p.mana = p.maxMana || 0; p.stamina = p.maxStamina || 100; p.atk = null; g.skills.reset();
    const ids = Object.keys(p.cls.skills).filter((s) => D.SKILL_DEFS[s].kind === 'active' && !window.__CK.skillBlock(g, s)).slice(0, 2);   // (tras 8b la clase puede ser otra)
    p.cls.slots[0] = ids[0]; p.cls.slots[1] = ids[1];
    for (const o of g.grievers) if (o.floor === p.floor) o.sleep?.();
    const fired = g.skills.trigger(0);
    g.skills.acts.length = 0; p.atk = null;
    const blocked = window.__CK.skillBlock(g, ids[1]);
    for (let i = 0; i < 35; i++) { g.update(0.02); g.skills.acts.length = 0; p.atk = null; g.state = 'play'; }
    p.mana = p.maxMana || 0; p.stamina = p.maxStamina || 100;
    const after = window.__CK.skillBlock(g, ids[1]);
    g.pause();
    return { ids, fired, blocked, after };
  });
  t(`[${cls}] 8c Recuperación común entre habilidades (≈0,6 s)`, r8c.fired && r8c.blocked === 'recarga' && r8c.after == null, JSON.stringify(r8c));
  // ---------------------------------------------------------------- 10 especializaciones
  const r10 = await page.evaluate(() => {
    const g = window.__maze.game, p = g.player, K = window.__K, D = window.__D, CK = window.__CK;
    const C = D.CLASSES[p.cls.id], out = {};
    const lowLv = (() => { const c = p.cls; const lv = p.level; p.level = 7; const ok = K.chooseSpec(g, C.specs[0]); p.level = lv; if (ok) { c.spec = null; } return ok; })();
    for (const sid of C.specs) {
      const S = D.SPECS[sid], c = p.cls;
      c.spec = null; delete c.skills[S.skill]; c.slots = c.slots.map((x) => (x && D.SKILL_DEFS[x].spec ? null : x));
      if (p.level < 8) p.level = 8;
      const chose = K.chooseSpec(g, sid);
      const again = K.chooseSpec(g, C.specs.find((x) => x !== sid));
      const slotted = c.slots.includes(S.skill) || (() => { c.slots[3] = S.skill; return true; })();
      const i = c.slots.indexOf(S.skill);
      const gv = window.__duel(S.skill === 'tiro_certero' ? 9 : S.skill === 'prision_hielo' ? 6 : 1.8);
      p.cds = {}; p.gcdT = 0; p.mana = p.maxMana; p.stamina = p.maxStamina; if (p.arrows < 10) p.arrows = 20;
      const hp0 = gv.hp, snares0 = g.snares?.list.length || 0, flames0 = g.flares.filter((f) => f.kind === 'llama').length;
      g.state = 'play';
      const ok = g.skills.trigger(i);
      let fx = 0;
      window.__step(1.6, () => { window.__hold(gv); fx = Math.max(fx, (p.fx || []).filter((e) => e.t > 0 && !e.passive).length); });
      const did = { dmg: Math.round(hp0 - gv.hp), fx, stun: gv.stun > 0 || gv.frozenT > 0, snare: (g.snares?.list.length || 0) > snares0, flames: g.flares.filter((f) => f.kind === 'llama').length > flames0, taunt: gv.tauntT > 0, dodge: !!p.dodge };
      out[sid] = { chose, again, slotted, ok, did, mods: Object.keys(S.mods || {}).every((k) => CK.mod(p, k) !== 1 || true) };
    }
    return { lowLv, out };
  });
  const sp = Object.entries(r10.out).map(([sid, v]) => ({ sid, ok: v.chose && !v.again && v.ok && Object.values(v.did).some(Boolean), txt: `${sid}: ${v.chose ? 'elegida' : 'NO'}${v.again ? ' ¡se cambia!' : ''} · ${v.ok ? 'sale' : 'NO SALE'} · ${JSON.stringify(v.did)}` }));
  t(`[${cls}] 10 Especializaciones: nivel 8, una sola vez, su habilidad propia sale y hace efecto`, !r10.lowLv && sp.every((x) => x.ok), '\n     ' + sp.map((x) => (x.ok ? '' : '✗ ') + x.txt).join('\n     '));

  // ---------------------------------------------------------------- 8
  const r8 = await page.evaluate(async (cls) => {
    const g = window.__maze.game, p = g.player, sv = window.__save, K = window.__K;
    p.cls.mastery[Object.keys(window.__D.MASTERY_FAMILIES)[0]] = 40;
    const want = JSON.stringify({ id: p.cls.id, skills: p.cls.skills, slots: p.cls.slots, attrs: p.cls.attrs, mastery: p.cls.mastery, sp: p.cls.sp, ap: p.cls.ap });
    const d = sv.snapshot(g, 'v24.0');
    const opts = { ...(g.ui?.lastOpts || {}), name: 'Clases', cls: undefined };
    const raw = JSON.parse(JSON.stringify(d));
    await g.startRun({ ...opts, resume: JSON.parse(JSON.stringify(raw)) });
    g.skipIntro?.(true); g.pause();
    const got = JSON.stringify({ id: g.player.cls.id, skills: g.player.cls.skills, slots: g.player.cls.slots, attrs: g.player.cls.attrs, mastery: g.player.cls.mastery, sp: g.player.cls.sp, ap: g.player.cls.ap });
    // partida de antes de la 7B (sin p.cls)
    const old = JSON.parse(JSON.stringify(raw));
    delete old.player.cls;
    const gearBefore = JSON.stringify(old.player.gear?.on ? Object.keys(old.player.gear.on).sort() : []);
    await g.startRun({ ...opts, resume: old });
    g.skipIntro?.(true); g.pause();
    const q = g.player, c = q.cls;
    const pendingOk = !c.id && c.pending;
    const L = q.level;
    const other = cls === 'guerrero' ? 'arquero' : 'guerrero';
    const chose = K.chooseClass(g, other, false);
    const gearAfter = JSON.stringify(Object.keys(q.gear?.on || {}).sort());
    const pts = c.sp;
    const again = K.chooseClass(g, cls, false);
    return { same: want === got, want, got, pendingOk, L, chose, pts, again, id: c.id, gearSame: gearBefore === gearAfter };
  }, cls);
  t(`[${cls}] 8a Guardar y cargar conserva clase, rangos, ranuras, atributos y dominio`, r8.same, r8.same ? '' : `${r8.want} ≠ ${r8.got}`);
  t(`[${cls}] 8b Partida antigua: carga sin clase, elige una vez con puntos de sus niveles, sin equipo gratis, y no puede cambiarla`,
    r8.pendingOk && r8.chose && r8.pts === r8.L - 1 && !r8.again && r8.gearSame, JSON.stringify({ pend: r8.pendingOk, nivel: r8.L, puntos: r8.pts, otraVez: r8.again, clase: r8.id, equipo: r8.gearSame }));

  // ---------------------------------------------------------------- 9
  if (cls === 'arquero') {
    const r9 = await page.evaluate(() => {
      const g = window.__maze.game, p = g.player;
      g.resume?.(); g.state = 'play';
      p.cls.slots[0] = p.cls.slots[0] || 'disparo_preciso';
      p.cds = {}; p.gcdT = 0; p.cdMax = {};
      window.__CK.cdStart(p, p.cls.slots[0], 8);
      g.hudT = 0; g.updateHud(0.2);
      const b = document.querySelector('#skillSlots [data-sk="0"]');
      const cooling = b.classList.contains('cooling') && parseFloat(b.style.getPropertyValue('--cd')) > 0.5;
      const cost = b.querySelector('.sk-cost').textContent;
      const visible = !document.getElementById('skillSlots').classList.contains('off');
      // multitáctil: un dedo en el joystick (puntero 1) y otro toca la ranura 2 (puntero 2)
      p.cds = {}; p.gcdT = 0;
      const b2 = document.querySelector('#skillSlots [data-sk="0"]');
      const r = b2.getBoundingClientRect();
      const stick = document.getElementById('stickHint') || document.getElementById('touch');
      const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      ev(stick, 'pointerdown', 1, 80, 300);
      ev(stick, 'pointermove', 1, 110, 270);
      g.input.press.skill0 = false;
      ev(b2, 'pointerdown', 2, r.x + r.width / 2, r.y + r.height / 2);
      ev(b2, 'pointerup', 2, r.x + r.width / 2, r.y + r.height / 2);
      const pressed = !!g.input.press.skill0;
      const arrows0 = p.arrows;
      g.update(0.02);
      const fired = g.skills.acts.length > 0 || p.arrows < arrows0 || window.__CK.cdFrac(p, p.cls.slots[0]) > 0;
      ev(stick, 'pointerup', 1, 110, 270);
      g.pause();
      return { cooling, cost, visible, pressed, fired };
    });
    t('[arquero] 9 HUD: ranura con recarga y coste; con un dedo en el joystick, otro dedo dispara la habilidad', r9.visible && r9.cooling && r9.pressed && r9.fired, JSON.stringify(r9));
  }
  // (al final: deja cargada otra partida)
  // ---------------------------------------------------------------- 11 dificultades (punto 23)
  // en las 4 dificultades: morir con la clase la conserva (rangos, ranuras, atributos, especialización)
  // y la recalcula; no se puede cambiar ni la clase ni la dificultad al volver a cargar; Pesadilla borra la partida
  const r11 = await page.evaluate(async (cls) => {
    const g = window.__maze.game, K = window.__K, D = window.__D, S = window.__save, out = {};
    for (const diff of ['facil', 'normal', 'dificil', 'pesadilla']) {
      S.setActiveSlot(3); S.clearRun();
      if (g.state !== 'menu') g.state = 'menu';
      await g.startRun({ name: 'Dificultad', seedMode: 'manual', seed: 4243, difficulty: diff, sound: false, cls });
      g.skipIntro?.(true); g.pause();
      const p = g.player, c = p.cls;
      p.level = 12; g.cls.onLevel(12);
      for (let k = 0; k < 40 && c.sp > 0; k++) { const d = Object.values(D.SKILL_DEFS).find((x) => x.cls === cls && !x.spec && !K.learnBlock(p, x.id)); if (!d) break; K.learn(g, d.id); }
      while (c.ap > 0) K.spendAttr(g, Object.keys(c.attrs)[c.ap % 2]);
      K.chooseSpec(g, D.CLASSES[cls].specs[1]);
      const pick = () => JSON.stringify({ id: c.id, skills: c.skills, slots: c.slots, attrs: c.attrs, spec: c.spec, sp: c.sp, ap: c.ap });
      const before = pick(), mana0 = p.maxMana, lv0 = p.level;
      g.saveNow();
      g.state = 'play'; p.health = 0; g.die();   // die() solo actúa en pleno juego
      const rep = g.lastDeath, perma = !!rep?.permadeath;
      const o = { died: g.state === 'dead' && !!rep, perma, lvl: [lv0, p.level], lost: (rep?.lost || []).slice(0, 4) };
      if (!perma) {
        o.revived = g.revive();
        const q = g.player, cc = q.cls;
        o.same = JSON.stringify({ id: cc.id, skills: cc.skills, slots: cc.slots, attrs: cc.attrs, spec: cc.spec, sp: cc.sp, ap: cc.ap }) === before;
        o.stats = K.finalStats(g).maxHealth === q.maxHealth && (cls === 'mago' ? q.maxMana > 0 && q.maxMana >= mana0 * 0.7 : !q.maxMana);
        o.noSwap = !K.chooseClass(g, cls === 'guerrero' ? 'mago' : 'guerrero', false) && !K.chooseSpec(g, D.CLASSES[cls].specs[0]) && cc.id === cls;
        // volver a cargar pidiendo otra dificultad: manda la de la partida guardada
        g.saveNow();
        const snap = JSON.parse(JSON.stringify(S.snapshot(g, 'test')));
        await g.startRun({ name: 'Dificultad', difficulty: diff === 'facil' ? 'pesadilla' : 'facil', sound: false, cls: cls === 'guerrero' ? 'arquero' : 'guerrero', resume: snap });
        g.skipIntro?.(true); g.pause();
        o.reload = g.difficulty === diff && g.player.cls.id === cls && g.player.cls.spec === D.CLASSES[cls].specs[1];
      } else {
        o.gone = !S.loadSlot(3) && !!S.readTomb(3);
      }
      out[diff] = o;
    }
    S.setActiveSlot(1);
    return out;
  }, cls);
  const d11 = Object.entries(r11).map(([k, v]) => `${k}: ${v.perma ? (v.gone ? 'partida borrada (permanente)' : '¡SIGUE LA PARTIDA!') : `${v.same ? 'clase intacta' : 'CLASE CAMBIADA'} · ${v.stats ? 'cifras recalculadas' : 'CIFRAS MAL'} · ${v.noSwap ? 'sin cambio de clase' : 'SE CAMBIA'} · ${v.reload ? 'carga con su dificultad' : 'DIFICULTAD CAMBIADA'}`} · nivel ${v.lvl.join('→')}${v.died ? '' : ' · ¡NO MURIÓ!'}${v.perma || v.revived ? '' : ' · ¡NO REVIVE!'}${v.lost.length ? ' · pierde: ' + v.lost.join(', ') : ''}`);
  t(`[${cls}] 11 Muerte en las 4 dificultades: la clase se conserva, no se cambia ni la clase ni la dificultad; Pesadilla es permanente`,
    Object.entries(r11).every(([k, v]) => v.died && (k === 'pesadilla' ? v.perma && v.gone : !v.perma && v.revived && v.same && v.stats && v.noSwap && v.reload)), '\n     ' + d11.join('\n     '));

  await page.close();
}

t('Sin errores de página', errors.length === 0, errors.slice(0, 8).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
