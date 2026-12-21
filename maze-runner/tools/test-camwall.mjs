/* EXP-01 · Fase crítica — batería «rompe-cámara».
   Intenta deliberadamente meter la cámara dentro de los muros y mide, en cada
   fotograma, si el PLANO CERCANO de la cámara (4 esquinas, 4 puntos medios y
   el centro) queda dentro de algo sólido: muro de la rejilla (por debajo de su
   altura), hoja de puerta cerrada, losa o pilar de la capa de parkour, bajo el
   suelo o por encima del techo del subsuelo, o fuera de los límites del mundo.
   Si una sola de esas muestras está dentro de un sólido, ese fotograma deja
   ver el interior del muro (lo que hay detrás, blanco o vacío).

   También mide: el tramo punto de seguimiento → cámara cruza un sólido
   (cámara detrás del muro), cámara dentro del cuerpo con el cuerpo visible,
   y bloques de la expansión sin construir junto a la cámara (vacío).

   Uso:  node tools/test-camwall.mjs [--shots] [--quick] [--out=docs/exp01/camwall]
   Requiere el servidor estático en :8010. Sale con código 1 si hay fallos. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const ARGS = process.argv.slice(2);
const SHOTS = ARGS.includes('--shots');
const QUICK = ARGS.includes('--quick');
const OUT = (ARGS.find((a) => a.startsWith('--out=')) || '--out=docs/exp01/camwall').slice(6);
const URL = (ARGS.find((a) => a.startsWith('--url=')) || '--url=http://localhost:8010/index.html').slice(6);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com|supabase/.test(r.url()) ? r.abort() : r.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.setViewport({ width: 960, height: 444, deviceScaleFactor: 1 });

await page.goto(URL + '?x=' + Date.now(), { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Camwall');
await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 });
await page.evaluate(() => window.__maze.game.skipIntro(true));
await wait(1500);

// ------------------------------------------------------------------ utilidades en la página
const install = () => page.evaluate(() => {
  const g = window.__maze.game;
  // el mundo y el renderer se leen en cada uso (al continuar una partida se crean de nuevo)
  const live = (get) => new Proxy({}, { get: (_, k) => { const o = get(), v = o[k]; return typeof v === 'function' ? v.bind(o) : v; }, set: (_, k, v) => { get()[k] = v; return true; } });
  const w = live(() => g.world), R = live(() => g.renderer);
  window.__harness = () => {
    g.pause();
    window.__fdt = 1 / 30;
    R._adaptResolution = function () { this._dt = window.__fdt; };   // reloj fijo
    for (const o of g.grievers) { o.attackCd = 99; o.x += 5000; }
    g.player.health = 1e6;
    window.__lowres(true);
  };
  // la medida es geométrica (no depende de los píxeles): se dibuja a baja
  // resolución para que SwiftShader vaya rápido; las capturas, a la nativa
  window.__lowres = (on) => R.renderer.setPixelRatio(on ? 0.3 : 1);
  const V = () => R.camera.position.clone();
  const WALL = 1, DOOR = 2, PROP = 6, VOID = 7;
  const cellH = (f, i) => (w.wallH[f][i] || 54) / 16;
  // ¿Es sólido el punto (x, y=altura, z)? Devuelve el tipo o ''.
  window.__solid = (f, x, y, z) => {
    const cx = Math.floor(x), cy = Math.floor(z);
    if (cx < 0 || cy < 0 || cx >= w.W || cy >= w.H) return 'fuera';
    const i = cy * w.W + cx, tt = w.grid[f][i];
    if (tt === WALL) return y > -0.3 && y < cellH(f, i) ? 'muro' : '';
    if (tt === VOID) return '';
    if (y < -0.02) return 'suelo';
    if (f === 1 && y > (w.ceilH[f][i] || 54) / 16 + 0.02) return 'techo';
    if (tt === DOOR && y < cellH(f, i) && w.doorBlocksCircle(f, cx, cy, x, z, 0)) return 'puerta';
    if (w.pk) for (const ft of w.pk.near(f, x, z, x, z)) {
      if (x < ft.x0 || x > ft.x1 || z < ft.y0 || z > ft.y1) continue;
      if (ft.k === 'crawl') {   // losa de un paso bajo (de h a top) y sus pilares
        if (y > ft.h + 0.02 && y < (ft.top || ft.h + 0.4) - 0.02) return 'parkour';
        for (const q of ft.piers || []) if (x > q.x0 && x < q.x1 && z > q.y0 && z < q.y1 && y < (ft.top || 2) - 0.02) return 'parkour';
        continue;
      }
      const lo = ft.under || 0;
      if (y > lo + 0.02 && y < ft.h - 0.02) return 'parkour';
    }
    return '';
  };
  const NDC = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]];
  const tmp = V();
  // Plano cercano: ¿cuántas muestras dentro de un sólido y de qué?
  window.__nearHits = (f) => {
    R.camera.updateMatrixWorld(); R.camera.updateProjectionMatrix();
    const hits = [];
    for (const [a, b] of NDC) {
      tmp.set(a, b, -1).unproject(R.camera);
      const s = window.__solid(f, tmp.x, tmp.y, tmp.z);
      if (s) hits.push(s);
    }
    return hits;
  };
  // tramo seguimiento → cámara: ¿cruza un sólido? (cada 4 cm)
  window.__segHit = (f, ox, oy, oz) => {
    const c = R.camera.position, L = Math.hypot(c.x - ox, c.y - oy, c.z - oz), n = Math.max(2, Math.ceil(L / 0.04));
    for (let k = 1; k < n; k++) { const u = k / n; const s = window.__solid(f, ox + (c.x - ox) * u, oy + (c.y - oy) * u, oz + (c.z - oz) * u); if (s && s !== 'parkour') return s; }
    return '';
  };
  window.__place = (s, f = 0) => {
    const p = g.player; p.floor = f; p.x = s.x; p.y = s.y; p.dir = s.dir; p.body = s.dir; p._dirSeen = s.dir; p.pitch = s.pitch || 0; p.z = 0; p.vz = 0; p.fall = null; p.fallY = 0; p.crouch = false; p.stance = false; p.moving = false;
    if (p.mv) { p.mv.st = 'ground'; p.mv.act = null; }
    R.setCameraMode('third'); R.orbit = 0; R._orbitA = 0; R._camZ = null;
  };
  window.__frame = () => { g.state = 'play'; R.render(g); };
  // registro de un fotograma
  window.__probe = (acc) => {
    const p = g.player, f = p.floor, c = R.camera.position;
    const nh = window.__nearHits(f);
    const oy = Math.min(1.2 + (p.z || 0), 99);
    const seg = window.__segHit(f, p.x, oy, p.y);
    const hd = Math.hypot(c.x - p.x, c.z - p.y), vy = c.y - ((p.z || 0) + 0.9);
    const inBody = R.charGroup.visible && hd < 0.3 && vy > -0.9 && vy < 0.9;
    let unloaded = false;
    if (R.stream && R.stream.cells?.length) {
      for (const [dx, dz] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) if (!R.stream.isLoadedAt(f, c.x + dx, c.z + dz)) unloaded = true;
    }
    acc.frames++;
    if (nh.length) { acc.near++; for (const k of nh) acc.kinds[k] = (acc.kinds[k] || 0) + 1; if (!acc.first) acc.first = { x: p.x, y: p.y, dir: p.dir, pitch: p.pitch, f, cam: [c.x, c.y, c.z].map((v) => +v.toFixed(3)), q: R.camera.quaternion.toArray(), near: R.camera.near, fov: R.camera.fov, hits: nh, t: acc.frames }; }
    if (seg) { acc.seg++; acc.kinds['tras-' + seg] = (acc.kinds['tras-' + seg] || 0) + 1; }
    if (inBody) acc.body++;
    if (unloaded) acc.unloaded++;
  };
  window.__acc = () => ({ frames: 0, near: 0, seg: 0, body: 0, unloaded: 0, kinds: {}, first: null });
  const free = (f, x, y, r = 0.34) => !w.circleBlocked(f, x, y, r);
  window.__free = free;
  // casillas libres pegadas a un muro (el cuerpo a 0,35 de la cara)
  window.__wallSpots = (f, n, rect, seed = 1) => {
    let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const out = [], X0 = rect ? rect.x0 : 2, Y0 = rect ? rect.y0 : 2, X1 = rect ? rect.x1 : w.W - 2, Y1 = rect ? rect.y1 : w.H - 2;
    for (let k = 0; k < 40000 && out.length < n; k++) {
      const cx = X0 + Math.floor(rnd() * (X1 - X0)), cy = Y0 + Math.floor(rnd() * (Y1 - Y0));
      if (w.grid[f][cy * w.W + cx] !== 0) continue;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => w.grid[f][(cy + dy) * w.W + cx + dx] === WALL);
      if (!dirs.length) continue;
      const [dx, dy] = dirs[0];
      const x = cx + 0.5 + dx * 0.15, y = cy + 0.5 + dy * 0.15;
      if (!free(f, x, y)) continue;
      // tipo: esquina interior (dos muros en L) o muro recto
      const corner = dirs.length >= 2 && dirs.some(([a, b]) => a * dx + b * dy === 0);
      out.push({ x, y, wx: dx, wy: dy, corner, f });
    }
    return out;
  };
  // esquinas exteriores (punta de un muro: la diagonal es muro, los lados no)
  window.__outerCorners = (f, n, rect, seed = 7) => {
    let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const out = [], X0 = rect ? rect.x0 : 2, Y0 = rect ? rect.y0 : 2, X1 = rect ? rect.x1 : w.W - 2, Y1 = rect ? rect.y1 : w.H - 2;
    const G = (x, y) => w.grid[f][y * w.W + x];
    for (let k = 0; k < 60000 && out.length < n; k++) {
      const cx = X0 + Math.floor(rnd() * (X1 - X0)), cy = Y0 + Math.floor(rnd() * (Y1 - Y0));
      if (G(cx, cy) !== 0) continue;
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (G(cx + dx, cy + dy) === WALL && G(cx + dx, cy) === 0 && G(cx, cy + dy) === 0) {
          const x = cx + 0.5 + dx * 0.2, y = cy + 0.5 + dy * 0.2;
          if (free(f, x, y)) { out.push({ x, y, wx: dx, wy: dy, f }); break; }
        }
      }
    }
    return out;
  };
  window.__doors = (n) => (w.doors || []).slice(0, n).map((d) => {
    const cx = d.x + 3, cy = d.y + 3; // centro de la puerta (DIL=6)
    // un punto libre a 1,3 u del centro, a un lado del paso
    for (const [dx, dy] of d.axis === 'v' ? [[0, 1.3], [0, -1.3]] : [[1.3, 0], [-1.3, 0]]) if (free(0, cx + dx, cy + dy)) return { x: cx + dx, y: cy + dy, wx: -Math.sign(dx), wy: -Math.sign(dy), door: d, f: 0 };
    return null;
  }).filter(Boolean);
  // mover con colisión (como el jugador: desliza)
  window.__move = (vx, vy) => {
    const p = g.player, f = p.floor;
    if (free(f, p.x + vx, p.y)) p.x += vx;
    if (free(f, p.x, p.y + vy)) p.y += vy;
  };
  // esquinas interiores (dos muros en L)
  window.__innerCorners = (f, n, rect, seed = 13) => {
    let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const out = [], X0 = rect ? rect.x0 : 2, Y0 = rect ? rect.y0 : 2, X1 = rect ? rect.x1 : w.W - 2, Y1 = rect ? rect.y1 : w.H - 2;
    const G = (x, y) => w.grid[f][y * w.W + x];
    for (let k = 0; k < 80000 && out.length < n; k++) {
      const cx = X0 + Math.floor(rnd() * (X1 - X0)), cy = Y0 + Math.floor(rnd() * (Y1 - Y0));
      if (G(cx, cy) !== 0) continue;
      for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        if (G(cx + dx, cy) === WALL && G(cx, cy + dy) === WALL) {
          const x = cx + 0.5 + dx * 0.15, y = cy + 0.5 + dy * 0.15;
          if (free(f, x, y)) { out.push({ x, y, wx: dx, wy: 0, corner: true, f }); break; }
        }
      }
    }
    return out;
  };
});
await install();
await page.evaluate(() => window.__harness());

/** Ejecuta un guion en la página: devuelve el acumulado. */
const run = (fnSrc, arg) => page.evaluate((src, a) => {
  const g = window.__maze.game, R = g.renderer, p = g.player;
  const acc = window.__acc();
  // eslint-disable-next-line no-new-func
  const fn = new Function('g', 'R', 'p', 'acc', 'a', src);
  fn(g, R, p, acc, a);
  return acc;
}, fnSrc, arg);

const SUM = {};
const add = (k, a) => {
  const s = SUM[k] || (SUM[k] = { frames: 0, near: 0, seg: 0, body: 0, unloaded: 0, kinds: {}, firsts: [] });
  s.frames += a.frames; s.near += a.near; s.seg += a.seg; s.body += a.body; s.unloaded += a.unloaded;
  for (const [kk, v] of Object.entries(a.kinds)) s.kinds[kk] = (s.kinds[kk] || 0) + v;
  if (a.first && s.firsts.length < 6) s.firsts.push(a.first);
};

// ---- guiones (cuerpo de función: g, R, p, acc, a) ----
// 1. pegado al muro, giro de 360° rápido con cabeceo (dt normal o caída de fotogramas)
const HUG360 = `
  const s = a.s, dt = a.dt || 1/30; window.__fdt = dt;
  const d0 = Math.atan2(-s.wy, -s.wx);
  window.__place({ x: s.x, y: s.y, dir: d0 }, s.f);
  if (a.orbit) { R.orbit = a.orbit; }
  if (a.crouch) p.crouch = true;
  if (a.stance) p.stance = true;
  for (let i = 0; i < 20; i++) window.__frame();
  const N = Math.round((a.secs || 2) / dt);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    p.dir = d0 + (a.turns || 1) * Math.PI * 2 * u * (a.sign || 1); p.body = p.dir;
    p.pitch = (a.pitch ?? 0.55) * Math.sin(u * Math.PI * 4);
    if (a.jump) { const ph = (u * 3) % 1; p.z = 4 * 0.9 * ph * (1 - ph); p.mv.st = ph < 0.97 ? 'air' : 'ground'; }
    window.__frame(); window.__probe(acc);
  }
  p.z = 0; if (p.mv) p.mv.st = 'ground'; window.__fdt = 1/30;`;
// 2. retroceder contra un muro / correr contra un muro (con colisión)
const PUSH = `
  const s = a.s, dt = a.dt || 1/30; window.__fdt = dt;
  const into = Math.atan2(s.wy, s.wx);
  // empezar a 2,5 u del muro
  window.__place({ x: s.x - s.wx * 2.5, y: s.y - s.wy * 2.5, dir: a.back ? into + Math.PI : into }, s.f);
  if (!window.__free(s.f, p.x, p.y)) { p.x = s.x; p.y = s.y; }
  for (let i = 0; i < 20; i++) window.__frame();
  const sp = a.speed || 6.5;
  for (let i = 0; i < Math.round(2.4 / dt); i++) {
    p.moving = true; p.running = sp > 4; p.sprinting = sp > 6; p.speedNow = sp;
    window.__move(Math.cos(into) * sp * dt, Math.sin(into) * sp * dt);
    // al final, mirar alrededor pegado al muro
    if (i > 1.4 / dt) { p.dir += (a.back ? -1 : 1) * 5 * dt; p.body = p.dir; }
    window.__frame(); window.__probe(acc);
  }
  p.moving = p.running = p.sprinting = false; window.__fdt = 1/30;`;
// 3. combate en pasillo estrecho: un rival delante, en guardia, girando
const FIGHT = `
  const s = a.s, dt = 1/30; window.__fdt = dt;
  const d0 = Math.atan2(-s.wy, -s.wx) + Math.PI / 2;
  window.__place({ x: s.x, y: s.y, dir: d0 }, s.f);
  const gr = g.grievers.find((o) => !o.dead) ; let saved = null;
  if (gr) { saved = [gr.x, gr.y, gr.floor, gr.state]; gr.x = s.x + Math.cos(d0) * 2.4; gr.y = s.y + Math.sin(d0) * 2.4; gr.floor = s.f; gr.state = 2; gr.parked = false; }
  p.stance = true;
  R._ctxC = null;
  for (let i = 0; i < 20; i++) window.__frame();
  for (let i = 0; i < 90; i++) {
    p.dir = d0 + Math.sin(i / 90 * Math.PI * 4) * 1.6; p.body = p.dir;
    if (gr) { gr.x = p.x + Math.cos(p.dir + 0.6) * 2.2; gr.y = p.y + Math.sin(p.dir + 0.6) * 2.2; }
    window.__frame(); window.__probe(acc);
  }
  if (gr && saved) { [gr.x, gr.y, gr.floor, gr.state] = saved; gr.x += 5000; }
  p.stance = false;`;
// 4. arco tensado pegado al muro (cámara al hombro, otro camino del código)
const BOW = `
  const s = a.s, dt = 1/30; window.__fdt = dt;
  const d0 = Math.atan2(-s.wy, -s.wx);
  window.__place({ x: s.x, y: s.y, dir: d0 }, s.f);
  const w0 = p.weapon; p.weapon = 'bow'; p.draw = 1;
  for (let i = 0; i < 20; i++) window.__frame();
  for (let i = 0; i < 90; i++) { p.dir = d0 + Math.PI * 2 * i / 90; p.pitch = 0.7 * Math.sin(i / 90 * Math.PI * 4); p.draw = 1; window.__frame(); window.__probe(acc); }
  p.weapon = w0; p.draw = 0;`;

const vp = [
  { name: '960×444 (19,5:9 horizontal)', w: 960, h: 444 },
  { name: '844×390 (iPhone horizontal)', w: 844, h: 390 },
  { name: '800×600 (4:3 tableta)', w: 800, h: 600 },
  { name: '390×844 (vertical)', w: 390, h: 844 },
];

// ------------------------------------------------------------------ escenarios
const nS = QUICK ? 6 : 14;
const spotsR1 = await page.evaluate((n) => window.__wallSpots(0, n, null, 11), nS);
const corners = await page.evaluate((n) => window.__outerCorners(0, n, null, 5), Math.round(nS / 2));
const doors = await page.evaluate((n) => window.__doors(n), QUICK ? 3 : 6);
const inner = await page.evaluate((n) => window.__innerCorners(0, n, null, 13), Math.round(nS / 2));
console.log(`Sitios: ${spotsR1.length} junto a muros (${inner.length} esquinas interiores), ${corners.length} esquinas exteriores, ${doors.length} puertas`);

const scen = [];
for (const s of spotsR1) scen.push(['Pegado al muro · 360° rápido', HUG360, { s }]);
for (const s of corners) scen.push(['Esquina exterior · 360° rápido', HUG360, { s, turns: 2, secs: 2 }]);
for (const s of inner) scen.push(['Esquina interior · 360° rápido', HUG360, { s, turns: 2, secs: 2, pitch: 0.8 }]);
for (const s of spotsR1.slice(0, 6)) scen.push(['Saltar girando junto al muro', HUG360, { s, jump: true, turns: 1.5, secs: 2.4 }]);
for (const s of spotsR1.slice(0, 6)) scen.push(['Caída de fotogramas (5 fps) girando', HUG360, { s, dt: 0.2, turns: 1, secs: 2 }]);
for (const s of spotsR1.slice(0, 4)) for (const orbit of [1, 2, 3]) scen.push(['Órbita lateral/frontal pegado al muro', HUG360, { s, orbit, secs: 1.5 }]);
for (const s of spotsR1.slice(0, 6)) scen.push(['Retroceder contra el muro', PUSH, { s, back: true, speed: 2.5 }]);
for (const s of spotsR1.slice(0, 6)) scen.push(['Correr contra el muro', PUSH, { s, speed: 7 }]);
for (const s of spotsR1.slice(0, 6)) scen.push(['Combate en pasillo estrecho', FIGHT, { s }]);
for (const s of spotsR1.slice(0, 4)) scen.push(['Arco tensado pegado al muro', BOW, { s }]);
for (const s of doors) scen.push(['Agachado junto a una puerta', HUG360, { s, crouch: true, secs: 2 }]);

{ let k = 0; const t0 = Date.now();
  for (const [name, src, arg] of scen) { add(name, await run(src, arg)); if (++k % 10 === 0) console.log(`  … ${k}/${scen.length} guiones (${((Date.now() - t0) / 1000).toFixed(0)} s)`); } }

// expansión: sectores (superficie y subsuelo), con su carga dinámica
const sectors = await page.evaluate(() => (window.__maze.game.world.sectors || []).filter((s) => s.region !== 'r01').map((s) => ({ id: s.id, f: s.floor, rect: { x0: s.rect.x0 + 2, y0: s.rect.y0 + 2, x1: s.rect.x0 + s.rect.w - 2, y1: s.rect.y0 + s.rect.h - 2 } })));
console.log(`Sectores de la expansión: ${sectors.length}`);
for (const sc of sectors.slice(0, QUICK ? 4 : 99)) {
  const spots = await page.evaluate((sc, n) => window.__wallSpots(sc.f, n, sc.rect, 3), sc, QUICK ? 2 : 4);
  for (const s of spots) {
    // llegar: cargar lo de alrededor antes de medir
    await page.evaluate((s) => { const g = window.__maze.game; window.__place({ x: s.x, y: s.y, dir: 0 }, s.f); for (let i = 0; i < 30; i++) window.__frame(); }, s);
    add(s.f === 1 ? 'Expansión · subsuelo · 360°' : 'Expansión · superficie · 360°', await run(HUG360, { s, turns: 1.5, secs: 2 }));
    add(s.f === 1 ? 'Expansión · subsuelo · correr contra muro' : 'Expansión · superficie · correr contra muro', await run(PUSH, { s, speed: 7 }));
  }
}

// EXP-01B: escaleras, plantas altas y balcones (src/vertical.js): subir
// girando la cámara y, arriba, 360° pegado al muro con cabeceo
{
  const CLIMB = `
    const st = a.st, dt = 1/30; window.__fdt = dt;
    const [[x0, y0], [x1, y1]] = st.path, L = g.world.pk;
    const d0 = Math.atan2(y1 - y0, x1 - x0);
    window.__place({ x: x0, y: y0, dir: d0 }, st.f);
    for (let i = 0; i < 20; i++) window.__frame();
    const N = 150;
    for (let i = 0; i <= N; i++) {
      const u = i / N; p.x = x0 + (x1 - x0) * u; p.y = y0 + (y1 - y0) * u;
      p.z = L.groundAt(st.f, p.x, p.y, (p.z || 0) + 0.02);
      p.dir = d0 + Math.sin(u * Math.PI * 2) * 2.4; p.body = p.dir; p.pitch = 0.5 * Math.sin(u * Math.PI * 6);
      p.moving = true; window.__frame(); window.__probe(acc);
    }
    // arriba: pegado al muro del fondo, vuelta completa mirando arriba y abajo
    for (let i = 0; i < 90; i++) { p.dir = d0 + Math.PI * 2 * i / 90; p.body = p.dir; p.pitch = 0.8 * Math.sin(i / 90 * Math.PI * 4); window.__frame(); window.__probe(acc); }
    p.moving = false; p.z = 0; p.pitch = 0;`;
  const vs = await page.evaluate((n) => {
    const V = window.__maze.game.world.vertical; if (!V) return [];
    const casas = V.stairs.filter((s) => s.kind === 'casa'), esc = V.stairs.filter((s) => s.kind !== 'casa');
    return [...casas.slice(0, n), ...esc.slice(0, n)].map((s) => ({ path: s.path, f: s.f, kind: s.kind }));
  }, QUICK ? 2 : 6);
  console.log(`Escaleras y balcones: ${vs.length}`);
  for (const st of vs) {
    await page.evaluate((st) => { window.__place({ x: st.path[0][0], y: st.path[0][1], dir: 0 }, st.f); for (let i = 0; i < 30; i++) window.__frame(); }, st);
    add(st.kind === 'casa' ? 'Escalera y planta alta (Distrito)' : 'Escalinata y balcón (R3)', await run(CLIMB, { st }));
  }
}

// subsuelo de la Región 1 (techos bajos)
{
  const spots = await page.evaluate((n) => window.__wallSpots(1, n, null, 9), QUICK ? 4 : 10);
  for (const s of spots) {
    add('Subsuelo · 360° con cabeceo', await run(HUG360, { s, pitch: 0.9 }));
    add('Subsuelo · saltar girando', await run(HUG360, { s, jump: true, turns: 1, secs: 1.5 }));
  }
}

// carga lenta: se suelta todo lo construido, presupuesto de construcción
// mínimo y carrera a 8 m/s por la expansión, cruzando bloques y sectores
{
  const SLOW = `
    const w = g.world, dt = 1/30; window.__fdt = dt;
    const s = a.s; window.__place({ x: s.x, y: s.y, dir: a.dir }, s.f);
    const prof = R.profile, keep = prof.streamMs; prof.streamMs = 0.2;
    R.stream?.clear();
    let dir = a.dir;
    for (let i = 0; i < 240; i++) {
      const vx = Math.cos(dir) * 8 * dt, vy = Math.sin(dir) * 8 * dt;
      const x0 = p.x, y0 = p.y; window.__move(vx, vy);
      if (Math.hypot(p.x - x0, p.y - y0) < 0.05) dir += Math.PI / 2 * (i % 2 ? 1 : -1);
      p.dir += (dir - p.dir) * 0.3; p.body = p.dir; p.moving = true; p.sprinting = true; p.speedNow = 8;
      window.__frame(); window.__probe(acc);
    }
    prof.streamMs = keep; p.moving = p.sprinting = false;`;
  const starts = await page.evaluate((n) => {
    const w = window.__maze.game.world, out = [];
    for (const sc of (w.sectors || []).filter((s) => s.region !== 'r01' && s.floor === 0).slice(0, n)) {
      const r = sc.rect;
      const L = window.__wallSpots(0, 1, { x0: r.x0 + 4, y0: r.y0 + 4, x1: r.x0 + r.w - 4, y1: r.y0 + r.h - 4 }, 21);
      if (L[0]) out.push({ s: L[0], dir: Math.atan2(-L[0].wy, -L[0].wx) });
    }
    return out;
  }, QUICK ? 2 : 5);
  for (const st of starts) add('Carga lenta cruzando bloques (8 m/s)', await run(SLOW, st));
}

// cargar una partida guardada junto a un muro (cámara de cara al muro): se
// mide desde el PRIMER fotograma que dibuja el juego al continuar
{
  const s = spotsR1[0];
  await page.evaluate((s) => {
    const g = window.__maze.game;
    window.__place({ x: s.x, y: s.y, dir: Math.atan2(-s.wy, -s.wx) }, s.f);
    g.state = 'play'; g.saveNow();
  }, s);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__maze && window.__maze.game && window.__maze.game.renderer, { timeout: 60000 });
  await install();
  // muestreo en cada animationFrame mientras se juega (sin pausar: el bucle real)
  await page.evaluate(() => {
    const g = window.__maze.game;
    window.__saveAcc = window.__acc();
    const tick = () => { try { if (g.state === 'play' && g.player && g.world && window.__saveAcc.frames < 90) window.__probe(window.__saveAcc); } catch (e) { window.__saveErr = String(e); } if (window.__saveAcc.frames < 90) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.evaluate(() => document.getElementById('btnContinue')?.click());
  await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => window.__saveAcc.frames >= 90, { timeout: 120000 }).catch(() => {});
  const sa = await page.evaluate(() => ({ ...window.__saveAcc, err: window.__saveErr || null }));
  if (sa.err) console.log('   error al medir:', sa.err);
  add('Cargar partida pegado al muro', sa);
  t('Continuar la partida guardada junto al muro: se juega y se mide', sa.frames >= 60, `${sa.frames} fotogramas`);
  await page.evaluate(() => window.__harness());
}

// relaciones de aspecto (pegado al muro, 360°)
for (const v of vp) {
  await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: 1 });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await wait(300);
  await page.evaluate(() => window.__lowres(true));
  for (const s of spotsR1.slice(0, QUICK ? 3 : 6)) add('Aspecto ' + v.name, await run(HUG360, { s, turns: 1, secs: 1.5 }));
}
await page.setViewport({ width: 960, height: 444, deviceScaleFactor: 1 });
await page.evaluate(() => window.dispatchEvent(new Event('resize')));

// ------------------------------------------------------------------ informe
let totF = 0, totN = 0, totS = 0, totB = 0, totU = 0;
console.log('\nEscenario | fotogramas | plano cercano en sólido | cámara tras sólido | dentro del cuerpo | sin cargar | tipos');
for (const [k, s] of Object.entries(SUM)) {
  totF += s.frames; totN += s.near; totS += s.seg; totB += s.body; totU += s.unloaded;
  console.log(`${k} | ${s.frames} | ${s.near} (${(100 * s.near / s.frames).toFixed(1)} %) | ${s.seg} | ${s.body} | ${s.unloaded} | ${JSON.stringify(s.kinds)}`);
}
console.log(`TOTAL | ${totF} | ${totN} (${(100 * totN / totF).toFixed(2)} %) | ${totS} | ${totB} | ${totU}`);

// capturas de los peores casos (se reproduce el estado del primer fallo y se renderiza)
if (SHOTS) {
  let k = 0;
  for (const [name, s] of Object.entries(SUM)) {
    for (const fz of s.firsts.slice(0, 2)) {
      // se repite el guion hasta el fotograma del fallo: más simple, se recoloca
      // y se avanzan unos fotogramas con el mismo rumbo
      await page.evaluate((fz) => {
        const g = window.__maze.game, R = g.renderer, p = g.player;
        window.__lowres(false);
        window.__fdt = 1 / 30;
        window.__place({ x: fz.x, y: fz.y, dir: fz.dir, pitch: fz.pitch }, fz.f);
        for (let i = 0; i < 25; i++) window.__frame();
        R.camera.position.set(...fz.cam);   // la pose exacta del fallo
        if (fz.q) R.camera.quaternion.fromArray(fz.q);
        if (fz.fov) { R.camera.fov = fz.fov; R.camera.near = fz.near; R.camera.updateProjectionMatrix(); }
        R.camera.updateMatrixWorld();
        R.renderer.render(R.scene, R.camera);
      }, fz);
      await wait(120);
      const file = `${OUT}/fallo_${String(++k).padStart(2, '0')}_${name.replace(/[^a-z0-9]+/gi, '_').slice(0, 40)}.jpg`;
      await page.screenshot({ path: file, type: 'jpeg', quality: 78 });
    }
  }
  console.log(`Capturas: ${k} en ${OUT}`);
}
fs.mkdirSync('_tmp', { recursive: true });
const TAG = (ARGS.find((a) => a.startsWith('--tag=')) || '--tag=').slice(6);
fs.writeFileSync(`_tmp/camwall${TAG ? '_' + TAG : ''}.json`, JSON.stringify({ when: new Date().toISOString(), SUM }, null, 1));

t('Plano cercano nunca dentro de un sólido', totN === 0, `${totN} de ${totF} fotogramas`);
t('Cámara nunca detrás de un sólido', totS === 0, `${totS} de ${totF}`);
t('Cámara nunca dentro del cuerpo visible', totB === 0, `${totB} de ${totF}`);
t('Sin bloques sin construir junto a la cámara', totU === 0, `${totU} de ${totF}`);
t('Sin errores de JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} FALLOS` : '\nTODO EN VERDE');
process.exit(fails ? 1 : 0);
