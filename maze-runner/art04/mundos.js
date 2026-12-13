import { canopy } from '../art05/camaras.js';
import {terrain,routes} from '../art05/suelos.js';
import {find} from './registro.js';
import { landmark } from './hitos.js';
import * as T from '../vendor/three.module.js';
import { ParkourLayer, PK, MOVE } from '../src/parkour.js';
import { Kit, random, V, PI, tau, cos, sin, gem, oak, gold, dark, iron, bone, strap } from './taller.js';
import { bosses, arsenal, champions, people } from './registro.js';
import { habitats, steps } from './territorios.js';
import { arch, tree, planting, stump, masonry } from './paisaje.js';
import { actor, outfit } from './vestir.js';
import { specimen } from '../art05/fauna.js';
import { loot } from './botin.js';

class Stage extends ParkourLayer {
  _build() {}
}
const sides = [-1, 1];
export async function land(d, q, calibration=false) {
  const wild = d.category==='bioma' && !calibration
  let pools

  const obj = new T.Group(),
    hall = d.category === 'camara',
    camp = d.category === 'refugio';
  const b = hall ? [0, 2, 4, 7][d.i] : d.i,
    seed = 111 + 71 * b + (hall ? 9 : camp ? 24 : 0),
    rng = random(seed);
  const [rock, ground, green, sky, fog, accent, H] = habitats[b],
    glow = [7, accent];
  const hero = await actor(q, outfit([4, 14, 7, 9, 16, 15, 18, 19][b]), people[0], arsenal[13]);
  obj.add(hero.obj);
  const pk = new Stage({ seed }, {}),
    modules = [],
    k = new Kit(q),
    wall = masonry(q, b, seed),
    { stone, block, crag } = wall;
  const plants = [],
    tops = [],
    doors = [],
    signals = [],
    waterTime = { value: 0 };
  const shade = (m, r) => new T.Color(m).multiplyScalar(r).getHex();
  function feature(name, x, z, w, l, h, type = PK.PLAT, base = 0) {
    const ft = {
      x0: x - w / 2,
      x1: x + w / 2,
      y0: z - l / 2,
      y1: z + l / 2,
      f: 0,
      h,
      k: type,
      top: h + base,
      climb: 0,
    };
    pk._add(ft);
    modules.push({
      id: d.id + '.' + name + '.' + ft.id,
      variant: seed,
      habitat: b,
      materials: [rock, ground, green],
      lod: q,
      anchor: [x, 0, z],
      size: [w, ft.top, l],
      surface:
        type === PK.CRAWL
          ? 'agacharse'
          : h <= MOVE.step
            ? 'paso'
            : h <= MOVE.vaultMax
              ? 'salto'
              : h <= MOVE.mantleMax
                ? 'trepa'
                : 'bloqueo',
      collision: ft,
    });
    return ft;
  }
  wall.floor();
  const width = hall ? 10 : 8;
  function pillar(x, z, h, r = 0.72) {
    const mode = b % 4;
    feature('pilar', x, z, r * 1.94, r * 1.94, h);
    if (mode === 0 || mode === 1) {
      const rings = [
        [0, r],
        [0.23, r],
        [0.32, r * 0.82],
        [0.42, r * 0.84],
        [0.48, r * 0.7],
        [h - 0.51, r * 0.59],
        [h - 0.43, r * 0.78],
        [h - 0.22, r * 0.8],
        [h - 0.17, r],
        [h, r],
      ];
      k.flow(
        rings.map(([a, c]) => [x, a, z, c]),
        stone,
        mode ? 12 : 8,
        true,
      );
      for (let y of [0.48, h - 0.43, h - 0.18])
        k.ring([x, y, z], r * (y === 0.48 ? 0.72 : y === h - 0.43 ? 0.79 : 0.96), 0.046, mode ? gold : stone, 'y');
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9;
        k.cord(
          [
            [x + r * 0.7 * cos(a), 0.51, z + r * 0.7 * sin(a)],
            [x + r * 0.59 * cos(a), h - 0.42, z + r * 0.59 * sin(a)],
          ],
          0.039,
          [6, shade(rock, 0.58)],
        );
      }
    } else {
      block(x, 0, z, r * 1.51, h, r * 1.51);
      for (let j of [0, 0.38, h - 0.49, h - 0.2]) block(x, j, z, r * 1.9, 0.213, r * 1.9, shade(rock, 1.3));
    }
    if (b <= 2)
      for (let j = 0; j < 8; j++) {
        const a = tau * rng();
        plants.push([x + r * cos(a), 0, z + r * sin(a)]);
      }
  }
  if(wild) pools=terrain({b,k,wall,feature,glow,rng,plants,tops,q,rock})
  else {
  for (let s of sides) {
    let x = s * (width + 1);
    feature('linde', x, -3, 2, 35, 18);
    for (let j = 0; j < 9; j++) {
      const z = 13 - j * 4,
        h = H * (0.74 + rng() * 0.57);
      if (b === 3 || b >= 6 || b === 0) {
        crag(x + s * 0.37, 1, z, 1.94, h * 0.73, 3.8);
        if (b === 3 || b === 7) crag(x * 0.56, 10, z, 7, 3.1, 4.6);
      } else {
        block(x, 0, z, 2, h, 4.04);
        block(x, h, z, 2.4, 0.42, 4.22, shade(rock, 1.23));
        if (b === 4) for (let a of [-1, 1]) block(x, h + 0.41, z + a, 1.71, 0.9, 1);
      }
      if (j % 2 && b <= 2 && !hall) {
        const xx = s * (width - 1.6 + rng() * 0.42);
        tree(k, xx, z, 6 + rng() * 3, b, rng, tops);
        feature('árbol', xx, z, 1.33, 1.33, 7);
      } else if (j % 2 && [3, 6, 7].includes(b)) {
        const u = s * (width - 1);
        feature('veta', u, z, 1.74, 2, 4);
        for (let a = 0; a < 8; a++) {
          const dx = rng() * 1.34 - 0.67,
            dz = rng() * 1.6 - 0.8,
            h = 1 + 3 * rng();
          k.flow(
            [
              [u + dx, -0.31, z + dz, 0.26],
              [u + dx * 1.34, h * 0.73, z + dz, 0.29],
              [u + dx * 1.57, h, z + dz, 0.003],
            ],
            a % 3 ? [6, shade(rock, 1.7)] : glow,
            5,
            true,
          );
        }
      }
    }
    for (let j = 0; j < 6; j++) {
      const z = 10 - j * 4;
      for (let a = 0; a < (q ? 16 : 7); a++) {
        let x = s * (width - 1 - rng() ** 2 * 3.7);
        if (b === 5 && rng() > 0.25) continue;
        plants.push([x, 0, z + rng() * 3]);
      }
    }
  }
  feature('fondo', 0, -19, width * 2, 2, 16);
  feature('inicio', 0, 14, width * 2, 1, 16);
  for (let s of sides) for (let j = 0; j < 5; j++) crag(s * (j * 2.9), 0, -22 - rng() * 3, 4, 9 + rng() * 11, 5);
  // Distintas plantas de cámara. Pórticos flanqueados por una arena sin obstáculos centrales.
  if (hall) {
    canopy(k,d.i,stone,glow,q);
    const y = [5.3, 4.6, 6.6, 5.9][d.i],
      z = -12;
    for (let s of sides) {
      block(s * 6.55, 0, z, 6.9, y + 3.47, 1.4);
      feature('muro', s * 6.55, z, 6.9, 1.4, 11);
      pillar(s * 3.61, z + 0.67, y, 0.91);
      for (let j = 0; j < 4; j++) {
        const u = 7 - j * 4.86,
          x = s * [7.21, 6.48 + sin(j) * 1.21, 7.88, 8.35 - j * 0.61][d.i];
        if (d.i === 0) {
          tree(k, x, u, 10, b, rng, tops);
          feature('raíz', x, u, 1.74, 1.74, 10);
        } else if (d.i === 3) {
          k.flow(
            [
              [x, -0.21, u, 1],
              [x - s * 0.43, 5, u, 0.72],
              [x - s * 2.91, 8, u, 0.24],
              [x - s * 4.3, 8.6, u, 0.001],
            ],
            stone,
            7,
            true,
          );
          feature('costilla', x, u, 2, 2, 8);
        } else {
          pillar(x, u, y + 1, 0.91);
          if (d.i === 2) arch(k, 0, y + 1, u, 7.88, 0.59, stone, gold);
          else k.ring([x, y, u], 1.21, 0.094, gold, 'x');
        }
      }
      const g = new Kit(q);
      g.plate(
        [
          [0, 0],
          [s * 3.12, 0],
          [s * 3.12, y],
          [s * 2.63, y + 1.6],
          [s * 1.34, y + 2.89],
          [0, y + 3.24],
        ],
        0,
        0.4,
        dark,
        0.034,
      );
      for (let a = 0; a < 7; a++) {
        const x = s * (a * 0.441 + 0.17);
        g.cord(
          [
            [x, 0.08, 0.23],
            [x, y + 3.04 - a * 0.365, 0.23],
          ],
          0.033,
          a % 2 ? iron : gold,
        );
      }
      for (let a = 0; a < 3; a++)
        g.ring([0, y * 0.65, 0.27], 1.7 + a * 0.24, 0.054, gold, 'z', PI)
          .rotateZ((-PI / 2) * s)
          .translate(-s * y * 0.65, y * 0.65, 0);
      const mesh = g.mesh();
      mesh.position.z = z;
      obj.add(mesh);
      doors.push({ s, mesh });
    }
    arch(k, 0, y, z + 0.21, 3.23, 0.86, stone, gold);
    for (let i = 0; i < 6; i++) {
      const sig = new T.Mesh(new T.OctahedronGeometry(0.29), new T.MeshStandardMaterial({ color: gold[1] }));
      sig.position.set((i - 2.5) * 0.81, y + 2.8 - Math.abs(i - 2.5) * 0.21, z + 0.86);
      obj.add(sig);
      signals.push(sig);
    }
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8;
      const pt = (r, h) => [r * sin(a + h), 0.026, r * cos(a + h) - 3];
      k.cord([pt(4.23, 0), pt(4.52, -0.048), pt(4.94, 0), pt(4.52, 0.048), pt(4.23, 0)], 0.017, gold);
      k.stone(pt(4.55, 0), [0.067, 0.03, 0.067], glow, 0);
    }
    for (let r of [3.9, 4.1, 4.3]) k.ring([0, 0.003, -3], r, 0.021, gold, 'y');
  } else {
    const path = [
      [-7, 1],
      [-13, 2],
      [-8, 1],
      [-9, 0],
      [-17, 3],
      [-13, 2],
      [-10, 0],
      [-11, 1],
    ][b];
    if (!camp) landmark(b, k, wall, feature, glow);
    for (let j = 0; j < (camp || ![2, 3, 6, 7].includes(b) ? path[1] + 1 : 0); j++) {
      const z = path[0] + j * 4.72,
        h = b === 4 ? 5.4 : 3.26 + j * 0.47;
      const span = b === 5 ? 2.45 : 3.31 + j * 0.18;
      for (let s of sides) pillar(span * s, z, h, 0.72);
      arch(k, 0, h, z, span, 0.64, stone, b === 5 ? gold : stone, j === 0 && [0, 1, 6].includes(b) ? 6 : 0);
      if (b === 4 || b === 5) block(0, h + span + 0.69, z, 10, 0.53, 1.83);
    }
    if (b === 4 || b === 1)
      for (let s of sides) {
        const x = s * 5.7;
        block(x, 0, -12, 3, 11, 4);
        feature('torre', x, -12, 3, 4, 11);
        for (let j = 0; j < 4; j++) block(x, 2 + j * 2.84, -12, 3.33, 0.27, 4.42);
      }
    if (!camp) {
      if ([0, 2].includes(b)) {
        stump(k, -1.34, 4, 5.5, 0.87, 0.86);
        feature('tronco', -1.34, 4, 5.5, 0.87, 0.86, PK.LOW);
      } else {
        if (b === 6) {
          for (let j = 0; j < 14; j++) crag(-3.89 + j * 0.35, 0.27, 4, 0.461, 0.59 + rng() * 0.19, 0.573);
        } else if (b === 7) {
          k.flow(
            [
              [-4.11, 0.41, 4, 0.05],
              [-4, 0.41, 4, 0.42],
              [1, 0.41, 4, 0.42],
              [1.11, 0.41, 4, 0.001],
            ],
            iron,
            10,
            true,
          );
          for (let j = 0; j < 6; j++) k.ring([j * 0.91 - 3.8, 0.41, 4], 0.414, 0.052, j % 2 ? gold : dark, 'x');
        } else block(-1.5, 0, 4, 5.22, 0.82, 0.95);
        feature('cornisa', -1.5, 4, 5.22, 0.95, 0.82, PK.LOW);
      }
      for (let j = 0; j < 5; j++) {
        const x = -4.9,
          z = 2.9 - j * 0.79,
          h = 0.31 * (j + 1);
        block(x, 0, z, 2, h, 0.81);
        feature('grada', x, z, 2, 0.81, h);
      }
      block(-4.9, 0, -2.36, 2, 3 * 0.52, 3.33);
      feature('terraza', -4.9, -2.36, 2, 3.33, 1.56);
      // El paso se abre bajo una sección del acueducto hundido.
      for (let j = 0; j < 4; j++) {
        const u = 3.33 + j * 1.1;
        block(u, 2.81, -0.2, 1.05, 0.25 + rng() * 0.49, 1.88);
        crag(u, 2.92, -0.42, 0.61, 0.51 + rng() * 0.75, 0.77);
        if (b <= 2) {
          k.cord(
            [
              [u, 3.06, 0.86],
              [u + 0.21, 2.79, 1.16],
              [u + 0.16, 2.21, 1.18],
              [u + 0.09, 1.74 + rng() * 0.55, 1.12],
            ],
            0.037,
            [4, 0x3e5629],
          );
          plants.push([u, 2.81, 0.87]);
        }
      }
      for (let j = 0; j < 18; j++) {
        let x = -3.97 + rng() * 3.04;
        if (b <= 2) plants.push([x, 0, 4.52 + rng() * 0.37]);
        crag(x, 0.025, 4.41 + rng() * 0.65, 0.124, 0.14 * rng(), 0.17);
      }
      const crawl = 1.28;
      block(5.41, crawl, 0, 4.26, 1.53, 2.06);
      feature('pasadizo', 5.41, 0, 4.26, 2.06, crawl, PK.CRAWL, 1.53);
      for (let x of [3.48, 7.33]) {
        block(x, 0, 0, 0.4, crawl, 2.05);
        feature('apoyo', x, 0, 0.4, 2.05, 3);
      }
      const chest = loot(b % 3 === 0 ? 0 : b % 3 === 1 ? 7 : 5, q);
      chest.position.set(5.31, 0, -2.46);
      obj.add(chest);
      if (b === 2 || b === 6)
        for (let j = 0; j < 16; j++) {
          const z = 7 - j * 0.77;
          block(0, 0, z, 2.52, 0.184, 0.731, 0x876142);
          feature('puente', 0, z, 2.52, 0.731, 0.184);
        }
    } else {
      const type = ['consejo', 'mercado', 'muelle', 'cantera', 'forja', 'caravana'][b];
      for (let s of sides) {
        const x = s * 4.84;
        if (b === 0 || b === 5 || b === 1) {
          k.grid(12, 5, (u, v) => [x + 4.4 * (u - 0.5), 2.68 + 0.98 * sin(PI * u) - 0.74 * v * v, 1.21 - 4 * v], [
            3,
            b === 5 ? 0xac4929 : b === 1 ? 0x227566 : 0x716343,
          ]);
          for (let a of sides)
            for (let z of [1.21, -2.79]) {
              k.cord(
                [
                  [x + a * 2.2, 0, z],
                  [x + a * 2.2, z > 0 ? 2.7 : 1.98, z],
                ],
                0.068,
                oak,
              );
              feature('poste', x + a * 2.2, z, 0.17, 0.17, 3);
            }
        }
        if (b === 2) for (let j = 0; j < 7; j++) block(x, 0, 1 - j * 0.43, 4, 0.21, 0.4, 0x8e5931);
        if (b === 3) for (let j = 0; j < 4; j++) crag(x - 0.6, 0, -2 + j * 0.48, 0.86, 1.32, 0.74);
        if (b === 4) {
          block(x, 0, -2.4, 2.3, 2.31, 1.2);
          block(x, 2, -2.4, 1.1, 3.6, 0.89);
          feature('chimenea', x, -2.4, 2.3, 1.2, 6);
        }
        block(x, 0, -0.8, 2.16, 0.85, 0.82, 0x7d5539);
        feature(type, x, -0.8, 2.16, 0.82, 0.85);
        for (let j = 0; j < 3; j++) {
          const thing = loot((b * 2 + j) % 11, q);
          thing.position.set(x + j * 0.65 - 0.62, 0.86, -0.8);
          obj.add(thing);
        }
      }
      for (let j = 0; j < 14; j++) {
        const a = (j * tau) / 14;
        k.stone([cos(a) * 0.61, 0.12, sin(a) * 0.61], [0.182, 0.16, 0.17], stone);
        k.flow(
          [
            [cos(a) * 0.37, 0.11, sin(a) * 0.37, 0.14],
            [cos(a) * 0.233, 0.35, sin(a) * 0.19, 0.15],
            [cos(a) * 0.13, 0.53 + rng() * 0.62, sin(a) * 0.12, 0.001],
          ],
          [7, j % 2 ? 0xffbe47 : 0xf34915],
        );
      }
      feature('hogar', 0, 0, 1.29, 1.29, 0.83);
      const npc = await actor(0, { ...outfit(b + 2), head: 30 }, people[b], arsenal[20]);
      npc.obj.position.set(-1.82, 0, -0.73);
      npc.obj.rotation.y = 0.99;
      obj.add(npc.obj);
      obj.userData.host = npc;
      feature('anfitrión', -1.82, -0.73, 0.51, 0.51, 2.6);
    }
  }
  }
  wall.bake(obj);
  planting(obj, b, q, plants, tops, seed);
  const detail = k.mesh();
  obj.add(detail);
  const local = wild ? (b===0?find('salvaje',0):b===5?champions[5]:null) : camp ? null : hall ? bosses[d.i] : champions[b]
  const animal=local ? await specimen(local,q) : null
  if (animal) {
    if(wild){
      const [x,z]=routes[b][2]; animal.obj.position.set(x,0,z)
    }else animal.obj.position.set(hall ? 0 : 1.32, 0, hall ? -4 : -6);
    obj.add(animal.obj);
  }
  if (wild ? pools.length : b === 2 || b === 7 || b === 6) {
    const mat = new T.MeshStandardMaterial({
      color: b === 7 ? 0xae3011 : b === 6 ? 0x699cbc : 0x215157,
      roughness: b===6?.47:.21,
      metalness: b===6?.14:.49,
      emissive: b === 7 ? 0xbb2804 : 0x071419,
    });
    if(b===6){mat.normalMap=new T.TextureLoader().load('textures/rock_nor.jpg');mat.normalMap.wrapS=mat.normalMap.wrapT=T.RepeatWrapping;mat.normalMap.repeat.set(4,6);mat.normalScale.set(.27,.24)}
    if (b !== 6) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.season = waterTime;
        shader.vertexShader =
          'varying vec3 river;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n river=position;');
        shader.fragmentShader =
          'varying vec3 river;uniform float season;\n' +
          shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
 vec2 t=river.xz;
 float waves=cos(t.y*16.+sin(t.x*3.1+season)+season)+.71*sin(dot(t,vec2(4.,37.))+1.33*season);
 normal=normalize(normal+mat3(viewMatrix)*vec3(.09*sin(t.x*9.+waves),0.,waves*.075));
 diffuseColor.rgb*=.87+.17*waves;
 `,
          );
      };
    }
    if(wild && b===7){ mat.emissive.setHex(0xf13a06);mat.metalness=.06 }
    if(wild && b===2){mat.transparent=true; mat.opacity=.76}
    for (const [x,z,w,l,y] of pools??sides.map(s=>[s*5.26,-2,6.7,30,.012])) {
      const mesh = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-PI / 2), mat);
      mesh.position.set(x,y,z);
      obj.add(mesh);
    }
  }
  const p = { x: 0, z: hall ? 7.3 : 8, y: 0, vy: 0, heading: PI, air: 0 },
    ray = new T.Ray(),
    hit = new V(),
    obstacles = modules.map((m) => {
      const f = m.collision;
      return new T.Box3(new V(f.x0, f.k === PK.CRAWL ? f.h : 0, f.y0), new V(f.x1, f.top, f.y1));
    });
  const doorBox = new T.Box3(new V(-3.2, 0, -12.29), new V(3.2, 10, -11.71));
  let state = 0,
    opening = 0,
    attack = 9,
    maneuver = null;
  function gate(i) {
    if (!hall || !steps[i]) return;
    state = i;
    for (const [j, m] of signals.entries()) {
      m.material.emissive.setHex(
        i === 0
          ? 0x231e19
          : i === 1
            ? j < 3
              ? 0xff5421
              : 0x351b17
            : i === 2
              ? 0xffca39
              : i === 3
                ? 0x57abfe
                : i === 4
                  ? 0xfff0cc
                  : 0x47eea2,
      );
      m.scale.y = 1 + 0.22 * i;
    }
  }
  function free(x, z, y, duck = false) {
    if (hall && Math.abs(z + 12) < 0.62 && Math.abs(x) > opening * 3.23 - 0.31) return false;
    if (
      animal &&
      animal.obj.visible &&
      Math.hypot(x - animal.obj.position.x, z - animal.obj.position.z) < (hall ? 2.51 : 1.36)
    )
      return false;
    return !pk.blocked(0, x, z, MOVE.bodyR, { who: 'player', z: y, crouch: duck });
  }
  function drive(dt, t, c, input, yaw, pitch, zoom) {
    waterTime.value = t;
    const dx = input.x * cos(yaw) + input.z * sin(yaw),
      dz = input.z * cos(yaw) - input.x * sin(yaw),
      dist = Math.max(1, Math.hypot(dx, dz));
    const duck = input.duck || pk.ceilAt(0, p.x, p.z) < 1.76;
    const speed = duck ? 1.32 : input.run ? 5.41 : 2.86;
    const walking = !!(dx || dz);
    if (input.hit) attack = 0;
    attack += dt;
    if (hall) {
      if (state >= 3 || Math.abs(p.z + 12) > 0.7)
        opening = T.MathUtils.clamp(opening + dt * (state >= 3 ? 0.67 : -0.67), 0, 1);
      for (const { mesh, s } of doors) mesh.position.x = s * opening * 3.23;
      animal.obj.visible = state < 4;
    }
    if (animal)
      animal.tick(
        t,
        Math.hypot(p.x - animal.obj.position.x, p.z - animal.obj.position.z) < (hall ? 5 : 3) ? 3 : 0,
      );
    obj.userData.host?.tick(t);
    if (walking)
      p.heading +=
        Math.atan2(sin(Math.atan2(dx, dz) - p.heading), cos(Math.atan2(dx, dz) - p.heading)) *
        Math.min(1, dt * 14);
    if (!maneuver && input.jump && !duck && !p.air) {
      const act = pk.probe(0, p.x, p.z, walking ? dx : sin(p.heading), walking ? dz : cos(p.heading), p.y, free);
      if (act)
        maneuver = {
          ...act,
          st: act.act === 'hang' ? 'ledgeUp' : act.act,
          t: 0,
          dur: act.act === 'vault' ? 0.66 : 1.08,
        };
      else {
        p.vy = input.run ? MOVE.jumpVRun : MOVE.jumpV;
        p.air = 0.001;
      }
    }
    let motion = maneuver;
    if (maneuver) {
      const a = maneuver,
        u = Math.min(1, (a.t += dt) / a.dur),
        v = u * u * (3 - 2 * u);
      const frac = a.act === 'vault' ? v : Math.max(0, (v - 0.53) / 0.47);
      p.x = T.MathUtils.lerp(a.from.x, a.to.x, frac);
      p.z = T.MathUtils.lerp(a.from.y, a.to.y, frac);
      p.y =
        a.act === 'vault'
          ? T.MathUtils.lerp(a.from.z, a.to.z, v) + (a.h - a.from.z + 0.2) * sin(PI * u)
          : T.MathUtils.lerp(a.from.z, a.h, Math.min(1, v * 1.94));
      if (u >= 1) maneuver = null;
    } else {
      const n = Math.max(1, Math.ceil(dt / 0.015)),
        step = dt / n;
      for (let i = 0; i < n; i++) {
        let x = p.x + (speed * step * dx) / dist,
          z = p.z + (speed * step * dz) / dist;
        if (free(x, p.z, p.y, duck)) p.x = x;
        if (free(p.x, z, p.y, duck)) p.z = z;
        const floor = pk.groundAt(0, p.x, p.z, p.y);
        p.vy -= MOVE.gravity * step;
        p.y += p.vy * step;
        if (p.y <= floor) {
          p.y = floor;
          p.vy = p.air = 0;
        } else p.air += step;
      }
      if (p.air) motion = { st: 'air', t: p.air, jumped: true };
    }
    hero.tick(attack < 1.15 ? attack : t, attack < 1.15 ? 3 : duck ? 6 : 0, walking ? speed : 0, motion);
    hero.obj.position.set(p.x, p.y, p.z);
    hero.obj.rotation.y = p.heading;
    const at = new V(p.x, p.y + (duck ? 0.87 : hall ? 1.64 : 1.31), p.z);
    const a = Math.max(-0.12, Math.min(0.91, pitch + (hall ? -0.049 : 0.079)));
    ray.set(at, new V(sin(yaw) * cos(a), sin(a), cos(yaw) * cos(a)));
    let distance = (c.aspect < 1 ? 5.3 : 4.34) * zoom;
    for (const box of hall && opening < 0.95 ? [...obstacles, doorBox] : obstacles) {
      if (ray.intersectBox(box, hit)) distance = Math.min(distance, Math.max(0.24, hit.distanceTo(at) - 0.19));
    }
    c.fov = 52;
    ray.at(distance, c.position);
    c.lookAt(at);
    hero.obj.visible = distance > 0.67;
  }
  function illuminate(scene, l) {
    if (!l) {
      scene.background.setHex(sky);
      scene.fog = wild && [1,4,5,6].includes(b)?new T.Fog(sky,[0,5,0,0,8,2,4,0][b],b===5?34:43):new T.FogExp2(sky, fog);
      if ([3, 7].includes(b)) scene.environmentIntensity = 0.43;
    }
    const flame = new T.PointLight(camp ? 0xff7c28 : accent, camp ? 13 : hall ? 39 : 19, 13);
    flame.position.set(0, camp ? 1.13 : 3, camp ? 0 : hall ? -7 : -3);
    obj.add(flame);
  }
  return {
    obj,
    drive,
    illuminate,
    gate,
    modules,
    p,
    pk,
    free,
    get opening() {
      return opening;
    },
    dispose:()=>animal?.dispose?.(),
    hint: wild?routes[b][1]:hall
      ? 'Prueba los seis estados de la puerta'
      : camp
        ? 'Refugio · ' + d.name
        : 'Salta el derrumbe o agáchate en el paso lateral',
  };
}
