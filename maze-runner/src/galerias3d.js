import { fronts } from './hitos.js';
import { carve } from './vestigios3d.js';
import * as T from '../vendor/three.module.js';
import { batch } from './memoriaDelArea.js';
import { VIS_CHUNK } from './visibility.js';

// Las arquerías y los conductos se apoyan sólo en frentes reales de muro.
// Los piers a la altura de los hombros se embeben en la piedra. El paso
// sigue midiendo seis metros y la rejilla lógica nunca se escribe.
export function survey(w) {
  const blocks = new Map(),
    samples = [];
  const solid = (x, z) => w.grid[0][z * w.W + x] === 1;
  for (const b of w.blocks) {
    if (!b.sector) continue;
    const room = w.courts?.find(a => a.sid === b.sector);
    const inside = (x,z) => room && Math.abs(x-room.x)<17 && Math.abs(z-room.z)<17;
    const landmarks = w.pk ? fronts(w, b).filter(a => !inside(a.x,a.z)) : [];
    for (const a of landmarks) {
      const cx = Math.floor(a.x / VIS_CHUNK),
        cy = Math.floor(a.z / VIS_CHUNK),
        id = cx + ':' + cy;
      if (!blocks.has(id)) blocks.set(id, { cx, cy, list: [] });
      blocks.get(id).list.push(a);
      samples.push(a);
    }
    if (![1, 2].includes(b.sector)) continue;
    for (let x = b.x0 + 9; x < b.x0 + b.w - 6; x += 6)
      for (let z = b.y0 + 9; z < b.y0 + b.h - 6; z += 6) {
        if (inside(x,z)) continue;
        if (landmarks.some((a) => Math.hypot(a.x - x, a.z - z) < 7)) continue;
        const cl = w.cliffRect;
        if (cl && x <= cl.x1 && x >= cl.x0 && z <= cl.y1 && z >= cl.y0) continue;
        if (w.grid[0][z * w.W + x] !== 0) continue;
        const closed = [solid(x - 6, z), solid(x + 6, z), solid(x, z - 6), solid(x, z + 6)];
        const walls = closed.filter(Boolean).length;
        const hash = (Math.imul(x, 2654435761) ^ Math.imul(z, 19349663) ^ w.seed) >>> 0;
        const along = closed[2] && closed[3],
          straight = along || (closed[0] && closed[1]);
        if (!(straight || walls === 1)) continue;
        if (walls === 2 && hash % 4 === 0) continue;
        const cx = Math.floor(x / VIS_CHUNK),
          cy = Math.floor(z / VIS_CHUNK),
          id = cx + ':' + cy;
        if (!blocks.has(id)) blocks.set(id, { cx, cy, list: [] });
        const item = { x, z, closed, along, walls, hash, sector: b.sector };
        blocks.get(id).list.push(item);
        samples.push(item);
      }
  }
  return { blocks: [...blocks.values()], samples };
}
const { sin, cos, PI } = Math;
function makeBlock(block) {
  const kit = batch('Arquería del pozo · ' + block.cx + '/' + block.cy);
  const { beam, cloth, add, finish } = kit;
  for (const entry of block.list) {
    if (entry.dx !== undefined) {
      carve(kit, entry);
      continue;
    }
    const { x, z, closed, along, walls, hash, sector } = entry;
    const forge = sector === 2;
    const at = (u, h, d = 0) => (along ? [x + d, h, z + u] : [x + u, h, z + d]);
    const box = (u, h, d, width, height, depth, color) =>
      add(new T.BoxGeometry(width, height, depth).rotateY(along ? PI * 0.5 : 0), color, ...at(u, h, d));
    const accent = forge ? 0xc8803f : 0xb39a61,
      stone = forge ? 0x604536 : 0x807761,
      dark = forge ? 0x343b3b : 0x484939;
    if (walls === 1 || walls === 3) {
      // Un nicho para las cuentas de los desaparecidos. Se intuye sólo al girar.
      const k = closed.findIndex(Boolean),
        sx = [-1, 1, 0, 0][k],
        sz = [0, 0, -1, 1][k];
      const pt = (u, h, d) => [x + sx * (3 - d) + sz * u, h, z + sz * (3 - d) - sx * u];
      for (const side of [-1, 1]) beam(pt(1.43 * side, 0, 0), pt(1.43 * side, 6.1, 0), 0.206, dark, 0.172, 9);
      const n = walls === 1 ? 4 : 8;
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * PI) / n,
          q = walls === 1 ? 0.59 : 1.04;
        const p = (t) => pt(q * cos(t), 3.29 + q * sin(t), 0.11);
        beam(p(a), p(a + (2 * PI) / n), 0.082, accent, 0.081, 6);
      }
      beam(pt(0, 1.14, 0.097), pt(0, 5.21, 0.097), 0.094, accent, 0.032);
      if (walls === 3) {
        for (let i = 0; i < 5; i++) {
          const u = (i - 2) * 0.34;
          beam(pt(u, 0.31, 0.069), pt(u, 0.76 + sin(hash + i) * 0.15, 0.069), 0.056, stone, 0.024);
        }
      }
      continue;
    }
    const spring = 3.36 + (hash % 4) * 0.17;
    if (forge) {
      // Antiguo intercambiador de calor. Tubos transversales, bridas y tirantes.
      for (let j = 0; j < 3; j++) {
        const d = (j - 1) * 1.03,
          h = 4.12 + (j === 1 ? 0.61 : 0) + (hash % 3) * 0.51,
          r = j === 1 ? 0.403 : 0.202;
        beam(at(-3.13, h, d), at(3.13, h, d), r, dark, r, 12);
        for (let s of [-1, 1]) {
          beam(at(s * 2.52, h, d), at(s * 2.74, h, d), r + 0.094, stone, r + 0.094, 12);
          beam(at(s * 1.83, h, d), at(s * 1.91, h, d), r + 0.03, accent, r + 0.03, 11);
          beam(at(s * 3.1, h - 1.11, d), at(s * 1.81, h - r, d), 0.074, stone);
        }
      }
      if (hash % 2) for (let j of [-1, 1]) box(j * 2.93, 2.3, 1.12, 0.148, 4.6, 0.47, stone);
      continue;
    }
    // Dovelas perfiladas en extrusión, alternando piezas rotas y arcos completos.
    const point = (t, r, d) => at(Math.cos(t) * r, spring + Math.sin(t) * r, d);
    const broken = hash % 6 === 1;
    for (let j = 0; j < 15; j++) {
      if (broken && j > 3 && j < 10) continue;
      const a = (PI * (j + 0.008)) / 15,
        b = (PI * (j + 0.992)) / 15;
      const r = j === 7 ? 2.36 : 2.645 + 0.04 * sin(hash + j),
        R = 3.24 + 0.096 * cos(hash - j);
      const color = j === 7 ? accent : [0x817965, 0x948974, 0x686555][(j + hash) % 3];
      const thickness = 0.485 + 0.07 * cos(j * 71);
      for (let s of [-1, 1]) {
        cloth((u, v) => point(a + (b - a) * u, r + (R - r) * v, s * thickness), 1, 1, color);
        cloth((u, v) => point(s < 0 ? a : b, r + (R - r) * u, (v * 2 - 1) * thickness), 1, 1, dark);
      }
      for (const radius of [r, R])
        cloth((u, v) => point(a + (b - a) * u, radius, (v * 2 - 1) * thickness), 1, 1, color);
    }
    for (const s of [-1, 1]) {
      box(s * 3.025, spring * 0.5, 0, 0.33, spring, 0.84, dark);
      for (let j = 0; j < 4; j++)
        box(
          s * 2.94,
          spring - 0.49 + j * 0.144,
          0,
          0.44 + 0.141 * j,
          0.136,
          1.01 + 0.117 * j,
          j === 1 ? accent : stone,
        );
      if ((hash + s * 3) % 5 === 0) {
        for (let j = 0; j < 9; j++) {
          const d = 0.39 + j * 0.045,
            h = spring + 1.81 + 0.16 * j;
          const u = s * (2.94 - j * 0.098);
          beam(at(u, h, d), at(u + 0.1, h - 1.17 - 0.51 * sin(j * 9), d), 0.024, 0x586128, 0.005, 4);
        }
      }
    }
    if (!broken && hash % 3 === 0) {
      const offset = hash % 2 ? 0.54 : -0.54;
      beam(at(0, spring + 2.52, offset), at(0, spring + 0.67, offset), 0.021, dark);
      add(
        new T.TorusGeometry(0.343, 0.047, 5, 21).rotateY(along ? PI * 0.5 : 0),
        accent,
        ...at(0, spring + 0.34, offset),
      );
      add(new T.OctahedronGeometry(0.15).scale(0.62, 2.13, 0.62), 0x6ba494, ...at(0, spring + 0.34, offset));
    }
  }
  const mesh = finish();
  Object.assign(mesh.userData, { cx: block.cx, cy: block.cy, fronts05: block.list });
  return mesh;
}
export class Arcade {
  constructor(world, group, colliders, walls) {
    this.group = group;
    this.colliders = colliders;
    this.walls = walls;
    Object.assign(this, survey(world));
    this.cooldown = 0;
  }
  update(p, dt) {
    this.cooldown -= dt;
    if (this.cooldown > 0 && this.floor === p.floor && Math.hypot(p.x - this.x, p.y - this.y) < 8) return;
    this.cooldown = 0.42;
    this.x = p.x;
    this.y = p.y;
    this.floor = p.floor;
    for (const b of this.blocks) {
      const dist =
        p.floor === 0
          ? Math.hypot(
              Math.max(0, Math.abs(p.x - (b.cx + 0.5) * VIS_CHUNK) - VIS_CHUNK * 0.5),
              Math.max(0, Math.abs(p.y - (b.cy + 0.5) * VIS_CHUNK) - VIS_CHUNK * 0.5),
            )
          : Infinity;
      if (dist < 51 && !b.mesh) {
        b.mesh = makeBlock(b);
        // Granulado de la textura de piedra ya residente. Mantiene el valor del pigmento.
        const m = b.mesh.material;
        m.map = this.walls?.[3]?.map || null;
        if (m.map)
          m.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <map_fragment>',
              `
        vec3 patina = texture2D(map,vMapUv*0.39).rgb;
        diffuseColor.rgb *= 0.79+1.23*patina;`,
            );
          };
        this.group.add(b.mesh);
        this.colliders.push(b.mesh);
      } else if (dist > 72 && b.mesh) {
        const i = this.colliders.indexOf(b.mesh);
        if (i !== -1) this.colliders.splice(i, 1);
        b.mesh.removeFromParent();
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        b.mesh = null;
      } else continue;
      this.changed = true;
    }
  }
}
