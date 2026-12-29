/* G2 · Sector 3 · rutas de la Ciudadela sobre la rejilla REAL del mundo (Node, sin navegador).
   Por semilla: desde la puerta del Área se llega a las cinco zonas abiertas, dos rutas avenida → cruce
   (jardín o galerías), el rodeo jardín ↔ galerías, el refugio sólo tras la grieta, la vía al Portón de la
   Brecha sin pisar la plaza, tres atajos que acortan de verdad, circuitos, escondites, cámara opcional y
   anchos medidos. Uso: node --no-warnings tools/g2-s03/test-rutas.mjs [semillas…] */
import { World } from '../../src/world.js';

const SEEDS = process.argv.slice(2).map(Number).filter(Boolean);
const LIST = SEEDS.length ? SEEDS : [1234, 44, 227, 778];
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL ' + m); } };
const rows = [];

for (const seed of LIST) {
  const w = new World(seed, true, 0, { g2s03: 1 }); const L = w.g2s03, W = w.W;
  const M = 4, X0 = L.x0 - M, Y0 = L.y0 - M, X1 = L.x0 + L.w + M, Y1 = L.y0 + L.h + M;
  const zone = (x, y) => L.zoneAt(x, y) || (L.inBlock(x, y) ? 'masa' : 'fuera');
  const pass = (x, y) => x >= X0 && y >= Y0 && x < X1 && y < Y1 && !w.isBlocked(0, x, y) && !(L.solidTop(x, y) > 0) && L.waterAt(x, y) !== 2 && !L.obsCell?.(y * W + x);
  const bfs = (sx, sy, ban = () => false) => {
    const D = new Map(), q = [[sx, sy]]; D.set(sy * W + sx, 0);
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h], d = D.get(y * W + x);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * W + X; if (D.has(k) || !pass(X, Y) || ban(X, Y)) continue; D.set(k, d + 1); q.push([X, Y]); } }
    return D;
  };
  const near = (cx, cy, pred = () => true) => { let b = null; for (let r = 0; r < 14 && !b; r++) for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) if (pass(x, y) && pred(x, y) && (!b || Math.hypot(x - cx, y - cy) < b.d)) b = { x, y, d: Math.hypot(x - cx, y - cy) }; return b; };
  const door = L.comps.find((c) => c.kind === 'puerta');
  const E = near(door.cx, door.cy);
  // un punto central por zona (la celda transitable más alejada de los bordes de su zona)
  const clear = new Map();
  { const q = []; for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) if (!pass(x, y)) { clear.set(y * W + x, 0); q.push([x, y]); }
    for (let x = X0 - 1; x <= X1; x++) for (const y of [Y0 - 1, Y1]) { clear.set(y * W + x, 0); q.push([x, y]); }
    for (let y = Y0 - 1; y <= Y1; y++) for (const x of [X0 - 1, X1]) { clear.set(y * W + x, 0); q.push([x, y]); }
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h], d = clear.get(y * W + x); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + dx, Y = y + dy, k = Y * W + X; if (X < X0 - 1 || Y < Y0 - 1 || X > X1 || Y > Y1 || clear.has(k)) continue; clear.set(k, d + (dx && dy ? 1.414 : 1)); q.push([X, Y]); } } }
  const heart = {}, width = {};
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) { if (!pass(x, y)) continue; const z = zone(x, y), c = clear.get(y * W + x) || 0; if (!heart[z] || c > heart[z].c) heart[z] = { x, y, c }; }
  for (const z in heart) width[z] = +(heart[z].c * 2).toFixed(1);
  const ZN = ['avenida', 'jardin', 'galerias', 'cruce', 'plaza'];
  const D0 = bfs(E.x, E.y), reach = (D, p) => p && D.has(p.y * W + p.x), dist = (D, p) => (p ? D.get(p.y * W + p.x) : undefined);
  for (const z of ZN) ok(reach(D0, heart[z]), `${seed}: desde la puerta del Área no se llega a ${z}`);
  // el refugio, sólo tras la grieta
  ok(heart.refugio && !reach(D0, heart.refugio), `${seed}: el refugio se alcanza sin abrir la grieta`);
  // dos rutas avenida → cruce
  const viaG = bfs(heart.avenida.x, heart.avenida.y, (x, y) => zone(x, y) === 'galerias'), viaJ = bfs(heart.avenida.x, heart.avenida.y, (x, y) => zone(x, y) === 'jardin');
  ok(reach(viaG, heart.cruce), `${seed}: sin las galerías no hay ruta avenida → cruce (por el jardín)`);
  ok(reach(viaJ, heart.cruce), `${seed}: sin el jardín no hay ruta avenida → cruce (por las galerías)`);
  // rodeo jardín ↔ galerías sin el cruce ni la avenida
  const rod = bfs(heart.jardin.x, heart.jardin.y, (x, y) => zone(x, y) === 'cruce' || zone(x, y) === 'avenida');
  ok(reach(rod, heart.galerias), `${seed}: sin rodeo jardín ↔ galerías`);
  // la vía al Portón de la Brecha no pasa por la plaza (ni por el Guardián)
  const lv = L.anchors.find((a) => a.id === 'brecha.palanca'), LV = lv && near(lv.x, lv.y);
  const noPlaza = bfs(E.x, E.y, (x, y) => zone(x, y) === 'plaza');
  ok(LV && reach(noPlaza, LV), `${seed}: la palanca de la Brecha no se alcanza sin pasar por la plaza`);
  // grieta: ancho de pasadizo secreto 1,5–2,5 y, abierta, deja entrar
  const sg = L.secrets.find((q) => q.id === 'grieta'), gw = Math.min(sg.x1 - sg.x0, sg.y1 - sg.y0);
  ok(gw >= 1.5 && gw <= 2.5, `${seed}: la grieta mide ${gw} m (1,5–2,5)`);
  L.setGate('grieta', 1); const D1 = bfs(E.x, E.y);
  ok(reach(D1, heart.refugio), `${seed}: abierta la grieta, el refugio sigue sin alcanzarse`);
  const refD = dist(D1, heart.refugio);
  // atajos: rastrillo (cruce ↔ avenida), Reja del Retorno (plaza → avenida), salida trasera del refugio
  // atajo = puerta cuyo cierre obliga a rodear: distancia entre sus dos caras, cerrada y abierta
  const faces = (q, outside) => { const set = new Set(q.cells), F = []; for (const i of q.cells) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * W + X; if (!set.has(k) && pass(X, Y)) F.push({ x: X, y: Y, z: zone(X, Y) }); } } return F; };
  const span = (q, open) => { const F = faces(q); if (F.length < 2) return [null, null];
    // las dos caras más alejadas entre sí (una a cada lado de la puerta)
    let A = F[0], B = F[0], bd = -1; for (const a of F) for (const b of F) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > bd) { bd = d; A = a; B = b; } }
    void open; return [A, B]; };
  const short = [];
  for (const [n, id] of [['rastrillo', 'rastrillo'], ['retorno', 'plaza.este'], ['trasera', 'trasera']]) {
    const q = L.gates.find((t) => t.id === id) || L.secrets.find((t) => t.id === id);
    L.setGate(id, 0); const F = faces(q);
    // agrupar las caras por lado: la de menor y mayor coordenada a lo largo del eje corto de la puerta
    const xs = q.cells.map((i) => i % W), ys = q.cells.map((i) => (i / W) | 0), wx = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys);
    // el paso cruza la puerta por el eje cuyos DOS extremos tienen suelo (rastrillo: el corto; pasadizo: el largo)
    const ends = (a) => { const lo = a === 'x' ? Math.min(...xs) : Math.min(...ys), hi = a === 'x' ? Math.max(...xs) : Math.max(...ys); return [F.filter((f) => f[a] < lo), F.filter((f) => f[a] > hi)]; };
    // de los dos ejes, el que de verdad atraviesa la puerta: el de mayor rodeo con la puerta cerrada
    let pick = null; void wx; void wy;
    for (const a of ['x', 'y']) { const [S1, S2] = ends(a); if (!S1.length || !S2.length) continue; const A = S1[(S1.length / 2) | 0], B = S2[(S2.length / 2) | 0]; L.setGate(id, 0); const dc = dist(bfs(A.x, A.y), B) ?? Infinity; if (!pick || dc > pick.dc) pick = { A, B, dc }; }
    if (!pick) { short.push([n, null, null]); continue; }
    const dc = pick.dc === Infinity ? null : pick.dc; L.setGate(id, 1); const dO = dist(bfs(pick.A.x, pick.A.y), pick.B);
    short.push([n, dc ?? '∞', dO]);
  }
  void span;
  for (const [n, a, b] of short) ok(b != null && (a === '∞' || b < a * 0.5), `${seed}: el atajo ${n} no acorta (${a} → ${b})`);
  // circuitos: rango cíclico del grafo de zonas con todo abierto
  const edges = new Set(); for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { if (!pass(x, y)) continue; const a = zone(x, y); for (const [dx, dy] of [[1, 0], [0, 1]]) { const X = x + dx, Y = y + dy; if (!pass(X, Y)) continue; const b = zone(X, Y); if (a !== b) edges.add([a, b].sort().join('|')); } }
  const V = new Set([...edges].flatMap((e) => e.split('|'))); const cyc = edges.size - V.size + 1;
  ok(cyc >= 2, `${seed}: sólo ${cyc} circuito(s) entre zonas`);
  // escondites, cámara opcional y refugio
  ok(L.hides.length >= 2, `${seed}: ${L.hides.length} escondites`);
  const mech = L.anchors.find((a) => a.id === 'galerias.contrapeso'), MC = mech && near(mech.x, mech.y);
  ok(MC && reach(D1, MC), `${seed}: la cámara del contrapeso no se alcanza`);
  // anchos (2 × holgura máxima de la zona)
  { const runs = []; for (let x = L.x0; x < L.x0 + L.w; x++) { let r = 0, best = 0; for (let y = L.y0; y < L.y0 + L.h; y++) { if (zone(x, y) === 'avenida' && !w.isBlocked(0, x, y) && !(L.solidTop(x, y) > 0)) { r++; best = Math.max(best, r); } else r = 0; } if (best > 4) runs.push(best); } runs.sort((a, b) => a - b); width.avenida = runs[(runs.length / 2) | 0]; }
  ok(width.avenida >= 20 && width.avenida <= 30, `${seed}: avenida de ${width.avenida} m de ancho (mediana por columnas; 20–30)`);
  ok(width.plaza >= 45 && width.plaza <= 60, `${seed}: plaza de ${width.plaza} m (45–60)`);
  rows.push({ seed, entrada_a_cruce: dist(D0, heart.cruce), refugio: refD, atajos: short.map(([n, a, b]) => `${n} ${a}→${b}`).join(' · '), circuitos: cyc, anchos: Object.entries(width).filter(([z]) => ZN.includes(z) || z === 'refugio').map(([z, v]) => `${z} ${v}`).join(' · ') });
}
console.table(rows);
console.log(fails ? `${fails} FALLOS de ${checks}` : `OK ${checks} comprobaciones`);
process.exit(fails ? 1 : 0);
