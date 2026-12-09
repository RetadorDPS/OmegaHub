/* =============================================================
   Misión 4B — Capa lógica de exploración (ADR-015).

   Determinista con la semilla y con flujos de azar PROPIOS ('m4b:…'): no
   consume el azar de la Región 1, de la expansión (M3) ni de los biomas
   (M4A). Se ejecuta una vez al construir el mundo, DESPUÉS de todo lo
   anterior, así que nada de lo que ya existía cambia de sitio:

   1. Salas secretas. Busca en el laberinto lógico de cada sector "bolsas":
      un trozo de 1–24 celdas que sólo se comunica con el resto por UNA celda
      de pasillo recta (punto de articulación, algoritmo de Tarjan) y que no
      contiene nada de la M3 (cofres, restos, vetas, criaturas, entradas,
      escaleras). En esa celda pone un portón oculto del motor (se ve y se
      dibuja en el mapa como muro hasta que se abre). Dentro, un alijo o una
      cámara del tesoro. La forma de abrirlo depende del bioma (SECRET_KINDS).
   2. Puntos de interés nuevos: recursos (comunes y raros), restos de
      exploradores, esqueletos, campamentos, inscripciones, altares,
      mecanismos y piedras de símbolos.
   3. Peligros ambientales con su señal.
   4. Criaturas guardianas (tesoro y recurso raro): puntos de aparición
      nuevos que src/expansion.js añade al final de la lista (las partidas
      guardadas conservan sus índices).

   Las celdas físicas de las salas secretas quedan en `w.ex.mask`: la capa
   de biomas (M4A) las trata como muro, así su vestido y sus obstáculos son
   exactamente los de antes.

   Sin three.js ni DOM (también va en el archivo único y en las pruebas).
   ============================================================= */
import { makeRng, hashString } from './rng.js';
import { GATE_BASE } from './worldx.js';
import { BIOME_EXPLORE, SECRET_KINDS, LORE, SYMBOL_IDS, RESOURCES, HAZARDS, CREATURE_RULES } from './data/exploration.js';

export const EXGEN_VERSION = 1;
const POCKET_MAX = 24;
const streamRng = (seed, key) => makeRng((hashString(`${seed >>> 0}:m4b:${key}`) ^ 0x85ebca6b) >>> 0);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function buildExploreLayer(w, K) {
  try {
    if (!w.sectors?.length || !w.xl) return (w.ex = null);
    w.ex = new ExploreLayer(w, K);
  } catch (e) {
    console.warn('capa de exploración no disponible:', e?.message || e);
    w.ex = null;
  }
  return w.ex;
}

class ExploreLayer {
  constructor(w, K) {
    this.w = w; this.T = K.T; this.FL = K.FL; this.DIL = K.DIL;
    this.version = EXGEN_VERSION;
    this.pois = [];        // puntos de interés nuevos (los de la M3 siguen en w.pois)
    this.hazards = [];
    this.secrets = [];     // { id, gate, kind, sid, cells, inner, poi }
    this.mask = [new Uint8Array(w.W * w.H), new Uint8Array(w.W * w.H)];
    this.byId = new Map();
    const X = w.xl;
    this.li = (x, y) => y * X.lw + x;
    this.ctx = new Map();
    // fase 1 (antes de la capa de biomas): salas secretas y máscara
    for (const s of w.sectors) this._carve(s);
    this.populated = false;
  }

  /** Fase 2 (después de la capa de biomas): todo lo demás, evitando sus obstáculos. */
  populate() {
    if (this.populated) return;
    this.populated = true;
    for (const s of this.w.sectors) this._sector(s);
    for (const p of this.pois) this.byId.set(p.id, p);
  }

  /** ¿Es (x, y) física de una sala secreta o de su boca? (la capa de biomas la trata como muro) */
  masked(f, i) { return this.mask[f][i] === 1; }

  /* ---------------------------------------------------------- por sector */

  _context(s) {
    const w = this.w, T = this.T, DIL = this.DIL, X = w.xl, f = s.floor, G = X.grid[f], L = s.lrect, li = this.li;
    const bio = s.def.biome, E = BIOME_EXPLORE[bio];
    if (!E) return;
    const rng = streamRng(w.seed, 'sector:' + s.id);
    const inS = (x, y) => x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h;
    const open = (x, y) => inS(x, y) && G[li(x, y)] !== T.WALL && G[li(x, y)] !== T.VOID;
    // lo que la M3 ya ocupa (celdas lógicas)
    const busy = new Set();
    const cellOf = (x, y) => li(Math.floor(x / DIL), Math.floor(y / DIL));
    for (const p of w.pois) if (p.floor === f) busy.add(cellOf(p.x, p.y));
    for (const sp of w.xspawns[s.id] || []) busy.add(cellOf(sp.x, sp.y));
    for (const h of w.hatches) if (h.x2) busy.add(cellOf(h.x, h.y));
    const seeds = [];
    for (const r of w.links) {
      if (!r.ok || !(r.a === s.id || r.b === s.id)) continue;
      const c = r.a === s.id ? r.inner?.a : r.inner?.b;
      if (c && inS(c[0], c[1])) seeds.push(c);
      if (r.hatch) seeds.push([r.hatch.x, r.hatch.y]);
    }
    for (const c of seeds) busy.add(li(c[0], c[1]));
    if (!seeds.length) return null;
    const entries = seeds.map(([x, y]) => [x * DIL + 3, y * DIL + 3]);
    // celdas lógicas de suelo alcanzables desde las entradas
    const cells = [];
    const reach = new Set();
    {
      const q = [seeds[0]]; reach.add(li(...seeds[0]));
      while (q.length) {
        const [cx, cy] = q.pop();
        if (G[li(cx, cy)] === T.FLOOR) cells.push([cx, cy]);
        for (const [dx, dy] of N4) { const nx = cx + dx, ny = cy + dy, k = li(nx, ny); if (!reach.has(k) && open(nx, ny)) { reach.add(k); q.push([nx, ny]); } }
      }
    }
    const usedPts = [];   // posiciones físicas ya usadas por la 4B (separación)
    const far = (x, y, d) => usedPts.every(([ux, uy]) => Math.hypot(ux - x, uy - y) >= d);
    const farEntry = (x, y, d) => entries.every(([ex, ey]) => Math.hypot(ex - x, ey - y) >= d);
    const farM3 = (x, y, d) => w.pois.every((p) => p.floor !== f || Math.hypot(p.x - x, p.y - y) >= d);
    const phys = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); return w.grid[f][yi * w.W + xi] === T.FLOOR; };
    const physFree = (x, y, r = 0.6) => { for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) if (w.grid[f][yy * w.W + xx] !== T.FLOOR || this.mask[f][yy * w.W + xx]) return false; return true; };
    const bioFree = (x, y, r = 0.9) => !(w.bio && w.bio.blocked?.(f, x, y, r));
    const add = (kind, x, y, extra = {}) => {
      const p = { id: `${s.id}.x${kind}${(s._xk = (s._xk || 0) + 1)}`, kind, sid: s.id, biome: bio, floor: f, x, y, danger: s.def.danger, ...extra };
      this.pois.push(p); usedPts.push([x, y]);
      return p;
    };
    return { s, f, G, L, bio, E, inS, open, busy, seeds, entries, cells, reach };
  }

  _carve(s) {
    const c = this._context(s);
    if (!c) return;
    this.ctx.set(s.id, c);
    const rng = streamRng(this.w.seed, 'secret:' + s.id), DIL = this.DIL, li = this.li;
    const farEntry = (x, y, d) => c.entries.every(([ex, ey]) => Math.hypot(ex - x, ey - y) >= d);
    const pockets = this._pockets(s, c.G, c.seeds, c.busy, c.reach, c.open);
    for (const pk of pockets) pk.sc = Math.min(pk.cells.length, 10) + rng.next() * 4 + (farEntry(pk.door[0] * DIL + 3, pk.door[1] * DIL + 3, 24) ? 3 : 0);
    pockets.sort((a, b) => b.sc - a.sc);
    const nSec = Math.min(pockets.length, s.def.danger >= 3 ? 2 : 1);
    const taken = new Set();
    let made = 0;
    for (const pk of pockets) {
      if (made >= nSec) break;
      if (pk.cells.some(([x, y]) => taken.has(li(x, y))) || taken.has(li(...pk.door))) continue;
      if (this.secrets.some((q) => q.sid === s.id && Math.hypot(q.door[0] - pk.door[0], q.door[1] - pk.door[1]) < 4)) continue;
      const kind = c.E.secrets[made % c.E.secrets.length];
      this._carveSecret(s, pk, kind, made);
      for (const [x, y] of pk.cells) taken.add(li(x, y));
      taken.add(li(...pk.door));
      made++;
    }
    c.taken = taken;
  }

  _sector(s) {
    const c = this.ctx.get(s.id);
    if (!c) return;
    const w = this.w, DIL = this.DIL, T = this.T, li = this.li;
    const { f, G, bio, E, open, busy, entries, cells, taken } = c;
    const rng = streamRng(w.seed, 'sector:' + s.id);
    const usedPts = [];   // posiciones físicas ya usadas por la 4B (separación)
    const far = (x, y, d) => usedPts.every(([ux, uy]) => Math.hypot(ux - x, uy - y) >= d);
    const farEntry = (x, y, d) => entries.every(([ex, ey]) => Math.hypot(ex - x, ey - y) >= d);
    const farM3 = (x, y, d) => w.pois.every((p) => p.floor !== f || Math.hypot(p.x - x, p.y - y) >= d);
    const phys = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); return w.grid[f][yi * w.W + xi] === T.FLOOR; };
    const physFree = (x, y, r = 0.6) => { for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) if (w.grid[f][yy * w.W + xx] !== T.FLOOR || this.mask[f][yy * w.W + xx]) return false; return true; };
    const bioFree = (x, y, r = 0.9) => !(w.bio && w.bio.blocked?.(f, x, y, r));
    const add = (kind, x, y, extra = {}) => {
      const p = { id: `${s.id}.x${kind}${(s._xk = (s._xk || 0) + 1)}`, kind, sid: s.id, biome: bio, floor: f, x, y, danger: s.def.danger, ...extra };
      this.pois.push(p); usedPts.push([x, y]);
      return p;
    };

    /* --- 1. mobiliario de las salas secretas (tesoro, disparador, pistas) --- */
    let made = 0;
    for (const sec of this.secrets) if (sec.sid === s.id) this._furnish(s, sec, rng, add, cells, physFree, bioFree, made++);

    /* --- celdas candidatas para lo demás (fuera de salas secretas) --- */
    const cand = cells.filter(([x, y]) => !taken.has(li(x, y)) && !busy.has(li(x, y)));
    const pickCell = (minSep, minEntry, test = () => true, tries = 80) => {
      for (let k = 0; k < tries && cand.length; k++) {
        const [cx, cy] = cand[rng.int(cand.length)];
        // un punto libre de la celda (pegado al muro si se puede)
        const opts = [[cx * DIL + 3, cy * DIL + 3], [cx * DIL + 1.5, cy * DIL + 3], [cx * DIL + 4.5, cy * DIL + 3], [cx * DIL + 3, cy * DIL + 1.5], [cx * DIL + 3, cy * DIL + 4.5]];
        // Mismo resultado que buscar el primer punto libre de muro y de obstáculos de bioma, pero sin
        // preguntar a la capa de biomas si ningún punto pasaría las distancias: cada pregunta construye
        // los accesorios de su bloque, y hacerlo con todos alargaba el inicio de la partida.
        const free = opts.filter(([x, y]) => physFree(x, y, 0.55));
        if (!free.some(([x, y]) => far(x, y, minSep) && farEntry(x, y, minEntry) && farM3(x, y, 3) && test(x, y, cx, cy))) continue;
        const at = free.find(([x, y]) => bioFree(x, y, 0.9));
        if (!at) continue;
        const [x, y] = at;
        if (!far(x, y, minSep) || !farEntry(x, y, minEntry) || !farM3(x, y, 3) || !test(x, y, cx, cy)) continue;
        return { x, y, lx: cx, ly: cy };
      }
      return null;
    };

    /* --- 2. peligros (lejos de entradas, refugios y escaleras) --- */
    const refuges = w.pois.filter((p) => p.kind === 'refuge' && p.sid === s.id);
    const okHaz = (x, y) => refuges.every((r) => Math.hypot(r.x - x, r.y - y) > (r.r || 5) + 6);
    const terr = (x, y) => w.bio?.terrainAt?.(f, x, y) ?? 0;
    for (const [hid, n] of E.hazards) {
      const H = HAZARDS[hid];
      for (let k = 0; k < n; k++) {
        const test = (x, y, cx, cy) => {
          if (!okHaz(x, y)) return false;
          if (hid === 'fango') return terr(x, y) === 2 || terr(x, y) === 1;           // sobre barro o agua, nunca en el camino seco
          if (hid === 'losas' || hid === 'saeteras') return this._straight(G, cx, cy, open);  // en pasillos
          return true;
        };
        const c = pickCell(14, 10, test);
        if (!c) continue;
        const hz = { id: `${s.id}.h${hid}${k + 1}`, kind: hid, sid: s.id, biome: bio, floor: f, x: c.x, y: c.y, r: H.r, visible: H.visible };
        if (hid === 'saeteras') hz.axis = open(c.lx + 1, c.ly) ? 'h' : 'v';
        this.hazards.push(hz); usedPts.push([c.x, c.y]);
      }
    }

    /* --- 3. recursos --- */
    const nNodes = Math.max(2, Math.round(E.nodes * cand.length / 100));
    const tot = E.resources.reduce((a, [, wt]) => a + wt, 0);
    for (let k = 0; k < nNodes; k++) {
      let r = rng.next() * tot, res = E.resources[0][0];
      for (const [id, wt] of E.resources) { r -= wt; if (r <= 0) { res = id; break; } }
      const c = pickCell(7, 6);
      if (!c) continue;
      add('resource', c.x, c.y, { res, amount: RESOURCES[res].rarity === 'comun' ? 2 + rng.int(2) : 1 + rng.int(2), regenDays: RESOURCES[res].rarity === 'comun' ? 2 : 3, rot: rng.next() * 6.28 });
    }
    let rare = null;
    if (E.rare) {
      // al fondo: la celda candidata más lejana de las entradas
      let best = null, bd = -1;
      for (let k = 0; k < 40; k++) {
        const c = pickCell(10, 18);
        if (!c) break;
        const d = Math.min(...entries.map(([ex, ey]) => Math.hypot(ex - c.x, ey - c.y)));
        if (d > bd) { bd = d; best = c; }
      }
      if (best) rare = add('rare', best.x, best.y, { res: E.rare, amount: 1, regenDays: 6, rot: rng.next() * 6.28 });
    }

    /* --- 4. narrativa ambiental (con propósito: junto a lo que cuenta) --- */
    const near = (tx, ty, dmin, dmax) => (x, y) => { const d = Math.hypot(tx - x, ty - y); return d >= dmin && d <= dmax; };
    const loreIdx = (key, n) => (hashString(`${w.seed}:${s.id}:${key}`) % n);
    for (const kind of E.story) {
      if (kind === 'explorer') {
        // junto a un peligro o al recurso raro: su nota avisa de lo que hay cerca
        const tgt = this.hazards.find((h) => h.sid === s.id) || rare;
        const c = (tgt && pickCell(5, 8, near(tgt.x, tgt.y, 4, 14))) || pickCell(8, 10);
        if (c) { const texts = LORE.explorer[bio] || LORE.explorer.ruinas; add('explorer', c.x, c.y, { text: texts[loreIdx('explorer', texts.length)], loot: 1, rot: rng.next() * 6.28, about: tgt?.id || null }); }
      } else if (kind === 'skeleton') {
        // la víctima de un peligro
        const hz = this.hazards.filter((h) => h.sid === s.id);
        const tgt = hz.length ? hz[rng.int(hz.length)] : null;
        const c = (tgt && pickCell(4, 8, near(tgt.x, tgt.y, 2.5, 7))) || pickCell(8, 10);
        if (c) add('skeleton', c.x, c.y, { text: LORE.skeleton[loreIdx('skeleton' + made, LORE.skeleton.length)], rot: rng.next() * 6.28, about: tgt?.id || null });
      } else if (kind === 'camp') {
        // en un callejón o una sala: un sitio defendible
        const c = pickCell(10, 12, (x, y, cx, cy) => N4.filter(([dx, dy]) => open(cx + dx, cy + dy)).length <= 1 || N4.every(([dx, dy]) => open(cx + dx, cy + dy)));
        if (c) add('camp', c.x, c.y, { text: LORE.camp[loreIdx('camp', LORE.camp.length)], loot: 2, rot: rng.next() * 6.28 });
      } else if (kind === 'inscription') {
        if (this.pois.some((p) => p.sid === s.id && p.kind === 'inscription')) continue;   // la de la puerta ya cuenta
        const c = pickCell(8, 8);
        if (c) add('inscription', c.x, c.y, { text: LORE.inscription[loreIdx('insc', LORE.inscription.length)], rot: rng.next() * 6.28 });
      } else if (kind === 'altar') {
        const c = pickCell(10, 12);
        if (c) add('altar', c.x, c.y, { text: LORE.altar[0], rot: rng.next() * 6.28 });
      }
    }

    /* --- 5. criaturas guardianas --- */
    // No se crean criaturas nuevas: una de las que ya reparte la M3 en el sector
    // (la más cercana) pasa a guardar el tesoro. Así el número de criaturas no
    // cambia (partidas guardadas, «no saturar») y siempre quedan al menos dos
    // patrullando. El guardián de plaza de la M3 no se toca.
    const sp = w.xspawns[s.id] || (w.xspawns[s.id] = []);
    const guardAt = (tx, ty, id, what) => {
      void id;
      const free = sp.filter((c) => !c.guardian && !c.guards && (c.floor ?? f) === f);
      if (free.length <= 2) return;
      for (let a = 0; a < 8; a++) {
        const ang = a * Math.PI / 4 + rng.next() * 0.3, x = tx + Math.cos(ang) * 4.5, y = ty + Math.sin(ang) * 4.5;
        if (physFree(x, y, 0.9) && bioFree(x, y, 1)) {
          let c = free[0], bd = Infinity;
          for (const q of free) { const d = Math.hypot(q.x - tx, q.y - ty); if (d < bd) { bd = d; c = q; } }
          Object.assign(c, { x, y, day: true, guards: what, gx: tx, gy: ty });
          return;
        }
      }
    };
    // sólo donde el bioma lo pide (CREATURE_RULES): en el bosque acechan, no guardan
    const CR = CREATURE_RULES[E.creatures] || {};
    const vault = CR.guardVault ? this.pois.find((p) => p.sid === s.id && p.kind === 'vault') : null;
    if (vault) { const sc = this.secrets.find((q) => q.poi === vault.id); if (sc) guardAt(sc.outer[0], sc.outer[1], `${s.id}.xg1`, vault.id); }
    if (rare && CR.guardRare) guardAt(rare.x, rare.y, `${s.id}.xg2`, rare.id);
    void phys;
  }

  _straight(G, x, y, open) {
    const h = open(x - 1, y) && open(x + 1, y) && !open(x, y - 1) && !open(x, y + 1);
    const v = open(x, y - 1) && open(x, y + 1) && !open(x - 1, y) && !open(x + 1, y);
    return h || v;
  }

  /** Bolsas que se separan del resto cerrando UNA celda recta (Tarjan iterativo, O(n)). */
  _pockets(s, G, seeds, busy, reach, open) {
    const T = this.T, li = this.li;
    const disc = new Map(), low = new Map(), size = new Map(), bad = new Map(), parent = new Map();
    const out = [];
    let time = 0;
    const root = li(...seeds[0]);
    const X = this.w.xl, LW = X.lw;
    const xy = (k) => [k % LW, (k / LW) | 0];
    const nbrs = (k) => { const [x, y] = xy(k); const r = []; for (const [dx, dy] of N4) if (open(x + dx, y + dy)) r.push(li(x + dx, y + dy)); return r; };
    const stack = [[root, nbrs(root), 0]];
    disc.set(root, time); low.set(root, time); time++;
    const cellBad = (k) => busy.has(k) || G[k] !== T.FLOOR ? 1 : 0;
    size.set(root, 1); bad.set(root, cellBad(root));
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [v, ns] = top;
      if (top[2] < ns.length) {
        const u = ns[top[2]++];
        if (!disc.has(u)) {
          parent.set(u, v); disc.set(u, time); low.set(u, time); time++;
          size.set(u, 1); bad.set(u, cellBad(u));
          stack.push([u, nbrs(u), 0]);
        } else if (u !== parent.get(v)) low.set(v, Math.min(low.get(v), disc.get(u)));
        continue;
      }
      stack.pop();
      const p = parent.get(v);
      if (p == null) continue;
      low.set(p, Math.min(low.get(p), low.get(v)));
      size.set(p, size.get(p) + size.get(v)); bad.set(p, bad.get(p) + bad.get(v));
      // v es hijo de p: si low[v] >= disc[p], quitar p separa el subárbol de v
      if (p !== root && low.get(v) >= disc.get(p) && size.get(v) <= POCKET_MAX && bad.get(v) === 0 && !busy.has(p) && G[p] === T.FLOOR) {
        const [px, py] = xy(p), [vx, vy] = xy(v);
        if (!this._straight(G, px, py, open)) continue;
        const pp = parent.get(p);
        if (pp == null) continue;
        out.push({ door: [px, py], first: [vx, vy], from: xy(pp), root: v });
      }
    }
    // celdas de cada bolsa (subárbol DFS de `root`)
    const children = new Map();
    for (const [u, p] of parent) { if (!children.has(p)) children.set(p, []); children.get(p).push(u); }
    for (const pk of out) {
      const cells = [], q = [pk.root];
      while (q.length) { const k = q.pop(); cells.push(xy(k)); for (const c of children.get(k) || []) q.push(c); }
      pk.cells = cells;
    }
    void reach;
    return out;
  }

  /** Fase 1: la boca de la bolsa pasa a ser un portón oculto; la bolsa, sala secreta. */
  _carveSecret(s, pk, kind, k) {
    const w = this.w, T = this.T, DIL = this.DIL, X = w.xl, f = s.floor, li = this.li;
    const [dx, dy] = pk.door, horiz = pk.first[1] === dy;
    const id = `${s.id}.sec${k + 1}`;
    const g = { id, kind: 'hidden', lx: dx, ly: dy, axis: horiz ? 'h' : 'v', open: 0, target: 0, link: id, a: s.id, b: s.id, name: SECRET_KINDS[kind].name, hidden: true, secret: kind, floor: f, ex: true };
    g.gi = w.gates.length;
    g.x = dx * DIL; g.y = dy * DIL;
    g.horiz = horiz;
    w.gates.push(g);
    // rejilla lógica y física: la boca es una puerta (sólo donde había suelo)
    X.grid[f][li(dx, dy)] = T.DOOR; X.gate[f][li(dx, dy)] = g.gi;
    for (let yy = 0; yy < DIL; yy++) for (let xx = 0; xx < DIL; xx++) {
      const i = (dy * DIL + yy) * w.W + dx * DIL + xx;
      if (w.grid[f][i] === T.FLOOR) { w.grid[f][i] = T.DOOR; w.doorIdx[f][i] = GATE_BASE + g.gi; }
      this.mask[f][i] = 1;
    }
    for (const [cx, cy] of pk.cells) for (let yy = 0; yy < DIL; yy++) for (let xx = 0; xx < DIL; xx++) this.mask[f][(cy * DIL + yy) * w.W + cx * DIL + xx] = 1;
    const [fx, fy] = pk.from;
    const outer = [fx * DIL + 3, fy * DIL + 3];
    const inner = [pk.first[0] * DIL + 3, pk.first[1] * DIL + 3];
    this.secrets.push({ id, gate: g.gi, kind, sid: s.id, floor: f, door: pk.door, first: pk.first, cells: pk.cells, outer, inner, size: pk.cells.length, horiz });
  }

  /** Fase 2: tesoro dentro, disparador y pistas fuera. */
  _furnish(s, sec, rng, add, cells, physFree, bioFree, k) {
    const DIL = this.DIL, f = s.floor;
    const [dx, dy] = sec.door, horiz = sec.horiz, id = sec.id;
    let deep = sec.cells[0], dd = -1;
    for (const c of sec.cells) { const d = Math.abs(c[0] - dx) + Math.abs(c[1] - dy); if (d > dd) { dd = d; deep = c; } }
    const inside = (() => {
      const cx = deep[0] * DIL + 3, cy = deep[1] * DIL + 3;
      for (const [ox, oy] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [1.8, 1.8], [-1.8, -1.8]]) if (this._physFloor(f, cx + ox, cy + oy, 0.5)) return [cx + ox, cy + oy];
      return [cx, cy];
    })();
    const big = sec.size >= 4 && (s.def.danger >= 3 || ['ruinas', 'fortaleza', 'cavernas'].includes(s.def.biome));
    const treasure = add(big && !this.pois.some((p) => p.sid === s.id && p.kind === 'vault') ? 'vault' : 'cache', inside[0], inside[1], { secret: id, tier: Math.min(3, 1 + Math.ceil(s.def.danger / 2)), rot: horiz ? (sec.first[0] > dx ? Math.PI : 0) : (sec.first[1] > dy ? -Math.PI / 2 : Math.PI / 2) });
    sec.poi = treasure.id;
    const doorC = [dx * DIL + 3, dy * DIL + 3];
    const towardOut = [Math.sign(sec.outer[0] - doorC[0]), Math.sign(sec.outer[1] - doorC[1])];
    const trig = [doorC[0] + towardOut[0] * 3.4, doorC[1] + towardOut[1] * 3.4];
    const kind = sec.kind;
    const trigger = add(kind === 'combinacion' ? 'mystery' : kind === 'escombro' ? 'blocked' : 'secret', trig[0], trig[1], { secret: id, how: kind, gate: sec.gate, face: [-towardOut[0], -towardOut[1]], req: kind === 'escombro' ? { level: Math.max(2, s.def.danger) } : null });
    const wallPick = (dmin, dmax, tries) => {
      const opts = cells.filter(([x, y]) => { const d = Math.hypot(x * DIL + 3 - doorC[0], y * DIL + 3 - doorC[1]); return d > dmin && d < dmax; });
      for (let t = 0; t < tries && opts.length; t++) {
        const [cx, cy] = opts[rng.int(opts.length)];
        const at = this._wallSpot(f, cx, cy);
        if (!at || !physFree(at[0], at[1], 0.4) || !bioFree(at[0], at[1], 0.8) || this.pois.some((p) => p.floor === f && Math.hypot(p.x - at[0], p.y - at[1]) < 3)) continue;
        return at;
      }
      return null;
    };
    if (kind === 'piedra') {
      // el sillar marcado está en otro sitio del sector (8–30 u de la puerta)
      const at = wallPick(8, 30, 40);
      if (at) add('mechanism', at[0], at[1], { secret: id, gate: sec.gate, face: at[2] });
      else { sec.kind = 'grieta'; trigger.how = 'grieta'; }
    }
    if (kind === 'combinacion') {
      // tres piedras con símbolo cerca de la puerta, y una inscripción con el orden
      const order = rng.shuffle(SYMBOL_IDS.slice()).slice(0, 3);
      const shown = rng.shuffle(order.slice());
      const spots = [];
      for (let t = 0; t < 3; t++) { const at = wallPick(4, 22, 60); if (!at) break; spots.push(at); add('symbol', at[0], at[1], { secret: id, gate: sec.gate, sym: shown[t], face: at[2] }); }
      const insc = spots.length === 3 ? wallPick(6, 28, 40) : null;
      if (!insc) {  // sin sitio: se abre por contacto, como una grieta
        sec.kind = 'grieta'; trigger.kind = 'secret'; trigger.how = 'grieta';
        this.pois = this.pois.filter((p) => !(p.kind === 'symbol' && p.secret === id));
      } else {
        sec.order = order;
        const words = order.map((o) => LORE.symbolWords[o]);
        add('inscription', insc[0], insc[1], { secret: id, face: insc[2], text: `Bajo un ojo abierto, tres signos y unas palabras: «primero ${words[0]}, después ${words[1]}, al final ${words[2]}».`, order });
      }
    }
    void k;
  }

  _physFloor(f, x, y, r) {
    const w = this.w, T = this.T;
    for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) if (w.grid[f][yy * w.W + xx] !== T.FLOOR) return false;
    return true;
  }

  /** Un punto pegado a un muro dentro de la celda lógica (cx, cy): [x, y, [nx, ny]] (normal hacia el pasillo). */
  _wallSpot(f, cx, cy) {
    const w = this.w, T = this.T, DIL = this.DIL;
    const c = [cx * DIL + 3, cy * DIL + 3];
    for (const [dx, dy] of N4) {
      // avanza hasta el muro físico y se queda a 0,7 u de él
      for (let d = 0.5; d < 4; d += 0.25) {
        const x = c[0] + dx * d, y = c[1] + dy * d;
        if (w.grid[f][Math.floor(y) * w.W + Math.floor(x)] !== T.FLOOR) {
          const px = c[0] + dx * (d - 0.75), py = c[1] + dy * (d - 0.75);
          if (d > 1.2) return [px, py, [-dx, -dy]];
          break;
        }
      }
    }
    return null;
  }

  /* ---------------------------------------------------------- consultas */

  hazardAt(f, x, y) {
    for (const h of this.hazards) if (h.floor === f && Math.hypot(h.x - x, h.y - y) < h.r) return h;
    return null;
  }

  poisIn(f, x0, y0, x1, y1) { return this.pois.filter((p) => p.floor === f && p.x >= x0 && p.y >= y0 && p.x < x1 && p.y < y1); }
}
