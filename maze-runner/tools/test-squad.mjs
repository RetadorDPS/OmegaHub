/* EXTRA — Expedición asistida: pruebas en el juego real (navegador).
   1 Arranque desde la portada: modo aparte, 4 miembros, dificultad normal
   2 Exploración guiada: la capitana elige destinos reales, abre camino,
     no deja atrás al jugador, pisa regiones nuevas y no da vueltas
   3 Combate: el equipo abate a un Griever despierto; la XP es del jugador
   4 Protección: un golpe mortal no mata (rescate); sí con el equipo caído
   5 Derrota (barrido total): sin penalizaciones de dificultad; se sigue
   6 Órdenes: esperar, reagrupar, te sigo, otro destino, refugio, descansar
   7 Noche: al atardecer el equipo busca refugio (o aguanta)
   8 Aislamiento: guardado propio (ni ranuras ni clasificación), carga
     con el equipo, y una partida normal sin equipo
   9 Coste: milisegundos del equipo por fotograma
   El juego se avanza a mano (g.update con dt fijo). Requiere servidor
   en :8010. Uso: node tools/test-squad.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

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
// partidas normales y clasificación ANTES (no deben cambiar)
const before = await page.evaluate(() => {
  localStorage.removeItem('mazerunner.expedicion.v1');
  const o = {}; for (const k of Object.keys(localStorage)) if (/^mazerunner\.(slot\.|scores|run\.)/.test(k)) o[k] = localStorage.getItem(k);
  return o;
});

// ---------------------------------------------------------------- 1
await page.evaluate(() => document.getElementById('btnExpedition').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => {
  const g = window.__maze.game;
  g.skipIntro(true);
  g.pause();
  window.__trail = [];
  // avanza el juego; el jugador sigue a la capitana unos metros por detrás en su rastro
  window.__step = (sec, o = {}) => {
    const p = g.player, tr = window.__trail;
    let maxLead = 0, leadSum = 0, n = 0, sqMs = 0;
    for (let k = 0; k < sec / 0.05; k++) {
      if (g.state === 'dead' || g.state === 'win') break;
      g.state = 'play';
      if (o.immortal !== false) p.health = Math.max(p.health, p.maxHealth * 0.9);
      const t0 = performance.now();
      g.update(0.05);
      // coste del equipo: se mide aparte con una llamada equivalente
      const L = g.squad?.leader;
      if (L && o.follow !== false) {
        tr.push([L.x, L.y, L.floor]);
        if (tr.length > 400) tr.shift();
        const back = tr[Math.max(0, tr.length - 22)];
        if (back[2] === p.floor && !g.world.circleBlocked(p.floor, back[0], back[1], 0.3)) { p.vx = (back[0] - p.x) / 0.05; p.vy = (back[1] - p.y) / 0.05; p.x = back[0]; p.y = back[1]; }
        const d = Math.hypot(L.x - p.x, L.y - p.y);
        maxLead = Math.max(maxLead, d); leadSum += d; n++;
      }
      sqMs += performance.now() - t0;
    }
    if (g.state === 'play') g.state = 'paused';
    return { maxLead, avgLead: n ? leadSum / n : 0, frameMs: sqMs / Math.max(1, sec / 0.05) };
  };
});
const r1 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  return { exp: g._expRun, active: !!s?.active, n: s?.members.length, diff: g.difficulty, roles: s?.members.map((m) => m.def.role).join(','),
    near: s?.members.every((m) => Math.hypot(m.x - g.player.x, m.y - g.player.y) < 6), hud: !document.getElementById('squadBar').classList.contains('hidden') };
});
t('Arranque desde la portada: expedición con 4 compañeros junto al jugador', r1.exp && r1.active && r1.n === 4 && r1.near, r1.roles);
t('Dificultad fija «normal» (no altera las cuatro dificultades)', r1.diff === 'normal');

// ---------------------------------------------------------------- 2
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  const x0 = p.x, y0 = p.y;
  const cells = new Map();
  let dist = 0, px = p.x, py = p.y;
  let maxLead = 0, frames = 0;
  for (let k = 0; k < 60; k++) {
    const st = window.__step(5);
    maxLead = Math.max(maxLead, st.maxLead);
    const key = `${p.floor}:${Math.floor(p.x / 6)},${Math.floor(p.y / 6)}`;
    cells.set(key, (cells.get(key) || 0) + 1);
    dist += Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; frames++;
  }
  const revisits = [...cells.values()].filter((v) => v > 3).length;
  return { targets: s.stats.targets, regions: s.regions.size, blocked: s.stats.blocked, dist: Math.round(dist), far: Math.round(Math.hypot(p.x - x0, p.y - y0)),
    maxLead: +maxLead.toFixed(1), cells: cells.size, revisits, goal: s.goal?.label, mode: s.mode, label: g.world.regionLabel(p.floor, p.x, p.y) };
});
t('Exploración: la capitana elige destinos y abre camino', r2.targets >= 5 && r2.dist > 250, `${r2.targets} destinos, ${r2.dist} m recorridos, ahora en ${r2.label}`);
t('Exploración: pisa regiones nuevas', r2.regions >= 3, `${r2.regions} regiones`);
t('Exploración: no deja atrás al jugador', r2.maxLead < 36, `máx. ${r2.maxLead} m por delante`);
t('Exploración: no da vueltas por los mismos pasillos', r2.revisits <= Math.max(3, r2.cells * 0.12), `${r2.cells} celdas distintas, ${r2.revisits} repetidas >3 veces`);

// ---------------------------------------------------------------- 3
const r3 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player, w = g.world;
  // despierta un Griever cerca del jugador
  const gr = g.grievers.find((x) => !x.dead && !x.sid && x.variant !== 'palido' && x.floor === 0);
  const spot = w.nearestFloor(p.floor, p.x + 7, p.y, 8) || w.nearestFloor(p.floor, p.x - 7, p.y, 8);
  gr.x = spot.x; gr.y = spot.y; gr.floor = p.floor;
  gr.wake?.(spot.x, spot.y, 110);
  gr.dormant = false; gr.active = true; gr.state = 1; gr.target = { x: p.x, y: p.y };
  const xp0 = g.progress.xp, kills0 = g.kills, sk0 = s.stats.kills;
  let tt = 0;
  for (; tt < 30 && !gr.dead; tt += 0.5) window.__step(0.5, { follow: false });
  return { dead: gr.dead, t: tt, xp: g.progress.xp - xp0, kills: g.kills - kills0, squadKills: s.stats.kills - sk0, hp: Math.round(p.health) };
});
t('Combate: el equipo abate al Griever', r3.dead && r3.squadKills >= 1, `en ${r3.t} s`);
t('Combate: la experiencia es para el jugador', r3.xp > 0, `+${r3.xp} XP`);

// ---------------------------------------------------------------- 4
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  g.state = 'play';
  s.rescueT = 0;
  const res0 = s.stats.rescues;
  p.health = 5; p.graceT = 0;
  // el guerrero cubre al jugador al azar (40 %): ese golpe no llega y no hay
  // rescate que medir (fallo intermitente de la prueba, M6A): se fija el azar
  const rnd = Math.random; Math.random = () => 0.99;
  try { g.damagePlayer(500, 1, 0, 1, null); } finally { Math.random = rnd; }
  const a = { hp: p.health, state: g.state, rescues: s.stats.rescues - res0 };
  // otra vía: la vida llega a 0 por cualquier cosa
  p.graceT = 0; p.health = 0; window.__step(0.1, { immortal: false, follow: false });
  a.hp2 = p.health; a.state2 = g.state;
  g.state = 'paused';
  return a;
});
t('Protección: un golpe mortal no te mata con el equipo en pie (rescate)', r4.hp > 0 && r4.rescues === 1, `vida ${Math.round(r4.hp)}`);
t('Protección: vida a 0 por otra vía → te levantan', r4.hp2 > 0 && r4.state2 !== 'dead');

// ---------------------------------------------------------------- 5
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  const inv0 = JSON.stringify(p.inv), coins0 = p.coins, lvl0 = p.level;
  for (const m of s.members) m.hurt(1e6);
  g.state = 'play'; p.graceT = 0; p.health = 3;
  g.damagePlayer(500, 1, 0, 1, null);
  window.__step(0.1, { immortal: false, follow: false });
  const dead = g.state === 'dead', rep = g.lastDeath;
  const ok = g.revive();
  return { dead, exp: !!rep?.expedition, lost: rep?.lost?.length ?? -1, sameInv: JSON.stringify(p.inv) === inv0, coins: p.coins === coins0, lvl: p.level === lvl0, revived: ok, up: s.members.every((m) => !m.down), area: g.world.regionAt(p.floor, p.x, p.y) === 0 };
});
t('Derrota sólo con barrido total (los 4 caídos)', r5.dead && r5.exp);
t('Derrota: sin pérdidas de dificultad (objetos, monedas, nivel)', r5.lost === 0 && r5.sameInv && r5.coins && r5.lvl);
t('Derrota: se sigue en el Área con el equipo en pie', r5.revived && r5.up && r5.area);

// ---------------------------------------------------------------- 6
const r6 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player, out = {};
  window.__step(20);
  s.command('wait');
  const pos = s.members.map((m) => [m.x, m.y]);
  // el jugador se aleja; el equipo se queda
  // a un sitio a ~14 m al que se llega ANDANDO (antes: 14 m en línea recta,
  // a veces al otro lado de un muro, con un rodeo de 80 m imposible en 15 s)
  let far = null;
  for (const [dx, dy] of [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]]) {
    const q = g.world.nearestFloor(p.floor, p.x + dx, p.y + dy, 10);
    if (!q || Math.hypot(q.x - p.x, q.y - p.y) < 9) continue;
    if (g.nav.pathLen(p.floor, p.x, p.y, q.x, q.y, 9000) <= 26) { far = q; break; }
  }
  far = far || g.world.nearestFloor(p.floor, p.x + 14, p.y, 10) || p;
  p.x = far.x; p.y = far.y;
  window.__step(4, { follow: false });
  out.wait = s.members.every((m, i) => Math.hypot(m.x - pos[i][0], m.y - pos[i][1]) < 2.5);
  s.command('regroup');
  out.regroup = false;
  for (let k = 0; k < 30 && !out.regroup; k++) { window.__step(0.5, { follow: false }); out.regroup = s.members.every((m) => Math.hypot(m.x - p.x, m.y - p.y) < 6.5); }
  out.modeAfter = s.mode;
  s.command('follow'); out.follow = s.mode === 'follow';
  s.command('explore'); window.__step(4);
  const g1 = s.goal && { x: s.goal.x, y: s.goal.y };
  s.command('dest'); window.__step(4);
  out.dest = !!(g1 && s.goal && Math.hypot(s.goal.x - g1.x, s.goal.y - g1.y) > 3);
  s.command('refuge'); out.refuge = ['refuge', 'rest', 'hold'].includes(s.mode); out.refMode = s.mode;
  s.command('explore');
  // descansar fuera de un refugio: se niega. M5B: hay más refugios (fogatas de
  // corredores); si el jugador ha acabado dentro de uno, se le saca a un sitio libre
  if (s._atRefuge()) {
    const w = g.world, x0 = p.x, y0 = p.y;
    search: for (let r = 6; r < 80; r += 2) for (let a = 0; a < 16; a++) {
      const x = x0 + Math.cos(a / 16 * Math.PI * 2) * r, y = y0 + Math.sin(a / 16 * Math.PI * 2) * r;
      if (w.circleBlocked(p.floor, x, y, 0.5)) continue;
      p.x = x; p.y = y; if (!s._atRefuge()) break search;
    }
  }
  out.outside = !s._atRefuge();
  const toasts = [];
  const tt = g.toast.bind(g); g.toast = (m, d) => { toasts.push(m); tt(m, d); };
  s.command('rest'); out.restRefused = toasts.some((m) => /refugio|Área/.test(m)) && !s.restBoost;
  g.toast = tt;
  return out;
});
t('Orden «Esperad»: el equipo se queda quieto', r6.wait);
t('Orden «Reagrupaos»: todos vuelven contigo', r6.regroup, `después: ${r6.modeAfter}`);
t('Órdenes «Voy yo delante» y «Otro destino»', r6.follow && r6.dest);
t('Orden «Buscar refugio»', r6.refuge, r6.refMode);
t('Descansar sólo en un refugio', r6.outside && r6.restRefused);

// ---------------------------------------------------------------- 7
const r7 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  s.command('explore');
  // de vuelta a la exploración y, a media mañana, el atardecer
  window.__step(30);
  g.cycleT = 600 - 140; g.warnStage = 0;
  window.__step(2);
  const m1 = s.mode, said = s.leader.say;
  // en el Área de noche: descanso (la noche pasa más deprisa)
  const f = g.world.nearestFloor(0, g.camp.fire.x + 2, g.camp.fire.y + 2, 6);
  p.floor = 0; p.x = f.x; p.y = f.y;
  for (const m of s.members) m.place(f.x, f.y, 0);
  g.cycleT = 610; g.isNight = true; g.warnStage = 0;
  window.__step(1.5, { follow: false });
  const m2 = s.mode;
  s.command('rest');
  const c0 = g.cycleT;
  window.__step(3, { follow: false });
  const fast = g.cycleT - c0;
  return { m1, said, m2, boost: s.restBoost, fast: +fast.toFixed(1) };
});
t('Atardecer: el equipo busca refugio o se prepara para la noche', ['refuge', 'rest', 'hold'].includes(r7.m1), `${r7.m1} · «${r7.said}»`);
t('De noche en el Área: descanso; la noche pasa más deprisa', r7.m2 === 'rest' && r7.fast > 6, `${r7.fast} s de reloj en 3 s`);

// ---------------------------------------------------------------- 8
const r8 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  g.state = 'play';
  const ok = g.saveNow();
  g.state = 'paused';
  const d = JSON.parse(localStorage.getItem('mazerunner.expedicion.v1') || 'null');
  const o = {}; for (const k of Object.keys(localStorage)) if (/^mazerunner\.(slot\.|scores|run\.)/.test(k)) o[k] = localStorage.getItem(k);
  return { ok, has: !!d, squad: !!d?.squad, members: d?.squad?.m?.length, slots: o, pos: s.members.map((m) => [Math.round(m.x), Math.round(m.y)]), regions: s.regions.size };
});
t('Guardado propio de la expedición (con el equipo)', r8.ok && r8.has && r8.squad && r8.members === 4);
t('Las ranuras individuales y la clasificación no cambian', JSON.stringify(r8.slots) === JSON.stringify(before), Object.keys(r8.slots).join(',') || 'sin ranuras');
// cargar: portada → Expedición asistida → Continuar.
// El estado se lee JUSTO al cargar (antes de que corra ningún fotograma: con el
// juego en marcha el equipo se mueve y la comparación era intermitente)
await page.evaluate(() => {
  const g = window.__maze.game, proto = Object.getPrototypeOf(g.squad), orig = proto.load;
  proto.load = function (d) { orig.call(this, d); window.__sqLoaded = { pos: this.members.map((m) => [Math.round(m.x), Math.round(m.y)]), regions: this.regions.size }; };
  g.state = 'play'; g.quit();
});
await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
await page.evaluate(() => document.getElementById('btnExpedition').click());
await page.waitForFunction(() => !document.getElementById('confirm').classList.contains('hidden'), { timeout: 5000 });
await page.evaluate(() => document.getElementById('cfYes').click());
await page.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.squad?.active, { timeout: 20000 });
const r8b = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  const L = window.__sqLoaded || {};
  return { exp: g._expRun, pos: L.pos, regions: L.regions, intro: !!g.intro };
});
t('Continuar la expedición: equipo y exploración restaurados', r8b.exp && !r8b.intro && JSON.stringify(r8b.pos) === JSON.stringify(r8.pos) && r8b.regions === r8.regions, `regiones ${r8b.regions}`);
// partida normal: sin equipo
await page.evaluate(() => { const g = window.__maze.game; g.quit(); });
await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.evaluate(() => document.getElementById('btnStart').click());
await page.evaluate(() => new Promise((r) => setTimeout(r, 400)));
// si había ranura ocupada pide confirmación
await page.evaluate(() => { if (!document.getElementById('confirm').classList.contains('hidden')) document.getElementById('cfYes').click(); });
await page.waitForFunction(() => window.__maze.game.state === 'play' && !window.__maze.game._expRun, { timeout: 20000 });
const r8c = await page.evaluate(() => { const g = window.__maze.game, s = g.squad; return { rules: s?.rules, n: s?.members.length, active: !!s?.active, wiped: s?.wiped(), cover: s ? s.onPlayerHit(50, null) : -1, exp: g._expRun, bar: document.getElementById('squadBar').classList.contains('hidden') }; });
// M6B-1: la partida normal usa el MISMO sistema con reglas 'normal': sin compañeros
// hasta reclutarlos y sin las ventajas de la expedición (ni escudo, ni rescates)
t('Partida normal: reglas normales, sin compañeros ni ventajas de la expedición', r8c.rules === 'normal' && r8c.n === 0 && !r8c.active && r8c.wiped === true && r8c.cover === 50 && !r8c.exp, JSON.stringify(r8c));

// ---------------------------------------------------------------- 9
await page.evaluate(() => { const g = window.__maze.game; g.quit(); });
await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
await page.evaluate(() => document.getElementById('btnExpedition').click());
await page.waitForFunction(() => !document.getElementById('confirm').classList.contains('hidden'), { timeout: 5000 });
await page.evaluate(() => document.getElementById('cfYes').click());
await page.waitForFunction(() => window.__maze.game.state === 'play' && window.__maze.game.squad?.active, { timeout: 20000 });
const r9 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  g.pause();
  window.__trail = [];
  window.__step(5);
  // coste sólo del equipo: se cronometra la propia llamada del juego
  let ms = 0, n = 0, worst = 0;
  const up = s.update.bind(s);
  s.update = (dt) => { const t0 = performance.now(); up(dt); const d = performance.now() - t0; ms += d; n++; worst = Math.max(worst, d); };
  window.__step(30);
  s.update = up;
  return { avg: +(ms / n).toFixed(3), worst: +worst.toFixed(2) };
});
t('Coste del equipo por fotograma (medido, CPU del entorno)', r9.avg < 0.6, `media ${r9.avg} ms · peor ${r9.worst} ms`);

t('Sin errores en la consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLO(S)` : '\nTODO OK');
process.exit(fails ? 1 : 0);
