/* =============================================================
   Misión 4A — Presentación de los biomas (ADR-014, capa 3).

   Dibuja lo que coloca src/biomeworld.js: árboles, raíces, helechos,
   agua, pasarelas, columnas, arcos, estatuas, estalactitas, cristales,
   almenas, braseros, estandartes…

   · Por bloques de 32×32 celdas alrededor de la cámara (como
     wallflora3d.js), como mucho un bloque nuevo por fotograma.
   · Cada bloque fusiona su geometría por material (piedra, madera,
     planta, hierro, brillo, tela, agua, haz de luz, hojas finas): unas
     pocas llamadas de dibujo por bloque. Árboles, arbustos y helechos
     son instancias de los paquetes de naturaleza que ya usa el juego
     (models/nature.glb y models/foliage.glb, ver RECURSOS_Y_LICENCIAS).
   · Lo pequeño (hojas, cascotes, juncos…) sólo existe cerca; lo grande
     (árboles, columnas, arcos, almenas) llega hasta el alcance del perfil.
   · Los bloques tapados por la oclusión 2.5D (visibility.js) se ocultan.
   · Al alejarse, el bloque se libera (geometrías y mallas): nada se
     acumula (tools/test-biomes.mjs lo comprueba).
   ============================================================= */
import * as THREE from '../vendor/three.module.js';
import { loadNature, natureEnabled } from './nature3d.js';
import { barkCanvas, leavesCanvas } from './proctex.js';
import { loadWallFlora, windUniform } from './wallflora3d.js';
import { wallDecorMaterials } from './walldecor.js';
import { TERRAIN, BIO_CHUNK } from './biomeworld.js';

const CH = BIO_CHUNK;
// color de la piedra de cada bioma (multiplica la foto de roca)
const STONE = { bosque: [0.5, 0.56, 0.45], pantano: [0.4, 0.45, 0.34], ruinas: [0.72, 0.64, 0.5], cavernas: [0.34, 0.31, 0.28], fortaleza: [0.42, 0.43, 0.46] };
// tipos pequeños: sólo cerca de la cámara
const SMALL = new Set(['leaves', 'rubble', 'reeds', 'fern', 'roots', 'armorPile', 'inscription', 'sunkenStone', 'crystal', 'stalagmite', 'glowcap']);

/* ---------------------------------------------------------- utilidades */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** Matriz: posición (x, y altura, z), giro a (sobre Y), escala, inclinación (tx sobre X, tz sobre Z). */
function M(x, y, z, a = 0, sx = 1, sy = 1, sz = 1, tx = 0, tz = 0) {
  _e.set(tx, a, tz, 'YXZ'); _q.setFromEuler(_e);
  return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
/** Ángulo de giro para que el +Z local mire hacia (fx, fy) del mundo. */
const face = (fx, fy) => Math.atan2(fx, fy);

/** Acumulador de geometría de un material (todo en coordenadas del mundo). */
class Acc {
  constructor(sway) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.w = sway ? [] : null; this.v = 0; }
  /** sway(yLocal) → 0..1 (cuánto se mueve con el viento ese vértice) */
  add(geo, m4, col, sway, us = 1, vs = 1) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, idx = geo.index;
    _nm.getNormalMatrix(m4);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k);
      if (this.w) this.w.push(sway ? sway(_v.y) : 0);
      _v.applyMatrix4(m4); this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); this.n.push(_n.x, _n.y, _n.z);
      if (U) this.u.push(U.getX(k) * us, U.getY(k) * vs); else this.u.push(0, 0);
      this.c.push(col[0], col[1], col[2]);
    }
    if (idx) for (let k = 0; k < idx.count; k++) this.i.push(idx.getX(k) + this.v);
    else for (let k = 0; k < P.count; k++) this.i.push(k + this.v);
    this.v += P.count;
  }
  get empty() { return this.v === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.w) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.w, 1));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/* ---------------------------------------------------------- piezas base */
let PRIM = null;
function prims() {
  if (PRIM) return PRIM;
  const plane = new THREE.PlaneGeometry(1, 1); plane.translate(0, 0.5, 0);           // base abajo
  const floorQ = new THREE.PlaneGeometry(1, 1); floorQ.rotateX(-Math.PI / 2);        // en el suelo
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1); cyl.translate(0, 0.5, 0);
  const cylT = new THREE.CylinderGeometry(0.82, 1, 1, 8, 1); cylT.translate(0, 0.5, 0); // tronco que se estrecha
  const cone = new THREE.ConeGeometry(1, 1, 7, 1); cone.translate(0, 0.5, 0);
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const boxC = new THREE.BoxGeometry(1, 1, 1);
  const rock = new THREE.DodecahedronGeometry(1, 0);
  const sph = new THREE.SphereGeometry(1, 8, 6);
  const oct = new THREE.OctahedronGeometry(1, 0); oct.scale(0.35, 1, 0.35); oct.translate(0, 1, 0);
  // estandarte: rectángulo con el borde inferior en picos (tela raída)
  const ban = new THREE.PlaneGeometry(1, 1, 4, 3); ban.translate(0, -0.5, 0);
  { const P = ban.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k); if (y < -0.99) P.setY(k, y + ((k % 2) ? 0.16 : -0.02)); } P.needsUpdate = true; }
  // haz de luz: dos planos cruzados
  const shaft = new THREE.PlaneGeometry(1, 1); shaft.translate(0, 0.5, 0);
  // brizna: triángulo fino (juncos, hierba)
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  // Curva local de la grieta al suelo. El tramo alto no entra en el
  // espacio de la cámara. La raíz se adelgaza y acaba bajo la hojarasca.
  const path = new THREE.CatmullRomCurve3([
    [-.09,1,-.28], [.05,.78,.024], [0,.38,.068], [-.08,.12,.17],
    [.09,.035,.36], [.16,.012,.67], [-.075,-.04,1]
  ].map(p => new THREE.Vector3(...p)));
  const root = new THREE.TubeGeometry(path, 8, .119, 5, false);
  for (let i = 0; i <= 8; i++) {
    const center = path.getPointAt(i / 8);
    for (let j = 0; j < 6; j++) {
      const k = i * 6 + j, p = root.attributes.position;
      _v.fromBufferAttribute(p, k).lerp(center, .89 * i / 8);
      p.setXYZ(k, _v.x, _v.y, _v.z);
    }
  }
  root.computeVertexNormals();
  PRIM = { root, plane, floorQ, cyl, cylT, cone, box, boxC, rock, sph, oct, ban, shaft, blade };
  return PRIM;
}

/* ---------------------------------------------------------- materiales */
let MATS = null;
function materials(renderer) {
  if (MATS) return MATS;
  const loader = new THREE.TextureLoader();
  const aniso = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
  // gen: textura propia si el archivo no llega (o si el paquete de naturaleza está apagado)
  const tex = (file, srgb = true, rep = 1, gen = null) => {
    let t;
    if (gen && !natureEnabled()) t = new THREE.CanvasTexture(gen());
    else t = loader.load(`textures/${file}`, undefined, undefined, () => {
      console.warn('textura de bioma no disponible:', file);
      if (gen) { t.image = gen(); t.needsUpdate = true; }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.repeat.set(rep, rep);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  const sway = (m, k) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = windUniform;
      sh.vertexShader = 'uniform float uWind;\nattribute float aSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = uWind * 1.5 + position.x * 0.55 + position.z * 0.41;
        transformed.x += (sin(ph) + 0.4 * sin(ph * 2.3)) * ${k} * aSway;
        transformed.z += cos(ph * 0.8) * ${k * 0.7} * aSway;`);
    };
    m.customProgramCacheKey = () => 'bio-sway-' + k;
  };
  // EXP-01C §9: verdes naturales. Las hojas del paquete de naturaleza y las
  // briznas salían con verde de juguete; se apaga la saturación y se baja un
  // poco el valor en el sombreador (encadenado con el viento).
  const mute = (m, sat, val) => {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      prev?.(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, ${sat.toFixed(2)}) * ${val.toFixed(2)}; }`);
    };
    m.customProgramCacheKey = () => key.call(m) + `-mute${sat}`;
  };
  const stone = new THREE.MeshLambertMaterial({ map: tex('rock_diff.jpg'), normalMap: tex('rock_nor.jpg', false), vertexColors: true });
  stone.normalScale.set(0.9, 0.9);
  const wood = new THREE.MeshLambertMaterial({ map: tex('nat_bark.jpg', true, 1, barkCanvas), vertexColors: true });
  const plant = new THREE.MeshLambertMaterial({ map: tex('nat_leaves.png', true, 1, leavesCanvas), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide });
  sway(plant, 0.12); mute(plant, 0.66, 0.88);
  const blade = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  sway(blade, 0.1); mute(blade, 0.72, 0.92);
  const iron = new THREE.MeshLambertMaterial({ map: tex('metal_rust_diff.jpg'), vertexColors: true });
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  sway(cloth, 0.06);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  // agua estancada: oscura, con brillo del cielo y ondas que se mueven despacio
  const wn = tex('rock_nor.jpg', false, 0.25);
  const water = new THREE.MeshPhongMaterial({ color: 0x1d2a22, specular: 0x5c6a62, shininess: 70, normalMap: wn, transparent: true, opacity: 0.9, vertexColors: true });
  water.normalScale.set(0.35, 0.35);
  // haz de luz: degradado vertical aditivo
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const cx = c.getContext('2d');
  // degradado en los dos ejes: sin bordes duros (antes parecían cuñas blancas)
  // EXP-01C: alphaMap lee el canal VERDE, no el alfa. Antes el degradado iba
  // en el alfa y el verde valía 255 en todo el rectángulo: el haz se veía
  // como una placa translúcida de bordes rectos. Ahora va en gris, opaco.
  const gv = (a) => { const v = Math.round(255 * a); return `rgb(${v},${v},${v})`; };
  for (let x = 0; x < 32; x++) {
    const e = Math.sin(Math.PI * (x + 0.5) / 32) ** 2;
    const gr = cx.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, gv(0)); gr.addColorStop(0.4, gv(0.8 * e)); gr.addColorStop(0.85, gv(0.5 * e)); gr.addColorStop(1, gv(0));
    cx.fillStyle = gr; cx.fillRect(x, 0, 1, 64);
  }
  const shaft = new THREE.MeshBasicMaterial({ alphaMap: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true, opacity: 0.1, fog: true });
  // inscripciones: losa con signos tallados (textura procedural)
  const g = document.createElement('canvas'); g.width = g.height = 128;
  const gx = g.getContext('2d');
  gx.fillStyle = '#8a8070'; gx.fillRect(0, 0, 128, 128);
  gx.strokeStyle = '#3a342c'; gx.lineWidth = 3;
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 5; row++) for (let col = 0; col < 6; col++) {
    const x = 12 + col * 18, y = 14 + row * 22;
    gx.beginPath(); gx.moveTo(x, y);
    for (let k = 0; k < 3; k++) gx.lineTo(x + r() * 12, y + r() * 14);
    if (r() < 0.4) gx.arc(x + 6, y + 7, 4, 0, Math.PI * 2);
    gx.stroke();
  }
  const gt = new THREE.CanvasTexture(g); gt.colorSpace = THREE.SRGBColorSpace;
  const glyph = new THREE.MeshLambertMaterial({ map: gt, vertexColors: true });
  // EXP-01C §9: cortinas de lianas y musgo colgante. Antes eran un plano con el
  // atlas de copas de árbol (nat_leaves) repetido en mosaico: se veía una
  // rejilla de rosetas de hojas flotando delante del muro. Ahora usan la
  // textura de tallos colgantes de walldecor (la misma que las lianas de los
  // muros), anclados arriba: el viento sólo mueve la parte de abajo.
  const drape = new THREE.MeshLambertMaterial({ map: wallDecorMaterials().vine.map, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  sway(drape, 0.016);
  MATS = { stone, wood, plant, blade, iron, cloth, glow, water, shaft, glyph, drape, waterNor: wn };
  for (const [k, m] of Object.entries(MATS)) if (m.isMaterial) m.name = 'bio-' + k;
  return MATS;
}

/* ---------------------------------------------------------- la capa */
export class BiomeDress {
  /** R = Renderer3D (escena, renderer, perfil). */
  constructor(world, R) {
    this.world = world; this.bio = world.bio; this.R = R;
    this.group = new THREE.Group(); this.group.name = 'biomeDress';
    R.scene.add(this.group);
    this.chunks = new Map();          // clave → { g, big, small, data, f, ix, iy }
    this.nx = Math.ceil(world.W / CH); this.ny = Math.ceil(world.H / CH);
    this.density = R.profile?.bioDress ?? 1;
    this.range = R.profile?.bioRange ?? 90;
    this.near = R.profile?.bioNear ?? 34;
    this.treeNear = R.profile?.bioTreeNear ?? 0;   // 0 = árboles del paquete a cualquier distancia
    this.shadows = !!R.profile?.shadows;
    this.stats = { built: 0, freed: 0, buildMs: 0, maxMs: 0 };
    this.mats = materials(R.renderer);
    this.ready = false;
    this.nat = null; this.flo = null;
    // los paquetes de naturaleza llegan en segundo plano; si fallan, piezas propias
    Promise.allSettled([loadNature(R.renderer), loadWallFlora()]).then(([a, b]) => {
      this.nat = a.status === 'fulfilled' ? a.value : null;
      this.flo = b.status === 'fulfilled' ? b.value?.pieces : null;
      this.ready = true;
    });
  }

  setDetail(density, range, near, treeNear = 0) {
    if (density === this.density && range === this.range && treeNear === this.treeNear) return;
    this.density = density ?? 1; this.range = range ?? 90; this.near = near ?? 34; this.treeNear = treeNear || 0;
    this.clear();
  }

  /** EXP-01C: distancia a la que el árbol del paquete pasa al árbol sencillo. Bajo
      tierra (Bosque Hundido, niebla densa) también en Alto/Ultra: los árboles eran
      285k de los 428k triángulos de la vista y más allá de ~44 u la niebla ya los
      vuelve siluetas. En la superficie, lo que diga el perfil (0 = nunca). */
  _treeNear(f) { return this.treeNear || (f === 1 ? 44 : 0); }

  /** Cada fotograma: crea (uno) y libera bloques; aplica oclusión y cercanía. */
  update(cam, floor, vis, day = 1, dt = 0.016) {
    if (!this.ready || !this.bio) return;
    this.mats.waterNor.offset.x += dt * 0.006; this.mats.waterNor.offset.y += dt * 0.004;
    this.mats.shaft.opacity = 0.1 * Math.max(0, Math.min(1, (day - 0.35) / 0.4));
    const cx = cam.x, cz = cam.z;
    const RANGE = this.range, r = Math.ceil(RANGE / CH) + 1;
    const ix0 = Math.floor(cx / CH), iy0 = Math.floor(cz / CH);
    const want = new Set();
    let best = null, bestD = Infinity;
    for (let iy = iy0 - r; iy <= iy0 + r; iy++) for (let ix = ix0 - r; ix <= ix0 + r; ix++) {
      if (ix < 0 || iy < 0 || ix >= this.nx || iy >= this.ny) continue;
      const dx = Math.max(ix * CH - cx, 0, cx - (ix + 1) * CH), dz = Math.max(iy * CH - cz, 0, cz - (iy + 1) * CH);
      const d = Math.hypot(dx, dz);
      if (d > RANGE) continue;
      const key = (floor * this.ny + iy) * this.nx + ix;
      want.add(key);
      const ch = this.chunks.get(key);
      const data = this.bio.chunk(floor, ix, iy);
      if (ch && ch.data !== data) { this._free(key); }       // la Región 1 se movió: rehacer
      const c2 = this.chunks.get(key);
      if (c2) {
        const seen = !vis || vis.rectVisible(ix * CH, iy * CH, (ix + 1) * CH, (iy + 1) * CH);
        c2.g.visible = seen && c2.ready !== false;
        if (c2.small) c2.small.visible = d < this.near;
        if (c2.far) { const nearT = d < this._treeNear(floor); c2.trees.visible = nearT; c2.far.visible = !nearT; }
      } else if (d < bestD && data.props.length) { bestD = d; best = [ix, iy, key, data]; }
    }
    for (const [key, ch] of this.chunks) {
      if (want.has(key)) continue;
      if (ch.f === floor) {
        const dx = Math.max(ch.ix * CH - cx, 0, cx - (ch.ix + 1) * CH), dz = Math.max(ch.iy * CH - cz, 0, cz - (ch.iy + 1) * CH);
        if (Math.hypot(dx, dz) < RANGE + 20) continue;           // margen: no crear/borrar en el borde
      }
      this._free(key);
    }
    if (best) {
      const t0 = performance.now();
      const ch = this._build(floor, best[0], best[1], best[3]);
      // f7c4: los sombreadores nuevos se compilan en paralelo ANTES de enseñar
      // el bloque (antes la primera vez de cada material paraba el fotograma)
      const R = this.R;
      if (R?.renderer?.compileAsync) {
        ch.ready = false;
        R.renderer.compileAsync(ch.g, R.camera, R.scene).then(() => { ch.ready = true; }, () => { ch.ready = true; });
      } else ch.ready = true;
      const ms = performance.now() - t0;
      this.stats.built++; this.stats.buildMs += ms; this.stats.maxMs = Math.max(this.stats.maxMs, ms);
      this.chunks.set(best[2], ch);
      this.group.add(ch.g);
    }
  }

  _free(key) {
    const ch = this.chunks.get(key);
    if (!ch) return;
    this.group.remove(ch.g);
    ch.g.traverse((o) => { if (o.isMesh && !o.userData.sharedGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    this.chunks.delete(key);
    this.stats.freed++;
  }

  clear() { for (const key of [...this.chunks.keys()]) this._free(key); }

  dispose() { this.clear(); this.R.scene.remove(this.group); }

  /** Cuenta de lo que hay ahora en memoria (pruebas). */
  info() {
    let meshes = 0, tris = 0;
    for (const ch of this.chunks.values()) ch.g.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); } });
    return { chunks: this.chunks.size, meshes, tris: Math.round(tris), ...this.stats };
  }

  /* ---------------- construcción de un bloque */
  _build(f, ix, iy, data) {
    const P = prims(), Mt = this.mats, w = this.world, bio = this.bio;
    const big = {}, small = {}, far = {};
    const lod = this._treeNear(f) > 0;   // perfiles modestos: árbol sencillo de lejos (ver bioTreeNear)
    const acc = (set, name) => set[name] || (set[name] = new Acc(name === 'plant' || name === 'blade' || name === 'cloth' || name === 'drape'));
    const inst = new Map();     // pieza de naturaleza → [matrices, color]
    const put = (lib, name, m4, tint, isSmall) => {
      if (!lib?.[name]) return false;
      const k = (isSmall ? 's:' : 'b:') + name;
      let e = inst.get(k);
      if (!e) inst.set(k, e = { lib, name, small: isSmall, list: [] });
      e.list.push([m4.clone(), tint]);
      return true;
    };
    const putTree = (name, m4, tint, x, z, s, v, dead) => {
      if (!this.nat?.[name]) return false;
      const k = 't:' + name;
      let e = inst.get(k);
      if (!e) inst.set(k, e = { lib: this.nat, name, small: false, tree: lod, list: [] });
      e.list.push([m4.clone(), tint]);
      if (lod) this._fallbackTree(far, x, z, s, v, dead);
      return true;
    };
    // variedad limitada por bloque (menos llamadas de dibujo)
    const salt = (ix * 7 + iy * 13 + f * 5) >>> 0;
    const dens = this.density;
    for (const pr of data.props) {
      const k = pr.k;
      // densidad del perfil: sólo recorta lo decorativo (nunca lo que choca)
      if (dens < 1 && SMALL.has(k) && ((pr.v ?? 0) % 100) / 100 > dens) continue;
      const S = SMALL.has(k) ? small : big;
      const st = STONE[pr.b] || STONE.ruinas;
      const s = pr.s || 1, v = pr.v || 0, x = pr.x, z = pr.y;
      // de cara al pasillo (piezas de muro) o según su giro (esquinas, sueltas)
      const a = pr.dx != null ? face(-pr.dx, -pr.dy) : face(Math.cos(pr.ry || 0), Math.sin(pr.ry || 0));
      const jit = ((v % 17) / 17 - 0.5) * 0.12;
      switch (k) {
        case 'waterPlane': {
          const dark = 0.9 + ((pr.x * 7 + pr.y * 3) % 5) * 0.03;
          acc(big, 'water').add(P.floorQ, M(pr.x + 0.5, 0.06, pr.y + 0.5), [dark, dark, dark]);
          break;
        }
        case 'walkway': {
          const W2 = acc(big, 'wood'), cx = pr.x + 0.5, cz = pr.y + 0.5;
          for (let p = 0; p < 3; p++) {
            const tone = 0.55 + ((pr.x * 3 + pr.y * 5 + p) % 4) * 0.06;
            W2.add(P.boxC, M(cx, 0.16 + p * 0.004, cz - 0.33 + p * 0.33, pr.ry, 1.02, 0.07, 0.29), [tone, tone * 0.9, tone * 0.75]);
          }
          if ((pr.x + pr.y) % 3 === 0) W2.add(P.cyl, M(cx + 0.45, -0.2, cz + 0.45, 0, 0.07, 0.55, 0.07), [0.45, 0.4, 0.34]);
          break;
        }
        case 'tree': {
          const isMaple = (v % 3) !== 0;
          const list = isMaple ? ['MapleTree_1', 'MapleTree_2', 'MapleTree_4', 'MapleTree_5'] : ['BirchTree_4', 'BirchTree_5'];
          const name = list[(salt + (v % 2)) % list.length];    // 2 variantes por bloque como mucho
          const h0 = this.nat?.[name]?.box.max.y || 10;
          const hgt = (isMaple ? 9 : 10.5) * s;
          if (!putTree(name, M(x, 0, z, pr.ry, hgt / h0, hgt / h0, hgt / h0), null, x, z, s, v, false)) this._fallbackTree(big, x, z, s, v, false, true);
          break;
        }
        case 'deadTree': {
          const list = ['DeadTree_1', 'DeadTree_2', 'DeadTree_3', 'DeadTree_5'];
          const name = list[(salt + (v % 2)) % list.length];
          const h0 = this.nat?.[name]?.box.max.y || 8;
          const hgt = 7.5 * s;
          if (!putTree(name, M(x, -0.25, z, pr.ry, hgt / h0, hgt / h0, hgt / h0, jit, -jit), [0.55, 0.52, 0.45], x, z, s, v, true)) this._fallbackTree(big, x, z, s, v, true, true);
          break;
        }
        case 'bush': {
          const list = ['Bush', 'Bush_Large', 'Bush_Small'];
          const name = list[(salt + (v % 2)) % 3];
          if (!put(this.nat, name, M(x, 0, z, pr.ry, 0.8 * s, 0.8 * s, 0.8 * s), null, false)) acc(big, 'plant').add(P.sph, M(x, 0.5 * s, z, 0, 0.9 * s, 0.7 * s, 0.9 * s), [0.45, 0.6, 0.35]);
          break;
        }
        case 'fern': {
          const name = v % 3 === 0 ? 'Plant_1' : 'Fern_1';
          if (!put(this.flo, name, M(x, -0.02, z, pr.ry, 1.25 * s, 1.35 * s, 1.25 * s), null, true)) {
            for (let j = 0; j < 4; j++) acc(small, 'blade').add(P.blade, M(x, 0, z, pr.ry + j * 1.6, 0.35 * s, 1.1 * s, 1, 0.5, 0), [0.06, 0.13, 0.03], (y) => y);
          }
          break;
        }
        case 'roots': {
          const W2 = acc(small, 'wood');
          for (let j = 0; j <= v % 2; j++) {
            const off = j ? .31 : 0;
            const px = x + (pr.dy ? off : 0), pz = z + (pr.dx ? off : 0);
            const h = (j ? .82 : 1.53) * s, span = .76 + ((v >> j) % 7) * .096;
            W2.add(P.root, M(px, -.009, pz, a, .79 + .18 * Math.sin(v), h, span), [.57,.49,.35], null, .68, 1.91);
          }
          break;
        }
        case 'leaves': {
          const L = acc(small, 'plant');
          for (let j = 0; j < 3; j++) {
            const ox = (((v >> (j * 2)) % 7) / 7 - 0.5) * 0.9, oz = (((v >> (j * 3)) % 5) / 5 - 0.5) * 0.9;
            const br = 0.55 + j * 0.06;
            L.add(P.floorQ, M(x + ox, 0.02 + j * 0.004, z + oz, pr.ry + j, 0.9 * s, 1, 0.9 * s), [br * 0.55, br * 0.3, br * 0.08], null, 1.3, 1.3);
          }
          break;
        }
        case 'vines':
        case 'mossDrape': {
          const {dx,dy} = pr;
          if (Math.abs(dx)+Math.abs(dy) !== 1) break;
          const wx = Math.floor(x+dx*.5), wy = Math.floor(z+dy*.5);
          if (wx<0 || wy<0 || wx>=w.W || wy>=w.H) break;
          const i = wy*w.W+wx;
          if (w.grid[f][i] !== 1) break;
          const wh = (w.wallH[f][i] || 54)/16, moss = k === 'mossDrape';
          const hgt = moss ? 1.4+(v%4)*.45 : Math.min(wh,3+v%5);
          const top = moss ? wh-.045 : Math.min(wh-.1,(pr.z || 2)+hgt*.5);
          const bot = Math.max(.12,top-hgt);
          if (top-bot < .2) break;
          // La cortina queda dentro de una única cara maciza, incluso con viento.
          const wid = .74+(v%3)*.09;
          const tone = moss ? (pr.b === 'pantano' ? [.56,.6,.44] : [.66,.74,.54]) : [.64,.7,.54];
          acc(big,'drape').add(P.plane,M(wx+.5-dx*.53,bot,wy+.5-dy*.53,a,wid,top-bot,1),tone,
            y => (1-y)*(moss ? 1 : .6),wid/2.2,(top-bot)/2.6);
          break;
        }
        case 'reeds': {
          const B = acc(small, 'blade');
          const n = 5 + (v % 5);
          for (let j = 0; j < n; j++) {
            const ang = j * 2.39996 + v, rr = 0.12 + (j % 3) * 0.12;
            const hh = (1.1 + ((v + j * 7) % 9) * 0.12) * s;
            B.add(P.blade, M(x + Math.cos(ang) * rr, 0, z + Math.sin(ang) * rr, ang, 0.09, hh, 1, (j % 2 ? 0.12 : -0.08), 0), [0.1, 0.13, 0.04], (y) => y);
          }
          break;
        }
        case 'lightShaft': {
          // EXP-01B: en el Bosque Hundido la luz es fría y no se sabe de dónde
          // baja: cae recta desde el techo (no del sol) y es más estrecha
          const deep = pr.b === 'hundido', Sh = acc(big, 'shaft'), hgt = deep ? Math.max(6, (w.ceilH[f][Math.floor(pr.y) * w.W + Math.floor(pr.x)] || 54) / 16 - 0.3) : 14, tilt = deep ? 0.08 : 0.32;
          const col = deep ? [0.55, 0.95, 0.85] : [1, 0.92, 0.72], wid = deep ? 1.6 : 2.4;
          Sh.add(P.shaft, M(x, -0.2, z, 0.6, wid, hgt, 1, 0, tilt), col);
          Sh.add(P.shaft, M(x, -0.2, z, 0.6 + Math.PI / 2, wid, hgt, 1, tilt, 0), col);
          break;
        }
        case 'sunkenStone':
          acc(small, 'stone').add(P.boxC, M(x, 0.05, z, pr.ry, 0.9 * s, 0.55 * s, 0.6 * s, 0.25, 0.18), st.map((c) => c * 0.8));
          break;
        case 'rubble': {
          const R2 = acc(small, 'stone');
          const n = 2 + (v % 4);
          for (let j = 0; j < n; j++) {
            const ox = (((v >> j) % 7) / 7 - 0.5) * 0.8, oz = (((v >> (j + 2)) % 7) / 7 - 0.5) * 0.8, r = (0.12 + ((v >> j) % 4) * 0.07) * s;
            R2.add(P.rock, M(x + ox, r * 0.55, z + oz, j * 1.3, r, r * 0.7, r), st.map((c) => c * (0.85 + j * 0.04)));
          }
          break;
        }
        case 'column': {
          const A = acc(big, 'stone');
          const broken = v % 3 === 0, hgt = broken ? 1.6 + (v % 7) * 0.35 : Math.min(9.5, 5.5 + (v % 9) * 0.45);
          A.add(P.box, M(x, 0, z, a, 1.08, 0.35, 1.08), st);
          A.add(P.cyl, M(x, 0.35, z, a, 0.4, hgt - 0.35, 0.4), st);
          if (!broken) A.add(P.box, M(x, hgt, z, a, 0.98, 0.32, 0.98), st);
          else A.add(P.rock, M(x + 0.1, hgt + 0.05, z, v, 0.42, 0.25, 0.42), st);
          break;
        }
        case 'fallenColumn': {
          const A = acc(big, 'stone');
          const along = pr.dx ? 'z' : 'x';
          for (let j = 0; j < 3; j++) {
            const o = (j - 1) * 1.05 + jit * 2;
            const px = along === 'x' ? x + o : x, pz = along === 'z' ? z + o : z;
            // tambor tumbado (cilindro girado sobre el eje del muro)
            A.add(P.cyl, M(px, 0.38, pz, along === 'x' ? Math.PI / 2 : 0, 0.38, 0.95, 0.38, 0, Math.PI / 2 + jit), st.map((c) => c * (0.9 + j * 0.04)));
          }
          break;
        }
        case 'arch': {
          const A = acc(big, 'stone');
          const len = pr.len, H = pr.h, ax = pr.ax, ay = pr.ay;
          const spring = Math.max(3.2, H - len * 0.5);
          const seg = 9, rx = len / 2;
          const ox = pr.x + ax * rx, oz = pr.y + ay * rx;
          const vl = 1.08 * Math.PI * ((rx - 0.35) + (H - spring)) / 2 / seg;   // largo de cada dovela (sin huecos)
          const ang = ax ? 0 : -Math.PI / 2;     // el +X local sigue al eje del arco
          // pilares pegados a los muros y dovelas en semicírculo
          for (const sd of [-1, 1]) A.add(P.box, M(ox + ax * sd * (rx - 0.35), 0, oz + ay * sd * (rx - 0.35), ang, 0.7, spring, 1.0), st);
          for (let j = 0; j < seg; j++) {
            const t0 = Math.PI * (j + 0.5) / seg;
            const cx2 = -Math.cos(t0) * (rx - 0.35), cy2 = Math.sin(t0) * (H - spring);
            A.add(P.boxC, M(ox + ax * cx2, spring + cy2, oz + ay * cx2, ang, vl, 0.55, 1.0, 0, Math.PI / 2 - t0), st.map((c) => c * (0.92 + (j % 2) * 0.06)));
          }
          break;
        }
        case 'statue': {
          const A = acc(big, 'stone');
          const c2 = st.map((c) => c * 0.86);
          A.add(P.box, M(x, 0, z, a, 1.05, 0.5, 1.05), st);
          A.add(P.cylT, M(x, 0.5, z, a, 0.48 * s, 2.3 * s, 0.42 * s), c2);              // túnica
          A.add(P.sph, M(x, 0.5 + 2.45 * s, z, a, 0.32 * s, 0.4 * s, 0.34 * s), c2);      // capucha
          A.add(P.box, M(x + Math.sin(a) * 0.18, 0.5 + 1.3 * s, z + Math.cos(a) * 0.18, a, 0.6 * s, 0.35 * s, 0.25 * s), c2);  // manos juntas
          break;
        }
        case 'altar': {
          const A = acc(big, 'stone');
          A.add(P.box, M(x, 0, z, a, 1.4, 0.85, 0.8), st);
          A.add(P.box, M(x, 0.85, z, a, 1.6, 0.15, 0.95), st.map((c) => c * 1.05));
          acc(big, 'iron').add(P.cyl, M(x, 1.0, z, 0, 0.3, 0.14, 0.3), [0.55, 0.45, 0.3]);
          break;
        }
        case 'inscription':
          acc(small, 'glyph').add(P.plane, M(x - (pr.dx || 0) * 0.03, (pr.z || 1.8) - 0.5, z - (pr.dy || 0) * 0.03, a, 1.2, 0.95, 1), st);
          break;
        case 'brokenTop': {
          const wh = pr.wh || 8, A = acc(big, 'stone');
          const bx = x + (pr.dx || 0) * 0.5, bz = z + (pr.dy || 0) * 0.5;
          for (let j = 0; j < 3; j++) A.add(P.rock, M(bx + (j - 1) * 0.5, wh + 0.1 + (j % 2) * 0.2, bz, v + j, 0.45, 0.35, 0.45), st.map((c) => c * 0.9));
          break;
        }
        case 'stalactite': {
          const h0 = pr.z || 3.4, len = Math.min(h0 - 1.6, (0.6 + (v % 6) * 0.25) * s);
          acc(big, 'stone').add(P.cone, M(x, h0, z, v, 0.22 * s, len, 0.22 * s, Math.PI), [0.3, 0.28, 0.25]);   // punta abajo
          break;
        }
        case 'stalagmite':
          acc(small, 'stone').add(P.cone, M(x, -0.05, z, v, 0.32 * s, (0.6 + (v % 5) * 0.25) * s, 0.32 * s), [0.3, 0.28, 0.25]);
          break;
        case 'ceilRock':
          acc(big, 'stone').add(P.rock, M(x, (pr.z || 3.4) - 0.1, z, v, 0.8 * s, 0.35 * s, 0.8 * s), [0.26, 0.25, 0.23]);
          break;
        case 'crystal': {
          const G = acc(small, 'glow');
          const col = v % 3 === 0 ? [0.35, 0.12, 0.85] : [0.06, 0.55, 0.8];
          for (let j = 0; j < 3 + (v % 3); j++) {
            const hh = (0.35 + ((v >> j) % 4) * 0.12) * s;
            G.add(P.oct, M(x + (j - 1) * 0.12, -0.05, z + ((j % 2) - 0.5) * 0.15, j, 0.35 * s, hh, 0.35 * s, (j - 1.5) * 0.25, (j % 2 - 0.5) * 0.4), col);
          }
          break;
        }
        case 'glowcap': {
          // corro de hongos: pie claro y sombrero luminoso (cian o verde lima)
          const G = acc(small, 'glow'), Wd = acc(small, 'wood');
          const col = v % 4 === 0 ? [0.62, 0.95, 0.3] : [0.25, 0.92, 0.78];
          const n = 3 + (v % 4);
          for (let j = 0; j < n; j++) {
            const an = j * 2.39996 + v * 0.1, rr = 0.08 + (j % 3) * 0.11;
            const hh = (0.1 + ((v >> j) % 4) * 0.05) * s, cr = (0.06 + ((v >> (j + 1)) % 3) * 0.03) * s;
            const mx = x + Math.cos(an) * rr, mz = z + Math.sin(an) * rr;
            Wd.add(P.cyl, M(mx, 0, mz, 0, 0.018 * s, hh, 0.018 * s), [0.75, 0.78, 0.7]);
            G.add(P.sph, M(mx, hh, mz, an, cr, cr * 0.45, cr), col);
          }
          break;
        }
        case 'hangRoots': {
          // haz de raíces que baja del techo y se deshilacha (nunca hasta el suelo)
          const h0 = pr.z || 6, Wd = acc(big, 'wood');
          const n = 3 + (v % 4);
          for (let j = 0; j < n; j++) {
            const ox = (((v >> j) % 7) / 7 - 0.5) * 0.9, oz = (((v >> (j + 2)) % 7) / 7 - 0.5) * 0.9;
            const len = Math.min(h0 - 2.3, (1.2 + ((v >> j) % 6) * 0.55) * s * (h0 > 10 ? 2.4 : 1));   // bajo techos altos, más largas
            if (len <= 0.3) continue;
            Wd.add(P.cone, M(x + ox, h0 + 0.05, z + oz, v + j, (0.07 + (j % 3) * 0.03) * s, len, (0.07 + (j % 3) * 0.03) * s, Math.PI, (j % 2 - 0.5) * 0.12), [0.32, 0.27, 0.2]);
          }
          break;
        }
        case 'merlon': {
          const h = pr.h || 8;
          // 1,8 u de almena y ~1,2 de hueco (una cada 3 u)
          acc(big, 'stone').add(P.box, M(pr.x + (pr.dx || 0) * 0.45, h, pr.y + (pr.dy || 0) * 0.45, 0, pr.dx ? 0.9 : 1.8, 1.1, pr.dy ? 0.9 : 1.8), st.map((c) => c * 0.95));
          break;
        }
        case 'brazier': {
          const I = acc(big, 'iron');
          for (let j = 0; j < 3; j++) { const an = j * 2.094; I.add(P.cyl, M(x + Math.cos(an) * 0.25, 0, z + Math.sin(an) * 0.25, 0, 0.035, 1.05, 0.035, Math.cos(an) * 0.2, -Math.sin(an) * 0.2), [0.4, 0.38, 0.36]); }
          I.add(P.cylT, M(x, 1.22, z, 0, 0.42, 0.3, 0.42, Math.PI, 0), [0.45, 0.4, 0.36]);   // cuenco (boca arriba)
          const G = acc(big, 'glow');
          G.add(P.rock, M(x, 1.18, z, v, 0.33, 0.08, 0.33), [1, 0.42, 0.12]);
          // Carbones y lenguas inclinadas, agrupados con el hierro y el brillo existentes.
          for (let j = 0; j < 6; j++) {
            const a = j * Math.PI / 3, dx = Math.cos(a), dz = Math.sin(a);
            I.add(P.cyl, M(x+.31*dx,1.15,z+.31*dz,0,.022,.27,.022), [.31,.26,.21]);
            G.add(P.sph, M(x+.14*dx,1.38,z+.14*dz,0,.107,.18+.07*Math.sin(a+v),.095,-.32*dz,.32*dx), [1,.29,.042]);
          }
          G.add(P.sph, M(x,1.47,z,0,.115,.296,.11,.14,-.17), [1,.79,.34]);
          break;
        }
        case 'banner': {
          const z0 = Math.min((pr.wh || 8) - 0.4, Math.max(3.4, pr.z || 3.6));
          const px = x - (pr.dx || 0) * 0.08, pz = z - (pr.dy || 0) * 0.08;
          acc(big, 'wood').add(P.cyl, M(px, z0, pz, 0, 0.04, 0.04, 0.04), [0.4, 0.3, 0.2]);
          acc(big, 'wood').add(P.boxC, M(px, z0, pz, a, 1.2, 0.07, 0.07), [0.38, 0.3, 0.22]);
          const col = v % 3 === 0 ? [0.2, 0.025, 0.02] : v % 3 === 1 ? [0.14, 0.09, 0.03] : [0.04, 0.045, 0.07];
          acc(big, 'cloth').add(P.ban, M(px, z0, pz, a, 1.0, 2.2, 1), col, (y) => -y * 0.8);
          break;
        }
        case 'grate': {
          const I = acc(big, 'iron'), z0 = Math.max(2.2, pr.z || 2.4);
          const px = x - (pr.dx || 0) * 0.04, pz = z - (pr.dy || 0) * 0.04;
          I.add(P.boxC, M(px, z0, pz, a, 1.1, 0.75, 0.06), [0.12, 0.12, 0.12]);
          for (let j = -2; j <= 2; j++) {
            const off = j * 0.2;
            I.add(P.boxC, M(px + Math.cos(a) * off - (pr.dx || 0) * 0.03, z0, pz - Math.sin(a) * off - (pr.dy || 0) * 0.03, a, 0.05, 0.8, 0.06), [0.42, 0.38, 0.34]);
          }
          break;
        }
        case 'weaponRack': {
          const I = acc(big, 'iron'), W2 = acc(big, 'wood');
          W2.add(P.boxC, M(x, 1.0, z, a, 1.3, 0.08, 0.12), [0.4, 0.32, 0.24]);
          for (let j = 0; j < 4; j++) {
            const off = (j - 1.5) * 0.3;
            I.add(P.boxC, M(x + Math.cos(a) * off, 0.85, z - Math.sin(a) * off, a, 0.04, 1.7, 0.04, 0.18, 0), [0.5, 0.46, 0.42]);
          }
          break;
        }
        case 'armorPile': {
          const I = acc(small, 'iron');
          I.add(P.sph, M(x, 0.2, z, v, 0.24, 0.2, 0.26), [0.5, 0.46, 0.42]);
          I.add(P.boxC, M(x + 0.3, 0.1, z + 0.1, v, 0.5, 0.15, 0.4, 0.2, 0), [0.45, 0.42, 0.38]);
          I.add(P.boxC, M(x - 0.25, 0.06, z - 0.15, v * 2, 0.3, 0.1, 0.5), [0.4, 0.36, 0.32]);
          break;
        }
        default: break;
      }
    }
    // barro de las cavernas (en el pantano ya lo pinta el suelo)
    const xs = ix * CH, ys = iy * CH;
    const Tr = bio.terrain[f], B = w.biome[f];
    for (let y = ys; y < Math.min(w.H, ys + CH); y++) for (let x = xs; x < Math.min(w.W, xs + CH); x++) {
      const i = y * w.W + x;
      if (Tr[i] === TERRAIN.MUD && B[i] !== 6) {
        const tn = 0.035 + ((x * 5 + y * 3) % 4) * 0.004;
        acc(small, 'blade').add(P.floorQ, M(x + 0.5, 0.025, y + 0.5), [tn, tn * 0.9, tn * 0.75]);
      }
    }

    // mallas
    const g = new THREE.Group(); g.name = `bio:${f}:${ix}:${iy}`;
    const gBig = new THREE.Group(), gSmall = new THREE.Group();
    g.add(gBig, gSmall);
    let gTrees = null, gFar = null;
    if (lod && Object.keys(far).length) { gTrees = new THREE.Group(); gFar = new THREE.Group(); gFar.visible = false; g.add(gTrees, gFar); }
    const castK = new Set(['stone', 'wood', 'iron']);
    const mk = (set, parent, shadow) => {
      for (const [name, A] of Object.entries(set)) {
        if (A.empty) continue;
        const mesh = new THREE.Mesh(A.build(), this.mats[name]);
        mesh.receiveShadow = name !== 'glow' && name !== 'shaft' && name !== 'water';
        mesh.castShadow = shadow && this.shadows && castK.has(name);
        if (name === 'shaft') mesh.renderOrder = 5;
        if (name === 'water') mesh.renderOrder = 1;
        parent.add(mesh);
      }
    };
    mk(big, gBig, true); mk(small, gSmall, false);
    if (gFar) mk(far, gFar, false);
    const tint = new THREE.Color();
    for (const e of inst.values()) {
      const parts = e.lib === this.nat ? e.lib[e.name] : e.lib[e.name].parts;
      for (const part of parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, e.list.length);
        e.list.forEach(([m4, c], i) => { im.setMatrixAt(i, m4); if (c) im.setColorAt(i, tint.setRGB(c[0], c[1], c[2])); });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        const leaf = !!part.mat.alphaTest;
        im.castShadow = !e.small && this.shadows && (!leaf || this.R.profile?.leafShadows);
        im.receiveShadow = !leaf;
        im.userData.sharedGeo = true;
        (e.small ? gSmall : e.tree && gTrees ? gTrees : gBig).add(im);
      }
    }
    return { g, big: gBig, small: gSmall, trees: gTrees, far: gFar, data, f, ix, iy };
  }

  /** Árbol propio si no llegó el paquete de naturaleza (sin red). */
  // full: árbol completo de sustituto (sin paquete); sin él, la versión barata de lejos (LOD)
  _fallbackTree(big, x, z, s, v, dead, full = false) {
    const P = prims();
    const W2 = big.wood || (big.wood = new Acc(false));
    const tr = (full ? 0.2 : 0.3) * s;
    W2.add(P.cylT, M(x, 0, z, 0, tr, (dead ? 6 : 5) * s, tr), dead ? [0.42, 0.4, 0.36] : [0.5, 0.42, 0.32]);
    if (full) {
      // dos o tres ramas inclinadas (variación fija por árbol, sin gastar azar)
      for (let j = 0; j < (dead ? 3 : 2); j++) {
        const a = v * 2.39 + j * 2.1, h = (dead ? 3.2 : 2.6) * s + j * 0.7 * s;
        W2.add(P.cylT, M(x + Math.cos(a) * 0.12 * s, h, z + Math.sin(a) * 0.12 * s, -a, 0.12 * s, 2.2 * s, 0.12 * s, 0.75, 0), dead ? [0.4, 0.38, 0.34] : [0.48, 0.4, 0.3]);
      }
    }
    if (dead) return;
    const L = big.plant || (big.plant = new Acc(true));
    for (let j = 0; j < 4; j++) L.add(P.plane, M(x, 3.2 * s, z, j * 0.785 + v, 4.2 * s, 4.6 * s, 1), [0.5, 0.65, 0.38], (y) => y * 0.5);
    if (!full) return;
    // copa más llena: un segundo piso más estrecho y algo girado, y otro tono
    for (let j = 0; j < 3; j++) L.add(P.plane, M(x, 5.3 * s, z, j * 1.047 + v + 0.4, 3.0 * s, 3.4 * s, 1), [0.44, 0.6, 0.34], (y) => y * 0.5);
  }
}

/** Cuántas instancias/caras dibuja hoy un tipo (para las pruebas). */
export function dressKindsOf(world, f, ix, iy) {
  const out = {};
  for (const p of world.bio?.chunk(f, ix, iy).props || []) out[p.k] = (out[p.k] || 0) + 1;
  return out;
}


/* ---------------------------------------------------------- partículas */
// aspecto y movimiento de cada clase de partícula del catálogo
const PK = {
  pollen:    { col: [1.0, 0.95, 0.7], size: 0.07, add: false, op: 0.55, rise: 0.05, drift: 0.25, glow: 0 },
  fireflies: { col: [0.75, 1.0, 0.35], size: 0.12, add: true, op: 0.95, rise: 0.0, drift: 0.5, glow: 1 },
  midges:    { col: [0.12, 0.12, 0.1], size: 0.045, add: false, op: 0.7, rise: 0.0, drift: 1.4, glow: 0, swarm: 1 },
  dust:      { col: [0.9, 0.85, 0.75], size: 0.05, add: false, op: 0.35, rise: -0.02, drift: 0.12, glow: 0 },
  ash:       { col: [0.55, 0.55, 0.55], size: 0.06, add: false, op: 0.5, rise: -0.18, drift: 0.3, glow: 0 },
  embers:    { col: [1.0, 0.45, 0.12], size: 0.08, add: true, op: 0.9, rise: 0.45, drift: 0.35, glow: 1 },
  // EXP-01B: esporas del Bosque Hundido (suben despacio y brillan un poco)
  spores:    { col: [0.55, 1.0, 0.82], size: 0.055, add: true, op: 0.75, rise: 0.04, drift: 0.16, glow: 1 },
};
const PR = 18;          // radio (u) de la nube alrededor de la cámara

/** Una nube de partículas del bioma donde está el corredor (de día/de noche). */
export class BiomeParticles {
  constructor(scene, max = 100) {
    this.max = max;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.ph = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setDrawRange(0, 0);
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, size: 0.08, sizeAttenuation: true });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false; this.pts.name = 'biomeParticles'; this.pts.renderOrder = 6;
    scene.add(this.pts);
    this.kind = null; this.n = 0; this.fade = 0;
  }
  setMax(max) { this.cap = Math.min(this.max, max); }
  /** kind/n del catálogo; mul = densidad del perfil y de «efectos ambientales». */
  update(dt, cam, spec, mul, w, f) {
    const want = spec && PK[spec.kind] ? spec.kind : null;
    if (want !== this.kind) {
      // cambia de clase: se apaga y vuelve a nacer con la nueva
      this.fade -= dt * 1.5;
      if (this.fade <= 0 || !this.kind) { this.kind = want; this.fade = 0; if (want) this._spawnAll(cam, PK[want]); }
    } else if (want) this.fade = Math.min(1, this.fade + dt * 0.8);
    const K = this.kind ? PK[this.kind] : null;
    const n = K ? Math.min(this.cap ?? this.max, Math.round((spec?.n || 0) * mul)) : 0;
    this.n = n;
    this.pts.geometry.setDrawRange(0, n);
    this.pts.visible = n > 0 && this.fade > 0.01;
    if (!this.pts.visible) return;
    const m = this.mat;
    m.color.setRGB(K.col[0], K.col[1], K.col[2]);
    m.size = K.size; m.opacity = K.op * this.fade;
    const blend = K.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (m.blending !== blend) { m.blending = blend; m.needsUpdate = true; }
    const t = performance.now() * 0.001, P = this.pos, V = this.vel;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      let x = P[j], y = P[j + 1], z = P[j + 2];
      const ph = this.ph[i];
      x += (V[j] + Math.sin(t * 0.7 + ph) * K.drift) * dt;
      z += (V[j + 2] + Math.cos(t * 0.6 + ph * 1.3) * K.drift) * dt;
      y += (K.rise + Math.sin(t * 1.3 + ph) * 0.12 * K.drift) * dt;
      if (K.swarm) { x += Math.sin(t * 9 + ph * 7) * 0.03; z += Math.cos(t * 8 + ph * 5) * 0.03; }
      // fuera de la nube (o dentro de un muro): renace al otro lado
      const dx = x - cam.x, dz = z - cam.z;
      if (dx * dx + dz * dz > PR * PR || y < 0.1 || y > 7 || (w && w.isBlocked?.(f, Math.floor(x), Math.floor(z)))) {
        this._spawn(i, cam, K);
        continue;
      }
      P[j] = x; P[j + 1] = y; P[j + 2] = z;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
  _spawnAll(cam, K) { for (let i = 0; i < this.max; i++) this._spawn(i, cam, K); }
  _spawn(i, cam, K) {
    const j = i * 3, a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * PR * 0.95;
    this.pos[j] = cam.x + Math.cos(a) * r; this.pos[j + 2] = cam.z + Math.sin(a) * r;
    this.pos[j + 1] = K && K.rise > 0.2 ? 0.3 + Math.random() * 1.5 : 0.4 + Math.random() * (K?.swarm ? 2 : 4.5);
    this.vel[j] = (Math.random() - 0.5) * 0.2; this.vel[j + 2] = (Math.random() - 0.5) * 0.2;
    this.ph[i] = Math.random() * 100;
  }
  dispose() { this.pts.parent?.remove(this.pts); this.pts.geometry.dispose(); this.mat.map.dispose(); this.mat.dispose(); }
}
