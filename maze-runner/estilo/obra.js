// Maze Runner · Experiencia estilizada — obra del escenario.
// El territorio se levanta por tramos de 8 × 8 m. Cada tramo es una sola malla con el
// material común (luz.js). Los tramos se construyen por turnos de pocos milisegundos,
// primero los más próximos a donde va el viajero, y se liberan al alejarse: nunca se
// construye todo el territorio a la vez ni se bloquea un fotograma entero.
import * as T from '../vendor/three.module.js';
import { N, O, index, MAT, SECTORS, sectorOf } from './mundo.js';

const { sin, cos, PI, floor: fl, abs, min, max, hypot } = Math,
  tau = 2 * PI;
export const CH = 8,
  NC = Math.ceil(N / CH);

// Paleta (multiplica las texturas; 0,62 ≈ color neutro).
const C = {
  piedra: [0.62, 0.6, 0.56],
  clara: [0.74, 0.71, 0.66],
  oscura: [0.4, 0.39, 0.37],
  madera: [0.5, 0.36, 0.24],
  maderaO: [0.34, 0.24, 0.16],
  hierro: [0.2, 0.19, 0.18],
  bronce: [0.62, 0.42, 0.2],
  oro: [0.86, 0.62, 0.24],
  tela: [0.5, 0.14, 0.1],
  telaA: [0.16, 0.22, 0.38],
  paja: [0.72, 0.6, 0.34],
  hueso: [0.78, 0.74, 0.62],
  musgo: [0.24, 0.34, 0.14],
  hoja: [0.17, 0.25, 0.1],
  hojaC: [0.25, 0.32, 0.12],
  corteza: [0.34, 0.27, 0.2],
  flor: [0.8, 0.62, 0.3],
  fuego: [1.6, 0.85, 0.35],
  cristal: [0.45, 1.05, 1.25],
  vela: [1.5, 1.05, 0.55],
  negro: [0.08, 0.075, 0.07],
};

// Generador determinista por semilla.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const hash = (x, z) => {
  const h = sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - fl(h);
};

// Geometría consolidada. Atributos: posición, normal, tinta, tipo y desplazamiento.
export class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.k = [];
    this.s = [];
    this.i = [];
  }
  get verts() {
    return this.p.length / 3;
  }
  vert(p, n, c, k, s) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.c.push(c[0], c[1], c[2]);
    this.k.push(k);
    this.s.push(s[0], s[1]);
  }
  // Cuadrilátero a-b-c-d. grad: tinta por vértice. shift: hacia dónde mira la luz.
  quad(a, b, c, d, ink = C.piedra, k = 1, shift = [0, 0], grad = null, sway = null) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    if (k === 0 && ny < 0) (nx = -nx), (ny = -ny), (nz = -nz);
    const j = this.verts,
      nn = [nx, ny, nz];
    const pts = [a, b, c, d];
    for (let q = 0; q < 4; q++) this.vert(pts[q], nn, grad ? grad[q] : ink, k, sway ? [sway[q], 0] : shift);
    this.i.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  tri(a, b, c, ink, k = 1, shift = [0, 0]) {
    this.quad(a, b, c, c, ink, k, shift);
  }
  // Caja orientada (rot sobre Y). bottom: dibujar la cara inferior.
  box(x, y, z, w, h, d, c = C.piedra, k = 1, rot = 0, bottom = false, shift = [0, 0], top = c) {
    const cr = cos(rot),
      sr = sin(rot);
    const ring = (Y) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) => [x + (i * w * cr + j * d * sr) * 0.5, Y, z + (j * d * cr - i * w * sr) * 0.5]);
    const a = ring(y),
      b = ring(y + h);
    this.quad(b[0], b[1], b[2], b[3], top, k, shift);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(a[i], a[j], b[j], b[i], c, k, shift);
    }
    if (bottom) this.quad(a[3], a[2], a[1], a[0], c, k, shift);
  }
  // Sólido de revolución: perfil [[altura, radio]...].
  turn(x, y, z, profile, c = C.piedra, k = 3, n = 10, rot = 0, sx = 1, sz = 1) {
    let r;
    for (const [h, w] of profile) {
      const b = [];
      for (let i = 0; i < n; i++) {
        const a = rot + (tau * i) / n;
        b.push([x + w * sx * sin(a), y + h, z + w * sz * cos(a)]);
      }
      if (r)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          this.quad(r[i], r[j], b[j], b[i], c, k);
        }
      r = b;
    }
  }
  // Viga entre dos puntos con radios r (inicio) y s (final).
  beam(a, b, r, s, c, k = 3, n = 6, sway = null) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      dir = B.clone().sub(A).normalize();
    const u = new T.Vector3(0, 1, 0);
    if (abs(dir.y) > 0.94) u.set(1, 0, 0);
    u.cross(dir).normalize();
    const v = dir.clone().cross(u);
    const pt = (p, t, rr) => p.clone().addScaledVector(u, rr * cos(t)).addScaledVector(v, rr * sin(t)).toArray();
    for (let j = 0; j < n; j++) {
      const l = (tau * j) / n,
        h = (tau * (j + 1)) / n;
      this.quad(pt(A, l, r), pt(A, h, r), pt(B, h, s), pt(B, l, s), c, k, [0, 0], null, sway);
    }
    if (s > 0.02) {
      const cap = [];
      for (let j = 0; j < n; j++) cap.push(pt(B, (tau * j) / n, s));
      for (let j = 1; j < n - 1; j++) this.tri(cap[0], cap[j], cap[j + 1], c, k);
    }
  }
  // Masa irregular (rocas, copas, matas): esfera deformada.
  lump(x, y, z, rx, ry, rz, c, k = 3, seed = 1, seg = 7, rings = 4, rough = 0.18, sway = 0, base = 0) {
    const R = rng(seed * 7919 + 13),
      ph = R() * 9,
      ph2 = R() * 9;
    const rowsArr = [];
    for (let j = 0; j <= rings; j++) {
      const v = j / rings,
        th = v * PI,
        row = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * tau,
          nn = 1 + rough * (sin(a * 3 + ph + v * 4) * 0.6 + sin(a * 5 - ph2 + v * 7) * 0.4);
        const yy = y + ry * cos(th) * (j === rings ? 1 : nn);
        row.push([x + rx * sin(th) * sin(a) * nn, max(base, yy), z + rz * sin(th) * cos(a) * nn]);
      }
      rowsArr.push(row);
    }
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < seg; i++) {
        const q = (i + 1) % seg,
          a = rowsArr[j][i],
          b = rowsArr[j][q],
          cc = rowsArr[j + 1][q],
          d = rowsArr[j + 1][i];
        const sw = sway ? [a, b, cc, d].map((p) => max(0, (p[1] - base) * sway)) : null;
        const shade = j === 0 ? c : c.map((v) => v * (1 - 0.07 * j));
        this.quad(d, cc, b, a, shade, k, [0, 0], null, sw);
        // Normales suaves (radiales): copas y rocas sin facetas duras.
        const nb = this.n.length - 12;
        [d, cc, b, a].forEach((p, q) => {
          let nx = (p[0] - x) / (rx * rx),
            ny = (p[1] - y) / (ry * ry),
            nz = (p[2] - z) / (rz * rz);
          const l = hypot(nx, ny, nz) || 1;
          this.n[nb + q * 3] = nx / l;
          this.n[nb + q * 3 + 1] = ny / l;
          this.n[nb + q * 3 + 2] = nz / l;
        });
      }
  }
  mesh(material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('ink', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(this.k, 1));
    g.setAttribute('shift', new T.Float32BufferAttribute(this.s, 2));
    g.setIndex(this.verts > 65000 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    const m = new T.Mesh(g, material);
    m.matrixAutoUpdate = false;
    return m;
  }
}

const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, k) => a.map((v) => v * k);
const tone = (a, t) => a.map((v, i) => v * t[i]);

// ─────────────────────────────── piezas ───────────────────────────────
// Cada constructor recibe el lote, la pieza y un azar propio de la pieza.
function rotp(o, lx, lz) {
  const c = cos(o.rot || 0),
    s = sin(o.rot || 0);
  return [o.x + lx * c + lz * s, o.z + lz * c - lx * s];
}
function fern(b, x, y, z, h, R, wet = false) {
  const a = R() * tau;
  for (let i = 0; i < 6; i++) {
    const t = a + 2.4 * i,
      r = h * (0.34 + 0.57 * R()),
      l = h * (0.52 + R() * 0.66),
      w = 0.09 * l;
    const c = wet ? [0.2 + R() * 0.15, 0.34 + R() * 0.2, 0.14] : [0.22 + R() * 0.14, 0.3 + R() * 0.16, 0.09];
    const p = (u, v, Y) => [x + r * u * sin(t) + w * v * cos(t), y + l * Y, z + r * u * cos(t) - w * v * sin(t)];
    const start = p(0, 0, -0.04),
      tip = p(1, 0, 0.5 + R() * 0.5),
      mid = p(0.4, 0, 0.66);
    for (const s of [-1, 1]) b.quad(start, p(0.47, s, 0.56), tip, mid, c, 8, [0, 0], null, [0, 0.25, 0.4, 0.3]);
  }
}
function grassTuft(b, x, y, z, h, R, col = C.hojaC) {
  for (let i = 0; i < 4; i++) {
    const a = R() * tau,
      l = h * (0.6 + R() * 0.6),
      w = 0.05;
    const dx = sin(a),
      dz = cos(a),
      lean = 0.18 + R() * 0.2;
    const c = mixc(col, [0.5, 0.48, 0.2], R() * 0.4);
    b.quad([x - dz * w, y, z + dx * w], [x + dz * w, y, z - dx * w], [x + dx * lean * l, y + l, z + dz * lean * l], [x + dx * lean * l, y + l, z + dz * lean * l], c, 8, [0, 0], null, [0, 0, 0.6, 0.6]);
  }
}
function rubble(b, x, y, z, R, n = 4, c = C.piedra, spread = 0.6) {
  for (let i = 0; i < n; i++) {
    const s = 0.08 + R() ** 2 * 0.22;
    b.lump(x + (R() - 0.5) * spread * 2, y, z + (R() - 0.5) * spread * 2, s * 1.3, s * 0.8, s, mul(c, 0.8 + R() * 0.3), 3, (R() * 1e5) | 0, 5, 2, 0.3, 0, y);
  }
}
function flame(F, x, y, z, s = 1, kind = 0) {
  F.push({ x, y, z, s, kind });
}

const BUILD = {
  pilar(b, o, R) {
    const y = o.y;
    b.box(o.x, y, o.z, 1.3, 0.45, 1.3, C.oscura, 1);
    b.turn(o.x, y + 0.45, o.z, [[0, 0.5], [0.12, 0.46], [o.h - 0.95, 0.4], [o.h - 0.7, 0.5], [o.h - 0.55, 0.52]], C.clara, 3, 12);
    b.box(o.x, y + o.h - 0.55, o.z, 1.25, 0.55, 1.25, C.piedra, 1);
  },
  pilar_roto(b, o, R) {
    const y = o.y;
    b.box(o.x, y, o.z, 1.3, 0.42, 1.3, C.oscura, 1);
    const top = o.h;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * tau,
        a1 = ((i + 1) / 12) * tau,
        h0 = top - 0.3 + 0.4 * hash(i, o.v),
        h1 = top - 0.3 + 0.4 * hash(i + 1, o.v);
      b.quad([o.x + 0.45 * sin(a0), y + 0.42, o.z + 0.45 * cos(a0)], [o.x + 0.45 * sin(a1), y + 0.42, o.z + 0.45 * cos(a1)], [o.x + 0.42 * sin(a1), y + h1, o.z + 0.42 * cos(a1)], [o.x + 0.42 * sin(a0), y + h0, o.z + 0.42 * cos(a0)], C.clara, 3);
      b.tri([o.x, y + top - 0.1, o.z], [o.x + 0.42 * sin(a0), y + h0, o.z + 0.42 * cos(a0)], [o.x + 0.42 * sin(a1), y + h1, o.z + 0.42 * cos(a1)], C.piedra, 3);
    }
    rubble(b, o.x + 0.8, y, o.z + 0.4, R, 4, C.clara);
  },
  fuste(b, o, R) {
    const [ax, az] = rotp(o, -o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2, 0),
      r = o.h / 2;
    const segs = 3;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs + 0.01,
        t1 = (i + 1) / segs - 0.01;
      b.beam([ax + (bx - ax) * t0, o.y + r, az + (bz - az) * t0], [ax + (bx - ax) * t1, o.y + r, az + (bz - az) * t1], r, r, C.clara, 3, 9);
    }
    fern(b, ax, o.y, az, 0.5, R);
  },
  muro_roto(b, o, R) {
    // Sillares escalonados de un muro caído.
    const rows = 4,
      bw = 0.75;
    for (let r = 0; r < rows; r++) {
      const n = fl(o.w / bw) - (r > 1 ? r - 1 : 0);
      for (let i = 0; i < n; i++) {
        if (hash(i + r * 9, o.v) < 0.12 * r) continue;
        const lx = -o.w / 2 + bw * (i + 0.5) + (r % 2) * 0.3,
          [x, z] = rotp(o, lx, 0);
        b.box(x, o.y + r * (o.h / rows), z, bw - 0.04, o.h / rows - 0.03, o.d, mixc(C.piedra, C.clara, hash(i, r)), 1, o.rot || 0);
      }
    }
    const [rx, rz] = rotp(o, 0.3, o.d);
    rubble(b, rx, o.y, rz, R, 3);
  },
  tronco(b, o, R) {
    const [ax, az] = rotp(o, -o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2, 0),
      r = o.h / 2;
    b.beam([ax, o.y + r, az], [bx, o.y + r * 0.85, bz], r, r * 0.8, C.corteza, 7, 8);
    b.beam([ax, o.y + r, az], [ax - (bx - ax) * 0.03, o.y + r, az - (bz - az) * 0.03], r * 0.95, 0.01, [0.62, 0.5, 0.34], 2, 8);
    b.lump((ax + bx) / 2, o.y + r * 1.7, (az + bz) / 2, o.w * 0.25, 0.08, 0.3, C.musgo, 3, o.v, 6, 2, 0.3);
    for (let i = 0; i < 2; i++) b.beam([ax + (bx - ax) * (0.3 + i * 0.35), o.y + r, az + (bz - az) * (0.3 + i * 0.35)], [ax + (bx - ax) * (0.35 + i * 0.35) + 0.3, o.y + r + 0.7, az + (bz - az) * (0.3 + i * 0.35) + 0.2], 0.06, 0.02, C.corteza, 7, 4);
    fern(b, bx, o.y, bz, 0.6, R);
  },
  arco_bajo(b, o, R) {
    const [lx, lz] = rotp(o, -o.w / 2 + 0.2, 0),
      [rx, rz] = rotp(o, o.w / 2 - 0.2, 0);
    for (const [x, z] of [[lx, lz], [rx, rz]]) b.box(x, o.y, z, 0.42, o.y0 ?? 1.1, o.d, C.piedra, 1, o.rot || 0);
    b.box(o.x, o.y + (o.y0 ?? 1.1), o.z, o.w, o.h - (o.y0 ?? 1.1), o.d, C.clara, 1, o.rot || 0, true);
    for (let i = 0; i < 3; i++) fern(b, ...rotp(o, (R() - 0.5) * o.w, (R() - 0.5) * o.d), o.y + o.h, 0.4, R);
  },
  raiz(b, o, R) {
    for (let i = 0; i < 4; i++) {
      const [ax, az] = rotp(o, -o.w / 2 + R() * 0.3, (R() - 0.5) * o.d),
        [bx, bz] = rotp(o, o.w / 2 - R() * 0.3, (R() - 0.5) * o.d);
      b.beam([ax, o.y - 0.05, az], [(ax + bx) / 2, o.y + o.h * (0.6 + R() * 0.4), (az + bz) / 2], 0.14, 0.12, C.corteza, 7, 5);
      b.beam([(ax + bx) / 2, o.y + o.h * 0.7, (az + bz) / 2], [bx, o.y - 0.05, bz], 0.12, 0.06, C.corteza, 7, 5);
    }
  },
  bloque(b, o, R) {
    b.box(o.x, o.y, o.z, o.w, o.h, o.d, C.piedra, 1, o.rot || 0);
    b.box(o.x, o.y + o.h, o.z, o.w * 0.94, 0.06, o.d * 0.94, C.musgo, 3, o.rot || 0);
  },
  terraza(b, o, R) {
    BUILD.bloque(b, o, R);
  },
  plataforma(b, o, R) {
    // Andamio de madera con escalones de cajones.
    const h = o.h;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [x, z] = rotp(o, (i * o.w) / 2.2, (j * o.d) / 2.2);
      b.box(x, o.y, z, 0.2, h, 0.2, C.maderaO, 2);
    }
    b.box(o.x, o.y + h - 0.12, o.z, o.w, 0.12, o.d, C.madera, 2, o.rot || 0);
    const [cx, cz] = rotp(o, o.w / 2 + 0.5, 0);
    b.box(cx, o.y, cz, 0.9, h * 0.55, 0.9, C.madera, 2, o.rot || 0);
  },
  roca(b, o, R) {
    const c = mixc(C.piedra, C.oscura, R() * 0.5);
    b.lump(o.x, o.y + o.h * 0.35, o.z, o.w * 0.55, o.h * 0.75, o.d * 0.55, c, 3, o.v, 8, 4, 0.22, 0, o.y - 0.1);
    b.lump(o.x + 0.1, o.y + o.h * 0.95, o.z, o.w * 0.35, 0.08, o.d * 0.35, C.musgo, 3, o.v + 1, 7, 2, 0.3);
    grassTuft(b, o.x + o.w * 0.5, o.y, o.z, 0.4, R);
  },
  peña(b, o, R) {
    BUILD.roca(b, o, R);
    b.lump(o.x - o.w * 0.3, o.y + o.h * 0.25, o.z + o.d * 0.3, o.w * 0.3, o.h * 0.4, o.d * 0.3, C.oscura, 3, o.v + 3, 7, 3, 0.25, 0, o.y - 0.1);
  },
  estatua(b, o, R) {
    // Figura velada sobre pedestal: túnica, manos cruzadas y capucha.
    const y = o.y,
      st = mixc(C.clara, [0.66, 0.68, 0.6], 0.4);
    b.box(o.x, y, o.z, 1.4, 0.35, 1.4, C.oscura, 1, o.rot || 0);
    b.box(o.x, y + 0.35, o.z, 1.15, 0.55, 1.15, C.piedra, 1, o.rot || 0);
    const by = y + 0.9,
      H = o.h - 0.9;
    b.turn(o.x, by, o.z, [[0, 0.5], [H * 0.25, 0.44], [H * 0.55, 0.34], [H * 0.72, 0.3], [H * 0.78, 0.36], [H * 0.8, 0.2]], st, 3, 12, o.rot || 0, 1, 0.85);
    const [fx, fz] = rotp(o, 0, 0.26);
    b.beam([fx - 0.2, by + H * 0.55, fz], [fx + 0.05, by + H * 0.45, fz + 0.12], 0.08, 0.07, st);
    b.beam([fx + 0.2, by + H * 0.55, fz], [fx - 0.05, by + H * 0.45, fz + 0.12], 0.08, 0.07, st);
    b.lump(o.x, by + H * 0.88, o.z, 0.2, 0.25, 0.2, st, 3, o.v, 8, 4, 0.05);
    b.turn(o.x, by + H * 0.78, o.z, [[0, 0.28], [0.2, 0.27], [0.36, 0.18], [0.42, 0.02]], mul(st, 0.92), 3, 10, o.rot || 0);
    if ((o.v || 0) % 2) b.beam([o.x + 0.36, by + H * 0.4, o.z], [o.x + 0.42, by + H * 1.05, o.z + 0.05], 0.035, 0.03, C.bronce, 3, 5);
    b.lump(o.x, by + 0.02, o.z, 0.55, 0.06, 0.55, C.musgo, 3, o.v + 2, 8, 2, 0.4);
  },
  altar(b, o, R) {
    b.box(o.x, o.y, o.z, o.w + 0.3, 0.2, o.d + 0.3, C.oscura, 1, o.rot || 0);
    b.box(o.x, o.y + 0.2, o.z, o.w, o.h - 0.32, o.d, C.clara, 1, o.rot || 0);
    b.box(o.x, o.y + o.h - 0.12, o.z, o.w + 0.16, 0.12, o.d + 0.16, C.piedra, 1, o.rot || 0);
    const [cx, cz] = rotp(o, 0, 0);
    b.box(cx, o.y + o.h, cz, 0.6, 0.05, 0.4, C.tela, 3, o.rot || 0);
    b.turn(cx - 0.6, o.y + o.h, cz, [[0, 0.07], [0.22, 0.05], [0.24, 0.04]], C.hueso, 3, 6);
    b.turn(cx + 0.6, o.y + o.h, cz, [[0, 0.06], [0.16, 0.05], [0.18, 0.04]], C.hueso, 3, 6);
  },
  tumba(b, o, R) {
    b.box(o.x, o.y, o.z, o.w, o.h, o.d, C.piedra, 1, o.rot || 0);
    b.box(o.x, o.y + o.h, o.z, o.w * 0.8, 0.08, o.d * 0.85, C.clara, 3, o.rot || 0);
    const [hx, hz] = rotp(o, 0, -o.d * 0.3);
    b.lump(hx, o.y + o.h + 0.14, hz, 0.16, 0.1, 0.12, C.clara, 3, o.v);
  },
  sarcofago(b, o, R) {
    b.box(o.x, o.y, o.z, o.w, o.h * 0.8, o.d, C.oscura, 1, o.rot || 0);
    b.box(o.x, o.y + o.h * 0.8, o.z, o.w + 0.1, o.h * 0.2, o.d + 0.1, C.clara, 1, o.rot || 0);
    const [hx, hz] = rotp(o, 0, -o.d * 0.28),
      [fx, fz] = rotp(o, 0, o.d * 0.32);
    b.beam([fx, o.y + o.h + 0.12, fz], [hx, o.y + o.h + 0.14, hz], 0.24, 0.2, C.clara, 3, 6);
    b.lump(hx, o.y + o.h + 0.2, hz, 0.15, 0.15, 0.16, C.clara, 3, o.v);
  },
  cofre(b, o, R) {
    // Solo la caja: la tapa es una pieza móvil (cofres de juego.js).
    const c = o.tier >= 3 ? C.maderaO : C.madera;
    b.box(o.x, o.y, o.z, o.w, o.h * 0.62, o.d, c, 2, o.rot || 0);
    for (const s of [-0.38, 0.38]) {
      const [x, z] = rotp(o, s * o.w, 0);
      b.box(x, o.y, z, 0.07, o.h * 0.64, o.d + 0.03, C.hierro, 3, o.rot || 0);
    }
  },
  barril(b, o, R) {
    b.turn(o.x, o.y, o.z, [[0, 0.32], [o.h * 0.5, 0.4], [o.h, 0.32]], C.madera, 2, 10);
    b.turn(o.x, o.y + o.h, o.z, [[0, 0.32], [0.01, 0]], C.maderaO, 2, 10);
    for (const h of [0.15, 0.85]) b.turn(o.x, o.y + o.h * h - 0.03, o.z, [[0, 0.355 + 0.03], [0.07, 0.36 + 0.03]], C.hierro, 3, 10);
  },
  tinaja(b, o, R) {
    b.turn(o.x, o.y, o.z, [[0, 0.18], [0.2, 0.36], [0.55, 0.38], [0.8, 0.22], [0.92, 0.17], [0.95, 0.2]], [0.62, 0.38, 0.24], 3, 10);
  },
  caja(b, o, R) {
    b.box(o.x, o.y, o.z, o.w, o.h, o.d, C.madera, 2, o.rot || R() * 0.3);
    const r = o.rot || 0;
    for (const s of [-1, 1]) b.box(...rotp(o, (s * o.w) / 2.02, 0).slice(0, 1), o.y, rotp(o, (s * o.w) / 2.02, 0)[1], 0.04, o.h, o.d * 1.02, C.maderaO, 2, r);
  },
  fuente(b, o, R) {
    const r = o.w / 2;
    b.turn(o.x, o.y, o.z, [[0, r], [o.h * 0.9, r], [o.h, r - 0.05], [o.h, r - 0.3], [0.15, r - 0.32]], C.clara, 3, 16);
    b.turn(o.x, o.y + 0.5, o.z, [[0, r - 0.33], [0.001, 0]], [0.1, 0.2, 0.2], 6, 16);
    b.turn(o.x, o.y, o.z, [[0, 0.35], [1.2, 0.22], [1.3, 0.6], [1.45, 0.62], [1.5, 0.15], [1.9, 0.12], [2, 0.2], [2.1, 0.01]], C.piedra, 3, 10);
    b.turn(o.x, o.y + 1.42, o.z, [[0, 0.55], [0.01, 0]], [0.1, 0.2, 0.2], 6, 10);
    b.lump(o.x, o.y + o.h + 0.01, o.z, r * 0.95, 0.04, r * 0.95, C.musgo, 3, o.v, 12, 1, 0.3);
  },
  arbol(b, o, R) {
    // Tronco con raíces y ramas; copa de cuatro a seis masas que se mecen.
    const h = o.h,
      tr = 0.22 + h * 0.025,
      lean = (R() - 0.5) * 0.5;
    const top = [o.x + lean, o.y + h * 0.62, o.z + lean * 0.5];
    b.beam([o.x, o.y - 0.1, o.z], top, tr, tr * 0.6, C.corteza, 7, 7);
    for (let i = 0; i < 4; i++) {
      const a = R() * tau;
      b.beam([o.x + sin(a) * tr * 0.5, o.y + 0.35, o.z + cos(a) * tr * 0.5], [o.x + sin(a) * (tr + 0.6), o.y - 0.05, o.z + cos(a) * (tr + 0.6)], tr * 0.45, 0.04, C.corteza, 7, 5);
    }
    const leaf = mixc(C.hoja, C.hojaC, R());
    const n = 4 + ((R() * 3) | 0),
      cr = 1.6 + h * 0.2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * tau + R(),
        d = i === 0 ? 0 : cr * (0.45 + R() * 0.3),
        yy = o.y + h * (0.66 + R() * 0.22) + (i === 0 ? h * 0.12 : 0);
      const cx = top[0] + sin(a) * d,
        cz = top[2] + cos(a) * d;
      if (i) b.beam(top, [cx * 0.8 + top[0] * 0.2, yy - 0.3, cz * 0.8 + top[2] * 0.2], tr * 0.4, 0.05, C.corteza, 7, 4);
      const s = cr * (0.55 + R() * 0.3);
      b.lump(cx, yy, cz, s, s * 0.72, s, mixc(leaf, [0.12, 0.2, 0.08], R() * 0.4), 9, o.v + i, 8, 4, 0.22, 0.05 / h, o.y + h * 0.4);
    }
    for (let i = 0; i < 3; i++) fern(b, o.x + (R() - 0.5) * 2.5, o.y, o.z + (R() - 0.5) * 2.5, 0.5 + R() * 0.3, R);
  },
  arbusto(b, o, R) {
    const c = mixc(C.hoja, C.hojaC, R());
    for (let i = 0; i < 3; i++) b.lump(o.x + (R() - 0.5) * 0.7, o.y + 0.4, o.z + (R() - 0.5) * 0.7, 0.55, 0.45, 0.55, mul(c, 0.85 + R() * 0.3), 9, o.v + i, 7, 3, 0.25, 0.25, o.y - 0.05);
  },
  seto(b, o, R) {
    const n = Math.max(2, Math.round(o.w / 0.9));
    for (let i = 0; i < n; i++) {
      const [x, z] = rotp(o, -o.w / 2 + (i + 0.5) * (o.w / n), 0);
      b.lump(x, o.y + o.h * 0.5, z, 0.62, o.h * 0.58, o.d * 0.6, mixc(C.hoja, C.hojaC, R() * 0.6), 9, o.v + i, 7, 3, 0.18, 0.1, o.y - 0.05);
    }
  },
  helecho(b, o, R) {
    fern(b, o.x, o.y, o.z, 0.7, R);
  },
  hierba(b, o, R) {
    for (let i = 0; i < 3; i++) grassTuft(b, o.x + (R() - 0.5) * 0.8, o.y, o.z + (R() - 0.5) * 0.8, 0.35 + R() * 0.2, R);
  },
  flores(b, o, R) {
    BUILD.hierba(b, o, R);
    const fc = [C.flor, [0.78, 0.74, 0.7], [0.62, 0.36, 0.6]][(o.v || 0) % 3];
    for (let i = 0; i < 7; i++) {
      const x = o.x + (R() - 0.5) * 1.2,
        z = o.z + (R() - 0.5) * 1.2,
        h = 0.2 + R() * 0.2;
      b.beam([x, o.y, z], [x, o.y + h, z], 0.01, 0.01, C.hojaC, 8, 3, [0, 0, 0, 0]);
      b.lump(x, o.y + h, z, 0.06, 0.04, 0.06, fc, 3, i + o.v, 5, 2, 0.3);
    }
  },
  cascotes(b, o, R) {
    rubble(b, o.x, o.y, o.z, R, 7, C.piedra, o.w / 2);
  },
  cristal(b, o, R) {
    for (let i = 0; i < 5; i++) {
      const a = R() * tau,
        l = o.h * (0.4 + R() * 0.6),
        tilt = 0.15 + R() * 0.35,
        x = o.x + sin(a) * 0.2,
        z = o.z + cos(a) * 0.2;
      b.beam([x, o.y - 0.05, z], [x + sin(a) * tilt * l, o.y + l, z + cos(a) * tilt * l], 0.09 + R() * 0.06, 0.005, C.cristal, 4, 5);
    }
    rubble(b, o.x, o.y, o.z, R, 4, C.oscura, 0.5);
  },
  restos(b, o, R) {
    // Restos de una expedición: petate, mochila rota, huesos y una lanza partida.
    const [a, c] = rotp(o, -0.4, 0);
    b.beam([a - 0.5, o.y + 0.1, c], [a + 0.5, o.y + 0.1, c + 0.05], 0.12, 0.12, C.paja, 3, 6);
    const [m, n] = rotp(o, 0.5, 0.2);
    b.lump(m, o.y + 0.2, n, 0.25, 0.22, 0.2, [0.4, 0.32, 0.2], 3, o.v);
    for (let i = 0; i < 3; i++) b.beam([o.x + (R() - 0.5), o.y + 0.03, o.z + (R() - 0.5)], [o.x + (R() - 0.5), o.y + 0.04, o.z + (R() - 0.5)], 0.03, 0.025, C.hueso, 3, 4);
    b.lump(o.x + 0.3, o.y + 0.1, o.z - 0.3, 0.1, 0.09, 0.12, C.hueso, 3, o.v + 1);
    b.beam([o.x - 0.6, o.y + 0.03, o.z - 0.4], [o.x + 0.4, o.y + 0.05, o.z - 0.55], 0.025, 0.025, C.madera, 2, 4);
  },
  herramientas(b, o, R) {
    for (let i = 0; i < 3; i++) {
      const [x, z] = rotp(o, -0.3 + i * 0.3, 0);
      b.beam([x, o.y, z + 0.25], [x + 0.05, o.y + 1.2, z - 0.15], 0.025, 0.025, C.madera, 2, 4);
      b.box(x + 0.05, o.y + (i === 1 ? 1.05 : 0.02), z - (i === 1 ? 0.15 : -0.25), 0.2, 0.25, 0.04, C.hierro, 3, o.rot || 0);
    }
  },
  charco(b, o, R) {
    b.turn(o.x, o.y + 0.015, o.z, [[0, o.w / 2], [0.001, 0]], [0.1, 0.2, 0.2], 6, 9, 0, 1, o.d / o.w);
  },
  muneco(b, o, R) {
    // Muñeco de entrenamiento: poste, cruceta y cuerpo de paja. Con «equip» lo viste actores.js.
    if (o.equip) {
      b.box(o.x, o.y, o.z, 0.8, 0.12, 0.8, C.maderaO, 2, o.rot || 0);
      b.beam([o.x, o.y, o.z], [o.x, o.y + 0.9, o.z], 0.05, 0.05, C.maderaO, 2, 5);
      return;
    }
    b.beam([o.x, o.y, o.z], [o.x, o.y + 1.85, o.z], 0.07, 0.06, C.maderaO, 2, 5);
    const [ax, az] = rotp(o, -0.55, 0),
      [bx, bz] = rotp(o, 0.55, 0);
    b.beam([ax, o.y + 1.45, az], [bx, o.y + 1.45, bz], 0.05, 0.05, C.maderaO, 2, 5);
    b.turn(o.x, o.y + 0.75, o.z, [[0, 0.16], [0.3, 0.26], [0.75, 0.24], [0.85, 0.12]], C.paja, 3, 8);
    b.lump(o.x, o.y + 1.75, o.z, 0.15, 0.17, 0.15, C.paja, 3, o.v);
    b.turn(o.x, o.y + 1.1, o.z, [[0, 0.255], [0.08, 0.265]], C.tela, 3, 8);
  },
  diana(b, o, R) {
    for (const s of [-0.5, 0.5]) {
      const [x, z] = rotp(o, s, 0.1);
      b.beam([x, o.y, z], [x * 0.8 + o.x * 0.2, o.y + 1.6, z], 0.04, 0.04, C.maderaO, 2, 4);
    }
    const [x, z] = rotp(o, 0, -0.02);
    const r = o.rot || 0;
    b.turn(x, o.y + 1.2, z, [[0, 0.6], [0.12, 0.6], [0.13, 0.4], [0.14, 0.2], [0.141, 0]], C.paja, 3, 14, 0);
    b.box(x, o.y + 1.2 + 0.12, z, 0.3, 0.02, 0.3, C.tela, 3, r);
  },
  armero(b, o, R) {
    const r = o.rot || 0;
    for (const s of [-0.5, 0.5]) {
      const [x, z] = rotp(o, s * o.w, 0);
      b.box(x, o.y, z, 0.1, o.h, 0.4, C.maderaO, 2, r);
    }
    for (const h of [0.35, 1.2, 1.85]) b.box(o.x, o.y + h, o.z, o.w, 0.06, 0.4, C.madera, 2, r);
    // Armas apoyadas: siluetas de lanzas, espadas y hachas.
    const n = Math.max(3, fl(o.w / 0.32));
    for (let i = 0; i < n; i++) {
      const [x, z] = rotp(o, -o.w / 2 + 0.2 + (i * (o.w - 0.4)) / (n - 1), 0.08);
      const kind = (i + (o.v || 0)) % 4,
        top = kind === 0 ? 2.3 : kind === 1 ? 1.5 : 1.3;
      b.beam([x, o.y + 0.36, z], [x, o.y + top, z - 0.05], 0.02, 0.02, kind === 1 ? C.clara : C.madera, kind === 1 ? 3 : 2, 4);
      if (kind === 0) b.beam([x, o.y + top, z - 0.05], [x, o.y + top + 0.25, z - 0.05], 0.04, 0.003, C.clara, 3, 4);
      if (kind === 2) b.box(x, o.y + top - 0.25, z - 0.05, 0.22, 0.2, 0.03, C.clara, 3, r);
      if (kind === 1) b.box(x, o.y + 0.55, z, 0.18, 0.03, 0.04, C.bronce, 3, r);
    }
  },
  yunque(b, o, R) {
    b.turn(o.x, o.y, o.z, [[0, 0.3], [0.45, 0.22], [0.48, 0.24]], C.maderaO, 2, 8);
    b.box(o.x, o.y + 0.48, o.z, 0.6, 0.18, 0.26, C.hierro, 3, o.rot || 0);
    const [hx, hz] = rotp(o, 0.38, 0);
    b.beam([hx - 0.08 * cos(o.rot || 0), o.y + 0.6, hz], [hx + 0.16, o.y + 0.62, hz], 0.08, 0.01, C.hierro, 3, 5);
  },
  forja(b, o, R) {
    b.box(o.x, o.y, o.z, o.w, o.h, o.d, C.oscura, 1, o.rot || 0);
    b.box(o.x, o.y + o.h, o.z, o.w * 0.7, 0.06, o.d * 0.6, C.fuego, 4, o.rot || 0);
    const [cx, cz] = rotp(o, 0, -o.d / 2 + 0.3);
    b.box(cx, o.y + o.h, cz, o.w * 0.5, 2.6, 0.5, C.piedra, 1, o.rot || 0);
    b.turn(cx, o.y + o.h + 2.6, cz, [[0, 0.4], [1.2, 0.3]], C.oscura, 3, 6);
  },
  mesa(b, o, R) {
    const r = o.rot || 0;
    b.box(o.x, o.y + o.h - 0.08, o.z, o.w, 0.08, o.d, C.madera, 2, r);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [x, z] = rotp(o, i * (o.w / 2 - 0.1), j * (o.d / 2 - 0.1));
      b.box(x, o.y, z, 0.08, o.h - 0.08, 0.08, C.maderaO, 2, r);
    }
    // Objetos sobre la mesa: un mapa, una jarra y velas.
    const [mx, mz] = rotp(o, -o.w * 0.2, 0);
    b.box(mx, o.y + o.h, mz, 0.6, 0.01, 0.45, [0.82, 0.74, 0.55], 3, r + 0.2);
    const [jx, jz] = rotp(o, o.w * 0.3, 0.1);
    b.turn(jx, o.y + o.h, jz, [[0, 0.07], [0.12, 0.08], [0.2, 0.05]], [0.55, 0.35, 0.22], 3, 7);
  },
  estante(b, o, R) {
    const r = o.rot || 0;
    for (const s of [-0.5, 0.5]) b.box(...[rotp(o, s * o.w, 0)].map(([x, z]) => [x, o.y, z])[0], 0.08, o.h, o.d, C.maderaO, 2, r);
    for (let i = 0; i < 4; i++) {
      const y = o.y + 0.25 + i * 0.6;
      b.box(o.x, y, o.z, o.w, 0.05, o.d, C.madera, 2, r);
      for (let j = 0; j < 5; j++) {
        if (hash(i * 7 + j, o.v) < 0.3) continue;
        const [x, z] = rotp(o, -o.w / 2 + 0.25 + j * ((o.w - 0.5) / 4), 0);
        const t = hash(j, i + o.v);
        if (t < 0.5) b.turn(x, y + 0.05, z, [[0, 0.07], [0.14, 0.08], [0.2, 0.03], [0.26, 0.03]], mixc([0.3, 0.5, 0.4], [0.6, 0.3, 0.2], t * 2), 3, 6);
        else b.box(x, y + 0.05, z, 0.08, 0.3, 0.22, mixc(C.tela, C.telaA, t), 3, r);
      }
    }
  },
  caldero(b, o, R) {
    b.turn(o.x, o.y + 0.1, o.z, [[0, 0.2], [0.25, 0.48], [0.6, 0.5], [0.65, 0.44]], C.hierro, 3, 10);
    b.turn(o.x, o.y + 0.7, o.z, [[0, 0.42], [0.001, 0]], [0.25, 0.55, 0.2], 4, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * tau;
      b.beam([o.x + sin(a) * 0.35, o.y + 0.15, o.z + cos(a) * 0.35], [o.x + sin(a) * 0.45, o.y - 0.02, o.z + cos(a) * 0.45], 0.04, 0.03, C.hierro, 3, 4);
    }
    rubble(b, o.x, o.y, o.z, R, 5, C.negro, 0.35);
  },
  cama(b, o, R) {
    const r = o.rot || 0;
    b.box(o.x, o.y, o.z, o.w, 0.35, o.d, C.maderaO, 2, r);
    b.box(o.x, o.y + 0.35, o.z, o.w * 0.92, 0.14, o.d * 0.96, C.paja, 3, r);
    const [px, pz] = rotp(o, 0, -o.d * 0.38);
    b.lump(px, o.y + 0.55, pz, 0.32, 0.08, 0.16, [0.75, 0.7, 0.6], 3, o.v);
    const [bx, bz] = rotp(o, 0, o.d * 0.15);
    b.box(bx, o.y + 0.49, bz, o.w * 0.95, 0.05, o.d * 0.6, [0.42, 0.18, 0.12], 3, r);
  },
  banco(b, o, R) {
    const r = o.rot || 0;
    b.box(o.x, o.y + o.h - 0.08, o.z, o.w, 0.08, o.d, C.madera, 2, r);
    for (const s of [-0.4, 0.4]) {
      const [x, z] = rotp(o, s * o.w, 0);
      b.box(x, o.y, z, 0.1, o.h - 0.08, o.d * 0.9, C.maderaO, 2, r);
    }
  },
  tronco_asiento(b, o, R) {
    const [ax, az] = rotp(o, -o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2, 0);
    b.beam([ax, o.y + 0.24, az], [bx, o.y + 0.24, bz], 0.26, 0.24, C.corteza, 7, 8);
    b.box(o.x, o.y + 0.44, o.z, o.w * 0.85, 0.05, 0.28, [0.6, 0.48, 0.32], 2, o.rot || 0);
  },
  hogata(b, o, R, F) {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * tau;
      b.lump(o.x + sin(a) * 1.05, o.y + 0.12, o.z + cos(a) * 1.05, 0.24, 0.2, 0.2, mixc(C.piedra, C.oscura, R()), 3, i + 3, 6, 3, 0.25, 0, o.y - 0.05);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * tau + 0.3;
      b.beam([o.x + sin(a) * 0.7, o.y + 0.05, o.z + cos(a) * 0.7], [o.x + sin(a) * 0.08, o.y + 0.5, o.z + cos(a) * 0.08], 0.08, 0.06, C.maderaO, 7, 5);
    }
    b.turn(o.x, o.y + 0.03, o.z, [[0, 0.6], [0.02, 0]], C.fuego, 4, 9);
    flame(F, o.x, o.y + 0.35, o.z, 2.1, 0);
  },
  pozo(b, o, R) {
    b.turn(o.x, o.y, o.z, [[0, 1.05], [0.85, 1.05], [0.95, 1.1], [1.0, 1.1], [1.0, 0.85], [0.3, 0.85]], C.piedra, 3, 14);
    b.turn(o.x, o.y + 0.25, o.z, [[0, 0.84], [0.001, 0]], [0.05, 0.1, 0.12], 6, 14);
    for (const s of [-1, 1]) b.box(o.x + s * 0.95, o.y + 1, o.z, 0.14, 1.6, 0.14, C.maderaO, 2);
    b.beam([o.x - 1.0, o.y + 2.2, o.z], [o.x + 1.0, o.y + 2.2, o.z], 0.06, 0.06, C.madera, 2, 5);
    b.quad([o.x - 1.3, o.y + 2.5, o.z - 1.2], [o.x + 1.3, o.y + 2.5, o.z - 1.2], [o.x + 1.3, o.y + 3.1, o.z], [o.x - 1.3, o.y + 3.1, o.z], C.madera, 5);
    b.quad([o.x - 1.3, o.y + 3.1, o.z], [o.x + 1.3, o.y + 3.1, o.z], [o.x + 1.3, o.y + 2.5, o.z + 1.2], [o.x - 1.3, o.y + 2.5, o.z + 1.2], C.madera, 5);
    b.turn(o.x, o.y + 1.45, o.z, [[0, 0.16], [0.3, 0.18], [0.32, 0.14]], C.maderaO, 2, 7);
  },
  carro(b, o, R) {
    const r = o.rot || 0;
    b.box(o.x, o.y + 0.6, o.z, o.w, 0.12, o.d, C.madera, 2, r);
    for (const s of [-1, 1]) {
      const [x, z] = rotp(o, 0, (s * o.d) / 2);
      b.box(x, o.y + 0.72, z, o.w, 0.45, 0.08, C.madera, 2, r);
      for (const t of [-0.28, 0.28]) {
        const [wx, wz] = rotp(o, t * o.w, s * (o.d / 2 + 0.08));
        const nx = sin(r) * 0.06,
          nz = cos(r) * 0.06;
        b.beam([wx - nx, o.y + 0.5, wz - nz], [wx + nx, o.y + 0.5, wz + nz], 0.5, 0.5, C.maderaO, 2, 10);
      }
    }
    const [ax, az] = rotp(o, o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2 + 1.4, 0);
    b.beam([ax, o.y + 0.62, az], [bx, o.y + 0.15, bz], 0.05, 0.05, C.maderaO, 2, 4);
    for (let i = 0; i < 3; i++) {
      const [x, z] = rotp(o, -0.6 + i * 0.6, (R() - 0.5) * 0.6);
      b.box(x, o.y + 0.72, z, 0.55, 0.45, 0.5, C.madera, 2, r + R());
    }
  },
  torno(b, o, R) {
    // Torno de la caja de suministros: pórtico, rueda y cable hacia el foso.
    const r = o.rot || 0;
    for (const s of [-1, 1]) {
      const [x, z] = rotp(o, (s * o.w) / 2, 0);
      b.beam([x, o.y, z], [x * 0.85 + o.x * 0.15, o.y + o.h, z * 0.85 + o.z * 0.15], 0.14, 0.12, C.maderaO, 2, 5);
    }
    const [ax, az] = rotp(o, -o.w / 2 + 0.2, 0),
      [bx, bz] = rotp(o, o.w / 2 - 0.2, 0);
    b.beam([ax, o.y + o.h - 0.15, az], [bx, o.y + o.h - 0.15, bz], 0.12, 0.12, C.madera, 2, 6);
    const [wx, wz] = rotp(o, 0, 0.3);
    b.beam([wx - sin(r + PI / 2) * 0.12, o.y + 1.6, wz - cos(r + PI / 2) * 0.12], [wx + sin(r + PI / 2) * 0.12, o.y + 1.6, wz + cos(r + PI / 2) * 0.12], 0.9, 0.9, C.madera, 2, 12);
    b.beam([o.x, o.y + o.h - 0.2, o.z], [o.x, o.y + 0.3, o.z], 0.025, 0.025, C.hierro, 3, 4);
    b.box(o.x, o.y, o.z + 0.0, 2.2, 0.15, 1.6, C.hierro, 3, r);
  },
  farol(b, o, R) {
    b.beam([o.x, o.y, o.z], [o.x, o.y + o.h, o.z], 0.07, 0.05, C.hierro, 3, 5);
    b.beam([o.x, o.y + o.h - 0.1, o.z], [o.x + 0.35, o.y + o.h - 0.1, o.z], 0.025, 0.025, C.hierro, 3, 4);
    b.box(o.x + 0.35, o.y + o.h - 0.55, o.z, 0.22, 0.32, 0.22, C.vela, 4);
    b.turn(o.x + 0.35, o.y + o.h - 0.23, o.z, [[0, 0.16], [0.12, 0.02]], C.hierro, 3, 4, PI / 4);
  },
  estandarte(b, o, R) {
    b.beam([o.x, o.y, o.z], [o.x, o.y + o.h, o.z], 0.05, 0.04, C.maderaO, 2, 5);
    const [ax, az] = rotp(o, -0.6, 0.06),
      [bx, bz] = rotp(o, 0.6, 0.06);
    b.beam([ax, o.y + o.h - 0.15, az], [bx, o.y + o.h - 0.15, bz], 0.03, 0.03, C.maderaO, 2, 4);
    const top = o.y + o.h - 0.18,
      bot = o.y + o.h - 2.3;
    b.quad([ax, top, az], [bx, top, bz], [bx, bot + 0.2, bz], [ax, bot, az], C.tela, 3, [0, 0], null);
    const [mx, mz] = rotp(o, 0, 0.07);
    b.turn(mx, (top + bot) / 2, mz, [[0, 0.22], [0.001, 0]], C.oro, 3, 3, PI, 1, 0.2);
  },
  empalizada(b, o, R) {
    const n = Math.round(o.w / 0.32);
    for (let i = 0; i < n; i++) {
      const [x, z] = rotp(o, -o.w / 2 + (i + 0.5) * (o.w / n), 0),
        h = o.h * (0.85 + R() * 0.2);
      b.beam([x, o.y - 0.1, z], [x, o.y + h - 0.3, z], 0.15, 0.14, C.corteza, 7, 5);
      b.beam([x, o.y + h - 0.3, z], [x, o.y + h, z], 0.14, 0.01, mul(C.madera, 1.1), 2, 5);
    }
    for (const h of [0.6, 1.8]) b.beam([...rotp(o, -o.w / 2, -0.17)].flatMap((v, i) => (i ? [o.y + h, v] : [v])), [...rotp(o, o.w / 2, -0.17)].flatMap((v, i) => (i ? [o.y + h, v] : [v])), 0.05, 0.05, C.maderaO, 2, 4);
  },
  atalaya(b, o, R) {
    const h = o.h;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [x, z] = rotp(o, (i * o.w) / 2.3, (j * o.d) / 2.3);
      b.beam([x, o.y, z], [x * 0.95 + o.x * 0.05, o.y + h + 2.2, z * 0.95 + o.z * 0.05], 0.12, 0.1, C.maderaO, 2, 5);
    }
    b.box(o.x, o.y + h - 0.15, o.z, o.w, 0.15, o.d, C.madera, 2, o.rot || 0);
    for (const s of [-1, 1]) {
      b.box(...[rotp(o, 0, (s * o.d) / 2)].map(([x, z]) => [x, o.y + h, z])[0], o.w, 0.9, 0.08, C.madera, 2, o.rot || 0);
      b.box(...[rotp(o, (s * o.w) / 2, 0)].map(([x, z]) => [x, o.y + h, z])[0], 0.08, 0.9, o.d, C.madera, 2, o.rot || 0);
    }
    const y = o.y + h + 2.2;
    b.turn(o.x, y, o.z, [[0, o.w * 0.78], [1.1, 0.05]], C.paja, 5, 4, PI / 4);
    // Escalera de mano.
    const [lx, lz] = rotp(o, 0, o.d / 2 + 0.5),
      [tx, tz] = rotp(o, 0, o.d / 2);
    for (const s of [-0.25, 0.25]) {
      const [ox, oz] = [cos(o.rot || 0) * s, -sin(o.rot || 0) * s];
      b.beam([lx + ox, o.y, lz + oz], [tx + ox, o.y + h, tz + oz], 0.035, 0.035, C.madera, 2, 4);
    }
  },
  hamaca(b, o, R) {
    const [ax, az] = rotp(o, -o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2, 0);
    b.beam([ax, o.y, az], [ax, o.y + 1.4, az], 0.06, 0.05, C.maderaO, 2, 5);
    b.beam([bx, o.y, bz], [bx, o.y + 1.4, bz], 0.06, 0.05, C.maderaO, 2, 5);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push([ax + (bx - ax) * t, o.y + 1.3 - sin(t * PI) * 0.6, az + (bz - az) * t]);
    }
    const [nx, nz] = [cos(o.rot || 0) * 0.35, -sin(o.rot || 0) * 0.35];
    for (let i = 0; i < 6; i++) {
      const a = pts[i],
        c = pts[i + 1];
      b.quad([a[0] - nz, a[1], a[2] + nx], [c[0] - nz, c[1], c[2] + nx], [c[0] + nz, c[1], c[2] - nx], [a[0] + nz, a[1], a[2] - nx], [0.66, 0.6, 0.45], 3);
    }
  },
  relieve(b, o, R) {
    const r = o.rot || 0;
    b.box(o.x, o.y + 0.5, o.z, o.w, o.h, 0.12, C.clara, 1, r);
    // Figuras en bajorrelieve: procesión de tres siluetas.
    for (let i = 0; i < 3; i++) {
      const [x, z] = rotp(o, -0.6 + i * 0.6, 0.1);
      b.box(x, o.y + 0.7, z, 0.22, 1.1, 0.06, C.piedra, 3, r);
      b.lump(x, o.y + 1.95, z, 0.11, 0.12, 0.05, C.piedra, 3, i);
    }
    b.box(o.x, o.y + 0.5 + o.h - 0.15, o.z, o.w + 0.1, 0.15, 0.2, C.piedra, 1, r);
  },
  tapiz(b, o, R) {
    const r = o.rot || 0,
      [ax, az] = rotp(o, -o.w / 2, 0),
      [bx, bz] = rotp(o, o.w / 2, 0);
    const top = o.y + o.h + 0.4,
      bot = o.y + 0.5;
    b.beam([ax - 0.1, top, az], [bx + 0.1, top, bz], 0.04, 0.04, C.bronce, 3, 5);
    for (let i = 0; i < 6; i++) {
      const t0 = i / 6,
        t1 = (i + 1) / 6,
        d0 = (i % 2) * 0.04,
        d1 = ((i + 1) % 2) * 0.04;
      const p = (t, y, d) => [ax + (bx - ax) * t + sin(r) * d, y, az + (bz - az) * t + cos(r) * d];
      b.quad(p(t0, bot, d0), p(t1, bot, d1), p(t1, top, d1), p(t0, top, d0), i === 2 || i === 3 ? C.oro : C.tela, 3);
    }
  },
  nicho(b, o, R, F) {
    const r = o.rot || 0;
    b.box(o.x, o.y + 0.6, o.z, o.w, 0.12, 0.5, C.piedra, 1, r);
    b.box(o.x, o.y + 0.72, o.z, o.w - 0.2, o.h - 0.4, 0.04, C.negro, 3, r);
    for (let i = 0; i < 3; i++) {
      const [x, z] = rotp(o, -0.4 + i * 0.4, 0.12);
      b.turn(x, o.y + 0.72, z, [[0, 0.04], [0.12 + i * 0.05, 0.035]], [0.85, 0.8, 0.66], 3, 5);
      flame(F, x, o.y + 0.9 + i * 0.05, z, 0.25, 1);
    }
  },
  rosetón(b, o, R) {
    const y = o.y + 7.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * tau;
      b.beam([o.x, y, o.z], [o.x + sin(a) * 1.6, y + cos(a) * 1.6, o.z], 0.07, 0.05, C.piedra, 3, 4);
      b.beam([o.x + sin(a) * 1.6, y + cos(a) * 1.6, o.z], [o.x + sin(a + 0.52) * 1.6, y + cos(a + 0.52) * 1.6, o.z], 0.1, 0.1, C.piedra, 3, 4);
    }
    b.turn(o.x, y, o.z - 0.05, [[0, 1.55], [0.001, 0]], [0.5, 0.75, 1.15], 4, 12, 0, 1, 1);
  },
  muro(b, o) {
    b.box(o.x, o.y, o.z, o.w, o.h, o.d, C.piedra, 1, o.rot || 0);
  },
  torre(b, o, R, F) {
    // Torre de la puerta: zócalo, fuste con aspilleras, cornisa y almenas.
    const w = o.w,
      h = o.h,
      y = o.y;
    b.box(o.x, y - 0.5, o.z, w + 0.6, 1.6, w + 0.6, C.oscura, 1);
    b.box(o.x, y + 1.1, o.z, w, h - 2.2, w, C.piedra, 1);
    b.box(o.x, y + h - 1.1, o.z, w + 0.5, 0.45, w + 0.5, C.clara, 1);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const t = -w / 2 + 0.55 + j * ((w - 1.1) / 2);
        const pts = [[t, -w / 2 - 0.1], [t, w / 2 + 0.1], [-w / 2 - 0.1, t], [w / 2 + 0.1, t]][i];
        b.box(o.x + pts[0], y + h - 0.65, o.z + pts[1], 0.7, 0.75, 0.7, C.piedra, 1);
      }
    for (const s of [-1, 1]) {
      b.box(o.x + s * (w / 2 + 0.01), y + h * 0.55, o.z, 0.02, 1.2, 0.22, C.negro, 3);
      b.box(o.x, y + h * 0.55, o.z + s * (w / 2 + 0.01), 0.22, 1.2, 0.02, C.negro, 3);
    }
    b.lump(o.x, y + h - 0.7, o.z, w * 0.45, 0.1, w * 0.45, C.musgo, 3, o.v, 8, 2, 0.3);
    b.turn(o.x, y + h - 0.65, o.z, [[0, 0.3], [0.5, 0.55], [0.55, 0.5]], C.hierro, 3, 8);
    flame(F, o.x, y + h + 0.05, o.z, 1.3, 0);
  },
};

// Edificios del Área: muros por estilo, fachada abierta y tejado que se aparta.
const STYLE = {
  forja: { wall: 'piedra', roof: [0.42, 0.3, 0.26], trim: C.maderaO },
  armeria: { wall: 'piedra', roof: [0.36, 0.34, 0.4], trim: C.maderaO },
  botica: { wall: 'madera', roof: [0.38, 0.42, 0.3], trim: C.maderaO },
  mapas: { wall: 'madera', roof: [0.44, 0.34, 0.26], trim: C.maderaO },
  almacen: { wall: 'madera', roof: [0.4, 0.32, 0.25], trim: C.maderaO },
  cabaña: { wall: 'tronco', roof: [0.62, 0.52, 0.32], trim: C.corteza, paja: true },
};
function house(b, o, R, roofs) {
  const S = STYLE[o.style] || STYLE.almacen,
    w = o.w,
    d = o.d,
    H = o.h,
    y = o.y;
  const x0 = o.x - w / 2,
    x1 = o.x + w / 2,
    z0 = o.z - d / 2,
    z1 = o.z + d / 2;
  const t = 0.3;
  const sides = {
    n: [[x0, z0], [x1, z0], [0, -1]],
    e: [[x1, z0], [x1, z1], [1, 0]],
    s: [[x1, z1], [x0, z1], [0, 1]],
    w: [[x0, z1], [x0, z0], [-1, 0]],
  };
  const wallC = S.wall === 'piedra' ? C.piedra : S.wall === 'tronco' ? C.corteza : C.madera,
    wallK = S.wall === 'piedra' ? 1 : S.wall === 'tronco' ? 7 : 2;
  for (const [k, [a, c, nrm]] of Object.entries(sides)) {
    const len = hypot(c[0] - a[0], c[1] - a[1]),
      ux = (c[0] - a[0]) / len,
      uz = (c[1] - a[1]) / len;
    const P = (s, yy, inset = 0) => [a[0] + ux * s - nrm[0] * inset, yy, a[1] + uz * s - nrm[1] * inset];
    const segs = k === o.open ? [[0, 0.9], [len - 0.9, len]] : [[0, len]];
    for (const [s0, s1] of segs) {
      // Zócalo de piedra, muro y cara interior.
      b.quad(P(s0, y - 0.05), P(s1, y - 0.05), P(s1, y + 0.6), P(s0, y + 0.6), C.oscura, 1, [nrm[0] * 0.4, nrm[1] * 0.4]);
      b.quad(P(s0, y + 0.6), P(s1, y + 0.6), P(s1, y + H), P(s0, y + H), wallC, wallK, [nrm[0] * 0.4, nrm[1] * 0.4]);
      b.quad(P(s1, y, t), P(s0, y, t), P(s0, y + H, t), P(s1, y + H, t), mul(wallC, 0.9), wallK, [-nrm[0] * 0.4, -nrm[1] * 0.4]);
      b.quad(P(s0, y + H), P(s1, y + H), P(s1, y + H, t), P(s0, y + H, t), S.trim, 2);
      // Ventana con postigos en los muros largos cerrados.
      if (k !== o.open && s1 - s0 > 4) {
        const m = (s0 + s1) / 2;
        b.quad(P(m - 0.45, y + 1.4, -0.02), P(m + 0.45, y + 1.4, -0.02), P(m + 0.45, y + 2.2, -0.02), P(m - 0.45, y + 2.2, -0.02), C.negro, 3);
        b.quad(P(m - 0.9, y + 1.4, -0.03), P(m - 0.45, y + 1.4, -0.03), P(m - 0.45, y + 2.2, -0.03), P(m - 0.9, y + 2.2, -0.03), S.trim, 2);
        b.quad(P(m + 0.45, y + 1.4, -0.03), P(m + 0.9, y + 1.4, -0.03), P(m + 0.9, y + 2.2, -0.03), P(m + 0.45, y + 2.2, -0.03), S.trim, 2);
      }
    }
    if (k === o.open) {
      // Dintel y jambas de la fachada abierta.
      b.box(P(len / 2, 0)[0] - nrm[0] * 0.15, y + H - 0.5, P(len / 2, 0)[2] - nrm[1] * 0.15, abs(ux) > 0.5 ? len - 1.6 : 0.34, 0.5, abs(uz) > 0.5 ? len - 1.6 : 0.34, S.trim, 2);
      b.quad(P(0.9, y), P(0.9, y + H), P(0.9, y + H, t), P(0.9, y, t), wallC, wallK);
      b.quad(P(len - 0.9, y + H), P(len - 0.9, y), P(len - 0.9, y, t), P(len - 0.9, y + H, t), wallC, wallK);
    }
  }
  // Postes de esquina.
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) b.box(x, y, z, 0.36, H + 0.1, 0.36, S.trim, 2);
  // Tejado a dos aguas sobre el eje largo, con alero.
  const r = new Batch();
  const ov = 0.55,
    ridge = H + (S.paja ? 2.0 : 1.6),
    alongX = w >= d;
  const X0 = x0 - ov,
    X1 = x1 + ov,
    Z0 = z0 - ov,
    Z1 = z1 + ov,
    rc = S.roof;
  const ry = y + ridge,
    ey = y + H - 0.15;
  if (alongX) {
    r.quad([X0, ey, Z0], [X1, ey, Z0], [X1, ry, o.z], [X0, ry, o.z], rc, 5);
    r.quad([X1, ey, Z1], [X0, ey, Z1], [X0, ry, o.z], [X1, ry, o.z], rc, 5);
    for (const xx of [x0, x1]) r.tri([xx, y + H, z0], [xx, y + H, z1], [xx, ry - 0.05, o.z], wallC, wallK);
    r.beam([X0 - 0.1, ry + 0.05, o.z], [X1 + 0.1, ry + 0.05, o.z], 0.12, 0.12, S.trim, 2, 5);
  } else {
    r.quad([X1, ey, Z0], [X1, ey, Z1], [o.x, ry, Z1], [o.x, ry, Z0], rc, 5);
    r.quad([X0, ey, Z1], [X0, ey, Z0], [o.x, ry, Z0], [o.x, ry, Z1], rc, 5);
    for (const zz of [z0, z1]) r.tri([x0, y + H, zz], [x1, y + H, zz], [o.x, ry - 0.05, zz], wallC, wallK);
    r.beam([o.x, ry + 0.05, Z0 - 0.1], [o.x, ry + 0.05, Z1 + 0.1], 0.12, 0.12, S.trim, 2, 5);
  }
  if (o.style === 'forja') r.box(x1 - 1.4, y + H, z0 + 1.2, 0.9, ridge - H + 1.4, 0.9, C.piedra, 1);
  // El tejado se fusiona en el lote, pero se anota su caja para apartarlo al entrar.
  for (let q = 0; q < r.p.length; q++) b.p.push(r.p[q]);
  const base = b.verts - r.verts;
  for (let q = 0; q < r.n.length; q++) b.n.push(r.n[q]);
  for (let q = 0; q < r.c.length; q++) b.c.push(r.c[q]);
  for (let q = 0; q < r.k.length; q++) b.k.push(r.k[q]);
  for (let q = 0; q < r.s.length; q++) b.s.push(r.s[q]);
  for (let q = 0; q < r.i.length; q++) b.i.push(r.i[q] + base);
  // Farol colgante en el interior.
  b.box(o.x, y + H - 0.6, o.z, 0.2, 0.28, 0.2, C.vela, 4);
}

// Arco monumental sobre una puerta del Área o de una sala.
function arch(b, a, ground, F) {
  const w = a.width,
    h = a.h,
    alongX = a.axis === 'x';
  const y = ground(a.x, a.z),
    depth = 1.6;
  const P = (u, yy, v = 0) => (alongX ? [a.x + u, yy, a.z + v] : [a.x + v, yy, a.z + u]);
  const half = w / 2 + 0.05;
  // Jambas.
  for (const s of [-1, 1]) {
    const c = P(s * (half + 0.55), 0);
    b.box(c[0], y - 0.2, c[2], alongX ? 1.1 : depth, h * 0.62 + 0.2, alongX ? depth : 1.1, C.clara, 1);
    const k = P(s * (half + 0.55), 0);
    b.box(k[0], y + h * 0.62, k[2], alongX ? 1.3 : depth + 0.2, 0.3, alongX ? depth + 0.2 : 1.3, C.piedra, 1);
  }
  // Dovelas en semicírculo.
  const spring = y + h * 0.62 + 0.3,
    R = half,
    n = 9;
  for (let i = 0; i < n; i++) {
    const a0 = PI - (i / n) * PI,
      a1 = PI - ((i + 1) / n) * PI;
    const ri = R,
      ro = R + 0.75;
    for (const v of [-depth / 2, depth / 2]) {
      b.quad(P(cos(a0) * ri, spring + sin(a0) * ri, v), P(cos(a1) * ri, spring + sin(a1) * ri, v), P(cos(a1) * ro, spring + sin(a1) * ro, v), P(cos(a0) * ro, spring + sin(a0) * ro, v), i === 4 ? C.oro : i % 2 ? C.clara : C.piedra, 1, v < 0 ? (alongX ? [0, -0.6] : [-0.6, 0]) : alongX ? [0, 0.6] : [0.6, 0]);
    }
    b.quad(P(cos(a1) * ri, spring + sin(a1) * ri, -depth / 2), P(cos(a0) * ri, spring + sin(a0) * ri, -depth / 2), P(cos(a0) * ri, spring + sin(a0) * ri, depth / 2), P(cos(a1) * ri, spring + sin(a1) * ri, depth / 2), C.piedra, 1);
  }
  // Tímpano macizo hasta la cornisa y friso.
  const top = spring + R + 1.4;
  for (const v of [-depth / 2, depth / 2]) {
    const sh = v < 0 ? (alongX ? [0, -0.6] : [-0.6, 0]) : alongX ? [0, 0.6] : [0.6, 0];
    for (let i = 0; i < n; i++) {
      const a0 = PI - (i / n) * PI,
        a1 = PI - ((i + 1) / n) * PI,
        ro = R + 0.75;
      const x0 = cos(a0) * ro,
        x1 = cos(a1) * ro;
      b.quad(P(x0, spring + sin(a0) * ro, v), P(x1, spring + sin(a1) * ro, v), P(x1, top, v), P(x0, top, v), C.piedra, 1, sh);
    }
    b.quad(P(-R - 1.1, spring, v), P(-R - 0.75, spring, v), P(-R - 0.75, top, v), P(-R - 1.1, top, v), C.piedra, 1, sh);
    b.quad(P(R + 0.75, spring, v), P(R + 1.1, spring, v), P(R + 1.1, top, v), P(R + 0.75, top, v), C.piedra, 1, sh);
  }
  const c = P(0, 0);
  b.box(c[0], top, c[2], alongX ? w + 3.4 : depth + 0.5, 0.55, alongX ? depth + 0.5 : w + 3.4, C.clara, 1);
  b.box(c[0], top + 0.55, c[2], alongX ? w + 2.6 : depth, 0.9, alongX ? depth : w + 2.6, C.piedra, 1);
  if (a.style === 'monumental') {
    // Escudo de bronce en la clave y cadenas.
    const k = P(0, spring + R + 0.75, -depth / 2 - 0.08);
    b.turn(k[0], k[1] - 0.4, k[2], [[0, 0.01], [0.15, 0.45], [0.7, 0.5], [0.95, 0.01]], C.bronce, 3, 8, 0, alongX ? 1 : 0.15, alongX ? 0.15 : 1);
  }
}

// ─────────────────────────────── obra ───────────────────────────────
export function obra(scene, W, L) {
  const mat = L.mat,
    ground = W.ground;
  const isF = (x, z) => x >= -O && x < O && z >= -O && z < O && W.floor[index(x, z)] === 1;
  const topAt = (x, z) => (x >= -O && x < O && z >= -O && z < O ? W.top[index(x, z)] : 9);
  // Altura de la esquina de una celda según su rampa (no según la vecina).
  function corner(x, z, fx, fz) {
    const i = index(x, z),
      R = W.ramps.get(i);
    if (!R) return W.gh[i];
    const f = R.axis === 'x' ? fx : fz;
    return R.h0 + (R.h1 - R.h0) * f;
  }
  // Reparto de piezas por tramo.
  const byChunk = Array.from({ length: NC * NC }, () => []);
  const chunkOf = (x, z) => {
    const i = Math.min(NC - 1, Math.max(0, fl((x + O) / CH))),
      j = Math.min(NC - 1, Math.max(0, fl((z + O) / CH)));
    return j * NC + i;
  };
  for (const p of W.props) byChunk[chunkOf(p.x, p.z)].push({ t: 'p', o: p });
  for (const a of W.arches) byChunk[chunkOf(a.x, a.z)].push({ t: 'a', o: a });
  const roofs = [],
    fires = [];
  // Fuegos de las luces (antorchas, braseros, velas): se registran una vez.
  for (const l of W.lights) {
    if (l.kind === 'antorcha') fires.push({ x: l.x, y: l.y + 0.35, z: l.z, s: 0.75, kind: 0 });
    else if (l.kind === 'brasero') fires.push({ x: l.x, y: l.y + 0.1, z: l.z, s: 1.05, kind: 0 });
    else if (l.kind === 'vela') fires.push({ x: l.x, y: l.y + 0.1, z: l.z, s: 0.3, kind: 1 });
  }
  // Apliques de luz (soportes) por tramo.
  for (const l of W.lights) byChunk[chunkOf(l.x, l.z)].push({ t: 'l', o: l });

  function buildChunk(ci) {
    const b = new Batch(),
      F = [];
    const cx0 = (ci % NC) * CH - O,
      cz0 = fl(ci / NC) * CH - O;
    const R = rng(ci * 977 + 31);
    for (let z = cz0; z < cz0 + CH && z < O; z++)
      for (let x = cx0; x < cx0 + CH && x < O; x++) {
        const i = index(x, z);
        if (W.floor[i]) floorCell(b, x, z, i, R);
        else rockCell(b, x, z, i, R);
      }
    for (const it of byChunk[ci]) {
      const o = it.o;
      if (it.t === 'a') arch(b, o, ground, F);
      else if (it.t === 'l') sconce(b, o);
      else if (o.k === 'casa') house(b, o, rng(o.v || 1), roofs);
      else if (BUILD[o.k]) {
        const PR = rng((o.v || 1) * 31 + 7);
        BUILD[o.k](b, o, PR, F);
      }
    }
    if (!b.verts) return { mesh: null, fires: F };
    const m = b.mesh(mat);
    m.name = 'tramo' + ci;
    return { mesh: m, fires: F };
  }
  // Soporte de cada luz: antorcha con abrazadera, brasero de pie, vela o farol.
  function sconce(b, l) {
    if (l.kind === 'antorcha') {
      b.beam([l.x - l.dx * 0.22, l.y - 0.25, l.z - l.dz * 0.22], [l.x, l.y + 0.3, l.z], 0.035, 0.05, C.maderaO, 2, 5);
      b.turn(l.x, l.y + 0.22, l.z, [[0, 0.05], [0.14, 0.09]], C.hierro, 3, 6);
      b.box(l.x - l.dx * 0.25, l.y - 0.15, l.z - l.dz * 0.25, 0.12 + abs(l.dz) * 0.15, 0.3, 0.12 + abs(l.dx) * 0.15, C.hierro, 3);
    } else if (l.kind === 'brasero') {
      const g = ground(l.x, l.z);
      b.turn(l.x, g, l.z, [[0, 0.32], [0.08, 0.3], [0.1, 0.08], [l.y - g - 0.32, 0.06], [l.y - g - 0.25, 0.42], [l.y - g + 0.05, 0.48]], C.hierro, 3, 8);
      b.turn(l.x, l.y - 0.02, l.z, [[0, 0.4], [0.02, 0]], C.fuego, 4, 8);
    } else if (l.kind === 'vela') b.turn(l.x, l.y - 0.15, l.z, [[0, 0.04], [0.2, 0.035]], [0.85, 0.8, 0.66], 3, 5);
    else if (l.kind === 'cristal') b.lump(l.x, l.y - 0.2, l.z, 0.12, 0.2, 0.12, C.cristal, 4, 3, 5, 3, 0.2);
    else if (l.kind === 'farol' && !W.props.some((p) => p.k === 'farol' && hypot(p.x - l.x, p.z - l.z) < 0.8)) {
      // Farol colgado de un gancho de hierro, sin poste propio.
      b.beam([l.x, l.y + 0.2, l.z], [l.x, l.y + 0.75, l.z], 0.012, 0.012, C.hierro, 3, 3);
      b.box(l.x, l.y - 0.16, l.z, 0.2, 0.3, 0.2, C.vela, 4);
      b.turn(l.x, l.y + 0.14, l.z, [[0, 0.15], [0.1, 0.02]], C.hierro, 3, 4, PI / 4);
    }
  }
  function floorCell(b, x, z, i, R) {
    const S = SECTORS[W.sec[i] === 255 ? sectorOf(x + 0.5, z + 0.5).n : W.sec[i]];
    const a = corner(x, z, 0, 0),
      bb = corner(x, z, 1, 0),
      c = corner(x, z, 1, 1),
      d = corner(x, z, 0, 1);
    const R0 = W.ramps.get(i);
    const water = W.mat[i] === MAT.agua;
    const wet = water ? 1 : S.id === 'aljibe' ? 0.55 : S.id === 'criptas' ? 0.25 : 0;
    const ink = tone([0.62, 0.62, 0.62], S.tone);
    if (R0 && R0.stairs) {
      // Escalones: huella y tabica por cada salto de 0,2 m.
      const steps = Math.max(1, Math.round(abs(R0.h1 - R0.h0) / 0.2));
      for (let s = 0; s < steps; s++) {
        const f0 = s / steps,
          f1 = (s + 1) / steps,
          h = R0.h0 + (R0.h1 - R0.h0) * (R0.h1 > R0.h0 ? f1 : f0);
        const P = (f, y, o) => (R0.axis === 'x' ? [x + f, y, z + o] : [x + o, y, z + f]);
        b.quad(P(f0, h, 0), P(f1, h, 0), P(f1, h, 1), P(f0, h, 1), ink, 0, [wet, 0]);
        const fr = R0.h1 > R0.h0 ? f0 : f1,
          hl = R0.h0 + (R0.h1 - R0.h0) * (R0.h1 > R0.h0 ? f0 : f1);
        b.quad(P(fr, hl, 0), P(fr, hl, 1), P(fr, h, 1), P(fr, h, 0), C.clara, 1, R0.axis === 'x' ? [R0.h1 > R0.h0 ? -0.3 : 0.3, 0] : [0, R0.h1 > R0.h0 ? -0.3 : 0.3]);
      }
    } else b.quad([x, a, z], [x + 1, bb, z], [x + 1, c, z + 1], [x, d, z + 1], ink, 0, [wet, 0]);
    if (water) {
      const wy = -0.06;
      b.quad([x, wy, z], [x + 1, wy, z], [x + 1, wy, z + 1], [x, wy, z + 1], [1, 1, 1], 6);
    }
    // Bordes: muro hacia la roca, o escalón hacia una celda más baja.
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [di, dj] of dirs) {
      const nx = x + di,
        nz = z + dj;
      // Puntos del borde compartido, en orden.
      const e0 = di === 1 ? [x + 1, z] : di === -1 ? [x, z + 1] : dj === 1 ? [x + 1, z + 1] : [x, z];
      const e1 = di === 1 ? [x + 1, z + 1] : di === -1 ? [x, z] : dj === 1 ? [x, z + 1] : [x + 1, z];
      const myH = (p) => corner(x, z, p[0] - x, p[1] - z);
      if (isF(nx, nz)) {
        const theirH = (p) => corner(nx, nz, p[0] - nx, p[1] - nz);
        const h0 = myH(e0),
          h1 = myH(e1),
          t0 = theirH(e0),
          t1 = theirH(e1);
        if (h0 - t0 > 0.04 || h1 - t1 > 0.04) {
          // Cara del escalón vista desde la celda baja.
          b.quad([e0[0], t0, e0[1]], [e1[0], t1, e1[1]], [e1[0], h1, e1[1]], [e0[0], h0, e0[1]], C.clara, 1, [di * 0.4, dj * 0.4]);
          if (h0 - t0 > 0.5) for (let q = 0; q < 1; q++) if (R() < 0.3) fern(b, (e0[0] + e1[0]) / 2 + di * 0.2, t0, (e0[1] + e1[1]) / 2 + dj * 0.2, 0.4, R);
        }
        continue;
      }
      wallFace(b, x, z, di, dj, e0, e1, myH, S, R, i);
    }
  }
  function wallFace(b, x, z, di, dj, e0, e1, myH, S, R, i) {
    const nx = x + di,
      nz = z + dj;
    const H = topAt(nx, nz);
    const g0 = myH(e0) - 0.1,
      g1 = myH(e1) - 0.1;
    const sh = [-di * 0.34, -dj * 0.34];
    const ink = tone(C.clara, S.tone);
    const lo = tone(C.oscura, S.tone);
    // Zócalo saliente y paño de sillería, con la base oscurecida por la humedad.
    const out = 0.06;
    const P = (e, y, o = 0) => [e[0] - di * o, y, e[1] - dj * o];
    const ph = 0.55;
    b.quad(P(e0, g0, out), P(e1, g1, out), P(e1, g0 + ph, out), P(e0, g1 + ph, out), lo, 1, sh, [lo, lo, mixc(lo, ink, 0.5), mixc(lo, ink, 0.5)]);
    b.quad(P(e0, g0 + ph, out), P(e1, g1 + ph, out), P(e1, g1 + ph), P(e0, g0 + ph), ink, 1, sh);
    b.quad(P(e0, g0 + ph), P(e1, g1 + ph), P(e1, H), P(e0, H), ink, 1, sh, [mixc(lo, ink, 0.6), mixc(lo, ink, 0.6), ink, ink]);
    // Remate: albardilla con vuelo.
    b.quad(P(e0, H, 0.12), P(e1, H, 0.12), P(e1, H + 0.12, 0.12), P(e0, H + 0.12, 0.12), C.piedra, 1, sh);
    b.quad(P(e0, H + 0.12, 0.12), P(e1, H + 0.12, 0.12), P(e1, H + 0.12, -0.4), P(e0, H + 0.12, -0.4), C.piedra, 1, sh);
    // Contrafuerte cada cinco metros en muros altos.
    const along = di ? z : x;
    if (H - g0 > 3.2 && ((along % 5) + 5) % 5 === 0 && S.id !== 'area') {
      const cx = (e0[0] + e1[0]) / 2 - di * 0.18,
        cz = (e0[1] + e1[1]) / 2 - dj * 0.18;
      b.box(cx, g0, cz, di ? 0.36 : 0.7, (H - g0) * 0.62, di ? 0.7 : 0.36, ink, 1, 0, false, sh);
      b.box(cx - di * 0.06, g0 + (H - g0) * 0.62, cz - dj * 0.06, di ? 0.24 : 0.7, 0.3, di ? 0.7 : 0.24, C.piedra, 1, 0, false, sh);
    }
    // Pie del muro: piedras sueltas, helechos y hierba, más en zonas húmedas o verdes.
    const green = S.id === 'jardines' || S.id === 'bosque' || S.id === 'area' ? 1 : S.id === 'aljibe' ? 0.8 : 0.4;
    const n = R() < green ? 1 + ((R() * 2.2) | 0) : 0;
    for (let m = 0; m < n; m++) {
      const t = R(),
        u = e0[0] + (e1[0] - e0[0]) * t - di * (0.12 + R() * 0.3),
        v = e0[1] + (e1[1] - e0[1]) * t - dj * (0.12 + R() * 0.3);
      const y = W.ground(u, v);
      const q = R();
      if (q < 0.35) rubble(b, u, y, v, R, 2, C.piedra, 0.15);
      else if (q < 0.75) fern(b, u, y - 0.01, v, 0.35 + R() * 0.35, R, S.id === 'aljibe');
      else grassTuft(b, u, y, v, 0.4, R);
    }
    // Hiedra colgante en los remates de los sectores verdes.
    if (green >= 1 && R() < 0.18 && H - g0 > 2) {
      const t = R(),
        u = e0[0] + (e1[0] - e0[0]) * t - di * 0.03,
        v = e0[1] + (e1[1] - e0[1]) * t - dj * 0.03,
        l = 1 + R() * 2.2;
      b.quad([u - dj * 0.35, H + 0.1, v - di * 0.35], [u + dj * 0.35, H + 0.1, v + di * 0.35], [u + dj * 0.2, H - l, v + di * 0.2], [u - dj * 0.25, H - l * 0.8, v - di * 0.25], mixc(C.hoja, C.musgo, R()), 3, sh);
    }
  }
  // Remate de la roca: albardilla en las celdas que lindan con el suelo; masa en el resto.
  function rockCell(b, x, z, i, R) {
    let edge = false;
    for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1; dx++) if (isF(x + dx, z + dz)) edge = true;
    const H = W.top[i] + (edge ? 0.12 : 0);
    const S = sectorOf(x + 0.5, z + 0.5);
    // Remate: albardilla clara junto al paso; masa cubierta de musgo y hierba rala tierra adentro.
    const moss = hash(x * 0.31, z * 0.29);
    const c = edge ? mul(C.piedra, 0.85) : mixc([0.3, 0.33, 0.24], [0.4, 0.38, 0.32], moss);
    b.quad([x, H, z], [x + 1, H, z], [x + 1, H, z + 1], [x, H, z + 1], tone(c, S.tone), 1);
    // Saltos entre remates vecinos de distinta altura.
    for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = x + di,
        nz = z + dj;
      if (nx < -O || nz < -O || nx >= O || nz >= O || isF(nx, nz)) continue;
      let e2 = false;
      for (let dz = -1; dz <= 1 && !e2; dz++) for (let dx = -1; dx <= 1; dx++) if (isF(nx + dx, nz + dz)) e2 = true;
      const H2 = W.top[index(nx, nz)] + (e2 ? 0.12 : 0);
      if (H - H2 < 0.05) continue;
      const e0 = di === 1 ? [x + 1, z] : di === -1 ? [x, z + 1] : dj === 1 ? [x + 1, z + 1] : [x, z];
      const e1 = di === 1 ? [x + 1, z + 1] : di === -1 ? [x, z] : dj === 1 ? [x, z + 1] : [x + 1, z];
      b.quad([e0[0], H2, e0[1]], [e1[0], H2, e1[1]], [e1[0], H, e1[1]], [e0[0], H, e0[1]], C.piedra, 1);
    }
    // Vegetación sobre los muros del Área y de los sectores verdes.
    const q = R();
    if (!edge && q < 0.07) BUILD.arbusto(b, { x: x + 0.5, y: H, z: z + 0.5, v: i }, R);
    else if (!edge && q < 0.22) grassTuft(b, x + R(), H, z + R(), 0.45, R);
    else if (!edge && q < 0.26) rubble(b, x + 0.5, H, z + 0.5, R, 2, C.piedra, 0.3);
    else if (edge && q < 0.08) fern(b, x + R(), H + 0.1, z + R(), 0.4, R);
  }

  // ─────────── fuegos instanciados (un solo dibujo para todas las llamas) ───────────
  const maxF = 400;
  const fg = new T.InstancedBufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  fg.setIndex([0, 1, 2, 0, 2, 3]);
  const fpos = new T.InstancedBufferAttribute(new Float32Array(maxF * 4), 4);
  fg.setAttribute('fp', fpos);
  fg.instanceCount = 0;
  const fmat = new T.ShaderMaterial({
    uniforms: { time: L.u.time, fogCol: L.u.fogCol, camPos: L.u.camPos, fogFar: L.u.fogFar },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
attribute vec4 fp; uniform float time; varying vec2 vU; varying float vSeed, vKind;
void main(){
  float s = abs(fp.w); vKind = fp.w < 0. ? 1. : 0.;
  vSeed = fract(fp.x * 7.13 + fp.z * 3.7);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float fl = 1. + .12 * sin(time * 13. + vSeed * 40.) + .08 * sin(time * 7.3 + vSeed * 9.);
  vec3 p = fp.xyz + right * position.x * s * .62 + vec3(0., position.y * s * fl, 0.);
  vU = position.xy + vec2(.5, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: /* glsl */ `
uniform float time; varying vec2 vU; varying float vSeed, vKind;
void main(){
  vec2 q = vU - vec2(.5, .3);
  float sway = .08 * sin(time * 9. + vSeed * 30. + vU.y * 6.);
  q.x += sway * vU.y;
  float body = smoothstep(.5, .0, length(vec2(q.x * (1.6 + vU.y * 2.2), max(q.y, 0.) * .9 + min(q.y, 0.) * 2.6)));
  float core = smoothstep(.22, .0, length(vec2(q.x * 2.4, (q.y + .08) * 1.6)));
  vec3 c = mix(vec3(1., .36, .08), vec3(1., .82, .45), core) * (body * 1.15 + core * .9);
  if (vKind > .5) c *= vec3(1., .9, .7);
  float a = body;
  if (a < .01) discard;
  gl_FragColor = vec4(c * a, 1.);
}`,
  });
  const fireMesh = new T.Mesh(fg, fmat);
  fireMesh.frustumCulled = false;
  fireMesh.renderOrder = 5;
  scene.add(fireMesh);
  const liveFires = new Map(); // tramo → llamas propias
  function syncFires() {
    let n = 0;
    const a = fpos.array;
    const put = (f) => {
      if (n >= maxF) return;
      a[n * 4] = f.x;
      a[n * 4 + 1] = f.y;
      a[n * 4 + 2] = f.z;
      a[n * 4 + 3] = f.kind ? -f.s : f.s;
      n++;
    };
    for (const f of fires) put(f);
    for (const list of liveFires.values()) for (const f of list) put(f);
    fg.instanceCount = n;
    fpos.needsUpdate = true;
  }
  syncFires();

  // ─────────── administración de tramos ───────────
  const chunks = new Map(); // ci → mesh
  const group = new T.Group();
  scene.add(group);
  let queue = [],
    lastQ = '';
  const stats = { built: 0, freed: 0, ms: 0, maxMs: 0, live: 0 };
  function wanted(px, pz, vx, vz, near, far) {
    // Tramos deseados por cercanía, adelantando hacia donde se mueve el viajero.
    const ax = px + vx * 1.6,
      az = pz + vz * 1.6;
    const out = [];
    const r = Math.ceil(near / CH) + 1;
    const ci0 = fl((px + O) / CH),
      cj0 = fl((pz + O) / CH);
    for (let j = cj0 - r; j <= cj0 + r; j++)
      for (let i = ci0 - r; i <= ci0 + r; i++) {
        if (i < 0 || j < 0 || i >= NC || j >= NC) continue;
        const cx = i * CH - O + CH / 2,
          cz = j * CH - O + CH / 2;
        const d = min(hypot(cx - px, cz - pz), hypot(cx - ax, cz - az)) - CH * 0.7;
        if (d < near) out.push([j * NC + i, d]);
      }
    out.sort((a, b) => a[1] - b[1]);
    return out.map((q) => q[0]);
  }
  function add(ci) {
    const r = buildChunk(ci);
    chunks.set(ci, r.mesh);
    if (r.mesh) {
      r.mesh.updateMatrix();
      group.add(r.mesh);
    }
    if (r.fires.length) {
      liveFires.set(ci, r.fires);
      syncFires();
    }
    stats.built++;
  }
  function drop(ci) {
    const m = chunks.get(ci);
    if (m) {
      group.remove(m);
      m.geometry.dispose();
    }
    chunks.delete(ci);
    if (liveFires.delete(ci)) syncFires();
    stats.freed++;
  }
  // Construye todo lo necesario alrededor de un punto (pantalla de carga).
  function prime(px, pz, near) {
    for (const ci of wanted(px, pz, 0, 0, near, near + 30)) if (!chunks.has(ci)) add(ci);
  }
  // Un turno de obra: construye por orden de cercanía hasta agotar el presupuesto.
  function update(px, pz, vx, vz, near = 46, far = 78, budget = 3.5) {
    const t0 = performance.now();
    const key = fl(px / 2) + ',' + fl(pz / 2);
    if (key !== lastQ) {
      lastQ = key;
      queue = wanted(px, pz, vx, vz, near, far).filter((ci) => !chunks.has(ci));
      for (const ci of chunks.keys()) {
        const cx = (ci % NC) * CH - O + CH / 2,
          cz = fl(ci / NC) * CH - O + CH / 2;
        if (hypot(cx - px, cz - pz) > far) drop(ci);
      }
    }
    let n = 0;
    while (queue.length && (n === 0 || performance.now() - t0 < budget)) {
      const ci = queue.shift();
      if (!chunks.has(ci)) add(ci);
      n++;
    }
    const ms = performance.now() - t0;
    stats.ms = ms;
    stats.maxMs = max(stats.maxMs, ms);
    stats.live = chunks.size;
    stats.pending = queue.length;
    return n;
  }
  // Casa en la que está un punto (para apartar su tejado).
  function roofAt(x, z) {
    return roofs.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  }
  // Una casa conocida aunque su tramo aún no esté construido.
  for (const p of W.props)
    if (p.k === 'casa') {
      const ov = 0.55;
      roofs.push({ x0: p.x - p.w / 2 + 0.25, z0: p.z - p.d / 2 + 0.25, x1: p.x + p.w / 2 - 0.25, z1: p.z + p.d / 2 - 0.25, X0: p.x - p.w / 2 - ov, Z0: p.z - p.d / 2 - ov, X1: p.x + p.w / 2 + ov, Z1: p.z + p.d / 2 + ov, label: p.label });
    }
  return { update, prime, chunks, stats, roofAt, fires, liveFires, fireMesh, group, Batch, buildChunk };
}
export { BUILD, C as PALETA };
