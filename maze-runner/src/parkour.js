import { supports } from './galerias.js';
/* =============================================================
   Misión 5B — Capa de parkour (lógica; sin three.js ni DOM).

   El mundo de siempre es una rejilla 2D con muros monumentales. Esta capa
   le añade VOLUMEN donde hace falta, sin tocar la rejilla ni el azar del
   mundo (ADR-004, ADR-017):

     · LOW    obstáculo bajo (tronco, muro roto, barricada, columna caída):
              se salta o se supera apoyando las manos. h 0,6–1,2.
     · PLAT   plataforma o estructura (estrado, roca, muralla, torre): se
              sube encima. Hasta ~2,3 u se trepa agarrando el borde; más
              alta sólo por una cara ESCALABLE (enredadera, raíces,
              salientes, piedras) marcada en `climb`.
     · CRAWL  paso bajo (losa caída, tronco, rastrillo a medio caer): sólo
              se cruza agachado. Debajo, `h` es la altura libre.
     · STONE  piedra plana sobre el agua del pantano: se pisa o se salta
              de una a otra; encima no frena el barro.

   Reglas de diseño (M5B §12–14, §17, §31):
     · En Región 1 sólo en El Área y, desde Arte 05 L2, los apoyos de
       galerias.js en celdas que se reabren. Lejos de puertas, portones, escotillas, puntos de
       aparición ni puntos de interés; nunca dentro de salas secretas.
     · Los muros monumentales NO se escalan: la altura no deja pasar
       ningún muro, puerta ni portón (las colisiones con la rejilla no
       miran la altura). Una plataforma nunca pasa de 4,6 u (muros ≥ 9).
     · Cada especie tiene sus límites: los Grievers comunes, Acechadores y
       Pálidos saltan lo bajo y se cuelan por lo agachado; el Bruto no
       salta ni se agacha; el Escupidor no se agacha; nadie sube a una
       plataforma (pero el Escupidor dispara y nadie se queda para siempre).
     · Determinista por semilla (cooperativo: todos ven lo mismo).
   ============================================================= */

export const PK = { LOW: 'low', PLAT: 'plat', CRAWL: 'crawl', STONE: 'stone' };
export const SIDE = { N: 1, E: 2, S: 4, W: 8 };
const H_G2_DECK = 3.5;   // G2 · S03: a partir de aquí, una criatura va por el adarve

/** Capacidades físicas del corredor (u = metros, s). */
export const MOVE = {
  gravity: 22,
  jumpV: 5.5,          // salto parado/caminando: ~0,69 u de altura
  jumpVRun: 5.9,       // trotando/corriendo: ~0,79 u, ~3,4 u de largo a 6,4 u/s
  step: 0.42,          // escalón que se sube sin saltar
  coyote: 0.12,        // aún puedes saltar justo después de dejar el borde
  buffer: 0.16,        // pulsar un poco antes de aterrizar cuenta
  airControl: 0.28,    // fracción de giro en el aire
  vaultMax: 1.25,      // obstáculo bajo que se pasa por encima
  vaultDepth: 1.7,     // …si no es más hondo que esto (si no, se sube encima)
  mantleMax: 2.35,     // borde que se alcanza para trepar (de pie + brazos)
  hangOver: 1.35,      // por encima de esto, primero te cuelgas del borde
  climbUp: 1.05,       // u/s escalando
  climbSide: 0.75,
  radius: 0.16,        // radio de APOYO: dónde está el pie (bordes, groundAt)
  bodyR: 0.28,         // C0: radio del CUERPO contra la capa (hombros): choque lateral
  stam: { jump: 6, jumpRun: 8, vault: 4, mantle: 7, climb: 9, hang: 5, ledgeUp: 6 },
  fall: { soft: 0.7, hard: 1.8, hurt: 3.2, k: 9, kSevere: 15, severe: 6 },
  dur: { vault: 0.55, mantle: 0.62, ledgeUp: 0.95, land: 0.16, landHard: 0.42 },
};

/* ---------------------------------------------------------- azar propio */
function hash32(a, b, c) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const BK = 8;                    // celda del índice espacial (u)
const MAX_TOP = 4.6;

/** Contexto por defecto de colisión: un Griever común. */
const DEF_CTX = { who: 'griever', v: 'comun' };

export class ParkourLayer {
  constructor(w, K) {
    this.w = w; this.T = K.T; this.FL = K.FL;
    this.seed = hash32(w.seed >>> 0, 0x9a7c, 0x0b5e);
    this.feats = [];             // { id, k, f, x0, y0, x1, y1, h, top, climb, style, b, site }
    this.caches = [];            // { id, f, x, y, z, tier, site, kind: 'cofre'|'restos' }
    this.lookouts = [];          // { id, f, x, y, z, r }
    this.hides = [];             // escondites { id, f, x0, y0, x1, y1, kind }
    this.refuges = [];           // refugios seguros con fogata { id, f, x, y, r, kind: 'seguro' }
    this.sites = [];             // { id, kind, f, x, y, sid, b }
    this.idx = [new Map(), new Map()];
    this._stamp = 0;
    this.stats = { feats: 0, sites: 0, ms: 0 };
    const t0 = now();
    try { this._build(); } catch (e) { console.warn('parkour: construcción incompleta', e?.message || e); }
    this.stats.ms = now() - t0;
    this.stats.feats = this.feats.length; this.stats.sites = this.sites.length;
  }

  /* ---------------------------------------------------------- índice */
  _add(ft) {
    ft.id = this.feats.length;
    ft.top = ft.k === PK.CRAWL ? (ft.top ?? ft.h + 0.9) : ft.h;
    this.feats.push(ft);
    const M = this.idx[ft.f];
    for (let by = Math.floor(ft.y0 / BK); by <= Math.floor(ft.y1 / BK); by++) {
      for (let bx = Math.floor(ft.x0 / BK); bx <= Math.floor(ft.x1 / BK); bx++) {
        const key = by * 4096 + bx;
        let a = M.get(key); if (!a) M.set(key, a = []);
        a.push(ft);
      }
    }
    return ft;
  }

  /** M5B: rasgo sólido (no piedras del pantano) que pisa un círculo en el suelo, o null. */
  solidAt(f, x, y, r) {
    for (const ft of this.near(f, x - r, y - r, x + r, y + r)) if (ft.k !== PK.STONE && !ft.under && hitBox(ft, x, y, r)) return ft;
    return null;
  }
  /** Punto libre más cercano fuera de los rasgos (espiral de 0,5 u), o null. */
  freeNear(f, x, y, r, ok) {
    for (let d = 0.5; d < 12; d += 0.5) {
      for (let k = 0, n = Math.max(8, Math.round(d * 8)); k < n; k++) {
        const a = (k / n) * Math.PI * 2, qx = x + Math.cos(a) * d, qy = y + Math.sin(a) * d;
        if (!this.solidAt(f, qx, qy, r) && (!ok || ok(qx, qy))) return { x: qx, y: qy };
      }
    }
    return null;
  }

  /** Rasgos cuya caja toca el rectángulo (sin repetidos). */
  near(f, x0, y0, x1, y1) {
    const M = this.idx[f]; if (!M || !M.size) return EMPTY;
    const out = [], st = ++this._stamp;
    for (let by = Math.floor(y0 / BK); by <= Math.floor(y1 / BK); by++) {
      for (let bx = Math.floor(x0 / BK); bx <= Math.floor(x1 / BK); bx++) {
        const a = M.get(by * 4096 + bx); if (!a) continue;
        for (const ft of a) {
          if (ft._st === st) continue; ft._st = st;
          if (ft.x1 < x0 || ft.x0 > x1 || ft.y1 < y0 || ft.y0 > y1) continue;
          out.push(ft);
        }
      }
    }
    return out;
  }

  /* ---------------------------------------------------------- consultas */

  /** ¿Choca un círculo? ctx: { who: 'player'|'npc'|'griever'|'cam', v, z, crouch, px, py }.
      C0: el jugador choca con su cuerpo de verdad (MOVE.bodyR, hombros) y no
      con el radio pequeño de apoyo (MOVE.radius): antes, de pie, la cabeza y
      los hombros entraban 15 cm en la losa de un paso bajo o en el canto de
      una plataforma antes de que algo lo parase. Para que al bajarse de un
      borde no quede encajado en el canto (por eso se usaba el radio
      pequeño), un paso que YA solapaba un rasgo puede seguir si no se mete
      más hondo (ctx.px/py = dónde está ahora): sale deslizando. */
  blocked(f, x, y, r, ctx) {
    const c = ctx || DEF_CTX, who = c.who;
    if (who === 'cam') return false;
    if (who === 'player') r = Math.min(r, MOVE.bodyR);
    const L = this.near(f, x - r, y - r, x + r, y + r);
    if (!L.length) return false;
    for (const ft of L) {
      if (!hitBox(ft, x, y, r)) continue;
      let blocks, obstacle = ft;
      if (ft.under && (c.z || 0) + 1.8 <= ft.under) continue;
      // G2 · S03 (Ciudadela): las criaturas no suben escaleras ni escalas; quien ronda por un adarve lo pisa
      // y no atraviesa sus pretiles
      if (ft.g2 && who !== 'player') {
        const z = c.z || 0;
        if (ft.g2k === 'pretil') { if (z >= H_G2_DECK) return true; continue; }
        if (ft.noCreature) { if (z >= ft.h - MOVE.step) continue; return true; }
        if (z >= ft.h - MOVE.step) continue;
        return true;
      }
      if (ft.k === PK.CRAWL) {
        if (who === 'player') blocks = !(c.crouch || (c.z || 0) >= ft.top - MOVE.step);
        else if (who === 'npc') blocks = false;
        else blocks = c.v === 'bruto' || c.v === 'escupidor';
        // La excepción para salir de un solape debe medirse desde el
        // pilar, no desde el techo que contiene también el pasillo libre.
        if (!blocks && ft.piers && (c.z || 0) < ft.top - MOVE.step) {
          for (const pier of ft.piers) {
            if (!hitBox(pier, x, y, r)) continue;
            obstacle = pier;
            blocks = true;
            break;
          }
        }
      } else if (who === 'player') {
        // M14 §4: en un peldaño partido cuenta la huella más cercana (el medio peldaño que se pisa primero), no
        // la altura entera de la caja: corriendo, el borde del siguiente peldaño frenaba en seco cada 0,4
        const h = ft.sub ? subAltura(ft, clamp(x, ft.x0, ft.x1), clamp(y, ft.y0, ft.y1)) : ft.h;
        blocks = (c.z || 0) < h - MOVE.step;
        // la z del jugador sube suavizada por la escalera: se mide desde el suelo que ya pisa (si es más alto)
        if (blocks && c.px != null) blocks = Math.max(c.z || 0, this.groundAt(f, c.px, c.py, c.z || 0)) < h - MOVE.step;
      }
      else if (who === 'npc') blocks = ft.k === PK.PLAT;
      else if (ft.k === PK.STONE) blocks = false;
      else if (ft.k === PK.LOW) blocks = c.v === 'bruto';
      else blocks = true;
      if (!blocks) continue;
      if (who === 'player' && c.px != null && hitBox(obstacle, c.px, c.py, r)
        && boxDist(obstacle, x, y) >= boxDist(obstacle, c.px, c.py) - 1e-4) continue;
      return true;
    }
    return false;
  }

  /** Altura del suelo bajo (x, y) para alguien a altura z (lo que tenga
      debajo y alcance con un escalón). 0 = el suelo del mundo.
      M14 §4: en las escaleras de vertical.js, la del medio peldaño (subAltura). */
  groundAt(f, x, y, z = Infinity, r = MOVE.radius) {
    const L = this.near(f, x - r, y - r, x + r, y + r);
    let g = 0;
    for (const ft of L) {
      if (ft.k === PK.CRAWL) continue;
      const h = ft.sub ? subAltura(ft, x, y, r) : ft.h;
      if (h > g && h <= z + MOVE.step && hitBox(ft, x, y, r)) g = h;
    }
    return g;
  }

  /** M14 §4: suelo bajo un pie (radio pequeño): para apoyar cada pie en su peldaño. */
  sueloAt(f, x, y, z = Infinity) { return this.groundAt(f, x, y, z, 0.05); }

  /** M14 §4: altura del cuerpo en una escalera: la línea de los bordes de los medios peldaños, medio peldaño
      más abajo (cada pie queda a ±media contrahuella de ella). null fuera de una escalera. */
  rampaAt(f, x, y) {
    // M14 §4: rampa visual que pasa por el centro de cada medio peldaño. Se
    // alarga medio peldaño más allá de cada extremo (sólo a lo largo de la
    // escalera, nunca por los lados) para que el cuerpo entre y salga sin el
    // escalón de 0,2 del primer y del último peldaño.
    // Las dos esquinas (llano → pendiente → planta) se redondean (límite suave C1, ±0,22 de altura) para que
    // al entrar o salir corriendo la cadera no cambie de velocidad vertical de golpe.
    const m = 0.65, w = 0.22;
    const suave = (v) => (v >= w ? v : v <= -w ? 0 : (v + w) * (v + w) / (4 * w));
    for (const ft of this.near(f, x - m, y - m, x + m, y + m)) {
      if (!ft.sub) continue;
      const S = ft.sub, c = S.ax === 'x' ? y : x;
      if (c < S.c0 || c > S.c1) continue;
      const s = ((S.ax === 'x' ? x : y) - S.a0) * S.dir;
      if (s < S.s0 - m || s > S.s1 + m) continue;
      const lin = S.top - S.r * s / S.l - S.r * 0.5;
      return S.top - suave(S.top - suave(lin));
    }
    return null;
  }

  /** Techo más bajo encima (pasos bajos): Infinity si no hay. */
  ceilAt(f, x, y, r = 0.3, z = 0) {
    const L = this.near(f, x - r, y - r, x + r, y + r);
    let c = Infinity;
    for (const ft of L) {
      if (ft.k === PK.CRAWL && hitBox(ft, x, y, Math.min(r, 0.25))) c = Math.min(c, ft.h);
      if (ft.under && z < ft.under && hitBox(ft,x,y,Math.min(r,0.25))) c = Math.min(c,ft.under);
    }
    return c;
  }

  /** Refugio seguro de la capa (fogata de corredores) que contiene (x, y). */
  refugeAt(f, x, y, extra = 0) {
    for (const q of this.refuges) if (q.f === f && Math.hypot(q.x - x, q.y - y) < q.r + extra) return q;
    return null;
  }

  /** ¿Está dentro de un escondite? */
  hideAt(f, x, y) {
    for (const h of this.hides) if (h.f === f && x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h;
    return null;
  }

  /** Superficie (para los pasos y el agua) del rasgo sobre el que se está. */
  standingOn(f, x, y, z) {
    if (z < 0.2) return null;
    const r = MOVE.radius;
    for (const ft of this.near(f, x - r, y - r, x + r, y + r)) {
      if (ft.k !== PK.CRAWL && Math.abs((ft.sub ? subAltura(ft, x, y, r) : ft.h) - z) < 0.12 && hitBox(ft, x, y, r)) return ft;
    }
    return null;
  }

  /**
   * Acción contextual delante del jugador.
   * Devuelve null o { act: 'vault'|'mantle'|'hang'|'climb', ft, side, from, to, h, face }.
   *   vault  : pasar por encima de un obstáculo bajo hasta `to` (al otro lado).
   *   mantle : subirse encima (borde bajo): termina en `to`, a altura h.
   *   hang   : borde alto alcanzable: colgarse y luego subir.
   *   climb  : cara escalable de una estructura alta.
   * `free(x, y, z)` dice si un círculo cabe allí (muros, otros rasgos, criaturas no).
   */
  probe(f, x, y, dx, dy, z, free) {
    const dl = Math.hypot(dx, dy); if (dl < 1e-6) return null;
    dx /= dl; dy /= dl;
    let best = null, bt = Infinity;
    const L = this.near(f, x - 1.6, y - 1.6, x + 1.6, y + 1.6);
    for (const ft of L) {
      if (ft.k === PK.CRAWL || (ft.under && z + 1.8 <= ft.under)) continue;
      if (ft.h <= z + MOVE.step) continue;                      // ya está encima o es un escalón
      const t = rayBox(ft, x, y, dx, dy, 0.3);
      if (t === null || t > 1.15 || t >= bt) continue;
      bt = t; best = ft;
    }
    if (!best) return null;
    const ft = best, rel = ft.h - z;
    const side = faceOf(ft, x, y, dx, dy, 0.3);
    const ex = x + dx * (bt + 0.3), ey = y + dy * (bt + 0.3);     // punto de contacto en la cara
    // profundidad del obstáculo en la dirección de avance
    const depth = dx * dx > dy * dy ? (ft.x1 - ft.x0) : (ft.y1 - ft.y0);
    const onTop = (k) => ({ x: clamp(ex + dx * k, ft.x0 + 0.25, ft.x1 - 0.25), y: clamp(ey + dy * k, ft.y0 + 0.25, ft.y1 - 0.25) });
    if (ft.k === PK.LOW || ft.k === PK.STONE) {
      if (rel <= MOVE.vaultMax && depth <= MOVE.vaultDepth) {
        const tx = ex + dx * (depth + 0.55), ty = ey + dy * (depth + 0.55);
        const g = this.groundAt(f, tx, ty, ft.h);
        if (g <= z + 0.5 && free(tx, ty, g)) return { act: 'vault', ft, side, from: { x, y, z }, to: { x: tx, y: ty, z: g }, h: ft.h };
      }
    }
    if (rel <= MOVE.mantleMax) {
      const to = onTop(0.55);
      if (!free(to.x, to.y, ft.h) || this.ceilAt(f, to.x, to.y, .3, ft.h) < ft.h + 1.6) return null;
      return { act: rel > MOVE.hangOver ? 'hang' : 'mantle', ft, side, from: { x, y, z }, to: { ...to, z: ft.h }, h: ft.h, face: { x: ex, y: ey } };
    }
    if (ft.climb & side) {
      const to = onTop(0.55);
      if (!free(to.x, to.y, ft.h)) return null;
      return { act: 'climb', ft, side, from: { x, y, z }, to: { ...to, z: ft.h }, h: ft.h, face: { x: ex, y: ey } };
    }
    return null;
  }

  /* ---------------------------------------------------------- construcción */

  _build() {
    const w = this.w;
    this._glade();
    for (const s of w.sectors || []) {
      const b = s.def?.biome;
      if (!TEMPLATES[b]) continue;
      this._sector(s, b);
    }
    supports(this, PK);
  }

  /** Celda libre para colocar (suelo, no reservada, sin obstáculo, sin sala secreta). */
  _cellOk(f, x, y, sid) {
    const w = this.w, W = w.W, H = w.H;
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const i = y * W + x;
    if (w.grid[f][i] !== this.T.FLOOR) return false;
    if (sid !== undefined && w.region[f][i] !== sid) return false;
    if (w.bio?.clear?.[f]?.[i]) return false;
    if (w.ex?.mask?.[f]?.[i]) return false;
    return true;
  }
  _rectOk(f, x0, y0, x1, y1, sid) {
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) if (!this._cellOk(f, x, y, sid)) return false;
    // obstáculos de la capa de biomas, peligros, recursos y otros rasgos
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rr = Math.hypot(x1 - x0, y1 - y0) / 2;
    const bio = this.w.bio;
    if (bio) for (let yy = y0; yy <= y1; yy += 1) for (let xx = x0; xx <= x1; xx += 1) if (bio.blocked(f, xx, yy, 0.6)) return false;
    for (const p of this.w.ex?.pois || []) if ((p.floor || 0) === f && Math.hypot(p.x - cx, p.y - cy) < rr + 3) return false;
    for (const h of this.w.ex?.hazards || []) if (h.floor === f && Math.hypot(h.x - cx, h.y - cy) < rr + (h.r || 2) + 2) return false;
    for (const p of this.w.pois || []) if ((p.floor || 0) === f && Math.hypot(p.x - cx, p.y - cy) < rr + 3) return false;
    if (this.near(f, x0 - 2, y0 - 2, x1 + 2, y1 + 2).length) return false;
    return true;
  }
  /** Huecos libres en las 4 direcciones desde una celda (hasta max). */
  _span(f, x, y, max = 12) {
    const W = this.w.W, g = this.w.grid[f], T = this.T;
    const run = (sx, sy) => { let n = 0; for (let k = 1; k <= max; k++) { const xx = x + sx * k, yy = y + sy * k; if (xx < 0 || yy < 0 || xx >= W || yy >= this.w.H || g[yy * W + xx] === T.WALL) break; n++; } return n; };
    return { e: run(1, 0), w: run(-1, 0), s: run(0, 1), n: run(0, -1) };
  }

  _site(kind, f, x, y, sid, b) { const s = { id: this.sites.length, kind, f, x, y, sid, b }; this.sites.push(s); return s; }

  _sector(s, b) {
    const f = s.floor || 0, R = s.rect; if (!R) return;
    const rnd = mulberry(hash32(this.seed, s.def?.n ?? 0, 0x5eed));
    const T = TEMPLATES[b];
    const area = R.w * R.h, sid = s.def?.n;
    // M5B §14: pocas estructuras con premio, algún escondite y obstáculos
    // de pasillo con mesura (no todos los caminos son una prueba de parkour)
    const plan = [
      [[campRefuge], (s.def?.danger || 1) >= 2 && !s.def?.refuge ? 1 : 0, 220],
      [T.struct, area > 9000 ? 2 : 1, 260],
      [T.hide, 1, 160],
      [T.corridor, Math.max(2, Math.min(7, Math.round(area / 2200))), 220],
    ];
    for (const [list, want, budget] of plan) {
      if (!list?.length) continue;
      let placed = 0;
      for (let tries = 0; tries < budget && placed < want; tries++) {
        const x = Math.floor(R.x0 + 3 + rnd() * (R.w - 6)), y = Math.floor(R.y0 + 3 + rnd() * (R.h - 6));
        if (!this._cellOk(f, x, y, sid)) continue;
        const pick = list[(rnd() * list.length) | 0];
        if (pick(this, { f, x, y, sid, b, rnd, s })) placed++;
      }
    }
  }

  /** El Área: un campo de práctica pequeño y fijo junto a la pradera (la R1 no cambia: sólo se añade volumen). */
  _glade() {
    const w = this.w, d = w.decor; if (!d) return;
    const f = this.FL.SURFACE, rnd = mulberry(hash32(this.seed, 0, 0xa7ea));
    const fire = d.campfire || w.spawn, box = d.box ? { x: d.box.x0 + 2, y: d.box.y0 + 2 } : w.spawn;
    const okGlade = (x0, y0, x1, y1, margin = 2) => {
      for (let y = Math.floor(y0) - margin; y < Math.ceil(y1) + margin; y++) for (let x = Math.floor(x0) - margin; x < Math.ceil(x1) + margin; x++) {
        if (x < 0 || y < 0 || x >= w.W || y >= w.H) return false;
        const i = y * w.W + x;
        if (w.grid[f][i] !== this.T.FLOOR || w.region[f][i] !== 0) return false;
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      if (Math.hypot(cx - fire.x, cy - fire.y) < 16 || Math.hypot(cx - box.x, cy - box.y) < 16) return false;
      for (const st of d.stalls || []) if (Math.hypot(cx - (st.x ?? 0), cy - (st.y ?? 0)) < 8) return false;
      const gd = d.garden; if (gd && cx > gd.x0 - 4 && cx < gd.x0 + gd.w + 4 && cy > gd.y0 - 4 && cy < gd.y0 + gd.h + 4) return false;
      for (const h of w.hatches || []) if (Math.hypot(cx - h.x - 3, cy - h.y - 3) < 10) return false;
      if (this.near(f, x0 - 3, y0 - 3, x1 + 3, y1 + 3).length) return false;
      return true;
    };
    const near = (r0, r1, sz) => {
      for (let k = 0; k < 400; k++) {
        const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0);
        const x = Math.floor(fire.x + Math.cos(a) * r), y = Math.floor(fire.y + Math.sin(a) * r);
        if (okGlade(x, y, x + sz, y + sz)) return { x, y };
      }
      return null;
    };
    // 1) el Mirador: torre de troncos con una cara de cuerdas y travesaños.
    //    Arriba se ve el Área entera (y un poco más allá de sus muros).
    const m = near(18, 40, 4);
    if (m) {
      const site = this._site('mirador', f, m.x + 2, m.y + 2, 0, 'pradera');
      this._add({ k: PK.PLAT, f, x0: m.x + 0.6, y0: m.y + 0.6, x1: m.x + 3.4, y1: m.y + 3.4, h: 4.2, climb: SIDE.N | SIDE.S, style: 'tower', b: 'pradera', site: site.id });
      // escalón de troncos a un lado (subida alternativa: 1,0 → 2,1 → torre por la cara)
      this._add({ k: PK.LOW, f, x0: m.x + 3.6, y0: m.y + 1.2, x1: m.x + 5.0, y1: m.y + 2.8, h: 1.0, climb: 0, style: 'crate', b: 'pradera', site: site.id });
      this.lookouts.push({ id: 'lk_area', f, x: m.x + 2, y: m.y + 2, z: 4.2, r: 70, site: site.id });
    }
    // 2) tronco caído para saltarlo
    const t = near(14, 34, 5);
    if (t) {
      const site = this._site('tronco', f, t.x + 2.5, t.y + 0.5, 0, 'pradera');
      this._add({ k: PK.LOW, f, x0: t.x, y0: t.y + 0.1, x1: t.x + 5, y1: t.y + 0.9, h: 0.75, climb: 0, style: 'log', b: 'pradera', site: site.id });
    }
    // 3) cobertizo derrumbado: se pasa agachado por debajo
    const c = near(16, 38, 4);
    if (c) {
      const site = this._site('cobertizo', f, c.x + 2, c.y + 1.5, 0, 'pradera');
      this._add({ k: PK.CRAWL, f, x0: c.x, y0: c.y + 0.2, x1: c.x + 4, y1: c.y + 2.8, h: 1.05, top: 2.1, climb: 0, style: 'shed', b: 'pradera', site: site.id });
      // la caja de suministros del cobertizo (una vez por partida)
      this.caches.push({ id: 'pk_area_shed', f, x: c.x + 2, y: c.y + 1.5, z: 0, tier: 1, kind: 'restos', site: site.id, hidden: true });
    }
  }
}

/* ---------------------------------------------------------- plantillas
   Cada plantilla intenta colocar un sitio en (x, y); devuelve true si lo
   consigue. Los obstáculos de pasillo cruzan TODO el ancho (la gracia es
   saltarlos o pasar agachado: así sirven para huir del Bruto o del
   Escupidor); las estructuras van en salas abiertas o pegadas a un muro
   largo, nunca tapando un paso. */

/** Pasillo recto de 4–7 u con muro a los dos lados: devuelve su eje. */
function corridorAt(L, f, x, y) {
  const sp = L._span(f, x, y, 9);
  const wx = sp.e + sp.w + 1, wy = sp.n + sp.s + 1;
  if (wx >= 4 && wx <= 7 && wy >= 9) return { axis: 'y', a0: x - sp.w, a1: x + sp.e + 1 };   // pasillo norte-sur: se cruza de este a oeste
  if (wy >= 4 && wy <= 7 && wx >= 9) return { axis: 'x', a0: y - sp.n, a1: y + sp.s + 1 };
  return null;
}
function across(L, o, kind, depth, h, style, extra = {}) {
  const { f, x, y, sid, b } = o;
  const c = corridorAt(L, f, x, y); if (!c) return false;
  const box = c.axis === 'y' ? { x0: c.a0, x1: c.a1, y0: y + 0.5 - depth / 2, y1: y + 0.5 + depth / 2 } : { y0: c.a0, y1: c.a1, x0: x + 0.5 - depth / 2, x1: x + 0.5 + depth / 2 };
  // el obstáculo no puede estar en una puerta ni pisar celdas raras: comprobación de celdas
  if (!L._rectOk(f, box.x0, box.y0, box.x1, box.y1, sid)) return false;
  const site = L._site(style, f, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, sid, b);
  L._add({ k: kind, f, ...box, h, climb: 0, style, b, site: site.id, axis: c.axis, ...extra });
  return true;
}
/** Sala abierta de n×n (sin muros) centrada en (x, y). */
function roomAt(L, f, x, y, n, sid) {
  const h = n / 2;
  return L._rectOk(f, x - h - 1, y - h - 1, x + h + 1, y + h + 1, sid);
}
/** Estructura escalonada con premio arriba: escalón → plataforma → cima escalable. */
function tiered(L, o, cfg) {
  const { f, x, y, sid, b, rnd } = o;
  const n = cfg.size || 7;
  if (!roomAt(L, f, x, y, n + 2, sid)) return false;
  const site = L._site(cfg.kind, f, x, y, sid, b);
  const ox = x - n / 2, oy = y - n / 2;
  const dir = (rnd() * 4) | 0;   // hacia dónde mira la subida
  const rot = (u, v, w2, h2) => {   // caja en coordenadas locales (u a lo ancho, v hacia dentro) → mundo
    const r = [[u, v, w2, h2], [n - v - h2, u, h2, w2], [n - u - w2, n - v - h2, w2, h2], [v, n - u - w2, h2, w2]][dir];
    return { x0: ox + r[0], y0: oy + r[1], x1: ox + r[0] + r[2], y1: oy + r[1] + r[3] };
  };
  const faceSide = [SIDE.N, SIDE.E, SIDE.S, SIDE.W][dir];
  // base (se sube saltando o apoyando las manos), segundo nivel (borde: colgarse), cima (cara escalable)
  L._add({ k: cfg.lowK || PK.LOW, f, ...rot(0.5, 0.2, n - 1, 1.6), h: cfg.h1 || 1.0, climb: 0, style: cfg.s1, b, site: site.id });
  L._add({ k: PK.PLAT, f, ...rot(0.5, 1.8, n - 1, 2.4), h: cfg.h2 || 2.0, climb: 0, style: cfg.s2, b, site: site.id });
  L._add({ k: PK.PLAT, f, ...rot(1.2, 4.2, n - 2.4, n - 4.6), h: cfg.h3 || 3.8, climb: faceSide | (cfg.allFaces ? 15 : 0), style: cfg.s3, b, site: site.id });
  const top = rot(1.2, 4.2, n - 2.4, n - 4.6);
  const tier = 1 + Math.min(3, (o.s?.def?.danger || 1) >> 1);
  if (cfg.cache !== false) L.caches.push({ id: `pk_${site.id}`, f, x: (top.x0 + top.x1) / 2, y: (top.y0 + top.y1) / 2, z: cfg.h3 || 3.8, tier, kind: 'cofre', site: site.id });
  if (cfg.lookout) L.lookouts.push({ id: `lk_${site.id}`, f, x: (top.x0 + top.x1) / 2, y: (top.y0 + top.y1) / 2, z: cfg.h3 || 3.8, r: 46, site: site.id });
  return true;
}
/** Muralla pegada a un muro largo: camino elevado con escalera rota a un lado y cara escalable al otro. */
function rampart(L, o, cfg) {
  const { f, x, y, sid, b, rnd } = o;
  const sp = L._span(f, x, y, 14);
  // un muro pegado (a 1 celda) y espacio delante
  const opts = [];
  if (sp.n === 0 && sp.s >= 6 && sp.e + sp.w >= 12) opts.push('n');
  if (sp.s === 0 && sp.n >= 6 && sp.e + sp.w >= 12) opts.push('s');
  if (sp.w === 0 && sp.e >= 6 && sp.n + sp.s >= 12) opts.push('w');
  if (sp.e === 0 && sp.w >= 6 && sp.n + sp.s >= 12) opts.push('e');
  if (!opts.length) return false;
  const side = opts[(rnd() * opts.length) | 0];
  const len = 9 + ((rnd() * 4) | 0), d = 2.2, H = cfg.h || 2.2;
  let box;
  if (side === 'n') box = { x0: x - (len >> 1), x1: x - (len >> 1) + len, y0: y, y1: y + d };
  if (side === 's') box = { x0: x - (len >> 1), x1: x - (len >> 1) + len, y0: y + 1 - d, y1: y + 1 };
  if (side === 'w') box = { y0: y - (len >> 1), y1: y - (len >> 1) + len, x0: x, x1: x + d };
  if (side === 'e') box = { y0: y - (len >> 1), y1: y - (len >> 1) + len, x0: x + 1 - d, x1: x + 1 };
  const horiz = side === 'n' || side === 's';
  // espacio para la escalera rota en un extremo
  const st = horiz ? { x0: box.x1, x1: box.x1 + 2.6, y0: box.y0, y1: box.y1 } : { y0: box.y1, y1: box.y1 + 2.6, x0: box.x0, x1: box.x1 };
  if (!L._rectOk(f, Math.min(box.x0, st.x0), Math.min(box.y0, st.y0), Math.max(box.x1, st.x1), Math.max(box.y1, st.y1), sid)) return false;
  const site = L._site(cfg.kind || 'muralla', f, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, sid, b);
  const front = { n: SIDE.S, s: SIDE.N, w: SIDE.E, e: SIDE.W }[side];
  const far = horiz ? SIDE.W : SIDE.N;
  L._add({ k: PK.PLAT, f, ...box, h: H, climb: front * (cfg.climbFront ? 1 : 0) | far, style: cfg.style || 'rampart', b, site: site.id });
  // escalera rota: dos escalones (0,75 y 1,5)
  if (horiz) {
    L._add({ k: PK.LOW, f, x0: st.x0, x1: st.x0 + 1.3, y0: st.y0, y1: st.y1, h: 1.5, climb: 0, style: cfg.stepStyle || 'steps', b, site: site.id });
    L._add({ k: PK.LOW, f, x0: st.x0 + 1.3, x1: st.x1, y0: st.y0, y1: st.y1, h: 0.75, climb: 0, style: cfg.stepStyle || 'steps', b, site: site.id });
  } else {
    L._add({ k: PK.LOW, f, y0: st.y0, y1: st.y0 + 1.3, x0: st.x0, x1: st.x1, h: 1.5, climb: 0, style: cfg.stepStyle || 'steps', b, site: site.id });
    L._add({ k: PK.LOW, f, y0: st.y0 + 1.3, y1: st.y1, x0: st.x0, x1: st.x1, h: 0.75, climb: 0, style: cfg.stepStyle || 'steps', b, site: site.id });
  }
  if (cfg.cache) {
    const cx = horiz ? box.x0 + 1 : (box.x0 + box.x1) / 2, cy = horiz ? (box.y0 + box.y1) / 2 : box.y0 + 1;
    L.caches.push({ id: `pk_${site.id}`, f, x: cx, y: cy, z: H, tier: 1 + Math.min(3, (o.s?.def?.danger || 1) >> 1), kind: 'restos', site: site.id });
  }
  return true;
}
/** Piedras planas sobre el agua (pantano): cruzar sin el barro. */
function stones(L, o) {
  const { f, x, y, sid, b, rnd } = o;
  const bio = L.w.bio; if (!bio) return false;
  const isWater = (xx, yy) => bio.terrainAt(f, xx + 0.5, yy + 0.5) === 1 || bio.terrainAt(f, xx + 0.5, yy + 0.5) === 2;
  if (!isWater(x, y)) return false;
  const ang = ((rnd() * 4) | 0) * Math.PI / 2, ux = Math.round(Math.cos(ang)), uy = Math.round(Math.sin(ang));
  const pts = [];
  let px = x + 0.5, py = y + 0.5;
  for (let k = 0; k < 6; k++) {
    const cx = Math.floor(px), cy = Math.floor(py);
    if (!L._cellOk(f, cx, cy, sid) || !isWater(cx, cy)) break;
    pts.push([px, py]);
    const gap = 1.6 + rnd() * 0.8;           // de piedra a piedra: hay que saltar un poco
    px += ux * gap + (rnd() - 0.5) * 0.6 * uy; py += uy * gap + (rnd() - 0.5) * 0.6 * ux;
  }
  if (pts.length < 3) return false;
  for (const [sx, sy] of pts) if (L.near(f, sx - 1.5, sy - 1.5, sx + 1.5, sy + 1.5).length) return false;
  const site = L._site('piedras', f, pts[0][0], pts[0][1], sid, b);
  for (const [sx, sy] of pts) {
    const r = 0.45 + rnd() * 0.25;
    L._add({ k: PK.STONE, f, x0: sx - r, y0: sy - r, x1: sx + r, y1: sy + r, h: 0.32, climb: 0, style: 'stone', b, site: site.id });
  }
  return true;
}
/** Escondite: rincón con un paso bajo delante (sólo se entra agachado). */
function hideout(L, o, cfg) {
  const { f, x, y, sid, b, rnd } = o;
  const sp = L._span(f, x, y, 6);
  // callejón: muro a tres lados en 3 u
  const closed = [sp.n <= 2, sp.s <= 2, sp.e <= 2, sp.w <= 2];
  if (closed.filter(Boolean).length < 2) return false;
  // el paso bajo cruza la boca del rincón más abierto
  const dirs = [['n', sp.n, 0, -1], ['s', sp.s, 0, 1], ['e', sp.e, 1, 0], ['w', sp.w, -1, 0]].filter((d) => d[1] >= 3 && d[1] <= 7);
  if (!dirs.length) return false;
  const [, run, dx, dy] = dirs[(rnd() * dirs.length) | 0];
  // anchura de la boca
  const perp = dx ? { a: sp.n, b: sp.s } : { a: sp.w, b: sp.e };
  const wid = perp.a + perp.b + 1;
  if (wid > 7 || wid < 3) return false;
  const k = Math.min(run, 2) + 0.5;
  const mx = x + 0.5 + dx * k, my = y + 0.5 + dy * k;
  const box = dx ? { x0: mx - 0.7, x1: mx + 0.7, y0: y - perp.a, y1: y + perp.b + 1 } : { y0: my - 0.7, y1: my + 0.7, x0: x - perp.a, x1: x + perp.b + 1 };
  if (!L._rectOk(f, Math.min(box.x0, x - 1), Math.min(box.y0, y - 1), Math.max(box.x1, x + 2), Math.max(box.y1, y + 2), sid)) return false;
  const site = L._site('escondite', f, x + 0.5, y + 0.5, sid, b);
  L._add({ k: PK.CRAWL, f, ...box, h: 1.05, top: 2.4, climb: 0, style: cfg.style || 'slab', b, site: site.id });
  // el hueco de detrás: escondite parcial (las criaturas que no se agachan no entran; las demás te pierden antes)
  const hx0 = dx > 0 ? x - 1.5 : dx < 0 ? mx + 0.7 : x - perp.a, hx1 = dx > 0 ? mx - 0.7 : dx < 0 ? x + 2.5 : x + perp.b + 1;
  const hy0 = dy > 0 ? y - 1.5 : dy < 0 ? my + 0.7 : y - perp.a, hy1 = dy > 0 ? my - 0.7 : dy < 0 ? y + 2.5 : y + perp.b + 1;
  L.hides.push({ id: `hd_${site.id}`, f, x0: Math.min(hx0, hx1), y0: Math.min(hy0, hy1), x1: Math.max(hx0, hx1), y1: Math.max(hy0, hy1), kind: 'escondite', site: site.id });
  if (rnd() < 0.6) L.caches.push({ id: `pk_${site.id}`, f, x: x + 0.5 - dx * 0.6, y: y + 0.5 - dy * 0.6, z: 0, tier: 1, kind: 'restos', site: site.id, hidden: true });
  return true;
}

/** Refugio seguro: un rincón con fogata de corredores (las criaturas no entran en su radio). */
function campRefuge(L, o) {
  const { f, x, y, sid, b } = o;
  const sp = L._span(f, x, y, 10);
  // pegado a un muro (rincón protegido) con sitio delante
  const walls = (sp.n <= 3) + (sp.s <= 3) + (sp.e <= 3) + (sp.w <= 3);
  if (walls < 1 || sp.n + sp.s < 7 || sp.e + sp.w < 7) return false;
  if (!L._rectOk(f, x - 2.5, y - 2.5, x + 3.5, y + 3.5, sid)) return false;
  for (const q of L.refuges) if (q.f === f && Math.hypot(q.x - x, q.y - y) < 60) return false;
  const site = L._site('refugio', f, x + 0.5, y + 0.5, sid, b);
  L.refuges.push({ id: `rf_${site.id}`, f, x: x + 0.5, y: y + 0.5, r: 4.5, kind: 'seguro', site: site.id });
  return true;
}

const lowAcross = (style, h, depth) => (L, o) => across(L, o, PK.LOW, depth, h, style);
const crawlAcross = (style) => (L, o) => across(L, o, PK.CRAWL, 2.2, 1.05, style, { top: 2.3 });

/* Identidad del movimiento por bioma (M5B §13). */
const TEMPLATES = {
  bosque: {
    struct: [(L, o) => tiered(L, o, { kind: 'raices', s1: 'rock', s2: 'rootrock', s3: 'roots', h3: 3.6, lookout: true }),
      (L, o) => rampart(L, o, { kind: 'raices_altas', style: 'rootrock', stepStyle: 'rock', h: 2.0, cache: true })],
    hide: [(L, o) => hideout(L, o, { style: 'bramble' })],
    corridor: [lowAcross('log', 0.8, 1.0), lowAcross('log', 0.95, 1.1), crawlAcross('trunk')],
  },
  pantano: {
    struct: [(L, o) => tiered(L, o, { kind: 'pasarela', s1: 'plank', s2: 'plank', s3: 'roots', h1: 0.8, h2: 1.9, h3: 3.4, lookout: true }),
      (L, o) => rampart(L, o, { kind: 'pasarela_alta', style: 'boardwalk', stepStyle: 'plank', h: 1.8, cache: true })],
    hide: [(L, o) => hideout(L, o, { style: 'trunk' })],
    corridor: [stones, stones, stones, lowAcross('log', 0.7, 1.0)],
  },
  ruinas: {
    struct: [(L, o) => tiered(L, o, { kind: 'estrado', s1: 'stone', s2: 'stone', s3: 'ledges', h3: 3.9, lookout: true }),
      (L, o) => rampart(L, o, { kind: 'muro_roto', style: 'ruinwall', stepStyle: 'stone', h: 2.1, cache: true })],
    hide: [(L, o) => hideout(L, o, { style: 'slab' })],
    corridor: [lowAcross('brokenwall', 1.1, 0.9), lowAcross('column', 0.9, 1.2), crawlAcross('slab')],
  },
  cavernas: {
    struct: [(L, o) => tiered(L, o, { kind: 'repisa', s1: 'rock', s2: 'rock', s3: 'rockface', h2: 1.8, h3: 3.5 }),
      (L, o) => rampart(L, o, { kind: 'cornisa', style: 'rockface', stepStyle: 'rock', h: 2.2, climbFront: true, cache: true })],
    hide: [(L, o) => hideout(L, o, { style: 'tunnel' })],
    corridor: [lowAcross('rock', 1.0, 1.3), crawlAcross('tunnel')],
  },
  fortaleza: {
    struct: [(L, o) => rampart(L, o, { kind: 'muralla', style: 'rampart', stepStyle: 'steps', h: 2.3, climbFront: true, cache: true }),
      (L, o) => tiered(L, o, { kind: 'torre', s1: 'steps', s2: 'stone', s3: 'stones', h2: 2.1, h3: 4.4, lookout: true })],
    hide: [(L, o) => hideout(L, o, { style: 'portcullis' })],
    corridor: [lowAcross('barricade', 1.0, 1.0), crawlAcross('portcullis')],
  },
};

/* ---------------------------------------------------------- geometría */
const EMPTY = [];
function now() { return (typeof performance !== 'undefined' ? performance : Date).now(); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
/** Distancia de un punto a la caja (0 si está dentro). */
function boxDist(ft, x, y) {
  const dx = x - clamp(x, ft.x0, ft.x1), dy = y - clamp(y, ft.y0, ft.y1);
  return Math.hypot(dx, dy);
}
function hitBox(ft, x, y, r) {
  const nx = clamp(x, ft.x0, ft.x1), ny = clamp(y, ft.y0, ft.y1);
  const dx = x - nx, dy = y - ny;
  return dx * dx + dy * dy < r * r;
}
/** Distancia a lo largo del rayo hasta que un círculo de radio r toca la caja (aprox.: caja inflada). */
function rayBox(ft, x, y, dx, dy, r) {
  const x0 = ft.x0 - r, x1 = ft.x1 + r, y0 = ft.y0 - r, y1 = ft.y1 + r;
  let t0 = -Infinity, t1 = Infinity;
  if (Math.abs(dx) < 1e-9) { if (x < x0 || x > x1) return null; } else { let a = (x0 - x) / dx, b = (x1 - x) / dx; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
  if (Math.abs(dy) < 1e-9) { if (y < y0 || y > y1) return null; } else { let a = (y0 - y) / dy, b = (y1 - y) / dy; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
  if (t1 < Math.max(0, t0)) return null;
  return Math.max(0, t0);
}
/** Cara de la caja por la que entra el rayo. */
function faceOf(ft, x, y, dx, dy, r) {
  const tx = Math.abs(dx) < 1e-9 ? -Infinity : (dx > 0 ? (ft.x0 - r - x) / dx : (ft.x1 + r - x) / dx);
  const ty = Math.abs(dy) < 1e-9 ? -Infinity : (dy > 0 ? (ft.y0 - r - y) / dy : (ft.y1 + r - y) / dy);
  if (tx >= ty) return dx > 0 ? SIDE.W : SIDE.E;
  return dy > 0 ? SIDE.N : SIDE.S;
}

/** Crea la capa (la llama World al terminar). */
/** M14 §4: superficie de un peldaño de escalera (vertical.js) bajo un círculo de radio r: el medio peldaño más
    alto que toca, dentro de su caja. */
export function subAltura(ft, x, y, r = 0) {
  const S = ft.sub;
  const s = ((S.ax === 'x' ? x : y) - S.a0) * S.dir;
  const se = Math.max(S.s0, Math.min(S.s1 - 1e-6, s - r));
  const j = Math.max(0, Math.min(S.n - 1, Math.floor(se / S.l)));
  return +(S.top - S.r * (j + 1)).toFixed(4);
}

export function buildParkourLayer(w, K) {
  try { return new ParkourLayer(w, K); }
  catch (e) { console.warn('capa de parkour no disponible:', e?.message || e); return null; }
}
