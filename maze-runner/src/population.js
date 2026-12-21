import {newcomers} from "./habitats.js";
/* =============================================================
   Misión 6B (parte 1, §18–26) — Población de las Ruinas Exteriores.

   Capa lógica determinista con la semilla y con su PROPIO flujo de azar
   ('m6b:pop:<sector>'). Se construye la ÚLTIMA (después de la expansión,
   la exploración, los biomas y el parkour), así que nada de lo que ya
   existía cambia de sitio ni de azar: la Región 1 y las partidas guardadas
   quedan intactas (tools/test-sectors.mjs, tools/test-oldsave.mjs).

   Por sector decide ENCUENTROS naturales (§19), con densidad según el
   peligro y el tamaño (§20):
     · manada         un grupo con jefe (lobos, zancudos, murciélagos), en
                      su guarida o de paso;
     · guarida        una especie en su cubil al fondo de un callejón, con
                      señales de peligro y un alijo dentro (§24);
     · pasto          presas o herbívoros comiendo en un claro;
     · carroña        carroñeros comiendo junto a unos restos que ya existían;
     · cofre vigilado una criatura guardiana junto a un cofre de la M3;
     · emboscada      un emboscador solo en un pasillo;
     · durmiente      una criatura solitaria dormida en un callejón.
   Y rellena los CALLEJONES SIN SALIDA (§25) que nadie ocupaba: alijos
   pequeños, guaridas o durmientes. Un callejón vacío es la excepción.

   Resultado en w.pop (sin three.js ni DOM: también corre en Node):
     spawns[sid]  puntos de aparición (src/expansion.js los añade al final
                  de la lista de criaturas, con ids `${sid}.p…`)
     lairs, stashes, encounters, dead (estadística de callejones)
   ============================================================= */
import { makeRng, hashString } from './rng.js';
import { SPECIES, speciesFor } from './data/species.js';

export const POP_VERSION = 1;
// M6C (E2): nombres de los alfas (uno por bioma), originales
const ALPHA_NAMES = {
  bosque: ['Corteza Vieja', 'Crin de Ceniza', 'el Musgoso'],
  pantano: ['Boca de Lodo', 'la Viuda del Juncal', 'Ojo Turbio'],
  ruinas: ['Rompehuesos', 'el Tuerto', 'Cicatriz'],
  cavernas: ['la Madre Blanca', 'el Sordo', 'Colmillo Ciego'],
  fortaleza: ['el Herrumbroso', 'Viejo Martillo', 'la Cerrojo'],
};
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const streamRng = (seed, key) => makeRng((hashString(`${seed >>> 0}:m6b:pop:${key}`) ^ 0x2c1b3c6d) >>> 0);

// qué tipo de encuentro admite cada especie
const ENC_OF = {
  lobo: ['manada', 'guarida'], jabali: ['pasto', 'guarida'], liebre: ['pasto'], caiman: ['guarida', 'emboscada'],
  sapo: ['guarida', 'pasto'], zancudo: ['manada'], centinela: ['cofre'], carronero: ['carrona', 'guarida'],
  ciempies: ['emboscada', 'guarida'], reptador: ['durmiente', 'emboscada', 'guarida'], escarabajo: ['cofre'],
  ariete: ['pasto', 'guarida'], guardia: ['cofre', 'guarida'], murcielago: ['manada'], hongo: ['pasto'],
};

export function buildPopulation(w, K) {
  try {
    if (!w.sectors?.length || !w.xl) return (w.pop = null);
    w.pop = new Population(w, K);
  } catch (e) {
    console.warn('población no disponible:', e?.message || e);
    w.pop = null;
  }
  return w.pop;
}

class Population {
  constructor(w, K) {
    this.w = w; this.T = K.T; this.DIL = K.DIL;
    this.version = POP_VERSION;
    this.spawns = {};
    this.lairs = [];
    this.stashes = [];
    this.encounters = [];
    this.dead = { total: 0, filled: 0, bySector: {} };
    this.byId = new Map();
    // M6C (E2): capa 2 (especies nuevas), con su propio azar y sus ids `${sector}.e…`;
    // se reúne aparte y va al FINAL de cada lista: nada de la capa 1 cambia de orden
    this.spawns2 = {};
    this._l2 = { lairs: [], encounters: [] };
    const prev = w.pkCtx; w.pkCtx = null;
    try { for (const s of w.sectors) this._sector(s); } finally { w.pkCtx = prev; }
    this.lairs.push(...this._l2.lairs); this.encounters.push(...this._l2.encounters);
    delete this._l2;
    this._alphas();
    if (w.art053) this.visitors = newcomers(w, this.allSpawns());
    for (const q of [...this.lairs, ...this.stashes]) this.byId.set(q.id, q);
  }

  /** EXP-01B: lo que se talla después de la población (espacios, refugios, vestido…)
      reserva suelo en la capa de biomas, y al rehacerse ese bloque puede caer un
      obstáculo nuevo encima de una aparición ya elegida (semilla 7, r03.s06). Al
      final de World.build, cada aparición que quede en suelo bloqueado se mueve al
      punto libre más cercano de su sector (mismo id, sin azar; nada más cambia). */
  settle() {
    const w = this.w, T = this.T, moved = [];
    const prev = w.pkCtx; w.pkCtx = null;
    try {
      for (const sp of this.allSpawns()) {
        const f = sp.floor || 0;
        if (!w.circleBlocked(f, sp.x, sp.y, 0.4)) continue;
        const reg = w.region[f][Math.floor(sp.y) * w.W + Math.floor(sp.x)];
        const ok = (x, y) => {
          if (x < 1 || y < 1 || x >= w.W - 1 || y >= w.H - 1) return false;
          const i = Math.floor(y) * w.W + Math.floor(x);
          if (w.grid[f][i] !== T.FLOOR || w.region[f][i] !== reg || w.ex?.masked?.(f, i)) return false;
          return !w.circleBlocked(f, x, y, 0.6);
        };
        let hit = null;
        for (let r = 0.5; r <= 6 && !hit; r += 0.5) {
          const n = Math.max(8, Math.round(r * 8));
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2, x = sp.x + Math.cos(a) * r, y = sp.y + Math.sin(a) * r;
            if (ok(x, y)) { hit = [x, y]; break; }
          }
        }
        if (hit) {
          const ox = sp.x, oy = sp.y;
          moved.push(sp.id); sp.x = Math.round(hit[0] * 100) / 100; sp.y = Math.round(hit[1] * 100) / 100;
          // el encuentro de ese grupo se mueve con él (si estaba centrado en la aparición)
          for (const e of this.encounters) if (e.members?.includes(sp.id) && e.floor === f && Math.abs(e.x - ox) < 0.01 && Math.abs(e.y - oy) < 0.01) { e.x = sp.x; e.y = sp.y; }
        }
      }
    } finally { w.pkCtx = prev; }
    this.settled = moved;
    return moved;
  }

  /** Todos los puntos de aparición, en orden estable (sector, luego k; la capa 2 al final). */
  allSpawns() {
    const out = [];
    for (const s of this.w.sectors) for (const sp of this.spawns[s.id] || []) out.push(sp);
    for (const s of this.w.sectors) for (const sp of this.spawns2[s.id] || []) out.push(sp);
    if (this.visitors) out.push(...this.visitors);
    return out;
  }

  _sector(s) {
    const w = this.w, T = this.T, DIL = this.DIL, X = w.xl, f = s.floor, G = X.grid[f];
    const L = s.lr || s.lrect; if (!L) return;
    const def = s.def, biome = def.biome, danger = def.danger || 1;
    const pool = speciesFor(biome, danger);
    const sp = (this.spawns[s.id] = []);
    if (!pool.length) return;
    const rng = streamRng(w.seed, s.id);
    const li = (x, y) => y * X.lw + x;
    const inS = (x, y) => x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h;
    const cellFloor = (x, y) => inS(x, y) && G[li(x, y)] === T.FLOOR;
    const masked = (x, y) => !!w.ex?.masked?.(f, Math.floor(y) * w.W + Math.floor(x));
    const free = (x, y, r = 0.9) => {
      if (x < 1 || y < 1 || x >= w.W - 1 || y >= w.H - 1) return false;
      if (w.grid[f][Math.floor(y) * w.W + Math.floor(x)] !== T.FLOOR || masked(x, y)) return false;
      return !w.circleBlocked(f, x, y, r);
    };
    // lo que ya hay (M3, M4B, M5B): para no pisarlo y para contar callejones ocupados
    const taken = [];
    for (const p of w.pois || []) if (p.floor === f && p.sid === s.id) taken.push([p.x, p.y, p.kind]);
    for (const p of w.ex?.pois || []) if (p.floor === f && p.sid === s.id) taken.push([p.x, p.y, p.kind]);
    for (const h of w.ex?.hazards || []) if (h.floor === f && h.sid === s.id) taken.push([h.x, h.y, 'hazard']);
    for (const c of w.pk?.caches || []) if (c.f === f) taken.push([c.x, c.y, 'pk']);
    for (const r of w.pk?.refuges || []) if (r.f === f) taken.push([r.x, r.y, 'refuge']);
    for (const c of w.xspawns?.[s.id] || []) taken.push([c.x, c.y, 'creature']);
    const used = [];
    const clearOf = (x, y, d) => taken.every(([tx, ty]) => Math.hypot(tx - x, ty - y) >= d) && used.every(([ux, uy]) => Math.hypot(ux - x, uy - y) >= d);
    // entradas del sector (nada a menos de 12 u)
    const entries = [];
    for (const r of w.links || []) {
      if (!r.ok || !(r.a === s.id || r.b === s.id)) continue;
      const c = r.a === s.id ? r.inner?.a : r.inner?.b;
      if (c) entries.push([c[0] * DIL + 3, c[1] * DIL + 3]);
      if (r.hatch) entries.push([r.hatch.x * DIL + 3, r.hatch.y * DIL + 3]);
    }
    const farEntry = (x, y) => entries.every(([ex, ey]) => Math.hypot(ex - x, ey - y) >= 12);

    // celdas lógicas de suelo y callejones (3 muros)
    const cells = [], dead = [];
    for (let y = L.y0 + 1; y < L.y0 + L.h - 1; y++) for (let x = L.x0 + 1; x < L.x0 + L.w - 1; x++) {
      if (!cellFloor(x, y)) continue;
      const px = x * DIL + 3, py = y * DIL + 3;
      if (!free(px, py, 0.9)) continue;
      cells.push([x, y]);
      let walls = 0, ox = 0, oy = 0;
      for (const [dx, dy] of N4) { if (G[li(x + dx, y + dy)] === T.WALL) walls++; else { ox = dx; oy = dy; } }
      if (walls === 3) dead.push({ x, y, px, py, ox, oy });
    }
    if (!cells.length) return;

    let k = 0;
    const nextId = (tag) => `${s.id}.${tag}${++k}`;
    // posición libre cerca de (x, y) para una criatura de radio r
    const near = (x, y, r, spread = 2.4) => {
      if (free(x, y, r + 0.2)) return [x, y];
      for (let t = 0; t < 10; t++) {
        const a = rng.next() * Math.PI * 2, d = 0.8 + rng.next() * spread;
        const nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d;
        if (free(nx, ny, r + 0.2)) return [nx, ny];
      }
      return null;
    };
    const addSpawn = (spec, x, y, extra = {}) => {
      const S = SPECIES[spec], r = (S.rad || 1) * 0.7;
      const at = near(x, y, r, extra.spread ?? 2.4);
      if (!at) return null;
      const o = { id: nextId('p'), spec, x: at[0], y: at[1], floor: f, sid: s.id, ...extra };
      delete o.spread;
      sp.push(o);
      return o;
    };
    const group = (spec) => { const [a, b] = SPECIES[spec].group; return a + rng.int(b - a + 1); };

    // número de encuentros: más peligro y más superficie → más (§20)
    const nEnc = Math.max(3, Math.min(6, 2 + danger + (cells.length > 260 ? 1 : 0) - (s.floor ? 1 : 0)));
    const perSpecies = {};
    const deadFree = dead.filter((c) => clearOf(c.px, c.py, DIL * 0.7) && farEntry(c.px, c.py));
    rng.shuffle(deadFree);
    const takeDead = () => deadFree.pop() || null;
    const pickCell = (minD) => {
      for (let t = 0; t < 40; t++) {
        const c = cells[rng.int(cells.length)];
        const x = c[0] * DIL + 3, y = c[1] * DIL + 3;
        if (!clearOf(x, y, minD) || !farEntry(x, y)) continue;
        return { x, y, lx: c[0], ly: c[1] };
      }
      return null;
    };
    const chests = (w.pois || []).filter((p) => p.sid === s.id && p.floor === f && p.kind === 'chest');
    const remains = [...(w.pois || []), ...(w.ex?.pois || [])].filter((p) => p.sid === s.id && p.floor === f && (p.kind === 'remains' || p.kind === 'skeleton' || p.kind === 'explorer'));
    let cIdx = 0, rIdx = 0;

    const lair = (spec, c) => {
      const S = SPECIES[spec];
      const q = { id: nextId('lair'), kind: 'lair', look: S.lair || 'madriguera', spec, sid: s.id, floor: f, x: c.px, y: c.py, ox: c.ox, oy: c.oy, tier: Math.min(4, 1 + Math.floor(danger / 2) + (S.gear > 1 ? 1 : 0)), biome, danger };
      this.lairs.push(q); used.push([c.px, c.py]);
      return q;
    };

    for (let e = 0; e < nEnc; e++) {
      // especie: la menos usada del sector y, a igualdad, del mundo entero (que
      // ninguna especie de su bioma se quede sin aparecer), con algo de azar
      const cand = pool.filter((id) => (perSpecies[id] || 0) < 2);
      if (!cand.length) break;
      const wu = this._use || (this._use = {});
      const key = Object.fromEntries(cand.map((id) => [id, (perSpecies[id] || 0) * 100 + (wu[id] || 0) + rng.next() * 1.5]));
      cand.sort((a, b) => key[a] - key[b]);
      const spec = cand[rng.int(Math.min(2, cand.length))];
      const S = SPECIES[spec];
      const opts = ENC_OF[spec].filter((t) => (t !== 'cofre' || cIdx < chests.length) && (t !== 'carrona' || rIdx < remains.length) && (t !== 'guarida' || (S.lair && deadFree.length)) && (t !== 'durmiente' || deadFree.length));
      if (!opts.length) { perSpecies[spec] = 9; e--; continue; }
      const type = opts[rng.int(opts.length)];
      perSpecies[spec] = (perSpecies[spec] || 0) + 1; this._use[spec] = (this._use[spec] || 0) + 1;
      const enc = { id: `${s.id}.enc${e + 1}`, type, spec, sid: s.id, floor: f, x: 0, y: 0, n: 0, members: [] };
      const push = (o) => { if (o) { enc.n++; enc.members.push(o.id); } return o; };
      if (type === 'manada' || type === 'pasto' || type === 'guarida') {
        let cx, cy, lq = null;
        if (type === 'guarida' || (type === 'manada' && S.lair && deadFree.length && rng.chance(0.5))) {
          const c = takeDead(); if (!c) { e--; continue; }
          lq = lair(spec, c);
          cx = c.px; cy = c.py;
        } else {
          const c = pickCell(14); if (!c) continue;
          cx = c.x; cy = c.y; used.push([cx, cy]);
        }
        const n = group(spec), pack = n > 1 && (S.day.beh.includes('cazador_manada') || S.night.beh.includes('cazador_manada')) ? enc.id : null;
        for (let m = 0; m < n; m++) {
          push(addSpawn(spec, cx + (lq ? -lq.ox : 0) * (m ? 1.2 : 0.3), cy + (lq ? -lq.oy : 0) * (m ? 1.2 : 0.3), {
            pack, leader: !!pack && m === 0, act: type === 'pasto' ? 'feed' : null, lair: lq?.id || null, spread: 2.6,
          }));
        }
        enc.x = cx; enc.y = cy;
      } else if (type === 'carrona') {
        const r = remains[rIdx++];
        const n = group(spec);
        for (let m = 0; m < n; m++) push(addSpawn(spec, r.x + 1.6 * Math.cos(m * 2.1), r.y + 1.6 * Math.sin(m * 2.1), { act: 'feed', feedAt: { x: r.x, y: r.y }, pack: n > 1 ? enc.id : null, leader: m === 0 && n > 1, spread: 1.6 }));
        enc.x = r.x; enc.y = r.y;
      } else if (type === 'cofre') {
        const c = chests[cIdx++];
        push(addSpawn(spec, c.x + 2.2, c.y, { act: 'guard', guardPt: { x: c.x, y: c.y }, guardsPoi: c.id, spread: 2.2 }));
        if (spec === 'hongo') for (let m = 1; m < group(spec); m++) push(addSpawn(spec, c.x - 2, c.y + m, { act: 'guard', guardPt: { x: c.x, y: c.y }, spread: 2.5 }));
        enc.x = c.x; enc.y = c.y;
      } else if (type === 'emboscada') {
        const c = pickCell(12); if (!c) continue;
        used.push([c.x, c.y]);
        push(addSpawn(spec, c.x, c.y, { act: 'hide' }));
        enc.x = c.x; enc.y = c.y;
      } else if (type === 'durmiente') {
        const c = takeDead(); if (!c) continue;
        used.push([c.px, c.py]);
        push(addSpawn(spec, c.px, c.py, { act: 'sleep' }));
        enc.x = c.px; enc.y = c.py;
      }
      if (enc.n) this.encounters.push(enc);
    }

    // §25: el resto de callejones, con algo dentro (alijos, durmientes)
    let st = 0;
    for (const c of deadFree) {
      const r = rng.next();
      if (r < 0.62) {
        const q = { id: nextId('stash'), kind: 'stash', sid: s.id, floor: f, x: c.px - c.ox * 1.2, y: c.py - c.oy * 1.2, ox: c.ox, oy: c.oy, tier: Math.min(3, 1 + Math.floor(danger / 2)), biome, look: ['hatillo', 'caja', 'saco'][rng.int(3)] };
        if (!free(q.x, q.y, 0.4)) { q.x = c.px; q.y = c.py; }
        this.stashes.push(q); used.push([c.px, c.py]); st++;
      } else if (r < 0.8 && sp.length < 16) {
        const solo = pool.filter((id) => !SPECIES[id].critter && SPECIES[id].group[0] === 1 && !SPECIES[id].sessile);
        if (!solo.length) continue;
        const spec = solo[rng.int(solo.length)];
        const o = addSpawn(spec, c.px, c.py, { act: 'sleep', spread: 1.5 });
        if (o) { used.push([c.px, c.py]); this.encounters.push({ id: `${s.id}.encd${++st}`, type: 'durmiente', spec, sid: s.id, floor: f, x: c.px, y: c.py, n: 1, members: [o.id] }); }
      }
    }
    // estadística de callejones: ocupados por cualquier capa
    let filled = 0, before = 0;
    for (const c of dead) {
      const old = taken.some(([tx, ty]) => Math.hypot(tx - c.px, ty - c.py) < DIL * 0.8);
      if (old) before++;
      if (old || used.some(([ux, uy]) => Math.hypot(ux - c.px, uy - c.py) < DIL * 0.8)) filled++;
    }
    this.dead.total += dead.length; this.dead.filled += filled; this.dead.before = (this.dead.before || 0) + before;
    this.dead.bySector[s.id] = { total: dead.length, filled };
    this._layer2(s, { f, biome, danger, cells, free, clearOf, used, farEntry, remains, rIdx, sp });
  }

  /**
   * M6C (E2, §16): criaturas EXCEPCIONALES. Un alfa por bioma, de una especie
   * que ya vive allí, en un sector de peligro alto. No guardan nada obligatorio:
   * se pueden evitar. Azar propio ('m6c:alpha'); se marcan por id (alphas[cid]),
   * sin tocar los puntos de aparición, así que también salen en partidas viejas.
   */
  _alphas() {
    const w = this.w, rng = makeRng((hashString(`${w.seed >>> 0}:m6c:alpha`) ^ 0x7a1fa) >>> 0);
    this.alphas = {};
    for (const biome of Object.keys(ALPHA_NAMES)) {
      let cand = [];
      for (const minD of [3, 2]) {
        cand = [];
        for (const s of w.sectors) {
          if (s.def.biome !== biome || (s.def.danger || 1) < minD) continue;
          for (const sp of [...(this.spawns[s.id] || []), ...(this.spawns2[s.id] || [])]) {
            const S = SPECIES[sp.spec];
            if (!S || S.critter || S.sessile || (sp.pack && !sp.leader) || sp.guardPt) continue;
            cand.push(sp);
          }
        }
        if (cand.length) break;
      }
      if (!cand.length) continue;
      // especies distintas en cada bioma y, si se puede, de las grandes
      const usedSp = new Set(Object.values(this.alphas).map((x) => x.spec));
      for (const f of [(c) => !usedSp.has(c.spec) && SPECIES[c.spec].hp >= 0.7, (c) => !usedSp.has(c.spec)]) { const k = cand.filter(f); if (k.length) { cand = k; break; } }
      const sp = cand[rng.int(cand.length)];
      const names = ALPHA_NAMES[biome];
      this.alphas[sp.id] = { name: names[rng.int(names.length)], biome, spec: sp.spec, sid: sp.sid, x: sp.x, y: sp.y, floor: sp.floor };
    }
  }

  /**
   * M6C (E2, §2): especies nuevas (araña tejedora, serpiente de ciénaga, rata
   * de cloaca). Azar propio ('m6c:pop'): no consume nada del flujo de la capa 1.
   */
  _layer2(s, C) {
    const pool = speciesFor(C.biome, C.danger, 2);
    if (!pool.length) return;
    const w = this.w, DIL = this.DIL, f = C.f;
    const rng = makeRng((hashString(`${w.seed >>> 0}:m6c:pop:${s.id}`) ^ 0x51ed270b) >>> 0);
    const list = (this.spawns2[s.id] = []);
    let k = 0;
    const nextId = (tag) => `${s.id}.${tag}${++k}`;
    const near = (x, y, r, spread = 2.4) => {
      if (C.free(x, y, r + 0.2)) return [x, y];
      for (let t = 0; t < 10; t++) {
        const a = rng.next() * Math.PI * 2, d = 0.8 + rng.next() * spread;
        const nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d;
        if (C.free(nx, ny, r + 0.2)) return [nx, ny];
      }
      return null;
    };
    const add = (spec, x, y, extra = {}) => {
      const S = SPECIES[spec], at = near(x, y, (S.rad || 1) * 0.7, extra.spread ?? 2.4);
      if (!at) return null;
      const o = { id: nextId('e'), spec, x: at[0], y: at[1], floor: f, sid: s.id, ...extra };
      delete o.spread;
      list.push(o);
      return o;
    };
    const pick = (minD) => {
      for (let t = 0; t < 40; t++) {
        const c = C.cells[rng.int(C.cells.length)];
        const x = c[0] * DIL + 3, y = c[1] * DIL + 3;
        if (!C.clearOf(x, y, minD) || !C.farEntry(x, y)) continue;
        // celda con muro al lado: la guarida se apoya en él
        return { x, y };
      }
      return null;
    };
    // la menos usada en el mundo primero (que las tres aparezcan repartidas), con algo de azar
    const use = this._use2 || (this._use2 = {});
    const key = Object.fromEntries(pool.map((id) => [id, (use[id] || 0) + rng.next() * 1.5]));
    const order = [...pool].sort((a, b) => key[a] - key[b]);
    const nEnc = Math.min(order.length, C.danger >= 3 ? 2 : 1);
    let r2 = C.rIdx;
    for (let e = 0; e < nEnc; e++) {
      const spec = order[e], S = SPECIES[spec];
      use[spec] = (use[spec] || 0) + 1;
      const enc = { id: `${s.id}.enc2_${e + 1}`, type: '', spec, sid: s.id, floor: f, x: 0, y: 0, n: 0, members: [], layer: 2 };
      const push = (o) => { if (o) { enc.n++; enc.members.push(o.id); } return o; };
      const c = pick(12);
      if (!c) continue;
      C.used.push([c.x, c.y]);
      const n = S.group[0] + rng.int(S.group[1] - S.group[0] + 1);
      let lq = null;
      if (S.lair && (spec !== 'rata' || rng.chance(0.7))) {
        lq = { id: nextId('lair'), kind: 'lair', look: S.lair, spec, sid: s.id, floor: f, x: c.x, y: c.y, ox: 1, oy: 0, tier: Math.min(4, 1 + Math.floor(C.danger / 2)), biome: C.biome, danger: C.danger, layer: 2 };
        this._l2.lairs.push(lq);
      }
      if (spec === 'rata' && !lq && r2 < C.remains.length) {
        // un enjambre comiendo de unos restos que ya existían
        const r = C.remains[r2++];
        enc.type = 'carrona';
        for (let m = 0; m < n; m++) push(add(spec, r.x + 1.4 * Math.cos(m * 1.3), r.y + 1.4 * Math.sin(m * 1.3), { act: 'feed', feedAt: { x: r.x, y: r.y }, pack: enc.id, leader: m === 0, spread: 1.5 }));
        enc.x = r.x; enc.y = r.y;
      } else {
        enc.type = lq ? 'guarida' : spec === 'serpiente' ? 'sol' : 'pasto';
        const pack = n > 1 && (S.day.beh.includes('cazador_manada') || S.night.beh.includes('cazador_manada')) ? enc.id : null;
        for (let m = 0; m < n; m++) {
          push(add(spec, c.x + (m ? (rng.next() - 0.5) * 3 : 0), c.y + (m ? (rng.next() - 0.5) * 3 : 0), {
            pack, leader: !!pack && m === 0, lair: lq?.id || null, spread: 2.2,
            act: spec === 'serpiente' ? 'rest' : null,
            guardPt: spec === 'arana' && lq ? { x: lq.x, y: lq.y } : undefined,
          }));
        }
        enc.x = c.x; enc.y = c.y;
      }
      if (enc.n) this._l2.encounters.push(enc);
    }
  }
}
