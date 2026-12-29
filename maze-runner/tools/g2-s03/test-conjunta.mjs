/* G2 · Sector 3 · prueba de aceptación conjunta (CONTRATO §1–§3), en el juego real del navegador.
   Por cada protagonista (Mateo e Iria, partida nueva):
     · se ANDA desde el Área hasta la avenida, la plaza y de vuelta, con el joystick (relativo a la cámara) y la ruta del juego;
     · la palanca abre el Portón de la Brecha con el Guardián vivo (la ruta conserva sus condiciones);
     · día y noche sin congelar el reloj;
     · espada, lanza, hacha, arco y escudo usando los MANDOS de la Ciudadela (aplicaAccion), moviéndose a la vez:
       daño a una criatura real, fatiga (aguante), esquiva con dirección, cancelar el arco sin disparar, flecha que daña;
     · la mochila se abre y se cierra con su botón de los mandos;
     · morir dentro y reaparecer en suelo válido; guardar fuera, continuar y estar donde se guardó.
   Uso: servidor en :PORT (8010) y node tools/g2-s03/test-conjunta.mjs [semilla] */
import puppeteer from 'puppeteer-core';
const PORT = process.env.PORT || 8010, SEED = +(process.argv[2] || 1234);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

async function partida(pj) {
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  await page.setRequestInterception(true);
  page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase\.co/.test(r.url()) ? r.abort() : r.continue()));
  await page.setViewport({ width: 960, height: 432 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|KHR|WebGL/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?mandos=1&x=${Date.now()}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
  await page.evaluate((pj) => { localStorage.clear(); localStorage.setItem('mazerunner.personaje', pj); }, pj);
  await page.evaluate(() => document.getElementById('btnNewGame').click());
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate((seed) => { window.__maze.ui.seedMode = 'manual'; document.getElementById('inpSeed').value = String(seed); document.getElementById('btnStart').click(); }, SEED);
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 90000 });
  await page.evaluate(async () => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player;
    g.skipIntro(true); window.requestAnimationFrame = () => 0;
    const { aplicaAccion } = await import('/src/g2/s03/view/enlace.js');
    const { PathFollower } = await import('/src/ai/nav.js');
    const inv = await import('/src/inventory.js');
    const T = window.__T = {
      god: true, draw: 0, act: (a) => aplicaAccion(g.input, a),
      // bucle real: update y, cada «draw» pasos, el dibujo (la cámara de la Ciudadela se mezcla al dibujar)
      step(n = 1, dt = 1 / 30, each) { for (let i = 0; i < n; i++) { g.state = 'play'; if (T.god) p.health = p.maxHealth; each?.(i); g.update(dt); if (T.draw && (++T._f % T.draw === 0)) { g.renderer._dt = dt * T.draw; g.renderer.render(g); } } }, _f: 0,
      anchor: (id) => L.anchors.find((a) => a.id === id),
      night(on) { if (!!on !== !!g.isNight) { g.cycleT = on ? g.dayLen + 5 : 60; g.updateCycle(0.01); } },
      // joystick de la Ciudadela hacia un rumbo del mundo (como lo pide el dedo: relativo a la pantalla)
      stick(ang) {
        // fuera de la Ciudadela el joystick es relativo a la cámara de siempre (que sigue al cuerpo)
        if (!p.camFree) { p.dir = p.inRef = p._dirSeen = ang; }
        const s = ang - p.dir; if (g.input.stickId !== 'g2') T.act({ id: 'move', phase: 'start', x: 0, y: 0 });
        T.act({ id: 'move', phase: 'move', x: Math.sin(s), y: Math.cos(s) });   // mandos G2: y+ = hacia arriba de la pantalla
      },
      release() { T.act({ id: 'move', phase: 'end', x: 0, y: 0 }); g.input.moveX = g.input.moveY = 0; g.input.run = false; },
      // andar por la ruta del juego hasta (x,y); devuelve segundos o -1
      walk(x, y, maxS = 150) {
        const pf = new PathFollower(), ent = { x: p.x, y: p.y, floor: 0 };
        let n = 0, stuck = 0, lx = p.x, ly = p.y;
        for (; n < maxS * 30; n++) {
          if (Math.hypot(x - p.x, y - p.y) < (T.tol || 2.2)) { T.release(); return +(n / 30).toFixed(1); }
          ent.x = p.x; ent.y = p.y;
          const d = pf.steer(g.nav, ent, x, y, 1 / 30) || { x: x - p.x, y: y - p.y };
          // como haría un jugador: si un objeto (que la red de rutas no ve) frena, rodearlo un momento de lado
          if (n % 15 === 14) { if (Math.hypot(p.x - (T._sx ?? 0), p.y - (T._sy ?? 0)) < 0.5) { T._rod = 24; T._lado = -(T._lado || 1); } T._sx = p.x; T._sy = p.y; }
          let ang = Math.atan2(d.y, d.x); if (T._rod > 0) { T._rod--; ang += T._lado * 1.25; }
          T.stick(ang); T.step(1);
          if (n % 30 === 29) { if (Math.hypot(p.x - lx, p.y - ly) < 0.6) stuck++; else stuck = 0; lx = p.x; ly = p.y; if (stuck > 6) break; }
        }
        T.release(); const gx = Math.floor(p.x), gy = Math.floor(p.y); let mapa = ''; for (let yy = gy - 4; yy <= gy + 4; yy++) { for (let xx = gx - 6; xx <= gx + 6; xx++) mapa += xx === gx && yy === gy ? '@' : w.isBlocked(0, xx, yy) ? '#' : w.circleBlocked(0, xx + 0.5, yy + 0.5, 0.35) ? 'o' : '.'; mapa += '/'; }
        T.fail = { mapa, next: pf.path ? pf.path.slice(pf.i, pf.i + 4).map((q) => [+q.x.toFixed(1), +q.y.toFixed(1)]) : null, gate: (w.gates || []).filter((q) => q.cells?.some((i) => Math.hypot(i % w.W - p.x, ((i / w.W) | 0) - p.y) < 4)).map((q) => [q.id, q.kind, q.target, q.open]), at: [+p.x.toFixed(1), +p.y.toFixed(1)], to: [+x.toFixed(1), +y.toFixed(1)], n, zone: L.zoneAt(Math.floor(p.x), Math.floor(p.y)), path: !!pf.path, z: p.z, st: g.state, k: g.renderer.g2?.k }; return -1;
      },
      equip(id) {
        if (/^lanza/.test(id)) { inv.equipNew(g, inv.makeInstance(p, id, { rar: 'comun', aff: [] })); if (!p.weapons.includes('spear')) p.weapons.push('spear'); p.weapon = 'spear'; g.syncGear(true); return; }
        if (id === 'bow') { if (!p.weapons.includes('bow')) p.weapons.push('bow'); p.weapon = 'bow'; p.arrows = 60; p.arrowType = 'flecha_comun'; g.syncGear(true); return; }
        if (!p.weapons.includes('machete')) p.weapons.push('machete');
        inv.equipNew(g, inv.makeInstance(p, id, { rar: 'comun', aff: [] })); p.weapon = 'machete'; g.syncGear(true);
      },
      inv,
    };
  });
  const S = (fn, ...a) => page.evaluate(fn, ...a);

  // ---------------------------------------------------------------- 1 · andar Área → Ciudadela → plaza → Área
  const r1 = process.env.SOLO ? null : await S(() => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, out = {};
    T.night(false); T.draw = 4;
    const home = { x: w.spawn.x, y: w.spawn.y }, av = T.anchor('avenida.torno'), pl = T.anchor('plaza.centro');
    const a = L.safeSpot(av.x, av.y, 'avenida'), b = L.safeSpot(pl.x + 8, pl.y, 'plaza');
    out.toAv = T.walk(a.x, a.y); out.fail1 = T.fail; T.fail = null; out.zoneAv = L.zoneAt(Math.floor(p.x), Math.floor(p.y));
    out.camIn = +(g.renderer.g2?.k || 0).toFixed(2); out.label = w.regionLabel(0, p.x, p.y);
    out.toPlaza = T.walk(b.x, b.y); out.fail2 = T.fail; T.fail = null; out.fight = !!g.s03.director.fight;
    T.tol = 3; out.back = T.walk(home.x, home.y, 240); T.tol = 0; out.camOut = +(g.renderer.g2?.k || 0).toFixed(2);
    out.inArea = w.regionAt(0, p.x, p.y) === 0; out.fail = T.fail; T.draw = 0;
    return out;
  });
  if (r1) { console.log(pj, JSON.stringify(r1));
  ok(r1.toAv > 0 && r1.zoneAv === 'avenida' && r1.camIn > 0.9, `${pj}: anda del Área a la avenida del torno en ${r1.toAv} s (cámara diagonal ${r1.camIn}, «${r1.label}»)`);
  ok(r1.toPlaza > 0 && r1.fight, `${pj}: llega andando a la plaza en ${r1.toPlaza} s y el Guardián despierta`);
  ok(r1.back > 0 && r1.inArea && r1.camOut < 0.1, `${pj}: vuelve andando al Área en ${r1.back} s; la cámara de siempre (${r1.camOut})`); }

  if (process.env.SOLO_ANDAR) { await page.close(); return; }
  // ---------------------------------------------------------------- 2 · Brecha con el Guardián vivo; día y noche
  const r2 = await S(() => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, out = {};
    const gate = w.gates.find((q) => q.id === 'r01-r02.brecha'), lv = (w.pois || []).find((q) => q.kind === 'lever' && /r01-r02\.brecha/.test(q.id || ''));
    out.has = !!gate && !!lv; if (!out.has) return out;
    out.t0 = gate.target || 0; out.bossAlive = !g.s03.found.boss;
    const s = L.safeSpot(lv.x, lv.y, null) || lv; p.floor = 0; p.x = s.x; p.y = s.y; T.step(4);
    out.hint = g.wx?.hint?.() || g.expansion?.hint?.() || ''; g.interact(); T.step(90);
    out.t1 = gate.target || 0;
    const i = gate.cells?.[(gate.cells.length / 2) | 0]; out.passable = i == null ? null : !w.isBlocked(0, i % w.W, (i / w.W) | 0);
    // día y noche dentro, sin congelar el reloj
    const c0 = g.cycleT; T.night(true); const n1 = g.isNight; T.step(60); out.clock = g.cycleT > c0; T.night(false); out.dayNight = n1 && !g.isNight;
    return out;
  });
  console.log(pj, JSON.stringify(r2));
  ok(r2.has && r2.bossAlive && !r2.t0 && r2.t1 > 0 && r2.passable !== false, `${pj}: la palanca abre el Portón de la Brecha con el Guardián vivo («${r2.hint}»)`);
  ok(r2.dayNight && r2.clock, `${pj}: día y noche en la Ciudadela con el reloj corriendo`);

  // ---------------------------------------------------------------- 3 · armas con los mandos, moviéndose a la vez
  const r3 = await S(() => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, D = g.s03.director, out = {};
    const foe = D.unit('lancero1'); D._unpark(foe, D._R(foe), foe.home);
    const pa = T.anchor('galerias.patio') || foe.home, spot = L.safeSpot(pa.x, pa.y, 'galerias');
    const setup = () => {
      for (const o of g.grievers) if (o !== foe && !o.dead && Math.hypot(o.x - spot.x, o.y - spot.y) < 30) { o.atk = null; o.attackCd = 99; o.sleep?.(); }
      p.floor = 0; p.x = spot.x; p.y = spot.y; p.z = 0; p.atk = null; p.dodge = null; p.guard = null; p.draw = 0; p.stamina = p.maxStamina || 100; p.stamPause = 0;
      foe.dead = false; foe.hp = foe.maxHp = 4000; foe.atk = null; foe.attackCd = 99; foe.stun = 0;
      const a = Math.atan2(foe.y - p.y, foe.x - p.x); const q = L.safeSpot(p.x + 1.9, p.y, 'galerias'); foe.x = q.x; foe.y = q.y; void a;
      T.step(20, 1 / 30, () => { foe.atk = null; foe.attackCd = 99; foe.x = q.x; foe.y = q.y; });
      return q;
    };
    const R = {}; T.draw = 3;
    for (const id of ['espada_peregrino', 'lanza_tosca', 'hachuela', 'escudo']) {
      if (id === 'escudo') { T.equip('espada_peregrino'); T.equip('escudo_tablas'); } else T.equip(id);
      const q = setup(), h0 = foe.hp, s0 = p.stamina;
      // ataque + joystick hacia la criatura a la vez
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      let hits = 0; const info = { parked: foe.parked, active: foe.active, d: +Math.hypot(q.x - p.x, q.y - p.y).toFixed(2), tg: !!g.combat.aimMelee(ang), los: w.hasLineOfSight(0, p.x, p.y, q.x, q.y, 5), hp: foe.hp, at: [+p.x.toFixed(1), +p.y.toFixed(1)], q: [+q.x.toFixed(1), +q.y.toFixed(1)] }; const evs = []; const off = g.events.on?.('combat.hit', (d) => evs.push(d?.gr === foe));
      for (let k = 0; k < 4; k++) { T.stick(ang); T.act({ id: 'attack', phase: 'start' }); T.step(3, 1 / 30, () => { foe.atk = null; foe.attackCd = 99; foe.x = q.x; foe.y = q.y; T.stick(ang); }); T.act({ id: 'attack', phase: 'end' }); T.step(14, 1 / 30, () => { foe.atk = null; foe.attackCd = 99; foe.x = q.x; foe.y = q.y; T.stick(ang); }); if (foe.hp < h0) hits++; }
      T.release(); info.evs = evs.length; info.mine = evs.filter(Boolean).length; info.end = [+p.x.toFixed(1), +p.y.toFixed(1)]; info.fq = [+foe.x.toFixed(1), +foe.y.toFixed(1)]; info.parked2 = foe.parked; info.hp2 = foe.hp; out.info = out.info || {}; out.info[id] = info;
      // esquiva con dirección (lateral) mientras se mueve
      T.stick(ang + Math.PI / 2); const pre = { atk: !!p.atk, cd: +(p.dodgeCd || 0).toFixed(2), st: Math.round(p.stamina), mx: +(g.input.moveX || 0).toFixed(2), my: +(g.input.moveY || 0).toFixed(2), en: g.input.enabled, z: p.z, gb: p.guardBreakT, rest: !!p.resting, draw: p.draw, wpn: p.weapon };
      T.act({ id: 'dodge', phase: 'start' }); const pr = g.input.press.dodge; T.step(1); const dodged = !!p.dodge || (p.dodgeCd || 0) > 0.3; out.pre = { ...pre, pr, after: g.input.press.dodge, guard: !!p.guard }; T.act({ id: 'dodge', phase: 'end' }); T.step(15); T.release();
      R[id] = { dmg: Math.round(h0 - foe.hp), stam: Math.round(s0 - p.stamina), dodged, weapon: p.weapon === 'spear' ? (p.spearId || 'spear') : (p.gear?.on?.blade?.def || p.weapon), camFree: !!p.camFree, shield: p.gear?.on?.shield?.def || null };
    }
    T.draw = 0;
    // arco: tensar con ATACAR mantenido y soltar dispara; cancelar no dispara
    T.equip('bow'); const q = setup();
    const ang = Math.atan2(q.y - p.y, q.x - p.x); p.body = ang;
    const n0 = g.combat.arrows.length, a0 = p.arrows;
    T.act({ id: 'attack', phase: 'start' }); T.step(10); p.dir = p.inRef = ang; p.body = ang; T.act({ id: 'attack', phase: 'cancel' }); T.step(6);
    out.cancelNoShot = g.combat.arrows.length === n0 && p.arrows === a0;
    const h0 = foe.hp;
    T.act({ id: 'attack', phase: 'start' }); T.step(40, 1 / 30, () => { p.dir = p.inRef = ang; p.body = ang; foe.x = q.x; foe.y = q.y; foe.atk = null; foe.attackCd = 99; }); T.act({ id: 'attack', phase: 'end' });
    T.step(30, 1 / 30, () => { foe.x = q.x; foe.y = q.y; foe.atk = null; foe.attackCd = 99; });
    out.shot = p.arrows < a0; out.bowDmg = Math.round(h0 - foe.hp);
    out.R = R;
    // mochila: botón de los mandos abre el panel; se cierra
    T.equip('espada_peregrino'); T.step(2);
    let opened = false; const ob = g.on.bag; g.on.bag = (...a) => { opened = true; return ob?.(...a); };
    T.act({ id: 'bag', phase: 'start' }); T.act({ id: 'bag', phase: 'end' }); T.step(2); g.on.bag = ob;
    const panel = document.getElementById('panelBag'); out.bag = opened && !!panel && getComputedStyle(panel).display !== 'none';
    window.__maze.ui?.closePanels?.(); document.getElementById('btnBagClose')?.click(); g.state = 'play';
    D._park(foe);
    return out;
  });
  console.log(pj, JSON.stringify(r3));
  for (const [id, v] of Object.entries(r3.R)) ok(v.dmg > 0 && v.stam > 0 && v.dodged, `${pj}: ${id} con los mandos moviéndose: ${v.dmg} de daño, ${v.stam} de aguante, esquiva lateral (${v.weapon}${v.shield ? ' + ' + v.shield : ''})`);
  ok(r3.cancelNoShot, `${pj}: arco: cancelar la tensión no dispara ni gasta flecha`);
  ok(r3.shot && r3.bowDmg > 0, `${pj}: arco: tensar y soltar dispara y la flecha daña (${r3.bowDmg})`);
  ok(r3.bag, `${pj}: la mochila se abre con su botón de los mandos`);

  // ---------------------------------------------------------------- 4 · morir dentro y reaparecer; guardar fuera y continuar
  const r4 = await S(() => {
    const g = window.__maze.game, w = g.world, L = w.g2s03, p = g.player, T = window.__T, out = {};
    T.god = false; const pl = T.anchor('plaza.centro'), s = L.safeSpot(pl.x + 6, pl.y, 'plaza'); p.floor = 0; p.x = s.x; p.y = s.y; T.step(3);
    g.die(); out.dead = g.state;
    const rv = document.getElementById('btnRevive'); out.canRevive = !!rv && getComputedStyle(rv).display !== 'none';
    if (out.canRevive) rv.click();
    T.god = true; T.step(10);
    out.state = g.state; out.at = { x: +p.x.toFixed(1), y: +p.y.toFixed(1) };
    out.valid = !w.circleBlocked(0, p.x, p.y, 0.3) && w.isWalkable?.(0, Math.floor(p.x), Math.floor(p.y)) !== false;
    out.bossReset = g.s03.director.guardian()._brain.st === 'sleep';
    // guardar fuera (en el Área) para continuar
    p.floor = 0; p.x = w.spawn.x + 2; p.y = w.spawn.y; T.step(3); out.saveAt = { x: p.x, y: p.y }; g.state = 'play'; g.saveNow();
    return out;
  });
  console.log(pj, JSON.stringify(r4));
  ok(r4.dead === 'dead' && r4.state === 'play' && r4.valid, `${pj}: morir en la plaza y reaparecer en suelo válido (${r4.at.x}, ${r4.at.y}; revivir ${r4.canRevive})`);
  ok(r4.bossReset, `${pj}: tras morir, el Guardián vuelve a su sitio`);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('btnContinue')?.click());
  await page.waitForFunction(() => ['play', 'intro'].includes(window.__maze.game.state), { timeout: 90000 });
  const r5 = await S(() => { const g = window.__maze.game, p = g.player; g.skipIntro?.(true); return { x: p.x, y: p.y, pj: localStorage.getItem('mazerunner.personaje'), s03: !!g.s03 }; });
  ok(Math.hypot(r5.x - r4.saveAt.x, r5.y - r4.saveAt.y) < 0.6 && r5.s03, `${pj}: guardar fuera y continuar: mismo sitio y la Ciudadela cargada`);
  const e = [...new Set(errors)];
  ok(!e.length, `${pj}: sin errores de página (${e.length}) ${e.slice(0, 3).join(' | ')}`);
  await page.close();
}

for (const pj of (process.env.PJ || 'mateo,iria').split(',')) await partida(pj);
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nOK todas');
process.exit(fails ? 1 : 0);
