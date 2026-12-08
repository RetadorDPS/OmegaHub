/* M4.1 — pruebas de locomoción, resistencia, progresión y cámara en el
   juego real (navegador sin pantalla, la misma página que se publica).
   El tiempo se avanza a mano (dt fijo) para que sea reproducible.
    1 8 direcciones: el cuerpo mira y avanza hacia donde apunta el joystick
    2 Media vuelta (180°): el cuerpo gira sin deslizarse y vuelve a andar
    3 Callejón sin salida: empujar el muro = bloqueado (sin gastar, sin
      andar en el sitio); se sale tirando hacia atrás sin tocar la cámara
    4 Esquinas y muros en diagonal: se desliza a lo largo del muro
    5 Tres velocidades y su histéresis (zonas del joystick)
    6 Agotamiento: frenada progresiva, se puede andar, umbral y rearme
    7 Independencia de los FPS (30 / 60 / 120)
    8 Guardia (apuntar/pelear): de lado y hacia atrás sin girar el cuerpo,
      zancada hacia atrás y pisadas también hacia atrás
    9 Niveles: máximo creciente con incrementos decrecientes, subir de
      nivel no rellena, la recuperación no escala
   10 Ayuda de cámara: no cambia el rumbo del joystick mientras se sujeta;
      corriendo hacia la cámara no da la vuelta
   11 Cámara: nunca atraviesa muros, puertas ni el suelo
   12 Partidas antiguas: cargan y el cuerpo se alinea con la cámara
   13 Estado de locomoción compacto para el cooperativo
   Requiere servidor en :8010. Uso: node tools/test-loco.mjs */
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
await page.setViewport({ width: 800, height: 400 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'M41');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });

const R = await page.evaluate(async () => {
  const L = await import('/src/locomotion.js');
  const RPG = await import('/src/rpg.js');
  const W = await import('/src/world.js');
  const g = window.__maze.game; g.skipIntro(true); g.pause();
  const p = g.player, w = g.world, out = {};
  for (const gr of g.grievers) gr.dormant = true;
  g.renderer?.setCameraMode?.('third');
  const na = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // un "dedo" virtual sobre el joystick
  const stick = (ang, push, extra = {}) => ({
    moveX: push > 0.12 ? Math.sin(ang) : 0, moveY: push > 0.12 ? -Math.cos(ang) : 0,
    stickId: push > 0 ? 1 : null, stickPush: push, run: false, trot: false,
    consumeLookX: () => 0, consumeLookY: () => 0, consume: () => false, ...extra,
  });
  const free = (x, y, r = 0.35) => !w.circleBlocked(0, x, y, r);
  const reset = (x, y, dir = 0) => {
    p.floor = 0; p.x = x; p.y = y; p.dir = dir; p.body = null; p.pitch = 0; p.vx = p.vy = 0; p.speedNow = 0;
    p.stamina = p.maxStamina; p.exhausted = false; p._fatCap = null; p.stanceT = 0; p.atk = null; p.draw = 0;
    p.crouch = false; p.gaitReq = 0; p.turnTarget = null; p.hitT = 0; p.stuckT = 0; p.atkDir = null;
    p.update(0.05, stick(0, 0), g);   // asienta (cuerpo = cámara)
  };
  const steps = (inp, sec, dt = 0.05, each) => { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) { p.update(dt, inp, g); each?.(i * dt); } };
  // campo abierto: el Área (la Fogata está en medio)
  const sp = w.spawn;
  let ox = sp.x, oy = sp.y;
  for (let k = 0; k < 400 && !(free(ox, oy, 4.5)); k++) { ox = sp.x + (Math.random() - 0.5) * 30; oy = sp.y + (Math.random() - 0.5) * 30; }
  out.open = free(ox, oy, 4.5);
  p.camAssist = 'off';

  // 1) 8 direcciones
  out.dirs = [];
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    reset(ox, oy, 0.3);
    const x0 = p.x, y0 = p.y;
    steps(stick(a, 0.4), 1.6);
    const mv = Math.atan2(p.y - y0, p.x - x0), want = na(0.3 + a);
    out.dirs.push({ a: k * 45, bodyErr: Math.abs(na(p.body - want)), moveErr: Math.abs(na(mv - want)), dirKept: Math.abs(na(p.dir - 0.3)) < 1e-6, dist: Math.hypot(p.x - x0, p.y - y0) });
  }
  // diagonales a la misma velocidad que las rectas
  out.diagRatio = out.dirs[1].dist / out.dirs[0].dist;

  // 2) media vuelta: andando hacia delante, tirar hacia atrás
  reset(ox, oy, 0);
  steps(stick(0, 0.4), 1.0);
  const xt = p.x, yt = p.y; let tTurn = null, slide = 0;
  steps(stick(Math.PI, 0.4), 1.6, 0.05, (tt) => {
    if (tTurn == null && Math.abs(na(p.body - Math.PI)) < 0.15) { tTurn = tt; slide = Math.hypot(p.x - xt, p.y - yt); }
  });
  out.turn180 = { tTurn, slide, bodyErr: Math.abs(na(p.body - Math.PI)), backDist: xt - p.x, dirKept: Math.abs(p.dir) < 1e-6 };

  // 3) callejón de verdad, sacado del laberinto lógico: celda con muro
  // delante (+x) y a los dos lados, abierta sólo por detrás (-x)
  let wx = null, wy = null;
  { const LG = w.lgrid[0], lw = w.lw, D = W.DIL || 6, isW = (x, y) => LG[y * lw + x] === W.T.WALL, isF = (x, y) => LG[y * lw + x] === W.T.FLOOR;
    for (let ly = 1; ly < w.lh - 1 && wx == null; ly++) for (let lx = 1; lx < lw - 1 && wx == null; lx++) {
      if (!isF(lx, ly) || !isW(lx + 1, ly) || !isW(lx, ly - 1) || !isW(lx, ly + 1) || !isF(lx - 1, ly)) continue;
      const x = lx * D + D / 2, y = ly * D + D / 2;
      if (free(x, y, 0.45) && free(x - 3, y, 0.45)) { wx = x; wy = y; }
    } }
  out.deadFound = wx != null;
  if (wx != null) {
    reset(wx, wy, 0);
    p.stamina = p.maxStamina * 0.5;
    steps(stick(0, 0.95), 1.5);   // llega al fondo (y se desliza hasta la esquina)
    const s0 = p.stamina, ph0 = p.gaitPhi, x0 = p.x; let blockedSeen = 0;
    steps(stick(0, 0.95), 3, 0.05, () => { if (p.blocked) blockedSeen++; });
    out.dead = { blockedFrac: blockedSeen / 60, stamGain: p.stamina - s0, moved: Math.abs(p.x - x0), state: p.locoState,
      phaseAdv: ((p.gaitPhi - ph0) % 1 + 1) % 1, sprinting: p.sprinting };
    const xb = p.x;
    steps(stick(Math.PI, 0.4), 2.0);
    out.dead.out = xb - p.x; out.dead.dirKept = Math.abs(p.dir) < 1e-6; out.dead.bodyBack = Math.abs(na(p.body - Math.PI)) < 0.2;
    // 4) muro en diagonal (30° contra el muro): se desliza
    reset(wx - 0.05, wy, 0);
    const y1 = p.y;
    steps(stick(0.5, 0.5), 1.5);
    out.slide = Math.abs(p.y - y1) / 1.5;
  }

  // 5) tres velocidades + histéresis
  const speedAt = (push) => { reset(ox, oy, 0); steps(stick(0, push), 1.5); return { push, v: +p.speedNow.toFixed(2), zone: p.gaitZone, state: p.locoState }; };
  out.speeds = [0.05, 0.2, 0.4, 0.55, 0.7, 0.85, 0.95].map(speedAt);
  // temblor del dedo justo en la frontera: no parpadea
  reset(ox, oy, 0); steps(stick(0, 0.7), 0.5);
  let flips = 0, last = p.gaitZone;
  for (let i = 0; i < 80; i++) { p.update(0.05, stick(0, 0.58 + (i % 2 ? 0.02 : -0.02)), g); if (p.gaitZone !== last) { flips++; last = p.gaitZone; } }
  out.jitterFlips = flips;
  out.hyst = [[0.1, 0], [0.13, 0], [0.16, 0], [0.5, 0], [0.6, 0], [0.62, 0], [0.9, 0], [0.92, 0], [0.56, 3], [0.54, 3], [0.86, 3], [0.84, 3]]
    .map(([push, prev]) => L.gaitFromPush(push, prev));

  // 6) agotamiento (se recoloca cada paso en el centro: mide la marcha
  // pedida sin que los muros interfieran)
  reset(ox, oy, 0);
  const runLoop = (push, sec, cb) => { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) { p.x = ox; p.y = oy; p.update(0.05, stick(0, push), g); if (cb?.(i * 0.05) === false) break; } };
  let tEmpty = null, vAt0 = null, v02 = null, v15 = null, z15 = null, s15 = null, tiredCls = null;
  runLoop(0.95, 30, (tt) => { if (p.exhausted) { tEmpty = tt; vAt0 = p.speedNow; return false; } });
  runLoop(0.95, 2.0, (tt) => {
    if (v02 == null && tt >= 0.25) v02 = p.speedNow;
  });
  v15 = p.speedNow; z15 = p.gaitZone; s15 = p.exhausted;
  try { g.updateHud(0.05); } catch (e) { /* fuera de juego */ }
  tiredCls = document.getElementById('vbStamina')?.className || '';
  out.exhaust = { tEmpty, vAt0, v02, v15, stillMoving: v15 > 1.5, zoneWhileTired: z15, stillTired: s15, maxS: p.maxStamina, tiredCls };
  // sigue pidiendo correr: no se rearma hasta el 40 %
  let rearmAt = null;
  runLoop(0.95, 15, () => { if (!p.exhausted) { rearmAt = p.stamina / p.maxStamina; return false; } });
  out.exhaust.rearmHold = rearmAt;
  // aflojando a caminar: se rearma al 25 %
  p.stamina = 0; p.exhausted = true; p._fatCap = 2;
  let rearmWalk = null;
  runLoop(0.4, 10, () => { if (!p.exhausted) { rearmWalk = p.stamina / p.maxStamina; return false; } });
  out.exhaust.rearmWalk = rearmWalk;

  // 7) FPS
  const fps = (dt) => {
    reset(ox, oy, 0);
    const x0 = p.x; let s = 0;
    let d1 = 0;
    for (let i = 0; i < Math.round(1.0 / dt); i++) { p.x = ox; p.y = oy; p.update(dt, stick(0, 0.95), g); d1 += p.x - ox; }
    for (let i = 0; i < Math.round(0.3 / dt); i++) { p.x = ox; p.y = oy; p.update(dt, stick(Math.PI, 0.95), g); }
    const turned = Math.abs(na(p.body - 0));
    s = p.maxStamina - p.stamina;
    return { dt, d1, turned, used: s };
  };
  out.fps = [1 / 30, 1 / 60, 1 / 120].map(fps);

  // 8) guardia
  reset(ox, oy, 0);
  const evs = [];
  const off = g.events?.on ? g.events.on('player.step', (e) => evs.push(e)) : null;
  p.stanceT = 30; p.atkDir = 0;
  const xs = p.x, ys = p.y, phs = [];
  const audioPhi = () => { g.audio?._player?.(0.05, g); };
  for (let i = 0; i < 40; i++) { p.stanceT = 30; p.update(0.05, stick(Math.PI, 0.4), g); phs.push(p.gaitPhi); audioPhi(); }
  let dec = 0; for (let i = 1; i < phs.length; i++) { const d = na((phs[i] - phs[i - 1]) * 2 * Math.PI); if (d < 0) dec++; }
  out.stanceBack = { state: p.locoState, body: Math.abs(na(p.body)), moved: xs - p.x, phaseBackFrac: dec / (phs.length - 1), steps: evs.length,
    speed: +p.speedNow.toFixed(2) };
  reset(ox, oy, 0); p.stanceT = 30; p.atkDir = 0;
  const ys2 = p.y;
  for (let i = 0; i < 30; i++) { p.stanceT = 30; p.update(0.05, stick(Math.PI / 2, 0.4), g); }
  out.stanceSide = { state: p.locoState, body: Math.abs(na(p.body)), moved: p.y - ys2 };
  if (typeof off === 'function') off();

  // 9) niveles
  const lv = [1, 2, 5, 10, 20, 30].map((l) => +L.staminaMax(l).toFixed(2));
  const base = p.maxStamina;
  RPG.applyLevel(p, 1); p.stamina = 40;
  RPG.applyLevel(p, 10);
  out.levels = { lv, afterLevelUp: p.stamina, max10: p.maxStamina, regen10: L.balanceRow(10).regenIdle, regen1: L.balanceRow(1).regenIdle,
    capped: L.clampMods({ max: 9, drain: 0.1, regen: 5 }) };
  // también por el camino real de la experiencia
  RPG.applyLevel(p, 1); p.stamina = 30;
  g.progress?.gainXp?.(RPG.xpForLevel(4) - (g.progress.xp || 0) + 1, 'prueba');
  out.levels.viaXp = { level: p.level, stamina: p.stamina, max: p.maxStamina };

  // 10) ayuda de cámara
  p.camAssist = 'soft';
  reset(ox, oy, 0);
  let moveDirs = [];
  for (let i = 0; i < 80; i++) { const x0 = p.x, y0 = p.y; p.x = ox; p.y = oy; const xx = p.x, yy = p.y; p.update(0.05, stick(Math.PI / 2, 0.7), g); moveDirs.push(Math.atan2(p.vy, p.vx)); }
  out.assist = { camMoved: Math.abs(na(p.dir - 0)), moveSpread: Math.max(...moveDirs.slice(20).map((a) => Math.abs(na(a - Math.PI / 2)))) };
  reset(ox, oy, 0);
  for (let i = 0; i < 80; i++) { p.x = ox; p.y = oy; p.update(0.05, stick(Math.PI, 0.95), g); }
  out.assist.towardCamSoft = Math.abs(na(p.dir));
  p.camAssist = 'full'; reset(ox, oy, 0);
  let maxRate = 0, prevDir = p.dir;
  for (let i = 0; i < 80; i++) { p.x = ox; p.y = oy; p.update(0.05, stick(Math.PI, 0.95), g); maxRate = Math.max(maxRate, Math.abs(na(p.dir - prevDir)) / 0.05); prevDir = p.dir; }
  out.assist.towardCamFullRate = maxRate;
  p.camAssist = 'soft';

  // 11) cámara contra muros/puertas/suelo
  const Rr = g.renderer;
  let camBad = 0, camN = 0, minY = 9;
  if (Rr && Rr.camColliders) {
    const THREE = Rr.THREE || window.THREE;
    let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const ray = Rr._raycaster;
    for (let c = 0; c < 40; c++) {
      let x, y;
      for (let k = 0; k < 500; k++) { x = 3 + rnd() * (w.W - 6); y = 3 + rnd() * (w.H - 6); if (free(x, y, 0.35)) break; }
      p.floor = 0; p.x = x; p.y = y; p.dir = rnd() * Math.PI * 2; p.body = p.dir; p._dirSeen = p.dir; p.pitch = (rnd() - 0.5) * 0.6;
      Rr._camPos = null; Rr._camD = undefined;
      for (let i = 0; i < 40; i++) {
        if (i === 20) { p.dir += 2.2; p._dirSeen = p.dir; p.body = p.dir; }   // giro brusco de cámara
        Rr.render(g);
        const cp = Rr.camera.position; camN++;
        minY = Math.min(minY, cp.y);
        const o = Rr._camOrigin.clone().set(p.x, Math.min(1.2, 99), p.y);
        const dv = cp.clone().sub(o); const Ld = dv.length();
        if (Ld > 0.05) {
          ray.set(o, dv.normalize()); ray.far = Ld;
          const h = ray.intersectObjects(Rr.camColliders[0] || [], false);
          if (h.length) camBad++;
        }
      }
    }
  }
  out.cam = { camBad, camN, minY, guardHits: Rr?.camGuardHits || 0 };

  // 12) partida antigua (sin cuerpo; aguante por encima del nuevo máximo)
  const S = await import('/src/save.js');
  const snap = S.snapshot(g, 'test');
  delete snap.player.body; delete snap.player.inRef; delete snap.player._dirSeen;
  snap.player.stamina = 500; snap.player.maxStamina = 500; snap.player.dir = 1.234;
  out.saveSkips = ['body', 'inRef', 'locoState', 'stance'].every((k) => !(k in S.snapshot(g, 'test').player));
  p.body = -2;
  S.restoreRun(g, JSON.parse(JSON.stringify(snap)));
  p.update(0.05, stick(0, 0), g);
  out.oldSave = { body: p.body, dir: p.dir, stamina: p.stamina, max: p.maxStamina };

  // 13) estado compacto
  const ls = L.locoSnapshot(p);
  out.snap = { keys: Object.keys(ls), bytes: JSON.stringify(ls).length };
  return out;
});

const deg = (r) => (r * 180 / Math.PI).toFixed(1) + '°';
t('Área despejada para medir', R.open);
for (const d of R.dirs) t(`dirección ${d.a}°: cuerpo y avance hacia el joystick`, d.bodyErr < 0.08 && d.moveErr < 0.12 && d.dirKept,
  `cuerpo ±${deg(d.bodyErr)}, avance ±${deg(d.moveErr)}, ${d.dist.toFixed(2)} m, cámara quieta: ${d.dirKept}`);
t('diagonales normalizadas (misma distancia que en recto)', Math.abs(R.diagRatio - 1) < 0.05, `relación ${R.diagRatio.toFixed(3)}`);
t('media vuelta: gira en < 0,4 s, sin deslizarse, y anda hacia la cámara', R.turn180.tTurn != null && R.turn180.tTurn < 0.4 && R.turn180.slide < 0.5 && R.turn180.backDist > 1.5 && R.turn180.dirKept,
  `giro ${R.turn180.tTurn?.toFixed(2)} s, deslizamiento ${R.turn180.slide.toFixed(2)} m, retrocede ${R.turn180.backDist.toFixed(2)} m`);
t('callejón sin salida encontrado en el laberinto', R.deadFound);
if (R.dead) {
  t('contra el muro: bloqueado, sin correr en el sitio', R.dead.blockedFrac > 0.9 && R.dead.moved < 0.15 && !R.dead.sprinting && R.dead.state === 'blocked',
    `bloqueado ${(R.dead.blockedFrac * 100).toFixed(0)} %, se movió ${R.dead.moved.toFixed(2)} m, estado ${R.dead.state}`);
  t('contra el muro: no gasta aguante (recupera)', R.dead.stamGain > 0, `+${R.dead.stamGain.toFixed(1)}`);
  t('contra el muro: la zancada casi no avanza', R.dead.phaseAdv < 0.1, `fase +${R.dead.phaseAdv.toFixed(2)} en 3 s`);
  t('salir del callejón tirando hacia atrás, sin tocar la cámara', R.dead.out > 2 && R.dead.dirKept && R.dead.bodyBack, `${R.dead.out.toFixed(2)} m`);
  t('muro en diagonal: se desliza a lo largo', R.slide > 0.5, `${R.slide.toFixed(2)} m/s`);
}
const sp = Object.fromEntries(R.speeds.map((s) => [s.push, s]));
t('zona de reposo (5 %)', sp[0.05].zone === 0 && sp[0.05].v < 0.05, JSON.stringify(sp[0.05]));
t('caminar (20–55 %) ≈ 2,0 m/s', [0.2, 0.4, 0.55].every((k) => sp[k].zone === 1 && Math.abs(sp[k].v - 2.0) < 0.12), [0.2, 0.4, 0.55].map((k) => sp[k].v).join(' / '));
t('trotar (70–85 %) ≈ 5,8 m/s', [0.7, 0.85].every((k) => sp[k].zone === 2 && Math.abs(sp[k].v - 5.8) < 0.25), [0.7, 0.85].map((k) => sp[k].v).join(' / '));
t('correr (95 %) ≈ 8,1 m/s', sp[0.95].zone === 3 && Math.abs(sp[0.95].v - 8.1) < 0.3, String(sp[0.95].v));
t('histéresis: el temblor del dedo en la frontera no cambia de marcha', R.jitterFlips <= 1, `${R.jitterFlips} cambios en 80 pasos`);
t('histéresis: tabla de zonas', JSON.stringify(R.hyst) === JSON.stringify([0, 0, 1, 1, 1, 2, 2, 3, 2, 1, 3, 2]), JSON.stringify(R.hyst));
const E = R.exhaust;
t('agotamiento: llega tras correr', E.tEmpty != null && E.tEmpty > 10 && E.tEmpty < 16, `${E.tEmpty?.toFixed(1)} s (máx ${E.maxS.toFixed(1)})`);
t('agotamiento: frena poco a poco (no de golpe)', E.v02 > 3.0 && E.v15 < E.v02 && E.v15 >= 1.9, `al agotarse ${E.vAt0?.toFixed(2)} → +0,25 s ${E.v02?.toFixed(2)} → +2 s ${E.v15?.toFixed(2)} m/s`);
t('agotado: puede seguir andando (y se nota en la barra)', E.stillMoving && E.zoneWhileTired === 1 && E.stillTired, `${E.v15?.toFixed(2)} m/s, barra: "${E.tiredCls}"`);
t('rearme manteniendo el dedo a fondo: al 40 %', E.rearmHold != null && Math.abs(E.rearmHold - 0.4) < 0.03, E.rearmHold?.toFixed(3));
t('rearme aflojando a caminar: al 25 %', E.rearmWalk != null && Math.abs(E.rearmWalk - 0.25) < 0.03, E.rearmWalk?.toFixed(3));
const [f30, f60, f120] = R.fps;
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-6, Math.abs(b));
t('FPS: misma distancia a 30/60/120', rel(f30.d1, f60.d1) < 0.04 && rel(f120.d1, f60.d1) < 0.04, R.fps.map((f) => f.d1.toFixed(2)).join(' / ') + ' m');
t('FPS: mismo giro a 30/60/120', Math.abs(f30.turned - f60.turned) < 0.25 && Math.abs(f120.turned - f60.turned) < 0.25, R.fps.map((f) => deg(f.turned)).join(' / '));
t('FPS: mismo gasto de aguante', rel(f30.used, f60.used) < 0.06 && rel(f120.used, f60.used) < 0.06, R.fps.map((f) => f.used.toFixed(2)).join(' / '));
t('guardia hacia atrás: retrocede mirando al frente', R.stanceBack.state === 'back' && R.stanceBack.body < 0.1 && R.stanceBack.moved > 1.5,
  `estado ${R.stanceBack.state}, ${R.stanceBack.moved.toFixed(2)} m a ${R.stanceBack.speed} m/s`);
t('guardia hacia atrás: la zancada va al revés', R.stanceBack.phaseBackFrac > 0.85, `${(R.stanceBack.phaseBackFrac * 100).toFixed(0)} % de pasos con fase decreciente`);
t('guardia hacia atrás: suenan las pisadas', R.stanceBack.steps >= 2, `${R.stanceBack.steps} pisadas en 2 s`);
t('guardia de lado: paso lateral sin girar el cuerpo', R.stanceSide.state === 'strafe' && R.stanceSide.body < 0.1 && R.stanceSide.moved > 1.2, `${R.stanceSide.moved.toFixed(2)} m`);
const lv = R.levels.lv; let mono = true, dim = true;
for (let i = 1; i < lv.length; i++) if (!(lv[i] > lv[i - 1])) mono = false;
t('niveles: máximo creciente', mono, lv.join(' → '));
const inc = [1, 2, 3, 4, 5].map((i) => (lv[i] - lv[i - 1]) / ([1, 3, 5, 10, 10][i - 1]));
for (let i = 1; i < inc.length; i++) if (inc[i] > inc[i - 1] + 1e-9) dim = false;
t('niveles: incrementos por nivel decrecientes', dim, inc.map((v) => v.toFixed(2)).join(' → '));
t('subir de nivel no rellena el aguante', Math.abs(R.levels.afterLevelUp - 40) < 1e-6 && R.levels.max10 > 128, `40 → ${R.levels.afterLevelUp} (máx ${R.levels.max10.toFixed(1)})`);
t('subir de nivel jugando (XP) tampoco rellena', R.levels.viaXp.level >= 4 && Math.abs(R.levels.viaXp.stamina - 30) < 1e-6, JSON.stringify(R.levels.viaXp));
t('la recuperación no escala con el máximo', R.levels.regen10 === R.levels.regen1, `${R.levels.regen1}/s`);
t('modificadores con tope', R.levels.capped.max === 1.25 && R.levels.capped.drain === 0.7 && R.levels.capped.regen === 1.4, JSON.stringify(R.levels.capped));
t('ayuda de cámara: no cambia el rumbo del joystick mientras se sujeta', R.assist.camMoved > 0.2 && R.assist.moveSpread < 0.05,
  `cámara giró ${deg(R.assist.camMoved)}, el rumbo varió ${deg(R.assist.moveSpread)}`);
t('ayuda suave: corriendo hacia la cámara no da la vuelta', R.assist.towardCamSoft < 0.01, deg(R.assist.towardCamSoft));
t('ayuda completa: hacia la cámara gira despacio', R.assist.towardCamFullRate <= 0.75, `${R.assist.towardCamFullRate.toFixed(2)} rad/s`);
t('cámara: nunca detrás de un muro, puerta o suelo', R.cam.camN > 0 && R.cam.camBad === 0 && R.cam.minY >= 0.29,
  `${R.cam.camBad}/${R.cam.camN} fotogramas tapados, altura mínima ${R.cam.minY.toFixed(2)}, correcciones del guardián ${R.cam.guardHits}`);
t('guardado: no incluye el estado instantáneo de locomoción', R.saveSkips);
t('partida antigua: el cuerpo se alinea con la cámara y el aguante se ajusta al máximo', Math.abs(R.oldSave.body - 1.234) < 1e-6 && R.oldSave.stamina <= R.oldSave.max + 1e-6 && R.oldSave.max < 200,
  JSON.stringify(R.oldSave));
t('estado de locomoción compacto para el cooperativo', R.snap.bytes < 160, `${R.snap.bytes} bytes: ${R.snap.keys.join(',')}`);
t('sin errores en la página', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTodo correcto');
process.exit(fails ? 1 : 0);
