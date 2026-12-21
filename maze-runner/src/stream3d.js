/* =============================================================
   Misión 3 — Carga dinámica de las Ruinas Exteriores.

   La Región 1 se sigue construyendo entera al empezar (como siempre). Lo
   nuevo se construye por bloques de 48×48 u (los mismos de la oclusión) sólo
   cerca de la cámara, y se libera de verdad al alejarse:
   · se pide un bloque cuando entra en el plano lejano + un margen del perfil
     (la niebla borra todo lo que hay más allá: no hay "pop" visible);
   · se construye con un presupuesto de milisegundos por fotograma (perfil):
     nunca más de lo que cabe, el más cercano primero (sin tirones);
   · se libera al pasar el plano lejano + margen + 48 u (histéresis: no se
     construye y destruye en el borde) o si se supera el tope del perfil;
   · al liberarlo se hace dispose() de todas sus geometrías; los materiales y
     texturas son los compartidos del renderer (no se duplican);
   · cada malla lleva su bloque (userData.cx/cy) para la oclusión y los muros
     entran en los colisionadores de la cámara mientras existen.

   Los portones, cofres, palancas, vetas, restos y refugios de cada bloque se
   dibujan aquí también, y reflejan el estado persistente (abierto, saqueado…).
   ============================================================= */
import { vestirCofre, soltarCofre } from './tripo02props.js';
import * as THREE from '../vendor/three.module.js';
import { T, FL, DIL } from './world.js';
import { buildWallDecor } from './walldecor.js';
import { VIS_CHUNK } from './visibility.js';
import { hashString } from './rng.js';
import { buildRemains, disposeExploreObject } from './explore3d.js';
import { buildExProp, animateExProp, decorateSecretGate, exSharedGeos, mergeStatic } from './discovery3d.js';
import { buildRefugio, animateRefugio } from './refugios3d.js';

const CH = VIS_CHUNK;

/* ---------------------------------------------------------- accesorios */
let PM = null;
function propMats() {
  if (PM) return PM;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  PM = {
    wood: std({ color: 0x6b4a2b }), woodDark: std({ color: 0x3f2a18 }),
    iron: std({ color: 0x3a3c40, metalness: 0.6, roughness: 0.55 }), rust: std({ color: 0x6e3b22, metalness: 0.3, roughness: 0.8 }),
    stone: std({ color: 0x8a8174 }), ember: new THREE.MeshBasicMaterial({ color: 0xff8a3a }),
    gold: std({ color: 0xc9a24a, metalness: 0.7, roughness: 0.35 }),
    ore: { hierro: std({ color: 0x6f7378, metalness: 0.5, roughness: 0.5 }), cuero: std({ color: 0x7a4f30 }), circuito: std({ color: 0x2f6a4a, metalness: 0.4, roughness: 0.4 }), aguijon: std({ color: 0x4a3a2a }) },
    crack: new THREE.MeshBasicMaterial({ color: 0x0d0b09, transparent: true, opacity: 0.85, depthWrite: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.0, depthWrite: false }),
    sealed: std({ color: 0x2a2d31, metalness: 0.75, roughness: 0.45 }),
  };
  for (const m of [PM.wood, PM.woodDark, PM.iron, PM.rust, PM.stone, PM.gold, PM.sealed, ...Object.values(PM.ore)]) m.userData.shared = true;
  return PM;
}
let PG = null;
function propGeos() {
  if (PG) return PG;
  PG = {
    box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10), rock: new THREE.DodecahedronGeometry(0.5, 0),
    plane: new THREE.PlaneGeometry(1, 1),
  };
  return PG;
}
const SHARED_GEOS = () => new Set([...Object.values(propGeos()), ...exSharedGeos()]);

function mesh(geo, mat, x, y, z, sx, sy, sz, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Cofre: caja con flejes de hierro y tapa que se abre al saquearlo. */
function buildChest(p) {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  mesh(G.box, M.wood, 0, 0.32, 0, 1.1, 0.64, 0.7, g);
  for (const x of [-0.42, 0.42]) mesh(G.box, M.iron, x, 0.33, 0, 0.08, 0.66, 0.72, g);
  const lid = new THREE.Group(); lid.position.set(0, 0.64, -0.35); g.add(lid);
  mesh(G.box, M.woodDark, 0, 0.1, 0.35, 1.12, 0.2, 0.72, lid);
  mesh(G.box, M.gold, 0, 0.0, 0.72, 0.14, 0.16, 0.05, lid);
  g.userData.lid = lid;
  if (p.tier >= 3) mesh(G.box, M.rust, 0, 0.02, 0, 1.3, 0.04, 0.9, g);
  vestirCofre(g, 1.1);   // M13: el cofre de Tripo 02 cuando llega
  return g;
}
/** Veta de material: piedras con el color del recurso. */
function buildMat(p) {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  const mat = M.ore[p.mat] || M.ore.hierro;
  const seed = hashString(p.id);
  for (let k = 0; k < 4; k++) {
    const a = ((seed >> (k * 3)) & 7) / 8 * Math.PI * 2, r = 0.25 + k * 0.12, s = 0.32 - k * 0.04;
    const m = mesh(G.rock, k === 0 ? M.stone : mat, Math.cos(a) * r, s * 0.45, Math.sin(a) * r, s * 1.2, s, s * 1.1, g);
    m.rotation.set(a, a * 2, 0);
  }
  return g;
}
/** Palanca: poste de piedra con un brazo de hierro (arriba = cerrada). */
function buildLever() {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  mesh(G.box, M.stone, 0, 0.55, 0, 0.45, 1.1, 0.45, g);
  const arm = new THREE.Group(); arm.position.set(0, 1.05, 0.25); g.add(arm);
  mesh(G.cyl, M.iron, 0, 0.35, 0, 0.07, 0.7, 0.07, arm);
  mesh(G.box, M.woodDark, 0, 0.72, 0, 0.16, 0.16, 0.16, arm);
  g.userData.arm = arm;
  return g;
}
/** Refugio: círculo de piedras con brasas y un madero para sentarse. */
function buildRefuge() {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; mesh(G.rock, M.stone, Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7, 0.32, 0.24, 0.3, g); }
  const e = new THREE.Mesh(G.rock, M.ember); e.position.set(0, 0.08, 0); e.scale.set(0.6, 0.15, 0.6); g.add(e);
  mesh(G.cyl, M.woodDark, 0, 0.2, 1.6, 0.3, 1.6, 0.3, g).rotation.z = Math.PI / 2;
  return g;
}
/** Cartel junto a una reja o compuerta. */
function buildSign() {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  mesh(G.box, M.woodDark, 0, 0.7, 0, 0.12, 1.4, 0.12, g);
  mesh(G.box, M.wood, 0, 1.3, 0.05, 0.8, 0.45, 0.06, g);
  return g;
}
/** Grieta: una sombra quebrada en el suelo junto al muro hueco. */
function buildCrack(p) {
  const M = propMats(), G = propGeos(), g = new THREE.Group();
  const seed = hashString(p.id);
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Mesh(G.plane, M.crack);
    m.rotation.x = -Math.PI / 2; m.rotation.z = (((seed >> k) & 15) / 16) * Math.PI;
    m.position.set((k - 2) * 0.22, 0.015 + k * 0.001, ((seed >> (k + 4)) & 3) * 0.1 - 0.15);
    m.scale.set(0.7, 0.06, 1);
    g.add(m);
  }
  return g;
}

/* ---------------------------------------------------------- la clase */
export class SectorStream {
  /** R: el Renderer de render3d; fns: { buildFloorGeoms, buildWallGeoms, buildDoorHalf }. */
  constructor(R, fns) {
    this.R = R; this.fns = fns;
    this.roots = [new THREE.Group(), new THREE.Group()];
    this.roots[0].name = 'ruinas'; this.roots[1].name = 'criptas';
    for (const r of this.roots) R.scene.add(r);
    this.world = null;
    this.cells = [];             // bloques candidatos de la expansión
    this.loaded = new Map();     // clave → { cell, group, meshes, colliders, doors, props, bytes }
    this.queue = [];
    this.t = 0;
    this.stats = { built: 0, freed: 0, buildMs: 0, buildMax: 0, lastMs: 0, bytes: 0, loaded: 0, queue: 0, sectors: [], loadR: 0 };
  }

  /** Mundo nuevo: libera todo y calcula qué bloques tienen contenido nuevo. */
  setWorld(world) {
    this.clear();
    this.world = world;
    this.cells = []; this.cellKeys = null;
    if (!world?.r1 || world.W === world.r1.W && world.H === world.r1.H) return;
    const W = world.W, H = world.H, R1 = world.r1;
    const ncx = Math.ceil(W / CH), ncy = Math.ceil(H / CH);
    // puntos de los espacios interiores de la R1 (sala y bocas)
    const r1h = [];
    for (const h of world.r1Hollow?.list || []) for (const c of [...h.cells, ...h.doors]) r1h.push({ floor: h.floor, cx: c[0] * DIL + 3, cy: c[1] * DIL + 3 });
    for (let f = 0; f < 2; f++) {
      const g = world.grid[f];
      for (let cy = 0; cy < ncy; cy++) for (let cx = 0; cx < ncx; cx++) {
        const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(W, x0 + CH), y1 = Math.min(H, y0 + CH);
        // el bloque menos la Región 1 (que ya está construida): hasta 2 rectángulos
        const rects = [];
        if (x1 <= R1.x1 && y1 <= R1.y1) {
          // EXP-01B.1: dentro de la Región 1 (ya construida entera) solo se
          // piden los bloques con un espacio interior: su portón oculto, su
          // cara enrasada y lo que hay dentro (sin geometría de muro ni suelo)
          if (r1h.some((h) => h.floor === f && h.cx >= x0 && h.cy >= y0 && h.cx < x1 && h.cy < y1)) this.cells.push({ key: `${f}:${cx}:${cy}`, f, cx, cy, x0, y0, x1, y1, rects: [], r1Only: true });
          continue;
        }
        if (x0 >= R1.x1 || y0 >= R1.y1) rects.push({ x0, y0, x1, y1 });
        else {
          if (x1 > R1.x1) rects.push({ x0: R1.x1, y0, x1, y1: Math.min(y1, R1.y1) });
          if (y1 > R1.y1) rects.push({ x0, y0: R1.y1, x1, y1 });
        }
        // ¿hay algo que dibujar? (suelo, puerta, escalera o muro con cara al aire)
        let any = false;
        for (const r of rects) {
          for (let y = Math.max(0, r.y0 - 1); y < Math.min(H, r.y1 + 1) && !any; y++) for (let x = Math.max(0, r.x0 - 1); x < Math.min(W, r.x1 + 1); x++) if (g[y * W + x] !== T.WALL) { any = true; break; }
        }
        if (!any) continue;
        this.cells.push({ key: `${f}:${cx}:${cy}`, f, cx, cy, x0, y0, x1, y1, rects });
      }
    }
    this.cellKeys = new Set(this.cells.map((c) => c.key));
  }

  /** f7c4: ¿están construidos los muros y el suelo de TODO el rectángulo?
      (los bloques sin nada nuevo o de la Región 1 cuentan como listos) */
  rectReady(f, x0, y0, x1, y1) {
    if (!this.cellKeys?.size) return true;
    const ax = Math.floor(x0 / CH), bx = Math.floor((x1 - 0.001) / CH), ay = Math.floor(y0 / CH), by = Math.floor((y1 - 0.001) / CH);
    for (let cy = ay; cy <= by; cy++) for (let cx = ax; cx <= bx; cx++) {
      const k = `${f}:${cx}:${cy}`;
      if (this.cellKeys.has(k) && !this.loaded.has(k)) return false;
    }
    return true;
  }

  clear() {
    for (const [, L] of this.loaded) this._free(L);
    this.loaded.clear();
    this.queue = [];
    this.t = 0;          // EXP-01 §8: el siguiente fotograma vuelve a pedir lo cercano (sin esperar 0,25 s al vacío)
  }

  dispose() { this.clear(); for (const r of this.roots) this.R.scene.remove(r); }

  /** Cada fotograma: decide qué hace falta, construye dentro del presupuesto y anima portones/accesorios. */
  /** opts.maxR: tope del radio de carga (la cinemática del título lo usa). */
  update(game, dt, opts = null) {
    const w = game.world;
    if (w !== this.world) this.setWorld(w);
    if (!this.cells.length) return;
    const p = game.player, cam = this.R.camera.position, prof = this.R.profile || {};
    const f = p.floor;
    for (let k = 0; k < 2; k++) this.roots[k].visible = k === f && !game.escape?.active;
    this.t -= dt;
    // un salto (escotilla, reaparición, cambio de piso) no espera al siguiente
    // repaso: lo cercano tiene que construirse ya
    if (this._sf !== f || Math.hypot(p.x - (this._sx ?? p.x), p.y - (this._sy ?? p.y)) > 24) this.t = 0;
    if (this.t <= 0) {
      this.t = 0.25; this._sx = p.x; this._sy = p.y; this._sf = f;
      // radio seguro (siempre cargado: nada asoma de golpe al doblar una
      // esquina) + lo que la oclusión ve más lejos, hasta el plano lejano
      const loadR = Math.min(opts?.maxR ?? Infinity, Math.max(70, this.R.camera.far + (prof.streamMargin ?? 32)));
      const nearR = Math.min(loadR, prof.streamNear ?? 120);
      const freeR = loadR + 48;
      const R = this.R, vis = R.occlusion && R._visOn && R._visFloor === f && R._visLast && R._visWorld === w ? R._visLast : null;
      const now = performance.now();
      this.stats.loadR = Math.round(loadR); this.stats.nearR = nearR;
      const want = [];
      // distancia al jugador (la cámara va suavizada y llega tarde tras un salto
      // de escotilla o un teletransporte de prueba) y a la cámara: la menor
      const d1 = (c, x, z) => Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - z, 0, z - c.y1));
      // EXTRA (corrección): si la cámara está lejos del jugador es un corte de
      // plano (la del título al empezar la partida, una cinemática): no se
      // carga nada alrededor de una cámara que está a punto de saltar
      const camNear = Math.hypot(cam.x - p.x, cam.z - p.y) < 40;
      const dist = camNear ? (c) => Math.min(d1(c, p.x, p.y), d1(c, cam.x, cam.z)) : (c) => d1(c, p.x, p.y);
      for (const c of this.cells) {
        const d = dist(c);
        c.d = d;
        const L = this.loaded.get(c.key);
        const seen = c.f === f && d < loadR && (d < nearR || !vis || vis.chunkVisible(c.cx, c.cy));
        if (seen) c.seenAt = now;
        if (L) {
          // otro piso: se suelta a los 8 s; lejos: pasado el margen, o fuera
          // del radio seguro y sin verse durante 4 s
          if (c.f !== f) { L.away = (L.away || 0) + 0.25; if (L.away > 8) this._unload(c.key); }
          else { L.away = 0; if (d > freeR || (d > nearR + 48 && now - (c.seenAt || 0) > 4000)) this._unload(c.key); }
        } else if (seen) want.push(c);
      }
      want.sort((a, b) => a.d - b.d);
      this.queue = want;
      // tope del perfil: fuera lo más lejano (nunca algo a la vista)
      const max = prof.streamMax ?? 110;
      if (this.loaded.size > max) {
        const far = [...this.loaded.values()].filter((L) => L.cell.d > loadR * 0.6 || L.cell.f !== f).sort((a, b) => (b.cell.f !== f) - (a.cell.f !== f) || b.cell.d - a.cell.d);
        for (const L of far.slice(0, this.loaded.size - max)) this._unload(L.cell.key);
      }
    }
    // construir dentro del presupuesto (al menos uno si hay algo muy cerca)
    const budget = opts?.budget ?? prof.streamMs ?? 3;
    const t0 = performance.now();
    while (this.queue.length) {
      const c = this.queue[0];
      if (this.loaded.has(c.key)) { this.queue.shift(); continue; }
      const urgent = c.d < 40;
      if (performance.now() - t0 > budget && !urgent) break;
      // EXP-01 §8: lo que toca al jugador o a la cámara (< 12 u) se construye
      // siempre en este fotograma, sea cual sea el presupuesto: nunca el vacío
      if (performance.now() - t0 > budget * 4 && c.d >= 12) break;
      this.queue.shift();
      this._build(c);
    }
    // accesorios pendientes, del bloque más cercano primero
    if (performance.now() - t0 < budget) {
      const withProps = [...this.loaded.values()].filter((L) => L.pending.length).sort((a, b) => (a.cell.d ?? 0) - (b.cell.d ?? 0));
      for (const L of withProps) {
        while (L.pending.length && performance.now() - t0 < budget) this._buildProp(L);
        if (performance.now() - t0 >= budget) break;
      }
    }
    this.stats.queue = this.queue.length;
    this.stats.loaded = this.loaded.size;
    this._animate(game, dt);
  }

  /** ¿Está construido el bloque que contiene (x, y) en el piso f? */
  isLoadedAt(f, x, y) { return this.loaded.has(`${f}:${Math.floor(x / CH)}:${Math.floor(y / CH)}`) || !this.cells.some((c) => c.f === f && c.cx === Math.floor(x / CH) && c.cy === Math.floor(y / CH)); }

  /** Sectores con algo construido (para depuración y pruebas). */
  loadedSectors() {
    const w = this.world, set = new Set();
    for (const [, L] of this.loaded) {
      const c = L.cell;
      for (const s of w.sectors || []) {
        if (s.floor !== c.f) continue;
        const r = s.rect;
        if (c.x0 < r.x0 + r.w && c.x1 > r.x0 && c.y0 < r.y0 + r.h && c.y1 > r.y0) set.add(s.id);
      }
    }
    return [...set];
  }

  _build(c) {
    const t0 = performance.now();
    const R = this.R, w = this.world, f = c.f, fns = this.fns;
    const grp = new THREE.Group();
    grp.name = 'bloque ' + c.key;
    const meshes = [], colliders = [], doors = [], props = [], L0 = {};
    const tag = (m) => { m.userData.cx = c.cx; m.userData.cy = c.cy; meshes.push(m); grp.add(m); return m; };
    for (const rect of c.rects) {
      for (const [, qb] of fns.buildFloorGeoms(w, f, false, rect)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        geo.computeBoundingSphere();
        const m = tag(new THREE.Mesh(geo, R.floorMat[qb.bio] || R.floorMat[1]));
        m.receiveShadow = true;
      }
      if (f === FL.UNDER) {
        for (const [, qb] of fns.buildFloorGeoms(w, f, true, rect)) {
          const geo = qb.toGeometry(); if (!geo) continue;
          tag(new THREE.Mesh(geo, R.ceilMat[qb.bio] || R.ceilMat[4]));
        }
      }
      for (const [, qb] of fns.buildWallGeoms(w, f, rect)) {
        const geo = qb.toGeometry(); if (!geo) continue;
        geo.computeBoundingSphere();
        const m = tag(new THREE.Mesh(geo, R.wallMat[qb.bio] || R.wallMat[3]));
        m.castShadow = true; m.receiveShadow = true;
        m.userData.gridWall = true;   // EXP-01: la cámara lo cubre con la rejilla (camvol)
        colliders.push(m);
      }
      for (const m of buildWallDecor(w, f, { rect, seed: hashString(`${w.seed}:decor:${c.key}:${rect.x0}:${rect.y0}`) })) tag(m);
    }
    // portones de los enlaces cuya celda cae en este bloque
    // (M4B: las salas secretas también tienen portón, en cualquier planta)
    {
      for (const g of w.gates || []) {
        if ((g.floor ?? FL.SURFACE) !== f) continue;
        if (g.x < c.x0 || g.y < c.y0 || g.x >= c.x1 || g.y >= c.y1) continue;
        const i = g.y * w.W + g.x;
        const h = (w.wallH[f][i] || 160) / 16;
        const holder = new THREE.Group();
        holder.position.set(g.x + DIL / 2, 0, g.y + DIL / 2);
        if (g.axis !== 'v') holder.rotation.y = -Math.PI / 2;
        const halves = [];
        const mat = g.kind === 'sealed' ? propMats().sealed : g.kind === 'locked' || g.kind === 'oneway' ? propMats().rust : (R.wallMat[w.biome[f][i]] || R.wallMat[3]);
        for (const side of [-1, 1]) {
          const m = new THREE.Mesh(fns.buildDoorHalf(side, h), mat);
          m.castShadow = true; m.receiveShadow = true;
          m.userData = { door: g, side, cx: c.cx, cy: c.cy };
          holder.add(m); doors.push(m); colliders.push(m); meshes.push(m); halves.push(m);
        }
        if (g.ex) decorateSecretGate(halves, g, h);   // M4B: la pista sutil del muro secreto
        // EXP-01: portón enrasado de un espacio interior: mientras está cerrado,
        // una cara de muro idéntica a la de al lado tapa la boca
        if (g.flush && fns.buildFlushPatch) {
          const vm = new THREE.Mesh(fns.buildFlushPatch(g, h), R.wallMat[w.biome[f][i]] || R.wallMat[3]);
          vm.castShadow = true; vm.receiveShadow = true;
          vm.userData = { veneer: g, cx: c.cx, cy: c.cy };
          grp.add(vm); meshes.push(vm); (L0.veneers ||= []).push(vm);
        }
        grp.add(holder);
      }
    }
    // puntos de interés de este bloque: se construyen después, uno a uno y
    // dentro del presupuesto (los restos de un explorador cuestan varios ms)
    const inC = (p) => p.floor === f && p.x >= c.x0 && p.y >= c.y0 && p.x < c.x1 && p.y < c.y1;
    const pending = (w.pois || []).filter(inC);
    // M4B: puntos de interés y peligros de la exploración (src/discovery3d.js)
    if (w.ex) { for (const p of w.ex.pois) if (inC(p)) pending.push({ ex: p }); for (const h of w.ex.hazards) if (inC(h)) pending.push({ ex: h, hz: true }); }
    this.roots[f].add(grp);
    let bytes = 0;
    for (const m of meshes) for (const a of Object.values(m.geometry?.attributes || {})) bytes += a.array.byteLength;
    const L = { cell: c, group: grp, meshes, colliders, doors, props, bytes, pending, veneers: L0.veneers || [] };
    this.loaded.set(c.key, L);
    R.camColliders[f].push(...colliders);
    R._visAdd?.(meshes, f);
    const ms = performance.now() - t0;
    const st = this.stats;
    (st.slow ||= []).push({ key: c.key, ms: +ms.toFixed(1), meshes: meshes.length }); st.slow.sort((a, b) => b.ms - a.ms); st.slow.length = Math.min(st.slow.length, 6);
    st.built++; st.lastMs = ms; st.buildMax = Math.max(st.buildMax, ms); st.buildMs += (ms - st.buildMs) * 0.1; st.bytes += bytes;
  }

  /** Un accesorio (cofre, veta, palanca…) de un bloque ya cargado. */
  _buildProp(L) {
    const q = L.pending.shift(), c = L.cell;
    let o = null;
    const p = q.ex || q;
    if (q.ex) { o = buildExProp(q.hz ? { ...p, hz: true } : p, this.world); if (o) { o.userData.exP = p; o.userData.exHz = !!q.hz; } }
    else if (p.kind === 'chest') o = buildChest(p);
    else if (p.kind === 'mat') o = buildMat(p);
    else if (p.kind === 'lever') o = buildLever(p);
    else if (p.rtype && (p.kind === 'refuge' || p.kind === 'shelter')) o = mergeStatic(buildRefugio(p));   // EXP-01B §7
    else if (p.kind === 'refuge') o = buildRefuge(p);
    else if (p.kind === 'gatesign') o = buildSign(p);
    else if (p.kind === 'crack') o = buildCrack(p);
    else if (p.kind === 'remains') { o = buildRemains({ id: p.id }); o.userData.explore = true; }
    if (!o) return;
    o.position.set(p.x, 0, p.y);
    o.rotation.y = o.userData.rot ?? p.rot ?? (hashString(p.id) % 628) / 100;
    o.userData.poi = p;
    const ms = [];
    o.traverse((m) => { if (m.isMesh) { m.userData.cx = c.cx; m.userData.cy = c.cy; ms.push(m); } });
    L.meshes.push(...ms);
    L.group.add(o);
    L.props.push(o);
    this.R._visAdd?.(ms, c.f);
  }

  _unload(key) {
    const L = this.loaded.get(key);
    if (!L) return;
    this._free(L);
    this.loaded.delete(key);
    this.stats.freed++;
  }

  _free(L) {
    const R = this.R, f = L.cell.f;
    this.roots[f].remove(L.group);
    const cols = new Set(L.colliders);
    // Arcade y los recintos conservan esta referencia al entrar y salir de
    // un sector. Cambiar de array dejaba la cámara sin los nuevos pilares.
    const active = R.camColliders?.[f];
    if (active && cols.size) {
      let n = 0;
      for (const mesh of active) if (!cols.has(mesh)) active[n++] = mesh;
      active.length = n;
    }
    R._visRemove?.(L.meshes, f);
    const shared = SHARED_GEOS();
    const skip = new Set();
    for (const o of L.props) soltarCofre(o);   // M13: la malla del cofre es compartida
    for (const o of L.props) o.traverse((c) => { if (c.userData.explore && !skip.has(c)) { disposeExploreObject(c); c.traverse((d) => skip.add(d)); } });
    L.group.traverse((o) => {
      if (skip.has(o)) return;
      for (const x of o.userData?.own || []) x.dispose?.();
      if (o.isMesh && o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
    });
    this.stats.bytes -= L.bytes;
  }

  /** Portones (hojas que se deslizan) y estado de los accesorios. */
  _animate(game, dt) {
    const st = game.wx;
    const now = performance.now() / 1000;
    for (const [, L] of this.loaded) {
      for (const m of L.doors) { const { door, side } = m.userData; m.position.x = side * door.open * (DIL / 2); }
      for (const v of L.veneers) v.visible = (v.userData.veneer.open || 0) < 0.05;
      for (const o of L.props) {
        if (o.userData.exP) { animateExProp(o, o.userData.exHz ? { ...o.userData.exP, hz: true } : o.userData.exP, game, now, dt); continue; }
        const p = o.userData.poi;
        if (o.userData.refugio) { animateRefugio(o, p, now); continue; }
        if (p.kind === 'chest' && o.userData.lid) { const open = !!st?.chests?.[p.id]; const tgt = open ? -1.9 : 0; o.userData.lid.rotation.x += (tgt - o.userData.lid.rotation.x) * Math.min(1, dt * 4); }
        else if (p.kind === 'mat') o.visible = !st?.isMatTaken?.(p);
        else if (p.kind === 'lever' && o.userData.arm) { const on = (game.world.gates[p.gate]?.target || 0) > 0; const tgt = on ? 1.1 : -0.5; o.userData.arm.rotation.x += (tgt - o.userData.arm.rotation.x) * Math.min(1, dt * 5); }
        else if (p.kind === 'refuge') { const e = o.children.find((c) => c.material === propMats().ember); if (e) e.scale.y = 0.15 + 0.04 * Math.sin(now * 7 + p.x); }
        else if (p.kind === 'remains') { const gl = o.children.find((c) => c.userData?.glint)?.userData.glint; if (gl) gl.material.opacity = st?.remains?.[p.id] ? 0 : 0.15 + 0.6 * Math.pow(Math.max(0, Math.sin(now * 1.7 + p.x)), 6); }
      }
    }
  }
}
