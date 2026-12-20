/* Prueba de los biomas (Misión 4 · Parte A).
   Uso: node tools/test-biomes.mjs [--node]   (la parte de navegador necesita el servidor en :8010)
   Parte 1 (Node, sin DOM):
     - catálogo válido (src/data/biomes.js · validateBiomes) y los 5 biomas asignados a sectores;
     - la capa de biomas es determinista y NO toca el mundo (rejilla, regiones, Región 1);
     - ningún obstáculo en la Región 1 ni junto a puntos de interés, escotillas o puertas;
     - los obstáculos no cortan la conectividad (BFS con el radio del jugador);
     - caminos secos en los sectores con agua: todas las entradas y puntos de interés conectados sin pisar agua.
   Parte 2 (Chrome real con SwiftShader):
     - cada bioma de día y de noche real (cycleT ≥ DAY_LEN): materiales, vestido 3D, partículas,
       camas de audio del catálogo, capturas;
     - frenado en agua; transición (pesos de influencia y mezcla de atmósfera);
     - liberación de bloques al salir y memoria estable tras dos vueltas;
     - las 4 dificultades; sin errores de JS. */
import { World, T, FL } from '../src/world.js';
import { BIOME_CATALOG, TILES, MAIN_BIOMES, validateBiomes, DRESS_KINDS } from '../src/data/biomes.js';
import { TERRAIN, BIO_CHUNK } from '../src/biomeworld.js';
import fs from 'fs';

let fails = 0;
const t = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) fails++; };
const PLAYER_R = 0.34;

/* ============================================================ 1. Node */
console.log('— Parte 1: datos y lógica (Node) —');
const errs = validateBiomes();
t('Catálogo de biomas válido', !errs.length, errs.slice(0, 4).join('; '));
t('Cinco biomas principales', MAIN_BIOMES.length === 5 && ['bosque', 'pantano', 'ruinas', 'cavernas', 'fortaleza'].every((b) => MAIN_BIOMES.includes(b)), MAIN_BIOMES.join(', '));
t('Cada tipo de casilla tiene atmósfera y bioma', TILES.every((x) => x.atm && BIOME_CATALOG[x.biome]), `${TILES.length} tipos`);
t('Todos los vestidos del catálogo existen', Object.values(BIOME_CATALOG).every((b) => (b.dress || []).every((d) => DRESS_KINDS[d.kind])));

const sig = (w) => {
  // firma de la capa: terreno + accesorios de todos los bloques
  let h = 2166136261;
  const mix = (v) => { h = Math.imul(h ^ (v | 0), 16777619) >>> 0; };
  for (let f = 0; f < 2; f++) for (const v of w.bio.terrain[f]) mix(v);
  for (let f = 0; f < 2; f++) for (let iy = 0; iy < w.bio.ny; iy++) for (let ix = 0; ix < w.bio.nx; ix++) {
    const c = w.bio.chunk(f, ix, iy);
    for (const p of c.props) { mix(p.x * 100); mix(p.y * 100); mix(p.k.length); }
    for (const b of c.blockers) { mix(b.x * 100); mix(b.y * 100); mix(b.r * 100); }
  }
  return h;
};
const gridSig = (w) => { let h = 2166136261; for (let f = 0; f < 2; f++) { for (const v of w.grid[f]) h = Math.imul(h ^ v, 16777619) >>> 0; for (const v of w.region[f]) h = Math.imul(h ^ v, 16777619) >>> 0; for (const v of w.biome[f]) h = Math.imul(h ^ v, 16777619) >>> 0; } return h; };

const SEEDS = [1, 42, 20261105, 777777];
const perBiome = {};
for (const seed of SEEDS) {
  const w = new World(seed);
  const w2 = new World(seed);
  t(`[${seed}] La capa de biomas es determinista`, sig(w) === sig(w2));
  // EXP-01: los espacios interiores se tallan al final y evitan el parkour (que
  // sí depende del bioma); se comparan los dos mundos sin ellos para medir solo
  // la capa de biomas (su determinismo lo comprueba tools/test-hollows.mjs)
  World.noHollows = true; const w1 = new World(seed);
  World.noBiomes = true; const w0 = new World(seed); World.noBiomes = false; World.noHollows = false;
  t(`[${seed}] Los biomas no alteran la rejilla, las regiones ni el consumo de azar del mundo`, gridSig(w1) === gridSig(w0) && w1.seed === w0.seed && w1.exit.x === w0.exit.x && w1.exit.y === w0.exit.y);
  // sectores por bioma
  for (const s of w.sectors || []) (perBiome[s.def.biome] = perBiome[s.def.biome] || new Set()).add(s.id);

  // obstáculos
  const R1 = w.bio.r1;
  let inR1 = 0, nearPoi = 0, total = 0, inWall = 0;
  const pois = (w.pois || []).map((p) => ({ f: p.floor || 0, x: p.x, y: p.y }));
  for (let f = 0; f < 2; f++) for (let iy = 0; iy < w.bio.ny; iy++) for (let ix = 0; ix < w.bio.nx; ix++) {
    for (const b of w.bio.chunk(f, ix, iy).blockers) {
      total++;
      if (f === 0 && b.x >= R1.x0 && b.y >= R1.y0 && b.x < R1.x1 && b.y < R1.y1) inR1++;
      if (pois.some((p) => p.f === f && Math.hypot(p.x - b.x, p.y - b.y) < 2.2 + b.r)) nearPoi++;
      if (w.grid[f][Math.floor(b.y) * w.W + Math.floor(b.x)] !== T.FLOOR) inWall++;
    }
  }
  t(`[${seed}] Ningún obstáculo de bioma en la Región 1`, inR1 === 0, `${total} obstáculos en total`);
  t(`[${seed}] Ningún obstáculo encima de un punto de interés`, nearPoi === 0, `${nearPoi}`);
  t(`[${seed}] Obstáculos siempre sobre suelo`, inWall === 0, `${inWall}`);

  // conectividad con el radio del jugador: lo que era alcanzable sigue siéndolo
  for (let f = 0; f < 2; f++) {
    const W = w.W, H = w.H, N = W * H;
    const free = (bioOn, x, y) => { const keep = w.bio; if (!bioOn) w.bio = null; const r = !w.circleBlocked(f, x + 0.5, y + 0.5, PLAYER_R); w.bio = keep; return r; };
    const start = f === 0 ? { x: Math.floor(w.spawn.x), y: Math.floor(w.spawn.y) } : (() => { const h = w.hatches.find((q) => q.x2) || w.hatches[0]; const n = w.nearestFloor(1, h.x + 0.5, h.y + 0.5); return { x: Math.floor(n.x), y: Math.floor(n.y) }; })();
    const bfs = (bioOn) => {
      const seen = new Uint8Array(N); const q = [start.y * W + start.x]; seen[q[0]] = 1;
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i - x) / W;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx; if (seen[j]) continue;
          const tt = w.grid[f][j]; if (tt === T.WALL) continue;
          if (tt === T.FLOOR && !free(bioOn, nx, ny)) continue;
          seen[j] = 1; q.push(j);
        }
      }
      return seen;
    };
    const a = bfs(false), b = bfs(true);
    let lost = 0, lostOpen = 0;
    for (let i = 0; i < N; i++) if (a[i] && !b[i]) { lost++; const x = i % W, y = (i - x) / W; if (free(true, x, y)) lostOpen++; }
    t(`[${seed}] Planta ${f}: los obstáculos no aíslan ninguna zona`, lostOpen === 0, `celdas libres que dejan de ser alcanzables: ${lostOpen} (ocupadas por el propio obstáculo: ${lost - lostOpen})`);
  }

  // caminos secos: en cada sector con agua, entradas y puntos de interés conectados sin pisar agua
  for (const s of w.sectors || []) {
    const wa = BIOME_CATALOG[s.def.biome]?.water;
    if (!wa || !(wa.pools > 0)) continue;
    const f = s.floor, W = w.W, reg = w.region[f], grid = w.grid[f], Tr = w.bio.terrain[f];
    const inS = (i) => reg[i] === s.n;
    const walk = (i) => grid[i] !== T.WALL;
    const R = s.rect, targets = [];
    let water = 0, cells = 0;
    for (let y = Math.max(0, R.y0 - 1); y < Math.min(w.H, R.y0 + R.h + 1); y++) for (let x = Math.max(0, R.x0 - 1); x < Math.min(W, R.x0 + R.w + 1); x++) {
      const i = y * W + x; if (!inS(i) || !walk(i)) continue;
      cells++; if (Tr[i] === TERRAIN.WATER) water++;
      for (const d of [1, -1, W, -W]) { const j = i + d; if (j >= 0 && j < grid.length && !inS(j) && walk(j)) { targets.push(i); break; } }
    }
    for (const p of w.pois || []) if ((p.floor || 0) === f && inS(Math.floor(p.y) * W + Math.floor(p.x))) targets.push(Math.floor(p.y) * W + Math.floor(p.x));
    if (!targets.length) continue;
    const seen = new Set([targets[0]]); const q = [targets[0]];
    for (let h = 0; h < q.length; h++) for (const d of [1, -1, W, -W]) { const j = q[h] + d; if (seen.has(j) || j < 0 || j >= grid.length || !inS(j) || !walk(j) || Tr[j] === TERRAIN.WATER) continue; seen.add(j); q.push(j); }
    const miss = targets.filter((i) => !seen.has(i)).length;
    t(`[${seed}] ${s.id} (${s.def.biome}): camino seco a todas las entradas y puntos de interés`, miss === 0 && water > 0, `${targets.length} destinos, sin conexión ${miss}; agua ${(water / cells * 100).toFixed(0)} %`);
  }
}
for (const b of MAIN_BIOMES) t(`El bioma ${b} está asignado a algún sector`, (perBiome[b]?.size || 0) > 0, [...(perBiome[b] || [])].join(', '));

if (process.argv.includes('--node')) { console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo correcto (solo Node)'); process.exit(fails ? 1 : 0); }

/* ============================================================ 2. Navegador */
console.log('\n— Parte 2: juego real en Chrome (SwiftShader) —');
const { default: puppeteer } = await import('puppeteer-core');
const OUT = 'docs/fase4/m4a';
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 900000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
const page = await browser.newPage();
await page.setBypassServiceWorker(true);
await page.setRequestInterception(true);
page.on('request', (r) => (/fonts\.(googleapis|gstatic)\.com/.test(r.url()) ? r.abort() : r.continue()));
const jsErr = [];
page.on('pageerror', (e) => jsErr.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) jsErr.push(m.text().slice(0, 200)); });
await page.setViewport({ width: 960, height: 450 });
await page.goto(`http://localhost:8010/index.html?x=${Date.now()}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__maze && window.__maze.game, { timeout: 30000 });
await page.evaluate(() => document.getElementById('btnNewGame')?.click()); await page.type('#inpName', 'Biomas'); await page.click('#btnStart');
await page.waitForFunction(() => window.__maze.game.state === 'play', { timeout: 15000 });
await page.evaluate(async () => { const m = await import('/src/beast3d.js'); window.__beastCache = m.beastCache; });
await page.evaluate(() => { const g = window.__maze.game; g.skipIntro(true); g.renderer.setCameraMode('third'); g.player.health = 1e6; });
await wait(3000);

// utilidades en la página
await page.evaluate(() => {
  window.__bt = {
    // sitio libre dentro de un sector, mirando por el pasillo más largo
    spot(id, pick = 0) {
      const g = window.__maze.game, w = g.world, s = w.sectorById.get(id), r = s.rect, f = s.floor, c = [];
      for (let y = r.y0; y < r.y0 + r.h; y += 2) for (let x = r.x0; x < r.x0 + r.w; x += 2) {
        if (w.grid[f][y * w.W + x] !== 0 || w.regionAt(f, x, y) !== s.n || w.circleBlocked(f, x + 0.5, y + 0.5, 0.5)) continue;
        let best = 0, dir = 0;
        for (const [a, dx, dy] of [[0, 1, 0], [Math.PI / 2, 0, 1], [Math.PI, -1, 0], [-Math.PI / 2, 0, -1]]) { let n = 0; while (n < 40 && w.grid[f][(y + dy * n) * w.W + x + dx * n] === 0) n++; if (n > best) { best = n; dir = a; } }
        c.push({ x: x + 0.5, y: y + 0.5, d: Math.hypot(x - s.center.x, y - s.center.y), len: best, dir });
      }
      c.sort((a, b) => (b.len > 18) - (a.len > 18) || a.d - b.d);
      return { f, ...c[pick % c.length] };
    },
    go(f, x, y, dir, night) {
      const g = window.__maze.game, p = g.player;
      g.isNight = night; g.cycleT = night ? g.dayLen + 30 : 250;   // noche real: cycleT ≥ DAY_LEN
      p.floor = f; p.x = x; p.y = y; p.dir = dir; p.pitch = 0; p.health = 1e6; p.vx = p.vy = 0;
      for (const o of g.grievers) o.attackCd = 99;
    },
    state() {
      const g = window.__maze.game, R = g.renderer, p = g.player, w = g.world, amb = g.audio.amb, i = R.renderer.info;
      const tile = w.biomeAt(p.floor, p.x, p.y);
      const m = amb.zone ? amb._mix(amb.zone, g) : null;
      return {
        tile, biome: w.bio.catAt(p.floor, p.x, p.y)?.id, night: g.isNight, dayFactor: +g.dayFactor.toFixed(2),
        wallMat: !!R.wallMat?.[tile]?.map, floorMat: !!R.floorMat?.[tile]?.map,
        dress: R.bioDress?.info(), parts: R.bioParts ? { kind: R.bioParts.kind ?? R.bioParts._kind ?? null, n: R.bioParts.count ?? R.bioParts._n ?? null } : null,
        mix: R._bioMix ? { fog: +R._bioMix.fog.toFixed(4), sun: +R._bioMix.sun.toFixed(2) } : null,
        zone: amb.zone, spots: amb._spotsBiome, beds: m ? Object.fromEntries(Object.entries(m).filter(([, v]) => v > 0.004).map(([k, v]) => [k, +v.toFixed(3)])) : null,
        liveBeds: Object.keys(amb.beds || {}),
        inf: w.bio.influence(p.floor, p.x, p.y).map((q) => q.id + ':' + q.w.toFixed(2)),
        calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures,
        held: { stream: R.stream?.loaded?.size ?? 0, dress: R.bioDress?.chunks?.size ?? 0, flora: R.wallFlora?.chunks?.size ?? 0, pk: R.pk3d?.built?.size ?? 0, ex: R.exploreView?.built?.size ?? null, scene: (() => { let n = 0; R.scene.traverse(() => n++); return n; })() },
        heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
        bc: window.__beastCache ? window.__beastCache() : { geos: 0, tex: 0, species: 0 },   // M6B-1: plantillas de especie (caché permanente)
        // C0: geometrías propias de los bloques de vestido cargados. El vestido
        // guarda los bloques que quedan a menos de 20 m de su alcance (histéresis
        // para no crear y borrar en el borde), y cuáles quedan depende del camino
        // por el que vuelves: no es una fuga, se descuenta (y se acota aparte)
        dressGeos: (() => { const set = new Set(); R.bioDress?.group.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.sharedGeo) set.add(o.geometry); }); return set.size; })(),
      };
    },
  };
});

const SECT = { bosque: 'r02.s02', pantano: 'r02.s08', ruinas: 'r02.s05', fortaleza: 'r02.s04', cavernas: 'r02.s12' };
const base = await page.evaluate(() => window.__bt.state());
console.log('   inicio en El Área:', JSON.stringify({ geos: base.geos, tex: base.tex, chunks: base.dress?.chunks, heap: base.heap }));
const results = {};
for (const [bio, id] of Object.entries(SECT)) {
  for (const night of [false, true]) {
    const sp = await page.evaluate((id) => window.__bt.spot(id), id);
    await page.evaluate((s, n) => window.__bt.go(s.f, s.x, s.y, s.dir, n), sp, night);
    await wait(4500);
    const st = await page.evaluate(() => window.__bt.state());
    const B = BIOME_CATALOG[bio];
    const file = `${OUT}/${bio}_${night ? 'noche' : 'dia'}.png`;
    await page.screenshot({ path: file });
    results[`${bio}_${night ? 'noche' : 'dia'}`] = st;
    const lbl = `${bio} de ${night ? 'noche' : 'día'}`;
    t(`${lbl}: el jugador está en el bioma`, st.biome === bio, `casilla ${st.tile} · ${id}`);
    if (night) t(`${lbl}: es de noche de verdad`, st.night && st.dayFactor < 0.3, `dayFactor ${st.dayFactor}`);
    else t(`${lbl}: es de día`, !st.night && st.dayFactor > 0.9, `dayFactor ${st.dayFactor}`);
    if (st.tile >= 6) t(`${lbl}: material propio de muro y suelo (tipo ${st.tile})`, st.wallMat && st.floorMat);
    t(`${lbl}: vestido 3D construido`, st.dress && st.dress.chunks > 0 && st.dress.meshes > 0, `${st.dress?.chunks} bloques, ${st.dress?.meshes} mallas, ${st.dress?.tris} tri`);
    const want = B.particles?.[night ? 'night' : 'day']?.kind || null;
    if (want) t(`${lbl}: partículas «${want}»`, st.parts?.kind === want, `actual ${st.parts?.kind}`);
    const own = B.audio[night ? 'night' : 'day'] || B.audio.day;
    const top = Object.entries(own).sort((a, b) => b[1] - a[1])[0][0];
    t(`${lbl}: camas de audio del catálogo`, st.zone && st.beds && st.beds[top] > 0 && st.spots === bio, `zona ${st.zone}; ${JSON.stringify(st.beds)}; puntuales de ${st.spots}`);
    console.log('     ', file, `· ${st.calls} llamadas · ${st.tris} tri · niebla ${st.mix?.fog}`);
  }
}

// frenado en el agua del pantano
const water = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, s = w.sectorById.get('r02.s08'), r = s.rect, B = w.bio;
  let wet = null, dry = null;
  for (let y = r.y0; y < r.y0 + r.h && !(wet && dry); y++) for (let x = r.x0; x < r.x0 + r.w; x++) {
    if (w.grid[0][y * w.W + x] !== 0 || w.regionAt(0, x, y) !== s.n || w.circleBlocked(0, x + 0.5, y + 0.5, 0.4)) continue;
    const tr = B.terrainAt(0, x + 0.5, y + 0.5);
    if (!wet && tr === 1) wet = { x: x + 0.5, y: y + 0.5 };
    if (!dry && tr === 0) dry = { x: x + 0.5, y: y + 0.5 };
  }
  return { wet, dry };
});
const slowAt = async (pt) => { await page.evaluate((pt) => window.__bt.go(0, pt.x, pt.y, 0, false), pt); { const g0 = await page.evaluate(() => window.__maze.game.time); for (let i = 0; i < 40; i++) { await wait(200); if ((await page.evaluate(() => window.__maze.game.time)) - g0 > 1.2) break; } } return page.evaluate(() => { const p = window.__maze.game.player; return { k: +(p._slowK ?? 1).toFixed(3), surf: window.__maze.game.world.bio.surfaceAt(p.floor, p.x, p.y) }; }); };
if (water.wet && water.dry) {
  const sw = await slowAt(water.wet), sd = await slowAt(water.dry);
  t('El agua frena al jugador y suena a agua', sw.k < 0.95 && sw.surf === 'water', JSON.stringify(sw));
  t('En suelo seco no hay frenado', sd.k > 0.98, JSON.stringify(sd));
} else t('Hay agua y suelo seco en El Jardín Ahogado', false, JSON.stringify(water));

// transición: en el borde entre dos biomas pesan los dos
const edge = await page.evaluate(() => {
  const g = window.__maze.game, w = g.world, s = w.sectorById.get('r02.s05'), r = s.rect;
  for (let y = r.y0; y < r.y0 + r.h; y += 2) for (let x = r.x0; x < r.x0 + r.w; x += 2) {
    if (w.grid[0][y * w.W + x] !== 0 || w.regionAt(0, x, y) !== s.n || w.circleBlocked(0, x + 0.5, y + 0.5, 0.5)) continue;
    const inf = w.bio.influence(0, x + 0.5, y + 0.5);
    if (inf.length >= 2 && inf[1].w > 0.3) return { x: x + 0.5, y: y + 0.5, inf };
  }
  return null;
});
if (edge) {
  await page.evaluate((e) => window.__bt.go(0, e.x, e.y, 0, false), edge);
  await wait(2500);
  const st = await page.evaluate(() => window.__bt.state());
  const pure = results.ruinas_dia;
  t('Transición: en el borde influyen dos biomas', st.inf.length >= 2, st.inf.join(' '));
  t('Transición: la atmósfera se mezcla (niebla distinta del bioma puro)', st.mix && pure.mix && st.mix.fog !== pure.mix.fog, `borde ${st.mix?.fog} · puro ${pure.mix?.fog}`);
  t('Transición: el audio mezcla camas de los dos', Object.keys(st.beds || {}).length > Object.keys(pure.beds || {}).length || JSON.stringify(st.beds) !== JSON.stringify(pure.beds), JSON.stringify(st.beds));
  await page.screenshot({ path: `${OUT}/transicion.png` });
} else t('Hay un borde entre biomas en La Gran Plaza', false);

// liberación: volver a El Área y comprobar bloques liberados; segunda vuelta sin crecer la memoria
// la carga dinámica suelta los bloques lejanos en sus repasos del bucle de
// juego: los de otro piso a los 8 s de juego y los que no se ven a los 4 s. Con
// SwiftShader 4 s de reloj pueden ser 2 de juego, así que se esperan 12 s de
// JUEGO y después a que se estabilice (bloques cargados y geometrías iguales en
// 3 lecturas seguidas), con un tope de 60 s de reloj
const home = async () => {
  await page.evaluate(() => { const g = window.__maze.game, s = g.world.spawn; window.__bt.go(0, s.x, s.y, 0, false); });
  const g0 = await page.evaluate(() => window.__maze.game.time);
  for (let i = 0; i < 120; i++) { await wait(250); if ((await page.evaluate(() => window.__maze.game.time)) - g0 >= 12) break; }
  const snap = () => page.evaluate(() => { const R = window.__maze.game.renderer; return (R.stream?.loaded?.size ?? 0) + ':' + R.renderer.info.memory.geometries; });
  let last = await snap(), same = 0;
  for (let i = 0; i < 26 && same < 3; i++) { await wait(1000); const s = await snap(); same = s === last ? same + 1 : 0; last = s; }
  return page.evaluate(() => window.__bt.state());
};
const back1 = await home();
t('Al volver a El Área se liberan los bloques lejanos', back1.dress.freed > 0 && back1.dress.chunks <= base.dress.chunks + 4, `liberados ${back1.dress.freed}; bloques ${back1.dress.chunks} (al empezar ${base.dress.chunks})`);
// C0: una vuelta de calentamiento antes de medir. La primera vez que se pasa
// por ciertos sitios se llenan cachés compartidas y acotadas (geometrías de
// variantes de vegetación, materiales…): medido con 4 vueltas, el neto queda
// quieto a partir de la segunda (810 → 818 → 820 → 818). Una fuga de verdad
// crecería en cada vuelta; aquí se comparan dos vueltas iguales seguidas.
const lapAll = async () => { for (const [bio, id] of Object.entries(SECT)) { const sp = await page.evaluate((id) => window.__bt.spot(id, 3), id); await page.evaluate((s) => window.__bt.go(s.f, s.x, s.y, s.dir, false), sp); await wait(3000); } };
await lapAll();
const backW = await home();
await lapAll();
const back2 = await home();
t('Otra vuelta por los 5 biomas sin fugas de geometría', back2.geos - back2.bc.geos - back2.dressGeos <= backW.geos - backW.bc.geos - backW.dressGeos + 12 && back2.held.dress <= base.dress.chunks + 4, `geometrías ${back1.geos} → ${backW.geos} (calentamiento) → ${back2.geos}; neto sin cachés de especie ni bloques de vestido ${back1.geos - back1.bc.geos - back1.dressGeos} → ${backW.geos - backW.bc.geos - backW.dressGeos} → ${back2.geos - back2.bc.geos - back2.dressGeos}; bloques de vestido ${backW.held.dress} → ${back2.held.dress} (tope ${base.dress.chunks + 4}); texturas ${backW.tex} → ${back2.tex}; montón ${backW.heap} → ${back2.heap} MB; retenido ${JSON.stringify(backW.held)} → ${JSON.stringify(back2.held)}`);
results.memoria = { inicio: base, vuelta1: back1, vuelta2: back2 };

// las 4 dificultades: partida nueva, pantano y fortaleza, sin errores
for (const diff of ['facil', 'normal', 'dificil', 'pesadilla']) {
  const ok = await page.evaluate(async (d) => { const g = window.__maze.game; try { await g.startRun({ name: 'Bioma ' + d, seedMode: 'manual', seed: 9100, difficulty: d, sound: false }); g.skipIntro?.(true); return g.difficulty; } catch (e) { return 'ERR ' + e.message; } }, diff);
  await wait(1500);
  const sp = await page.evaluate(() => window.__bt.spot('r02.s08', 1));
  await page.evaluate((s) => window.__bt.go(s.f, s.x, s.y, s.dir, true), sp);
  await wait(3500);
  const st = await page.evaluate(() => window.__bt.state());
  t(`Dificultad ${diff}: biomas activos (pantano de noche)`, ok === diff && st.biome === 'pantano' && st.dress?.meshes > 0, `dificultad ${ok}; ${st.dress?.chunks} bloques`);
}

t('Sin errores de JavaScript', jsErr.length === 0, jsErr.slice(0, 3).join(' | '));
fs.mkdirSync('_tmp/m4', { recursive: true });
fs.writeFileSync('_tmp/m4/test_biomes.json', JSON.stringify(results, null, 1));
await browser.close();
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo correcto');
process.exit(fails ? 1 : 0);
