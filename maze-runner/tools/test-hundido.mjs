/* EXP-01B §6/§9 · El Bosque Hundido (piso 2) con luz, niebla, sonido y vestido propios.
   node tools/test-hundido.mjs   (servidor en :8060 para la parte del navegador)

   Node: catálogos válidos (biomas y pisos), el piso 2 usa su casilla propia
   y SÓLO él, y la generación no cambia (rejilla, exploración, refugios,
   vestido, criaturas y obstáculos de los biomas) respecto a vestirlo como
   el bosque de antes: las partidas encuentran el mismo piso 2.
   Navegador: atmósfera y sonido del bosque (no los de CRUEL), los túneles de
   CRUEL siguen como estaban, esporas, hongos y raíces dibujados, capturas. */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { World, T } from '../src/world.js';
import { SECTORS, REGIONS } from '../src/data/regions.js';
import { validateBiomes, TILE, BIOME_CATALOG } from '../src/data/biomes.js';
import { validateFloors, FLOORS } from '../src/data/floors.js';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`  ${c ? '✓' : '✗'} ${msg} ${d !== undefined ? (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };

/* ---------------------------------------------------------- Node */
ok(validateBiomes().length === 0, 'catálogo de biomas válido (con el bioma «hundido»)', validateBiomes());
ok(validateFloors(REGIONS).length === 0, 'catálogo de pisos válido (5 pisos)', validateFloors(REGIONS));
ok(FLOORS.filter((f) => f.n >= 2).every((f) => f.status === 'arquitectura' && f.plane == null && !f.regions.length)
  && FLOORS[0].regions.includes('r04') && FLOORS[0].levels.find((l) => l.id === 'subsuelo')?.status === 'primera-zona',
  'M14 §2: el Bosque Hundido es el subsuelo del piso 1 (primera zona, no terminado); pisos 2–5 sólo con arquitectura', FLOORS.map((f) => `${f.n}:${f.status}`).join(' '));
ok(BIOME_CATALOG.hundido && !BIOME_CATALOG.hundido.main && BIOME_CATALOG.hundido.dressAs === 'bosque', 'el bioma «hundido» no cuenta como principal y se viste como el bosque (+ piezas propias)');

const hsh = (a) => { let x = 0; for (let i = 0; i < a.length; i++) x = (x * 31 + a[i]) | 0; return x; };
const js = (v) => hsh(new TextEncoder().encode(JSON.stringify(v)));
const fp = (w) => {
  const s = w.sectorById.get('r04.s01'), r = s.rect, bl = [];
  for (let iy = Math.floor(r.y0 / 32); iy <= Math.floor((r.y0 + r.h) / 32); iy++) for (let ix = Math.floor(r.x0 / 32); ix <= Math.floor((r.x0 + r.w) / 32); ix++) {
    const c = w.bio.chunk(1, ix, iy); for (const b of c.blockers) bl.push([b.k, b.x.toFixed(2), b.y.toFixed(2)]);
  }
  return {
    grid: [hsh(w.grid[0]), hsh(w.grid[1])], wallH: [hsh(w.wallH[0]), hsh(w.wallH[1])],
    ex: js(w.ex.pois.map((p) => [p.id, p.kind, p.x, p.y])), haz: js(w.ex.hazards.map((p) => [p.id, p.x, p.y])),
    pois: js(w.pois.map((p) => [p.id ?? p.kind, p.x, p.y])), spawns: js(w.xspawns),
    ref: js(w.refugios.list.map((p) => [p.id, p.x, p.y])), vest: js(w.vestido.pois.map((p) => [p.id, p.x, p.y])),
    pop: js(Object.keys(w.pop || {})), blockers: js(bl), nBlock: bl.length,
  };
};
const SEEDS = [42, 7, 20261105, 20261221, 31337, 99];
const rows = [];
for (const seed of SEEDS) {
  const w = new World(seed), s = w.sectorById.get('r04.s01');
  // casillas: todo el piso 2 con la 10 y nada más con la 10
  let in10 = 0, inOther = 0, out10 = 0;
  for (const f of [0, 1]) for (let i = 0; i < w.W * w.H; i++) {
    const own = f === 1 && w.region[1][i] === s.n;
    if (own) { if (w.biome[1][i] === TILE.HUNDIDO) in10++; else inOther++; } else if (w.biome[f][i] === TILE.HUNDIDO) out10++;
  }
  // vestido propio: hongos y raíces colgantes, nunca obstáculos, raíces bajo el techo
  const kinds = {}; let hangBad = 0, extraBlock = 0;
  const r = s.rect;
  for (let iy = Math.floor(r.y0 / 32); iy <= Math.floor((r.y0 + r.h) / 32); iy++) for (let ix = Math.floor(r.x0 / 32); ix <= Math.floor((r.x0 + r.w) / 32); ix++) {
    const c = w.bio.chunk(1, ix, iy);
    for (const p of c.props) {
      if (w.region[1][Math.floor(p.y) * w.W + Math.floor(p.x)] !== s.n) continue;
      kinds[p.k] = (kinds[p.k] || 0) + 1;
      if (p.k === 'hangRoots' && !(p.z > 3)) hangBad++;
    }
    for (const b of c.blockers) if (b.k === 'glowcap' || b.k === 'hangRoots') extraBlock++;
  }
  const a = fp(w);
  const t = SECTORS['r04.s01'].tile; delete SECTORS['r04.s01'].tile;
  const xb = BIOME_CATALOG.hundido.dressExtra; // sin la casilla nueva = como antes de EXP01B.6
  const b = fp(new World(seed)); SECTORS['r04.s01'].tile = t; void xb;
  const diff = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  rows.push({ seed, in10, inOther, out10, glowcap: kinds.glowcap || 0, hangRoots: kinds.hangRoots || 0, tree: kinds.tree || 0, shafts: kinds.lightShaft || 0, hangBad, extraBlock, blockers: a.nBlock, diff });
}
console.table(rows.map((r) => ({ ...r, diff: r.diff.join(',') || '—' })));
ok(rows.every((r) => r.in10 > 0 && r.inOther === 0 && r.out10 === 0), 'el Bosque Hundido (subsuelo del piso 1) entero usa su casilla y ninguna otra zona la usa');
ok(rows.every((r) => r.glowcap >= 20 && r.hangRoots >= 20), 'hongos luminosos y raíces colgantes en el Bosque Hundido', rows.map((r) => `${r.glowcap}/${r.hangRoots}`).join(' '));
ok(rows.every((r) => r.hangBad === 0 && r.extraBlock === 0), 'las raíces cuelgan del techo y las piezas nuevas nunca cortan el paso');
ok(rows.every((r) => r.diff.length === 0), 'la generación no cambia: rejilla, exploración, refugios, vestido, criaturas y obstáculos (partidas intactas)', rows.filter((r) => r.diff.length).map((r) => `${r.seed}:${r.diff.join(',')}`).join(' ') || undefined);

/* ---------------------------------------------------------- navegador */
const BASE = process.env.BASE || 'http://127.0.0.1:8060/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (rq) => (/fonts\.(googleapis|gstatic)\.com/.test(rq.url()) ? rq.abort() : rq.continue()));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
await page.setViewport({ width: 960, height: 540 });
await page.goto(`${BASE}index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* */ } });
await page.evaluate(() => document.getElementById('btnNewGame')?.click());
await page.waitForSelector('#inpName', { timeout: 15000 }).catch(() => {});
await page.type('#inpName', 'Hundido').catch(() => {});
await page.evaluate(() => document.getElementById('btnStart')?.click());
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 30000 });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.player.maxHealth = g.player.health = 1000; for (const gr of g.grievers) gr.parked = true; });

/** Lleva al corredor a (x, y) del piso físico f, deja correr el juego y mide. */
const measure = (f, x, y, dir, look) => page.evaluate(async (f, x, y, dir, look) => {
  const g = window.__maze.game, w = g.world, p = g.player, R = g.renderer;
  p.floor = f; p.x = x; p.y = y; p.vx = p.vy = 0; p.dir = p.body = dir; p.flashOn = false;
  for (let i = 0; i < 70; i++) { g.update(1 / 30); R.render?.(g, 1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); }
  const A = g.audio?.amb, zone = A?.classify(g), mix = A ? A._mix(zone, g) : null;
  const bg = R.scene.background, out = { tile: w.biomeAt(f, x, y), fog: R.fogObj.density, bg: [bg.r, bg.g, bg.b], fogCol: [R.fogObj.color.r, R.fogObj.color.g, R.fogObj.color.b], parts: R.bioParts?.kind || null, zone, mix };
  // piezas del vestido propias dibujadas cerca
  const seen = {}; R.bioDress?.group.traverse((o) => { if (o.isMesh && o.visible && o.material?.name) seen[o.material.name] = (seen[o.material.name] || 0) + 1; });
  out.mats = seen;
  if (look) {
    g.pause?.(); const cam = R.camera; cam.position.set(p.x, 1.8, p.y); cam.lookAt(look[0], look[2], look[1]); cam.updateMatrixWorld();
    R.renderer.setPixelRatio(1); R.renderer.render(R.scene, cam); out.url = R.renderer.domElement.toDataURL('image/jpeg', 0.85); g.resume?.();
  }
  return out;
}, f, x, y, dir, look);

const spots = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, s = w.sectorById.get('r04.s01'), out = [];
  const tree = (s.landmarks || []).find((l) => l.kind === 'arbol');
  if (tree) out.push({ name: 'arbol', at: [tree.x + 14, tree.y + 9], look: [tree.x, tree.y, 7] });
  const r = s.rect, open = [];
  for (let y = r.y0 + 8; y < r.y0 + r.h - 8; y += 8) for (let x = r.x0 + 8; x < r.x0 + r.w - 8; x += 8) {
    if (w.region[1][y * w.W + x] !== s.n) continue;
    let c = 0; for (const rr of [2, 4, 6, 8]) { if (w.circleBlocked(1, x, y, rr)) break; c = rr; }
    if (c >= 6) open.push([x, y, c]);
  }
  open.sort((a, b) => b[2] - a[2]);
  const far = []; for (const o of open) if (far.every((q) => Math.hypot(q[0] - o[0], q[1] - o[1]) > 60)) far.push(o);
  far.slice(0, 2).forEach((o, k) => out.push({ name: 'claro' + (k + 1), at: [o[0], o[1]], look: [o[0] + 20, o[1] + 8, 3] }));
  for (const l of w.links.filter((q) => /^r03-r04\./.test(q.id) && q.hatchPhys)) {
    const h = l.hatchPhys; out.push({ name: l.id.split('.')[1], at: [h.x + 3 + 7, h.y + 3 + 5], look: [h.x + 3, h.y + 3, 2] });
  }
  // un túnel de CRUEL del subsuelo de la R1 (para comparar)
  const cr = []; for (let y = 20; y < w.r1.y1 - 20 && cr.length < 1; y += 3) for (let x = 20; x < w.r1.x1 - 20; x += 3) {
    if (w.grid[1][y * w.W + x] === 0 && w.biome[1][y * w.W + x] === 4 && !w.circleBlocked(1, x + 0.5, y + 0.5, 0.6)) { cr.push([x + 0.5, y + 0.5]); break; }
  }
  return { out, cruel: cr[0] || null };
});
const shots = [], M = {};
for (const sp of spots.out) {
  let [x, y] = sp.at;
  const res = await measure(1, x, y, Math.atan2(sp.look[1] - y, sp.look[0] - x), sp.look);
  M[sp.name] = res;
  writeFileSync(`docs/exp01b/hundido-${sp.name}.jpg`, Buffer.from(res.url.split(',')[1], 'base64')); shots.push(sp.name);
}
const forest = Object.values(M);
const F = forest[0];
console.log('bosque', { tile: F.tile, fog: F.fog.toFixed(4), bg: F.bg.map((v) => v.toFixed(3)), parts: F.parts, zone: F.zone, mix: Object.fromEntries(Object.entries(F.mix || {}).filter(([, v]) => v > 0.001).map(([k, v]) => [k, +v.toFixed(2)])) });
ok(forest.every((m) => m.tile === TILE.HUNDIDO), 'el corredor pisa el Bosque Hundido en todos los puntos', forest.map((m) => m.tile).join(','));
ok(forest.every((m) => m.fog < 0.026 && m.fog > 0.015 && m.bg[1] > m.bg[0] * 1.3), 'niebla del bosque (verde azulada, menos densa que la de CRUEL)', forest.map((m) => `${m.fog.toFixed(4)}`).join(' '));
ok(forest.every((m) => m.parts === 'spores'), 'esporas en el aire', forest.map((m) => m.parts).join(','));
ok(forest.every((m) => m.mix && !(m.mix.drone > 0.05) && !(m.mix.birds > 0) && m.mix.crickets > 0.05 && m.mix.drips > 0.1), 'suena a bosque bajo tierra: goteo, insectos, sin zumbido de máquinas ni pájaros', F.mix);
ok(forest.some((m) => (m.mats['bio-glow'] || 0) > 0 && (m.mats['bio-wood'] || 0) > 0), 'se dibujan los hongos luminosos y la madera (raíces)', F.mats);
if (spots.cruel) {
  const C = await measure(1, spots.cruel[0], spots.cruel[1], 0, null);
  console.log('CRUEL', { tile: C.tile, fog: C.fog.toFixed(4), bg: C.bg.map((v) => v.toFixed(3)), parts: C.parts, mix: Object.fromEntries(Object.entries(C.mix || {}).filter(([, v]) => v > 0.001).map(([k, v]) => [k, +v.toFixed(2)])) });
  ok(C.tile === 4 && C.fog >= 0.029 && C.bg[0] >= C.bg[1] && !C.parts && C.mix.drone > 0.3, 'los túneles de CRUEL siguen como estaban (niebla roja, zumbido, sin partículas)');
} else ok(false, 'no se encontró un túnel de CRUEL para comparar');
ok(shots.length >= 4, 'capturas (docs/exp01b/hundido-*.jpg)', shots.join(','));
ok(errors.length === 0, 'sin errores de JavaScript', errors.slice(0, 5));
console.log(`hundido: ${okN} bien, ${bad} mal`);
await browser.close();
process.exit(bad ? 1 : 0);
