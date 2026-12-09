/* =============================================================
   Maze Runner Mobile — Texturas y sprites procedurales (256 px)
   Ruido multi-octava determinista, suciedad, óxido, musgo,
   grietas y sombreado de aristas. Cero assets externos.
   ============================================================= */

const TS = 256;

/* ------------------------------ ruido ------------------------------ */

function texRand32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido de valor enrejado P×P (enrollable => textura sin costuras). */
function noiseGrid(seed, P) {
  const r = texRand32(seed);
  const g = new Float32Array(P * P);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const w = (a) => ((a % P) + P) % P;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
    const a = g[y0 * P + x0], b = g[y0 * P + x1], c = g[y1 * P + x0], d = g[y1 * P + x1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
}

function fbm(n, x, y, oct, gain = 0.5) {
  let s = 0, amp = 1, f = 1, tot = 0;
  for (let i = 0; i < oct; i++) { s += amp * n(x * f, y * f); tot += amp; amp *= gain; f *= 2; }
  return s / tot;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

/* --------------------------- utilidades --------------------------- */

function cv(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/** Textura por píxel: fn(x, y, u, v, n) -> [r,g,b,a?] en 0..255 */
function pixTex(fn, size = TS) {
  const c = cv(size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const P = 8, P2 = 16, P3 = 32;
  const n1 = noiseGrid(1, P), n2 = noiseGrid(2, P2), n3 = noiseGrid(3, P3), n4 = noiseGrid(4, P2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const g = (hash2(x, y) + 0.0);
      const c4 = fn(x, y, u, v, {
        n1: fbm(n1, u * P, v * P, 4),
        n2: fbm(n2, u * P2, v * P2, 3),
        n3: fbm(n3, u * P3, v * P3, 2),
        n4: fbm(n4, u * P2, v * P2, 4),
        g,
      });
      const i = (y * size + x) * 4;
      d[i] = c4[0]; d[i + 1] = c4[1]; d[i + 2] = c4[2]; d[i + 3] = c4.length > 3 ? c4[3] : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { w: size, h: size, data: new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data.buffer), ctx, canvas: c };
}

/** Detalles vectoriales dibujados sobre una textura ya generada. */
function detail(tex, draw) {
  draw(tex.ctx, tex.w, tex.h);
  tex.data = new Uint8ClampedArray(tex.ctx.getImageData(0, 0, tex.w, tex.h).data.buffer);
  return tex;
}

function finish(tex) { return { w: tex.w, h: tex.h, data: tex.data }; }

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ============================== MUROS ============================== */

function brickMask(u, v, bw, bh, mortar) {
  const row = Math.floor(v / bh);
  const off = (row % 2) * bw * 0.5;
  const lx = (u + off) % bw;
  const ly = v % bh;
  const mx = Math.min(lx, bw - lx), my = Math.min(ly, bh - ly);
  const edge = Math.min(mx / bw, my / bh);
  return {
    mortar: edge < mortar,
    ao: smooth(0, mortar * 2.6, edge),
    row, id: hash2(Math.floor((u + off) / bw), row),
  };
}

const wallGlade = () => pixTex((x, y, u, v, n) => {
  const b = brickMask(u, v, 0.25, 0.125, 0.012);
  let r = 104, g = 110, bl = 92;
  const tone = 0.82 + b.id * 0.30 + n.n1 * 0.22 + (n.g - 0.5) * 0.10;
  r *= tone; g *= tone; bl *= tone * 0.96;
  if (b.mortar) { const m = 0.42; r *= m; g *= m; bl *= m; }
  r *= b.ao * 0.35 + 0.65; g *= b.ao * 0.35 + 0.65; bl *= b.ao * 0.35 + 0.65;
  const moss = smooth(0.40, 0.78, n.n2 * (0.55 + v * 0.85));
  r = lerp(r, 58, moss * 0.82); g = lerp(g, 118, moss * 0.82); bl = lerp(bl, 44, moss * 0.82);
  // hiedra colgante desde arriba, como los muros de la película
  const vine = smooth(0.55, 0.88, n.n3 * (1.25 - v * 0.75)) * smooth(0.0, 0.08, Math.abs(n.n4 - 0.5));
  r = lerp(r, 34, vine * 0.7); g = lerp(g, 88, vine * 0.7); bl = lerp(bl, 30, vine * 0.7);
  const damp = smooth(0.62, 0.95, n.n4) * (0.25 + 0.75 * v);
  r *= 1 - damp * 0.35; g *= 1 - damp * 0.30; bl *= 1 - damp * 0.22;
  return [r, g, bl];
});

const wallMoss = () => pixTex((x, y, u, v, n) => {
  const b = brickMask(u, v, 0.25, 0.125, 0.014);
  let r = 96, g = 88, bl = 74;
  const tone = 0.80 + b.id * 0.34 + n.n1 * 0.20 + (n.g - 0.5) * 0.10;
  r *= tone; g *= tone; bl *= tone * 0.95;
  if (b.mortar) { const m = 0.38; r *= m; g *= m; bl *= m; }
  r *= b.ao * 0.4 + 0.6; g *= b.ao * 0.4 + 0.6; bl *= b.ao * 0.4 + 0.6;
  const moss = smooth(0.36, 0.72, n.n2 * (0.6 + v * 0.75));
  r = lerp(r, 52, moss * 0.85); g = lerp(g, 112, moss * 0.85); bl = lerp(bl, 42, moss * 0.85);
  // hiedra colgante desde arriba
  const vine = smooth(0.52, 0.86, n.n3 * (1.3 - v * 0.8)) * smooth(0.0, 0.1, Math.abs(n.n1 - 0.5));
  r = lerp(r, 30, vine * 0.75); g = lerp(g, 82, vine * 0.75); bl = lerp(bl, 26, vine * 0.75);
  const dark = smooth(0.58, 0.92, n.n4) * (0.2 + 0.8 * v);
  r *= 1 - dark * 0.4; g *= 1 - dark * 0.36; bl *= 1 - dark * 0.3;
  return [r, g, bl];
});

const wallMetal = () => pixTex((x, y, u, v, n) => {
  const pw = 0.5, ph = 0.5;
  const px = u % pw, py = v % ph;
  const ex = Math.min(px, pw - px), ey = Math.min(py, ph - py);
  const bevel = smooth(0, 0.02, Math.min(ex, ey));
  let r = 74, g = 80, bl = 88;
  const tone = 0.86 + n.n1 * 0.24 + bevel * 0.22 + (n.g - 0.5) * 0.08;
  r *= tone; g *= tone; bl *= tone;
  const seam = 1 - smooth(0.004, 0.014, Math.min(ex, ey));
  r *= 1 - seam * 0.55; g *= 1 - seam * 0.55; bl *= 1 - seam * 0.5;
  const rust = smooth(0.56, 0.86, n.n2 * (0.55 + v * 0.7));
  r = lerp(r, 116, rust * 0.8); g = lerp(g, 62, rust * 0.8); bl = lerp(bl, 34, rust * 0.8);
  r *= 1 - smooth(0.5, 1, n.n3) * 0.22; g *= 1 - smooth(0.5, 1, n.n3) * 0.22; bl *= 1 - smooth(0.5, 1, n.n3) * 0.2;
  return [r, g, bl];
});

const wallConcrete = () => pixTex((x, y, u, v, n) => {
  const b = brickMask(u, v, 0.5, 0.25, 0.010);
  let r = 152, g = 140, bl = 112;
  const tone = 0.84 + b.id * 0.26 + n.n1 * 0.26 + (n.g - 0.5) * 0.10;
  r *= tone; g *= tone; bl *= tone;
  if (b.mortar) { const m = 0.55; r *= m; g *= m; bl *= m * 1.05; }
  r *= b.ao * 0.3 + 0.7; g *= b.ao * 0.3 + 0.7; bl *= b.ao * 0.3 + 0.7;
  const sand = smooth(0.55, 1.0, v) * 0.35;
  r = lerp(r, 186, sand); g = lerp(g, 168, sand); bl = lerp(bl, 124, sand);
  const stain = smooth(0.55, 0.95, n.n4);
  r *= 1 - stain * 0.18; g *= 1 - stain * 0.2; bl *= 1 - stain * 0.22;
  return [r, g, bl];
});

const wallCruel = () => pixTex((x, y, u, v, n) => {
  const gx = u % 0.125, gy = v % 0.125;
  const bar = (gx < 0.055 && gy < 0.055) ? 1 : 0;
  let r = 62, g = 68, bl = 76;
  const tone = 0.85 + n.n1 * 0.3 + (n.g - 0.5) * 0.08;
  r *= tone; g *= tone; bl *= tone;
  if (!bar) { const d = 0.22; r *= d; g *= d; bl *= d * 1.1; }
  else {
    const hi = smooth(0.03, 0.052, Math.min(gx, gy)) * 0.3;
    r *= 1 + hi; g *= 1 + hi; bl *= 1 + hi;
  }
  const rust = smooth(0.62, 0.92, n.n2);
  r = lerp(r, 104, rust * 0.6); g = lerp(g, 52, rust * 0.6); bl = lerp(bl, 30, rust * 0.6);
  return [r, g, bl];
});

const wallDoor = () => pixTex((x, y, u, v) => {
  // rastrillo: barrotes opacos, huecos transparentes
  const col = u % (1 / 7);
  const bar = col < 0.55;
  if (!bar) return [0, 0, 0, 0];
  const cx = (col - 0.27) / 0.27;
  const cyl = 1 - Math.abs(cx) * Math.abs(cx) * 0.8;
  const cross = (v % 0.25) < 0.06 || v < 0.05 || v > 0.94;
  let r = 96, g = 102, bl = 110;
  const t = 0.55 + cyl * 0.7;
  r *= t; g *= t; bl *= t;
  if (cross) { r *= 1.15; g *= 1.12; bl *= 1.08; }
  return [r, g, bl, 255];
});

/* ============================== SUELOS ============================== */

const floorGlade = () => pixTex((x, y, u, v, n) => {
  let r = 74, g = 92, bl = 56;
  const t = 1 + (n.n1 - 0.5) * 0.85 + (n.n2 - 0.5) * 0.35 + (n.g - 0.5) * 0.30;
  r *= t; g *= t; bl *= t;
  const dirt = smooth(0.45, 0.85, n.n2);
  r = lerp(r, 92, dirt * 0.6); g = lerp(g, 78, dirt * 0.6); bl = lerp(bl, 52, dirt * 0.6);
  const stone = smooth(0.78, 0.97, n.n3);
  r = lerp(r, 120, stone * 0.5); g = lerp(g, 118, stone * 0.5); bl = lerp(bl, 108, stone * 0.5);
  return [r, g, bl];
});

const floorStone = () => pixTex((x, y, u, v, n) => {
  const b = brickMask(u, v, 0.25, 0.25, 0.014);
  let r = 84, g = 80, bl = 70;
  const tone = 0.82 + b.id * 0.3 + n.n1 * 0.24 + (n.g - 0.5) * 0.28;
  r *= tone; g *= tone; bl *= tone;
  if (b.mortar) { const m = 0.5; r *= m; g *= m; bl *= m; }
  r *= b.ao * 0.35 + 0.65; g *= b.ao * 0.35 + 0.65; bl *= b.ao * 0.35 + 0.65;
  const grime = smooth(0.5, 0.95, n.n4) * 0.35;
  r *= 1 - grime; g *= 1 - grime; bl *= 1 - grime * 0.9;
  return [r, g, bl];
});

const floorGrate = () => pixTex((x, y, u, v, n) => {
  const gx = u % 0.0625, gy = v % 0.25;
  const bar = gx < 0.7;
  let r = 74, g = 78, bl = 84;
  const t = 0.82 + n.n1 * 0.3 + (n.g - 0.5) * 0.26;
  r *= t; g *= t; bl *= t;
  if (!bar) { const d = 0.18; r *= d; g *= d; bl *= d; }
  else {
    const hi = smooth(0.35, 0.7, gx / 0.7) * 0.25;
    r *= 1 + hi; g *= 1 + hi; bl *= 1 + hi;
  }
  const rust = smooth(0.6, 0.9, n.n2);
  r = lerp(r, 108, rust * 0.55); g = lerp(g, 56, rust * 0.55); bl = lerp(bl, 32, rust * 0.55);
  return [r, g, bl];
});

const floorSand = () => pixTex((x, y, u, v, n) => {
  let r = 178, g = 158, bl = 116;
  const ripple = Math.sin((u * 26 + n.n1 * 5) + Math.sin(v * 18) * 1.6) * 0.5 + 0.5;
  const t = 0.82 + ripple * 0.2 + n.n2 * 0.16 + (n.g - 0.5) * 0.22;
  r *= t; g *= t; bl *= t;
  const pebble = smooth(0.86, 0.99, n.n3);
  r = lerp(r, 128, pebble * 0.7); g = lerp(g, 120, pebble * 0.7); bl = lerp(bl, 104, pebble * 0.7);
  return [r, g, bl];
});

const floorCruel = () => pixTex((x, y, u, v, n) => {
  const b = brickMask(u, v, 0.5, 0.5, 0.012);
  let r = 58, g = 62, bl = 68;
  const tone = 0.84 + b.id * 0.24 + n.n1 * 0.22 + (n.g - 0.5) * 0.2;
  r *= tone; g *= tone; bl *= tone;
  if (b.mortar) { const m = 0.42; r *= m; g *= m; bl *= m; }
  const rust = smooth(0.66, 0.95, n.n2);
  r = lerp(r, 96, rust * 0.5); g = lerp(g, 50, rust * 0.5); bl = lerp(bl, 28, rust * 0.5);
  const drain = smooth(0.02, 0.0, Math.abs(v - 0.5));
  r *= 1 - drain * 0.5; g *= 1 - drain * 0.5; bl *= 1 - drain * 0.45;
  return [r, g, bl];
});

/* ============================== TECHOS ============================== */

function ceilTex(base, tint, kind) {
  return () => pixTex(ceilTexFn(base, tint, kind));
}
function ceilTexFn(base, tint, kind) {
  return ((x, y, u, v, n) => {
    let [r, g, bl] = base;
    const t = 0.75 + n.n1 * 0.42 + (n.g - 0.5) * 0.26;
    r *= t; g *= t; bl *= t;
    if (kind === 'panels') {
      const ex = Math.min(u % 0.5, 0.5 - (u % 0.5)), ey = Math.min(v % 0.5, 0.5 - (v % 0.5));
      const seam = 1 - smooth(0.006, 0.02, Math.min(ex, ey));
      r *= 1 - seam * 0.5; g *= 1 - seam * 0.5; bl *= 1 - seam * 0.45;
      const pipe = smooth(0.02, 0.0, Math.abs((u % 0.25) - 0.125)) * 0.5;
      r *= 1 - pipe * 0.4; g *= 1 - pipe * 0.4; bl *= 1 - pipe * 0.35;
    } else {
      const blot = smooth(0.55, 0.95, n.n2);
      r *= 1 - blot * 0.35; g *= 1 - blot * 0.33; bl *= 1 - blot * 0.3;
    }
    r = lerp(r, tint[0], 0.25); g = lerp(g, tint[1], 0.25); bl = lerp(bl, tint[2], 0.25);
    return [r, g, bl];
  });
}

/* ===================== M4A: BIOMAS NUEVOS (6..9) =====================
   Procedurales de reserva (las fotos de textures/ las sustituyen al cargar)
   y los dos suelos que no tienen foto: el barro del pantano y la hojarasca
   del bosque. 128 px salvo esos dos (se ven de cerca). */
const BIO_TEX = {
  // piedra hinchada de humedad, verdín y marca de agua en la base
  wallSwamp: [128, (x, y, u, v, n) => {
    const b = brickMask(u, v, 0.25, 0.14, 0.016);
    let r = 78, g = 82, bl = 66;
    const t = 0.8 + b.id * 0.3 + n.n1 * 0.22; r *= t; g *= t; bl *= t;
    if (b.mortar) { r *= 0.4; g *= 0.42; bl *= 0.38; }
    const slime = smooth(0.35, 0.7, n.n2 * (0.4 + v * 1.0));
    r = lerp(r, 46, slime * 0.8); g = lerp(g, 74, slime * 0.8); bl = lerp(bl, 34, slime * 0.8);
    const tide = smooth(0.8, 0.9, v) * (0.7 + n.n3 * 0.3);
    r *= 1 - tide * 0.45; g *= 1 - tide * 0.4; bl *= 1 - tide * 0.4;
    return [r, g, bl];
  }],
  // barro mojado con charcos que brillan, ramitas y hojas podridas
  floorMud: [256, (x, y, u, v, n) => {
    let r = 62, g = 54, bl = 40;
    const t = 0.78 + n.n1 * 0.4 + (n.g - 0.5) * 0.16; r *= t; g *= t; bl *= t;
    const wet = smooth(0.55, 0.75, n.n2);
    r = lerp(r, 34, wet * 0.75); g = lerp(g, 36, wet * 0.75); bl = lerp(bl, 30, wet * 0.75);
    const sheen = smooth(0.72, 0.9, n.n2) * smooth(0.4, 0.8, n.n3) * 0.35;
    r = lerp(r, 92, sheen); g = lerp(g, 100, sheen); bl = lerp(bl, 96, sheen);
    const leaf = smooth(0.8, 0.95, n.n4) * (n.g > 0.4 ? 1 : 0.5);
    r = lerp(r, 70, leaf * 0.6); g = lerp(g, 60, leaf * 0.6); bl = lerp(bl, 28, leaf * 0.6);
    const algae = smooth(0.6, 0.85, n.n3) * (1 - wet) * 0.5;
    r = lerp(r, 50, algae); g = lerp(g, 70, algae); bl = lerp(bl, 30, algae);
    return [r, g, bl];
  }],
  // roca viva estratificada
  wallCave: [128, (x, y, u, v, n) => {
    const strata = Math.sin((v * 22 + n.n1 * 4.5) * Math.PI) * 0.5 + 0.5;
    let r = 92, g = 86, bl = 78;
    const t = 0.7 + strata * 0.22 + n.n2 * 0.3 + (n.g - 0.5) * 0.14; r *= t; g *= t; bl *= t;
    const crack = smooth(0.03, 0, Math.abs(n.n3 - 0.5)) * 0.6;
    r *= 1 - crack; g *= 1 - crack; bl *= 1 - crack;
    const min = smooth(0.85, 0.97, n.n4);
    r = lerp(r, 120, min * 0.4); g = lerp(g, 124, min * 0.4); bl = lerp(bl, 130, min * 0.4);
    return [r, g, bl];
  }],
  floorCave: [128, (x, y, u, v, n) => {
    let r = 70, g = 66, bl = 60;
    const t = 0.72 + n.n1 * 0.36 + (n.g - 0.5) * 0.3; r *= t; g *= t; bl *= t;
    const grit = smooth(0.7, 0.95, n.n3);
    r = lerp(r, 110, grit * 0.4); g = lerp(g, 104, grit * 0.4); bl = lerp(bl, 96, grit * 0.4);
    const damp = smooth(0.6, 0.85, n.n2) * 0.4; r *= 1 - damp; g *= 1 - damp; bl *= 1 - damp * 0.9;
    return [r, g, bl];
  }],
  // sillares grandes y regulares, fríos, con hollín
  wallFortress: [128, (x, y, u, v, n) => {
    const b = brickMask(u, v, 0.5, 0.2, 0.01);
    let r = 104, g = 104, bl = 106;
    const t = 0.8 + b.id * 0.22 + n.n1 * 0.2 + (n.g - 0.5) * 0.08; r *= t; g *= t; bl *= t;
    if (b.mortar) { r *= 0.48; g *= 0.48; bl *= 0.5; }
    r *= b.ao * 0.3 + 0.7; g *= b.ao * 0.3 + 0.7; bl *= b.ao * 0.3 + 0.7;
    const soot = smooth(0.5, 0.9, n.n2 * (1.2 - v * 0.6)) * 0.4;
    r *= 1 - soot; g *= 1 - soot; bl *= 1 - soot * 0.95;
    return [r, g, bl];
  }],
  floorFortress: [128, (x, y, u, v, n) => {
    const b = brickMask(u, v, 0.5, 0.25, 0.012);
    let r = 92, g = 90, bl = 88;
    const t = 0.8 + b.id * 0.26 + n.n1 * 0.22 + (n.g - 0.5) * 0.18; r *= t; g *= t; bl *= t;
    if (b.mortar) { r *= 0.45; g *= 0.45; bl *= 0.45; }
    const wear = smooth(0.55, 0.9, n.n4) * 0.2; r *= 1 + wear; g *= 1 + wear; bl *= 1 + wear;
    return [r, g, bl];
  }],
  // piedra casi cubierta de musgo espeso
  wallMossDeep: [128, (x, y, u, v, n) => {
    const b = brickMask(u, v, 0.25, 0.125, 0.014);
    let r = 88, g = 86, bl = 72;
    const t = 0.8 + b.id * 0.3 + n.n1 * 0.2; r *= t; g *= t; bl *= t;
    if (b.mortar) { r *= 0.4; g *= 0.4; bl *= 0.4; }
    const moss = smooth(0.25, 0.6, n.n2 * (0.7 + v * 0.6));
    r = lerp(r, 50, moss * 0.9); g = lerp(g, 104, moss * 0.9); bl = lerp(bl, 38, moss * 0.9);
    return [r, g, bl];
  }],
  // hojarasca, tierra oscura y musgo
  floorForest: [256, (x, y, u, v, n) => {
    let r = 70, g = 58, bl = 38;
    const t = 0.75 + n.n1 * 0.42 + (n.g - 0.5) * 0.3; r *= t; g *= t; bl *= t;
    const moss = smooth(0.55, 0.8, n.n2);
    r = lerp(r, 58, moss * 0.7); g = lerp(g, 86, moss * 0.7); bl = lerp(bl, 36, moss * 0.7);
    const leaf = smooth(0.62, 0.8, n.n3) * (0.6 + n.g * 0.4);
    const hue = n.n4;
    r = lerp(r, 120 + hue * 40, leaf * 0.55); g = lerp(g, 74 + hue * 30, leaf * 0.55); bl = lerp(bl, 34, leaf * 0.55);
    const dark = smooth(0.7, 0.95, 1 - n.n1) * 0.35; r *= 1 - dark; g *= 1 - dark; bl *= 1 - dark;
    return [r, g, bl];
  }],
};
const bioCache = new Map();
/** Textura procedural de los biomas nuevos (se genera la primera vez que se pide). */
export function biomeTexture(name, ceil) {
  const key = ceil ? 'ceil:' + ceil.base.join(',') : name;
  if (bioCache.has(key)) return bioCache.get(key);
  let t = null;
  if (ceil) t = finish(pixTex(ceilTexFn(ceil.base, ceil.tint, 'rough'), 128));
  else if (BIO_TEX[name]) t = finish(pixTex(BIO_TEX[name][1], BIO_TEX[name][0]));
  bioCache.set(key, t);
  return t;
}

/* ============================== SPRITES ============================== */

function drawGriever(ctx, size, ph) {
  const S = size / 128;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(64 * S, 116 * S, 38 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill();

  const legs = [[-26, -8], [-32, 0], [-26, 8], [26, -8], [32, 0], [26, 8]];
  legs.forEach((l, i) => {
    const sw = Math.sin(ph * Math.PI * 2 + i * 1.9) * 7 * S;
    ctx.strokeStyle = '#191c21'; ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64 * S + l[0] * 0.42 * S, 84 * S);
    ctx.quadraticCurveTo(64 * S + l[0] * 0.9 * S, 90 * S + l[1] * 1.3 * S + sw,
      64 * S + l[0] * 1.15 * S, 114 * S + Math.abs(l[1]) * 0.2 * S + sw * 0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,165,185,0.30)'; ctx.lineWidth = 1.6 * S;
    ctx.stroke();
  });

  const g = ctx.createLinearGradient(0, 52 * S, 0, 108 * S);
  g.addColorStop(0, '#6d757f'); g.addColorStop(0.42, '#39404a'); g.addColorStop(1, '#121417');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(64 * S, 84 * S, 38 * S, 26 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(170,185,205,0.30)'; ctx.lineWidth = 2 * S;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(64 * S, 84 * S, 38 * S - i * 9 * S, 26 * S - i * 6 * S, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#24282e';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(64 * S + i * 13 * S, 62 * S);
    ctx.lineTo(64 * S + i * 13 * S + 4 * S, 44 * S + Math.abs(i) * 4 * S);
    ctx.lineTo(64 * S + i * 13 * S + 9 * S, 62 * S);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,210,235,0.35)'; ctx.lineWidth = 2 * S;
  ctx.beginPath(); ctx.ellipse(64 * S, 84 * S, 37 * S, 25 * S, 0, Math.PI * 0.9, Math.PI * 1.9); ctx.stroke();

  ctx.fillStyle = '#1e2229';
  ctx.beginPath(); ctx.ellipse(64 * S, 56 * S, 21 * S, 16 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(160,175,195,0.35)'; ctx.lineWidth = 1.6 * S; ctx.stroke();
  const eg = ctx.createRadialGradient(70 * S, 54 * S, 0, 70 * S, 54 * S, 14 * S);
  eg.addColorStop(0, '#fff3d2'); eg.addColorStop(0.28, '#ff7a22'); eg.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = eg;
  ctx.beginPath(); ctx.arc(70 * S, 54 * S, 14 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a10';
  ctx.beginPath(); ctx.arc(70 * S, 54 * S, 4 * S, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b3037'; ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(52 * S, 70 * S); ctx.lineTo(38 * S, 86 * S);
  ctx.moveTo(76 * S, 70 * S); ctx.lineTo(90 * S, 86 * S);
  ctx.stroke();
  ctx.strokeStyle = '#3b414a'; ctx.lineWidth = 3 * S;
  ctx.beginPath();
  ctx.moveTo(58 * S, 44 * S); ctx.quadraticCurveTo(48 * S, 22 * S, 34 * S, 16 * S);
  ctx.moveTo(70 * S, 44 * S); ctx.quadraticCurveTo(80 * S, 22 * S, 94 * S, 16 * S);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBattery(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(64 * S, 112 * S, 26 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(42 * S, 0, 86 * S, 0);
  g.addColorStop(0, '#14501f'); g.addColorStop(0.35, '#3fd46e'); g.addColorStop(1, '#0e3a17');
  ctx.fillStyle = g;
  roundRect(ctx, 46 * S, 58 * S, 36 * S, 54 * S, 5 * S); ctx.fill();
  ctx.fillStyle = '#c9d2cf'; roundRect(ctx, 55 * S, 46 * S, 18 * S, 13 * S, 3 * S); ctx.fill();
  ctx.fillStyle = '#0b1a10'; ctx.fillRect(46 * S, 82 * S, 36 * S, 7 * S);
  ctx.fillStyle = '#eaffef'; ctx.font = `bold ${22 * S}px monospace`; ctx.fillText('+', 58 * S, 78 * S);
  const eg = ctx.createRadialGradient(64 * S, 52 * S, 0, 64 * S, 52 * S, 26 * S);
  eg.addColorStop(0, 'rgba(130,255,180,0.55)'); eg.addColorStop(1, 'rgba(130,255,180,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 52 * S, 26 * S, 0, Math.PI * 2); ctx.fill();
}

function drawFlare(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = '#c03a2b'; roundRect(ctx, 55 * S, 60 * S, 18 * S, 46 * S, 4 * S); ctx.fill();
  ctx.fillStyle = '#efe8d6'; ctx.fillRect(55 * S, 46 * S, 18 * S, 15 * S);
  ctx.fillStyle = '#ff7a3c'; ctx.fillRect(55 * S, 38 * S, 18 * S, 10 * S);
  ctx.fillStyle = '#7d221a'; ctx.fillRect(55 * S, 92 * S, 18 * S, 6 * S);
  const eg = ctx.createRadialGradient(64 * S, 42 * S, 0, 64 * S, 42 * S, 28 * S);
  eg.addColorStop(0, 'rgba(255,200,130,0.65)'); eg.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 42 * S, 28 * S, 0, Math.PI * 2); ctx.fill();
}

function drawMedkit(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 112 * S, 30 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dfe3dc'; roundRect(ctx, 36 * S, 62 * S, 56 * S, 44 * S, 5 * S); ctx.fill();
  ctx.fillStyle = '#b7bcb6'; roundRect(ctx, 36 * S, 62 * S, 56 * S, 10 * S, 5 * S); ctx.fill();
  ctx.fillStyle = '#8f9591'; roundRect(ctx, 54 * S, 52 * S, 20 * S, 11 * S, 3 * S); ctx.fill();
  ctx.fillStyle = '#c62a22';
  ctx.fillRect(58 * S, 78 * S, 12 * S, 26 * S);
  ctx.fillRect(49 * S, 87 * S, 30 * S, 9 * S);
  const eg = ctx.createRadialGradient(64 * S, 88 * S, 0, 64 * S, 88 * S, 36 * S);
  eg.addColorStop(0, 'rgba(255,120,120,0.3)'); eg.addColorStop(1, 'rgba(255,120,120,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 88 * S, 36 * S, 0, Math.PI * 2); ctx.fill();
}

function drawCode(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = '#2a2f36'; roundRect(ctx, 36 * S, 46 * S, 56 * S, 46 * S, 4 * S); ctx.fill();
  ctx.fillStyle = '#57606c';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(42 * S + i * 9 * S, 92 * S, 5 * S, 10 * S);
    ctx.fillRect(42 * S + i * 9 * S, 36 * S, 5 * S, 10 * S);
  }
  const g = ctx.createLinearGradient(0, 52 * S, 0, 86 * S);
  g.addColorStop(0, '#7df6ff'); g.addColorStop(1, '#0d7f95');
  ctx.fillStyle = g; roundRect(ctx, 44 * S, 54 * S, 40 * S, 30 * S, 3 * S); ctx.fill();
  ctx.fillStyle = '#08252c'; ctx.font = `bold ${11 * S}px monospace`; ctx.fillText('CRUEL', 48 * S, 74 * S);
  const eg = ctx.createRadialGradient(64 * S, 68 * S, 0, 64 * S, 68 * S, 40 * S);
  eg.addColorStop(0, 'rgba(120,245,255,0.5)'); eg.addColorStop(1, 'rgba(120,245,255,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 68 * S, 40 * S, 0, Math.PI * 2); ctx.fill();
}

function drawNote(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 112 * S, 26 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(64 * S, 78 * S);
  ctx.rotate(-0.12);
  const g = ctx.createLinearGradient(-26 * S, -34 * S, 26 * S, 34 * S);
  g.addColorStop(0, '#e8dcb8'); g.addColorStop(1, '#c9b685');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-26 * S, -34 * S); ctx.lineTo(18 * S, -34 * S); ctx.lineTo(26 * S, -26 * S);
  ctx.lineTo(26 * S, 34 * S); ctx.lineTo(-26 * S, 34 * S); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b7a06a';
  ctx.beginPath(); ctx.moveTo(18 * S, -34 * S); ctx.lineTo(26 * S, -26 * S); ctx.lineTo(18 * S, -26 * S); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.55)'; ctx.lineWidth = 1.4 * S;
  for (let i = 0; i < 5; i++) {
    const ly = -18 * S + i * 11 * S;
    ctx.beginPath(); ctx.moveTo(-18 * S, ly); ctx.lineTo(16 * S, ly); ctx.stroke();
  }
  ctx.restore();
  const eg = ctx.createRadialGradient(64 * S, 70 * S, 0, 64 * S, 70 * S, 38 * S);
  eg.addColorStop(0, 'rgba(255,225,150,0.35)'); eg.addColorStop(1, 'rgba(255,225,150,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 70 * S, 38 * S, 0, Math.PI * 2); ctx.fill();
}

function drawBeacon(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  const g = ctx.createLinearGradient(0, 4 * S, 0, 124 * S);
  g.addColorStop(0, 'rgba(120,255,180,0)');
  g.addColorStop(0.5, 'rgba(120,255,180,0.45)');
  g.addColorStop(1, 'rgba(200,255,225,0.95)');
  ctx.fillStyle = g; ctx.fillRect(48 * S, 4 * S, 32 * S, 118 * S);
  ctx.fillStyle = 'rgba(235,255,240,0.95)';
  ctx.beginPath();
  ctx.moveTo(64 * S, 40 * S); ctx.lineTo(78 * S, 62 * S); ctx.lineTo(64 * S, 84 * S); ctx.lineTo(50 * S, 62 * S);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(180,255,210,0.8)'; ctx.lineWidth = 3 * S;
  ctx.beginPath(); ctx.ellipse(64 * S, 116 * S, 30 * S, 8 * S, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawBackpack(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(64 * S, 114 * S, 34 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(34 * S, 0, 94 * S, 0);
  g.addColorStop(0, '#4a3b26'); g.addColorStop(0.45, '#7a6240'); g.addColorStop(1, '#3d311f');
  ctx.fillStyle = g; roundRect(ctx, 36 * S, 40 * S, 56 * S, 72 * S, 12 * S); ctx.fill();
  ctx.fillStyle = '#5c4a30'; roundRect(ctx, 36 * S, 40 * S, 56 * S, 26 * S, 12 * S); ctx.fill();
  ctx.fillStyle = '#6b5638'; roundRect(ctx, 44 * S, 76 * S, 40 * S, 26 * S, 5 * S); ctx.fill();
  ctx.strokeStyle = '#2b2214'; ctx.lineWidth = 4 * S;
  ctx.beginPath(); ctx.moveTo(48 * S, 30 * S); ctx.quadraticCurveTo(64 * S, 18 * S, 80 * S, 30 * S); ctx.stroke();
  ctx.fillStyle = '#c9b48a'; ctx.fillRect(60 * S, 60 * S, 8 * S, 8 * S); ctx.fillRect(60 * S, 84 * S, 8 * S, 6 * S);
}

function drawMachete(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.translate(64 * S, 70 * S); ctx.rotate(-0.55);
  const g = ctx.createLinearGradient(0, -8 * S, 0, 8 * S);
  g.addColorStop(0, '#e9eef2'); g.addColorStop(0.5, '#9aa4ad'); g.addColorStop(1, '#5d666e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-10 * S, -6 * S); ctx.lineTo(44 * S, -9 * S); ctx.quadraticCurveTo(54 * S, -4 * S, 50 * S, 7 * S);
  ctx.lineTo(-10 * S, 6 * S); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a1d12'; roundRect(ctx, -38 * S, -6 * S, 30 * S, 12 * S, 4 * S); ctx.fill();
  ctx.fillStyle = '#6e5438'; ctx.fillRect(-30 * S, -6 * S, 4 * S, 12 * S); ctx.fillRect(-20 * S, -6 * S, 4 * S, 12 * S);
  ctx.restore();
  const eg = ctx.createRadialGradient(64 * S, 64 * S, 0, 64 * S, 64 * S, 50 * S);
  eg.addColorStop(0, 'rgba(255,255,255,0.18)'); eg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(64 * S, 64 * S, 50 * S, 0, Math.PI * 2); ctx.fill();
}

function drawSpear(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 122 * S, 12 * S, 3 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5a36'; ctx.fillRect(61 * S, 26 * S, 6 * S, 96 * S);
  ctx.fillStyle = '#5a4026';
  for (let y = 40; y < 120; y += 14) ctx.fillRect(61 * S, y * S, 6 * S, 2 * S);
  ctx.fillStyle = '#3a2a18'; ctx.fillRect(59 * S, 26 * S, 10 * S, 8 * S);
  const g = ctx.createLinearGradient(54 * S, 0, 74 * S, 0);
  g.addColorStop(0, '#6d7780'); g.addColorStop(0.5, '#e3e9ee'); g.addColorStop(1, '#6d7780');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(64 * S, 2 * S); ctx.lineTo(72 * S, 26 * S); ctx.lineTo(56 * S, 26 * S); ctx.closePath(); ctx.fill();
}

function drawBow(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 122 * S, 22 * S, 4 * S, 0, 0, Math.PI * 2); ctx.fill();
  // palas curvas de madera
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 7 * S;
  ctx.beginPath(); ctx.moveTo(50 * S, 6 * S); ctx.quadraticCurveTo(86 * S, 64 * S, 50 * S, 120 * S); ctx.stroke();
  ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 4 * S;
  ctx.beginPath(); ctx.moveTo(50 * S, 6 * S); ctx.quadraticCurveTo(86 * S, 64 * S, 50 * S, 120 * S); ctx.stroke();
  // empuñadura con cuero
  ctx.fillStyle = '#2e1d10'; ctx.fillRect(64 * S, 54 * S, 9 * S, 20 * S);
  ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 1 * S;
  for (let y = 56; y < 74; y += 3) { ctx.beginPath(); ctx.moveTo(64 * S, y * S); ctx.lineTo(73 * S, (y + 2) * S); ctx.stroke(); }
  // cuerda
  ctx.strokeStyle = '#e6dcc0'; ctx.lineWidth = 1.3 * S;
  ctx.beginPath(); ctx.moveTo(50 * S, 7 * S); ctx.lineTo(50 * S, 119 * S); ctx.stroke();
}

function drawArrows(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 120 * S, 26 * S, 5 * S, 0, 0, Math.PI * 2); ctx.fill();
  // carcaj de cuero
  const g = ctx.createLinearGradient(44 * S, 0, 84 * S, 0);
  g.addColorStop(0, '#3a2414'); g.addColorStop(0.5, '#7a4e2a'); g.addColorStop(1, '#3a2414');
  ctx.fillStyle = g; roundRect(ctx, 46 * S, 52 * S, 36 * S, 66 * S, 6 * S); ctx.fill();
  ctx.fillStyle = '#2a1a0e'; ctx.fillRect(46 * S, 60 * S, 36 * S, 4 * S); ctx.fillRect(46 * S, 100 * S, 36 * S, 4 * S);
  // astas y plumas
  const xs = [52, 60, 68, 76];
  xs.forEach((x, i) => {
    const top = 14 + (i % 2) * 8;
    ctx.fillStyle = '#b08a56'; ctx.fillRect((x - 1) * S, top * S, 2.4 * S, (56 - top) * S);
    ctx.fillStyle = i % 2 ? '#c9c2b0' : '#8a2a1e';
    ctx.beginPath(); ctx.moveTo(x * S, top * S); ctx.lineTo((x - 5) * S, (top + 4) * S); ctx.lineTo((x - 5) * S, (top + 15) * S); ctx.lineTo(x * S, (top + 11) * S); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x * S, top * S); ctx.lineTo((x + 5) * S, (top + 4) * S); ctx.lineTo((x + 5) * S, (top + 15) * S); ctx.lineTo(x * S, (top + 11) * S); ctx.closePath(); ctx.fill();
  });
}

/** v13: piezas (chatarra de Griever y de la Caja): engranajes, placas y tornillos. */
/* v14: objetos de las misiones de los Primeros */
function drawCompassItem(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(64 * S, 118 * S, 40 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(56 * S, 64 * S, 6 * S, 64 * S, 74 * S, 42 * S);
  g.addColorStop(0, '#f4d07a'); g.addColorStop(0.7, '#b07d2c'); g.addColorStop(1, '#5e3e14');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(64 * S, 76 * S, 38 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.arc(64 * S, 76 * S, 29 * S, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4a1c'; ctx.lineWidth = 2 * S;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(64 * S + Math.cos(a) * 22 * S, 76 * S + Math.sin(a) * 22 * S); ctx.lineTo(64 * S + Math.cos(a) * 28 * S, 76 * S + Math.sin(a) * 28 * S); ctx.stroke(); }
  ctx.fillStyle = '#b3261e'; ctx.beginPath(); ctx.moveTo(64 * S, 52 * S); ctx.lineTo(70 * S, 76 * S); ctx.lineTo(58 * S, 76 * S); ctx.fill();
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.moveTo(64 * S, 100 * S); ctx.lineTo(70 * S, 76 * S); ctx.lineTo(58 * S, 76 * S); ctx.fill();
  ctx.fillStyle = '#c99a42'; ctx.fillRect(58 * S, 30 * S, 12 * S, 9 * S);
  ctx.strokeStyle = '#c99a42'; ctx.lineWidth = 4 * S; ctx.beginPath(); ctx.arc(64 * S, 26 * S, 7 * S, 0, Math.PI * 2); ctx.stroke();
}

function drawMoonflower(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  const glow = ctx.createRadialGradient(64 * S, 50 * S, 2 * S, 64 * S, 50 * S, 52 * S);
  glow.addColorStop(0, 'rgba(220,240,255,0.75)'); glow.addColorStop(1, 'rgba(160,200,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 4 * S;
  ctx.beginPath(); ctx.moveTo(64 * S, 124 * S); ctx.quadraticCurveTo(58 * S, 90 * S, 64 * S, 56 * S); ctx.stroke();
  ctx.fillStyle = '#4f8a35';
  ctx.beginPath(); ctx.ellipse(48 * S, 96 * S, 14 * S, 5 * S, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(78 * S, 88 * S, 14 * S, 5 * S, -0.5, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    ctx.fillStyle = k % 2 ? '#f6fbff' : '#e2eefc';
    ctx.beginPath(); ctx.ellipse(64 * S + Math.cos(a) * 14 * S, 50 * S + Math.sin(a) * 14 * S, 13 * S, 7 * S, a, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f2d36b'; ctx.beginPath(); ctx.arc(64 * S, 50 * S, 6 * S, 0, Math.PI * 2); ctx.fill();
}

function drawAlphaPlate(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(64 * S, 120 * S, 44 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(20 * S, 20 * S, 108 * S, 116 * S);
  g.addColorStop(0, '#4a4f55'); g.addColorStop(0.45, '#1b1d20'); g.addColorStop(1, '#0b0c0d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(24 * S, 30 * S); ctx.quadraticCurveTo(64 * S, 8 * S, 104 * S, 30 * S);
  ctx.lineTo(96 * S, 104 * S); ctx.quadraticCurveTo(64 * S, 124 * S, 32 * S, 104 * S); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(180,200,210,0.55)'; ctx.lineWidth = 2 * S;
  ctx.beginPath(); ctx.moveTo(34 * S, 36 * S); ctx.quadraticCurveTo(64 * S, 22 * S, 94 * S, 36 * S); ctx.stroke();
  ctx.strokeStyle = '#7a1a12'; ctx.lineWidth = 3 * S;
  ctx.beginPath(); ctx.moveTo(44 * S, 60 * S); ctx.lineTo(70 * S, 92 * S); ctx.moveTo(78 * S, 50 * S); ctx.lineTo(60 * S, 70 * S); ctx.stroke();
  ctx.fillStyle = '#c9ced2';
  for (const [x, y] of [[40, 44], [88, 44], [44, 96], [84, 96]]) { ctx.beginPath(); ctx.arc(x * S, y * S, 3 * S, 0, Math.PI * 2); ctx.fill(); }
}

/** v15: caja de suministros de CRUEL (equipo de nivel 5). */
function drawCruelCrate(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(64 * S, 118 * S, 46 * S, 8 * S, 0, 0, Math.PI * 2); ctx.fill();
  // tapa en perspectiva + frente
  ctx.fillStyle = '#d9dde0';
  ctx.beginPath(); ctx.moveTo(18 * S, 54 * S); ctx.lineTo(40 * S, 38 * S); ctx.lineTo(110 * S, 38 * S); ctx.lineTo(110 * S, 50 * S); ctx.lineTo(88 * S, 54 * S); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, 54 * S, 0, 114 * S);
  g.addColorStop(0, '#eef0f1'); g.addColorStop(1, '#a9afb4');
  ctx.fillStyle = g; ctx.fillRect(18 * S, 54 * S, 70 * S, 60 * S);
  ctx.fillStyle = '#8d9398';
  ctx.beginPath(); ctx.moveTo(88 * S, 54 * S); ctx.lineTo(110 * S, 50 * S); ctx.lineTo(110 * S, 104 * S); ctx.lineTo(88 * S, 114 * S); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a4046'; ctx.lineWidth = 1.6 * S;
  ctx.strokeRect(18 * S, 54 * S, 70 * S, 60 * S);
  // franja azul y piloto
  ctx.fillStyle = '#3f9fd8'; ctx.fillRect(18 * S, 92 * S, 70 * S, 5 * S);
  ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.arc(80 * S, 64 * S, 3 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b3036'; ctx.font = `bold ${15 * S}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CRUEL', 53 * S, 76 * S);
  ctx.font = `${7 * S}px monospace`; ctx.fillText('VAR. A-7', 53 * S, 106 * S);
}

function drawScrap(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(64 * S, 118 * S, 34 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
  // placa de caparazón
  const g = ctx.createLinearGradient(30 * S, 70 * S, 100 * S, 110 * S);
  g.addColorStop(0, '#4a5240'); g.addColorStop(1, '#1e231b');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(28 * S, 108 * S); ctx.quadraticCurveTo(40 * S, 70 * S, 78 * S, 74 * S); ctx.lineTo(96 * S, 104 * S); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(170,180,130,.35)'; ctx.lineWidth = 1.5 * S; ctx.stroke();
  // engranaje
  const gear = (cx, cy, r, teeth, col) => {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 1.22;
      ctx.lineTo((cx + Math.cos(a) * rr) * S, (cy + Math.sin(a) * rr) * S);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cx * S, cy * S, r * 0.38 * S, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2 * S; ctx.beginPath(); ctx.arc(cx * S, cy * S, r * 0.85 * S, -2.4, -0.9); ctx.stroke();
  };
  gear(56, 76, 18, 9, '#b28a4a');
  gear(84, 92, 11, 7, '#8d8f8a');
  // tornillos
  ctx.fillStyle = '#c9c4b4';
  for (const [x, y] of [[36, 100], [70, 108], [96, 80]]) { ctx.beginPath(); ctx.arc(x * S, y * S, 3.2 * S, 0, Math.PI * 2); ctx.fill(); }
  // brillo de "¡cógeme!"
  ctx.fillStyle = 'rgba(255,215,120,.85)';
  ctx.font = `bold ${22 * S}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('⚙', 64 * S, 40 * S);
}

function drawFood(ctx, s) {
  const S = s / 128;
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(64 * S, 112 * S, 32 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6a3e'; roundRect(ctx, 34 * S, 70 * S, 60 * S, 38 * S, 8 * S); ctx.fill();
  ctx.fillStyle = '#a7834f'; roundRect(ctx, 34 * S, 70 * S, 60 * S, 10 * S, 6 * S); ctx.fill();
  ctx.fillStyle = '#c94f3b'; ctx.beginPath(); ctx.arc(52 * S, 64 * S, 12 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c062'; ctx.beginPath(); ctx.ellipse(76 * S, 62 * S, 13 * S, 9 * S, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f7a2a'; ctx.fillRect(50 * S, 50 * S, 4 * S, 6 * S);
}

function spriteTex(draw, size = 128) {
  const c = cv(size);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  draw(ctx, size);
  return { w: size, h: size, data: new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data.buffer) };
}

/* ============================== BUILD ============================== */

export function buildTextures() {
  const wallDoorTex = detail(wallDoor(), (ctx, w, h) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, h * 0.86, w, h * 0.14); ctx.clip();
    ctx.fillStyle = '#c8a41e'; ctx.fillRect(0, h * 0.86, w, h * 0.14);
    ctx.fillStyle = '#1b1d20';
    for (let i = -20; i < w; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, h); ctx.lineTo(i + 12, h); ctx.lineTo(i + 22, h * 0.86); ctx.lineTo(i + 10, h * 0.86);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });
  const cruelWall = detail(wallCruel(), (ctx, w, h) => {
    ctx.fillStyle = '#8d221a'; ctx.fillRect(0, h * 0.40, w, h * 0.055);
    ctx.fillStyle = 'rgba(220,214,200,0.75)';
    ctx.font = `bold ${Math.round(h * 0.05)}px monospace`;
    ctx.fillText('CRUEL', w * 0.06, h * 0.455);
  });
  const metalWall = detail(wallMetal(), (ctx, w, h) => {
    ctx.fillStyle = 'rgba(190,200,215,0.55)';
    for (let py = 0; py < 2; py++) {
      for (let px = 0; px < 2; px++) {
        for (const [ox, oy] of [[0.08, 0.08], [0.42, 0.08], [0.08, 0.42], [0.42, 0.42]]) {
          ctx.beginPath();
          ctx.arc((px * 0.5 + ox) * w, (py * 0.5 + oy) * h, Math.max(2, w * 0.012), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });

  return {
    walls: [
      finish(wallGlade()), finish(wallMoss()), finish(metalWall),
      finish(wallConcrete()), finish(cruelWall), finish(wallDoorTex),
    ],
    floors: [
      finish(floorGlade()), finish(floorStone()), finish(floorGrate()),
      finish(floorSand()), finish(floorCruel()),
    ],
    ceils: [
      finish(ceilTex([38, 46, 34], [24, 32, 22], 'rough')()),
      finish(ceilTex([34, 33, 30], [20, 20, 18], 'rough')()),
      finish(ceilTex([30, 34, 40], [18, 21, 26], 'panels')()),
      finish(ceilTex([70, 62, 46], [44, 39, 29], 'rough')()),
      finish(ceilTex([24, 27, 32], [13, 15, 18], 'panels')()),
    ],
  };
}

export function buildSprites() {
  return {
    // 256px: los sprites se ven grandes de cerca (Griever de 2.6u de alto)
    griever: [spriteTex((c, s) => drawGriever(c, s, 0), 256), spriteTex((c, s) => drawGriever(c, s, 0.5), 256)],
    battery: spriteTex(drawBattery, 256),
    flare: spriteTex(drawFlare, 256),
    medkit: spriteTex(drawMedkit, 256),
    code: spriteTex(drawCode, 256),
    note: spriteTex(drawNote, 256),
    beacon: spriteTex(drawBeacon, 256),
    backpack: spriteTex(drawBackpack, 256),
    machete: spriteTex(drawMachete, 256),
    spear: spriteTex(drawSpear, 256),
    food: spriteTex(drawFood, 256),
    bow: spriteTex(drawBow, 256),
    arrows: spriteTex(drawArrows, 256),
    scrap: spriteTex(drawScrap, 256),
    compass: spriteTex(drawCompassItem, 256),
    moonflower: spriteTex(drawMoonflower, 256),
    alphaplate: spriteTex(drawAlphaPlate, 256),
    cruelcrate: spriteTex(drawCruelCrate, 256),
  };
}
