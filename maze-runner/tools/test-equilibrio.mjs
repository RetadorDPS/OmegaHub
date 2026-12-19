/* RETIRADA EN M12: ya no hay clases (progresión universal, ver tools/test-clases.mjs).
   Se conserva como referencia para una futura prueba de equilibrio por estilos de juego
   (espada, arco, misterios); fallaba desde antes de M11.

   M7B — Equilibrio de clases contra todos los tipos de criatura.
   Duelos simulados en el juego real (g.update a paso fijo, la IA de la
   criatura ataca de verdad). El corredor lo lleva un bot sencillo e igual
   para todos: se encara, se acerca o mantiene distancia según su clase,
   corre (gastando aguante) si la criatura huye, no lanza golpes «cansados»
   (espera a tener aguante),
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
     6 Escenarios (punto 22 de la misión): manada (2 comunes y un
       acechador) en abierto o en un pasillo (vale cualquiera de las dos: el
       jugador elige dónde pelear), corredor estrecho (< 2,2 m), de noche (pálido y común)
       (en estos tres el bot se cubre cuando una criatura anuncia un golpe,
       si no lleva el arco en la mano, y guarda aguante para ello) y,
       al nivel ≥ 12, el Custodio (con 3 botiquines; el bot esquiva hacia
       atrás cuando anuncia un golpe cerca, guarda aguante para esquivar,
       salta la onda, le rodea hasta la espalda
       o entra cuando queda expuesto, como haría un jugador): todas las clases lo superan.
   Cada duelo se repite REP veces (2) con su propio azar y se promedia.
   Requiere servidor en :8010. Uso: node tools/test-equilibrio.mjs */
import puppeteer from 'puppeteer-core';
if (!process.env.FORZAR) { console.log('⏸ test-equilibrio retirada en M12 (sin clases). Ver cabecera.'); process.exit(0); }

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const CLASSES = (process.env.CLS || 'guerrero,arquero,mago').split(',');
const FOES = (process.env.FOES || 'comun,acechador,bruto,escupidor,palido').split(',');
const LEVELS = (process.env.LV || '6,14').split(',').map(Number);
const REP = +(process.env.REP || 2);
const TRACE = !!process.env.TRACE;   // depuración: traza cada 0,5 s de cada duelo   // repeticiones de cada duelo con distinto azar (se promedian)

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const results = {};   // results[L][cls][foe] = { t, lost, alive }

for (const cls of CLASSES) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  if (TRACE) page.on('console', (m) => { if (m.text().startsWith('[')) console.log(m.text()); });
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
    const r = await page.evaluate(async (cls, L, FOES, REP, TRACE) => {
      const g = window.__maze.game, p = g.player;
      g.skipIntro(true);
      const K = await import('/src/classes.js'), D = await import('/src/data/classes.js');
      const E = await import('/src/entities.js'), RPG = await import('/src/rpg.js'), CB = await import('/src/combat.js');
      const { shove, hurtOf } = CB;
      const PL = await import('/src/player.js');   // velocidad y gasto reales de correr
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
      const BOSS = await import('/src/boss.js'), R = await import('/src/rules.js'), GM = await import('/src/game.js');
      // un pasillo estrecho (< 2,2 m) cerca del Área con 5 m de pasillo libre a la vista: corredores
      const findCorridor = () => {
        for (let r = 6; r < 160; r += 1) for (let k = 0; k < 32; k++) {
          const a0 = (k / 32) * Math.PI * 2, x = w.spawn.x + Math.cos(a0) * r, y = w.spawn.y + Math.sin(a0) * r;
          if (w.circleBlocked(0, x, y, 0.5)) continue;
          p.x = x; p.y = y; p.floor = 0; g._spaceW = null; g.time += 1;
          if (R.spaceWidth(g) >= 2.2) continue;
          for (let j = 0; j < 16; j++) {
            // 3 puestos libres a 5, 6,2 y 7,4 m pasillo adelante (para la manada en el pasillo)
            const b0 = (j / 16) * Math.PI * 2, at = [5, 6.2, 7.4].map((r) => [Math.cos(b0) * r, Math.sin(b0) * r]);
            if (at.some(([ox, oy]) => w.circleBlocked(0, x + ox, y + oy, 0.6) || !w.hasLineOfSight(0, x, y, x + ox, y + oy, 9))) continue;
            return { x, y, fx: at[0][0], fy: at[0][1], at, wd: +R.spaceWidth(g).toFixed(2) };
          }
        }
        return null;
      };
      const corr = findCorridor();
      // un duelo: cfg.foes = variantes, cfg.at = posiciones relativas; cfg.boss = el Custodio
      const duel = (cfg, sd) => {
        seed = sd;
        const base = cfg.spot || w.spawn;
        p.floor = 0; p.x = base.x; p.y = base.y; p.z = 0; p.dir = p.body = 0;
        p.health = p.maxHealth; p.stamina = p.maxStamina; p.mana = p.maxMana || 0; p.cds = {}; p.fx = (p.fx || []).filter((e) => e.passive);
        p.atk = null; p.dodge = null; p.guard = null; p.barrier = 0; p.hurtT = 0; p.arrows = 60; p.graceT = 0;
        g.isNight = !!cfg.night; g.cycleT = cfg.night ? GM.DAY_LEN + 60 : 100;
        for (const o of g.grievers) if (o.floor === 0 && !o.bossId) o.sleep();
        g.flares.length = 0; g.skills.reset(); g.combat.arrows.length = 0; p.gcdT = 0;   // nada del duelo anterior sigue volando
        let foes;
        if (cfg.boss) {
          // la Cámara del Custodio, como al bajar por la escalera; con botiquines (un jugador los llevaría)
          g.legacy.enter(true);
          const b = g.legacy.boss(); b._brain.reset(); b._brain.wake(0);
          p.x = b.x - 9; p.y = b.y; p.inv = [{ type: 'medkit', n: 3 }];
          foes = [b];
        } else {
          const pool = g.grievers.filter((x) => x.floor === 0 && !x.bossId);
          foes = cfg.foes.map((v, i) => {
            const gv = pool[i];
            gv.variant = v; gv.V = E.VARIANTS[v]; gv.elite = false; gv.spec = null;
            const [ox, oy] = cfg.at[i];
            gv.wake(base.x + ox, base.y + oy, 100);
            const S = RPG.grieverStats(L, RPG.diffOf(g.difficulty));
            gv.level = L; gv.maxHp = gv.hp = Math.round(S.hp * gv.V.hp); gv.dmgMul = S.dmg * gv.V.dmg; gv.spdMul = S.speed * gv.V.spd; gv.senseMul = 1;
            gv.state = 1; gv.lastX = p.x; gv.lastY = p.y; gv.target = p; gv.dormant = false; gv.active = true;
            return gv;
          });
        }
        const hp0 = p.health, Tmax = cfg.boss ? 240 : cfg.foes.length > 1 ? 120 : 75;
        let T = 0, basic = 0, meds = 0, died = false, cur = null; const tr = [];
        const dt = 0.02;
        while (T < Tmax && p.health > 0) {
          const live = foes.filter((f) => !f.dead);
          if (!live.length) break;
          // se centra en una criatura hasta abatirla (como un jugador); luego, la más cercana
          if (!cur || cur.dead) cur = live.reduce((m, f) => (Math.hypot(f.x - p.x, f.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? f : m));
          const gv = cur;
          const dx = gv.x - p.x, dy = gv.y - p.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
          if (!p.atk && !p.dodge) { p.dir = p.body = a; }
          p.lockOn = gv;
          const reach = 1.9 + hurtOf(gv).r;
          const ranged = cls === 'arquero';
          // contra el Custodio: esquivar hacia atrás cuando anuncia un golpe cerca, y curarse con poca vida
          if (cfg.boss) {
            const br = gv._brain;
            // esquiva al final del aviso (el golpe aún sigue al jugador hasta el 70 %), si está cerca y delante
            if (br.atk && br.atk.phase === 'wind' && br.atk.t > br.atk.wind - 0.3 && d < 8 && !p.dodge) { g.skills.reset?.(); g.combat.tryDodge(); }
            // la onda de la fase 2 se salta cuando llega
            if (br.ring) { const rd = Math.hypot(p.x - br.ring.x, p.y - br.ring.y) - br.ring.r; if (rd > 0 && rd < 1.3) g.input.press.jump = true; }
            if (p.health < p.maxHealth * 0.35 && g.player.inv.some((i) => i.type === 'medkit' && i.n > 0) && !p.atk) { g.useItem('medkit'); meds++; }
          }
          // escenarios: cubrirse cuando una criatura cercana anuncia un golpe (sin arco en la mano), como haría un jugador
          let guarding = false;
          if (cfg.guard && p.weapon !== 'bow' && !p.dodge && p.stamina > 15) {
            guarding = live.some((f) => f.atk && f.atk.phase === 'wind' && Math.hypot(f.x - p.x, f.y - p.y) < 1.9 + hurtOf(f).r + 0.8);
            g.input.dodgeHeld = guarding;
            if (guarding && !p.guard && !(p.guardBreakT > 0)) { g.skills.reset?.(); g.combat.raiseGuard(); }
          } else g.input.dodgeHeld = false;
          // moverse: el arquero mantiene 7–10 m; el mago 5–9 m mientras tenga maná; el resto, al cuerpo a cuerpo
          const kite = ranged || (cls === 'mago' && p.mana > 12);
          if (cfg.boss && !p.atk && !p.dodge) {
            // el Custodio tiene coraza delante (×0,35): se le rodea hasta la espalda, o se entra cuando queda expuesto
            const br = gv._brain, want = kite ? 8 : reach - 0.5;
            const [ux, uy] = br.open > 0 ? [-Math.cos(a), -Math.sin(a)] : [-Math.cos(br.face), -Math.sin(br.face)];
            const tx = gv.x + ux * want - p.x, ty = gv.y + uy * want - p.y, td = Math.hypot(tx, ty);
            if (td > 0.4) {
              const run = td > 1.5 && p.stamina > 12, sp = run ? PL.SPRINT : 4.2;
              if (run) p.stamina = Math.max(0, p.stamina - PL.SPRINT_DRAIN * dt);
              shove(p, w, tx / td * sp * dt, ty / td * sp * dt, g);
            }
          } else if (!p.atk && !p.dodge) {
            if (kite && d < (ranged ? 6.5 : 4.5)) shove(p, w, -Math.cos(a) * 3.6 * dt, -Math.sin(a) * 3.6 * dt, g);
            else if (!kite && d > reach - 0.3) {
              // lejos (p. ej. una criatura que huye herida), corre como lo haría un jugador, gastando aguante
              const run = d > reach - 0.1 && p.stamina > 12;
              const sp = run ? PL.SPRINT : 4.2;
              if (run) p.stamina = Math.max(0, p.stamina - PL.SPRINT_DRAIN * dt);
              shove(p, w, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, g);
            }
          }
          // ranuras listas
          g.state = 'play';
          if (!g.skills.busy && !p.atk && !p.dodge && !guarding) {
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
          if (!g.skills.busy && !p.atk && !p.dodge && !guarding && basic <= 0) {
            if (ranged) {
              if (p.weapon !== 'bow') p.weapon = 'bow';
              g.combat.fireArrow(1, 0, { L: g.combat.launchAt(gv.x, gv.y, Math.min(1.5, hurtOf(gv).h * 0.6), 1) });
              basic = Math.max(1.05, (CB.bowStats?.(p)?.drawTime || 0.9) + 0.25);   // tensar de verdad lleva su tiempo
            } else if (d < reach && p.stamina >= 12 && !((cfg.boss || cfg.guard) && p.stamina < 35 && !(gv._brain?.open > 0))) { g.combat.startMove(0); basic = 0.1; }   // sin golpes «cansados»; en los escenarios guarda aguante para cubrirse o esquivar
          }
          g.update(dt);
          T += dt;
          if (g.state === 'dead') { died = true; break; }   // muerte de verdad (luego la partida le haría reaparecer en la fogata)
          if (TRACE && Math.round(T / dt) % 25 === 0) tr.push([+T.toFixed(1), +d.toFixed(1), Math.round(gv.hp / gv.maxHp * 100), gv._brain ? gv._brain.st + (gv._brain.open > 0 ? '!' : '') + (gv._brain.atk ? ':' + gv._brain.atk.kind + '.' + gv._brain.atk.phase : '') : gv.state, +(gv.fleeT || 0).toFixed(1), Math.round(p.stamina), p.atk ? 'A' : g.skills.busy ? 'S' : p.guard ? 'G' : '-', Math.round(p.health), live.length].join(' '));
        }
        if (TRACE) console.log(`[${cls} nv${L} ${cfg.foes?.join('+') || 'custodio'}]`, tr.join(' | '));
        g.isNight = false; g.cycleT = 100; g.input.dodgeHeld = false; p.guard = null;
        const hpEnd = died ? 0 : Math.max(0, p.health);
        if (died) { g.state = 'play'; g.lastDeath = null; p.health = p.maxHealth; }
        return { t: +T.toFixed(1), lost: Math.round(hp0 - hpEnd), pct: Math.round((hp0 - hpEnd) / p.maxHealth * 100), alive: !died && p.health > 0, killed: !died && foes.every((f) => f.dead), foeHp: foes[0].maxHp, meds };
      };
      for (const foe of FOES) {
        const runs = [];
        // todas empiezan a la misma distancia: un encuentro típico al doblar una esquina del laberinto
        // (cada duelo con su propio azar: no depende del orden)
        for (let rep = 0; rep < REP; rep++) runs.push(duel({ foes: [foe], at: [[6, 0]] }, 1234 + L * 97 + FOES.indexOf(foe) * 13 + rep * 7919));
        out[foe] = agg(runs);
      }
      // escenarios (punto 22): manada, corredor estrecho, de noche; el Custodio solo al nivel alto
      const scen = {
        manada: { foes: ['comun', 'comun', 'acechador'], at: [[6, 0], [6, 2.5], [7, -2.5]], guard: true },
        manada_pasillo: corr && { foes: ['comun', 'comun', 'acechador'], at: corr.at, spot: corr, guard: true },
        corredor: corr && { foes: ['comun'], at: [[corr.fx, corr.fy]], spot: corr, guard: true },
        noche: { foes: ['palido', 'comun'], at: [[6, 0], [-7, 1]], night: true, guard: true },
      };
      if (L >= 12) scen.guardian = { boss: true };
      const sc = {};
      for (const [k, cfg] of Object.entries(scen)) {
        if (!cfg) { sc[k] = null; continue; }
        const runs = [];
        for (let rep = 0; rep < (cfg.boss ? 1 : REP); rep++) runs.push(duel(cfg, 777 + L * 31 + k.length * 101 + rep * 7919));
        sc[k] = { ...agg(runs), meds: runs[0].meds };
      }
      out.__scen = sc; out.__corr = corr && corr.wd;
      g.pause();
      return { out, hp: p.maxHealth, slots: c.slots, attrs: c.attrs };
    }, cls, L, FOES, REP, TRACE);
    results[L] = results[L] || {};
    results[L][cls] = r.out;
    console.log(`  ${cls} nv${L} (vida ${r.hp}; ranuras ${r.slots.filter(Boolean).join(', ')})`);
    for (const [k, v] of Object.entries(r.out.__scen)) console.log(`     [${k}${k === 'corredor' ? ' ' + r.out.__corr + ' m' : ''}]`.padEnd(16) + (v ? `${v.killed ? `superado en ${v.t} s (${v.runs.join(' / ')})` : `NO superado (${v.t} s)`} · pierde ${v.pct} %${v.meds ? ` · ${v.meds} botiquín(es)` : ''}${v.alive ? '' : ' · MUERE'}` : 'sin sitio'));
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
// 6 (punto 22): cada clase supera la manada, el corredor estrecho y la noche; al nivel alto, también al Custodio
for (const L of LEVELS) {
  const R = results[L];
  const keys = Object.keys(R[CLASSES[0]].__scen);
  const bad = [];
  const won = (v) => v && v.killed && v.alive;
  // la manada se supera en abierto o en el pasillo (el jugador elige dónde pelear; el guerrero, en el pasillo)
  for (const c of CLASSES) for (const k of keys) {
    const S = R[c].__scen;
    if (k === 'manada' || k === 'manada_pasillo') { if (k === 'manada' && !won(S.manada) && !won(S.manada_pasillo)) bad.push(`${c}/manada (ni en abierto ni en pasillo)`); continue; }
    if (!won(S[k])) bad.push(`${c}/${k}`);
  }
  t(`Nv ${L} · 6 Todas superan: manada (en abierto o en pasillo), ${keys.filter((k) => !k.startsWith('manada')).join(', ')}`, !bad.length, bad.length ? `no: ${bad.join(', ')}` : CLASSES.map((c) => `${c} ${keys.map((k) => R[c].__scen[k].t).join('/')} s`).join(' · '));
}
t('5 Sin errores de página', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
