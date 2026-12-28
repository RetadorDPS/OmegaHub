/* =============================================================
   Maze Runner — Vegetación del Área con modelos reales (v17.2)

   Árboles (abedules y arces), arbustos, flores y matas de hierba del
   pack de naturaleza (models/nature.glb, ver tools/make-models.py).
   Se cargan en segundo plano: mientras tanto se ven los árboles
   procedurales de props3d.js, que se ocultan al llegar los modelos
   (sus troncos siguen como colisión invisible de la cámara).
   Si algo falla (sin red), se quedan los procedurales.
   ============================================================= */

import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { mulberry32 } from './rng.js';

let naturePromise = null;

const TEX = {
  BirchTree_Leaves: ['nat_leaves.png', 0xaebc96, true],
  MapleTree_Leaves: ['nat_leaves.png', 0x8fa070, true], // arce: verde más oscuro y frío
  Bush_Leaves: ['nat_bush.png', 0x9fae84, true],
  Flowers: ['nat_flowers.png', 0xd8d8d0, true],
  Grass: ['nat_grass.jpg', 0xb8c890, false],
  BirchTree_Bark: ['nat_birch_bark.jpg', 0xcfccc2, false],
  MapleTree_Bark: ['nat_bark.jpg', 0xffffff, false],
  PalmTree_Trunk: ['nat_bark.jpg', 0xd8ccbc, false],
};

/** M5A (P-M4-6): el paquete de naturaleza (origen sin verificar, ver
    docs/LICENCIAS.md) se puede apagar con ?natura=0 o localStorage
    mr_natura = '0'; entonces el juego usa sus árboles y texturas propios. */
export function natureEnabled() {
  try {
    const q = new URLSearchParams(location.search).get('natura');
    if (q != null) return q !== '0';
    return localStorage.getItem('mr_natura') !== '0';
  } catch { return true; }
}

/** Carga el GLB y las texturas una sola vez: { name: [{geo, mat}], ... } */
export function loadNature(renderer) {
  if (naturePromise) return naturePromise;
  if (!natureEnabled()) return (naturePromise = Promise.reject(new Error('paquete de naturaleza apagado')));
  naturePromise = (async () => {
    const texLoader = new THREE.TextureLoader();
    const aniso = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
    const texCache = new Map();
    const tex = (file) => {
      if (!texCache.has(file)) {
        texCache.set(file, texLoader.loadAsync(`textures/${file}`).then((t) => {
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
          t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; // UV de glTF
          return t;
        }));
      }
      return texCache.get(file);
    };
    const matCache = new Map();
    const mat = async (name) => {
      if (matCache.has(name)) return matCache.get(name);
      const def = TEX[name];
      let m;
      if (def) {
        const [file, color, cutout] = def;
        m = new THREE.MeshLambertMaterial({ map: await tex(file), color });
        if (cutout) {
          m.alphaTest = 0.5; m.side = THREE.DoubleSide;
          // EXP-01C §9: las hojas del paquete (atlas de colores vivos) salían con verde de
          // juguete; se apaga la saturación y se baja un poco el valor (misma luz)
          m.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
              { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.62) * 0.9; }`);
          };
          m.customProgramCacheKey = () => 'nat-leaf-mute';
        }
      } else m = new THREE.MeshLambertMaterial({ color: 0x6b6152 });
      matCache.set(name, m);
      return m;
    };
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/nature.glb');
    const out = {};
    const jobs = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      // nombre del objeto de Blender: el nodo (o su padre si hay varias primitivas)
      const name = o.parent && o.parent !== gltf.scene && !o.parent.isScene ? o.parent.name : o.name;
      const geo = o.geometry.clone();
      // meshopt guarda posición/normal cuantizadas (enteros normalizados):
      // se pasan a float antes de hornear la transformación del nodo
      for (const k of ['position', 'normal']) {
        const a = geo.getAttribute(k);
        if (!a || a.array instanceof Float32Array) continue;
        const f = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
        geo.setAttribute(k, new THREE.BufferAttribute(f, 3));
      }
      geo.applyMatrix4(o.matrixWorld);
      geo.computeBoundingBox();
      jobs.push(mat(o.material?.name || '').then((m) => (out[name] ||= []).push({ geo, mat: m })));
    });
    await Promise.all(jobs);
    for (const parts of Object.values(out)) {
      const b = new THREE.Box3();
      for (const p of parts) b.union(p.geo.boundingBox);
      parts.box = b;
    }
    return out;
  })();
  return naturePromise;
}

const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length) % arr.length];

/** Construye la vegetación instanciada. trees = world.decor.trees */
export function buildNature(lib, world, trees, opts = {}) {
  const group = new THREE.Group();
  const placements = new Map(); // name -> [Matrix4]
  const put = (name, x, y, z, rot, s) => {
    if (!lib[name]) return;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y - lib[name].box.min.y * s - .025, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
      new THREE.Vector3(s, s, s),
    );
    (placements.get(name) || placements.set(name, []).get(name)).push(m);
  };
  const rnd = mulberry32((world.seed >>> 0) ^ 0x9e3779b9);
  const BIRCH = ['BirchTree_4', 'BirchTree_5'].filter((n) => lib[n]);
  const MAPLE = ['MapleTree_1', 'MapleTree_2', 'MapleTree_4', 'MapleTree_5'].filter((n) => lib[n]);
  const BUSH = ['Bush', 'Bush_Large', 'Bush_Small', 'Bush_Flowers', 'Bush_Large_Flowers'].filter((n) => lib[n]);
  const FLOWER = ['Flower_2_Clump', 'Flower_4_Clump'].filter((n) => lib[n]);
  const GRASS = ['Grass_Large', 'Grass_Small'].filter((n) => lib[n]);

  // árboles: misma posición/escala que los procedurales (cada tronco = 1 celda)
  for (const t of trees) {
    const broad = t.kind === 1;
    const name = pick(rnd, broad ? MAPLE : BIRCH);
    if (!name) continue;
    const h = lib[name].box.max.y - lib[name].box.min.y;
    const target = broad ? 8.5 + 3.5 * t.s : 9 + 4.5 * t.s;
    const rot = rnd() * Math.PI * 2;
    put(name, t.x, 0, t.y, rot, target / Math.max(1, h));
    // sotobosque alrededor de cada árbol
    const nb = rnd() < 0.65 ? 1 : 0; // (rendimiento: ~0,65 matas por árbol)
    for (let k = 0; k < nb; k++) {
      const a = rnd() * Math.PI * 2, r = 1.4 + rnd() * 2.2;
      const kind = rnd();
      const list = kind < 0.45 ? BUSH : kind < 0.7 ? FLOWER : GRASS;
      const nm = pick(rnd, list);
      if (nm) put(nm, t.x + Math.cos(a) * r, 0, t.y + Math.sin(a) * r, rnd() * 6.28, (list === BUSH ? 0.75 : 1.5) * (0.75 + rnd() * 0.4));
    }
  }

  // pradera: matas de hierba y flores sobre las celdas libres del Área
  const W = world.W, H = world.H, grid = world.grid[0], bio = world.biome[0];
  const box = world.decor?.box;
  const fire = world.decor?.campfire;
  const free = (x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = (cy + dy) * W + cx + dx;
      if (grid[i] !== 0 || bio[i] !== 0) return false;
    }
    if (box && x > box.x0 - 8 && x < box.x0 + box.size + 8 && y > box.y0 - 8 && y < box.y0 + box.size + 8) return false;
    if (fire && Math.hypot(x - fire.x, y - fire.y) < 4) return false;
    return true;
  };
  const g = world.blocks?.find((b) => b.isGlade);
  const x0 = g ? g.x0 : 0, y0 = g ? g.y0 : 0, gw = g ? g.w : W, gh = g ? g.h : H;
  for (let k = 0, n = 0; k < 6000 && n < 230; k++) {
    const x = x0 + rnd() * gw, y = y0 + rnd() * gh;
    if (!free(x, y)) continue;
    const r = rnd();
    // sólo cosas bajas: en la pradera nada debe tapar la vista a la altura de los ojos
    const nm = r < 0.45 ? 'Grass_Small' : r < 0.75 ? pick(rnd, GRASS) : pick(rnd, FLOWER);
    if (!nm) continue;
    put(nm, x, 0, y, rnd() * 6.28, 1.4 * (0.7 + rnd() * 0.6));
    n++;
  }

  for (const [name, mats] of placements) {
    for (const part of lib[name]) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, mats.length);
      const shade = new THREE.Color();
      mats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        const t = Math.sin(m.elements[12]*1.37 + m.elements[14]*.83);
        im.setColorAt(i,shade.setRGB(.91+.09*t,.94+.038*t,.87-.065*t));
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      // rendimiento: las hojas (recorte alfa, doble cara) no reciben sombras y
      // sólo proyectan con calidad alta; troncos sí; lo pequeño, nada
      const big = name.includes('Tree'), leaf = !!part.mat.alphaTest;
      im.castShadow = big && (!leaf || opts.leafShadows !== false);
      im.receiveShadow = big && !leaf;
      if (big && leaf) im.userData.leafCaster = true;
      im.userData.nature = name;
      group.add(im);
    }
  }
  return group;
}
