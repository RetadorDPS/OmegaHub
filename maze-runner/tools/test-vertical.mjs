/* EXP-01B §5/§6 · Escaleras, plantas altas y balcones de la R3 (src/vertical.js).
   Node (10 semillas) + navegador (física real del jugador y capturas).
   Uso: node tools/test-vertical.mjs   (servidor en :8010, o PORT=…) */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { World, T } from '../src/world.js';
import { walkStair, VERT } from '../src/vertical.js';
import { MOVE, PK } from '../src/parkour.js';

let okN = 0, bad = 0;
const ok = (c, name, extra = '') => { console.log(`${c ? '✅' : '❌'} ${name}${extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`); if (c) okN++; else bad++; };
const DIL = 6;
const SEEDS = [42, 7, 1234, 99, 5, 2026, 31337, 8, 555, 20261221];

const sig = (w) => JSON.stringify({
  feats: w.pk.feats.length, sites: w.pk.sites.length, caches: w.pk.caches.length, looks: w.pk.lookouts.length,
});
const noSt = (o) => JSON.stringify(o, (k, v) => (k === "_st" ? undefined : v));
const prefixSame = (a, b, n) => { for (let i = 0; i < n; i++) if (noSt(a[i]) !== noSt(b[i])) return i; return -1; };

let houses = 0, housesOk = 0, balc = 0, stairs = 0, walksOk = 0, steps = 0;
const fails = { walk: [], cells: [], overlap: [], busy: [], moved: [], door: [], height: [], reach: [] };
const perSeed = [];
for (const seed of SEEDS) {
  World.noVertical = true; const w0 = new World(seed);
  World.noVertical = false; const w = new World(seed); const w2 = new World(seed);
  const V = w.vertical, L = w.pk;
  perSeed.push({ seed, ...V.stats, balconyRejects: undefined });
  houses += V.stats.houses2; housesOk += V.stats.housesOk; balc += V.stats.balconies; stairs += V.stats.stairs; steps += V.stats.steps;
  // determinista
  if (JSON.stringify(V) !== JSON.stringify(w2.vertical)) fails.moved.push(`${seed}: no determinista`);
  // nada de lo anterior se mueve
  const n0 = w0.pk.feats.length;
  const d1 = prefixSame(w0.pk.feats, L.feats, n0); if (d1 >= 0) fails.moved.push(`${seed}: rasgo ${d1}`);
  const d2 = prefixSame(w0.pk.sites, L.sites, w0.pk.sites.length); if (d2 >= 0) fails.moved.push(`${seed}: sitio ${d2}`);
  const d3 = prefixSame(w0.pk.caches, L.caches, w0.pk.caches.length); if (d3 >= 0) fails.moved.push(`${seed}: cofre ${d3}`);
  for (const k of ['vestido', 'refugios', 'pop', 'hollows']) {
    const enc = (o) => JSON.stringify(o, (kk, v) => (kk === 'w' || kk === 'world' ? undefined : v instanceof Set || v instanceof Map ? [...v] : ArrayBuffer.isView(v) ? Array.from(v.subarray?.(0, 4000) || []) : v));
    const a = enc(w0[k]), b = enc(w[k]);
    if (a !== b) fails.moved.push(`${seed}: ${k}`);
  }
  let gd = 0; for (let f = 0; f < w.grid.length; f++) for (let i = 0; i < w.grid[f].length; i++) if (w.grid[f][i] !== w0.grid[f][i]) gd++;
  if (gd) fails.moved.push(`${seed}: rejilla ${gd}`);
  // cada escalera se sube andando hasta arriba
  for (const st of V.stairs) {
    const r = walkStair(L, st.f, st);
    if (r.ok) walksOk++; else fails.walk.push(`${seed} ${st.id} ${JSON.stringify(r)}`);
  }
  // los rasgos nuevos: suelo del sector, sin pisar otros, altura y peldaños
  const mine = L.feats.slice(n0);
  const busy = [...(w.pois || []), ...(w.ex?.pois || [])].map((q) => [q.floor || 0, q.x, q.y])
    .concat((w.refugios?.list || []).map((q) => [q.floor || 0, q.x, q.y]))
    .concat((w.vestido?.habitantes || []).map((q) => [q.floor || 0, q.x, q.y]))
    .concat([...(w.vestido?.pois || []), ...(w.vestido?.hazards || [])].map((q) => [q.floor || 0, q.x, q.y]))
    .concat(w.pop ? [...w.pop.lairs, ...w.pop.stashes].map((q) => [q.floor || 0, q.x, q.y]) : [])
    .concat(Object.values(w.xspawns || {}).flat().map((q) => [q.floor || 0, q.x, q.y]));
  // las criaturas de la expansión siguen en suelo libre (lo mismo que exige test-sectors)
  for (const s of w.sectors) for (const sp of w.xspawns?.[s.id] || []) if (w.circleBlocked(sp.floor, sp.x, sp.y, 0.7)) fails.busy.push(`${seed} criatura ${sp.id} bloqueada`);
  // las criaturas siguen apareciendo en suelo libre (lo mismo que exige test-species)
  if (w.pop) for (const s of w.pop.allSpawns()) if (w.circleBlocked(s.floor, s.x, s.y, 0.4)) fails.busy.push(`${seed} aparición ${s.id} bloqueada`);
  for (const ft of mine) {
    if (ft.h > 4.6 || ft.h <= 0) fails.height.push(`${seed} ${ft.id} h=${ft.h}`);
    for (let y = Math.floor(ft.y0); y < Math.ceil(ft.y1); y++) for (let x = Math.floor(ft.x0); x < Math.ceil(ft.x1); x++) {
      const i = y * w.W + x;
      if (w.grid[ft.f][i] !== T.FLOOR || w.ex?.mask?.[ft.f]?.[i] || w.hollows?.at?.(ft.f, x + 0.5, y + 0.5)) { fails.cells.push(`${seed} ${ft.id} (${x},${y})`); break; }
    }
    for (const o of L.near(ft.f, ft.x0, ft.y0, ft.x1, ft.y1)) {
      if (o.site === ft.site) continue;
      if (o.x0 < ft.x1 && o.x1 > ft.x0 && o.y0 < ft.y1 && o.y1 > ft.y0) fails.overlap.push(`${seed} ${ft.id}×${o.id}`);
    }
    for (const [bf, bx, by] of busy) if (bf === ft.f && bx > ft.x0 - 0.3 && bx < ft.x1 + 0.3 && by > ft.y0 - 0.3 && by < ft.y1 + 0.3) fails.busy.push(`${seed} ${ft.id}`);
  }
  // peldaños de 0,4 u exactos y la plataforma justo encima del último
  for (const site of new Set(mine.map((f) => f.site))) {
    const fs = mine.filter((f) => f.site === site), st = fs.filter((f) => f.k === PK.LOW).map((f) => f.h).sort((a, b) => a - b), pl = fs.find((f) => f.k === PK.PLAT);
    const rises = st.map((h, i) => +(h - (i ? st[i - 1] : 0)).toFixed(3));
    if (rises.some((r) => r > MOVE.step) || !pl || +(pl.h - st[st.length - 1]).toFixed(3) > MOVE.step) fails.height.push(`${seed} sitio ${site} ${rises}`);
  }
  // las puertas de las casas quedan libres
  for (const h of V.houses.filter((o) => o.ok)) {
    const [dx, dy] = h.door;
    for (const id of h.feats) { const ft = L.feats[id]; const d = Math.hypot(dx - Math.max(ft.x0, Math.min(ft.x1, dx)), dy - Math.max(ft.y0, Math.min(ft.y1, dy))); if (d < 3) fails.door.push(`${seed} ${h.id}`); }
  }
  // no deja ninguna calle sin paso: lo que se alcanzaba andando por el suelo
  // en cada sector se sigue alcanzando (salvo las casillas bajo las plataformas)
  for (const s of w.sectors.filter((o) => /^r03\./.test(o.id) && (o.floor || 0) === 0)) {
    const f = 0, R = s.rect, W = w.W;
    const plats = mine.filter((ft) => ft.k === PK.PLAT && ft.f === f && ft.x1 > R.x0 && ft.x0 < R.x0 + R.w && ft.y1 > R.y0 && ft.y0 < R.y0 + R.h);
    if (!plats.length) continue;
    const under = (x, y) => plats.some((ft) => x + 0.5 > ft.x0 && x + 0.5 < ft.x1 && y + 0.5 > ft.y0 && y + 0.5 < ft.y1);
    const reach = (withPlat) => {
      const seen = new Uint8Array(W * w.H); let start = -1;
      for (let y = R.y0; y < R.y0 + R.h && start < 0; y++) for (let x = R.x0; x < R.x0 + R.w; x++) { const i = y * W + x; if (w.grid[f][i] === T.FLOOR && w.region[f][i] === s.n && !under(x, y)) { start = i; break; } }
      const q = [start]; seen[start] = 1; let n = 0;
      while (q.length) { const i = q.pop(); n++; const x = i % W, y = (i / W) | 0;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ax, ny = y + ay; if (nx < R.x0 || ny < R.y0 || nx >= R.x0 + R.w || ny >= R.y0 + R.h) continue; const j = ny * W + nx;
          if (seen[j] || w.grid[f][j] !== T.FLOOR || w.region[f][j] !== s.n) continue; if (withPlat && under(nx, ny)) continue; seen[j] = 1; q.push(j); } }
      return { n, seen };
    };
    const a = reach(false), b = reach(true);
    let lost = 0; for (let i = 0; i < a.seen.length; i++) if (a.seen[i] && !b.seen[i] && !under(i % W, (i / W) | 0)) lost++;
    if (lost) fails.reach.push(`${seed} ${s.id}: ${lost} casillas aisladas`);
  }
}
ok(housesOk >= houses * 0.55, 'casas de dos plantas del Distrito con escalera y planta alta', `${housesOk} de ${houses} en ${SEEDS.length} semillas`);
ok(balc >= SEEDS.length * 3, 'escalinatas con balcón o adarve (Colosos, Murallas, Galerías)', `${balc} en ${SEEDS.length} semillas`);
ok(walksOk === stairs && stairs > 0, `todas las escaleras se suben andando (peldaños de ${VERT.rise} u ≤ ${MOVE.step}) hasta arriba`, fails.walk.length ? fails.walk.slice(0, 3) : `${walksOk}/${stairs}, ${steps} peldaños`);
ok(!fails.height.length, 'alturas: plataforma ≤ 4,6 u y ningún peldaño mayor que un paso', fails.height.slice(0, 3));
ok(!fails.cells.length, 'todo sobre suelo de la R3: ni muros, ni salas secretas, ni espacios interiores', fails.cells.slice(0, 3));
ok(!fails.overlap.length, 'no se monta sobre otros rasgos de parkour', fails.overlap.slice(0, 3));
ok(!fails.busy.length, 'no tapa refugios, vestido, trampas, puestos de habitantes, recursos ni criaturas (apariciones, guaridas, alijos)', fails.busy.slice(0, 3));
ok(!fails.door.length, 'la puerta de cada casa queda libre (≥ 3 u)', fails.door.slice(0, 3));
ok(!fails.reach.length, 'no deja ninguna calle sin paso (lo alcanzable por el suelo sigue alcanzable)', fails.reach.slice(0, 3));
ok(!fails.moved.length, 'nada de lo anterior se mueve (rejilla, parkour, cofres, vestido, refugios, población, espacios) y es determinista', fails.moved.slice(0, 4));
console.log(perSeed.map((o) => `${o.seed}: casas ${o.housesOk}/${o.houses2}, balcones ${o.balconies}`).join(' · '));

/* ---------------------------------------------------------- navegador */
const PORT = process.env.PORT || 8010;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
await page.setViewport({ width: 1100, height: 560, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
await page.goto(`http://localhost:${PORT}/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 60000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Escaleras').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 60000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; });

// subir andando con la física del jugador (pasos fijos de 1/30 s)
const climb = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, V = w.vertical, p = g.player, inp = g.input;
  if (!V) return { none: true };
  const run = (st) => {
    const [[x0, y0], [x1, y1]] = st.path;
    p.floor = st.f; p.x = x0; p.y = y0; p.z = 0; p.vz = 0; p.vx = p.vy = 0; p.crouch = false; p.resting = null;
    p.mv.st = 'ground'; p.mv.t = 0; p.mv.landT = 0; p.mv.cd = 0; p.mv.act = null; p.stamina = p.maxStamina;
    p.dir = p.body = Math.atan2(y1 - y0, x1 - x0);
    let jumps = 0, maxZ = 0, frames = 0;
    for (let i = 0; i < 240; i++) {
      inp.moveX = 0; inp.moveY = -1; inp.run = false; for (const k in inp.press) inp.press[k] = false; inp.keys.clear();
      p.dir = p.body = Math.atan2(y1 - p.y, x1 - p.x);
      p.update(1 / 30, inp, g); g.time += 1 / 30; frames++;
      if (p.mv.st === 'air' && p.vz > 0.5) jumps++;
      maxZ = Math.max(maxZ, p.z || 0);
      if (Math.hypot(x1 - p.x, y1 - p.y) < 0.4) break;
    }
    inp.moveY = 0;
    return { id: st.id, z: +(p.z || 0).toFixed(2), to: st.to, st: p.mv.st, jumps, frames, end: Math.hypot(x1 - p.x, y1 - p.y).toFixed(2) };
  };
  const res = V.stairs.map(run);
  // una criatura no sube a la planta alta ni al balcón
  const plat = w.pk.feats.find((f) => f.vert === 'planta' || f.vert === 'balcon');
  const prev = w.pkCtx; w.pkCtx = { who: 'npc' };
  const npcBlocked = w.circleBlocked(plat.f, (plat.x0 + plat.x1) / 2, (plat.y0 + plat.y1) / 2, 0.5);
  w.pkCtx = prev;
  // el cofre de arriba se alcanza
  const h = V.houses.find((o) => o.ok);
  const c = w.pk.caches.find((o) => o.id.startsWith('pk_v_') && o.site === h.site);
  p.x = c.x; p.y = c.y; p.z = c.z; p.floor = c.f;
  const near = g.pk?.cacheNear?.(p) || g.pkGame?.cacheNear?.(p) || null;
  return { res, npcBlocked, cache: !!c, cacheNear: near ? near.id === c.id : 'sin acceso' };
});
if (climb.none) ok(false, 'la partida tiene la capa vertical');
else {
  const up = climb.res.filter((r) => Math.abs(r.z - r.to) < 0.05 && r.st === 'ground');
  ok(up.length === climb.res.length, 'en la partida, el jugador sube andando cada escalera hasta la planta alta o el balcón (física real)', up.length === climb.res.length ? `${up.length} escaleras` : climb.res.filter((r) => !up.includes(r)).slice(0, 3));
  ok(climb.res.every((r) => r.jumps === 0), 'sin saltar ni trepar: peldaño a peldaño', climb.res.filter((r) => r.jumps).slice(0, 2));
  ok(climb.npcBlocked, 'las criaturas no suben a la planta alta ni al balcón');
  ok(climb.cache && climb.cacheNear !== false, 'arriba hay algo guardado (cofre o restos) y se alcanza', climb.cacheNear);
}

// capturas: una casa con su planta alta y un balcón, vistos desde el suelo y desde arriba
mkdirSync('docs/exp01b', { recursive: true });
const shots = [];
for (const kind of ['casa', 'escalinata']) {
  const r = await page.evaluate(async (kind) => {
    const g = window.__maze.game, w = g.world, V = w.vertical, p = g.player, R = g.renderer;
    const st = V.stairs.filter((o) => o.kind === kind).sort((a, b) => (b.box.x1 - b.box.x0) * (b.box.y1 - b.box.y0) - (a.box.x1 - a.box.x0) * (a.box.y1 - a.box.y0))[0];
    if (!st) return null;
    const [[x0, y0], [x1, y1]] = st.path, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
    // pie de la escalera, un poco más atrás y de lado
    p.floor = st.f; p.x = x0 - dx / l * 1.5; p.y = y0 - dy / l * 1.5; p.z = 0; p.vx = p.vy = 0;
    p.dir = p.body = Math.atan2(dy, dx); g.isNight = false;
    for (let i = 0; i < 70; i++) { g.update(1 / 30); R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((res) => setTimeout(res, 0)); }
    const out = {};
    const cam = R.camera; g.pause?.();
    const bx = (st.box.x0 + st.box.x1) / 2, by = (st.box.y0 + st.box.y1) / 2;
    // desde el suelo, mirando la escalera y lo alto
    cam.position.set(x0 - dx / l * 4.5 + dy / l * 2.5, 1.7, y0 - dy / l * 4.5 - dx / l * 2.5); cam.lookAt(bx, 2.2, by); cam.updateMatrixWorld();
    R.renderer.setPixelRatio(1); R.renderer.render(R.scene, cam); out.suelo = R.renderer.domElement.toDataURL('image/jpeg', 0.85);
    // desde arriba (lo que se ve desde la planta alta o el balcón)
    cam.position.set(x1, st.to + 1.65, y1); cam.lookAt(x1 - dx / l * 10, st.to * 0.4, y1 - dy / l * 10); cam.updateMatrixWorld();
    R.renderer.render(R.scene, cam); out.arriba = R.renderer.domElement.toDataURL('image/jpeg', 0.85);
    g.resume?.();
    return { id: st.id, ...out };
  }, kind);
  if (!r) continue;
  for (const v of ['suelo', 'arriba']) { const name = `vertical-${kind}-${v}.jpg`; writeFileSync(`docs/exp01b/${name}`, Buffer.from(r[v].split(',')[1], 'base64')); shots.push(name); }
}
ok(shots.length === 4, 'capturas (docs/exp01b/vertical-*.jpg)', shots.join(', '));
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 4));
console.log(`vertical: ${okN} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
