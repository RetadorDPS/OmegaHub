/* Pruebas de la Misión 2: navegación, percepción, estados de la IA,
   movimiento del jugador, cámara, rutinas del campamento, vibración,
   rendimiento de la IA y guardado/reinicio.
   Requiere un servidor estático en :8010 (python3 -m http.server 8010).
   Uso: node tools/test-ai.mjs

   La IA se prueba con el bucle del juego en pausa y pasos de tiempo fijos
   (1/30 s) para que los resultados sean reproducibles. */
import puppeteer from 'puppeteer-core';

const URL = 'http://localhost:8010/index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ protocolTimeout: 900000,
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 900, height: 420, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

await page.goto(URL, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 20000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'IA');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });   // M14.1: la partida espera al protagonista (hasta 9 s); en SwiftShader cargado, más
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(300);

// ---------------------------------------------------------------- utilidades en la página
await page.evaluate(async () => {
  const W = await import('/src/world.js');
  const g = window.__maze.game, w = g.world;
  window.__T = W.T; window.__DIL = W.DIL;
  const DIL = W.DIL, T = W.T;
  const open = (lx, ly) => lx > 0 && ly > 0 && lx < w.lw - 1 && ly < w.lh - 1 && w.lgrid[0][ly * w.lw + lx] !== T.WALL && w.lgrid[0][ly * w.lw + lx] !== T.DOOR;
  const C = (l) => l * DIL + DIL / 2;
  const glade = (x, y) => w.regionAt(0, x, y) === 0;
  // pasillo recto de n celdas lógicas (con visión de punta a punta), fuera del Área
  window.__corridor = (n = 5, skip = 0) => {
    let found = 0;
    for (let ly = 2; ly < w.lh - 2; ly++) for (let lx = 2; lx < w.lw - n - 2; lx++) {
      let ok = true;
      // EXP-01: libre también de obstáculos (plataformas de parkour de la M5B, accesorios):
      // antes el pasillo n.º 40 tenía una plataforma justo donde se colocaba la criatura
      for (let k = 0; k < n && ok; k++) ok = open(lx + k, ly) && !glade(C(lx + k), C(ly)) && !(w.cliff && w.inCliff(C(lx + k), C(ly))) && !w.circleBlocked(0, C(lx + k), C(ly), 0.9);
      if (!ok) continue;
      const a = { x: C(lx), y: C(ly) }, b = { x: C(lx + n - 1), y: C(ly) };
      if (!w.hasLineOfSight(0, a.x, a.y, b.x, b.y, 200)) continue;
      if (found++ < skip) continue;
      return { a, b, lx, ly };
    }
    return null;
  };
  // dos celdas abiertas separadas por un muro (cerca en línea recta, sin visión)
  window.__acrossWall = (skip = 0) => {
    let found = 0;
    for (let ly = 2; ly < w.lh - 3; ly++) for (let lx = 2; lx < w.lw - 2; lx++) {
      if (!open(lx, ly) || !open(lx, ly + 2) || open(lx, ly + 1)) continue;
      if (w.lgrid[0][(ly + 1) * w.lw + lx] !== T.WALL || glade(C(lx), C(ly))) continue;
      const a = { x: C(lx), y: C(ly) }, b = { x: C(lx), y: C(ly + 2) };
      if (w.hasLineOfSight(0, a.x, a.y, b.x, b.y, 50)) continue;
      if (g.nav.pathLen(0, a.x, a.y, b.x, b.y, 2500) > 45) continue; // rodeo corto

      if (found++ < skip) continue;
      return { a, b };
    }
    return null;
  };
  // un punto del pasillo a [min,max] u de (x,y) y SIN visión directa
  // (dentro del radio de 140 u en el que las criaturas siguen activas)
  window.__hidden = (x, y, min = 50, max = 110) => {
    for (let ly = 2; ly < w.lh - 2; ly++) for (let lx = 2; lx < w.lw - 2; lx++) {
      if (!open(lx, ly) || glade(C(lx), C(ly))) continue;
      const d = Math.hypot(C(lx) - x, C(ly) - y);
      if (d < min || d > max) continue;
      if (w.hasLineOfSight(0, x, y, C(lx), C(ly), 200)) continue;
      return { x: C(lx), y: C(ly) };
    }
    return null;
  };
  // pone el mundo en un estado reproducible: de día, sin lluvia, bucle en pausa
  window.__prep = (variant = 'comun') => {
    g.state = 'paused';
    g.isNight = false; g.rain = 0; g.graceTime = 0; g.time = Math.max(g.time, 100);
    const p = g.player;
    p.floor = 0; p.health = 100; p.stamina = 100; p.atk = null; p.dodge = null; p.crouch = false; p.flashOn = false;
    p.moving = false; p.running = false; p.sprinting = false; p.ambling = false; p.vx = 0; p.vy = 0;
    for (const o of g.grievers) o.sleep();
    const gv = g.grievers.find((x) => x.floor === 0);
    gv.variant = variant; gv.elite = false; gv.senseMul = 1; gv.spdMul = 1;
    window.__gv = gv;
    return gv;
  };
  window.__place = (gv, x, y, fx, fy) => {
    gv.wake(x, y, 110); gv.attackCd = 99; gv.fx = fx; gv.fy = fy; gv.aware = 0; gv.pf?.clear();
    gv.retarget = 999; gv.target = { x, y }; gv.fled = true;
  };
  // avanza la simulación de un Griever con pasos fijos
  window.__step = (gv, secs, each, dt = 1 / 30) => {
    let flowT = 0;
    for (let s = 0; s < secs; s += dt) {
      g.time += dt; g.nav.frame(); g.noise.prune();
      flowT -= dt; if (flowT <= 0) { flowT = 0.35; w.computeFlow(0, g.player.x, g.player.y, 130); }
      gv.attackCd = 99;
      gv.update(dt, g);
      if (each && each(s) === true) return s;
    }
    return secs;
  };
});

// ---------------------------------------------------------------- 1. navegación
const nav = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, nav = g.nav, T = window.__T, DIL = window.__DIL;
  const cells = [];
  for (let i = 0; i < w.lw * w.lh; i++) if (w.lgrid[0][i] !== T.WALL && w.lgrid[0][i] !== T.DOOR) cells.push(i);
  let found = 0, tried = 0, bad = 0, ratio = 0, ms = 0;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 200; k++) {
    const a = cells[(rnd() * cells.length) | 0], b = cells[(rnd() * cells.length) | 0];
    const ax = (a % w.lw) * DIL + 3, ay = ((a / w.lw) | 0) * DIL + 3, bx = (b % w.lw) * DIL + 3, by = ((b / w.lw) | 0) * DIL + 3;
    tried++;
    const t0 = performance.now();
    const pth = nav.find(0, ax, ay, bx, by, { force: true, maxNodes: 6000 });
    ms += performance.now() - t0;
    if (!pth) continue;
    found++;
    let L = 0, px = ax, py = ay;
    for (const q of pth) {
      if (!nav.passable(0, Math.floor(q.x / DIL), Math.floor(q.y / DIL))) bad++;
      L += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y;
    }
    ratio = Math.max(ratio, Math.hypot(bx - ax, by - ay) / Math.max(L, 1e-3));
  }
  // presupuesto por fotograma
  nav.frame();
  const o = {}; let ok = 0;
  for (let k = 0; k < 8; k++) { const r = nav.find(0, w.spawn.x, w.spawn.y, w.spawn.x + 60, w.spawn.y, o); if (r) ok++; }
  // una puerta que se cierra corta el paso y caduca las rutas
  const d = w.doors[0], v0 = nav.version, o0 = d.open;
  const lx = Math.floor(d.x / DIL), ly = Math.floor(d.y / DIL);
  d.open = 1; nav.frame(); const passOpen = nav.passable(0, lx, ly);
  d.open = 0; nav.frame(); const passClosed = nav.passable(0, lx, ly); const v1 = nav.version;
  d.open = o0; nav.frame();
  return { tried, found, bad, ratio: +ratio.toFixed(2), avgMs: +(ms / tried).toFixed(3), budgetOk: ok, deferred: !!o.deferred, passOpen, passClosed, verChanged: v1 > v0 };
});
t('Navegación A*: encuentra rutas por el laberinto lógico', nav.found >= 150 && nav.bad === 0 && nav.ratio <= 1.001, JSON.stringify(nav));
t('Navegación: coste medio por ruta < 2 ms', nav.avgMs < 2, `${nav.avgMs} ms`);
t('Navegación: presupuesto por fotograma (6 búsquedas, el resto se aplaza)', nav.budgetOk <= 6 && nav.deferred, JSON.stringify(nav));
t('Navegación: una puerta cerrada bloquea y caduca las rutas', nav.passOpen && !nav.passClosed && nav.verChanged, JSON.stringify(nav));

// ---------------------------------------------------------------- 2. visión: campo de visión y muros
const fov = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player;
  const { perceive } = await import('/src/ai/perception.js');
  const gv = window.__prep();
  const c = window.__corridor(5);
  p.x = c.a.x; p.y = c.a.y; p.dir = 0;
  const gx = c.a.x + 15, gy = c.a.y; // a 15 u (más que el radio periférico 0,3×26)
  window.__place(gv, gx, gy, 1, 0); // mirando hacia el otro lado
  const away = perceive(gv, g, { seeR: 26, noiseR: 0, dark: false, chasing: false }).see;
  gv.fx = -1; gv.fy = 0;
  const toward = perceive(gv, g, { seeR: 26, noiseR: 0, dark: false, chasing: false }).see;
  const chasingAway = (gv.fx = 1, perceive(gv, g, { seeR: 26, noiseR: 0, dark: false, chasing: true }).see);
  // muy cerca (periférico): lo nota aunque mire al otro lado
  gv.x = c.a.x + 5; gv.fx = 1;
  const close = perceive(gv, g, { seeR: 26, noiseR: 0, dark: false, chasing: false });
  const wl = window.__acrossWall();
  p.x = wl.a.x; p.y = wl.a.y; gv.x = wl.b.x; gv.y = wl.b.y; gv.fx = (wl.a.x - wl.b.x) || 0; gv.fy = wl.a.y > wl.b.y ? 1 : -1;
  const wall = perceive(gv, g, { seeR: 26, noiseR: 0, dark: false, chasing: false }).see;
  return { away, toward: +toward.toFixed(2), chasingAway: +chasingAway.toFixed(2), close: close.see > 0 && close.close, wall, wallD: Math.hypot(wl.a.x - wl.b.x, wl.a.y - wl.b.y) };
});
t('Visión: de espaldas (fuera de su campo de visión) no te ve', fov.away === 0 && fov.toward > 0, JSON.stringify(fov));
t('Visión: persiguiendo te sigue con la mirada (360°)', fov.chasingAway > 0, JSON.stringify(fov));
t('Visión: muy cerca te nota aunque no mire (periferia)', fov.close, JSON.stringify(fov));
t('Visión: un muro en medio tapa la vista aunque estés a pocos metros', fov.wall === 0 && fov.wallD < 14, JSON.stringify(fov));

// detección gradual: tarda un instante en reconocerte
const detect = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  const gv = window.__prep();
  const c = window.__corridor(5);
  p.x = c.a.x; p.y = c.a.y;
  window.__place(gv, c.a.x + 18, c.a.y, -1, 0);
  const states = [];
  const tChase = window.__step(gv, 4, (s) => { if (states[states.length - 1] !== gv.state) states.push(gv.state); return gv.state === 1; });
  return { tChase: +tChase.toFixed(2), states: states.join('>') };
});
t('Visión: la detección no es instantánea a media distancia (alerta → persecución)', detect.tChase > 0.15 && detect.tChase < 2 && detect.states.startsWith('3'), JSON.stringify(detect));

// ---------------------------------------------------------------- 3. oído: muros y ruidos
const hear = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  const gv = window.__prep();
  const wl = window.__acrossWall();
  p.x = wl.a.x; p.y = wl.a.y; p.moving = true; p.sprinting = true; p.running = true;
  window.__place(gv, wl.b.x, wl.b.y, 1, 0);
  const st = [];
  window.__step(gv, 0.4, () => { st.push(gv.state); });
  const r = { first: st.find((s) => s !== 0), everChase: st.includes(1), inv: gv.invX !== undefined ? +Math.hypot(gv.invX - p.x, gv.invY - p.y).toFixed(1) : null };
  // al investigar, rodea el muro por el laberinto (ruta A*) hasta la zona del ruido
  p.moving = false; p.sprinting = false; p.running = false;
  p.x += 0; // el jugador se queda quieto y callado
  let minD = 99;
  window.__step(gv, 25, () => { minD = Math.min(minD, Math.hypot(gv.x - gv.invX, gv.y - gv.invY)); });
  r.reached = +minD.toFixed(1);
  return r;
});
t('Oído: te oye correr tras un muro pero no sabe dónde estás exactamente (alerta/investiga, no persigue)', (hear.first === 3 || hear.first === 4) && !hear.everChase, JSON.stringify(hear));
t('Oído: va a investigar rodeando el muro por el laberinto', hear.reached < 3, JSON.stringify(hear));

const lure = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  const gv = window.__prep();
  const c = window.__corridor(5, 3);
  // el jugador, lejos y fuera de su vista
  const far = window.__hidden(c.a.x, c.a.y, 45, 100);
  p.x = far.x; p.y = far.y;
  window.__place(gv, c.a.x, c.a.y, 0, 1);
  // una flecha se clava en la piedra 12 u más allá: el ruido lo atrae allí
  const ix = c.a.x + 12, iy = c.a.y;
  g.events.emit('arrow.impact', { surface: 'stone', x: ix, y: iy });
  const st = [];
  let minD = 99;
  window.__step(gv, 12, () => { if (st[st.length - 1] !== gv.state) st.push(gv.state); minD = Math.min(minD, Math.hypot(gv.x - ix, gv.y - iy)); });
  return { states: st.join('>'), reached: +minD.toFixed(1), dPlayer: +Math.hypot(gv.x - p.x, gv.y - p.y).toFixed(0) };
});
t('Ruido: una flecha que se clava lejos lo atrae a ese punto (sirve para despistar)', lure.states.includes('4') && lure.reached < 3 && !lure.states.includes('1'), JSON.stringify(lure));

// ---------------------------------------------------------------- 4. memoria: pierde el contacto, busca y vuelve
const lost = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player;
  const gv = window.__prep();
  const c = window.__corridor(5, 6);
  p.x = c.a.x; p.y = c.a.y;
  window.__place(gv, c.a.x + 8, c.a.y, -1, 0);
  gv.state = 1; gv.alertTimer = 7; gv.aware = 1; gv.lastX = p.x; gv.lastY = p.y;
  window.__step(gv, 0.3);
  // el jugador desaparece de su vista (se teletransporta lejos)
  const lastX = p.x, lastY = p.y;
  const far = window.__hidden(lastX, lastY, 40, 90);
  p.x = far.x; p.y = far.y;
  const st = [];
  let minLast = 99, minP = 99;
  window.__step(gv, 40, () => {
    if (st[st.length - 1] !== gv.state) st.push(gv.state);
    minLast = Math.min(minLast, Math.hypot(gv.x - lastX, gv.y - lastY));
    minP = Math.min(minP, Math.hypot(gv.x - p.x, gv.y - p.y));
  });
  return { states: st.join('>'), minLast: +minLast.toFixed(1), minP: +minP.toFixed(1), farD: +Math.hypot(lastX - p.x, lastY - p.y).toFixed(0) };
});
t('Memoria: sin contacto va a tu última posición conocida, no a donde estás', lost.minLast < 3 && lost.minP > 12, JSON.stringify(lost));
t('Memoria: busca por la zona y luego regresa a su territorio', /2.*5/.test(lost.states), JSON.stringify(lost));

// ---------------------------------------------------------------- 5. patrulla con rutas (no se atasca)
const patrol = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  window.__prep();
  // tres Grievers de patrulla; el jugador, a 50-110 u y fuera de su vista
  const gs = g.grievers.filter((x) => x.floor === 0).slice(0, 3);
  const res = [];
  for (const [i, gv] of gs.entries()) {
    const c = window.__corridor(5, 10 + i * 15);
    const far = window.__hidden(c.a.x, c.a.y, 60, 110); p.x = far.x; p.y = far.y;
    gv.variant = 'comun'; gv.wake(c.a.x, c.a.y, 110); g.noise.list.length = 0; gv.aware = 0; gv.lastSeenT = -1e9; gv.invX = gv.invY = undefined; gv.target = null; gv.retarget = 0; gv.fx = 1; gv.fy = 0;
    let L = 0, px = gv.x, py = gv.y, stuck = 0, frozen = 0, maxFrozen = 0; const sts = {}; let latent = false;
    window.__step(gv, 60, () => {
      sts[gv.state] = (sts[gv.state] || 0) + 1;
      // a más de 140 u del jugador la IA queda latente a propósito (streaming)
      if (Math.hypot(gv.x - p.x, gv.y - p.y) > 140) latent = true;
      const m = Math.hypot(gv.x - px, gv.y - py); L += m; px = gv.x; py = gv.y;
      if (gv.stuck > 0.7) stuck++;
      if (m < 1e-3 && gv.state === 0 && Math.hypot(gv.x - p.x, gv.y - p.y) < 135) { frozen++; maxFrozen = Math.max(maxFrozen, frozen); } else frozen = 0;
    });
    res.push({ L: Math.round(L), latent, sts, stuck, maxFrozenS: +(maxFrozen / 30).toFixed(1), blocked: w.circleBlocked(0, gv.x, gv.y, gv.rad * 0.9) });
  }
  return res;
});
t('Patrulla: recorren el laberinto siguiendo rutas sin quedarse contra un muro', patrol.every((r) => (r.L > 50 || (r.latent && r.L > 25)) && r.maxFrozenS < 3 && !r.blocked), JSON.stringify(patrol));

// ---------------------------------------------------------------- 6. personalidad por especie
const persona = await page.evaluate(async () => {
  const { PERSONA } = await import('/src/ai/perception.js');
  return Object.fromEntries(Object.entries(PERSONA).map(([k, v]) => [k, v.fov]));
});
t('Personalidad: cada especie tiene su campo de visión (el Pálido, casi todo alrededor)', persona.palido > persona.comun && persona.bruto < persona.comun && Object.keys(persona).length === 5, JSON.stringify(persona));

// ---------------------------------------------------------------- 7. movimiento del jugador
const move = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  window.__prep();
  const c = window.__corridor(6, 5);
  p.x = c.a.x; p.y = c.a.y; p.dir = 0; p.vx = 0; p.vy = 0; p.speedNow = 0; p.stuckT = 0; p.draw = 0; p.hitT = 0;
  const inp = { moveX: 0, moveY: -1, stickId: 1, stickPush: 0.5, run: false, trot: false, consumeLookX: () => 0, consumeLookY: () => 0, consume: () => false };
  const dt = 1 / 60;
  const run = (secs) => { for (let s = 0; s < secs; s += dt) p.update(dt, inp, g); };
  run(0.05); const v005 = p.speedNow;
  run(0.45); const v05 = p.speedNow;
  inp.moveY = 0; run(0.06); const stop006 = p.speedNow;
  run(0.4); const stop04 = p.speedNow;
  // empujando un muro: la zancada no avanza (sin pies que patinan)
  p.dir = Math.PI / 2; let k = 0;
  while (!w.circleBlocked(0, p.x, p.y + 0.6, p.radius) && k++ < 200) p.y += 0.1;
  inp.moveY = -1; run(0.6);
  const phi0 = p.gaitPhi; run(1); const dphi = Math.abs(p.gaitPhi - phi0);
  return { v005: +v005.toFixed(2), v05: +v05.toFixed(2), stop006: +stop006.toFixed(2), stop04: +stop04.toFixed(2), wallSpeed: +p.speedNow.toFixed(2), dphi: +dphi.toFixed(3) };
});
t('Movimiento: acelera en ~0,2 s hasta la velocidad de andar (2,0 desde M4.1; antes 3,2)', move.v005 < 1.4 && move.v05 > 1.85 && move.v05 < 2.1, JSON.stringify(move));
t('Movimiento: frena en ~0,15 s al soltar', move.stop006 < move.v05 && move.stop04 < 0.05, JSON.stringify(move));
t('Movimiento: contra un muro la zancada se para (no patina)', move.wallSpeed < 0.3 && move.dphi < 0.05, JSON.stringify(move));

// ---------------------------------------------------------------- 8. cámara en tercera persona
const cam = await page.evaluate(async () => {
  const g = window.__maze.game, p = g.player, w = g.world, r = g.renderer;
  g.state = 'play'; g.isNight = false;
  for (const o of g.grievers) o.sleep();
  r.setCameraMode('third'); r.orbit = 0;
  const frames = (n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const dist = () => Math.hypot(r.camera.position.x - p.x, r.camera.position.z - p.y);
  // en el Área (abierto)
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.dir = 0; p.pitch = 0;
  r.camDistMul = 1; await frames(40); const open1 = dist();
  r.camDistMul = 1.3; await frames(60); const open13 = dist();
  r.camDistMul = 0.75; await frames(60); const open075 = dist();
  r.camDistMul = 1;
  // de espaldas a un muro en un pasillo: la cámara se acerca y no lo atraviesa
  // un pasillo con muro justo detrás de su primera celda (el mapa cambia con la generación)
  let c = null;
  for (let sk = 5; sk < 400 && !c; sk++) { const cc = window.__corridor(5, sk); if (!cc) break; if (w.lgrid[0][cc.ly * w.lw + cc.lx - 1] === window.__T.WALL) c = cc; }
  p.x = c.a.x - 1.2; p.y = c.a.y; p.dir = 0;
  let k = 0; while (!w.circleBlocked(0, p.x - 1.0, p.y, 0.3) && k++ < 100) p.x -= 0.2;
  await frames(60);
  const wall = dist();
  const camInWall = w.isBlocked(0, Math.floor(r.camera.position.x), Math.floor(r.camera.position.z));
  return { open1: +open1.toFixed(2), open13: +open13.toFixed(2), open075: +open075.toFixed(2), wall: +wall.toFixed(2), camInWall };
});
t('Cámara: la distancia se ajusta en Opciones (cerca / normal / lejos)', cam.open075 < cam.open1 && cam.open13 > cam.open1, JSON.stringify(cam));
t('Cámara: de espaldas a un muro se acerca y no lo atraviesa', cam.wall < 2.2 && !cam.camInWall, JSON.stringify(cam));

// ---------------------------------------------------------------- 9. rutinas del campamento
const camp = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, camp = g.camp;
  g.state = 'paused'; g.isNight = false; g.cycleT = 120;
  const far = window.__corridor(5, 80); p.x = far.a.x; p.y = far.a.y;
  const kinds = new Set(); let maxBusy = 0, back = 0;
  for (let s = 0; s < 400; s += 0.1) {
    camp.update(0.1, g);
    const busy = camp.vendors.filter((v) => v.rt && v.rt.st !== 'work');
    maxBusy = Math.max(maxBusy, busy.length);
    for (const v of busy) kinds.add(v.rt.kind);
  }
  // un vendedor de descanso vuelve a su puesto cuando te acercas a él
  const v = camp.vendors[0];
  v.rt = { st: 'break', t: 60, dest: { x: camp.fire.x + 3, y: camp.fire.y }, look: camp.fire, kind: 'fire' };
  v.x = v.rt.dest.x; v.y = v.rt.dest.y;
  p.x = v.work.x + 3; p.y = v.work.y;
  let tBack = -1;
  for (let s = 0; s < 40; s += 0.1) { camp.update(0.1, g); if (Math.hypot(v.x - v.work.x, v.y - v.work.y) < 0.3) { tBack = s; break; } }
  const near = camp.nearest(p, 4);
  return { kinds: [...kinds], maxBusy, tBack: +tBack.toFixed(1), canTrade: !!near };
});
t('Campamento: los Primeros descansan, visitan a otros y vuelven (máx. 2 fuera a la vez)', camp.kinds.length >= 2 && camp.maxBusy <= 2 && camp.maxBusy >= 1, JSON.stringify(camp));
t('Campamento: si te acercas a un puesto, su dueño vuelve a atenderte', camp.tBack > 0 && camp.canTrade, JSON.stringify(camp));

// ---------------------------------------------------------------- 10. vibración (opcional)
const hap = await page.evaluate(() => {
  const g = window.__maze.game, h = g.haptics;
  g.state = 'play'; h.enabled = true; h.last = 0;
  const c0 = h.count; g.events.emit('player.hurt', {}); const c1 = h.count;
  h.last = 0; h.enabled = false; g.events.emit('player.hurt', {}); const c2 = h.count;
  h.enabled = true; h.last = 0; g.events.emit('world.doors', { closing: true });
  return { hurt: c1 - c0, off: c2 - c1, doors: h.lastKind, can: h.can };
});
t('Vibración: responde a golpes y puertas, y se puede desactivar', hap.hurt === 1 && hap.off === 0 && hap.doors === 'world.doors', JSON.stringify(hap));

// ---------------------------------------------------------------- 11. rendimiento de la IA (noche, todos despiertos)
const perf = await page.evaluate(() => {
  const g = window.__maze.game, p = g.player, w = g.world;
  g.state = 'paused'; g.isNight = true; g.graceTime = 0;
  p.floor = 0; p.x = w.spawn.x; p.y = w.spawn.y; p.health = 1e9;
  g.wakeGrieversForNight();
  const act = g.grievers.filter((x) => x.active && x.floor === 0).length;
  const N = 300, dt = 1 / 60;
  let lod = 0;
  const t0 = performance.now();
  for (let f = 0; f < N; f++) {
    g.time += dt; g.nav.frame(); g.noise.prune();
    if (f % 21 === 0) w.computeFlow(0, p.x, p.y, 130);
    g._aiFrame = (g._aiFrame || 0) + 1;
    for (const gv of g.grievers) {
      gv._lodDt = (gv._lodDt || 0) + dt;
      const far = gv.active && gv.floor === p.floor && gv.state !== 1 && Math.abs(gv.x - p.x) + Math.abs(gv.y - p.y) > 60;
      if (far && (g._aiFrame + gv.id) % 3 !== 0 && gv._lodDt < 0.12) { lod++; continue; }
      const gdt = Math.min(gv._lodDt, 0.12); gv._lodDt = 0;
      gv.update(gdt, g);
    }
  }
  const ms = (performance.now() - t0) / N;
  p.health = 100;
  const states = {};
  for (const gv of g.grievers) if (gv.active) states[gv.state] = (states[gv.state] || 0) + 1;
  return { active: act, msPerFrame: +ms.toFixed(3), lodSkips: lod, navSearches: g.nav.stats.searches, deferred: g.nav.stats.deferred, states };
});
t('Rendimiento: IA de todas las criaturas de noche < 3 ms por fotograma (CPU de pruebas)', perf.msPerFrame < 3, JSON.stringify(perf));

// ---------------------------------------------------------------- 12. guardar y reiniciar
const save = await page.evaluate(async () => {
  const g = window.__maze.game;
  const S = await import('/src/save.js');
  g.grievers[0].state = 4; g.grievers[0].invX = 10; g.grievers[0].invY = 10;
  const snap = S.snapshot(g, 'test');
  const json = JSON.stringify(snap);
  const hasPf = /"pf"/.test(json);
  g.state = 'play';
  return { size: json.length, hasPf, st: snap.grievers[0].state };
});
t('Guardado: los estados nuevos se guardan (sin rutas ni objetos internos)', !save.hasPf && save.st === 4, JSON.stringify(save));

const restart = await page.evaluate(async () => {
  const g = window.__maze.game;
  const nav0 = g.nav;
  await g.startRun({ name: 'IA2', difficulty: 'normal' });
  g.skipIntro?.(true);
  await new Promise((r) => setTimeout(r, 400));
  return { fresh: g.nav !== nav0 && g.nav.w === g.world, state: g.state, grievers: g.grievers.length };
});
t('Reinicio: una partida nueva crea navegación nueva para su mundo', restart.fresh && restart.state === 'play', JSON.stringify(restart));

await wait(500);
t('0 errores JS en toda la prueba', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} fallos` : '\nTodo correcto');
await browser.close();
process.exit(fails ? 1 : 0);
