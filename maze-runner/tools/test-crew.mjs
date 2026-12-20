/* M6B-1 — Escuadras en la partida normal: pruebas en el juego real (navegador).
   1  Sin compañeros ni ventajas de la expedición al empezar (4 dificultades)
   2  Reclutar en el Área: los cuatro roles, nivel 1, equipo común, tope de 4
   3  Equipo: darle una pieza de tu reserva (sin duplicados) y quitársela
   4  Autonomía: con «Explorar» y el jugador QUIETO, el líder abre camino de
      verdad (rejilla real), nunca dentro de un muro, y se apuntan regiones
   5  Dividirse: dos escuadras sin miembros repetidos y destinos distintos
   6  Simulación por distancia: lejos (> 150 m) sigue avanzando (lógica);
      cerca no hay saltos (desplazamiento por fotograma acotado)
   7  Combate cerca: una criatura despierta pelea CONTRA los compañeros y
      la escuadra la abate; experiencia para ellos, no para el jugador
   8  Combate lejos: encuentro con una criatura real resuelto por daño
   9  Reglas por dificultad: Fácil se levanta solo; Pesadilla muere y deja
      su bolsa (se recupera)
   10 Órdenes: las quince se aceptan; «Investigar un punto» y «Regresar a
      la base»
   11 Guardar y continuar: plantel, equipo, escuadras y registro
   12 Coste por fotograma
   Requiere servidor en :8010. Uso: node tools/test-crew.mjs */
import puppeteer from 'puppeteer-core';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|supabase|ERR_FAILED/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 900, height: 450 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });

async function start(diff, seed = 4242) {
  await page.evaluate((d, s) => { const g = window.__maze.game; if (g.state !== 'menu') g.quit(); return g.startRun({ name: 'Prueba', seedMode: 'manual', seed: s, quality: 1, sound: false, difficulty: d }); }, diff, seed);
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
  await page.evaluate(() => {
    const g = window.__maze.game;
    g.skipIntro(true); g.pause();
    // avanza el juego con dt fijo; o.track: máximo desplazamiento por fotograma de los miembros a la vista
    window.__step = (sec, o = {}) => {
      const p = g.player, s = g.squad;
      let maxJump = 0, wall = 0, ms = 0, n = 0;
      for (let k = 0; k < sec / 0.05; k++) {
        if (g.state === 'dead') break;
        g.state = 'play';
        if (o.immortal !== false) p.health = Math.max(p.health, p.maxHealth * 0.9);
        const prev = s.members.map((m) => [m, m.x, m.y, m.floor, m.sim]);
        const t0 = performance.now();
        g.update(0.05);
        ms += performance.now() - t0; n++;
        for (const [m, x, y, f, sim] of prev) {
          if (!s.members.includes(m) || m.floor !== f) continue;
          if (sim !== 'far' && m.sim !== 'far' && m.floor === p.floor && Math.hypot(m.x - p.x, m.y - p.y) < 120) maxJump = Math.max(maxJump, Math.hypot(m.x - x, m.y - y));
          if (g.world.circleBlocked(m.floor, m.x, m.y, 0.2)) wall++;
        }
      }
      if (g.state === 'play') g.state = 'paused';
      return { maxJump, wall, frameMs: ms / Math.max(1, n) };
    };
  });
}

// ---------------------------------------------------------------- 1
const r1 = [];
for (const d of ['facil', 'normal', 'dificil', 'pesadilla']) {
  await start(d);
  r1.push(await page.evaluate(() => { const g = window.__maze.game, s = g.squad; return { d: g.difficulty, rules: s?.rules, n: s?.members.length, active: s?.active, crew: !!g.crew, cover: s?.onPlayerHit(40, null), wiped: s?.wiped() }; }));
}
t('Partida normal en las 4 dificultades: mismo sistema (reglas normales), sin compañeros al empezar', r1.every((x) => x.rules === 'normal' && x.n === 0 && !x.active && x.crew), r1.map((x) => x.d).join(','));
t('Sin ventajas de la expedición: ni escudo de daño ni rescate (el jugador muere con sus reglas)', r1.every((x) => x.cover === 40 && x.wiped === true));

// ---------------------------------------------------------------- 2
await start('normal');
const r2 = await page.evaluate(() => {
  const g = window.__maze.game, c = g.crew;
  const cands = c.candidates();
  const roles = new Set(cands.map((x) => x.role));
  const here = c.canRecruitHere();
  const pick = ['capitan', 'guerrero', 'arquero', 'explorador'].map((r) => cands.find((x) => x.role === r));
  const ok = pick.map((x) => c.recruit(x.id).ok);
  const fifth = c.candidates()[0] ? c.recruit(c.candidates()[0].id) : { ok: false, why: 'sin candidatos' };
  const recs = c.list.map((x) => ({ role: x.role, lvl: x.lvl, hp: x.hp, rar: Object.values(x.gear).map((i) => i.rar), team: x.team }));
  return { roles: [...roles], here, ok, fifth, recs, members: g.squad.members.length, active: g.squad.active };
});
t('Candidatos en el Área con los cuatro roles', r2.here && r2.roles.length === 4, r2.roles.join(','));
t('Reclutar: nivel 1, equipo común, en la escuadra A', r2.ok.every(Boolean) && r2.recs.every((x) => x.lvl === 1 && x.rar.every((q) => q === 'comun') && x.team === 0) && r2.members === 4 && r2.active);
t('Tope de cuatro compañeros a la vez', !r2.fifth.ok, r2.fifth.why);

// ---------------------------------------------------------------- 3
const r3 = await page.evaluate(async () => {
  const g = window.__maze.game, c = g.crew, inv = await import('/src/inventory.js');
  const gb = inv.ensureGear(g.player);
  const inst = inv.makeInstance(g.player, 'machete_desbroce', { rar: 'raro', from: 'prueba', mode: g.difficulty });
  gb.bag.push(inst);
  const war = c.list.find((x) => x.role === 'guerrero');
  const before = war.gear.blade?.uid;
  const r = c.equip(war.id, inst.uid);
  const now = war.gear.blade?.uid, inBag = gb.bag.some((i) => i.uid === inst.uid), oldBack = gb.bag.some((i) => i.uid === before);
  const m = g.squad.members.find((o) => o.id === war.id);
  const all = [...gb.bag, ...Object.values(gb.on || {}).filter(Boolean), ...c.list.flatMap((x) => Object.values(x.gear))].map((i) => i.uid);
  const dup = all.length !== new Set(all).size;
  const un = c.unequip(war.id, 'head');
  return { ok: r.ok, now: now === inst.uid, inBag, oldBack, model: m?.body.bladeId, dup, un, dmg: m?.def.dmg };
});
t('Darle equipo de tu reserva: lo lleva (y su modelo), lo suyo vuelve a tu reserva', r3.ok && r3.now && !r3.inBag && r3.oldBack && r3.model === 'machete_desbroce', `daño ${r3.dmg}`);
t('Un ejemplar está en un solo sitio (sin duplicados); quitar una pieza la devuelve', !r3.dup && r3.un);

// ---------------------------------------------------------------- 4
const r4 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  s.command('explore');
  const L = s.teamLeader(s.teams[0]), x0 = L.x, y0 = L.y, px = p.x, py = p.y;
  const v0 = s.visited[0].reduce((a, b) => a + b, 0);
  const st = window.__step(150);
  const L2 = s.teamLeader(s.teams[0]);
  const v1 = s.visited[0].reduce((a, b) => a + b, 0);
  return { moved: Math.hypot(L2.x - x0, L2.y - y0), pMoved: Math.hypot(p.x - px, p.y - py), cells: v1 - v0, regions: s.regions.size, wall: st.wall, goal: !!s.teams[0].goal || s.teams[0].sub, targets: s.stats.targets, sim: s.teams[0].sim, log: s.log.length, ms: st.frameMs };
});
t('Autonomía: con el jugador quieto, la escuadra explora por su cuenta', r4.moved > 40 && r4.pMoved < 1 && r4.cells > 20, `${r4.moved.toFixed(0)} m, ${r4.cells} celdas nuevas, ${r4.targets} destinos, ${r4.regions} regiones`);
t('Nunca dentro de un muro u objeto', r4.wall === 0, `${r4.wall} muestras`);

// ---------------------------------------------------------------- 5
const r5 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  s.command('split');
  window.__step(40);
  const A = s.teamMembers(s.teams[0]).map((m) => m.id), B = s.teamMembers(s.teams[1]).map((m) => m.id);
  const ga = s.teams[0].goal, gb = s.teams[1].goal;
  return { A, B, inter: A.filter((x) => B.includes(x)).length, sameGoal: ga && gb && Math.hypot(ga.x - gb.x, ga.y - gb.y) < 12, status: s.status(), la: s.teamLeader(s.teams[0])?.roleId, lb: s.teamLeader(s.teams[1])?.roleId };
});
t('Dividirse: dos escuadras con líder, sin miembros repetidos y con destinos distintos', r5.A.length >= 1 && r5.B.length >= 1 && r5.inter === 0 && !r5.sameGoal && /A:.*B:/.test(r5.status), `${r5.status} · líderes ${r5.la}/${r5.lb}`);

// ---------------------------------------------------------------- 6
const r6 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  // el jugador se aleja: lo llevamos a un punto del Área lejos de las escuadras
  const t0 = s.teams[0];
  const L = s.teamLeader(t0);
  const far = [];
  for (let k = 0; k < 400 && !far.length; k++) {
    const x = 5 + Math.random() * (g.world.W - 10), y = 5 + Math.random() * (g.world.H - 10);
    if (!g.world.circleBlocked(0, x, y, 0.4) && Math.hypot(x - L.x, y - L.y) > 220 && s.members.every((m) => Math.hypot(x - m.x, y - m.y) > 200)) far.push({ x, y });
  }
  if (!far.length) return { skip: true };
  p.floor = 0; p.x = far[0].x; p.y = far[0].y;
  window.__step(0.5);
  const sims = s.liveTeams().map((t) => t.sim);
  const x0 = L.x, y0 = L.y;
  // EXP-01 (arreglo de la prueba): se mide lo RECORRIDO, segundo a segundo. Antes se
  // medía la distancia en línea recta entre el principio y el final, y un equipo que
  // explora (va a un hueco, vuelve por otro pasillo) daba «18 m» habiendo andado ~190
  let st = null, moved = 0, px = x0, py = y0;
  for (let i = 0; i < 60; i++) {
    const r = window.__step(1); if (!st) st = r; else { st.wall += r.wall; st.maxJump = Math.max(st.maxJump, r.maxJump); st.frameMs = Math.max(st.frameMs, r.frameMs); }
    const Lk = s.teamLeader(t0); moved += Math.hypot(Lk.x - px, Lk.y - py); px = Lk.x; py = Lk.y;
  }
  const L2 = s.teamLeader(t0);
  return { sims, moved, net: Math.hypot(L2.x - x0, L2.y - y0), farTicks: s.stats.far, wall: st.wall, jump: st.maxJump, ms: st.frameMs };
});
t('Lejos: simulación lógica y sigue avanzando (sin que tú te muevas)', !r6.skip && r6.sims.every((x) => x === 'far') && r6.moved > 60 && r6.wall === 0, `${r6.sims} · ${r6.moved?.toFixed(0)} m recorridos en 60 s (${r6.net?.toFixed(0)} m en línea recta) · ${r6.ms?.toFixed(2)} ms/fotograma`);
// volver junto a la escuadra A: los miembros a la vista no saltan
const r6b = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  const L = s.teamLeader(s.teams[0]);
  const spot = g.world.nearestFloor(L.floor, L.x + 30, L.y, 30) || g.world.nearestFloor(L.floor, L.x, L.y + 30, 30);
  p.floor = L.floor; p.x = spot.x; p.y = spot.y;
  const st = window.__step(40);
  return { sim: s.teams[0].sim, jump: st.maxJump, wall: st.wall };
});
t('Cerca: sin saltos visibles (desplazamiento por fotograma acotado)', r6b.jump < 0.75 && r6b.wall === 0, `máx ${r6b.jump.toFixed(2)} m/fotograma, ${r6b.sim}`);

// ---------------------------------------------------------------- 7
const r7 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  s.command('regroup');
  window.__step(30);
  s.command('protect');
  // una criatura despierta delante del equipo
  const gr = g.grievers.find((o) => !o.dead && !o.sid && o.floor === p.floor) || g.grievers.find((o) => !o.dead && o.floor === p.floor);
  const m0 = s.members[0];
  const spot = g.world.nearestFloor(m0.floor, m0.x + 5, m0.y, 6) || { x: m0.x + 3, y: m0.y };
  gr.wake(spot.x, spot.y, 110);
  gr.parked = false; gr.state = 1; gr.foe = m0; gr.foeT = g.time;
  const pxp = g.progress?.xp || 0;
  const hp0 = s.members.map((m) => m.body.health);
  const xp0 = s.members.map((m) => m.rec.xp);
  let hit = false;
  for (let k = 0; k < 60 && !gr.dead; k++) { window.__step(0.5); if (s.members.some((m, i) => m.body.health < hp0[i] - 1)) hit = true; }
  return { dead: gr.dead, hit, pxp: (g.progress?.xp || 0) - pxp, xp: s.members.map((m, i) => m.rec.xp - xp0[i]), kills: s.stats.kills, bag: s.members.map((m) => m.rec.bag.length) };
});
t('Cerca: la criatura pelea contra los compañeros y la escuadra la abate', r7.dead && r7.hit, `abatidos ${r7.kills}`);
t('Experiencia y botín para la escuadra (no para ti)', r7.xp.some((x) => x > 0) && r7.pxp === 0 && r7.bag.some((x) => x > 0), `xp ${r7.xp.join('/')} · jugador +${r7.pxp} · bolsas ${r7.bag.join('/')}`);

// ---------------------------------------------------------------- 8
const r8 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad, p = g.player;
  s.command('explore');
  const t0 = s.teams[0], L = s.teamLeader(t0);
  // jugador lejos
  for (let k = 0; k < 400; k++) {
    const x = 5 + Math.random() * (g.world.W - 10), y = 5 + Math.random() * (g.world.H - 10);
    if (!g.world.circleBlocked(0, x, y, 0.4) && s.members.every((m) => Math.hypot(x - m.x, y - m.y) > 220)) { p.floor = 0; p.x = x; p.y = y; break; }
  }
  window.__step(1);
  const gr = g.grievers.find((o) => !o.dead && o.floor === L.floor && !o.guardian && !o.elite && o.variant !== 'palido');
  gr.wake(L.x + 2, L.y, 110); gr.parked = false; gr.dormant = false;
  gr.x = L.x + 1.5; gr.y = L.y;
  const k0 = s.stats.kills;
  window.__step(20);
  return { sim: t0.sim, dead: gr.dead, kills: s.stats.kills - k0 };
});
t('Lejos: un encuentro con una criatura real se resuelve (daño de los dos bandos)', r8.sim === 'far' && r8.dead && r8.kills >= 1, r8.sim);

// ---------------------------------------------------------------- 9
async function downRule(diff) {
  await start(diff, 777);
  return page.evaluate(() => {
    const g = window.__maze.game, c = g.crew, s = g.squad, p = g.player;
    const cand = c.candidates()[0]; c.recruit(cand.id);
    const m = s.members[0];
    // una criatura despierta y hostil junto a él (peligro) y el jugador lejos
    const gr = g.grievers.find((o) => !o.dead && o.floor === m.floor);
    gr.wake(m.x + 1.2, m.y, 5000); gr.parked = false; gr.state = 1;
    for (let k = 0; k < 400; k++) {
      const x = 5 + Math.random() * (g.world.W - 10), y = 5 + Math.random() * (g.world.H - 10);
      if (!g.world.circleBlocked(0, x, y, 0.4) && Math.hypot(x - m.x, y - m.y) > 40 && Math.hypot(x - m.x, y - m.y) < 55) { p.floor = 0; p.x = x; p.y = y; break; }
    }
    m.hurt(99999, gr);
    const down = m.down;
    const items0 = g.items.filter((it) => it.type === 'crewpack' && !it.taken).length;
    for (let k = 0; k < 120 && s.members.includes(m) && m.down; k++) { window.__step(0.5); gr.x = m.x + 1.2; gr.y = m.y; gr.hp = 5000; gr.dead = false; }
    const pack = g.items.find((it) => it.type === 'crewpack' && !it.taken);
    let rec = null;
    if (pack) { p.x = pack.x; p.y = pack.y; p.floor = pack.floor; const bag0 = g.player.gear?.bag?.length || 0; g.pickup(pack); rec = { taken: pack.taken, got: (g.player.gear?.bag?.length || 0) - bag0 }; }
    return { down, dead: !s.members.includes(m), up: s.members.includes(m) && !m.down, packs: g.items.filter((it) => it.type === 'crewpack').length - items0, rec, fallen: c.fallen.length };
  });
}
const f9 = await downRule('facil');
t('Fácil: un compañero caído se levanta solo (malherido)', f9.down && f9.up && !f9.dead);
const n9 = await downRule('pesadilla');
t('Pesadilla: si nadie lo levanta a tiempo, muere (permanente) y deja su bolsa', n9.down && n9.dead && n9.packs >= 1 && n9.fallen === 1);
t('La bolsa del caído se recupera (su equipo vuelve a tu reserva)', n9.rec?.taken && n9.rec.got >= 1, JSON.stringify(n9.rec));

// ---------------------------------------------------------------- 10
await start('normal', 999);
const r10 = await page.evaluate(async () => {
  const g = window.__maze.game, c = g.crew, s = g.squad;
  const T = await import('/src/squadteams.js');
  for (const x of c.candidates().slice(0, 3)) c.recruit(x.id);
  const res = {};
  for (const id of T.ORDER_LIST) res[id] = s.command(id, 'all', id === 'point' ? { x: g.player.x + 20, y: g.player.y, floor: 0 } : {});
  s.command('regroup'); window.__step(10);
  // investigar un punto: llegar y barrer
  const p = g.player, spot = g.world.nearestFloor(0, p.x + 40, p.y + 10, 30) || g.world.nearestFloor(0, p.x - 40, p.y, 30);
  s.command('point', 'all', { x: spot.x, y: spot.y, floor: 0 });
  window.__step(60);
  const L = s.teamLeader(s.teams[0]);
  const dPoint = Math.hypot(L.x - spot.x, L.y - spot.y);
  const ord1 = s.teams[0].order;
  s.command('base');
  window.__step(80);
  const L2 = s.teamLeader(s.teams[0]);
  return { res, dPoint, ord1, base: s.teams[0].sub, area: g.world.regionAt(0, L2.x, L2.y) };
});
t('Las quince órdenes se aceptan', Object.values(r10.res).every(Boolean), Object.keys(r10.res).length + ' órdenes');
t('Investigar un punto: van y lo barren', r10.dPoint < 45, `${r10.dPoint.toFixed(0)} m del punto (${r10.ord1})`);
t('Regresar a la base: llegan al Área y esperan', r10.base === 'atBase' && r10.area === 0, r10.base);

// ---------------------------------------------------------------- 11
const r11 = await page.evaluate(async () => {
  const g = window.__maze.game, s = g.squad, c = g.crew;
  s.command('explore'); window.__step(30);
  s.command('split'); window.__step(10);
  const before = { names: c.list.map((x) => x.name + ':' + x.lvl + ':' + x.xp + ':' + x.team), uids: c.list.flatMap((x) => Object.values(x.gear).map((i) => i.uid)).sort(), orders: s.teams.map((t) => t.order), log: s.log.length, known: s.known.size };
  const ok = g.saveNow();
  const S = await import('/src/save.js');
  const d = S.loadRunData();
  g.quit();
  await g.startRun({ name: d.runName, seedMode: 'manual', seed: d.seed, quality: 1, sound: false, difficulty: d.difficulty, resume: d });
  const g2 = window.__maze.game, s2 = g2.squad, c2 = g2.crew;
  const after = { names: c2.list.map((x) => x.name + ':' + x.lvl + ':' + x.xp + ':' + x.team), uids: c2.list.flatMap((x) => Object.values(x.gear).map((i) => i.uid)).sort(), orders: s2.teams.map((t) => t.order), log: s2.log.length, known: s2.known.size };
  const inWall = s2.members.some((m) => g2.world.circleBlocked(m.floor, m.x, m.y, 0.2));
  return { ok, before, after, n: s2.members.length, active: s2.active, inWall, hasCrew: !!d.crew, hasSq: !!d.squadN };
});
t('Guardar y continuar: plantel, niveles, equipo, escuadras y órdenes', r11.ok && r11.hasCrew && r11.hasSq && JSON.stringify(r11.before.names) === JSON.stringify(r11.after.names) && JSON.stringify(r11.before.uids) === JSON.stringify(r11.after.uids) && JSON.stringify(r11.before.orders) === JSON.stringify(r11.after.orders) && r11.active && !r11.inWall, r11.after.names.join(' '));
t('Guardar y continuar: registro y memoria de exploración', r11.after.log === r11.before.log && r11.after.known === r11.before.known, `${r11.after.log} entradas, ${r11.after.known} lugares`);

// ---------------------------------------------------------------- 12
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro?.(true); g.pause();
  window.__step = window.__step || null; });
const r12 = await page.evaluate(() => {
  const g = window.__maze.game, s = g.squad;
  let ms = 0;
  for (let k = 0; k < 200; k++) { g.state = 'play'; const t0 = performance.now(); s.update(0.05); ms += performance.now() - t0; }
  g.state = 'paused';
  return { ms: ms / 200, n: s.members.length, teams: s.liveTeams().length };
});
t('Coste de las escuadras por fotograma (tope 2 ms)', r12.ms < 2, `${r12.ms.toFixed(3)} ms con ${r12.n} compañeros en ${r12.teams} escuadras`);

t('Sin errores en la consola', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
process.exit(fails ? 1 : 0);
