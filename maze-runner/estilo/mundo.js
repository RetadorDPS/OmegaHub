// Maze Runner · Experiencia estilizada — planta del territorio.
// Un metro por celda. X hacia el este, Z hacia el sur (norte = −Z), Y vertical.
// El Área ocupa el bloque central de una rejilla 3 × 3 de 48 m. Alrededor, los ocho
// sectores iniciales con la misma topología que la Región 1 del juego original
// (n = 1 al norte y en sentido horario). La misma planta alimenta la obra, las
// colisiones, la vista, el mapa y la población. Es determinista: todas las
// partidas recorren el mismo territorio y las partidas guardadas solo anotan ids.

export const N = 152,
  O = 76,
  B = 48;
export const SECTORS = [
  { n: 0, id: 'area', name: 'El Área', bx: 0, bz: 0, wall: 9.5, floor: 2, tone: [1, 0.97, 0.9], sky: [1.0, 0.95, 0.86] },
  { n: 1, id: 'bronce', name: 'Escalinata del Bronce', bx: 0, bz: -1, wall: 6.2, floor: 0, tone: [1.04, 0.98, 0.9], sky: [0.96, 0.9, 0.86] },
  { n: 2, id: 'jardines', name: 'Jardines Abandonados', bx: 1, bz: -1, wall: 4.6, floor: 2, tone: [0.94, 1.0, 0.9], sky: [0.92, 1.0, 0.9] },
  { n: 3, id: 'criptas', name: 'Criptas del Coro', bx: 1, bz: 0, wall: 4.2, floor: 0, tone: [0.86, 0.88, 0.96], sky: [0.82, 0.86, 1.0] },
  { n: 4, id: 'aljibe', name: 'Aljibe Hundido', bx: 1, bz: 1, wall: 5.4, floor: 0, tone: [0.86, 0.96, 0.94], sky: [0.84, 0.98, 0.98] },
  { n: 5, id: 'cantera', name: 'Cantera Derrumbada', bx: 0, bz: 1, wall: 5.8, floor: 5, tone: [1.06, 0.98, 0.88], sky: [1.04, 0.96, 0.86] },
  { n: 6, id: 'bosque', name: 'Bosque de los Contrafuertes', bx: -1, bz: 1, wall: 5.2, floor: 2, tone: [0.92, 0.98, 0.86], sky: [0.9, 1.0, 0.86] },
  { n: 7, id: 'barracones', name: 'Barracones Saqueados', bx: -1, bz: 0, wall: 4.4, floor: 1, tone: [1.02, 0.95, 0.88], sky: [1.02, 0.94, 0.88] },
  { n: 8, id: 'oratorio', name: 'Oratorio Oculto', bx: -1, bz: -1, wall: 4.8, floor: 0, tone: [0.92, 0.9, 1.0], sky: [0.92, 0.88, 1.0] },
];
// Materiales del suelo. 0 losa · 1 tierra · 2 hierba · 3 tablas · 4 agua somera · 5 grava · 6 losa noble.
export const MAT = { losa: 0, tierra: 1, hierba: 2, tablas: 3, agua: 4, grava: 5, noble: 6 };

export const index = (x, z) => Math.floor(x) + O + (Math.floor(z) + O) * N;
export const inWorld = (x, z) => x >= -O && x < O && z >= -O && z < O;
export const clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(h, n));
export const sectorOf = (x, z) => {
  const bx = Math.floor((x + B * 1.5) / B) - 1,
    bz = Math.floor((z + B * 1.5) / B) - 1;
  return SECTORS.find((s) => s.bx === bx && s.bz === bz) || SECTORS[0];
};

function rngOf(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Definiciones de piezas: colisión, apoyo y si la pieza se puede escalar.
// h altura del obstáculo · y0 altura libre por debajo (pasos bajos) · solid bloquea el paso.
export const KINDS = {
  pilar: { w: 1.1, d: 1.1, h: 4.2, solid: 1 },
  pilar_roto: { w: 1.1, d: 1.1, h: 1.8, solid: 1, climb: 1 },
  fuste: { w: 3, d: 1, h: 0.62, solid: 1, climb: 1 }, // columna caída
  muro_roto: { w: 3, d: 0.9, h: 1.3, solid: 1, climb: 1 },
  tronco: { w: 4, d: 0.9, h: 0.58, solid: 1, climb: 1 }, // árbol caído
  arco_bajo: { w: 2.2, d: 1.2, h: 2.2, y0: 1.1, solid: 1 }, // obliga a agacharse
  raiz: { w: 3, d: 0.8, h: 0.5, solid: 1, climb: 1 },
  bloque: { w: 2, d: 2, h: 1.2, solid: 1, climb: 1 },
  roca: { w: 1.8, d: 1.6, h: 1.1, solid: 1, climb: 1 },
  peña: { w: 3.2, d: 2.8, h: 2.4, solid: 1, climb: 0 },
  terraza: { w: 2, d: 2, h: 1.1, solid: 1, climb: 1 },
  estatua: { w: 1.4, d: 1.4, h: 3.6, solid: 1 },
  altar: { w: 2.2, d: 1.2, h: 1.05, solid: 1 },
  tumba: { w: 1.2, d: 2.4, h: 0.85, solid: 1, climb: 1 },
  sarcofago: { w: 1.3, d: 2.6, h: 1.1, solid: 1, climb: 1 },
  cofre: { w: 1.1, d: 0.75, h: 0.76, solid: 1 },
  barril: { w: 0.8, d: 0.8, h: 1.0, solid: 1 },
  caja: { w: 1, d: 1, h: 0.9, solid: 1, climb: 1 },
  tinaja: { w: 0.8, d: 0.8, h: 0.95, solid: 1 },
  fuente: { w: 4, d: 4, h: 0.7, solid: 1, climb: 1 },
  arbol: { w: 1.3, d: 1.3, h: 7, solid: 1 },
  arbusto: { w: 1.6, d: 1.6, h: 1.1, solid: 0 },
  seto: { w: 3, d: 1, h: 1.25, solid: 1, climb: 1 },
  helecho: { w: 1, d: 1, h: 0.6, solid: 0 },
  hierba: { w: 1, d: 1, h: 0.4, solid: 0 },
  flores: { w: 1.5, d: 1.5, h: 0.3, solid: 0 },
  cascotes: { w: 1.6, d: 1.6, h: 0.3, solid: 0 },
  cristal: { w: 1.2, d: 1.2, h: 1.6, solid: 1 },
  restos: { w: 2, d: 1.4, h: 0.4, solid: 0 }, // restos de una expedición
  herramientas: { w: 1, d: 0.6, h: 1.2, solid: 0 },
  charco: { w: 2, d: 2, h: 0.02, solid: 0 },
  muneco: { w: 0.7, d: 0.7, h: 1.8, solid: 1 },
  diana: { w: 1.3, d: 0.5, h: 1.9, solid: 1 },
  armero: { w: 2, d: 0.6, h: 2, solid: 1 },
  yunque: { w: 1, d: 0.6, h: 0.8, solid: 1 },
  forja: { w: 2.2, d: 1.8, h: 1.2, solid: 1 },
  mesa: { w: 2, d: 1, h: 0.9, solid: 1, climb: 1 },
  estante: { w: 2.2, d: 0.55, h: 2.2, solid: 1 },
  caldero: { w: 1.1, d: 1.1, h: 0.9, solid: 1 },
  cama: { w: 1, d: 2.1, h: 0.55, solid: 1, climb: 1 },
  banco: { w: 2.4, d: 0.6, h: 0.5, solid: 1, climb: 1 },
  tronco_asiento: { w: 2.4, d: 0.7, h: 0.48, solid: 1, climb: 1 },
  hogata: { w: 2.4, d: 2.4, h: 0.5, solid: 1 },
  pozo: { w: 2.2, d: 2.2, h: 1.0, solid: 1 },
  carro: { w: 3, d: 1.7, h: 1.4, solid: 1, climb: 1 },
  torno: { w: 2.6, d: 2.2, h: 3.2, solid: 1 },
  farol: { w: 0.4, d: 0.4, h: 2.6, solid: 1 },
  estandarte: { w: 1.2, d: 0.3, h: 3.6, solid: 0 },
  empalizada: { w: 4, d: 0.6, h: 2.6, solid: 1 },
  atalaya: { w: 3, d: 3, h: 2.2, solid: 1, climb: 1 },
  hamaca: { w: 3, d: 1, h: 1.2, solid: 0 },
  relieve: { w: 2, d: 0.2, h: 2, solid: 0 },
  tapiz: { w: 2.2, d: 0.3, h: 3, solid: 0 },
  nicho: { w: 1.6, d: 0.4, h: 1.6, solid: 0 },
  casa: { solid: 0 }, // las paredes de los edificios se declaran aparte como colisiones
  arco: { solid: 0 },
  torre: { w: 5, d: 5, h: 14, solid: 1 },
  escalera: { solid: 0 },
  rosetón: { solid: 0 },
  puerta: { solid: 0 },
  plataforma: { w: 3, d: 3, h: 1.3, solid: 1, climb: 1 },
};

export function plan() {
  const floor = new Uint8Array(N * N),
    gh = new Float32Array(N * N),
    top = new Float32Array(N * N),
    mat = new Uint8Array(N * N),
    sec = new Uint8Array(N * N).fill(255),
    block = new Uint16Array(N * N), // puertas y secretos: suelo que aún no deja pasar ni ver
    ramps = new Map(),
    props = [],
    colliders = [],
    lights = [],
    chests = [],
    spawns = [],
    things = [],
    zones = [],
    arches = [],
    doors = [],
    waters = [],
    repaired = [];
  const at = (x, z) => index(x, z);
  const ok = (x, z) => x >= -O && x < O && z >= -O && z < O;
  // Altura de los muros por defecto según el sector al que pertenecen.
  for (let z = -O; z < O; z++)
    for (let x = -O; x < O; x++) {
      const s = sectorOf(x + 0.5, z + 0.5);
      top[at(x, z)] = (s ? s.wall : 6) + 0.2 * Math.sin(x * 0.7 + z * 0.43);
    }
  function carve(x, z, m, h = 0, n) {
    if (!ok(x, z)) return;
    const i = at(x, z);
    floor[i] = 1;
    mat[i] = m;
    gh[i] = h;
    if (n !== undefined) sec[i] = n;
  }
  function solidify(x, z, height) {
    if (!ok(x, z)) return;
    const i = at(x, z);
    floor[i] = 0;
    if (height !== undefined) top[i] = height;
  }
  // Coordenadas locales de cada bloque: 0..48 desde la esquina noroeste.
  function local(n, seed) {
    const S = SECTORS[n],
      x0 = S.bx * B - B / 2,
      z0 = S.bz * B - B / 2,
      r = rngOf(seed);
    const X = (l) => x0 + l,
      Z = (l) => z0 + l;
    const A = {
      S,
      n,
      r,
      X,
      Z,
      pick: (a) => a[Math.floor(r() * a.length)],
      range: (a, b) => a + (b - a) * r(),
      rect(lx0, lz0, lx1, lz1, m = S.floor, h = 0) {
        for (let z = Math.floor(lz0); z < lz1; z++)
          for (let x = Math.floor(lx0); x < lx1; x++) carve(X(x), Z(z), m, h, n);
      },
      disc(cx, cz, rad, m = S.floor, h = 0) {
        for (let z = Math.floor(cz - rad); z <= cz + rad; z++)
          for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
            if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= rad * rad) carve(X(x), Z(z), m, h, n);
      },
      blob(cx, cz, rx, rz, amp, m = S.floor, h = 0) {
        const ph = r() * 9;
        for (let z = Math.floor(cz - rz - amp); z <= cz + rz + amp; z++)
          for (let x = Math.floor(cx - rx - amp); x <= cx + rx + amp; x++) {
            const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
            const k = 1 + (amp / Math.max(rx, rz)) * (0.6 * Math.sin(a * 3 + ph) + 0.4 * Math.sin(a * 5 - ph * 1.7));
            if (((x + 0.5 - cx) / rx) ** 2 + ((z + 0.5 - cz) / rz) ** 2 <= k * k) carve(X(x), Z(z), m, h, n);
          }
      },
      // Pasillo por tramos rectos, con anchura en celdas.
      path(pts, w = 2, m = S.floor, h = 0) {
        for (let i = 1; i < pts.length; i++) {
          const [ax, az] = pts[i - 1],
            [bx, bz] = pts[i],
            o = Math.floor((w - 1) / 2);
          const lx = Math.min(ax, bx) - o,
            hx = Math.max(ax, bx) - o + w,
            lz = Math.min(az, bz) - o,
            hz = Math.max(az, bz) - o + w;
          A.rect(lx, lz, hx, hz, m, h);
        }
      },
      // Camino orgánico: un trazo con radio y meandro, para el Área y los bosques.
      trail(pts, rad, m = MAT.tierra, h = 0, wobble = 0.8) {
        for (let i = 1; i < pts.length; i++) {
          const [ax, az] = pts[i - 1],
            [bx, bz] = pts[i],
            len = Math.hypot(bx - ax, bz - az),
            steps = Math.ceil(len * 2);
          for (let s = 0; s <= steps; s++) {
            const t = s / steps,
              cx = ax + (bx - ax) * t + wobble * Math.sin(t * 6.1 + i),
              cz = az + (bz - az) * t + wobble * Math.cos(t * 5.3 + i * 2);
            A.disc(cx, cz, rad + 0.35 * Math.sin(s * 0.9), m, h);
          }
        }
      },
      solid(lx0, lz0, lx1, lz1, height) {
        for (let z = Math.floor(lz0); z < lz1; z++)
          for (let x = Math.floor(lx0); x < lx1; x++) solidify(X(x), Z(z), height);
      },
      // Rampa o escalinata: la altura crece a lo largo del eje indicado.
      ramp(lx0, lz0, lx1, lz1, axis, h0, h1, stairs = false, m = MAT.losa) {
        for (let z = lz0; z < lz1; z++)
          for (let x = lx0; x < lx1; x++) {
            carve(X(x), Z(z), m, 0, n);
            const i = at(X(x), Z(z));
            const a = axis === 'x' ? (x - lx0) / (lx1 - lx0) : (z - lz0) / (lz1 - lz0),
              b = axis === 'x' ? (x + 1 - lx0) / (lx1 - lx0) : (z + 1 - lz0) / (lz1 - lz0);
            ramps.set(i, { axis, h0: h0 + (h1 - h0) * a, h1: h0 + (h1 - h0) * b, stairs });
            gh[i] = (h0 + (h1 - h0) * (a + b)) / 2;
          }
      },
      zone(name, lx0, lz0, lx1, lz1, kind = 'sala') {
        zones.push({ name, n, kind, x0: X(lx0), z0: Z(lz0), x1: X(lx1), z1: Z(lz1) });
      },
      p(k, lx, lz, o = {}) {
        const K = KINDS[k] || {};
        const rot = o.rot || 0,
          swap = Math.abs(Math.sin(rot)) > 0.7;
        const w = o.w ?? K.w ?? 1,
          d = o.d ?? K.d ?? 1;
        const q = {
          k,
          x: X(lx),
          z: Z(lz),
          w,
          d,
          h: o.h ?? K.h ?? 1,
          rot,
          n,
          v: o.v ?? Math.floor(r() * 1e6),
          ...o,
        };
        q.x = X(lx);
        q.z = Z(lz);
        q.y = o.y ?? groundAt(q.x, q.z);
        props.push(q);
        if (o.solid ?? K.solid) {
          const hw = (swap ? d : w) / 2,
            hd = (swap ? w : d) / 2;
          colliders.push({
            x0: q.x - hw,
            x1: q.x + hw,
            z0: q.z - hd,
            z1: q.z + hd,
            y0: q.y + (o.y0 ?? K.y0 ?? 0),
            y1: q.y + q.h,
            climb: !!(o.climb ?? K.climb),
            prop: q,
            id: o.cid,
          });
        }
        return q;
      },
      box(lx0, lz0, lx1, lz1, y0, y1, o = {}) {
        colliders.push({ x0: X(lx0), x1: X(lx1), z0: Z(lz0), z1: Z(lz1), y0, y1, climb: !!o.climb, id: o.cid });
      },
      light(kind, lx, lz, y = 1.7, dx = 0, dz = 0) {
        const x = X(lx),
          z = Z(lz);
        lights.push({ kind, x, z, y: y + groundAt(x, z), dx, dz, n });
      },
      // Antorcha en la pared más próxima: busca el muro y se orienta hacia el pasillo.
      torch(lx, lz, y = 1.72) {
        const x = Math.floor(X(lx)),
          z = Math.floor(Z(lz));
        for (const [i, j] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (!floor[at(x + i, z + j)]) {
            lights.push({
              kind: 'antorcha',
              x: x + 0.5 + i * 0.27,
              z: z + 0.5 + j * 0.27,
              y: y + gh[at(x, z)],
              dx: -i,
              dz: -j,
              n,
            });
            return;
          }
      },
      chest(lx, lz, loot, o = {}) {
        const id = o.id || 'c' + n + '-' + chests.length;
        const q = A.p('cofre', lx, lz, { rot: o.rot || 0, cid: id });
        chests.push({ id, x: q.x, z: q.z, rot: o.rot || 0, loot, n, secret: !!o.secret, label: o.label, tier: o.tier || 1 });
        return q;
      },
      spawn(type, lx, lz, o = {}) {
        spawns.push({ id: o.id || 's' + n + '-' + spawns.length, type, x: X(lx), z: Z(lz), n, ...o, pts: o.pts?.map(([a, b]) => [X(a), Z(b)]) });
      },
      thing(k, lx, lz, o = {}) {
        const q = { k, x: X(lx), z: Z(lz), n, ...o };
        q.x = X(lx);
        q.z = Z(lz);
        things.push(q);
        return q;
      },
      // Puerta o secreto: suelo transitable que permanece cerrado hasta que se abre.
      door(id, lx0, lz0, lx1, lz1, kind, o = {}) {
        const k = doors.length + 1;
        A.rect(lx0, lz0, lx1, lz1, o.m ?? MAT.losa);
        for (let z = lz0; z < lz1; z++) for (let x = lx0; x < lx1; x++) block[at(X(x), Z(z))] = k;
        const d = { id, k, kind, x0: X(lx0), z0: Z(lz0), x1: X(lx1), z1: Z(lz1), n, ...o };
        doors.push(d);
        return d;
      },
      arch(lx, lz, width, axis, o = {}) {
        arches.push({ x: X(lx), z: Z(lz), width, axis, n, h: o.h || 3.2, style: o.style || 'piedra' });
      },
      water(lx0, lz0, lx1, lz1, depth = 0.3) {
        A.rect(lx0, lz0, lx1, lz1, MAT.agua, -depth);
        waters.push({ x0: X(lx0), z0: Z(lz0), x1: X(lx1), z1: Z(lz1), depth, n });
      },
      isFloor: (lx, lz) => !!floor[at(X(lx), Z(lz))],
    };
    return A;
  }
  function groundAt(x, z) {
    const i = at(x, z),
      R = ramps.get(i);
    if (!R) return gh[i];
    const f = R.axis === 'x' ? x - Math.floor(x) : z - Math.floor(z);
    return R.h0 + (R.h1 - R.h0) * f;
  }

  // ───────────────────────────── El Área ─────────────────────────────
  {
    const A = local(0, 1001);
    A.rect(2, 2, 46, 46, MAT.hierba);
    for (const [x0, z0, x1, z1] of [
      [22, 0, 26, 2],
      [22, 46, 26, 48],
      [0, 22, 2, 26],
      [46, 22, 48, 26],
    ])
      A.rect(x0, z0, x1, z1, MAT.losa);
    A.zone('El Área', 2, 2, 46, 46, 'area');
    // Caminos de tierra desde la hogata a las cuatro puertas y a los talleres.
    A.trail([[24, 24], [23.5, 15], [24.5, 7], [24, 1]], 1.5);
    A.trail([[24, 24], [24.6, 33], [23.4, 41], [24, 47]], 1.5);
    A.trail([[24, 24], [33, 23.4], [41, 24.6], [47, 24]], 1.5);
    A.trail([[24, 24], [15, 24.5], [7, 23.5], [1, 24]], 1.5);
    for (const [x, z] of [
      [35, 13],
      [37, 26.5],
      [35, 36],
      [12.5, 12.5],
      [11, 35.5],
      [9, 21],
      [9, 28.5],
      [29, 41.5],
      [18, 11],
    ])
      A.trail([[24, 24], [x, z]], 1.05, MAT.tierra, 0, 0.5);
    A.disc(24, 24, 5.4, MAT.grava);
    // Hogata central con asientos de tronco.
    A.p('hogata', 24, 24);
    A.light('hogata', 24, 24, 0.55);
    A.thing('hogata', 24, 24, { label: 'Hogata del Área' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      A.p('tronco_asiento', 24 + Math.cos(a) * 3.5, 24 + Math.sin(a) * 3.5, { rot: -a + Math.PI / 2, w: 2.1 });
    }
    // Talleres: la puerta mira a la hogata. Paredes con colisión, tejado que se aparta al entrar.
    const shop = (id, label, cx, cz, w, d, open, style, npc) => {
      A.p('casa', cx, cz, { w, d, h: 3.4, open, style, label, sid: id });
      const t = 0.32,
        hw = w / 2,
        hd = d / 2;
      const sides = { n: [cx - hw, cz - hd, cx + hw, cz - hd + t], s: [cx - hw, cz + hd - t, cx + hw, cz + hd], w: [cx - hw, cz - hd, cx - hw + t, cz + hd], e: [cx + hw - t, cz - hd, cx + hw, cz + hd] };
      for (const [k, [a, b, c, e]] of Object.entries(sides)) {
        if (k === open) {
          // Fachada abierta: dos machones y el resto libre.
          const horiz = k === 'n' || k === 's';
          if (horiz) {
            A.box(a, b, a + 0.9, e, 0, 3.6);
            A.box(c - 0.9, b, c, e, 0, 3.6);
          } else {
            A.box(a, b, c, b + 0.9, 0, 3.6);
            A.box(a, e - 0.9, c, e, 0, 3.6);
          }
        } else A.box(a, b, c, e, 0, 3.6);
      }
      A.rect(cx - hw + 0.3, cz - hd + 0.3, cx + hw - 0.3, cz + hd - 0.3, MAT.tablas);
      A.zone(label, cx - hw, cz - hd, cx + hw, cz + hd, 'taller');
      const front = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[open];
      A.thing('tienda', cx + front[0] * (hw - 1.4), cz + front[1] * (hd - 1.4), { sid: id, label, npc, style });
      return front;
    };
    shop('herreria', 'Herrería de Brann', 35, 13, 8, 6.5, 'w', 'forja', 'brann');
    A.p('forja', 37.4, 11.3, { rot: 0 });
    A.light('brasero', 37.4, 11.3, 1.25);
    A.p('yunque', 34.6, 12.2, { rot: 0.3 });
    A.p('armero', 35.5, 15.8, { rot: 0 });
    A.p('barril', 31.8, 10.4);
    A.p('caja', 32.2, 16);
    shop('armeria', 'Armería de pruebas', 37, 26.5, 8, 7, 'w', 'armeria', null);
    A.p('armero', 39.6, 24.1, { rot: Math.PI / 2, w: 2.6 });
    A.p('armero', 39.6, 28.6, { rot: Math.PI / 2, w: 2.6 });
    A.p('muneco', 36, 23.6, { equip: 'alba' });
    A.p('muneco', 36, 29.4, { equip: 'estuario' });
    A.p('mesa', 37.4, 26.5, { rot: Math.PI / 2, w: 1.8 });
    A.light('farol', 33.6, 22.4, 2.3);
    shop('botica', 'Botica de Mara', 35, 36, 7, 6, 'w', 'botica', 'mara');
    A.p('caldero', 36.4, 36.4);
    A.light('brasero', 36.4, 36.4, 0.55);
    A.p('estante', 37.6, 34, { rot: 0 });
    A.p('mesa', 33.6, 38, { rot: 0, w: 1.8 });
    shop('cartografia', 'Taller de cartografía de Teo', 12.5, 12.5, 7.5, 6.5, 'e', 'mapas', 'teo');
    A.p('mesa', 11.6, 12.4, { rot: Math.PI / 2, w: 2.4, d: 1.3 });
    A.p('estante', 9.6, 13, { rot: Math.PI / 2 });
    A.light('farol', 15.6, 9.6, 2.3);
    shop('almacen', 'Almacén de Silas', 11, 35.5, 8, 7, 'e', 'almacen', 'silas');
    for (const [x, z] of [[8.6, 33.2], [8.6, 34.4], [9.8, 33.2], [8.6, 37.8], [9.9, 38.2]]) A.p('caja', x, z);
    for (const [x, z] of [[12.8, 38.4], [13.8, 38.2], [12.9, 33]]) A.p('barril', x, z);
    A.p('estante', 11, 32.6, { rot: 0 });
    // Cabañas de los corredores y zona de descanso.
    for (const [x, z, o] of [
      [8.5, 21, 'e'],
      [8.5, 28.5, 'e'],
      [18, 9.6, 's'],
    ]) {
      A.p('casa', x, z, { w: 5, d: 4.6, h: 3, open: o, style: 'cabaña', label: 'Cabaña de los corredores' });
      const hw = 2.5,
        hd = 2.3,
        t = 0.3;
      const sides = { n: [x - hw, z - hd, x + hw, z - hd + t], s: [x - hw, z + hd - t, x + hw, z + hd], w: [x - hw, z - hd, x - hw + t, z + hd], e: [x + hw - t, z - hd, x + hw, z + hd] };
      for (const [k, [a, b, c, e]] of Object.entries(sides)) {
        if (k !== o) A.box(a, b, c, e, 0, 3.2);
        else if (k === 'e' || k === 'w') {
          A.box(a, b, c, b + 1.2, 0, 3.2);
          A.box(a, e - 1.2, c, e, 0, 3.2);
        } else {
          A.box(a, b, a + 1.2, e, 0, 3.2);
          A.box(c - 1.2, b, c, e, 0, 3.2);
        }
      }
      A.rect(x - hw + 0.3, z - hd + 0.3, x + hw - 0.3, z + hd - 0.3, MAT.tablas);
      A.p('cama', x - 1.3, z, { rot: o === 's' ? Math.PI / 2 : 0 });
      A.p('cama', x - 0.1, z, { rot: o === 's' ? Math.PI / 2 : 0 });
    }
    A.zone('Cabañas de los corredores', 6, 18, 11, 31, 'descanso');
    // Zona de entrenamiento al norte.
    A.zone('Campo de entrenamiento', 26, 6, 34, 11, 'entreno');
    A.rect(26, 6, 34, 11.5, MAT.tierra);
    for (const [x, z] of [[27.4, 8], [29.4, 7.4], [31.4, 8.2]]) A.p('muneco', x, z, { rot: Math.PI });
    for (const x of [27.6, 31.6]) A.p('diana', x, 3.6, { rot: 0 });
    A.thing('entreno', 29.5, 9.6, { label: 'Campo de entrenamiento' });
    // Caja de suministros con su torno, cerca de la puerta sur.
    A.p('torno', 29, 41.5, { rot: Math.PI });
    A.thing('caja', 29, 40, { label: 'Caja de suministros' });
    A.zone('Caja de suministros', 27, 39.5, 31, 44, 'caja');
    // Descanso y jardín.
    A.p('pozo', 17.5, 31);
    A.thing('pozo', 17.5, 31, { label: 'Pozo' });
    A.p('hamaca', 40.5, 18.5, { rot: Math.PI / 2 });
    A.p('banco', 19.5, 36.5, { rot: 0.2 });
    A.p('banco', 30.5, 31.5, { rot: -0.5 });
    A.p('carro', 15.5, 40.5, { rot: 0.35 });
    for (const [x, z, h] of [
      [4.5, 5, 8.5],
      [43, 4.5, 7.8],
      [4.2, 43, 8.2],
      [43.5, 42.5, 7.6],
      [19.5, 4.2, 6.6],
      [42.4, 19, 7.2],
      [41.6, 33, 6.8],
      [5.2, 15.6, 7],
      [21, 43.6, 7.4],
      [4.6, 32.6, 6.9],
      [30.8, 4.4, 6.4],
      [16.4, 17.6, 6.2],
      [31.8, 17.8, 5.8],
      [16.6, 29, 6.1],
    ])
      A.p('arbol', x, z, { h, v: Math.floor(x * 97 + z * 13) });
    for (const [x, z] of [[3.4, 9], [8, 3.5], [44.3, 9.8], [44.6, 38], [3.6, 38.7], [38.2, 44.4], [10.8, 44]]) A.p('roca', x, z, { rot: x });
    for (let i = 0; i < 46; i++) {
      const x = 3 + A.r() * 42,
        z = 3 + A.r() * 42;
      if (Math.hypot(x - 24, z - 24) < 7 || !A.isFloor(x, z) || mat[at(A.X(x), A.Z(z))] !== MAT.hierba) continue;
      A.p(A.r() < 0.35 ? 'flores' : A.r() < 0.5 ? 'arbusto' : 'hierba', x, z, { rot: A.r() * 6 });
    }
    for (const [x, z] of [[24, 7.5], [24, 40.5], [7.5, 24], [40.5, 24], [18.6, 21.4], [29.5, 26.6]]) A.p('farol', x + 1.9, z + 1.9) && A.light('farol', x + 1.9, z + 1.9, 2.35);
    // Puertas monumentales del Área.
    for (const [x, z, axis] of [
      [24, 1, 'x'],
      [24, 47, 'x'],
      [1, 24, 'z'],
      [47, 24, 'z'],
    ]) {
      A.arch(x, z, 4.4, axis, { h: 6.2, style: 'monumental' });
      const s = axis === 'x' ? [[x - 4.4, z], [x + 4.4, z]] : [[x, z - 4.4], [x, z + 4.4]];
      for (const [tx, tz] of s) A.p('torre', tx, tz, { h: 13.5, solid: 0 });
      const ix = axis === 'z' ? (x < 24 ? 2.4 : -2.4) : 0,
        iz = axis === 'x' ? (z < 24 ? 2.4 : -2.4) : 0;
      for (const s2 of [-1, 1]) A.light('brasero', x + ix + (axis === 'x' ? s2 * 2.9 : 0), z + iz + (axis === 'z' ? s2 * 2.9 : 0), 1.15);
    }
    for (const [x, z, r] of [[24, 2.6, 0], [24, 45.4, Math.PI], [2.6, 24, -Math.PI / 2], [45.4, 24, Math.PI / 2]]) A.p('estandarte', x + 2.6, z, { rot: r });
    A.spawn('liebre', 40, 41, { mode: 'wander', calm: true });
    A.spawn('liebre', 6, 42, { mode: 'wander', calm: true });
  }

  // ───────────────────── 1 · Escalinata del Bronce (N) ─────────────────────
  {
    const A = local(1, 2002);
    // Vestíbulo desde la puerta norte del Área, plaza del reloj y escalinata.
    A.rect(22, 44, 26, 48, MAT.losa);
    A.rect(19, 38, 29, 45, MAT.losa);
    A.zone('Vestíbulo de las ánimas', 19, 38, 29, 45);
    A.disc(24, 32, 5.6, MAT.noble);
    A.zone('Plaza del reloj', 18, 26, 30, 38, 'plaza');
    A.p('fuente', 24, 32.4, { w: 3.2, d: 3.2, v: 7 });
    A.light('brasero', 20, 29, 1.15);
    A.light('brasero', 28, 29, 1.15);
    A.p('estatua', 21.6, 40.4, { rot: 0, v: 1 });
    A.p('estatua', 26.4, 40.4, { rot: 0, v: 2 });
    A.torch(19, 42);
    A.torch(28, 42);
    // Galerías del oeste y del este: llevan a los enlaces con el Oratorio y los Jardines.
    A.path([[18, 32], [9, 32], [9, 15], [0, 15]], 3, MAT.losa);
    A.path([[30, 32], [39, 32], [39, 15], [47, 15]], 3, MAT.losa);
    A.path([[9, 40], [16, 40], [16, 44], [19, 44]], 2, MAT.losa);
    A.path([[39, 40], [32, 40], [32, 44], [29, 44]], 2, MAT.losa);
    A.path([[9, 32], [9, 40]], 2, MAT.losa);
    A.path([[39, 32], [39, 40]], 2, MAT.losa);
    A.rect(2, 19, 11, 28, MAT.losa);
    A.zone('Galería de los relieves', 2, 19, 11, 28);
    for (const z of [20.5, 23.5, 26.5]) A.p('relieve', 2.2, z, { rot: Math.PI / 2 });
    A.torch(3, 21);
    A.torch(10, 26);
    A.p('restos', 5.5, 24.5, { rot: 0.4 });
    A.chest(3.4, 26.6, ['tier:2', 'tonico'], { rot: Math.PI / 2 });
    A.p('pilar_roto', 6, 21.5, { h: 1.7 });
    A.rect(37, 20, 46, 28, MAT.losa);
    A.zone('Cámara de las ofrendas', 37, 20, 46, 28);
    A.p('altar', 42, 20.8, { rot: 0 });
    A.light('vela', 42, 21.2, 1.1);
    A.thing('altar', 42, 21.8, { label: 'Altar de las ofrendas', boon: 'vida' });
    A.p('tinaja', 38.2, 26.6);
    A.p('tinaja', 39, 26.9, { h: 0.6 });
    A.torch(45, 24);
    A.chest(44.6, 26.6, ['tier:2', 'material:bronce'], { rot: -Math.PI / 2 });
    A.p('fuste', 9.4, 36, { rot: Math.PI / 2 + 0.15, w: 2.8 });
    A.p('muro_roto', 39.4, 36, { rot: Math.PI / 2, w: 2.4 });
    A.p('cascotes', 37.5, 34.5);
    for (const [x, z] of [[9, 18], [39, 18], [12, 32], [36, 32]]) A.torch(x, z);
    // Escalinata del bronce: sube 2,2 m hasta la puerta de los tres sellos.
    A.ramp(20, 20, 28, 27, 'z', 2.2, 0, true, MAT.noble);
    A.zone('Escalinata del Bronce', 20, 19, 28, 27, 'escalinata');
    A.rect(20, 18, 28, 20, MAT.noble, 2.2);
    for (const x of [19.4, 28.6]) A.p('estatua', x, 24, { v: 3, h: 3.8 });
    A.torch(20, 23, 1.8);
    A.torch(27, 23, 1.8);
    const D = A.door('sellos', 22, 16, 26, 18, 'sellos', { label: 'Puerta de los Tres Sellos', need: 3, m: MAT.noble });
    for (let z = 16; z < 18; z++) for (let x = 22; x < 26; x++) gh[at(A.X(x), A.Z(z))] = 2.2;
    D.y = 2.2;
    A.thing('sellos', 24, 19.2, { label: 'Puerta de los Tres Sellos' });
    // Basílica de Urd: la cámara del guardián.
    A.rect(13, 2, 35, 16, MAT.noble, 2.2);
    A.zone('Basílica de Urd', 13, 2, 35, 16, 'guardian');
    for (const z of [5, 9, 13]) for (const x of [16.2, 31.8]) A.p('pilar', x, z, { h: 8.6 });
    A.p('altar', 24, 3.2, { w: 3.2, d: 1.4, h: 1.2 });
    A.p('rosetón', 24, 2.2, {});
    for (const x of [14.4, 33.6]) for (const z of [4, 9, 14]) A.light('brasero', x, z, 1.3);
    A.light('vela', 22.4, 3.6, 1.3);
    A.light('vela', 25.6, 3.6, 1.3);
    for (const x of [18, 30]) A.p('estandarte', x, 2.5, { h: 6.2 });
    for (let z = 0; z < 18; z++) for (let x = 11; x < 38; x++) top[at(A.X(x), A.Z(z))] = 11.5;
    A.spawn('urd', 24, 9.5, { mode: 'guard', boss: 'guardian', id: 'urd' });
    A.chest(24, 5.4, ['reward:urd'], { id: 'c-urd', label: 'Relicario del Alba', tier: 5 });
    A.spawn('esqueleto', 24, 41, { mode: 'guard', armor: 'oxidada' });
    A.spawn('esqueleto', 9, 26, { mode: 'patrol', pts: [[9, 17], [9, 38], [15, 40]] });
    A.spawn('esqueleto', 39, 26, { mode: 'patrol', pts: [[39, 17], [39, 38], [33, 40]], weapon: 'lanza_hoja' });
    A.spawn('centinela', 24, 28, { mode: 'guard' });
    A.spawn('murcielago', 41, 24, { mode: 'wander', night: true });
    A.spawn('griever', 24, 36, { mode: 'patrol', night: true, pts: [[14, 32], [34, 32], [34, 40], [14, 40]] });
  }

  // ───────────────────── 2 · Jardines Abandonados (NE) ─────────────────────
  {
    const A = local(2, 3003);
    A.path([[0, 15], [8, 15]], 3, MAT.tierra);
    // Patios ajardinados unidos por senderos.
    A.blob(13, 14, 7, 6, 1.2, MAT.hierba);
    A.zone('Patio de los cipreses', 6, 8, 20, 20, 'jardin');
    A.blob(32, 12, 8.5, 7.5, 1.4, MAT.hierba);
    A.zone('Atrio de Nhal', 23, 4, 41, 20, 'jardin');
    A.blob(14, 35, 8, 7, 1.5, MAT.hierba);
    A.zone('Jardín de las fuentes', 6, 28, 22, 42, 'jardin');
    A.blob(35, 35, 7.5, 7, 1.3, MAT.hierba);
    A.zone('Rosaleda caída', 27, 28, 43, 42, 'jardin');
    A.trail([[13, 14], [22, 12], [32, 12]], 1.4, MAT.tierra, 0, 0.6);
    A.trail([[13, 14], [14, 24], [14, 35]], 1.4, MAT.tierra, 0, 0.6);
    A.trail([[14, 35], [25, 36], [35, 35]], 1.4, MAT.tierra, 0, 0.6);
    A.trail([[35, 35], [33, 24], [32, 12]], 1.2, MAT.tierra, 0, 0.6);
    A.path([[31, 40], [31, 48]], 3, MAT.tierra); // hacia las Criptas
    A.p('fuente', 14, 35, { w: 4.2, d: 4.2, v: 3 });
    A.thing('fuente', 14, 33, { label: 'Fuente de las ninfas', boon: 'agua' });
    for (const [x, z, h] of [[9, 11, 7.5], [18, 9, 8], [9, 18, 6.8], [38, 8, 8.2], [26, 7, 7], [39, 17, 6.6], [8.5, 40, 7.4], [20, 39, 6.2], [40, 39, 7.8], [30, 31, 6.6], [27, 17, 5.6]])
      A.p('arbol', x, z, { h, v: x * 31 + z });
    for (const [x, z, rot, w] of [[11, 30, 0, 3], [17, 30, 0, 3], [30, 39, 0.2, 3.4], [38, 30, Math.PI / 2, 3], [24, 16, 0, 2.6]]) A.p('seto', x, z, { rot, w });
    for (let i = 0; i < 70; i++) {
      const x = 2 + A.r() * 44,
        z = 2 + A.r() * 44;
      if (!A.isFloor(x, z)) continue;
      A.p(A.pick(['flores', 'arbusto', 'helecho', 'hierba', 'hierba']), x, z, { rot: A.r() * 6 });
    }
    A.p('estatua', 32, 6.2, { v: 4, h: 3.2 });
    A.p('tronco', 21.5, 23, { rot: 1.2, w: 4.2 });
    A.p('pilar_roto', 26, 33, { h: 1.4 });
    A.p('fuste', 37.5, 37.5, { rot: 2.1 });
    A.light('farol', 12, 22, 2.3);
    A.light('farol', 26, 33.5, 2.3);
    A.light('brasero', 28, 10, 1.1);
    A.light('brasero', 36, 10, 1.1);
    A.chest(39.5, 37, ['tier:3', 'material:hierbas'], { rot: Math.PI });
    A.chest(7.5, 33, ['tier:2', 'tonico'], { rot: Math.PI / 2 });
    A.p('restos', 21, 36.5, { rot: 1 });
    A.thing('nodo', 18.2, 32, { res: 'hierbas', label: 'Hierbas silvestres' });
    A.thing('nodo', 36, 41, { res: 'hierbas', label: 'Hierbas silvestres' });
    A.spawn('lobo', 12, 12, { mode: 'pack', group: 'j1' });
    A.spawn('lobo', 15, 15, { mode: 'pack', group: 'j1' });
    A.spawn('lobo', 11, 16, { mode: 'pack', group: 'j1' });
    A.spawn('zorro', 35, 36, { mode: 'wander' });
    A.spawn('liebre', 16, 38, { mode: 'wander', calm: true });
    A.spawn('arana', 34, 37, { mode: 'wander', night: true });
    A.spawn('arana', 13, 36, { mode: 'wander', night: true });
    A.spawn('nhal', 33, 11, { mode: 'guard', boss: 'mini', id: 'nhal' });
  }

  // ───────────────────── 3 · Criptas del Coro (E) ─────────────────────
  {
    const A = local(3, 4004);
    A.rect(0, 22, 4, 26, MAT.losa);
    A.zone('Umbral de las criptas', 2, 19, 9, 29);
    A.rect(3, 19, 9, 29, MAT.losa);
    // Laberinto de corredores angostos en una rejilla de 4 m.
    const cells = [],
      G = 4;
    for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) cells.push({ i, j, seen: false });
    const cell = (i, j) => cells.find((c) => c.i === i && c.j === j);
    const stack = [cell(0, 5)];
    stack[0].seen = true;
    const ox = 9,
      oz = 2;
    const open = (a, b) => {
      const x0 = ox + Math.min(a.i, b.i) * G + 1,
        z0 = oz + Math.min(a.j, b.j) * G + 1;
      const x1 = ox + Math.max(a.i, b.i) * G + 3,
        z1 = oz + Math.max(a.j, b.j) * G + 3;
      A.rect(x0, z0, x1, z1, MAT.losa);
    };
    while (stack.length) {
      const c = stack[stack.length - 1];
      A.rect(ox + c.i * G + 1, oz + c.j * G + 1, ox + c.i * G + 3, oz + c.j * G + 3, MAT.losa);
      const nb = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([a, b]) => cell(c.i + a, c.j + b))
        .filter((q) => q && !q.seen);
      if (!nb.length) {
        stack.pop();
        continue;
      }
      const q = nb[Math.floor(A.r() * nb.length)];
      q.seen = true;
      open(c, q);
      stack.push(q);
    }
    for (let k = 0; k < 9; k++) {
      const a = A.pick(cells),
        b = cell(a.i + (A.r() < 0.5 ? 1 : 0), a.j + (A.r() < 0.5 ? 0 : 1));
      if (b && b !== a) open(a, b);
    }
    A.rect(9, 22, 12, 24, MAT.losa);
    // Salas: el coro de la Viuda, dos osarios y la sala de los sarcófagos.
    A.rect(28, 17, 44, 31, MAT.noble);
    A.zone('Coro de la Viuda', 28, 17, 44, 31, 'coro');
    for (const z of [19.5, 24, 28.5]) {
      A.p('pilar', 30.5, z, { h: 4 });
      A.p('pilar', 41.5, z, { h: 4 });
    }
    A.p('altar', 36, 18.4, { w: 2.6 });
    A.light('vela', 34.6, 18.6, 1.1);
    A.light('vela', 37.4, 18.6, 1.1);
    A.light('brasero', 30, 30, 1.1);
    A.light('brasero', 42, 30, 1.1);
    A.spawn('viuda', 36, 23, { mode: 'guard', boss: 'mini', id: 'viuda' });
    A.rect(13, 34, 23, 44, MAT.losa);
    A.zone('Sala de los sarcófagos', 13, 34, 23, 44);
    for (const [x, z] of [[15.5, 37], [18, 37], [20.5, 37], [15.5, 41.5], [20.5, 41.5]]) A.p('sarcofago', x, z, { v: x + z });
    A.torch(13, 39);
    A.torch(22, 35);
    A.chest(18, 42.6, ['tier:3', 'material:hueso'], { rot: Math.PI });
    A.rect(28, 36, 38, 44, MAT.losa);
    A.zone('Osario', 28, 36, 38, 44);
    for (const x of [29, 31.5, 34, 36.5]) A.p('nicho', x, 36.25, { rot: 0 });
    A.p('cascotes', 33, 40, { v: 9 });
    A.torch(37, 40);
    // Osario oculto tras un tapiz en el muro norte del coro.
    A.solid(30, 6, 42, 17);
    A.rect(31, 8, 41, 15, MAT.losa);
    A.zone('Osario oculto', 31, 8, 41, 15, 'secreto');
    A.door('tapiz-coro', 35, 15, 37, 17, 'tapiz', { label: 'Tapiz raído', secret: true });
    A.p('tapiz', 36, 16.85, { rot: 0 });
    A.chest(36, 9.2, ['tier:4', 'pieza:alba_guantes', 'tonico'], { secret: true, label: 'Arca del cantor' });
    A.light('vela', 33, 9.4, 1);
    A.light('vela', 39, 9.4, 1);
    A.path([[30, 0], [30, 8]], 3, MAT.losa); // hacia los Jardines
    A.path([[30, 8], [30, 17]], 2, MAT.losa);
    A.path([[30, 44], [30, 48]], 3, MAT.losa); // hacia el Aljibe
    for (const [x, z] of [[12, 4], [20, 12], [12, 28], [24, 30], [16, 18], [24, 6], [40, 4]]) A.torch(x, z);
    for (let i = 0; i < 14; i++) {
      const x = 9 + A.r() * 30,
        z = 2 + A.r() * 44;
      if (A.isFloor(x, z)) A.p(A.r() < 0.6 ? 'cascotes' : 'tinaja', Math.floor(x) + 0.5, Math.floor(z) + 0.5, { h: 0.7 });
    }
    A.chest(10.5, 3.5, ['tier:2', 'material:cera'], { rot: Math.PI / 2 });
    A.thing('inscripcion', 6, 19.6, { label: 'Inscripción', text: 'Los que cantaban aquí no se fueron. Aprendieron a callar.' });
    A.spawn('esqueleto', 18, 39, { mode: 'guard' });
    A.spawn('esqueleto', 33, 40, { mode: 'guard', weapon: 'maza_rebordes' });
    A.spawn('esqueleto', 22, 14, { mode: 'patrol', pts: [[18, 12], [26, 12], [26, 22], [18, 22]] });
    A.spawn('rata', 14, 26, { mode: 'wander' });
    A.spawn('rata', 15, 27, { mode: 'wander' });
    A.spawn('arana', 26, 42, { mode: 'guard' });
    A.spawn('griever', 20, 26, { mode: 'patrol', night: true, pts: [[12, 24], [26, 24], [26, 34], [12, 34]] });
  }

  // ───────────────────── 4 · Aljibe Hundido (SE) ─────────────────────
  {
    const A = local(4, 5005);
    A.path([[30, 0], [30, 6]], 3, MAT.losa);
    A.rect(6, 6, 42, 40, MAT.losa);
    A.zone('Aljibe Hundido', 6, 6, 42, 40, 'aljibe');
    A.water(10, 12, 20, 22);
    A.water(26, 10, 38, 20);
    A.water(12, 28, 24, 36);
    A.water(28, 26, 38, 36);
    for (let x = 9; x <= 39; x += 6) for (let z = 9; z <= 37; z += 7) if (!(x === 21 && z === 23)) A.p(z % 2 ? 'pilar' : 'pilar_roto', x, z, { h: z % 2 ? 5.2 : 1.4 + (x % 3) * 0.4 });
    A.p('raiz', 24, 24, { rot: 0.8, w: 3.6 });
    A.p('tronco', 17, 25, { rot: 0.2, w: 4.6 });
    for (const [x, z, h] of [[24, 15, 6.4], [8.5, 38, 6.8], [40, 8.5, 7.2]]) A.p('arbol', x, z, { h, v: x + z * 7 });
    A.rect(6, 40, 16, 46, MAT.losa);
    A.path([[0, 31], [6, 31]], 3, MAT.losa); // hacia la Cantera
    A.zone('Refugio de los aguadores', 6, 40, 16, 46, 'refugio');
    A.thing('refugio', 11, 43, { label: 'Refugio de los aguadores' });
    A.p('hogata', 11, 43.4, { w: 1.6, d: 1.6 });
    A.light('hogata', 11, 43.4, 0.45);
    A.p('cama', 8, 44, { rot: 0 });
    A.p('caja', 14.6, 41.2);
    A.chest(14.5, 44.6, ['tier:2', 'tonico', 'tonico'], { rot: Math.PI });
    A.rect(30, 40, 42, 46, MAT.losa);
    A.zone('Bóveda de Veyra', 30, 38, 42, 46);
    A.spawn('veyra', 36, 31, { mode: 'guard', boss: 'mini', id: 'veyra' });
    A.chest(40.5, 44.5, ['tier:4', 'material:perla'], { rot: Math.PI });
    for (const [x, z] of [[6, 14], [6, 30], [42, 18], [42, 32], [20, 6], [34, 6]]) A.torch(x === 6 ? 7 : x === 42 ? 41 : x, z === 6 ? 7 : z);
    A.light('cristal', 24, 30.6, 1);
    A.p('cristal', 24, 31, { v: 2 });
    A.thing('nodo', 24, 32.6, { res: 'cristal', label: 'Veta de cristal' });
    for (let i = 0; i < 40; i++) {
      const x = 6 + A.r() * 36,
        z = 6 + A.r() * 34;
      if (A.isFloor(x, z) && mat[at(A.X(x), A.Z(z))] !== MAT.agua) A.p(A.pick(['helecho', 'helecho', 'cascotes', 'hierba']), x, z, { rot: A.r() * 6 });
    }
    A.spawn('caiman', 15, 17, { mode: 'guard' });
    A.spawn('caiman', 33, 15, { mode: 'guard' });
    A.spawn('sapo', 18, 33, { mode: 'wander' });
    A.spawn('serpiente', 33, 31, { mode: 'wander' });
    A.spawn('serpiente', 12, 26, { mode: 'wander', night: true });
  }

  // ───────────────────── 5 · Cantera Derrumbada (S) ─────────────────────
  {
    const A = local(5, 6006);
    A.rect(22, 0, 26, 6, MAT.losa);
    // Tres niveles: borde alto, terraza media y foso.
    A.blob(24, 14, 15, 9, 1.6, MAT.grava, 0);
    A.zone('Boca de la cantera', 9, 5, 39, 23);
    A.blob(14, 31, 9, 8, 1.2, MAT.grava, -1.2);
    A.blob(34, 31, 9, 8, 1.2, MAT.grava, -1.2);
    A.zone('Terrazas de corte', 5, 23, 43, 40);
    A.blob(24, 40, 10, 5.5, 0.8, MAT.grava, -2.4);
    A.zone('Foso del Coloso', 14, 34, 34, 46, 'foso');
    A.ramp(21, 21, 27, 25, 'z', 0, -1.2, false, MAT.grava);
    A.ramp(22, 33, 26, 36, 'z', -1.2, -2.4, false, MAT.grava);
    A.rect(18, 25, 30, 34, MAT.grava, -1.2);
    A.ramp(40, 28, 48, 33, 'x', -1.2, 0, false, MAT.grava); // hacia el Aljibe
    A.rect(0, 28, 6, 33, MAT.grava, -1.2); // hacia el Bosque
    for (let x = 0; x < 6; x++) for (let z = 28; z < 33; z++) gh[at(A.X(x), A.Z(z))] = -1.2;
    for (const [x, z, k, o] of [
      [14, 12, 'bloque', { h: 1.3 }],
      [30, 9, 'bloque', { h: 1.6, w: 2.4 }],
      [33, 18, 'roca', {}],
      [9, 30, 'peña', {}],
      [38, 34, 'peña', { rot: 1 }],
      [18, 26, 'bloque', { h: 1.1 }],
      [29, 28, 'roca', {}],
      [20, 41, 'bloque', { h: 1.4 }],
      [29, 42, 'roca', {}],
      [11, 17, 'muro_roto', { rot: 0.3 }],
      [36, 24, 'muro_roto', { rot: -0.6 }],
    ])
      A.p(k, x, z, o);
    A.p('plataforma', 38, 13, { h: 1.6 });
    A.chest(38, 13, ['tier:3', 'material:hierro'], { y: 1.6 + groundAt(A.X(38), A.Z(13)), h: 0.76 });
    A.p('herramientas', 16, 15, { rot: 0.4 });
    A.p('herramientas', 31, 32, { rot: 2.2 });
    A.p('carro', 24.5, 8.5, { rot: 1.4 });
    A.p('restos', 13, 35, { rot: 2 });
    for (const [x, z] of [[24, 44], [17, 38], [31, 38], [10, 26]]) {
      A.p('cristal', x, z, { v: x * z });
      A.light('cristal', x, z, 0.9);
    }
    A.thing('nodo', 12, 28, { res: 'mineral', label: 'Veta de hierro' });
    A.thing('nodo', 36, 28.6, { res: 'mineral', label: 'Veta de hierro' });
    A.thing('nodo', 24, 42.4, { res: 'cristal', label: 'Cristal de la cantera' });
    A.light('brasero', 21, 6, 1.1);
    A.light('brasero', 27, 6, 1.1);
    A.light('farol', 15, 20, 2.3);
    A.light('farol', 33, 20, 2.3);
    A.chest(8.5, 34.5, ['tier:2', 'material:hierro'], { rot: Math.PI / 2 });
    A.spawn('centinela', 24, 31, { mode: 'patrol', pts: [[14, 30], [34, 30]] });
    A.spawn('alacran', 30, 12, { mode: 'guard' });
    A.spawn('escarabajo', 14, 26, { mode: 'wander' });
    A.spawn('escarabajo', 35, 33, { mode: 'wander' });
    A.spawn('coloso', 24, 40.5, { mode: 'guard', boss: 'mini', id: 'coloso' });
  }

  // ─────────────────── 6 · Bosque de los Contrafuertes (SW) ───────────────────
  {
    const A = local(6, 7007);
    A.rect(42, 28, 48, 33, MAT.tierra, -1.2);
    A.ramp(38, 28, 42, 33, 'x', 0, -1.2, false, MAT.tierra);
    A.blob(30, 31, 9, 8, 2, MAT.hierba);
    A.blob(16, 24, 10, 9, 2.4, MAT.hierba);
    A.blob(28, 12, 9, 7, 1.8, MAT.hierba);
    A.blob(12, 40, 8, 5, 1.4, MAT.hierba);
    A.zone('Bosque de los Contrafuertes', 4, 4, 42, 46, 'bosque');
    A.zone('Claro del verraco', 6, 15, 26, 34, 'claro');
    A.trail([[30, 31], [16, 24]], 1.6, MAT.tierra);
    A.trail([[16, 24], [28, 12]], 1.4, MAT.tierra);
    A.trail([[16, 24], [12, 40]], 1.3, MAT.tierra);
    A.path([[15, 0], [15, 6]], 3, MAT.tierra); // hacia los Barracones
    A.trail([[15, 6], [22, 10], [28, 12]], 1.4, MAT.tierra);
    for (let i = 0; i < 26; i++) {
      const x = 5 + A.r() * 37,
        z = 5 + A.r() * 38;
      if (!A.isFloor(x, z) || mat[at(A.X(x), A.Z(z))] === MAT.tierra) continue;
      A.p('arbol', x, z, { h: 6 + A.r() * 4, v: i * 77 });
    }
    for (const [x, z, rot] of [[20, 30, 0.5], [9, 21, 1.6], [27, 16, 2.6], [33, 26, 0.1]]) A.p('tronco', x, z, { rot, w: 4.4 });
    A.p('arco_bajo', 22, 18, { rot: 0.9, w: 2.6 });
    for (const [x, z] of [[35, 36], [7, 30], [19, 11]]) A.p('muro_roto', x, z, { rot: x });
    for (const [x, z] of [[24, 37], [10, 14]]) A.p('peña', x, z, { rot: z });
    for (let i = 0; i < 80; i++) {
      const x = 4 + A.r() * 40,
        z = 4 + A.r() * 42;
      if (A.isFloor(x, z)) A.p(A.pick(['helecho', 'helecho', 'arbusto', 'hierba', 'flores']), x, z, { rot: A.r() * 6 });
    }
    // Refugio del cazador.
    A.rect(6, 36, 14, 44, MAT.tablas);
    A.zone('Refugio del cazador', 6, 36, 14, 44, 'refugio');
    A.thing('refugio', 10, 40, { label: 'Refugio del cazador' });
    A.p('hogata', 10, 41, { w: 1.5, d: 1.5 });
    A.light('hogata', 10, 41, 0.45);
    A.p('cama', 7.4, 38, { rot: 0 });
    A.chest(12.8, 37.5, ['tier:3', 'arma:arco'], { rot: -Math.PI / 2 });
    A.p('restos', 30, 9, { rot: 0.6 });
    A.chest(31.5, 8.5, ['tier:2', 'tonico'], { rot: Math.PI });
    A.thing('nodo', 26, 33.5, { res: 'hierbas', label: 'Hierbas del sotobosque' });
    A.thing('nodo', 18, 29.5, { res: 'madera', label: 'Madera seca' });
    A.spawn('jabali', 30, 30, { mode: 'wander' });
    A.spawn('lince', 28, 12, { mode: 'wander' });
    A.spawn('oso', 12, 18, { mode: 'sleep' });
    A.spawn('lobo', 33, 34, { mode: 'pack', group: 'b1', night: true });
    A.spawn('lobo', 34, 31, { mode: 'pack', group: 'b1', night: true });
    A.spawn('verraco', 16, 25, { mode: 'guard', boss: 'mini', id: 'verraco' });
    A.light('farol', 32, 30, 2.3);
  }

  // ───────────────────── 7 · Barracones Saqueados (W) ─────────────────────
  {
    const A = local(7, 8008);
    A.rect(44, 22, 48, 26, MAT.losa);
    A.rect(26, 14, 44, 34, MAT.tierra);
    A.zone('Patio de armas', 26, 14, 44, 34, 'patio');
    A.rect(6, 6, 22, 18, MAT.tablas);
    A.zone('Barracón norte', 6, 6, 22, 18);
    A.rect(6, 30, 22, 42, MAT.tablas);
    A.zone('Barracón sur', 6, 30, 22, 42);
    A.rect(6, 21, 20, 27, MAT.losa);
    A.zone('Sala del capitán', 6, 21, 20, 27, 'capitan');
    A.path([[22, 11], [27, 11], [27, 16]], 3, MAT.tierra);
    A.path([[22, 36], [27, 36], [27, 32]], 3, MAT.tierra);
    A.path([[20, 24], [26, 24]], 3, MAT.losa);
    A.path([[15, 42], [15, 48]], 3, MAT.tierra); // hacia el Bosque
    A.path([[15, 0], [15, 6]], 3, MAT.tierra); // hacia el Oratorio
    for (const z of [8, 11, 14]) {
      A.p('cama', 8, z + 0.5, { rot: Math.PI / 2 });
      A.p('cama', 20, z + 0.5, { rot: Math.PI / 2 });
    }
    for (const z of [32, 35, 38]) {
      A.p('cama', 8, z + 0.5, { rot: Math.PI / 2 });
      A.p('cama', 20, z + 0.5, { rot: Math.PI / 2 });
    }
    A.p('armero', 14, 6.6, { rot: 0 });
    A.p('mesa', 14, 36, { w: 2.4 });
    A.p('mesa', 13, 24, { w: 3, d: 1.2 });
    A.p('estandarte', 7, 24, { rot: Math.PI / 2, h: 3 });
    A.light('brasero', 10, 22, 1.1);
    A.light('brasero', 10, 26, 1.1);
    A.chest(7.5, 25.5, ['tier:4', 'pieza:alba_casco'], { rot: Math.PI / 2, label: 'Cofre del capitán' });
    A.chest(19, 17, ['tier:2', 'material:cuero'], { rot: Math.PI });
    A.chest(19, 31, ['tier:3', 'arma:hacha'], { rot: 0 });
    for (const [x, z, r] of [[30, 15, 0], [36, 15, 0], [42, 18, Math.PI / 2], [42, 30, Math.PI / 2], [31, 33, 0]]) A.p('empalizada', x, z, { rot: r });
    A.p('atalaya', 40, 31, {});
    A.chest(40, 31, ['tier:3', 'material:flechas'], { y: 2.2 + groundAt(A.X(40), A.Z(31)) });
    A.p('carro', 33, 27, { rot: 0.4 });
    for (const [x, z] of [[29, 20], [29.8, 20.7], [38, 26]]) A.p('barril', x, z);
    for (const [x, z] of [[37, 20], [37, 21.1], [38.1, 20.4]]) A.p('caja', x, z);
    A.p('muneco', 33, 18, {});
    A.light('hogata', 34, 24, 0.5);
    A.p('hogata', 34, 24, { w: 1.8, d: 1.8 });
    A.light('farol', 27, 17, 2.4);
    A.light('farol', 43, 29, 2.4);
    for (const [x, z] of [[7, 12], [21, 9], [7, 34], [21, 39]]) A.torch(x, z);
    A.spawn('forajido', 33, 22, { mode: 'pack', group: 'w1', weapon: 'hacha_barbada' });
    A.spawn('forajido', 35, 25, { mode: 'pack', group: 'w1', weapon: 'lanza_tosca' });
    A.spawn('forajido', 31, 25, { mode: 'pack', group: 'w1', weapon: 'arco_tallado', ranged: true });
    A.spawn('forajido', 14, 12, { mode: 'sleep', weapon: 'maza_clavos' });
    A.spawn('forajido', 14, 36, { mode: 'patrol', pts: [[9, 33], [19, 33], [19, 40], [9, 40]], weapon: 'espada_bronce' });
    A.spawn('capitan', 12, 24, { mode: 'guard', boss: 'mini', id: 'capitan' });
  }

  // ───────────────────── 8 · Oratorio Oculto (NW) ─────────────────────
  {
    const A = local(8, 9009);
    A.path([[15, 48], [15, 40]], 3, MAT.losa);
    A.path([[48, 15], [40, 15]], 3, MAT.losa);
    // Claustro con galerías y celdas.
    A.rect(10, 10, 40, 40, MAT.losa);
    A.solid(14, 14, 36, 36);
    A.rect(18, 18, 32, 32, MAT.hierba);
    A.zone('Claustro del oratorio', 10, 10, 40, 40, 'claustro');
    A.zone('Patio del claustro', 18, 18, 32, 32, 'jardin');
    for (const [x0, z0, x1, z1] of [[18, 14, 20, 18], [30, 32, 32, 36], [14, 26, 18, 28]]) A.rect(x0, z0, x1, z1, MAT.losa);
    for (let k = 0; k < 4; k++) {
      const s = 18.6 + k * 4.2;
      A.p('pilar', s, 18.6, { h: 3.4 });
      A.p('pilar', s, 31.4, { h: 3.4 });
    }
    A.p('arbol', 25, 25, { h: 9.5, v: 4242 });
    A.p('fuente', 21, 28.5, { w: 2.6, d: 2.6, v: 5 });
    for (let i = 0; i < 26; i++) {
      const x = 18.5 + A.r() * 13,
        z = 18.5 + A.r() * 13;
      if (Math.hypot(x - 25, z - 25) > 2) A.p(A.pick(['flores', 'helecho', 'hierba']), x, z, { rot: A.r() * 6 });
    }
    // Oratorio de Ossia al norte, con celdas ocultas.
    A.rect(14, 2, 36, 9, MAT.noble);
    A.rect(23, 9, 27, 10, MAT.noble);
    A.zone('Oratorio de Ossia', 14, 2, 36, 9, 'oratorio');
    A.p('altar', 25, 3, { w: 2.4 });
    A.light('vela', 23.8, 3.4, 1.1);
    A.light('vela', 26.2, 3.4, 1.1);
    for (const x of [17, 33]) A.light('brasero', x, 7.5, 1.1);
    A.spawn('ossia', 25, 6, { mode: 'guard', boss: 'mini', id: 'ossia' });
    A.rect(2, 2, 9, 9, MAT.losa);
    A.zone('Celda del eremita', 2, 2, 9, 9, 'secreto');
    A.door('grieta-celda', 9, 4, 10, 7, 'grieta', { label: 'Muro agrietado', secret: true });
    A.rect(10, 4, 14, 7, MAT.losa);
    A.chest(4, 4, ['tier:4', 'pieza:alba_botas', 'tonico'], { secret: true, label: 'Cofre del eremita' });
    A.p('restos', 5, 7, {});
    A.light('cristal', 7.5, 3, 0.9);
    A.p('cristal', 7.5, 3, {});
    A.rect(2, 28, 10, 44, MAT.losa);
    A.zone('Biblioteca anegada', 2, 28, 10, 44);
    A.path([[9, 36], [10, 36]], 2, MAT.losa);
    for (const z of [30, 33, 36, 39, 42]) A.p('estante', 2.6, z, { rot: Math.PI / 2 });
    A.p('charco', 6, 34);
    A.chest(8.4, 29.6, ['tier:3', 'arma:baston'], { rot: Math.PI });
    A.torch(9, 41);
    A.rect(40, 2, 46, 12, MAT.losa);
    A.zone('Cámara de los cristales', 40, 2, 46, 12);
    A.path([[38, 6], [40, 6]], 2, MAT.losa);
    A.rect(36, 5, 38, 7, MAT.losa);
    for (const [x, z] of [[42, 4], [44.5, 7], [41.6, 10]]) {
      A.p('cristal', x, z, { v: x + z });
      A.light('cristal', x, z, 1);
    }
    A.thing('nodo', 43, 9, { res: 'cristal', label: 'Cristal del oratorio' });
    A.thing('inscripcion', 25, 9.6, { label: 'Relieve del oratorio', text: 'Tres sellos para el bronce. El alba para quien los reúna.' });
    for (const [x, z] of [[11, 12], [38, 12], [11, 38], [38, 38], [25, 11], [25, 39]]) A.torch(x, z);
    A.spawn('esqueleto', 12, 25, { mode: 'patrol', pts: [[12, 12], [12, 38], [38, 38], [38, 12]] });
    A.spawn('murcielago', 25, 30, { mode: 'wander', night: true });
    A.spawn('murcielago', 6, 36, { mode: 'wander' });
    A.spawn('centinela', 43, 6, { mode: 'guard' });
    A.spawn('griever', 25, 36, { mode: 'patrol', night: true, pts: [[12, 39], [38, 39], [38, 11], [12, 11]] });
  }

  // Conectividad: cada bolsa de suelo aislada se une a la red por el camino más corto.
  // Las puertas y los secretos cuentan como abiertos, para no desvelar las salas ocultas.
  {
    const seen = new Uint8Array(N * N),
      nb = [1, -1, N, -N];
    const flood = (start) => {
      const q = [start];
      seen[start] = 1;
      while (q.length) {
        const i = q.pop();
        for (const d of nb) {
          const j = i + d;
          if (j >= 0 && j < N * N && floor[j] && !seen[j]) {
            seen[j] = 1;
            q.push(j);
          }
        }
      }
    };
    flood(index(0, 0));
    for (let i0 = 0; i0 < N * N; i0++) {
      if (!floor[i0] || seen[i0]) continue;
      // Búsqueda en anchura a través de la roca hasta el suelo ya unido.
      const prev = new Int32Array(N * N).fill(-1),
        Q = [i0];
      prev[i0] = i0;
      let hit = -1;
      for (let h = 0; h < Q.length && hit < 0; h++) {
        const i = Q[h];
        for (const d of nb) {
          const j = i + d;
          if (j < 0 || j >= N * N || prev[j] >= 0) continue;
          const x = (j % N) - O,
            z = Math.floor(j / N) - O;
          if (x < -73 || x > 72 || z < -73 || z > 72) continue;
          prev[j] = i;
          if (floor[j] && seen[j]) {
            hit = j;
            break;
          }
          Q.push(j);
        }
      }
      let j = hit >= 0 ? prev[hit] : -1;
      while (j >= 0 && j !== i0) {
        if (!floor[j]) {
          const x = (j % N) - O,
            z = Math.floor(j / N) - O;
          carve(x, z, mat[i0], gh[i0], sec[i0]);
          repaired.push([x, z]);
        }
        j = prev[j];
      }
      flood(i0);
    }
  }
  // El Área es la planta más alta: sus muros dominan el territorio.
  for (let z = -26; z < 26; z++)
    for (let x = -26; x < 26; x++) {
      const i = at(x, z);
      if (!floor[i] && (Math.abs(x + 0.5) > 21 || Math.abs(z + 0.5) > 21)) top[i] = 9.5 + 0.35 * Math.sin(x * 0.8 + z);
    }
  // Paredes interiores un poco más bajas que las fronteras de bloque.
  for (let i = 0; i < N * N; i++) if (floor[i]) top[i] = gh[i];

  return {
    N,
    O,
    floor,
    gh,
    top,
    mat,
    sec,
    block,
    ramps,
    props,
    colliders,
    lights,
    chests,
    spawns,
    things,
    zones,
    arches,
    doors,
    waters,
    repaired,
    ground: groundAt,
  };
}

// Planta viva: la planta más el estado de puertas y secretos abiertos.
export function world() {
  const W = plan();
  W.opened = new Set();
  W.blocked = (c) => {
    const k = W.block[c];
    return k > 0 && !W.opened.has(W.doors[k - 1].id);
  };
  W.doorKey = () => [...W.opened].join(',');
  W.cellFloor = (x, z) => inWorld(x, z) && !!W.floor[index(x, z)];
  return W;
}
