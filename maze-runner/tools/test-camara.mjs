/* M6A (complemento) — Cámara en 3.ª persona e iluminación de área.
   Requiere el servidor estático en :8010.  Uso: node tools/test-camara.mjs
   Las capturas van a docs/fase6/ (m6a_cam_*.png y m6a_luz_*.png). */
import puppeteer from 'puppeteer-core';

const URL = (process.env.BASE || 'http://localhost:8010/') + 'index.html';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 960, height: 480, deviceScaleFactor: 1 });

// configuración antigua: acceso rápido «cam» (1.ª persona) guardado
await page.goto(URL, { waitUntil: 'load' });
await page.waitForNavigation({ waitUntil: 'load', timeout: 4000 }).catch(() => {});
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { const k = 'mazerunner.settings.v1'; let s = {}; try { s = JSON.parse(localStorage.getItem(k) || '{}'); } catch { /* */ } s.slots = ['cam', 'medkit', 'battery', 'orbit']; localStorage.setItem(k, JSON.stringify(s)); });
await page.goto(URL + '?x=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Camara');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(1500);

// ---------------------------------------------------------------- 1. solo 3.ª persona
const only = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer;
  const before = R.mode;
  R.setCameraMode('arms');                        // llamada antigua: se queda en 3.ª
  const after = R.mode;
  return { before, after, vm: 'viewmodel' in R, toggle: typeof R.toggleCameraMode, slots: g.input.slots, };
});
t('Cámara jugable: solo 3.ª persona (la antigua «arms» se convierte)', only.before === 'third' && only.after === 'third' && !only.vm && only.toggle === 'undefined', JSON.stringify({ b: only.before, a: only.after, vm: only.vm, toggle: only.toggle }));
t('Configuración antigua: el acceso rápido «cámara» pasa a ser el farol', only.slots[0] === 'lamp' && !only.slots.includes('cam'), JSON.stringify(only.slots));

// ---------------------------------------------------------------- utilidades de simulación
await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, w = g.world;
  g.pause();
  window.__fdt = 1 / 30;
  R._adaptResolution = function () { this._dt = window.__fdt; };   // reloj fijo
  for (const o of g.grievers) { o.attackCd = 99; o.x += 500; }
  g.player.health = 1e6;
  const free = (f, x, y) => !w.circleBlocked(f, x, y, 0.32);
  // pasillo recto de ≥ 8 casillas en la dirección d
  window.__corr = (f = 0) => {
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let k = 0; k < 20000; k++) {
      const x = 4 + Math.floor(Math.random() * (w.W - 8)) + 0.5, y = 4 + Math.floor(Math.random() * (w.H - 8)) + 0.5;
      if (f === 0 && Math.hypot(x - w.spawn.x, y - w.spawn.y) < 30) continue;
      for (const [dx, dy] of dirs) {
        let ok = true;
        for (let s = -4; s <= 8 && ok; s++) ok = free(f, x + dx * s, y + dy * s) && !free(f, x + dx * s - dy * 1.2, y + dy * s + dx * 1.2) && !free(f, x + dx * s + dy * 1.2, y + dy * s - dx * 1.2);
        for (let s = 9; s <= 14 && ok; s++) ok = free(f, x + dx * s, y + dy * s);   // EXP-01B: el paseo es de 13,5 m; antes sólo se miraban 8 y a veces acababa dentro de un muro
        if (ok) return { x, y, dir: Math.atan2(dy, dx) };
      }
    }
    return null;
  };
  // callejón sin salida: muro justo detrás, libre delante
  window.__dead = (f = 0) => {
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let k = 0; k < 20000; k++) {
      const x = 4 + Math.floor(Math.random() * (w.W - 8)) + 0.5, y = 4 + Math.floor(Math.random() * (w.H - 8)) + 0.5;
      if (f === 0 && Math.hypot(x - w.spawn.x, y - w.spawn.y) < 30) continue;
      if (!free(f, x, y)) continue;
      for (const [dx, dy] of dirs) {
        // detrás, muro de verdad (dos casillas de muro, no un accesorio)
        if (w.typeAt(f, Math.floor(x - dx), Math.floor(y - dy)) !== 1 || w.typeAt(f, Math.floor(x - 2 * dx), Math.floor(y - 2 * dy)) !== 1) continue;
        let ok = true; for (let s = 1; s <= 11 && ok; s++) ok = free(f, x + dx * s, y + dy * s);   // EXP-01B: 11 m (se aleja 10 m del muro)
        if (ok) return { x, y, dir: Math.atan2(dy, dx) };
      }
    }
    return null;
  };
  window.__place = (s, f = 0) => {
    const p = g.player; p.floor = f; p.x = s.x; p.y = s.y; p.dir = s.dir; p.body = s.dir; p._dirSeen = s.dir; p.pitch = 0; p.z = 0; p.vz = 0; p.fall = null; p.fallY = 0; p.crouch = false;
    if (p.mv) { p.mv.st = 'ground'; p.mv.act = null; }
    R.setCameraMode('third'); R.orbit = 0; R._orbitA = 0; R._camZ = null;
  };
  window.__frame = () => { g.state = 'play'; R._lastT = performance.now() - 1000 / 30; R.render(g); };   // fotogramas de 30 FPS también para la cámara (el personaje se mueve 1/30 s por fotograma)
});

// ---------------------------------------------------------------- 2. pasillo: seguimiento suave
const corr = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  const s = window.__corr(0); if (!s) return null;
  window.__place(s);
  for (let i = 0; i < 40; i++) window.__frame();
  const P = [], D = [];
  for (let i = 0; i < 90; i++) {                       // 3 s a 4,5 m/s por el pasillo
    p.x += Math.cos(s.dir) * 4.5 / 30; p.y += Math.sin(s.dir) * 4.5 / 30; p.speedNow = 4.5; p.moving = true;
    window.__frame();
    const c = R.camera.position; P.push([c.x, c.y, c.z]); D.push(R.camStats.d);
  }
  let jerk = 0; for (let i = 1; i < P.length - 1; i++) jerk = Math.max(jerk, Math.hypot(P[i + 1][0] - 2 * P[i][0] + P[i - 1][0], P[i + 1][1] - 2 * P[i][1] + P[i - 1][1], P[i + 1][2] - 2 * P[i][2] + P[i - 1][2]));
  let flips = 0; for (let i = 2; i < D.length; i++) if (Math.sign(D[i] - D[i - 1]) * Math.sign(D[i - 1] - D[i - 2]) < 0 && Math.abs(D[i] - D[i - 1]) > 0.01) flips++;
  return { jerk, flips, dMin: Math.min(...D), dMax: Math.max(...D) };
});
t('Pasillo encontrado', !!corr);
if (corr) {
  t('Seguimiento suave por un pasillo (sin tirones)', corr.jerk < 0.06, `aceleración máx. ${corr.jerk.toFixed(3)} m/fotograma²`);
  t('Distancia estable en el pasillo (sin bombear)', corr.flips <= 2, `${corr.flips} cambios de sentido · ${corr.dMin.toFixed(2)}–${corr.dMax.toFixed(2)} m`);
}

// ---------------------------------------------------------------- 3. espalda contra el muro
const tight = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  const s = window.__dead(0); if (!s) return null;
  window.__place(s);
  for (let i = 0; i < 60; i++) window.__frame();
  const c = R.camera.position;
  const head = Math.hypot(c.x - p.x, c.y - 1.6, c.z - p.y);   // distancia a la cabeza
  R.camera.updateMatrixWorld();
  const ndc = c.clone().set(p.x, 1.0, p.y).project(R.camera);
  const inFrame = Math.abs(ndc.x) < 0.9 && Math.abs(ndc.y) < 0.9 && ndc.z < 1;
  const out = { d: R.camStats.d, lift: R.camStats.lift, camY: c.y, head, charVis: R.charGroup.visible, inFrame, ndc: [+ndc.x.toFixed(2), +ndc.y.toFixed(2)] };
  // ¿muro entre personaje y cámara?
  const o = c.clone().set(p.x, 1.2, p.y), v = c.clone().set(c.x - p.x, c.y - 1.2, c.z - p.y);
  const L = v.length(); v.normalize();
  R._raycaster.set(o, v); R._raycaster.far = L;
  out.blocked = R._raycaster.intersectObjects(R.camColliders[p.floor] || [], false).length > 0;
  // se aparta del muro: la distancia vuelve, sin saltos
  const D = [];
  for (let i = 0; i < 120; i++) { p.x += Math.cos(s.dir) * 2.5 / 30; p.y += Math.sin(s.dir) * 2.5 / 30; window.__frame(); D.push(R.camStats.d); }
  let maxStep = 0; for (let i = 1; i < D.length; i++) maxStep = Math.max(maxStep, Math.abs(D[i] - D[i - 1]));
  out.recover = D[D.length - 1]; out.maxStep = maxStep;
  return out;
});
t('Callejón encontrado', !!tight);
if (tight) {
  t('Espacio reducido: la cámara se acerca sin volverse 1.ª persona (≥ 1,05 m)', tight.d >= 1.0 && tight.head > 0.8 && tight.charVis, `distancia ${tight.d.toFixed(2)} m, a ${tight.head.toFixed(2)} m de la cabeza`);
  t('Espacio reducido: sube por encima del hombro', tight.lift > 0.35, `inclinación del brazo ${tight.lift.toFixed(2)}`);
  t('Espacio reducido: nunca detrás del muro', !tight.blocked);
  t('Espacio reducido: el personaje sigue en el encuadre', tight.inFrame, JSON.stringify(tight.ndc));
  t('Al dejar el obstáculo recupera la distancia, sin saltos', tight.recover > 3.2 && tight.maxStep < 0.25, `${tight.recover.toFixed(2)} m, paso máx. ${tight.maxStep.toFixed(2)} m`);
}

// ---------------------------------------------------------------- 4. salto, agachado y trepar
const moves = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  const s = window.__corr(0); window.__place(s);
  // EXP-01B: y0 con la cámara ya quieta (antes se tomaba a los 40 fotogramas,
  // a veces aún bajando tras la prueba anterior: «vuelve a 0,10 m» era eso)
  let yPrev = -1e9, still = 0;
  for (let i = 0; i < 240 && still < 10; i++) { window.__frame(); const y = R.camera.position.y; still = Math.abs(y - yPrev) < 1e-3 ? still + 1 : 0; yPrev = y; }
  const y0 = R.camera.position.y;
  let camMax = -1e9, camMin = 1e9;
  p.mv.st = 'air';
  for (let i = 0; i <= 21; i++) { const u = i / 21; p.z = 4 * 0.9 * u * (1 - u); window.__frame(); camMax = Math.max(camMax, R.camera.position.y); camMin = Math.min(camMin, R.camera.position.y); }
  p.z = 0; p.mv.st = 'ground';
  for (let i = 0; i < 30; i++) window.__frame();
  const back = Math.abs(R.camera.position.y - y0);
  // agachado
  p.crouch = true; for (let i = 0; i < 40; i++) window.__frame();
  const yCrouch = R.camera.position.y, dCrouch = R.camStats.d;
  p.crouch = false; for (let i = 0; i < 40; i++) window.__frame();
  // trepar: sube 2 m en 1,5 s
  p.mv.st = 'climb';
  const vis = [];
  for (let i = 0; i < 45; i++) { p.z = 2 * i / 44; window.__frame(); const c = R.camera.position; vis.push(c.y > p.z + 0.4 && R.charGroup.visible); }
  p.z = 0; p.mv.st = 'ground'; for (let i = 0; i < 30; i++) window.__frame();
  return { jumpAmp: camMax - camMin, back, yCrouch, y0, dCrouch, climbVis: vis.filter(Boolean).length / vis.length };
});
t('Salto: la cámara no rebota con el cuerpo', moves.jumpAmp < 0.9 * 0.55 && moves.back < 0.05, `cámara ${moves.jumpAmp.toFixed(2)} m de 0,90 m de salto; vuelve a ${moves.back.toFixed(3)} m`);
t('Agachado: cámara más baja', moves.yCrouch < moves.y0 - 0.25, `${moves.y0.toFixed(2)} → ${moves.yCrouch.toFixed(2)} m`);
t('Trepando: se ve el personaje y la cámara le sigue por encima', moves.climbVis > 0.9, `${(moves.climbVis * 100).toFixed(0)} % de los fotogramas`);

// ---------------------------------------------------------------- 5. farol
const lamp = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  g.isNight = true; g.cycleT = 630;
  p.flashOn = false; p.lampOn = false; p.battery = 100;
  for (let i = 0; i < 10; i++) window.__frame();
  let pl = 0; R.scene.traverse((o) => { if (o.isLight) pl++; });
  const prog0 = R.renderer.info.programs.length, keys0 = new Set(R.renderer.info.programs.map((x) => x.cacheKey));
  const I = [];
  g.state = 'play';
  g.input.press.lamp = true; g.update(1 / 30);          // V / acceso rápido
  const on = p.lampOn;
  for (let i = 0; i < 20; i++) { window.__frame(); I.push(R.flashFill.intensity); }
  let pl2 = 0; R.scene.traverse((o) => { if (o.isLight) pl2++; });
  const prog1 = R.renderer.info.programs.length, nuevos = R.renderer.info.programs.filter((x) => !keys0.has(x.cacheKey)).map((x) => x.name + ':' + x.cacheKey.slice(0, 400));
  // diagnóstico: qué objetos usan los programas nuevos
  const nk = new Set(R.renderer.info.programs.filter((x) => !keys0.has(x.cacheKey)).map((x) => x.cacheKey));
  const quien = [];
  if (nk.size) R.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { const pr = R.renderer.properties.get(m)?.currentProgram; if (pr && nk.has(pr.cacheKey) && quien.length < 6) { let n = o, path = []; while (n && path.length < 5) { path.push(n.name || n.type); n = n.parent; } quien.push(m.type + '«' + (m.name || '') + '» ' + path.join('<') + (m.map ? ' map' : '') + (m.normalMap ? ' nrm' : '')); } } });
  nuevos.push(...quien);
  const lt = R.charGroup.userData.lanternObj;
  const lpos = R.camera.position.clone(); lt?.getWorldPosition(lpos);
  const nearHip = lt ? Math.hypot(lpos.x - p.x, lpos.z - p.y) < 0.45 && lpos.y > 0.6 && lpos.y < 1.2 : false;
  // consumo
  const b0 = p.battery; for (let i = 0; i < 60; i++) { g.state = 'play'; g.update(1 / 30); }
  const lampDrain = (b0 - p.battery) / 2;
  p.lampOn = false; p.flashOn = true; const b1 = p.battery; for (let i = 0; i < 60; i++) { g.state = 'play'; g.update(1 / 30); }
  const flashDrain = (b1 - p.battery) / 2;
  p.flashOn = false; p.lampOn = true; p.battery = 0.01; for (let i = 0; i < 5; i++) { g.state = 'play'; g.update(1 / 30); }
  const autoOff = !p.lampOn;
  // alcance
  p.battery = 100; p.lampOn = true;
  g.applySettings({ lampRange: 1.3 }); for (let i = 0; i < 30; i++) window.__frame();
  const far = R.flashFill.distance;
  g.applySettings({ lampRange: 0.7 }); for (let i = 0; i < 30; i++) window.__frame();
  const near = R.flashFill.distance;
  g.applySettings({ lampRange: 1 });
  // sigilo: agachado con el farol, no te escondes
  p.crouch = true; p.moving = false;
  for (let i = 0; i < 3; i++) { g.state = 'play'; g.update(1 / 30); }
  const hiddenLit = !!p.hidden;
  p.crouch = false;
  return { on, I: I.map((x) => +x.toFixed(2)), pl, pl2, prog0, prog1, nearHip, lampDrain, flashDrain, autoOff, far, near, hiddenLit, glow: !!lt?.userData.lantern.on, nuevos };
});
t('Farol: se enciende con su acceso (V / 🏮)', lamp.on && lamp.glow);
t('Farol: se enciende poco a poco (transición suave)', lamp.I[0] < lamp.I[5] && lamp.I[5] < lamp.I[19] && lamp.I[19] > 6, lamp.I.filter((_, i) => i % 4 === 0).join(' → '));
t('Farol: no añade luces ni recompila sombreadores', lamp.pl === lamp.pl2 && lamp.prog1 === lamp.prog0, `luces ${lamp.pl} → ${lamp.pl2}, programas ${lamp.prog0} → ${lamp.prog1}${lamp.nuevos.length ? ' · nuevos: ' + lamp.nuevos.join(' | ') : ''}`);
t('Farol: colgado en la cintura, visible', lamp.nearHip);
t('Farol: gasta menos que la linterna; sin batería se apaga', lamp.lampDrain > 0 && lamp.lampDrain < lamp.flashDrain * 0.6 && lamp.autoOff, `${lamp.lampDrain.toFixed(2)}/s frente a ${lamp.flashDrain.toFixed(2)}/s`);
t('Farol: alcance configurable', lamp.far > lamp.near * 1.6, `${lamp.near.toFixed(1)} m … ${lamp.far.toFixed(1)} m`);
t('Farol: encendido te delata (agachado no te escondes)', !lamp.hiddenLit);

// ---------------------------------------------------------------- 6. calidad: luces extra por perfil
const prof = await page.evaluate(() => {
  const R = window.__maze.game.renderer, out = {};
  const cur = R.profileName;
  const nLights = () => { let n = 0; R.scene.traverse((o) => { if (o.isLight) n++; }); return n; };
  const n0 = nLights(), counts = [];
  for (const n of ['bajo', 'medio', 'alto', 'ultra']) { R.setProfile(n); out[n] = R.lightRig.budget; counts.push(nLights()); }
  R.setProfile(cur);
  out.sameCount = counts.every((c) => c === n0);
  return out;
});
t('Luces extra según la calidad (bajo 0 · el resto 1) sin cambiar el número de luces de la escena (no recompila al cambiar de perfil)', prof.bajo === 0 && prof.medio === 1 && prof.alto === 1 && prof.ultra === 1 && prof.sameCount, JSON.stringify(prof));

// ---------------------------------------------------------------- capturas (partida normal)
const snap = async (name, setup, frames = 50) => {
  await page.evaluate((src, n) => { (0, eval)(src); for (let i = 0; i < n; i++) window.__frame(); }, setup, frames);
  await page.screenshot({ path: `docs/fase6/${name}.png` });
};
await snap('m6a_cam_abierto', `{ const g = window.__maze.game, p = g.player, w = g.world; g.isNight = false; g.cycleT = 250; p.lampOn = false; p.flashOn = false; window.__place({ x: w.spawn.x + 4, y: w.spawn.y + 6, dir: -1.2 }); }`);
await snap('m6a_cam_pasillo', `{ const g = window.__maze.game; g.isNight = false; g.cycleT = 250; window.__place(window.__dead(0)); }`);
await snap('m6a_cam_salto', `{ const g = window.__maze.game, p = g.player; g.isNight = false; g.cycleT = 250; window.__place(window.__corr(0)); for (let i = 0; i < 40; i++) window.__frame(); p.mv.st = 'air'; for (let i = 0; i <= 10; i++) { p.z = 3.6 * (i / 21) * (1 - i / 21); window.__frame(); } }`, 0);
await page.evaluate(() => { const p = window.__maze.game.player; p.z = 0; p.mv.st = 'ground'; });
await snap('m6a_cam_agachado', `{ const g = window.__maze.game, p = g.player; window.__place(window.__corr(0)); p.crouch = true; }`);
await page.evaluate(() => { window.__maze.game.player.crouch = false; });
await snap('m6a_luz_noche_farol', `{ const g = window.__maze.game, p = g.player; g.isNight = true; g.cycleT = 630; window.__place(window.__corr(0)); p.dir += Math.PI; p.body = p.dir; p.lampOn = true; p.flashOn = false; p.battery = 100; }`);
await snap('m6a_luz_noche_ambas', `{ const g = window.__maze.game, p = g.player; p.lampOn = true; p.flashOn = true; }`, 20);
await snap('m6a_luz_tunel', `{ const g = window.__maze.game, p = g.player; g.isNight = false; window.__place(window.__corr(1) || window.__dead(1), 1); p.dir += Math.PI; p.body = p.dir; p.lampOn = true; p.flashOn = false; }`);
// combate nocturno con el farol (un Griever delante, en guardia)
await snap('m6a_luz_combate', `{ const g = window.__maze.game, p = g.player; g.isNight = true; g.cycleT = 630; const s = window.__corr(0); window.__place(s); p.lampOn = true; p.flashOn = false; p.weapons = [...new Set([...(p.weapons || []), 'machete'])]; p.weapon = 'machete'; p.stanceT = 2; p.stance = true;
  const o = g.grievers.find((q) => q.floor === 0); if (o) { o.x = p.x + Math.cos(s.dir) * 3.2; o.y = p.y + Math.sin(s.dir) * 3.2; o.attackCd = 99; } }`);
await page.evaluate(() => { const g = window.__maze.game; for (const o of g.grievers) o.x += 500; });

// ---------------------------------------------------------------- 7. expedición asistida: faroles de los compañeros
await page.goto(`${URL}?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnExpedition').click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => window.__maze.game.skipIntro(true));
// los modelos de los compañeros se cargan aparte: se espera a tenerlos
await page.waitForFunction(() => (window.__maze.game.renderer.mateModels?.size || 0) >= 4, { timeout: 30000 }).catch(() => {});
await wait(500);
const exp = await page.evaluate(() => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  g.pause();
  window.__fdt = 1 / 30;
  R._adaptResolution = function () { this._dt = window.__fdt; };
  g.isNight = true; g.cycleT = 630; p.health = 1e6;
  for (const o of g.grievers) { o.attackCd = 99; o.x += 500; }
  for (const [i, m] of g.squad.members.entries()) { m.body.x = p.x + 1.5 + i * 0.8; m.body.y = p.y + 1; m.body.floor = p.floor; }
  const res = {};
  for (const n of ['bajo', 'alto']) {
    R.setProfile(n);
    for (let i = 0; i < 30; i++) { g.state = 'play'; R.render(g); }
    let lanterns = 0; for (const m of R.mateModels.values()) if (m.g.userData.lanternObj?.userData.lantern.on) lanterns++;
    res[n] = { ...R.lightRig.stats, lanterns };
  }
  // de día, apagados
  g.isNight = false; g.cycleT = 250; for (let i = 0; i < 20; i++) { g.state = 'play'; R.render(g); }
  res.day = { ...R.lightRig.stats };
  g.isNight = true; g.cycleT = 630; R.setProfile('medio'); R.orbit = 1;
  for (let i = 0; i < 40; i++) { g.state = 'play'; R.render(g); }
  return res;
});
await page.screenshot({ path: 'docs/fase6/m6a_luz_escuadra.png' });
t('Expedición: los compañeros encienden su farol de noche', exp.bajo.lanterns >= 3 && exp.alto.lanterns >= 3, JSON.stringify(exp));
t('Expedición: luces dinámicas limitadas por la calidad; el resto, halo', exp.bajo.lit === 0 && exp.bajo.halos >= 3 && exp.alto.lit === 1 && exp.alto.halos === exp.alto.sources - 1, JSON.stringify({ bajo: exp.bajo, alto: exp.alto }));
t('Expedición: de día no piden luz', exp.day.sources === 0, JSON.stringify(exp.day));

t('Sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO CORRECTO');
process.exit(fails ? 1 : 0);
