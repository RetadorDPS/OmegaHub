/* =============================================================
   EXP-01B §10 · Preparación del ecosistema vivo (para la EXP-02).

   Capa de DATOS, sin three.js ni DOM (corre en Node). No coloca criaturas
   nuevas ni cambia nada de lo que ya existe: lee la rejilla lógica, la
   población de la M6B/M6C (w.pop), los refugios, la exploración y el
   terreno, y deja preparado, por sector:

     graph        red de navegación: cruces, callejones, entradas y tramos
                  (con la holgura mínima de cada tramo, para saber qué
                  tamaño de criatura cabe)
     territories  territorio de cada grupo (manada, guarida, pasto…), con su
                  mapa de celdas (terr)
     patrols      rutas de patrulla CERRADAS por casa → comida → agua →
                  descanso → casa, de día o de noche según la especie
     crossings    celdas por donde pasan patrullas de dueños distintos
     hunting      zonas de caza (depredador → presas de su dieta)
     rest         lugares de descanso (guaridas, callejones tranquilos, sol)
     lairs        las guaridas de w.pop, con su celda
     water        puntos de agua (real: orilla de agua de verdad; si no,
                  filtraciones o aljibes por vestir en la EXP-02)
     escapes      rutas de huida de cada grupo hacia dos entradas distintas,
                  evitando el territorio de sus depredadores
     ambush       posiciones de emboscada junto a las patrullas (esquinas y
                  bocacalles), mirando hacia la ruta
     clashes      situaciones «una criatura contra otra» antes de que llegue el
                  jugador (caza, rivales, carroña disputada), con heridos que
                  en el futuro se podrán salvar
     night        zonas de aparición nocturna (lejos de refugios y entradas)
     feeding      lugares de alimentación
     animalRefuges refugios naturales para animales: huecos donde una
                  criatura grande no cabe
   Y para todo el mundo, `minotaur`: la talla de un minotauro aventurero
   (radio y alto), un centro por sector, rutas entre sectores vecinos con
   sus estrechos y bajadas, y recorridos por región.

   Determinista con la semilla; su azar es propio ('exp01b:eco:<sector>') y
   sólo decide los enfrentamientos. Se construye a petición
   (`world.ecoPrep()`), con los datos de la generación, nunca con el estado
   de la partida: no consume azar de nadie, no se guarda y no toca las
   partidas guardadas.
   ============================================================= */
import { makeRng, hashString } from './rng.js';
import { SPECIES } from './data/species.js';
import { DIET, SCAVENGERS, RIVALS } from './data/ecology.js';

export const ECOPREP_VERSION = 1;

/**
 * Talla de un minotauro aventurero (la EXP-02 los crea). Más ancho que el
 * Verdugo (0,9) y alto como dos personas: necesita pasillos de 2,6 u de
 * ancho libre y techos de 3,8 u; con techos de 2,8 a 3,8 u pasa agachado
 * (despacio). `turn` es la holgura para darse la vuelta.
 */
export const MINOTAUR = { r: 1.3, h: 3.4, ceil: 3.8, crouchCeil: 2.8, turn: 1.7 };

/** Holguras que se miden en cada celda (radio libre alrededor del centro). */
const CLEAR_STEPS = [0.45, 0.7, 0.9, 1.3, 1.7, 2.2];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Lo que exige cada tipo de paso entre sectores (para quien lo recorra). */
const LINK_NEEDS = { collapsed: 'despejar el derrumbe', locked: 'llave o palanca', door: 'abrir la puerta', secret: 'conocer el paso secreto', oneway: 'sólo en un sentido', shortcut: 'atajo (abrirlo desde un lado)', vertical: 'bajada entre pisos' };
const SAMPLE = [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]];

export function buildEcoPrep(w, K) {
  try {
    if (!w.sectors?.length || !w.xl) return null;
    return new EcoPrep(w, K);
  } catch (e) {
    console.warn('preparación del ecosistema no disponible:', e?.message || e);
    return null;
  }
}

const now = () => globalThis.performance?.now?.() ?? Date.now();

/* cola de prioridad mínima (pares [coste, valor]) */
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.k, V = this.v, top = V[0], last = K.length - 1, lk = K[last], lv = V[last];
    K.pop(); V.pop();
    if (last > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1; if (c >= last) break;
        if (c + 1 < last && K[c + 1] < K[c]) c++;
        if (K[c] >= lk) break;
        K[i] = K[c]; V[i] = V[c]; i = c;
      }
      K[i] = lk; V[i] = lv;
    }
    return top;
  }
}

class EcoPrep {
  constructor(w, K) {
    const t0 = now();
    this.version = ECOPREP_VERSION;
    this.w = w; this.T = K.T; this.DIL = K.DIL; this.X = w.xl;
    this.minotaurSize = { ...MINOTAUR };
    this._clr = [new Map(), new Map()];
    this.sectors = {};
    for (const s of w.sectors) {
      const S = this._sector(s);
      if (S) this.sectors[s.id] = S;
    }
    this.minotaur = this._minotaur();
    this.ms = Math.round(now() - t0);
  }

  /* ------------------------------------------------ celdas */
  passV(v) { const T = this.T; return v === T.FLOOR || v === T.DOOR || v === T.HATCH_DOWN || v === T.HATCH_UP || v === T.EXIT; }
  cx(li) { return (li % this.X.lw) * this.DIL + 3; }
  cy(li) { return Math.floor(li / this.X.lw) * this.DIL + 3; }

  /**
   * Radio libre (de CLEAR_STEPS) en la celda lógica: el mejor de cinco puntos
   * (centro y a 1,5 u de él), porque una criatura grande pasa junto a una
   * columna o un tronco sin tener que ir por el centro. 0 si ni el menor cabe.
   */
  clearAt(f, li) {
    const M = this._clr[f];
    let c = M.get(li);
    if (c !== undefined) return c;
    const w = this.w, x0 = this.cx(li), y0 = this.cy(li);
    c = 0;
    for (const [ox, oy] of SAMPLE) {
      let cc = 0;
      for (const r of CLEAR_STEPS) { if (r <= cc) continue; if (w.circleBlocked(f, x0 + ox, y0 + oy, r)) break; cc = r; }
      if (cc > c) c = cc;
      if (c >= CLEAR_STEPS[CLEAR_STEPS.length - 1]) break;
    }
    M.set(li, c);
    return c;
  }
  /** Altura libre (u) en el centro de la celda: Infinity a cielo abierto. */
  ceilAt(f, li) {
    const w = this.w, fi = Math.floor(this.cy(li)) * w.W + Math.floor(this.cx(li));
    if (w.sky?.[f]?.[fi]) return Infinity;
    const c = w.ceilH?.[f]?.[fi];
    return c ? c / 16 : Infinity;
  }
  /** Un punto libre (radio r) dentro de la celda, empezando por el centro. */
  spot(f, li, r = 0.6) {
    const w = this.w, x = this.cx(li), y = this.cy(li);
    if (!w.circleBlocked(f, x, y, r)) return [x, y];
    for (let d = 1; d <= 2.6; d += 0.8) for (let a = 0; a < 8; a++) {
      const nx = x + Math.cos(a * Math.PI / 4) * d, ny = y + Math.sin(a * Math.PI / 4) * d;
      if (!w.circleBlocked(f, nx, ny, r)) return [+nx.toFixed(2), +ny.toFixed(2)];
    }
    return [x, y];
  }

  /* ------------------------------------------------ un sector */
  _sector(s) {
    const w = this.w, X = this.X, f = s.floor, G = X.grid[f], R = X.region[f], lw = X.lw, DIL = this.DIL;
    const L = s.lrect || s.lr; if (!L) return null;
    const def = s.def;
    const own = (li) => R[li] === s.n && this.passV(G[li]);
    // celdas del sector (índice local)
    const cells = [];
    // (sin las salas secretas que siguen tapiadas ni las celdas ocupadas del todo por un obstáculo)
    const masked = (li) => !!w.ex?.masked?.(f, Math.floor(this.cy(li)) * w.W + Math.floor(this.cx(li)));
    for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) { const li = y * lw + x; if (own(li) && !masked(li) && this.clearAt(f, li) > 0) cells.push(li); }
    if (!cells.length) return null;
    const loc = new Map(cells.map((li, k) => [li, k]));
    const n = cells.length;
    const nbr = cells.map((li) => N4.map(([dx, dy]) => li + dx + dy * lw).filter((j) => loc.has(j)).map((j) => loc.get(j)));
    const clear = new Float64Array(n), ceil = new Float64Array(n), open = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      clear[k] = this.clearAt(f, cells[k]);
      ceil[k] = Math.min(99, this.ceilAt(f, cells[k]));
      const li = cells[k];
      let o = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (loc.has(li + dx + dy * lw)) o++;
      open[k] = o;
    }
    const xyOf = (k) => [cells[k] % lw, Math.floor(cells[k] / lw)];
    const kAt = (x, y) => { const lx = Math.floor((x - 3 + DIL / 2) / DIL), ly = Math.floor((y - 3 + DIL / 2) / DIL); const k = loc.get(ly * lw + lx); if (k !== undefined) return k; // el más cercano
      let best = -1, bd = 1e9; for (let q = 0; q < n; q++) { const d = Math.hypot(this.cx(cells[q]) - x, this.cy(cells[q]) - y); if (d < bd) { bd = d; best = q; } } return best; };
    const P = (k, r) => this.spot(f, cells[k], r);

    // Dijkstra local (coste por celda opcional) → dist, prev
    // (con `goal`, se para al llegar: basta para un camino)
    const dijkstra = (srcs, cost = null, maxD = Infinity, goal = -1) => {
      const dist = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), H = new Heap();
      for (const k of srcs) if (k >= 0) { dist[k] = 0; H.push(0, k); }
      while (H.size) {
        const k = H.pop(), d = dist[k];
        if (d > maxD || k === goal) break;
        for (const j of nbr[k]) {
          const nd = d + 1 + (cost ? cost(j) : 0);
          if (nd < dist[j]) { dist[j] = nd; prev[j] = k; H.push(nd, j); }
        }
      }
      return { dist, prev };
    };
    const memo = new Map();
    const from = (k) => { let D = memo.get(k); if (!D) memo.set(k, (D = dijkstra([k]))); return D; };
    const pathTo = (D, k) => { if (!isFinite(D.dist[k])) return null; const p = []; for (let q = k; q >= 0; q = D.prev[q]) p.push(q); return p.reverse(); };
    const toLX = (path) => path.map((k) => xyOf(k));

    // ---- entradas (pasos a otros sectores y trampillas)
    const entries = [];
    for (const r of w.links || []) {
      if (!r.ok || !(r.a === s.id || r.b === s.id)) continue;
      const c = r.a === s.id ? r.inner?.a : r.inner?.b;
      const pick = (lx, ly, kind) => { const k = loc.get(ly * lw + lx); if (k !== undefined && !entries.some((e) => e.k === k)) entries.push({ id: r.id, kind, k, lx, ly, to: r.a === s.id ? r.b : r.a }); };
      if (c) pick(c[0], c[1], r.type || 'paso');
      if (r.hatch && (r.hatch.f ?? f) === f) pick(r.hatch.x, r.hatch.y, 'bajada');
    }
    for (let k = 0; k < n; k++) { const v = G[cells[k]]; if ((v === this.T.HATCH_DOWN || v === this.T.HATCH_UP) && !entries.some((e) => e.k === k)) { const [lx, ly] = xyOf(k); entries.push({ id: `${s.id}.hatch${k}`, kind: 'bajada', k, lx, ly, to: null }); } }

    // ---- red de navegación: zonas (plazas, salas y cruces: celdas de 3 o 4
    // salidas juntas), callejones, entradas y pasos; tramos = pasillos entre ellas
    const isNode = new Int32Array(n).fill(-1);
    const nodes = [];
    const mkNode = (ks, kind) => {
      const id = nodes.length;
      let sx = 0, sy = 0, mc = 0, mh = 99;
      for (const k of ks) { isNode[k] = id; const [lx, ly] = xyOf(k); sx += lx; sy += ly; mc = Math.max(mc, clear[k]); mh = Math.min(mh, ceil[k]); }
      const c = ks.reduce((b, k) => { const [lx, ly] = xyOf(k); const d = Math.hypot(lx - sx / ks.length, ly - sy / ks.length); return d < b[0] ? [d, k] : b; }, [1e9, ks[0]])[1];
      const [lx, ly] = xyOf(c);
      nodes.push({ id, k: c, ks, lx, ly, kind, size: ks.length, clear: mc, ceil: mh, entry: false });
      return id;
    };
    for (let k = 0; k < n; k++) {
      if (isNode[k] >= 0 || nbr[k].length < 3) continue;
      const comp = [k]; isNode[k] = -2;
      for (let h = 0; h < comp.length; h++) for (const j of nbr[comp[h]]) if (isNode[j] === -1 && nbr[j].length >= 3) { isNode[j] = -2; comp.push(j); }
      mkNode(comp, comp.length >= 9 ? 'plaza' : comp.length >= 3 ? 'sala' : 'cruce');
    }
    for (const e of entries) { if (isNode[e.k] >= 0) nodes[isNode[e.k]].entry = true; else nodes[mkNode([e.k], 'entrada')].entry = true; }
    for (let k = 0; k < n; k++) if (isNode[k] < 0 && nbr[k].length <= 1) mkNode([k], 'callejon');
    const edges = [], seen = new Set();
    const walk = (a) => {
      for (const c0 of nodes[a].ks) for (const first of nbr[c0]) {
        if (isNode[first] === a || seen.has(c0 * n + first)) continue;
        const path = [c0]; let prev = c0, cur = first, guard = 0;
        while (isNode[cur] < 0 && guard++ < n) { path.push(cur); const nx = nbr[cur].find((j) => j !== prev); if (nx === undefined) break; prev = cur; cur = nx; }
        if (isNode[cur] < 0) mkNode([cur], 'paso');
        path.push(cur);
        seen.add(c0 * n + first); seen.add(cur * n + path[path.length - 2]);
        let mc = 99; for (const q of path) mc = Math.min(mc, clear[q]);
        edges.push({ a, b: isNode[cur], len: path.length - 1, minClear: mc, cells: toLX(path) });
      }
    };
    for (let i = 0; i < nodes.length; i++) walk(i);
    // anillos sin cruces (sólo pasillo): un nodo de paso en cualquiera de sus celdas
    const onEdge = new Uint8Array(n); for (const e of edges) for (const [lx, ly] of e.cells) onEdge[loc.get(ly * lw + lx)] = 1;
    for (let k = 0; k < n; k++) if (!onEdge[k] && isNode[k] < 0) { const i = mkNode([k], 'paso'); const e0 = edges.length; walk(i); for (let q = e0; q < edges.length; q++) for (const [lx, ly] of edges[q].cells) onEdge[loc.get(ly * lw + lx)] = 1; }

    // ---- dueños: los encuentros de w.pop en este sector (más el Verdugo)
    const pop = w.pop;
    const lairById = new Map((pop?.lairs || []).filter((q) => q.sid === s.id).map((q) => [q.id, q]));
    const spawnById = new Map(); for (const sp of pop ? [...(pop.spawns[s.id] || []), ...(pop.spawns2[s.id] || [])] : []) spawnById.set(sp.id, sp);
    const owners = [];
    for (const e of pop?.encounters || []) {
      if (e.sid !== s.id) continue;
      const S = SPECIES[e.spec]; if (!S) continue;
      const mem = e.members.map((id) => spawnById.get(id)).filter(Boolean);
      const lairId = mem.find((m) => m.lair)?.lair || null;
      const home = kAt(e.x, e.y);
      if (home < 0) continue;
      const day = S.day || {}, night = S.night || {};
      const terrU = Math.max(day.terrR || 0, night.terrR || 0, (day.guardR || 0) * 0.8);
      // el territorio es más grande que el radio en que ataca (terrR): es por donde se mueve
      const rad = S.sessile ? 1 : Math.max(3, Math.min(8, Math.round((terrU || (e.type === 'manada' ? 24 : 15)) * 2 / DIL)));
      const mobile = !S.sessile && !mem.some((m) => m.guardPt) && e.type !== 'cofre';
      const restAct = (a) => a === 'rest' || a === 'sleep' || a === 'hide' || a === 'guard';
      const when = !mobile ? 'quieto' : restAct(day.act) && !restAct(night.act) ? 'noche' : !restAct(day.act) && restAct(night.act) ? 'dia' : 'siempre';
      owners.push({ id: e.id, enc: e.id, type: e.type, spec: e.spec, n: e.n, home, rad, mobile, when, lair: lairId, alpha: mem.some((m) => pop.alphas?.[m.id]), members: e.members.slice() });
    }

    // ---- territorios (Voronoi limitado por el radio de cada dueño)
    const terr = new Int16Array(n).fill(-1);
    {
      const dist = new Float32Array(n).fill(Infinity), H = new Heap();
      owners.forEach((o, i) => {
        // dos grupos en la misma celda: el segundo empieza en la libre más cercana
        let k = o.home;
        if (dist[k] === 0) { const q = [k], seen = new Set(q); k = -1; for (let h = 0; h < q.length && k < 0; h++) for (const j of nbr[q[h]]) { if (seen.has(j)) continue; seen.add(j); if (dist[j] !== 0) { k = j; break; } q.push(j); } }
        if (k < 0) return;
        dist[k] = 0; terr[k] = i; H.push(0, k);
      });
      while (H.size) {
        const k = H.pop(), i = terr[k], d = dist[k];
        if (d >= owners[i].rad) continue;
        for (const j of nbr[k]) if (d + 1 < dist[j]) { dist[j] = d + 1; terr[j] = i; H.push(d + 1, j); }
      }
    }
    const territories = owners.map((o, i) => {
      let c = 0; for (let k = 0; k < n; k++) if (terr[k] === i) c++;
      const [x, y] = P(o.home, 0.8), S = SPECIES[o.spec];
      const kind = S.sessile ? 'fijo' : o.type === 'cofre' ? 'guardian' : o.type === 'manada' || (o.n > 1 && o.type !== 'pasto') ? 'manada' : o.type === 'pasto' ? 'pasto' : 'solitario';
      return { id: `${s.id}.terr${i + 1}`, owner: o.id, spec: o.spec, kind, home: { x, y }, r: o.rad * DIL, cells: c, alpha: o.alpha };
    });
    const terrOf = (spec) => owners.map((o, i) => (o.spec === spec ? i : -1)).filter((i) => i >= 0);

    // ---- lugares: guaridas, agua, comida, descanso
    const used = new Set(owners.map((o) => o.home));
    const dead = []; for (let k = 0; k < n; k++) if (nbr[k].length === 1 && !entries.some((e) => e.k === k)) dead.push(k);
    const pt = (k, extra = {}) => { const [x, y] = P(k, extra.r ?? 0.6); delete extra.r; const [lx, ly] = xyOf(k); return { x, y, lx, ly, ...extra }; };

    const lairs = [...lairById.values()].map((q) => ({ id: q.id, spec: q.spec, look: q.look, x: q.x, y: q.y, ...(() => { const k = kAt(q.x, q.y); const [lx, ly] = xyOf(k); return { lx, ly }; })() }));

    // agua de verdad: orilla (agua junto a suelo seco) dentro del sector
    const water = [];
    const Tr = w.bio?.terrain?.[f];
    if (Tr) {
      const shore = new Map();
      const r = s.rect;
      for (let y = r.y0 + 1; y < r.y0 + r.h - 1; y++) for (let x = r.x0 + 1; x < r.x0 + r.w - 1; x++) {
        const i = y * w.W + x;
        if (Tr[i] !== 1) continue;
        if (![1, -1, w.W, -w.W].some((d) => Tr[i + d] !== 1 && w.grid[f][i + d] === this.T.FLOOR && !w.isBlocked(f, (i + d) % w.W, Math.floor((i + d) / w.W)))) continue;
        const k = loc.get(Math.floor(y / DIL) * lw + Math.floor(x / DIL));
        if (k === undefined || shore.has(k)) continue;
        shore.set(k, [x + 0.5, y + 0.5]);
      }
      const ks = [...shore.keys()];
      for (const k of this._spread(ks, 5, 4, xyOf)) water.push({ id: `${s.id}.agua${water.length + 1}`, kind: 'orilla', real: true, x: shore.get(k)[0], y: shore.get(k)[1], ...(([lx, ly]) => ({ lx, ly }))(xyOf(k)) });
    }
    if (!water.length) {
      // sin agua a la vista: anclas para vestir en la EXP-02 (filtraciones bajo tierra, aljibes arriba)
      const cand = dead.length ? dead : cells.map((_, k) => k).filter((k) => nbr[k].length === 2);
      const kind = f === 1 || def.tile === 10 ? 'filtracion' : def.biome === 'bosque' ? 'charca' : 'aljibe';
      for (const k of this._spread(cand, 2, 5, xyOf)) water.push({ id: `${s.id}.agua${water.length + 1}`, ...pt(k), kind, real: false });
    }
    const waterK = water.map((q) => kAt(q.x, q.y));

    const feeding = [];
    for (const o of owners) if (o.type === 'pasto' || o.type === 'carrona') feeding.push({ id: `${s.id}.comida${feeding.length + 1}`, ...pt(o.home), kind: o.type === 'carrona' ? 'carrona' : 'pasto', for: [o.spec] });
    const veg = def.biome === 'bosque' || def.biome === 'pantano' || def.tile === 10;
    if (veg) {
      const herb = Object.keys(SPECIES).filter((id) => !DIET[id] && !SPECIES[id].sessile && (SPECIES[id].biomes || []).includes(def.biome));
      const openK = cells.map((_, k) => k).filter((k) => open[k] >= 6 && !used.has(k));
      for (const k of this._spread(openK, 2, 5, xyOf, feeding.map((q) => kAt(q.x, q.y)))) feeding.push({ id: `${s.id}.comida${feeding.length + 1}`, ...pt(k), kind: def.tile === 10 ? 'hongos' : 'claro', for: herb });
    }
    for (const q of water) feeding.push({ id: `${s.id}.comida${feeding.length + 1}`, x: q.x, y: q.y, lx: q.lx, ly: q.ly, kind: 'agua', for: ['*'] });
    const feedK = feeding.map((q) => kAt(q.x, q.y));

    // descanso: guaridas, sol (serpientes), callejones tranquilos
    const rest = [];
    for (const o of owners) if (o.lair || o.type === 'sol' || o.type === 'durmiente') rest.push({ id: `${s.id}.descanso${rest.length + 1}`, ...pt(o.home), kind: o.lair ? 'guarida' : o.type === 'sol' ? 'sol' : 'callejon', spec: o.spec, owner: o.id });
    const quietDead = dead.filter((k) => !used.has(k));
    for (const k of this._spread(quietDead, 3, 3, xyOf, rest.map((q) => kAt(q.x, q.y)))) rest.push({ id: `${s.id}.descanso${rest.length + 1}`, ...pt(k), kind: 'callejon', spec: null });
    const restK = rest.map((q) => kAt(q.x, q.y));

    // ---- patrullas cerradas: casa → comida → agua → descanso → casa
    const patrols = [];
    const nearestOf = (D, ks, maxD) => { let best = -1, bd = Infinity; for (const k of ks) { const d = D.dist[k]; if (k >= 0 && d < bd && d > 0 && d <= maxD) { bd = d; best = k; } } return best; };
    owners.forEach((o, i) => {
      if (!o.mobile) return;
      const D0 = from(o.home);
      const reach = o.rad * 2.2;
      const stops = [o.home];
      const add = (k) => { if (k >= 0 && !stops.includes(k)) stops.push(k); };
      add(nearestOf(D0, feedK.filter((_, q) => feeding[q].for.includes(o.spec) || feeding[q].for.includes('*') || feeding[q].kind === 'carrona' && SCAVENGERS.includes(o.spec)), reach));
      add(nearestOf(D0, waterK, reach * 1.4));
      add(nearestOf(D0, restK, reach));
      if (stops.length < 3) {
        // lo más lejano de su territorio y un cruce: la ronda tiene que dar la vuelta
        let far = -1, fd = 0; for (let k = 0; k < n; k++) if (terr[k] === i && D0.dist[k] > fd) { fd = D0.dist[k]; far = k; }
        add(far);
        let jn = -1, jd = Infinity; for (const nd of nodes) if (nd.kind !== 'callejon' && nd.kind !== 'paso' && terr[nd.k] === i && D0.dist[nd.k] < jd && !stops.includes(nd.k)) { jd = D0.dist[nd.k]; jn = nd.k; }
        add(jn);
      }
      if (stops.length < 2) return;
      // en su territorio cuesta menos; fuera, un poco más
      const cost = (j) => (terr[j] === i ? 0 : 0.6);
      const route = [o.home];
      const legs = [...stops.slice(1), o.home];
      let a = o.home;
      for (const b of legs) {
        const D = dijkstra([a], cost, Infinity, b); const p = pathTo(D, b);
        if (!p) return;
        route.push(...p.slice(1)); a = b;
      }
      patrols.push({
        id: `${s.id}.ronda${patrols.length + 1}`, owner: o.id, spec: o.spec, when: o.when, loop: true,
        stops: stops.map((k) => xyOf(k)), cells: toLX(route), len: (route.length - 1) * DIL,
        minClear: Math.min(...route.map((k) => clear[k])),
      });
    });
    if (s.patrol?.length) patrols.push({ id: `${s.id}.ronda-verdugo`, owner: 'verdugo', spec: 'verdugo', when: 'siempre', loop: true, stops: [], cells: [], pts: s.patrol.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]), len: Math.round(s.patrol.reduce((a, p, j) => a + Math.hypot(p[0] - s.patrol[(j + 1) % s.patrol.length][0], p[1] - s.patrol[(j + 1) % s.patrol.length][1]), 0)), existing: true });
    // red de rondas: une todas las rondas entre sí y con las entradas del sector
    // (árbol de caminos más cortos), para que una criatura pueda ir de una a otra
    // y salir del sector: la EXP-02 no tiene que inventarse el camino
    const patrolLinks = [];
    {
      const groups = patrols.filter((p) => p.cells.length).map((p) => ({ id: p.id, ks: [...new Set(p.cells.map(([lx, ly]) => loc.get(ly * lw + lx)))] }));
      for (const e of entries) groups.push({ id: e.id, ks: [e.k], entry: true });
      if (groups.length > 1) {
        const inTree = new Set([0]), treeCells = new Set(groups[0].ks);
        const gOf = new Map(); groups.forEach((g, gi) => { for (const k of g.ks) { let a = gOf.get(k); if (!a) gOf.set(k, (a = [])); a.push(gi); } });
        const join = (gi, link) => { inTree.add(gi); for (const k of groups[gi].ks) treeCells.add(k); patrolLinks.push(link); };
        // las que ya se tocan con el árbol entran sin camino (comparten celdas)
        const touch = () => { let ch = true; while (ch) { ch = false; for (const k of treeCells) for (const gi of gOf.get(k) || []) if (!inTree.has(gi)) { const g0 = (gOf.get(k) || []).find((q) => inTree.has(q)); join(gi, { a: groups[g0].id, b: groups[gi].id, cells: [xyOf(k)], len: 0, toEntry: !!groups[gi].entry, shared: true }); ch = true; } } };
        touch();
        while (inTree.size < groups.length) {
          const D = dijkstra([...treeCells]);
          let best = -1, bd = Infinity, bk = -1;
          for (const [k, gs] of gOf) for (const gi of gs) { if (inTree.has(gi)) continue; if (D.dist[k] < bd) { bd = D.dist[k]; best = gi; bk = k; } }
          if (best < 0) break;   // parte del sector sin conexión (no debería pasar)
          const path = pathTo(D, bk);
          const g0 = (gOf.get(path[0]) || []).find((q) => inTree.has(q));
          join(best, { a: groups[g0]?.id ?? null, b: groups[best].id, cells: toLX(path), len: (path.length - 1) * DIL, toEntry: !!groups[best].entry });
          touch();
        }
      }
    }
    // cruces de patrullas: celdas por donde pasan dueños distintos
    const traffic = new Map();
    for (const p of patrols) for (const [lx, ly] of p.cells) { const k = loc.get(ly * lw + lx); let t = traffic.get(k); if (!t) traffic.set(k, (t = new Set())); t.add(p.owner); }
    const crossings = [];
    {
      const ks = [...traffic.entries()].filter(([, t]) => t.size >= 2).map(([k]) => k);
      const taken = new Set();
      for (const k of ks.sort((a, b) => traffic.get(b).size - traffic.get(a).size || a - b)) {
        if (taken.has(k)) continue;
        for (const j of [k, ...nbr[k]]) taken.add(j);
        crossings.push({ ...pt(k), owners: [...traffic.get(k)].sort() });
      }
    }

    // ---- caza: depredador → presas de su dieta (aquí o de paso)
    const hunting = [];
    owners.forEach((o, i) => {
      const D = DIET[o.spec]; if (!D || !o.mobile) return;
      const preyOwners = owners.map((p, j) => (D.prey.includes(p.spec) ? j : -1)).filter((j) => j >= 0);
      if (preyOwners.length) {
        const Dp = from(o.home);
        for (const j of preyOwners) {
          const pk = owners[j].home; if (Dp.dist[pk] > o.rad * 3) continue;
          const fk = feedK.find((k, q) => k >= 0 && feeding[q].for.includes(owners[j].spec)) ?? pk;
          hunting.push({ id: `${s.id}.caza${hunting.length + 1}`, ...pt(fk >= 0 ? fk : pk), r: Math.max(2, owners[j].rad) * DIL, pred: o.spec, predOwner: o.id, prey: [owners[j].spec], preyOwner: owners[j].id, kind: 'presa', when: D.night ? 'noche' : o.when });
        }
      }
      if (!hunting.some((h) => h.predOwner === o.id)) {
        // sin presas a mano: el sitio más abierto de su territorio, donde entran las de paso
        let best = -1, bo = -1; for (let k = 0; k < n; k++) if (terr[k] === i && open[k] > bo) { bo = open[k]; best = k; }
        if (best >= 0) hunting.push({ id: `${s.id}.caza${hunting.length + 1}`, ...pt(best), r: o.rad * DIL, pred: o.spec, predOwner: o.id, prey: D.prey.slice(), preyOwner: null, kind: 'abierto', when: D.night ? 'noche' : o.when });
      }
    });

    // ---- rutas de huida: cada grupo a dos entradas distintas, rodeando a sus cazadores
    const escapes = [];
    const predTerr = (spec) => owners.map((p, j) => (DIET[p.spec]?.prey.includes(spec) ? j : -1)).filter((j) => j >= 0);
    const entryK = entries.map((e) => e.k);
    owners.forEach((o, i) => {
      if (!o.mobile || !entryK.length) return;
      const danger = new Set(predTerr(o.spec));
      const D = dijkstra([o.home], (j) => (terr[j] >= 0 && danger.has(terr[j]) ? 4 : 0));
      const byD = entries.map((e, q) => [D.dist[e.k], q]).filter(([d]) => isFinite(d)).sort((a, b) => a[0] - b[0]);
      const pickE = [];
      for (const [, q] of byD) { if (pickE.length >= 2) break; if (pickE.some((p) => entries[p].id === entries[q].id)) continue; pickE.push(q); }
      for (const q of pickE) {
        const p = pathTo(D, entries[q].k); if (!p) continue;
        escapes.push({ id: `${s.id}.huida${escapes.length + 1}`, owner: o.id, spec: o.spec, to: entries[q].id, toSector: entries[q].to, cells: toLX(p), len: (p.length - 1) * DIL, avoids: [...danger].map((j) => owners[j].id), throughDanger: p.filter((k) => terr[k] >= 0 && danger.has(terr[k])).length });
      }
    });

    // ---- emboscadas: bocacalles y esquinas junto a las rondas, mirando a la ruta
    const ambush = [];
    {
      const onRoute = new Set(traffic.keys());
      const cand = [];
      for (let k = 0; k < n; k++) {
        if (onRoute.has(k) || used.has(k)) continue;
        for (const j of nbr[k]) {
          if (!onRoute.has(j)) continue;
          // la celda de la ruta es un cruce o una esquina: quien pasa no ve el hueco hasta estar encima
          const turn = nbr[j].length >= 3 || (nbr[j].length === 2 && (cells[nbr[j][0]] - cells[j]) !== (cells[j] - cells[nbr[j][1]]));
          if (!turn) continue;
          const score = traffic.get(j).size * 2 + (nbr[k].length === 1 ? 2 : 0) + (clear[k] >= 0.9 ? 1 : 0);
          cand.push([score, k, j]);
          break;
        }
      }
      cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const pool = Object.keys(SPECIES).filter((id) => (SPECIES[id].day?.beh || []).concat(SPECIES[id].night?.beh || []).includes('emboscador') && (SPECIES[id].biomes || []).includes(def.biome));
      const near = (k) => ambush.some((a) => Math.hypot(a.lx - xyOf(k)[0], a.ly - xyOf(k)[1]) < 3);
      for (const [, k, j] of cand) {
        if (ambush.length >= 6 || near(k)) continue;
        const [lx, ly] = xyOf(k), [jx, jy] = xyOf(j);
        ambush.push({ id: `${s.id}.acecho${ambush.length + 1}`, ...pt(k), facing: [jx - lx, jy - ly], cover: nbr[k].length === 1 ? 'callejon' : veg ? 'vegetacion' : 'esquina', watches: [...traffic.get(j)].sort(), for: pool });
      }
      for (const o of owners) if (o.type === 'emboscada') ambush.push({ id: `${s.id}.acecho${ambush.length + 1}`, ...pt(o.home), facing: [0, 0], cover: 'existente', watches: [], for: [o.spec], owner: o.id });
    }

    // ---- refugios naturales para animales: huecos donde uno grande no cabe
    const animalRefuges = [];
    {
      const preds = owners.filter((o) => DIET[o.spec] || (SPECIES[o.spec]?.rad || 0) >= 1).map((o) => o.home);
      const Dp = preds.length ? dijkstra(preds) : null;
      const small = Object.keys(SPECIES).filter((id) => (SPECIES[id].critter || DIET.lobo.prey.includes(id)) && (SPECIES[id].biomes || []).includes(def.biome));
      const cand = cells.map((_, k) => k).filter((k) => !used.has(k) && clear[k] > 0 && clear[k] < MINOTAUR.r && (!Dp || Dp.dist[k] >= 4));
      const cand2 = cand.length ? cand : dead.filter((k) => !used.has(k) && (!Dp || Dp.dist[k] >= 4));
      for (const k of this._spread(cand2, 3, 3, xyOf)) animalRefuges.push({ id: `${s.id}.madriguera${animalRefuges.length + 1}`, ...pt(k, { r: 0.4 }), cover: clear[k] < MINOTAUR.r ? 'estrecho' : 'callejon', clear: clear[k], for: small });
    }

    // ---- enfrentamientos antes de que llegue el jugador (azar propio)
    const rng = makeRng((hashString(`${w.seed >>> 0}:exp01b:eco:${s.id}`) ^ 0x3c0de) >>> 0);
    const clashes = [];
    {
      const pairs = [];
      for (let i = 0; i < owners.length; i++) for (let j = 0; j < owners.length; j++) {
        if (i === j) continue;
        const a = owners[i], b = owners[j];
        if (!a.mobile) continue;
        if (DIET[a.spec]?.prey.includes(b.spec)) pairs.push(['caza', i, j]);
        else if (i < j && (RIVALS[a.spec]?.includes(b.spec) || RIVALS[b.spec]?.includes(a.spec)) && b.mobile) pairs.push(['rivales', i, j]);
        else if (b.type === 'carrona' && SCAVENGERS.includes(a.spec) && a.spec !== b.spec) pairs.push(['disputa', i, j]);
      }
      rng.shuffle(pairs);
      const want = Math.min(pairs.length, 1 + Math.floor((def.danger || 1) / 2));
      const usedO = new Set();
      for (const [kind, i, j] of pairs) {
        if (clashes.length >= want) break;
        if (usedO.has(i) || usedO.has(j)) continue;
        const a = owners[i], b = owners[j];
        // dónde: un cruce de sus rondas; si no, la frontera entre las dos casas
        let at = crossings.find((c) => c.owners.includes(a.id) && c.owners.includes(b.id));
        let k;
        if (at) k = loc.get(at.ly * lw + at.lx);
        else { const p = pathTo(from(a.home), b.home); if (!p) continue; k = p[Math.floor(p.length / 2)]; }
        const states = kind === 'caza' ? ['acecho', 'persecucion', 'presa_abatida', 'presa_herida'] : kind === 'rivales' ? ['amenaza', 'pelea', 'retirada_herido'] : ['carrona_disputada', 'pelea'];
        const estado = states[rng.int(states.length)];
        const victim = kind === 'caza' ? b.spec : estado === 'retirada_herido' ? (rng.chance(0.5) ? a.spec : b.spec) : null;
        clashes.push({
          id: `${s.id}.choque${clashes.length + 1}`, kind, estado, ...pt(k),
          a: { spec: a.spec, owner: a.id }, b: { spec: b.spec, owner: b.id },
          // un animal herido que en el futuro se podrá salvar (no hostil y no un depredador)
          herido: /herid|abatida/.test(estado) ? victim : null,
          rescatable: !!victim && /herid/.test(estado) && !DIET[victim] && !SPECIES[victim]?.sessile,
          when: DIET[a.spec]?.night ? 'noche' : 'siempre',
        });
        usedO.add(i); usedO.add(j);
      }
      // nadie se cruza aquí: un intruso de un sector vecino entra en el territorio de alguien
      if (!clashes.length && owners.length) {
        const nb = entries.map((e) => e.to).filter((id) => id && w.sectorById.get(id)).sort();
        const opts = [];
        owners.forEach((b) => {
          for (const id of Object.keys(DIET).sort()) if (DIET[id].prey.includes(b.spec) && SPECIES[id]) opts.push(['caza', id, b]);
          for (const id of (RIVALS[b.spec] || [])) if (SPECIES[id]) opts.push(['rivales', id, b]);
        });
        if (opts.length) {
          const [kind, spec, b] = opts[rng.int(opts.length)];
          const states = kind === 'caza' ? ['acecho', 'presa_herida'] : ['amenaza', 'retirada_herido'];
          const estado = states[rng.int(states.length)];
          const victim = /herid/.test(estado) ? b.spec : null;
          clashes.push({ id: `${s.id}.choque1`, kind, estado, ...pt(b.home), a: { spec, owner: null, intruso: true, from: nb.length ? nb[rng.int(nb.length)] : null }, b: { spec: b.spec, owner: b.id }, herido: victim, rescatable: !!victim && !DIET[victim] && !SPECIES[victim]?.sessile, when: DIET[spec]?.night ? 'noche' : 'siempre' });
        }
      }
    }

    // ---- aparición nocturna: lejos de refugios, entradas y bajadas
    const night = [];
    {
      const safe = [...entryK];
      for (const q of w.refugios?.list || []) if (q.sid === s.id || (q.floor === f && kAt(q.x, q.y) >= 0 && R[Math.floor(q.y / DIL) * lw + Math.floor(q.x / DIL)] === s.n)) safe.push(kAt(q.x, q.y));
      const D = dijkstra(safe.filter((k) => k >= 0));
      const cand = cells.map((_, k) => k).filter((k) => D.dist[k] >= 5 && D.dist[k] < Infinity && !used.has(k));
      cand.sort((a, b) => D.dist[b] - D.dist[a] || a - b);
      const want = 2 + Math.min(3, Math.floor((def.danger || 1) / 2));
      for (const k of this._spread(cand, want, 4, xyOf)) night.push({ id: `${s.id}.noche${night.length + 1}`, ...pt(k), r: 2 * DIL, weight: +Math.min(1, (D.dist[k] / 12) * ((def.danger || 1) / 5 + 0.4)).toFixed(2), farFromSafe: D.dist[k] * DIL });
    }

    // celdas del territorio en la caja lógica (para pintar o consultar)
    const terrMap = new Int16Array(L.w * L.h).fill(-1);
    for (let k = 0; k < n; k++) { const [lx, ly] = xyOf(k); terrMap[(ly - L.y0) * L.w + (lx - L.x0)] = terr[k]; }

    return {
      sid: s.id, floor: f, biome: def.biome, tile: def.tile ?? null, danger: def.danger || 1, region: s.id.slice(0, 3),
      box: { x0: L.x0, y0: L.y0, w: L.w, h: L.h }, nCells: n,
      graph: { nodes: nodes.map(({ k, ks, ...r }) => r), edges, entries: entries.map(({ k, ...r }) => r) },
      territories, terrMap, patrols, patrolLinks, crossings, hunting, rest, lairs, water, escapes, ambush, clashes, night, feeding, animalRefuges,
      // para la red de minotauros
      _hub: (() => { let best = -1, bs = -1; const c = s.center || { x: this.cx(cells[0]), y: this.cy(cells[0]) }; for (let k = 0; k < n; k++) { if (clear[k] < MINOTAUR.r || ceil[k] < MINOTAUR.crouchCeil) continue; const sc = clear[k] * 3 + open[k] + (ceil[k] >= MINOTAUR.ceil ? 4 : 0) - Math.hypot(this.cx(cells[k]) - (c.x ?? c[0]), this.cy(cells[k]) - (c.y ?? c[1])) / 40; if (sc > bs) { bs = sc; best = cells[k]; } } return best; })(),
    };
  }

  /** Hasta `want` celdas repartidas (las primeras de la lista mandan; separación mínima en celdas). */
  _spread(ks, want, minD, xyOf, avoid = []) {
    const out = [], pts = avoid.filter((k) => k >= 0).map(xyOf);
    for (const k of ks) {
      if (out.length >= want) break;
      const [x, y] = xyOf(k);
      if (pts.some(([px, py]) => Math.hypot(px - x, py - y) < minD)) continue;
      out.push(k); pts.push([x, y]);
    }
    return out;
  }

  /* ------------------------------------------------ minotauros aventureros */
  _minotaur() {
    const w = this.w, X = this.X, lw = X.lw, DIL = this.DIL;
    const secN = new Map(w.sectors.map((s) => [s.n, s]));
    const fits = (f, li) => this.clearAt(f, li) >= MINOTAUR.r && this.ceilAt(f, li) >= MINOTAUR.ceil;
    const hubs = {};
    for (const [sid, S] of Object.entries(this.sectors)) if (S._hub >= 0) hubs[sid] = { li: S._hub, f: S.floor, lx: S._hub % lw, ly: Math.floor(S._hub / lw), x: this.cx(S._hub), y: this.cy(S._hub), clear: this.clearAt(S.floor, S._hub) };
    // camino en un plano entre dos celdas, sólo por los sectores permitidos (+ celdas del paso)
    const path = (f, from, to, allowN, extra) => {
      const G = X.grid[f], R = X.region[f];
      const ok = (li) => extra.has(li) || (this.passV(G[li]) && allowN.has(R[li]));
      const dist = new Map([[from, 0]]), prev = new Map(), H = new Heap();
      H.push(0, from);
      while (H.size) {
        const k = H.pop(), d = dist.get(k);
        if (k === to) break;
        for (const [dx, dy] of N4) {
          const j = k + dx + dy * lw; if (!ok(j)) continue;
          const nd = d + 1 + (fits(f, j) || extra.has(j) ? 0 : 40);
          if (nd < (dist.get(j) ?? Infinity)) { dist.set(j, nd); prev.set(j, k); H.push(nd, j); }
        }
      }
      if (!dist.has(to)) return null;
      const p = []; for (let q = to; q !== undefined; q = prev.get(q)) p.push(q);
      return p.reverse();
    };
    const routes = [], blocked = [];
    for (const r of w.links || []) {
      if (!r.ok) continue;
      const A = w.sectorById.get(r.a), B = w.sectorById.get(r.b);
      const ha = hubs[r.a], hb = hubs[r.b];
      if (!A || !B) { blocked.push({ link: r.id, why: r.type === 'sealed' ? 'sellado: lleva a una región que todavía no existe' : 'Región 1 (fuera de esta capa)' }); continue; }
      if (!ha || !hb) { blocked.push({ link: r.id, why: `${!ha ? r.a : r.b}: ningún sitio donde quepa (holgura o techo)` }); continue; }
      const extra = new Set((r.cells || []).map(([x, y]) => y * lw + x));
      const allow = new Set([A.n, B.n]);
      let parts;
      if (A.floor === B.floor) {
        const p = path(A.floor, ha.li, hb.li, allow, extra);
        parts = p ? [[A.floor, p]] : null;
      } else {
        // bajada: cada plano hasta la trampilla
        const h = r.hatch; if (!h) { blocked.push({ link: r.id, why: 'cambio de plano sin trampilla' }); continue; }
        const hli = h.y * lw + h.x;
        const p1 = path(A.floor, ha.li, hli, allow, new Set([...extra, hli])), p2 = path(B.floor, hli, hb.li, allow, new Set([...extra, hli]));
        parts = p1 && p2 ? [[A.floor, p1], [B.floor, p2]] : null;
      }
      if (!parts) { blocked.push({ link: r.id, why: 'sin camino' }); continue; }
      const pinch = [];
      let len = 0, minClear = 9, minCeil = 99;
      for (const [f, p] of parts) {
        len += (p.length - 1) * DIL;
        for (const li of p) {
          if (extra.has(li) && LINK_NEEDS[r.type] && r.type !== 'vertical') continue;   // el propio paso: lo dice `needs`
          const c = this.clearAt(f, li), h = this.ceilAt(f, li);
          minClear = Math.min(minClear, c); minCeil = Math.min(minCeil, h);
          if (c < MINOTAUR.r || h < MINOTAUR.ceil) pinch.push({ f, lx: li % lw, ly: Math.floor(li / lw), x: this.cx(li), y: this.cy(li), clear: c, ceil: Math.min(99, h), why: c < MINOTAUR.r ? 'estrecho' : h >= MINOTAUR.crouchCeil ? 'agachado' : 'techo bajo', sid: secN.get(X.region[f][li])?.id || null });
        }
      }
      routes.push({
        id: `mino.${r.id}`, link: r.id, a: r.a, b: r.b, type: r.type || 'paso', vertical: A.floor !== B.floor,
        // lo que pide el paso, sea cual sea la talla: despejar el derrumbe, abrir, encontrarlo…
        needs: LINK_NEEDS[r.type] || null,
        cells: parts.map(([f, p]) => ({ f, cells: p.map((li) => [li % lw, Math.floor(li / lw)]) })),
        len, minClear, minCeil: Math.min(99, minCeil), fits: pinch.length === 0, crouch: pinch.length > 0 && pinch.every((q) => q.why === 'agachado'), pinch,
      });
    }
    // recorridos por región: de sector en sector siguiendo los pasos (con vuelta atrás)
    const tours = [];
    for (const reg of [...new Set(Object.values(this.sectors).map((S) => S.region))].sort()) {
      const sids = Object.keys(this.sectors).filter((id) => this.sectors[id].region === reg && hubs[id]).sort();
      if (!sids.length) continue;
      const adj = new Map(sids.map((id) => [id, []]));
      for (const q of routes) if (adj.has(q.a) && adj.has(q.b)) { adj.get(q.a).push(q); adj.get(q.b).push(q); }
      const seen = new Set([sids[0]]), steps = [];
      const dfs = (id) => { for (const q of adj.get(id)) { const o = q.a === id ? q.b : q.a; if (seen.has(o)) continue; seen.add(o); steps.push({ route: q.id, from: id, to: o }); dfs(o); steps.push({ route: q.id, from: o, to: id, back: true }); } };
      dfs(sids[0]);
      const rs = new Map(routes.map((q) => [q.id, q]));
      tours.push({ id: `mino.recorrido.${reg}`, region: reg, start: sids[0], sectors: [...seen], steps, len: steps.reduce((a, st) => a + rs.get(st.route).len, 0), fits: steps.every((st) => rs.get(st.route).fits), pinches: [...new Set(steps.filter((st) => !rs.get(st.route).fits).map((st) => st.route))] });
    }
    return { size: { ...MINOTAUR }, hubs, routes, blocked, tours };
  }
}

/**
 * Comprobaciones (para la prueba y para la EXP-02): devuelve una lista de
 * problemas (vacía = bien). Rutas continuas y cerradas, puntos sobre suelo
 * del sector, territorios no vacíos, huidas que acaban en una entrada.
 */
export function validateEcoPrep(E, w, T) {
  const bad = [];
  if (!E) return ['sin capa'];
  const X = w.xl, lw = X.lw;
  const adj = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  const floorAt = (f, lx, ly) => { const v = X.grid[f][ly * lw + lx]; return v === T.FLOOR || v === T.DOOR || v === T.HATCH_DOWN || v === T.HATCH_UP || v === T.EXIT; };
  for (const [sid, S] of Object.entries(E.sectors)) {
    const s = w.sectorById.get(sid);
    const inSec = (lx, ly) => X.region[S.floor][ly * lw + lx] === s.n && floorAt(S.floor, lx, ly);
    for (const p of S.patrols) {
      if (p.existing) continue;
      for (let i = 1; i < p.cells.length; i++) if (!adj(p.cells[i - 1], p.cells[i])) { bad.push(`${p.id}: ruta cortada en ${i}`); break; }
      const a = p.cells[0], z = p.cells[p.cells.length - 1];
      if (a[0] !== z[0] || a[1] !== z[1]) bad.push(`${p.id}: no vuelve a casa`);
      if (!p.cells.every(([x, y]) => inSec(x, y))) bad.push(`${p.id}: sale del sector`);
    }
    for (const e of S.escapes) {
      for (let i = 1; i < e.cells.length; i++) if (!adj(e.cells[i - 1], e.cells[i])) { bad.push(`${e.id}: huida cortada`); break; }
      const z = e.cells[e.cells.length - 1];
      if (!S.graph.entries.some((q) => q.lx === z[0] && q.ly === z[1])) bad.push(`${e.id}: no acaba en una entrada`);
    }
    for (const e of S.patrolLinks) for (let i = 1; i < e.cells.length; i++) if (!adj(e.cells[i - 1], e.cells[i])) { bad.push(`${sid}: enlace de rondas cortado`); break; }
    const nGroups = S.patrols.filter((p) => p.cells.length).length + S.graph.entries.length;
    if (nGroups > 1 && S.patrolLinks.length !== nGroups - 1) bad.push(`${sid}: red de rondas sin conectar (${S.patrolLinks.length + 1}/${nGroups})`);
    for (const e of S.graph.edges) for (let i = 1; i < e.cells.length; i++) if (!adj(e.cells[i - 1], e.cells[i])) { bad.push(`${sid}: tramo cortado`); break; }
    for (const key of ['rest', 'water', 'ambush', 'clashes', 'night', 'feeding', 'animalRefuges', 'hunting', 'crossings']) for (const q of S[key]) if (!inSec(q.lx, q.ly)) bad.push(`${q.id || key}: fuera del suelo del sector`);
    for (const t of S.territories) if (!t.cells) bad.push(`${t.id}: territorio vacío`);
  }
  for (const q of E.minotaur.routes) for (const part of q.cells) for (let i = 1; i < part.cells.length; i++) if (!adj(part.cells[i - 1], part.cells[i])) { bad.push(`${q.id}: ruta de minotauro cortada`); break; }
  return bad;
}
