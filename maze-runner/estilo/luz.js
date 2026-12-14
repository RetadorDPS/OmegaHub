// Maze Runner · Experiencia estilizada — material del escenario y horneados de luz.
// Todo el escenario comparte un único programa: las piezas se consolidan por tramos
// y se dibujan con una llamada por tramo. La luz se hornea en texturas del mundo:
//   luz   (2 téxeles/m) R cielo visible · G oclusión de contacto · B altura de sombra del sol · A antorchas
//   suelo (4 téxeles/m) R tierra · G hierba · B tablas · A losa
//   vista (2 téxeles/m) 255 visible ahora · 90 explorado · 0 desconocido
import * as T from '../vendor/three.module.js';
import { N, O, index, clamp, MAT } from './mundo.js';

const L2 = 2, // téxeles por metro de luz y vista
  NL = N * L2;
export const SHADOW_OFF = 3,
  SHADOW_SPAN = 14;

function data(w, fmt, channels) {
  const t = new T.DataTexture(new Uint8Array(w * w * channels), w, w, fmt);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const load = (url, repeat = true) =>
  new T.TextureLoader().loadAsync(url).then((t) => {
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = T.NoColorSpace;
    return t;
  });

export async function material(W, quality = 1) {
  const [losa, losaN, sillar, sillarN, hierba, tierra, tablas, tejas] = await Promise.all([
    load('umbria/losa.webp'),
    load('umbria/losa-n.webp'),
    load('umbria/sillar.webp'),
    load('umbria/sillar-n.webp'),
    load('estilo/tex/hierba.webp'),
    load('estilo/tex/tierra.webp'),
    load('estilo/tex/tablas.webp'),
    load('estilo/tex/tejas.webp'),
  ]);
  const luz = data(NL, T.RGBAFormat, 4),
    vista = data(NL, T.RedFormat, 1),
    suelo = data(N * 4, T.RGBAFormat, 4);
  const u = {
    losa: { value: losa },
    losaN: { value: losaN },
    sillar: { value: sillar },
    sillarN: { value: sillarN },
    hierba: { value: hierba },
    tierra: { value: tierra },
    tablas: { value: tablas },
    tejas: { value: tejas },
    luz: { value: luz },
    vista: { value: vista },
    suelo: { value: suelo },
    hero: { value: new T.Vector3() },
    camPos: { value: new T.Vector3() },
    sunDir: { value: new T.Vector3(0.4, 0.8, 0.3).normalize() },
    sunCol: { value: new T.Color(1, 0.9, 0.75) },
    skyCol: { value: new T.Color(0.55, 0.62, 0.72) },
    gndCol: { value: new T.Color(0.32, 0.27, 0.2) },
    fogCol: { value: new T.Color(0.55, 0.58, 0.6) },
    fogNear: { value: 22 },
    fogFar: { value: 60 },
    torch: { value: new T.Vector3(0, -50, 0) },
    lampPos: { value: new T.Vector3() },
    lamp: { value: 0 },
    time: { value: 0 },
    flick: { value: 1 },
    night: { value: 0 },
    cutOn: { value: 0 },
    cutRad: { value: 1.2 },
    roofBox: { value: new T.Vector4(1, 1, 0, 0) },
    wind: { value: 1 },
    detail: { value: quality },
  };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: /* glsl */ `
attribute vec3 ink; attribute float kind; attribute vec2 shift;
uniform float time, wind;
varying vec3 vP, vC, vN; varying vec2 vS; varying float vK;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vK = kind; vC = ink * 1.6; vS = shift;
  // Follaje: vaivén con el viento, ponderado por la altura sobre su base (shift.x).
  if (kind > 7.5) {
    float s = shift.x * wind;
    w.x += s * (.06 * sin(time * 1.7 + w.x * .6 + w.z * .4) + .03 * sin(time * 3.1 + w.z));
    w.z += s * (.05 * cos(time * 1.3 + w.x * .5) );
    vS = vec2(0.);
  }
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D losa, losaN, sillar, sillarN, hierba, tierra, tablas, tejas, luz, vista, suelo;
uniform vec3 hero, camPos, sunDir, sunCol, skyCol, gndCol, fogCol, torch, lampPos;
uniform float time, flick, night, cutOn, cutRad, fogNear, fogFar, lamp, detail;
uniform vec4 roofBox;
varying vec3 vP, vC, vN; varying vec2 vS; varying float vK;
const float WS = ${N}.0, WO = ${O}.0;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 Nn = normalize(vN);
  // Caras de dos lados: la normal siempre mira hacia quien la ve.
  if (dot(Nn, camPos - vP) < 0.) Nn = -Nn;
  vec2 wuv = (vP.xz + WO) / WS;
  // Tejado de la casa en la que está el viajero: se aparta para ver el interior.
  if (vK > 4.5 && vK < 5.5 && vP.x > roofBox.x && vP.x < roofBox.z && vP.z > roofBox.y && vP.z < roofBox.w) discard;
  // Transparencia localizada sólo cuando un muro tapa al viajero.
  if (cutOn > .01 && vK > .5 && vP.y > hero.y + .35) {
    vec3 a = camPos, b = hero + vec3(0., .95, 0.), ab = b - a;
    float t = clamp(dot(vP - a, ab) / dot(ab, ab), 0., 1.);
    float r = length(vP - (a + ab * t));
    float rad = cutRad * cutOn * smoothstep(.0, .35, t) * (1. - smoothstep(.9, 1., t));
    if (r < rad) {
      float k = r / max(rad, .001);
      vec2 f = floor(gl_FragCoord.xy);
      float bayer = fract(f.x * .5 + f.y * .25 + .125 * mod(f.x + f.y, 2.));
      if (k < .62 || bayer > (k - .62) / .38) discard;
    }
  }
  // Los muros y las piezas miran la luz del suelo que tienen delante (shift); el suelo usa shift para la humedad.
  vec2 off = vK < .5 ? vec2(0.) : vS;
  vec4 L = texture2D(luz, (vP.xz + off + WO) / WS);
  float seen = texture2D(vista, (vP.xz + off + WO) / WS).r;
  vec3 base = vC;
  float ao = 1., gloss = 0.;
  bool emissive = false;
  if (vK < .5) {
    // Suelo: tierra, hierba, tablas y losa mezcladas por máscara y alturas de grano.
    vec4 M = texture2D(suelo, wuv);
    vec2 uv = vec2(vP.x, -vP.z);
    vec3 stone = texture2D(losa, uv / 5.25).rgb;
    vec3 grass = texture2D(hierba, uv / 3.4).rgb;
    vec3 dirt = texture2D(tierra, uv / 2.7).rgb;
    vec3 wood = texture2D(tablas, uv / 2.4).rgb;
    float n1 = texture2D(tierra, uv * .061).g, n2 = texture2D(hierba, uv * .043).r;
    // Borde irregular: ruido medio y fino que muerde la máscara (no sigue la rejilla).
    float e1 = texture2D(hierba, uv * .23).g - .37, e2 = texture2D(tierra, uv * .71).r - .38;
    vec4 w = M + vec4(n1 - .45 + e2 * .8, n2 - .35 + e1 * 1.4, 0., .5 - n1 - e2 * .6) * vec4(.9, .9, 0., .7) * (1. - M.b);
    w.a += stone.r * .35 * M.a; w.g += grass.g * .4 * M.g; w.r += dirt.r * .3 * M.r;
    float top = max(max(w.r, w.g), max(w.b, w.a));
    w = max(w - (top - .16), 0.); w /= (w.r + w.g + w.b + w.a + 1e-4);
    base *= dirt * w.r + grass * w.g + wood * w.b + stone * w.a;
    vec3 bump = texture2D(losaN, uv / 5.25).rgb * 2. - 1.;
    Nn = normalize(Nn + vec3(bump.x, 0., -bump.y) * 1.2 * w.a + vec3(n1 - .5, 0., n2 - .5) * .35 * (w.r + w.g));
    float wet = clamp(vS.x, 0., 1.);
    base = mix(base, base * vec3(.62, .78, .66), wet * .6);
    gloss = wet * .35 + w.a * .06;
  } else if (vK < 1.5) {
    // Sillería. Las caras horizontales son albardillas de losa.
    bool topf = abs(Nn.y) > .68, east = abs(Nn.x) > abs(Nn.z);
    vec2 uv = topf ? vec2(vP.x, -vP.z) / 4.6 : vec2(east ? vP.z : vP.x, vP.y) / 4.83;
    vec3 c = topf ? texture2D(losa, uv).rgb : texture2D(sillar, uv).rgb;
    vec3 bump = (topf ? texture2D(losaN, uv).rgb : texture2D(sillarN, uv).rgb) * 2. - 1.;
    vec3 tg = topf ? vec3(bump.x, 0., -bump.y) : east ? vec3(0., bump.y, bump.x) : vec3(bump.x, bump.y, 0.);
    Nn = normalize(Nn + tg * 1.35);
    float mossy = clamp((1. - L.r) * .6 + (topf ? .55 : 0.), 0., 1.) * smoothstep(.45, .75, texture2D(sillar, uv * .37).g);
    base *= mix(c, vec3(.27, .36, .16) * (.5 + c.g), mossy * .55 * clamp(vC.g * .8, 0., 1.));
    if (topf && vC.g > vC.r * 1.02) {
      // Remate interior del muro: tierra, hierba y musgo, no enlosado (no se confunde con el paso).
      vec2 u2 = vec2(vP.x, -vP.z);
      vec3 gr = texture2D(hierba, u2 / 3.4).rgb, di = texture2D(tierra, u2 / 2.7).rgb;
      float m = smoothstep(.35, .65, texture2D(tierra, u2 * .09).g + texture2D(hierba, u2 * .31).r * .6 - .25);
      base = vC * mix(di * .85, gr * 1.05, m) * 1.1;
    }
    // Los remates altos quedan algo más oscuros que el suelo: se lee la profundidad desde arriba.
    if (topf) base *= mix(1., .7, smoothstep(2., 4.5, vP.y - hero.y));
  } else if (vK < 2.5) {
    // Madera aserrada: tablas siguiendo la dirección de la cara.
    bool topf = abs(Nn.y) > .6, east = abs(Nn.x) > abs(Nn.z);
    vec2 uv = topf ? vec2(vP.x, vP.z) : vec2(east ? vP.z : vP.x, vP.y);
    base *= texture2D(tablas, uv / 2.2).rgb * 1.55;
  } else if (vK < 3.5) {
    // Orgánico y pintado: variación suave para que no parezca plástico.
    // (sin textura: la tinta es el albedo; se escala para igualar a las piezas texturizadas)
    float g = texture2D(tierra, vP.xz * .37 + vP.y * .21).g;
    base *= (.82 + .36 * g) * .52;
  } else if (vK < 4.5) {
    emissive = true;
  } else if (vK < 5.5) {
    vec2 uv = abs(Nn.x) > abs(Nn.z) ? vec2(vP.z, vP.y * 1.4 + vP.x * .3) : vec2(vP.x, vP.y * 1.4 + vP.z * .3);
    base *= texture2D(tejas, uv / 2.6).rgb * 1.7;
  } else if (vK < 6.5) {
    // Agua somera: fondo, reflejo del cielo y ondas.
    float rip = sin(vP.x * 3.1 + time * 1.6) * sin(vP.z * 2.7 - time * 1.2) + .5 * sin((vP.x + vP.z) * 5.3 + time * 2.4);
    vec3 v = normalize(camPos - vP);
    float fres = .25 + .6 * pow(1. - max(v.y, 0.), 3.);
    base = mix(vec3(.05, .12, .11) * (1. + .15 * rip), skyCol * 1.05 + vec3(.04) * rip, fres);
    gloss = .9;
  } else if (vK < 7.5) {
    // Corteza: tablas estiradas y oscurecidas.
    vec2 uv = vec2(atan(Nn.x, Nn.z) * .6, vP.y * .35);
    base *= texture2D(tablas, uv).rgb * 1.2 + .12;
  } else {
    // Hojas: grano de follaje en el espacio del mundo y oscurecimiento hacia el interior de la copa.
    float g = texture2D(hierba, vP.xz * .45 + vP.y * .3).g;
    float g2 = texture2D(hierba, vP.zy * .7).r;
    base *= (.55 + .7 * g) * (.8 + .4 * g2);
  }
  if (emissive) {
    float pulse = .9 + .1 * sin(time * 2.3 + vP.x * 3. + vP.z);
    vec3 rgb = base * pulse;
    float fd = smoothstep(fogNear, fogFar * 1.3, distance(vP, camPos));
    gl_FragColor = vec4(mix(rgb, fogCol, fd * .6), 1.);
    return;
  }
  // Iluminación: cielo, sol con sombra horneada, antorchas y farol.
  float open = L.r, contact = .45 + .55 * L.g;
  float shadowH = L.b * ${SHADOW_SPAN}.0 - ${SHADOW_OFF}.0;
  float sunVis = smoothstep(shadowH - .18, shadowH + .22, vP.y + .02);
  float diffuse = max(dot(Nn, sunDir), 0.);
  if (vK > 7.5) diffuse = .18 + .62 * max(dot(Nn, sunDir), 0.) + .2 * max(-dot(Nn, sunDir), 0.);
  vec3 hemi = mix(gndCol, skyCol, Nn.y * .5 + .5) * (.32 + .68 * open) * contact;
  vec3 sun = sunCol * diffuse * sunVis * (.55 + .45 * open);
  vec3 dt = torch - vP;
  float near = 1. / (1. + .28 * dot(dt, dt));
  float glow = (L.a * .75 + near * .9) * flick;
  vec3 fire = vec3(1., .58, .26) * glow * (.45 + .65 * max(dot(Nn, normalize(dt)), 0.)) * (1. + night * .6);
  vec3 dl = lampPos - vP;
  vec3 lantern = vec3(1., .8, .52) * lamp / (1. + .22 * dot(dl, dl)) * (.4 + .6 * max(dot(Nn, normalize(dl)), 0.));
  vec3 rgb = base * (hemi + sun + fire + lantern) * ao;
  if (gloss > 0.) {
    vec3 v = normalize(camPos - vP), h = normalize(v + sunDir);
    rgb += sunCol * pow(max(dot(Nn, h), 0.), 40.) * gloss * sunVis * .6;
  }
  // Lo que el viajero no ve queda en penumbra; lo desconocido, casi negro.
  float vis = seen > .6 ? 1. : seen > .2 ? mix(.33, 1., (seen - .2) / .4) : mix(.1, .33, seen / .2);
  rgb *= vis;
  float fd = smoothstep(fogNear, fogFar, distance(vP, camPos));
  rgb = mix(rgb, fogCol, fd);
  gl_FragColor = vec4(rgb, 1.);
}`,
  });
  mat.extensions = { derivatives: false };

  // ─────────────── horneados ───────────────
  const occ = new Float32Array(NL * NL); // altura de los obstáculos (m) por téxel
  const isFloor = new Uint8Array(NL * NL);
  function rasterOccluders() {
    for (let j = 0; j < NL; j++)
      for (let i = 0; i < NL; i++) {
        const x = (i + 0.5) / L2 - O,
          z = (j + 0.5) / L2 - O,
          c = index(x, z),
          k = j * NL + i;
        isFloor[k] = W.floor[c] ? 1 : 0;
        occ[k] = W.floor[c] ? W.ground(x, z) : W.top[c];
      }
    for (const c of W.colliders) {
      if (c.y1 - c.y0 < 0.4) continue;
      for (let j = Math.floor((c.z0 + O) * L2); j < (c.z1 + O) * L2; j++)
        for (let i = Math.floor((c.x0 + O) * L2); i < (c.x1 + O) * L2; i++) {
          const k = j * NL + i;
          if (k >= 0 && k < NL * NL) occ[k] = Math.max(occ[k], c.y1);
        }
    }
    // Copas de los árboles y tejados.
    for (const p of W.props) {
      if (p.k === 'arbol') {
        const r = 2.4 + (p.h - 6) * 0.25;
        for (let j = Math.floor((p.z - r + O) * L2); j <= (p.z + r + O) * L2; j++)
          for (let i = Math.floor((p.x - r + O) * L2); i <= (p.x + r + O) * L2; i++) {
            const x = (i + 0.5) / L2 - O,
              z = (j + 0.5) / L2 - O,
              d = Math.hypot(x - p.x, z - p.z);
            if (d > r) continue;
            const k = j * NL + i;
            if (k >= 0 && k < NL * NL) occ[k] = Math.max(occ[k], p.y + p.h * (0.95 - 0.25 * (d / r) ** 2));
          }
      } else if (p.k === 'casa' || p.k === 'torre') {
        const hw = (p.w ?? 5) / 2 + 0.4,
          hd = (p.d ?? 5) / 2 + 0.4;
        for (let j = Math.floor((p.z - hd + O) * L2); j < (p.z + hd + O) * L2; j++)
          for (let i = Math.floor((p.x - hw + O) * L2); i < (p.x + hw + O) * L2; i++) {
            const k = j * NL + i;
            if (k >= 0 && k < NL * NL) occ[k] = Math.max(occ[k], p.y + (p.k === 'torre' ? p.h : p.h + 1.6));
          }
      }
    }
  }
  rasterOccluders();
  const lz = luz.image.data;
  // Cielo visible y oclusión de contacto: una vez al cargar.
  function bakeSky() {
    const dirs = 12;
    for (let j = 0; j < NL; j++)
      for (let i = 0; i < NL; i++) {
        const k = j * NL + i;
        // Muros: se hornea igual, porque sus caras toman la luz del pasillo de delante.
        const h0 = isFloor[k] ? occ[k] : occ[k];
        let open = 0;
        for (let d = 0; d < dirs; d++) {
          const a = (d / dirs) * Math.PI * 2,
            ca = Math.cos(a),
            sa = Math.sin(a);
          let best = 0;
          for (let s = 1; s <= 16; s++) {
            const ii = Math.round(i + ca * s * 1.2),
              jj = Math.round(j + sa * s * 1.2);
            if (ii < 0 || jj < 0 || ii >= NL || jj >= NL) break;
            const e = (occ[jj * NL + ii] - h0 - 0.4) / ((s * 1.2) / L2);
            if (e > best) best = e;
          }
          open += 1 - Math.min(1, best / Math.sqrt(1 + best * best) * 1.05);
        }
        lz[k * 4] = clamp(open / dirs) * 255;
        // Contacto: distancia al muro más próximo.
        let near = 9;
        for (let dj = -3; dj <= 3; dj++)
          for (let di = -3; di <= 3; di++) {
            const kk = (j + dj) * NL + i + di;
            if (kk < 0 || kk >= NL * NL) continue;
            if (occ[kk] > occ[k] + 0.6) near = Math.min(near, Math.hypot(di, dj) / L2);
          }
        lz[k * 4 + 1] = clamp(0.2 + 0.8 * Math.min(1, near / 1.3)) * 255;
      }
  }
  function lineFree(x0, z0, x1, z1) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3);
    for (let s = 1; s < n; s++) {
      const x = x0 + ((x1 - x0) * s) / n,
        z = z0 + ((z1 - z0) * s) / n;
      if (!W.floor[index(x, z)]) return false;
    }
    return true;
  }
  function bakeTorches() {
    const acc = new Float32Array(NL * NL);
    for (const l of W.lights) {
      const R = l.kind === 'hogata' ? 9 : l.kind === 'vela' ? 3.5 : l.kind === 'cristal' ? 4.5 : 6.5,
        power = l.kind === 'hogata' ? 1.4 : l.kind === 'vela' ? 0.55 : l.kind === 'cristal' ? 0.45 : 1;
      for (let j = Math.floor((l.z - R + O) * L2); j <= (l.z + R + O) * L2; j++)
        for (let i = Math.floor((l.x - R + O) * L2); i <= (l.x + R + O) * L2; i++) {
          if (i < 0 || j < 0 || i >= NL || j >= NL) continue;
          const x = (i + 0.5) / L2 - O,
            z = (j + 0.5) / L2 - O,
            d2 = (x - l.x) ** 2 + (z - l.z) ** 2;
          if (d2 > R * R) continue;
          const k = j * NL + i;
          const fx = isFloor[k] ? x : x + Math.sign(l.x - x) * 0.4,
            fz = isFloor[k] ? z : z + Math.sign(l.z - z) * 0.4;
          if (!lineFree(l.x - (l.dx || 0) * 0.3, l.z - (l.dz || 0) * 0.3, fx, fz)) continue;
          acc[k] += power * (1 / (1 + 0.22 * d2) - 1 / (1 + 0.22 * R * R));
        }
    }
    for (let k = 0; k < NL * NL; k++) lz[k * 4 + 3] = clamp(acc[k] * 0.95) * 255;
  }
  // Sombra del sol: altura por debajo de la cual cada téxel queda a la sombra.
  let shadowJob = null;
  function shadowRows(sun, j0, j1) {
    const len = Math.hypot(sun.x, sun.z) || 1e-6,
      dx = sun.x / len,
      dz = sun.z / len,
      tanE = sun.y / len;
    for (let j = j0; j < j1; j++)
      for (let i = 0; i < NL; i++) {
        const k = j * NL + i;
        let h = -SHADOW_OFF;
        for (let s = 1.5; s <= 30; s += 1) {
          const ii = Math.round(i + dx * s),
            jj = Math.round(j + dz * s);
          if (ii < 0 || jj < 0 || ii >= NL || jj >= NL) break;
          const c = occ[jj * NL + ii] - (s / L2) * tanE;
          if (c > h) h = c;
        }
        lz[k * 4 + 2] = clamp((h + SHADOW_OFF) / SHADOW_SPAN) * 255;
      }
  }
  function shadows(sun, now = false) {
    if (now) {
      shadowRows(sun, 0, NL);
      luz.needsUpdate = true;
      shadowJob = null;
      return;
    }
    shadowJob = { sun: sun.clone(), j: 0 };
  }
  function stepShadows(rows = 40) {
    if (!shadowJob) return false;
    const j1 = Math.min(NL, shadowJob.j + rows);
    shadowRows(shadowJob.sun, shadowJob.j, j1);
    shadowJob.j = j1;
    if (j1 >= NL) {
      shadowJob = null;
      luz.needsUpdate = true;
    }
    return true;
  }
  // Máscara de materiales del suelo con bordes irregulares.
  function bakeGround() {
    const M = N * 4,
      d = suelo.image.data,
      acc = new Float32Array(M * M * 4);
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const c = Math.floor(j / 4) * N + Math.floor(i / 4),
          m = W.mat[c],
          k = (j * M + i) * 4;
        const w = [0, 0, 0, 0];
        if (!W.floor[c]) w[3] = 1;
        else if (m === MAT.tierra) w[0] = 1;
        else if (m === MAT.hierba) w[1] = 1;
        else if (m === MAT.tablas) w[2] = 1;
        else if (m === MAT.grava) {
          w[0] = 0.62;
          w[3] = 0.38;
        } else w[3] = 1;
        for (let q = 0; q < 4; q++) acc[k + q] = w[q];
      }
    // Difusión corta: transiciones de un metro, más anchas entre hierba y tierra.
    const tmp = new Float32Array(acc.length);
    for (let pass = 0; pass < 6; pass++) {
      for (let j = 0; j < M; j++)
        for (let i = 0; i < M; i++) {
          const k = (j * M + i) * 4,
            c = Math.floor(j / 4) * N + Math.floor(i / 4);
          for (let q = 0; q < 4; q++) {
            if (q === 2 || W.mat[c] === MAT.tablas) {
              tmp[k + q] = acc[k + q];
              continue;
            }
            let s = 0,
              n = 0;
            for (const [a, b] of [
              [0, 0],
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const ii = i + a,
                jj = j + b;
              if (ii < 0 || jj < 0 || ii >= M || jj >= M) continue;
              s += acc[(jj * M + ii) * 4 + q];
              n++;
            }
            tmp[k + q] = s / n;
          }
        }
      acc.set(tmp);
    }
    for (let k = 0; k < acc.length; k++) d[k] = clamp(acc[k]) * 255;
    suelo.needsUpdate = true;
  }
  // Vista: celdas visibles desde el viajero (rayos sobre la rejilla) y memoria de lo explorado.
  const explored = new Uint8Array(N * N),
    vd = vista.image.data;
  let lastKey = '',
    window0 = null;
  // La roca y los remates de los muros siempre se leen (150); el suelo empieza desconocido (0).
  for (let k = 0; k < NL * NL; k++) vd[k] = isFloor[k] ? 0 : 150;
  function passable(x, z) {
    const c = index(x, z);
    return W.floor[c] && !W.blocked(c);
  }
  function reveal(p, range) {
    const key = Math.round(p.x * 2) + ',' + Math.round(p.z * 2) + ',' + W.doorKey() + ',' + range;
    if (key === lastKey) return false;
    lastKey = key;
    // Lo que era visible pasa a explorado.
    if (window0) {
      const [a, b, c, d] = window0;
      for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (vd[j * NL + i] === 255) vd[j * NL + i] = 90;
    }
    const i0 = Math.max(0, Math.floor((p.x - range + O) * L2)),
      i1 = Math.min(NL - 1, Math.ceil((p.x + range + O) * L2)),
      j0 = Math.max(0, Math.floor((p.z - range + O) * L2)),
      j1 = Math.min(NL - 1, Math.ceil((p.z + range + O) * L2));
    window0 = [i0, j0, i1, j1];
    const r2 = range * range;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) / L2 - O,
          z = (j + 0.5) / L2 - O;
        if ((x - p.x) ** 2 + (z - p.z) ** 2 > r2) continue;
        const c = index(x, z);
        if (!W.floor[c]) continue;
        // Rayo con paso de 0,35 m: se detiene en el primer muro o puerta cerrada.
        const dx = x - p.x,
          dz = z - p.z,
          n = Math.ceil(Math.hypot(dx, dz) / 0.35);
        let ok = true;
        // (una puerta cerrada se ve: el rayo se para en ella, no antes)
        for (let s = 1; s < n; s++) {
          const sx = p.x + (dx * s) / n,
            sz = p.z + (dz * s) / n;
          if (!passable(sx, sz) && !(W.floor[index(sx, sz)] && index(sx, sz) === c)) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        vd[j * NL + i] = 255;
        explored[c] = 1;
      }
    vista.needsUpdate = true;
    return true;
  }
  function restoreExplored(bits) {
    for (let c = 0; c < N * N; c++)
      if (bits[c]) {
        explored[c] = 1;
        const x = c % N,
          z = Math.floor(c / N);
        for (let a = 0; a < L2; a++) for (let b = 0; b < L2; b++) vd[(z * L2 + b) * NL + x * L2 + a] = 90;
      }
    vista.needsUpdate = true;
    lastKey = '';
  }
  return {
    mat,
    u,
    luz,
    vista,
    suelo,
    explored,
    reveal,
    restoreExplored,
    bakeSky,
    bakeTorches,
    bakeGround,
    shadows,
    stepShadows,
    rasterOccluders,
    occ,
  };
}
