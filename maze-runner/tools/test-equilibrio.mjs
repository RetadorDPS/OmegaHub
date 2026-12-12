/* M7B — Equilibrio de clases contra todos los tipos de criatura.
   Duelos simulados en el juego real (g.update a paso fijo, la IA de la
   criatura ataca de verdad). El corredor lo lleva un bot sencillo e igual
   para todos: se encara, se acerca o mantiene distancia según su clase,
   usa sus ranuras cuando están listas y si no, el ataque básico (golpe,
   flecha o proyectil; sin maná, el bastón). No esquiva ni bloquea: mide
   la clase, no la habilidad del jugador.
   Para cada clase (nivel 6 y 14, puntos repartidos como lo haría un
   jugador: las habilidades de su árbol y los atributos de su estilo)
   frente a Griever, Acechador, Bruto, Escupidor y Pálido del mismo nivel:
   tiempo hasta abatirla, vida perdida y si sobrevive.
   Criterios:
     1 Ninguna clase es universalmente superior: ninguna gana a las otras
       dos en tiempo Y en vida perdida en todos los duelos.
     2 Cada clase tiene al menos un duelo en el que es la mejor (en tiempo
       o en vida perdida).
     3 Todas sobreviven a un Griever común de su nivel con el bot sencillo.
     4 Diferencias moderadas: el tiempo medio de cada clase está dentro de
       ×1,8 del de la más rápida.
     5 Sin errores de página.
   Cada duelo se repite REP veces (2) con su propio azar y se promedia.
   Requiere servidor en :8010. Uso: node tools/test-equilibrio.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const CLASSES = (process.env.CLS || 'guerrero,arquero,mago').split(',');
const FOES = (process.env.FOES || 'comun,acechador,bruto,escupidor,palido').split(',');
const LEVELS = (process.env.LV || '6,14').split(',').map(Number);
const REP = +(process.env.REP || 2);   // repeticiones de cada duelo con distinto azar (se promedian)

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const results = {};   // results[L][cls][foe] = { t, lost, alive }

for (const cls of CLASSES) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  page.on('pageerror', (e) => errors.push(`[${cls}] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|supabase/i.test(m.text())) errors.push(`[${cls}] ${m.text()}`); });
  await page.setViewport({ width: 640, height: 360 });
  await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
  await page.evaluate((c) => { localStorage.clear(); localStorage.setItem('mazerunner.cls', c); document.getElementById('btnNewGame')?.click(); }, cls);
  await page.evaluate((c) => document.querySelector(`#clsPick [data-cls="${c}"]`)?.click(), cls);
  await page.type('#inpName', 'Equilibrio');
  await page.click('#btnStart');
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });

  for (const L of LEVELS) {
    const r = await page.evaluate(async (cls, L, FOES, REP) => {
      const g = window.__maze.game, p = g.player;
      g.skipIntro(true);
      const K = await import('/src/classes.js'), D = await import('/src/data/classes.js');
      const E = await import('/src/entities.js'), RPG = await import('/src/rpg.js'), CB = await import('/src/combat.js');
      const { shove, hurtOf } = CB;
      // azar fijo: críticos, variación y decisiones de la IA iguales para todas las clases
      let seed = 1234 + L;
      Math.random = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      // nivel y puntos como los repartiría un jugador
      RPG.applyLevel(p, L); g.cls.onLevel(L);
      const c = p.cls;
      const pref = { guerrero: ['fue', 'vit', 'res'], arquero: ['des', 'pre', 'vit'], mago: ['int', 'vit', 'res'] }[cls];
      for (let i = 0; c.ap > 0; i++) K.spendAttr(g, pref[i % pref.length]);
      for (let k = 0; k < 40 && c.sp > 0; k++) {
        const cand = Object.values(D.SKILL_DEFS).filter((d) => d.cls === cls && !d.spec && !K.learnBlock(p, d.id))
          .sort((a, b) => (c.skills[a.id] ? 1 : 0) - (c.skills[b.id] ? 1 : 0) || (a.kind === 'active' ? 0 : 1) - (b.kind === 'active' ? 0 : 1) || a.lvl - b.lvl);
        if (!cand.length) break;
        K.learn(g, cand[0].id);
      }
      // ranuras: las 4 activas de más daño o utilidad para el duelo (excluye la de distraer)
      const act = Object.keys(c.skills).filter((s) => D.SKILL_DEFS[s].kind === 'active' && s !== 'distraccion' && s !== 'recuperacion_aguante');
      // las de más daño primero (como pondría un jugador para un duelo): daño × impactos
      const hurts = (s) => { const r = D.SKILL_DEFS[s].r?.[0] || {}; return (r.dmg || 0) * (r.n || 1); };
      act.sort((a, b) => hurts(b) - hurts(a) || D.SKILL_DEFS[b].lvl - D.SKILL_DEFS[a].lvl);
      // el guerrero lleva siempre su carga para acortar distancia (como lo haría un jugador)
      if (cls === 'guerrero' && act.includes('embestida')) { act.splice(act.indexOf('embestida'), 1); act.splice(3, 0, 'embestida'); }
      for (let i = 0; i < 4; i++) c.slots[i] = act[i] || null;
      if (cls === 'mago' && !c.slots.includes('proyectil_magico')) c.slots[3] = 'proyectil_magico';
      K.apply(g);
      const out = {};
      const w = g.world;
      const agg = (R) => ({ t: +(R.reduce((a, r) => a + r.t, 0) / R.length).toFixed(1), lost: Math.round(R.reduce((a, r) => a + r.lost, 0) / R.length),
        pct: Math.round(R.reduce((a, r) => a + r.pct, 0) / R.length), alive: R.every((r) => r.alive), killed: R.every((r) => r.killed), foeHp: R[0].foeHp, runs: R.map((r) => r.t) });
      for (const foe of FOES) {
       const runs = [];
       for (let rep = 0; rep < REP; rep++) {
        seed = 1234 + L * 97 + FOES.indexOf(foe) * 13 + rep * 7919;   // cada duelo con su propio azar: no depende del orden
        // arena: el centro del Área, todo lo demás dormido
        p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.z = 0; p.dir = p.body = 0;
        p.health = p.maxHealth; p.stamina = p.maxStamina; p.mana = p.maxMana || 0; p.cds = {}; p.fx = (p.fx || []).filter((e) => e.passive);
        p.atk = null; p.dodge = null; p.guard = null; p.barrier = 0; p.hurtT = 0; p.arrows = 60; p.graceT = 0;
        for (const o of g.grievers) if (o.floor === 0) o.sleep();
        g.flares.length = 0; g.skills.reset(); g.combat.arrows.length = 0; p.gcdT = 0;   // nada del duelo anterior sigue volando
        const gv = g.grievers.find((x) => x.floor === 0 && !x.bossId);
        gv.variant = foe; gv.V = E.VARIANTS[foe]; gv.elite = false; gv.spec = null;
        // todas empiezan a la misma distancia: un encuentro típico al doblar una esquina del laberinto
        const start = 6;
        gv.wake(p.x + start, p.y, 100);
        const S = RPG.grieverStats(L, RPG.diffOf(g.difficulty));
        gv.level = L; gv.maxHp = gv.hp = Math.round(S.hp * gv.V.hp); gv.dmgMul = S.dmg * gv.V.dmg; gv.spdMul = S.speed * gv.V.spd; gv.senseMul = 1;
        gv.state = 1; gv.lastX = p.x; gv.lastY = p.y; gv.target = p; gv.dormant = false; gv.active = true;
        const hp0 = p.health;
        let T = 0, basic = 0;
        const dt = 0.02;
        while (T < 75 && !gv.dead && p.health > 0) {
          const dx = gv.x - p.x, dy = gv.y - p.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
          if (!p.atk && !p.dodge) { p.dir = p.body = a; }
          p.lockOn = gv;
          const reach = 1.9 + hurtOf(gv).r;
          const ranged = cls === 'arquero';
          // moverse: el arquero mantiene 7–10 m; el mago 5–9 m mientras tenga maná; el resto, al cuerpo a cuerpo
          const kite = ranged || (cls === 'mago' && p.mana > 12);
          if (!p.atk && !p.dodge) {
            if (kite && d < (ranged ? 6.5 : 4.5)) shove(p, w, -Math.cos(a) * 3.6 * dt, -Math.sin(a) * 3.6 * dt, g);
            else if (!kite && d > reach - 0.3) shove(p, w, Math.cos(a) * 4.2 * dt, Math.sin(a) * 4.2 * dt, g);
          }
          // ranuras listas
          g.state = 'play';
          if (!g.skills.busy && !p.atk) {
            for (let i = 0; i < 4; i++) {
              const id = c.slots[i]; if (!id) continue;
              const def = D.SKILL_DEFS[id];
              if (def.need === 'melee' && d > reach + 0.6) continue;
              if (id === 'embestida' && (d < reach + 0.8 || d > 6.5)) continue;   // la carga, para llegar
              if (g.skills.trigger(i)) break;
            }
          }
          // ataque básico
          basic -= dt;
          if (!g.skills.busy && !p.atk && basic <= 0) {
            if (ranged) {
              if (p.weapon !== 'bow') p.weapon = 'bow';
              g.combat.fireArrow(1, 0, { L: g.combat.launchAt(gv.x, gv.y, Math.min(1.5, hurtOf(gv).h * 0.6), 1) });
              basic = Math.max(1.05, (CB.bowStats?.(p)?.drawTime || 0.9) + 0.25);   // tensar de verdad lleva su tiempo
            } else if (d < reach) { g.combat.startMove(0); basic = 0.1; }
          }
          g.update(dt);
          T += dt;
        }
        runs.push({ t: +T.toFixed(1), lost: Math.round(hp0 - Math.max(0, p.health)), pct: Math.round((hp0 - Math.max(0, p.health)) / p.maxHealth * 100), alive: p.health > 0, killed: !!gv.dead, foeHp: gv.maxHp });
       }
        out[foe] = agg(runs);
      }
      g.pause();
      return { out, hp: p.maxHealth, slots: c.slots, attrs: c.attrs };
    }, cls, L, FOES, REP);
    results[L] = results[L] || {};
    results[L][cls] = r.out;
    console.log(`  ${cls} nv${L} (vida ${r.hp}; ranuras ${r.slots.filter(Boolean).join(', ')})`);
    for (const f of FOES) { const v = r.out[f]; console.log(`     ${f.padEnd(10)} ${v.killed ? `abatida en ${String(v.t).padStart(5)} s (${v.runs.join(' / ')})` : `NO abatida (${v.t} s)`} · pierde ${String(v.pct).padStart(3)} % ${v.alive ? '' : '· MUERE'}`); }
  }
  await page.close();
}

// ---------------------------------------------------------------- criterios
const score = (v) => (v.killed ? v.t : 120) + (v.alive ? 0 : 60);
for (const L of LEVELS) {
  const R = results[L];
  const dominated = CLASSES.filter((c) => FOES.every((f) => CLASSES.every((o) => o === c || (score(R[c][f]) <= score(R[o][f]) && R[c][f].pct <= R[o][f].pct))));
  t(`Nv ${L} · 1 Ninguna clase es mejor en tiempo y en vida perdida contra todas`, dominated.length === 0, dominated.length ? `domina: ${dominated}` : '');
  const bestIn = Object.fromEntries(CLASSES.map((c) => [c, FOES.filter((f) => CLASSES.every((o) => o === c || score(R[c][f]) <= score(R[o][f])) || CLASSES.every((o) => o === c || R[c][f].pct <= R[o][f].pct))]));
  t(`Nv ${L} · 2 Cada clase es la mejor en algún duelo`, CLASSES.every((c) => bestIn[c].length > 0), CLASSES.map((c) => `${c}: ${bestIn[c].join(', ') || '—'}`).join(' · '));
  t(`Nv ${L} · 3 Todas sobreviven a un Griever común de su nivel`, CLASSES.every((c) => R[c].comun.alive && R[c].comun.killed), CLASSES.map((c) => `${c}: ${R[c].comun.killed ? R[c].comun.t + ' s' : 'no'} / −${R[c].comun.pct} %`).join(' · '));
  const avg = Object.fromEntries(CLASSES.map((c) => [c, FOES.reduce((s, f) => s + score(R[c][f]), 0) / FOES.length]));
  const best = Math.min(...Object.values(avg));
  t(`Nv ${L} · 4 Diferencias moderadas (tiempo medio ≤ ×1,8 del más rápido)`, CLASSES.every((c) => avg[c] <= best * 1.8), CLASSES.map((c) => `${c} ${avg[c].toFixed(1)} s`).join(' · '));
}
t('5 Sin errores de página', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
