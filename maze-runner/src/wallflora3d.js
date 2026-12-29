/* =============================================================
   Maze Runner — Vida al pie de los muros (v18)

   Helechos, matas, tréboles, hierba, setas, rocas y guijarros del
   "Stylized Nature MegaKit" de Quaternius (CC0, models/foliage.glb, ver
   tools/make-foliage.mjs) a lo largo de la base de los muros del
   Laberinto, distintos en cada sector: el Clásico, húmedo y verde; el
   Industrial, piedra suelta; las Ruinas, hierba seca y setas; CRUEL,
   casi nada.

   Rendimiento:
   - Carga por zonas: el mapa se divide en bloques de 32×32 celdas y sólo
     existen los bloques cercanos a la cámara (se crean de uno en uno, un
     bloque por fotograma, y se liberan al alejarse).
   - Cada tipo de pieza es una malla instanciada por bloque (una llamada
     de dibujo por tipo), con descarte por cámara.
   - Las hojas se mecen con el viento en el sombreador (sin coste de CPU).
   - La densidad depende de la calidad gráfica elegida.
   - Colocación determinista (misma semilla → mismas plantas), y se
     rehace sola cuando los muros cambian de sitio.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { mulberry32 } from './rng.js';
import { T, BIOME } from './world.js';

const LIB = { ready: false, pieces: null };
let promise = null;
// Los tallos cercanos ceden hacia el suelo al cruzar el eje óptico.
// Se modifica sólo la parte vegetal, nunca las paredes o sus colisiones.
const eye05 = { value: new THREE.Vector2() };
export const windUniform = { value: 0 };

/** Altura objetivo [min, max] de cada pieza (m) y si es planta (viento). */
const PIECE = {
  Fern_1: [0.55, 1.0, true], Plant_1: [0.35, 0.6, true], Plant_7: [0.3, 0.55, true],
  Grass_Common_Short: [0.22, 0.42, true], Grass_Wispy_Short: [0.3, 0.55, true], Clover_1: [0.1, 0.18, true],
  Rock_Medium_1: [0.35, 0.8, false], Rock_Medium_2: [0.3, 0.7, false], Rock_Medium_3: [0.4, 0.9, false],
  Pebble_Round_1: [0.08, 0.16, false], Pebble_Round_3: [0.08, 0.16, false], Mushroom_Common: [0.14, 0.26, true],
};
/** Qué crece en cada sector: [pieza, peso]. */
const MIX = {
  [BIOME.A]: [['Fern_1', 5], ['Plant_1', 2], ['Plant_7', 2], ['Grass_Common_Short', 4], ['Clover_1', 2], ['Rock_Medium_1', 1], ['Pebble_Round_1', 1]],
  [BIOME.B]: [['Rock_Medium_2', 3], ['Rock_Medium_3', 1], ['Pebble_Round_1', 3], ['Pebble_Round_3', 3], ['Grass_Common_Short', 1]],
  [BIOME.C]: [['Grass_Wispy_Short', 4], ['Rock_Medium_1', 2], ['Pebble_Round_3', 2], ['Mushroom_Common', 1], ['Plant_7', 1], ['Fern_1', 1]],
  [BIOME.CRUEL]: [['Pebble_Round_1', 2], ['Rock_Medium_2', 1]],
  // M3: Ruinas verdes (Jardín Ahogado, Arcos Rotos): helechos y hierba alta sobre la piedra
  [BIOME.GREEN]: [['Fern_1', 6], ['Plant_1', 3], ['Grass_Wispy_Short', 4], ['Clover_1', 3], ['Mushroom_Common', 1], ['Rock_Medium_1', 1]],
};
// M4A: pantano (6), cavernas (7), fortaleza (8) y bosque profundo (9)
MIX[6] = [['Grass_Wispy_Short', 6], ['Plant_1', 3], ['Fern_1', 2], ['Mushroom_Common', 2], ['Clover_1', 1]];
MIX[7] = [['Pebble_Round_1', 4], ['Pebble_Round_3', 3], ['Rock_Medium_2', 2], ['Rock_Medium_3', 1], ['Mushroom_Common', 1]];
MIX[8] = [['Pebble_Round_1', 3], ['Rock_Medium_2', 1], ['Pebble_Round_3', 2], ['Grass_Common_Short', 1]];
MIX[9] = [['Fern_1', 7], ['Plant_1', 3], ['Plant_7', 3], ['Clover_1', 3], ['Grass_Wispy_Short', 3], ['Mushroom_Common', 2]];
const DENSITY = { [BIOME.A]: 0.55, [BIOME.B]: 0.3, [BIOME.C]: 0.45, [BIOME.CRUEL]: 0.12, [BIOME.GREEN]: 0.75, 6: 0.7, 7: 0.35, 8: 0.16, 9: 0.9 };
// tinte por sector: verdes apagados y húmedos (nada de colores de juguete)
const TINT = { [BIOME.A]: 0x9cab84, [BIOME.B]: 0x8f948e, [BIOME.C]: 0xb8ad86, [BIOME.CRUEL]: 0x8a9096, [BIOME.GREEN]: 0x8fae7a, 6: 0x7f8c62, 7: 0x8a8478, 8: 0x8e8e8a, 9: 0x86a870 };
const CH = 32;            // celdas por bloque
const RANGE = 60;         // distancia (u) a la que existen los bloques
// LOD: lo pequeño (hierba, trébol, guijarros, setas) sólo se dibuja cerca;
// a lo lejos quedan helechos, plantas y rocas (lo que se distingue)
const DETAIL = 26;
// M4A (perfil «bajo», floraLite): las piezas pequeñas más caras se cambian por otras ligeras
// (seta 844 triángulos, hierba rizada 440, trébol 353 → hierba corta 149, planta 48)
const LITE = { Mushroom_Common: 'Plant_7', Grass_Wispy_Short: 'Grass_Common_Short', Clover_1: 'Grass_Common_Short' };
const SMALL = new Set(['Grass_Common_Short', 'Grass_Wispy_Short', 'Clover_1', 'Pebble_Round_1', 'Pebble_Round_3', 'Mushroom_Common']);

export function loadWallFlora() {
  if (promise) return promise;
  promise = (async () => {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/foliage.glb');
    const pieces = {};
    const mats = new Map();
    for (const node of g.scene.children) {
      const info = PIECE[node.name];
      if (!info) continue;
      node.updateMatrixWorld(true);
      const parts = [];
      const box = new THREE.Box3().setFromObject(node);
      node.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        // la base de la pieza en y=0
        geo.translate(0, -box.min.y, 0);
        const src = o.material;
        const key = src.name + (info[2] ? ':p' : ':r');
        if (!mats.has(key)) {
          const leafy = info[2];
          const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: 0xffffff, alphaTest: src.map && leafy ? 0.45 : 0,
            side: leafy ? THREE.DoubleSide : THREE.FrontSide });
          if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
          if (leafy) {
            m.onBeforeCompile = (sh) => {
              sh.uniforms.uWind = windUniform; sh.uniforms.eye05 = eye05;
              sh.vertexShader = 'uniform vec2 eye05; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
              #ifdef USE_INSTANCING
                vec3 ip = instanceMatrix[3].xyz;
                float nearEye = smoothstep(0.84, 2.85, distance(ip.xz, eye05));
                transformed.y *= 0.045 + 0.955 * nearEye;
                transformed.xz *= 0.45 + 0.55 * nearEye;
                float hh = max(0.0, position.y);
                float sway = sin(uWind * 1.6 + ip.x * 0.7 + ip.z * 0.53) + 0.5 * sin(uWind * 3.1 + ip.z * 1.3);
                transformed.x += sway * 0.05 * hh * hh;
                transformed.z += sway * 0.035 * hh * hh;
              #endif`);
            };
            // el atlas de hojas trae hojas azules, moradas y naranjas: aquí
            // todo lo que no sea verde pasa a verde apagado (misma luz)
            const fs0 = m.onBeforeCompile;
            m.onBeforeCompile = (sh) => {
              fs0(sh);
              sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
              {
                vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11));
                float gr = smoothstep(0.0, 0.06, c.g - max(c.r, c.b) * 0.92);
                diffuseColor.rgb = mix(l * vec3(0.91, 1.05, 0.52), c, gr * 0.39) * 0.86;
              }`);
            };
            m.customProgramCacheKey = () => 'flora-wind';
          }
          mats.set(key, m);
        }
        parts.push({ geo, mat: mats.get(key) });
      });
      pieces[node.name] = { parts, h: box.max.y - box.min.y || 1 };
    }
    LIB.pieces = pieces; LIB.ready = true;
    return LIB;
  })();
  return promise;
}

/**
 * Vegetación de los muros de una planta del mundo. Se añade a `parent` y se
 * actualiza con update(cámara) cada fotograma.
 */
export class WallFlora {
  constructor(world, floor, parent, density = 1, range = RANGE, near = DETAIL, lite = false) {
    this.world = world; this.floor = floor; this.parent = parent;
    this.density = density;            // v20: del perfil gráfico (profiles.js)
    this.range = range;
    this._settled = false;
    this.near = near || DETAIL;        // M4A: alcance de lo pequeño según el perfil (floraNear)
    this.lite = !!lite;                // M4A: piezas ligeras (floraLite)
    this.group = new THREE.Group();
    this.group.name = 'wallFlora';
    parent.add(this.group);
    this.chunks = new Map();     // clave → Group
    this.chunkSize = CH;
    this.nx = Math.ceil(world.W / CH); this.ny = Math.ceil(world.H / CH);
    this.seed = (world.seed ^ 0x51f1a) >>> 0;
  }

  /** Crea/libera bloques según la cámara (como mucho uno nuevo por llamada). */
  update(cam) {
    if (!LIB.ready) return;
    const cx = cam.x, cz = cam.z;
    eye05.value.set(cx, cz);
    let best = null, bestD = Infinity;
    if (this._settled && (cx-this._cx)**2 + (cz-this._cz)**2 < .09) return;
    this._cx = cx; this._cz = cz;
    const RANGE = this.range;
    const r = Math.ceil(RANGE / CH) + 1;
    const ix0 = Math.floor(cx / CH), iy0 = Math.floor(cz / CH);
    for (let iy = iy0 - r; iy <= iy0 + r; iy++) {
      for (let ix = ix0 - r; ix <= ix0 + r; ix++) {
        if (ix < 0 || iy < 0 || ix >= this.nx || iy >= this.ny) continue;
        // distancia de la cámara al rectángulo del bloque
        const dx = Math.max(ix * CH - cx, 0, cx - (ix + 1) * CH), dz = Math.max(iy * CH - cz, 0, cz - (iy + 1) * CH);
        const d = dx*dx + dz*dz;
        if (d > RANGE*RANGE) continue;
        const key = iy * this.nx + ix;
        const ch = this.chunks.get(key);
        if (ch) { const near = d < this.near*this.near; if (ch.userData.near !== near) { ch.userData.near = near; for (const m of ch.children) if (m.userData.small) m.visible = near; } }
        if (!ch && d < bestD) { bestD = d; best = [ix, iy, key]; }
      }
    }
    for (const [key, g] of this.chunks) {
      // un poco de margen antes de liberar (no crear/borrar en el borde)
      const ix = key % this.nx, iy = Math.floor(key / this.nx);
      const dx = Math.max(ix * CH - cx, 0, cx - (ix + 1) * CH), dz = Math.max(iy * CH - cz, 0, cz - (iy + 1) * CH);
      if (dx*dx + dz*dz < (RANGE + 20)**2) continue;
      this.group.remove(g);
      for (const m of g.children) m.dispose?.();
      this.chunks.delete(key);
    }
    this._settled = !best;
    if (best) this.chunks.set(best[2], this._build(best[0], best[1]));
  }

  // Misma cuadrícula dilatada de la cámara. No se toca la esfera original,
  // que sigue conteniendo todas las posiciones al invertir el recorrido.
  trim(group, vis) {
    const stamp = vis ? vis.stamp : -1;
    if (group.userData.mask05 === stamp) return;
    group.userData.mask05 = stamp;
    for (const mesh of group.children) {
      const buf = mesh.userData.source05;
      if (!buf) continue;
      const m = mesh.instanceMatrix, c = mesh.instanceColor;
      let dst = 0;
      for (let k = 0; k < buf.matrix.length; k += 16) {
        if (vis && !vis.pointVisible(buf.matrix[k+12],buf.matrix[k+14])) continue;
        for (let q=0; q<16; q++) m.array[dst*16+q] = buf.matrix[k+q];
        const j = (k>>4)*3;
        for (let q=0; q<3; q++) c.array[dst*3+q] = buf.color[j+q];
        dst++;
      }
      mesh.count = dst;
      m.needsUpdate = c.needsUpdate = true;
    }
  }

  /** v20: cambia densidad/alcance (perfil gráfico): rehace los bloques. */
  setDetail(density, range, near = DETAIL, lite = false) {
    this._settled = false;
    this.near = near || DETAIL;        // sólo cambia qué se ve: no hace falta rehacer
    if (density === this.density && range === this.range && !!lite === this.lite) return;
    this.lite = !!lite;
    this.density = density; this.range = range;
    for (const [, g] of this.chunks) { this.group.remove(g); for (const m of g.children) m.dispose?.(); }
    this.chunks.clear();
  }

  _build(ix, iy) {
    const w = this.world, f = this.floor, W = w.W, H = w.H;
    const grid = w.grid[f], bio = w.biome[f];
    let rnd = mulberry32((this.seed + ix * 73856093 + iy * 19349663) >>> 0);
    const box = w.decor?.box;
    const inBox = (x, y) => box && x >= box.x0 - 1 && x < box.x0 + box.size + 1 && y >= box.y0 - 1 && y < box.y0 + box.size + 1;
    const placed = new Map();   // pieza → [[x, z, rotY, s, tint]]
    // M3: la Región 1 conserva exactamente su vegetación (sus límites y su
    // secuencia aleatoria de siempre); la expansión lleva una secuencia aparte
    const r1 = w.r1, X1 = r1 ? r1.x1 : W, Y1 = r1 ? r1.y1 : H;
    const rndR1 = rnd, rndX = mulberry32((this.seed ^ 0x51ab3c7 ^ (ix * 2654435761) ^ (iy * 40503)) >>> 0);
    let LX = X1, LY = Y1;
    const g2 = f === 0 ? w.g2s03 : null;   // G2-S03: la Ciudadela se viste en su vista
    const free = (x, y) => x >= 0 && y >= 0 && x < LX && y < LY && grid[y * W + x] === T.FLOOR && !(g2 && g2.has(y * W + x));
    const wall = (x, y) => x >= 0 && y >= 0 && x < LX && y < LY && grid[y * W + x] === T.WALL;
    const tint = new THREE.Color();
    for (let y = iy * CH; y < Math.min(H, (iy + 1) * CH); y++) {
      for (let x = ix * CH; x < Math.min(W, (ix + 1) * CH); x++) {
        const isR1 = x < X1 && y < Y1;
        if (isR1) { LX = X1; LY = Y1; rnd = rndR1; } else { LX = W; LY = H; rnd = rndX; }
        if (!free(x, y) || inBox(x, y)) continue;
        const b = bio[y * W + x];
        const mix = MIX[b];
        if (!mix) continue;          // El Área ya tiene su vegetación
        // muros vecinos (borde de la celda pegado al muro)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!wall(x + dx, y + dy)) continue;
          if (rnd() > DENSITY[b] * this.density) continue;
          const n = 1 + (rnd() < 0.35 ? 1 : 0) + (rnd() < 0.12 ? 1 : 0);
          for (let k = 0; k < n; k++) {
            let tot = 0; for (const [, wt] of mix) tot += wt;
            let pick = rnd() * tot, name = mix[0][0];
            for (const [nm, wt] of mix) { pick -= wt; if (pick <= 0) { name = nm; break; } }
            if (this.lite && LITE[name] && LIB.pieces[LITE[name]]) name = LITE[name];   // mismo consumo de azar
            const info = PIECE[name];
            // pegado al muro (0.05–0.45 u) y repartido a lo largo de la celda
            const along = rnd(), off = 0.05 + rnd() * rnd() * 0.4;
            let px, pz;
            if (dx) { px = dx > 0 ? x + 1 - off : x + off; pz = y + along; }
            else { pz = dy > 0 ? y + 1 - off : y + off; px = x + along; }
            const hgt = info[0] + (info[1] - info[0]) * rnd();
            const s = hgt / LIB.pieces[name].h;
            tint.setHex(TINT[b]).multiplyScalar(0.82 + rnd() * 0.3);
            if (!placed.has(name)) placed.set(name, []);
            placed.get(name).push([px, pz, rnd() * Math.PI * 2, s, tint.r, tint.g, tint.b]);
          }
        }
      }
    }
    const g = new THREE.Group();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of placed) {
      for (const part of LIB.pieces[name].parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
        list.forEach(([px, pz, ry, s, r, gg, bb], i) => {
          q.setFromAxisAngle(up, ry); p.set(px, -0.02, pz); sc.set(s, s * (0.85 + ((i * 7) % 5) * 0.06), s);
          im.setMatrixAt(i, m4.compose(p, q, sc));
          im.setColorAt(i, c.setRGB(r, gg, bb));
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        im.userData.source05 = {matrix: im.instanceMatrix.array.slice(), color: im.instanceColor.array.slice()};
        im.receiveShadow = true; im.castShadow = false; im.userData.shared = true; im.userData.small = SMALL.has(name);
        g.add(im);
      }
    }
    this.group.add(g);
    return g;
  }

  dispose() {
    for (const [, g] of this.chunks) for (const m of g.children) m.dispose?.();
    this.chunks.clear();
    this.parent.remove(this.group);
  }
}
