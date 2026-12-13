import {crowns07} from "./bovedas07.js";
import * as T from '../vendor/three.module.js';
import { wildGround } from './lecho3d.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const bone = 0xd4c7a2,
  sand = 0xb19c7d,
  ash = 0x5c514b,
  iron = 0x383538,
  bronze = 0xad713a,
  teal = 0x32776e,
  gold = 0xe6b55b,
  wine = 0x832c34;
export function* environment(kit, r) {
  const {
    body,
    detail,
    light,
    near,
    rand,
    block,
    torus,
    ring,
    drum,
    ribbon,
    arch,
    shadow,
    column,
    flag,
    lamp,
    effigy,
    landing,
    medallion,
  } = kit;
  const s = r.sid;
  function wheel(x, y, z, rad, angle = 0) {
    const pt = (a, d, v = 0) => [
      x + cos(angle) * d * cos(a) + v * sin(angle),
      y + d * sin(a),
      z - sin(angle) * d * cos(a) + v * cos(angle),
    ];
    torus(detail, x, y, z, rad, 0.104, bronze, 0, angle);
    torus(detail, x, y, z, rad * 0.81, 0.072, teal, 0, angle);
    torus(light, x, y, z, rad * 0.88, 0.013, 0xffd695, 0, angle);
    for (let j = 0; j < 12; j++) {
      const a = (tau * j) / 12;
      detail.beam(pt(a, 0.19), pt(a + 0.17, rad * 0.82), 0.084, bronze, 0.037, 4);
      detail.beam(pt(a, rad), pt(a, rad * 1.12), 0.086, gold, 0.024, 4);
    }
    detail.beam(pt(0, 0, -0.17), pt(0, 0, 0.17), rad * 0.24, iron, rad * 0.24, 12);
    torus(detail, ...pt(0, 0, 0.18), rad * 0.24, 0.054, gold, 0, angle);
  }
  for (const a of r.parts) {
    yield;
    const w = a.x1 - a.x0,
      d = a.y1 - a.y0,
      x = (a.x0 + a.x1) / 2 - r.x,
      z = (a.y0 + a.y1) / 2 - r.z,
      h = a.h;
    switch (a.style) {
      case 'grada': {
        const b = a.under || 0;
        block(body, x, (h + b) * 0.5, z, w, h - b, d, s === 1 ? sand : ash);
        block(body, x, h - 0.056, z, w + 0.018, 0.112, d + 0.018, s === 1 ? bone : 0x9a7a57);
        if (a.under) {
          for (let i of [-1, 1]) {
            if (s === 1) arch(-2.44, z + i, 2.44, z + i, 2.69, 0.31, 0.32, ash, 0.085);
            else arch(x + i, -2.44, x + i, 2.44, 2.69, 0.31, 0.32, ash, 0.085);
          }
          shadow(x, z, w, d);
        }
        break;
      }
      case 'pilar':
      case 'obelisco':
      case 'nicho':
        column(x, z, h, w, a.style);
        if (s === 4) {
          for (let j = 0; j < 4; j++) {
            const side = Math.sign(-x);
            block(detail, x + side * 0.46, 1.3 + j, z, 0.15, 0.78, 0.47, iron);
            if (near) {
              detail.add(
                new T.SphereGeometry(0.154, 8, 5).scale(0.93, 1.27, 1),
                bone,
                x + side * 0.56,
                1.24 + j,
                z,
              );
              for (let dz of [-1, 1])
                detail.add(
                  new T.SphereGeometry(0.052, 5, 3),
                  0x241d19,
                  x + side * 0.678,
                  1.26 + j,
                  z + dz * 0.066,
                );
            }
          }
        }
        break;
      case 'tumba':
        landing(a, x, z, w, d);
        effigy(x, h, z, s === 1 ? 1.31 : 1);
        shadow(x, z, w, d);
        if (near)
          for (let i = 0; i < 17; i++) {
            const u = x + (rand() - 0.5) * w * 0.88,
              v = z + rand() * 0.28 + d * 0.27;
            const k = rand() * 0.22;
            drum(detail, u, h, v, 0.044, 0.11 + k, bone);
            drum(light, u, h + 0.11 + k, v, 0.034, 0.084, 0xffdb8a, 0);
          }
        break;
      case 'torre':
        for (let j = 0; j < 13; j++) {
          const H = h / 13;
          drum(body, x, j * H, z, w * 0.51, H, j % 4 ? ash : sand, w * 0.51, 8, j < 12);
          if (j % 4 === 0) drum(body, x, j * H, z, w * 0.57, H * 0.35, iron, w * 0.57, 8);
        }
        for (let j = 0; j < 8; j++) {
          const a = (tau * j) / 8;
          block(detail, x + cos(a) * 1.03, h + 0.36, z + sin(a) * 1.03, 0.48, 0.72, 0.54, sand, -a);
        }
        flag(x, 8.5, z + 1.32, 1.26, 4.87, wine);
        shadow(x, z, 2.7, 2.7);
        break;
      case 'horno':
        for (let j = 0; j < 11; j++) {
          const y = (j * h) / 11,
            u = w * (0.46 + 0.085 * sin(j * 0.47));
          drum(body, x, y, z, u, h / 11, 0x793f2c, u, 12, j < 10);
          drum(body, x, y, z, u + 0.065, 0.162, iron, u + 0.065, 12);
        }
        for (let n = 0; n < 11; n++) {
          const a = (tau * n) / 11;
          detail.beam(
            [x + 1.69 * cos(a), 1, z + 1.69 * sin(a)],
            [x + 1.37 * cos(a), 7.42, z + 1.37 * sin(a)],
            0.118,
            bronze,
          );
          light.beam(
            [x + 1.78 * cos(a + 0.19), 1.69, z + 1.78 * sin(a + 0.19)],
            [x + 1.74 * cos(a + 0.19), 3.12, z + 1.74 * sin(a + 0.19)],
            0.05,
            0xff8a35,
            0.086,
          );
        }
        drum(light, x, h, z, 1.05, 0.14, 0xffb358, 1.13, 18);
        shadow(x, z, 3, 3);
        break;
      case 'baluarte':
        landing(a, x, z, w, d);
        for (let i = 0; i < 4; i++) block(body, x, (h * (i + 1)) / 5, z, w + 0.2, 0.085, d + 0.19, sand);
        break;
    }
  }
  if (s === 1) {
    medallion(0, 3.1, 1.99);
    for (const a of [-1, 1]) {
      arch(2.7 * a, -4.82, 2.7 * a, -1.18, 5.51, 0.49, 0.59, bone);
      arch(2.7 * a, -1.18, 2.7 * a, 3, 5.51, 0.49, 0.59, bone);
      arch(7.65 * a, -7.6, 7.65 * a, 2.4, 6.85, 0.68, 0.88, sand, 0.81);
      arch(7.65 * a, 2.4, 7.65 * a, 7.6, 6.85, 0.68, 0.88, bone);
      arch(7.65 * a, 2.4, 2.7 * a, 3, 5.69, 0.53, 0.74, sand);
      flag(2.7 * a, 5.54, 3.73, 1.12, 3.23, wine);
      flag(7.65 * a, 6.82, 3.17, 1.42, 4.63, teal);
      lamp(2.7 * a, 6.25, 3, 1.42);
      for (const z of [-4.82, -1.18]) lamp(a * 2.7, 5.98, z);
    }
    arch(-2.7, 3, 2.7, 3, 5.62, 0.55, 0.88, bone, 1.21);
    arch(-7.65, -7.6, 7.65, -7.6, 6.88, 0.8, 0.93, sand, 0.75);
    for (const z of [-4.82, -1.18]) arch(-2.7, z, 2.7, z, 5.57, 0.48, 0.73, sand, 1.32);
    wheel(0, 7.83, -7.56, 2.87);
    for (const a of [-1, 1]) detail.beam([a * 1.79, 10.02, -7.56], [a * 1.79, 12.41, -7.56], 0.045, bronze);
  }
  if (s === 2) {
    for (const a of [-1, 1]) {
      arch(3.1, a * 3.1, 8.7, a * 3.1, 5.13, 0.91, 1.39, sand);
      arch(-4.82, a * 2.7, -1.18, a * 2.7, 6.19, 0.47, 0.59, bronze);
      arch(-1.18, a * 2.7, 3.1, a * 3.1, 6.19, 0.59, 0.79, ash);
      for (const x of [3.1, 8.7]) lamp(x, 10.65, 3.1 * a, 1.55);
    }
    for (const x of [-4.82, -1.18, 3.1, 8.7]) arch(x, -3, x, 3, 5.92, 0.58, 0.68, sand, 0.9);
    for (let j = 0; j < 7; j++) {
      const x = 3 + j * 0.99;
      block(body, x, 8, 0, 0.93, 0.36, 7.5, ash);
      block(body, x, 8.53, 3.59, 0.66, 1.04, 0.42, sand);
    }
    wheel(5.87, 5.74, 3.57, 1.42);
  }
  if (s === 4) {
    // La cripta oriental. Las cajas conservan el paso de 1,40 m bajo la losa.
    for (const a of r.parts.filter((a) => ['cripta', 'umbral', 'urna'].includes(a.style))) {
      const x = (a.x1 + a.x0) / 2 - r.x,
        z = (a.y1 + a.y0) / 2 - r.z,
        w = a.x1 - a.x0,
        d = a.y1 - a.y0;
      const base = a.style === 'umbral' ? a.h : 0;
      if (a.style === 'urna') {
        landing(a, x, z, w, d);
        continue;
      }
      const n = base ? 6 : 8,
        dy = (a.top - base) / n;
      for (let i = 0; i < n; i++) {
        block(body, x, base + (i + 0.5) * dy, z, w, dy - 0.007, d, i === n - 1 || i === 0 ? ash : sand);
        if (i % 3 === 2) block(detail, x, base + (i + 0.91) * dy, z, w + 0.055, 0.079, d + 0.055, ash);
      }
    }
    block(body, 12, 4.42, 0, 6, 0.22, 6, ash);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const u = 10.4 + j * 1.06;
        block(detail, u, 1.97, side * 2.39, 0.8, 2.1, 0.07, iron);
        for (let k = 0; k < 3; k++) {
          const h = 1 + k * 0.64;
          block(detail, u, h, side * 2.28, 0.88, 0.075, 0.36, ash);
          drum(detail, u, h + 0.04, side * 2.26, 0.105, 0.27, (k + j) % 2 ? bronze : teal, 0.194);
          drum(detail, u, h + 0.31, side * 2.26, 0.194, 0.12, bronze, 0.083);
        }
      }
      for (let i = 0; i < 5; i++) {
        const u = rand() * 0.125,
          v = side * (0.81 + rand() * 0.12);
        drum(detail, 8.96 - i * 0.207, 0.02, v, 0.048, 0.14 + u, bone);
        drum(light, 8.96 - i * 0.207, 0.16 + u, v, 0.04, 0.074, 0xffd865, 0);
      }
      flag(8.95, 4, side * 1.56, 1.19, 2.68, 0x552835, -PI / 2);
      lamp(13.62, 0.94, side * 0.84, 0.78);
    }
    // Anillo suspendido frente al sarcófago y una corona sin dueño.
    torus(detail, 13.93, 2.22, 0, 1.42, 0.14, bronze, 0, PI / 2);
    torus(light, 13.78, 2.22, 0, 1.21, 0.028, 0xffc97a, 0, PI / 2);
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18;
      detail.beam(
        [13.99, 2.22 + 1.5 * cos(a), 1.5 * sin(a)],
        [13.99, 2.22 + 1.99 * cos(a), 1.99 * sin(a)],
        0.074,
        bronze,
        0.018,
      );
    }
    const effigyX = 13.46;
    detail.add(new T.SphereGeometry(0.47, 16, 11).scale(0.94, 1.42, 0.91), ash, effigyX, 2.05, 0);
    drum(detail, effigyX, 0.94, 0, 0.62, 0.97, 0x244e52, 0.27, 12);
    for (const a of [-1, 1]) {
      block(light, 13.045, 2.17, 0.155 * a, 0.024, 0.027, 0.131, 0xffba57, a * 0.38);
      ribbon(
        detail,
        [
          [13.34, 2.35, 0.26 * a],
          [13.56, 2.67, 0.61 * a],
          [13.52, 3.37, 0.56 * a],
          [13.69, 3.68, 0.37 * a],
        ],
        0.149,
        0.013,
        bronze,
      );
    }
    ring(detail, effigyX, 2.39, 0, 0.45, 0.056, gold);
    torus(detail, 8.99, 2.57, 0, 0.72, 0.084, bronze, 0, PI / 2);
    torus(light, 8.94, 2.57, 0, 0.53, 0.019, 0xfde08d, 0, PI / 2);
    for (let i = 0; i < 18; i++) {
      const x = 6 + rand() * 2.9;
      rockMark(x, (rand() - 0.5) * 0.81);
    }
    function rockMark(x, z) {
      block(detail, x, 0.018, z, 0.07, 0.031, 0.17, 0xb59967, rand() * 3);
    }
    for (const z of [-7.55, -2.61, 2.61, 7.55]) arch(-3.13, z, 3.13, z, 5.43, 0.68, 0.75, bone, 0.78);
    for (let i = 0; i < 3; i++)
      for (const a of [-1, 1]) {
        const z = [-7.55, -2.61, 2.61, 7.55];
        arch(a * 3.13, z[i], a * 3.13, z[i + 1], 5.4, 0.51, 0.73, sand, 0.81);
        arch(a * 3.13, z[i], -a * 3.13, z[i + 1], 5.47, 0.38, 0.28, ash, 0.68);
      }
    body.cloth((u, v) => [8.3 * cos(PI * u), 4.6 + 3.89 * sin(PI * u), v * 17 - 8.5], 18, 8, ash);
    for (const z of [-5, 0, 5]) {
      detail.beam([0, 8.33, z], [0, 4.53, z], 0.05, iron);
      ring(detail, 0, 4.52, z, 0.86, 0.084, bronze);
      for (let j = 0; j < 6; j++) {
        const x = 0.86 * cos((tau * j) / 6),
          y = z + 0.86 * sin((tau * j) / 6);
        detail.beam([0, 4.96, z], [x, 4.52, y], 0.024, bronze);
        lamp(x, 4.52, y, 0.5);
      }
    }
    medallion(0, 0, 2.23);
  }
  if (s === 6) {
    for (let j = 0; j < 3; j++) {
      const z = -3.3 - j * 0.49;
      ribbon(
        body,
        [
          [-3.2, 9, z],
          [-3.2, 10 + j * 0.6, z],
          [0, 11 + j * 0.6, z],
          [3.2, 10 + j * 0.6, z],
          [3.2, 9, z],
        ],
        0.36,
        0.36,
        iron,
        14,
      );
    }
    body.beam([-3.2, 7, -3.45], [3.2, 7, -3.45], 0.39, iron);
    wheel(0, 6.92, -3.09, 2.78);
    for (const a of [-1, 1]) {
      detail.beam([a * 1.45, 7, -3.2], [a * 1.45, 3.62, -3.2], 0.067, bronze);
      detail.beam([a * 1.45, 7, -3.2], [a * 1.45, 4.35, -1.48], 0.067, bronze);
    }
    block(body, 0, 3.65, -2.49, 3.26, 0.23, 2.12, iron);
    for (const x of [-1.4, 1.4]) lamp(x, 3.77, -1.86, 1.23);
  }
  if (s === 8) {
    medallion(0, 0, 2.84);
    for (let a of [-1, 1]) {
      arch(-3, 3 * a, 3, 3 * a, 7.3, 0.57, 0.73, teal);
      arch(3 * a, -3, 3 * a, 3, 7.3, 0.57, 0.73, teal);
      for (const b of [-1, 1]) {
        arch(3 * a, 3 * b, 8 * a, 8 * b, 7.6, 0.59, 0.56, sand);
        ribbon(
          detail,
          [
            [8 * a, 11, 8 * b],
            [6 * a, 13, 6 * b],
            [2.5 * a, 14, 2.5 * b],
            [0, 14.4, 0],
          ],
          0.28,
          0.17,
          bronze,
          14,
        );
        detail.beam([3 * a, 8.8, 3 * b], [a, 6.42, b], 0.025, gold);
        flag(8 * a, 10.45, b * 8 + 0.81, 1.36, 5.89, teal);
      }
    }
    ring(detail, 0, 12.92, 0, 8.5, 0.15, bronze);
    detail.add(new T.SphereGeometry(1.48, 20, 12), 0x1e2929, 0, 5.97, 0);
    torus(light, 0, 5.97, 0, 1.57, 0.055, 0xffd790, 0, 0.1, 48);
    for (let j = 0; j < 4; j++) {
      detail.add(
        new T.TorusGeometry(1.77 + j * 0.39, 0.057, 4, 36).rotateX(0.45 + 0.44 * j).rotateZ(0.69 * j),
        j % 2 ? gold : bronze,
        0,
        5.97,
        0,
      );
    }
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10;
      detail.add(
        new T.IcosahedronGeometry(0.15 + 0.07 * sin(3 * a), 0),
        gold,
        2.54 * cos(a),
        5.97 + 0.54 * sin(a),
        2.54 * sin(a),
      );
    }
  }

  yield* wildGround(kit, r);
  yield* crowns07(kit,s);
}
