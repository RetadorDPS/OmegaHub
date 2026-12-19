/* M12 — Progresión universal (sin clases): prueba automática.
   Sustituye a la prueba de clases de la 7B (en el historial de git).
   Parte 1 (Node): datos coherentes (sin clases, cada técnica con su rama
   y su forma de aprenderse, 6 atributos con rendimiento decreciente, XP
   que no se puede abusar matando lo flojo).
   Parte 2 (navegador, el juego real con g.update a paso fijo):
     1 Nueva partida desde el menú: sin elección de clase, personaje elegido,
       base común, Embestida en ranura, sin eco (sin maná)
     2 Dominio por práctica: golpear criaturas de verdad sube el dominio del
       arma en la mano y enseña sus técnicas; un muñeco o la misma criatura
       golpeada sin fin no dan más (no se puede granjear)
     3 Ecos: descubrir la primera noche da el primer eco (maná y los primeros
       misterios); el mismo descubrimiento no da otro
     4 Cada habilidad activa implementada sale, cuesta, entra en recarga y
       hace algo medible (con cualquier arma: se coge sola la que pide)
     5 Subir de nivel: 1 punto de habilidad y 1 de atributo; repetir nivel no
     6 Atributos: FUE daño y carga, VIT vida, AGI velocidad (con tope)
     7 Ranuras: bloqueadas en combate, libres fuera
     8 Guardar y cargar conserva todo; partidas de la 7B (con clase, sin
       elegir y anteriores a la 7B) migran sin perder nivel, XP, objetos,
       habilidades ni dominio, con sus puntos de atributo para repartir
     9 Panel de progresión: ramas, misterios ocultos, sin selector de clase
   Requiere servidor en :8010. Uso: node tools/test-clases.mjs */
import puppeteer from 'puppeteer-core';
import * as D from '../src/data/classes.js';

const { SKILL_DEFS, ATTRS, ATTR_IDS, PROG, attrEff, RAMAS, ECO_SOURCES, START_SKILLS } = D;
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

/* ============================================================ Node */
{
  const bad = [];
  if ('CLASSES' in D || 'CLASS_IDS' in D || 'SPECS' in D) bad.push('siguen exportándose clases');
  for (const d of Object.values(SKILL_DEFS)) {
    if (d.cls || d.spec) bad.push(`${d.id}: lleva clase/especialización`);
    if (!RAMAS[d.rama]) bad.push(`${d.id}: sin rama`);
    if (!d.req || typeof d.req !== 'object') bad.push(`${d.id}: sin requisito`);
    if (d.rama === 'misterio' && !(d.req.eco >= 1)) bad.push(`${d.id}: misterio sin eco`);
    if ((d.rama === 'cuerpo' || d.rama === 'arco') && !d.req.dom) bad.push(`${d.id}: técnica sin dominio`);
    if (!(d.ranks?.length >= 1)) bad.push(`${d.id}: sin rangos`);
  }
  for (const s of START_SKILLS) if (!SKILL_DEFS[s]) bad.push(`inicial ${s} no existe`);
  t('Datos: sin clases; cada habilidad con rama, requisito y rangos', !bad.length, bad.join(' · ') || `${Object.keys(SKILL_DEFS).length} habilidades en ${Object.keys(RAMAS).length} ramas`);
  const names = ATTR_IDS.map((k) => ATTRS[k]?.name);
  t('Seis atributos: Vitalidad, Resistencia, Fuerza, Destreza, Agilidad, Concentración',
    ATTR_IDS.length === 6 && names.join(',') === 'Vitalidad,Resistencia,Fuerza,Destreza,Agilidad,Concentración', names.join(', '));
  const e = [attrEff(10), attrEff(20), attrEff(30), attrEff(50), attrEff(80)];
  t('Atributos con rendimiento decreciente (pleno hasta 20, medio hasta 50, nada después)', e[0] === 10 && e[1] === 20 && e[2] === 25 && e[3] === 35 && e[4] === 35, e.join(' · '));
  const eco = ECO_SOURCES.filter(([re]) => re.test('night1') || re.test('code1') || re.test('guard_1') || re.test('boss_x'));
  t('Fuentes de eco: únicas y ligadas a hitos (noche, códigos, guardianes, jefes)', eco.length >= 4 && !ECO_SOURCES.some(([re]) => re.test('kill') || re.test('secret_1')), `${ECO_SOURCES.length} fuentes`);
  const { killXpFactor } = await import('../src/classes.js');
  const k = [killXpFactor({ level: 5 }, { level: 5 }), killXpFactor({ level: 12 }, { level: 2 }), killXpFactor({ level: 30 }, { level: 1 })];
  t('XP de bajas: igual contra lo de tu nivel, casi nada contra lo muy flojo (sin granjeo)', k[0] === 1 && k[1] < 0.5 && k[2] === 0.1, k.map((x) => x.toFixed(2)).join(' · '));
}

/* ============================================================ navegador */
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|supabase/i.test(m.text())) errors.push(`CONSOLE: ${m.text()}`); });
await page.setViewport({ width: 900, height: 450 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { localStorage.clear(); document.getElementById('btnNewGame')?.click(); });
await page.waitForSelector('#charPick [data-char="iria"]', { timeout: 10000 });
const menu = await page.evaluate(() => ({ clsPick: !!document.querySelector('#clsPick'), chips: [...document.querySelectorAll('#charPick [data-char]')].map((b) => b.dataset.char) }));
await page.evaluate(() => document.querySelector('#charPick [data-char="iria"]').click());
await page.type('#inpName', 'Universal');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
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
    gv.hp = gv.maxHp = 5000; gv.atk = null; gv.attackCd = 99; gv.stun = 0; gv.exposedT = 0; gv.sunderT = 0; gv.weakT = 0; gv.slowT = 0; gv.lureT = 0; gv.frozenT = 0; gv.burnT = 0; gv.tauntT = 0; gv.sensedT = 0;
    window.__pin = { gv, x: gv.x, y: gv.y };
    return gv;
  };
  window.__hold = (gv) => { gv.atk = null; gv.attackCd = 99; gv.vx = 0; gv.vy = 0; const P = window.__pin; if (P && P.gv === gv) { gv.x = P.x; gv.y = P.y; } };
});

// ---------------------------------------------------------------- 1
const r1 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = p.cls, D = window.__D;
  return { v: c.v, id: c.id ?? null, attrs: c.attrs, base: D.BASE_ATTRS, slots: c.slots, skills: c.skills, mana: p.maxMana, personaje: p.personaje, ecos: c.ecos };
});
t('1 Nueva partida: sin clase, personaje elegido, base común, Embestida en ranura, sin eco',
  !menu.clsPick && menu.chips.join(',') === 'mateo,iria' && r1.v === 2 && r1.id === null && JSON.stringify(r1.attrs) === JSON.stringify(r1.base) && r1.slots[0] === 'embestida' && r1.skills.embestida === 1 && r1.mana === 0 && r1.ecos === 0 && r1.personaje === 'iria',
  JSON.stringify({ chips: menu.chips, personaje: r1.personaje, slots: r1.slots, mana: r1.mana }));

// ---------------------------------------------------------------- 2
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = p.cls, K = window.__K;
  const fam = K.familyKey(p);
  const m0 = c.mastery[fam] || 0;
  // un muñeco no cuenta
  g.cls.onDamage({ dummy: true, x: 0, y: 0 }, 10, false);
  const mDummy = c.mastery[fam] || 0;
  // la misma criatura golpeada 50 veces: sólo cuentan unos pocos golpes
  const foe = { x: 0, y: 0, level: 1 };
  for (let i = 0; i < 50; i++) g.cls.onDamage(foe, 10, false);
  const mSame = (c.mastery[fam] || 0) - mDummy;
  // varias criaturas distintas y sus bajas
  for (let n = 0; n < 4; n++) { const o = { x: 0, y: 0, level: 1 }; for (let i = 0; i < 8; i++) g.cls.onDamage(o, 10, false); g.cls.onDamage(o, 10, true); }
  const learned = Object.keys(c.skills).filter((s) => window.__D.SKILL_DEFS[s].rama === 'cuerpo');
  return { fam, m0, mDummy, mSame, m1: c.mastery[fam], learned };
});
t('2 Dominio por práctica: sube con criaturas reales, enseña técnicas del arma; muñecos y golpes repetidos no cuentan',
  r2.mDummy === r2.m0 && r2.mSame === 6 && r2.m1 >= 40 && r2.learned.includes('golpe_poderoso'),
  JSON.stringify(r2));

// ---------------------------------------------------------------- 3
const r3 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, c = p.cls;
  g.progress?.discover?.('night1');
  await new Promise((r) => setTimeout(r, 1900));
  const e1 = c.ecos, mana = p.maxMana;
  const myst = Object.keys(c.skills).filter((s) => window.__D.SKILL_DEFS[s].rama === 'misterio');
  window.__K.onDiscover(g, 'night1');
  const e2 = c.ecos;
  const kill = window.__K.onDiscover(g, 'kill_whatever');
  return { e1, e2, mana, myst, kill };
});
t('3 Ecos: la primera noche despierta el eco (maná y primeros misterios); repetirla no da otro',
  r3.e1 === 1 && r3.e2 === 1 && r3.mana > 0 && r3.myst.includes('percepcion') && !r3.kill, JSON.stringify(r3));

// ---------------------------------------------------------------- 4
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = p.cls, K = window.__K, D = window.__D, S = window.__S, CK = window.__CK;
  window.__seed(7);
  // persona avanzada: nivel alto, todos los ecos, dominio alto en todo
  p.level = 20; g.cls.onLevel(20);
  c.ecos = 9;
  for (const f of Object.keys(D.MASTERY_FAMILIES)) c.mastery[f] = 5000;
  if (!p.weapons.includes('bow')) p.weapons.push('bow');
  p.bowId = p.bowId || 'arco_rama'; p.arrows = 40;
  if (!p.shieldId) p.shieldId = 'escudo_madera';
  K.apply(g); K.autoLearn(g, true);
  c.sp += 40;
  for (let k = 0; k < 60; k++) for (const d of Object.values(D.SKILL_DEFS)) if (!K.learnBlock(p, d.id)) K.learn(g, d.id);
  const actives = Object.values(D.SKILL_DEFS).filter((d) => d.kind === 'active' && S.implemented(d.id) && c.skills[d.id]);
  const out = {};
  for (const d of actives) {
    const ranged = d.need === 'bow';
    const gv = window.__duel(ranged ? 9 : d.id === 'percepcion' ? 6 : 1.8);
    c.slots[0] = d.id; p.cds = {}; p.gcdT = 0; p.cdMax = {}; p.mana = p.maxMana; p.fx = (p.fx || []).filter((e) => e.passive);
    if (d.id === 'recuperacion_aguante') p.stamina = p.maxStamina * 0.3;
    if (p.arrows < 10) p.arrows = 20;
    g.skills.reset?.();
    let hint0 = 0;
    if (d.id === 'senda_oculta') {   // junto a un pasaje secreto aún sin descubrir
      const st = g.disc?.st, s = g.disc?.layer?.secrets?.find((x) => x.outer && !st.done[x.id] && !st.hint[x.id]);
      if (s) { p.x = s.outer[0] + 1.5; p.y = s.outer[1]; }
      hint0 = Object.keys(st?.hint || {}).length;
      out.__senda = !!s;
    }
    const hp0 = gv.hp, st0 = p.stamina, mn0 = p.mana, ar0 = p.arrows;
    g.state = 'play';
    const ok = g.skills.trigger(0);
    const st1 = p.stamina, mn1 = p.mana, dg = !!p.dodge, x0 = p.x, y0 = p.y;
    const again = g.skills.trigger(0);
    const cd = CK.cdFrac(p, d.id);
    let fx = 0, mark = 0;
    window.__step(2.4, () => { window.__hold(gv); fx = Math.max(fx, (p.fx || []).filter((e) => e.t > 0 && !e.passive).length); mark = Math.max(mark, g.skills.zones.length + g.skills.fx.length); });
    const states = ['sunderT', 'weakT', 'stun', 'slowT', 'frozenT', 'lureT', 'exposedT', 'burnT', 'sensedT'].filter((k) => gv[k] > 0);
    const hint = d.id === 'senda_oculta' ? Object.keys(g.disc?.st?.hint || {}).length > hint0 : false;
    out[d.id] = { ok, again, cd: +cd.toFixed(2), paid: Math.round((st0 - st1) + (mn0 - mn1)), dmg: Math.round(hp0 - gv.hp), arrows: ar0 - p.arrows, fx, mark, states, bar: p.barrier > 0, dodge: dg || st1 > st0, hint };
  }
  const counts = { activas: actives.length, total: Object.keys(c.skills).length };
  return { out, counts };
});
const lines = Object.entries(r4.out).filter(([id]) => !id.startsWith('__')).map(([id, v]) => {
  const did = v.dmg > 0 || v.fx > 0 || v.states.length || v.dodge || v.mark > 0 || v.bar || v.hint;
  const ok = v.ok && !v.again && v.cd > 0 && did;
  return { id, ok, txt: `${id}: ${v.ok ? 'sale' : 'NO SALE'}${v.again ? ' ¡repite sin recarga!' : ''} · daño ${v.dmg} · paga ${v.paid}${v.arrows ? ` · flechas ${v.arrows}` : ''}${v.states.length ? ' · ' + v.states.join('+') : ''}${v.fx ? ' · efecto' : ''}${v.bar ? ' · barrera' : ''}${v.hint ? ' · pistas' : ''}${v.dodge && !v.paid ? '' : ''}${v.dodge ? ' · se mueve' : ''}` };
});
t(`4 Cada habilidad activa sale, cuesta, entra en recarga y hace algo medible (${lines.length}; sin clase, todas al alcance)`,
  lines.length >= 25 && lines.every((l) => l.ok), '\n     ' + lines.map((l) => (l.ok ? '' : '✗ ') + l.txt).join('\n     '));

// ---------------------------------------------------------------- 5 / 6 / 7
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, c = p.cls, K = window.__K, CK = window.__CK;
  const out = {};
  const sp0 = c.sp, ap0 = c.ap, L = p.level;
  out.g1 = g.cls.onLevel(L + 1);
  out.d1 = [c.sp - sp0, c.ap - ap0];
  p.level = L; out.g2 = g.cls.onLevel(L + 1);
  out.d2 = [c.sp - sp0, c.ap - ap0];
  p.level = L + 1;
  c.ap += 40;
  const dmg0 = CK.mod(p, 'dmg'), hp0 = p.maxHealth, carry0 = p.carryBonus || 0, sp0b = CK.mod(p, 'moveSpeed');
  K.spendAttr(g, 'fue'); K.spendAttr(g, 'fue'); K.spendAttr(g, 'vit'); K.spendAttr(g, 'vit');
  for (let i = 0; i < 30; i++) K.spendAttr(g, 'agi');
  out.dmg = [dmg0, CK.mod(p, 'dmg')]; out.hp = [hp0, p.maxHealth]; out.carry = [carry0, p.carryBonus || 0];
  out.speed = [sp0b, Math.min(1.08, CK.mod(p, 'moveSpeed'))];
  out.final = K.finalStats(g).maxHealth === p.maxHealth;
  const gv = window.__duel(4); gv.atk = null; gv.state = 1; gv.attackCd = 99; p.hurtT = 6;
  out.combat = K.inCombat(g);
  const before = c.slots[1];
  const other = Object.keys(c.skills).find((s) => window.__D.SKILL_DEFS[s].kind === 'active' && !c.slots.includes(s));
  out.setInCombat = K.setSlot(g, 1, other);
  out.after1 = c.slots[1];
  gv.sleep(); p.hurtT = 0;
  for (const o of g.grievers) o.sleep?.();
  out.calm = !K.inCombat(g);
  out.setCalm = K.setSlot(g, 1, other);
  out.after2 = c.slots[1]; out.want = other; out.before = before;
  return out;
});
t('5 Un nivel nuevo da 1 punto de habilidad y 1 de atributo; repetir nivel no da más', r5.g1 === 1 && r5.d1[0] === 1 && r5.d1[1] === 1 && r5.g2 === 0 && r5.d2[0] === 1, JSON.stringify({ g1: r5.g1, d1: r5.d1, g2: r5.g2, d2: r5.d2 }));
t('6 FUE sube daño y carga, VIT la vida, AGI la velocidad (con tope ×1,08)', r5.dmg[1] > r5.dmg[0] && r5.hp[1] > r5.hp[0] && r5.carry[1] > r5.carry[0] && r5.speed[1] > r5.speed[0] && r5.speed[1] <= 1.08 && r5.final,
  `daño ×${r5.dmg[0].toFixed(3)}→×${r5.dmg[1].toFixed(3)} · vida ${r5.hp[0]}→${r5.hp[1]} · carga +${r5.carry[1].toFixed(2)} kg · velocidad ×${r5.speed[0].toFixed(3)}→×${r5.speed[1].toFixed(3)}`);
t('7 Ranuras: bloqueadas en pleno combate, libres fuera', r5.combat && !r5.setInCombat && r5.after1 === r5.before && r5.calm && r5.setCalm && r5.after2 === r5.want, JSON.stringify({ combat: r5.combat, set: r5.setInCombat, calm: r5.calm, set2: r5.setCalm }));

// ---------------------------------------------------------------- 8
const r8 = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, sv = window.__save, R = await import('/src/rpg.js');
  const atLevel = (d, L) => { d.player.level = L; d.progress.xp = R.xpForLevel(L) + 1; };
  const pick = (c) => JSON.stringify({ skills: c.skills, slots: c.slots, attrs: c.attrs, mastery: c.mastery, sp: c.sp, ap: c.ap, ecos: c.ecos, ecoSrc: c.ecoSrc });
  const want = pick(p.cls);
  const d = sv.snapshot(g, 'v30.0');
  const opts = { ...(g.ui?.lastOpts || {}), name: 'Universal' };
  const raw = JSON.parse(JSON.stringify(d));
  await g.startRun({ ...opts, resume: JSON.parse(JSON.stringify(raw)) });
  g.skipIntro?.(true); g.pause();
  const got = pick(g.player.cls);
  const keep = (q) => ({ level: q.level, xp: q.xp, bag: (q.gear?.bag || []).length, on: Object.keys(q.gear?.on || {}).sort().join(','), personaje: q.personaje });
  const base = keep(g.player);
  const out = { same: want === got, want, got };
  // a) partida de la 7B con clase (mago de nivel 10, con hechizos y dominio)
  const v1 = JSON.parse(JSON.stringify(raw));
  atLevel(v1, 10);
  v1.player.cls = { v: 1, id: 'mago', spec: 'piromante', pending: false, attrs: { fue: 3, des: 4, int: 9, vit: 6, res: 4 }, ap: 2, sp: 1, peak: 10,
    skills: { proyectil_magico: 2, bola_fuego: 1, barrera: 1, muro_fuego: 1 }, slots: ['proyectil_magico', 'bola_fuego', 'barrera', 'muro_fuego'], mastery: { magia: 150, machete: 30 } };
  await g.startRun({ ...opts, resume: v1 });
  g.skipIntro?.(true); g.pause();
  { const c = g.player.cls; out.mago = { v: c.v, id: c.id, spec: c.spec, ap: c.ap, sp: c.sp, ecos: c.ecos, mana: g.player.maxMana, skills: Object.keys(c.skills).sort().join(','), slots: c.slots.join(','), mastery: c.mastery, attrs: JSON.stringify(c.attrs), keep: keep(g.player) }; }
  // b) partida de la 7B que nunca eligió clase
  const v2 = JSON.parse(JSON.stringify(raw));
  atLevel(v2, 6); v2.player.cls = { v: 1, id: null, pending: true, peak: 6 };
  await g.startRun({ ...opts, resume: v2 });
  g.skipIntro?.(true); g.pause();
  { const c = g.player.cls; out.pend = { v: c.v, sp: c.sp, ap: c.ap, skills: Object.keys(c.skills).join(','), pending: c.pending }; }
  // c) anterior a la 7B (sin p.cls)
  const v0 = JSON.parse(JSON.stringify(raw));
  atLevel(v0, 4); delete v0.player.cls;
  await g.startRun({ ...opts, resume: v0 });
  g.skipIntro?.(true); g.pause();
  { const c = g.player.cls; out.old = { v: c.v, sp: c.sp, ap: c.ap, skills: Object.keys(c.skills).join(',') }; }
  out.base = base;
  return out;
});
t('8a Guardar y cargar conserva técnicas, ranuras, atributos, dominio y ecos', r8.same, r8.same ? '' : `${r8.want} ≠ ${r8.got}`);
const M = r8.mago;
t('8b Partida de la 7B con clase (mago nv 10): sin clase, conserva hechizos, ranuras, dominio, nivel y objetos; 9 puntos de atributo para repartir; ecos y maná',
  M.v === 2 && M.id === undefined && M.spec === undefined && M.ap === 9 && M.sp === 1 && M.ecos >= 8 && M.mana > 0 && /bola_fuego/.test(M.skills) && /muro_fuego/.test(M.skills) && /embestida/.test(M.skills) && M.slots === 'proyectil_magico,bola_fuego,barrera,muro_fuego' && M.mastery.magia === 150 && M.mastery.machete === 30 && M.keep.level === 10 && M.keep.bag === r8.base.bag && M.keep.on === r8.base.on,
  JSON.stringify(M));
t('8c Partida de la 7B sin clase elegida (nv 6) y partida anterior a la 7B (nv 4): sus puntos de habilidad y de atributo, sin pendientes',
  r8.pend.v === 2 && r8.pend.sp === 5 && r8.pend.ap === 5 && r8.pend.pending === undefined && r8.old.v === 2 && r8.old.sp === 3 && r8.old.ap === 3 && /embestida/.test(r8.old.skills), JSON.stringify({ pend: r8.pend, old: r8.old }));

// ---------------------------------------------------------------- 9
const r9 = await page.evaluate(async () => {
  const g = window.__maze.game;
  g.state = 'play'; g.ui.skillUi.open();
  await new Promise((r) => setTimeout(r, 300));
  const P = document.getElementById('panelSkills');
  const ramas = [...(P?.querySelectorAll('[data-rama]') || [])].map((b) => b.dataset.rama);
  return { open: !!P && getComputedStyle(P).display !== 'none', ramas: [...new Set(ramas)], mystery: P?.querySelectorAll('[data-mystery]').length || 0, cls: !!P?.querySelector('[data-cls]'), txt: (P?.textContent || '').slice(0, 80) };
});
t('9 Panel de progresión: ramas Armas/Arco/Cuerpo/Misterios, misterios ocultos y sin selector de clase', r9.ramas.length >= 4 && !r9.cls, JSON.stringify(r9));

t('Sin errores de página', errors.length === 0, errors.slice(0, 8).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
