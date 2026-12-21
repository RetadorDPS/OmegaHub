// Piedra labrada, vegetación y metales de los ocho recintos. Todos los puntos
// son locales a la planta. Las piezas sólidas salen de los volúmenes del juego.
import * as T from '../vendor/three.module.js';
import { leavesCanvas, barkCanvas } from './proctex.js';
import { batch } from './memoriaDelArea.js';
import { patina07 } from './bovedas07.js';
import { environment } from './estratos3d.js';
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const bone = 0xe0cfa7,
  old = 0x938271,
  bronze = 0xab7138,
  dark = 0x443938,
  gold = 0xe6b55b,
  teal = 0x32756d;
function* build(r, walls, near) {
  const water = batch('Lámina'),
    body = batch('Mampostería'),
    detail = batch('Relieves'),
    light = batch('Luz de ofrenda');
  const meshes = [];
  let seed = r.sid * 351719 + 944;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function block(m, x, y, z, w, h, d, color, angle = 0) {
    m.add(new T.BoxGeometry(w, h, d).rotateY(angle), color, x, y, z);
  }
  function torus(m, x, y, z, r, t, c, ax = 0, ay = 0, n = 32) {
    m.add(
      new T.TorusGeometry(r, t, t < 0.065 ? 3 : 4, Math.min(n, near ? (r < 0.28 ? 10 : r < 1 ? 18 : n) : 16))
        .rotateX(ax)
        .rotateY(ay),
      c,
      x,
      y,
      z,
    );
  }
  function ring(m, x, y, z, r, t, c) {
    torus(m, x, y, z, r, t, c, PI / 2);
  }
  function drum(m, x, y, z, r, h, c, r2 = r, n = 12, hollow = false) {
    m.add(
      new T.CylinderGeometry(r2, r, h, Math.min(n, r < 0.11 ? 6 : r < 0.25 ? 8 : near ? n : 8), 1, hollow),
      c,
      x,
      y + h * 0.5,
      z,
    );
  }
  function ribbon(m, points, r1, r2, c, n = 8) {
    const line = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    line.arcLengthDivisions = n * 2;
    const k = r1 < 0.1 ? 4 : near ? 6 : 5,
      frame = line.computeFrenetFrames(n, false);
    m.cloth(
      (u, v) => {
        const i = Math.round(v * n),
          rad = (r1 + (r2 - r1) * v) * (1 + 0.088 * cos(5 * tau * u + 4 * v));
        return line
          .getPointAt(v)
          .addScaledVector(frame.normals[i], rad * cos(tau * u))
          .addScaledVector(frame.binormals[i], rad * sin(tau * u))
          .toArray();
      },
      k,
      n,
      c,
    );
  }
  // Dovelas trapezoidales con clave saliente y luz libre entre los fustes.
  function arch(x0, z0, x1, z1, y, t, depth, c, ratio = 1) {
    const len = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / len,
      uz = (z1 - z0) / len,
      R = len * 0.5 - t * 0.45;
    const n = near ? 9 : 7;
    const at = (a, rad, d) => [
      (x1 + x0) * 0.5 + ux * rad * cos(a) + uz * d,
      y + ratio * rad * sin(a),
      (z1 + z0) * 0.5 + uz * rad * cos(a) - ux * d,
    ];
    for (let j = 0; j < n; j++) {
      const key = j === (n - 1) / 2,
        q = key ? 1.32 : 1,
        begin = (PI * (j + 0.009)) / n,
        end = (PI * (j + 0.989)) / n;
      const verts = [];
      for (const a of [begin, end])
        for (const rad of [R - (q - 1) * t, R + q * t])
          for (const d of [-1, 1]) verts.push(...at(a, rad, d * depth * q * 0.5));
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      g.setIndex([
        0, 2, 4, 2, 6, 4, 1, 5, 3, 3, 5, 7, 0, 1, 2, 2, 1, 3, 4, 6, 5, 6, 7, 5, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6,
      ]);
      body.add(g.toNonIndexed(), key ? bone : j % 4 ? c : old);
      g.dispose();
    }
    const foot = (s) => Array.from({ length: 10 }, (_, i) => at((i * PI) / 9, R + t * s, depth * 0.51));
    if (near) ribbon(detail, foot(0.89), 0.042, 0.042, c === teal ? gold : bronze, 12);
  }
  function shadow(x, z, rx, rz) {
    if (!near) return;
    const k = shadows.length;
    shadows.push([x, z, rx, rz, k]);
  }
  const shadows = [];
  function column(x, z, h, w, a) {
    const u = w * 0.5,
      shade = a === 'obelisco' ? teal : 0xb6ab96;
    shadow(x, z, w * 1.35, w * 1.1);
    for (const [y, high, s, col] of [
      [0, 0.21, 1, dark],
      [0.21, 0.32, 0.94, old],
      [0.53, 0.1, 1, bone],
      [0.63, 0.19, 0.81, bronze],
      [h - 0.74, 0.12, 0.8, bronze],
      [h - 0.62, 0.39, 0.99, shade],
      [h - 0.23, 0.23, 1.08, bone],
    ])
      block(body, x, y + high * 0.5, z, w * s, high, w * s, col);
    const height = h - 1.56;
    // Tambores contiguos. El capitel y la basa tapan ambos extremos.
    for (let j = 0; j < 5; j++)
      body.add(
        new T.CylinderGeometry(u * (0.73 - 0.032 * j), u * (0.76 - 0.032 * j), height / 5, near ? 12 : 8, 1, true),
        j === 1 ? old : shade,
        x,
        0.82 + ((j + 0.5) * height) / 5,
        z,
      );
    for (const y of [0.84, h - 0.88, h * 0.49])
      drum(body, x, y, z, u * (y > h * 0.55 ? 0.69 : 0.79), 0.09, bronze);
    if (near)
      for (let k = 0; k < 8; k++) {
        const rad = (k * tau) / 8;
        detail.beam(
          [x + 0.732 * u * cos(rad), 1.05, z + 0.732 * u * sin(rad)],
          [x + 0.595 * u * cos(rad), h - 1, z + 0.595 * u * sin(rad)],
          0.037,
          bone, 0.03, 4,
        );
      }
    if (a === 'obelisco') {
      drum(detail, x, h, z, u * 0.85, 1.77, bronze, 0.013, 5);
      drum(light, x, h + 0.32, z, u * 0.75, 0.058, 0xb7ffff);
    }
  }
  function flag(x, y, z, width, height, color, rot = 0) {
    const pos = (u, v) => {
      const dx = width * (u - 0.5),
        d = 0.076 * sin(19 * u + 2 * v) + v * v * (0.16 + 0.15 * sin(v * 4 + u * 5));
      return [
        x + cos(rot) * dx + sin(rot) * d,
        y - v * (height + 0.36 * (1 - Math.abs(2 * u - 1)) + 0.045 * sin(53 * u)),
        z - sin(rot) * dx + cos(rot) * d,
      ];
    };
    const ornament = (fn, w, c) =>
      detail.cloth(
        (u, v) => {
          const a = pos(...fn(u, v));
          a[2] += 0.018 * cos(rot);
          a[0] += 0.018 * sin(rot);
          return a;
        },
        w,
        near ? 7 : 4,
        c,
      );
    detail.cloth(pos, near ? 10 : 7, near ? 6 : 4, color);
    detail.beam(pos(-0.11, 0), pos(1.11, 0), 0.052, bronze);
    for (const j of [0.05, 0.92]) ornament((u, v) => [j + u * 0.026, v], 1, gold);
    ornament(
      (u, v) => [0.5 + (0.21 + 0.025 * u) * cos(v * tau), 0.34 + ((0.21 * width) / height) * sin(v * tau)],
      1,
      gold,
    );
    ornament((u, v) => [0.5 + (u - 0.5) * 0.084 * sin(PI * v), 0.16 + 0.7 * v], 1, gold);
  }
  function lamp(x, y, z, h = 1) {
    drum(detail, x, y, z, h * 0.23, h * 0.17, dark, 0.31 * h, 8);
    drum(detail, x, y + 0.17 * h, z, h * 0.23, 0.21 * h, bronze, 0.36 * h, 8);
    for (let i = 0; i < 4; i++) {
      const a = i * 2.39,
        dx = 0.12 * h * cos(a),
        dz = 0.12 * h * sin(a);
      light.beam(
        [x + dx, y + 0.37 * h, z + dz],
        [x + dx * 0.6 + 0.046, y + (0.71 + 0.23 * sin(i * 7)) * h, z + dz * 0.81],
        h * 0.125,
        i % 2 ? 0xffab42 : 0xffe6a4,
        0.005,
        5,
      );
    }
  }
  // Efigie encapuchada. El manto está plisado en torno a las rodillas.
  function effigy(x, y, z, s) {
    const p = (a, b, d) => [x + a * s, y + b * s, z + d * s];
    drum(body, x, y, z, s * 0.73, 0.26 * s, dark, 0.72 * s, 8);
    detail.cloth(
      (u, v) => {
        const a = tau * u,
          k = 0.54 - 0.27 * v + 0.18 * Math.exp(-((v - 0.88) ** 2) / 0.012) + 0.047 * cos(a * 14 + v * 2);
        return p(k * sin(a), 0.25 + v * 1.91, (k * 0.72 + 0.038 * sin(6 * a)) * cos(a) - 0.09 * v);
      },
      near ? 36 : 20,
      near ? 9 : 7,
      0x948f7e,
    );
    detail.cloth(
      (u, v) => {
        const a = u * PI * 1.68 + 0.16 * PI,
          k = 0.32 * (1 - v ** 3);
        return p(k * sin(a), 1.94 + v * 0.85 + 0.12 * sin(2 * a) * (1 - v), k * cos(a) - 0.04 + v * 0.22);
      },
      18,
      9,
      old,
    );
    detail.add(new T.SphereGeometry(0.24, 12, 8).scale(0.82, 1.28, 1), 0x241d19, ...p(0, 2.29, 0.047));
    for (const a of [-1, 1]) {
      ribbon(
        detail,
        [p(0.36 * a, 1.95, -0.04), p(0.44 * a, 1.52, 0.17), p(0.23 * a, 1.72, 0.47)],
        s * 0.174,
        s * 0.123,
        old,
      );
      detail.beam(p(0.21 * a, 1.72, 0.47), p(0.07 * a, 1.84, 0.54), s * 0.085, bone, s * 0.058);
    }
    torus(detail, x, y + 2.31 * s, z - 0.23 * s, 0.64 * s, 0.037 * s, bronze);
    torus(light, x, y + 1.91 * s, z + 0.53 * s, 0.142 * s, 0.018 * s, 0xf6cb78);
  }
  function landing(a, x, z, w, d) {
    block(body, x, a.h * 0.5, z, w, a.h, d, old);
    block(body, x, a.h - 0.065, z, w + 0.035, 0.13, d + 0.035, bone);
    for (let j = 0; j < 4; j++)
      block(body, x, a.h * (0.16 + 0.209 * j), z, w + 0.093, 0.078, d + 0.09, j == 3 ? bronze : dark);
  }
  function medallion(x, z, r) {
    drum(detail, x, 0.013, z, r, 0.016, 0x4b4840, r, 48);
    for (const [s, t, c] of [
      [1, 0.054, old],
      [0.91, 0.042, bronze],
      [0.87, 0.014, gold],
      [0.53, 0.026, teal],
      [0.21, 0.035, gold],
    ])
      ring(detail, x, 0.036, z, r * s, t, c);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      detail.cloth(
        (u, v) => {
          const q = a + 0.14 * (u - 0.5) * sin(v * PI),
            k = r * (0.25 + v * (i % 2 ? 0.34 : 0.59));
          return [x + k * cos(q), 0.044, z + k * sin(q)];
        },
        1,
        4,
        i % 2 ? old : gold,
      );
    }
  }
  const petals = { xyz: [], st: [], ix: [] },
    bark = batch('Corteza');
  const kit = {
    petals,
    bark,
    water,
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
  };
  yield* environment(kit, r);
  yield true; // Nada ha llegado aún a la GPU.
  if (petals.ix.length) {
    const foliage = new T.CanvasTexture(leavesCanvas());
    foliage.colorSpace = T.SRGBColorSpace;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(petals.xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(petals.st, 2));
    g.setIndex(petals.ix);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.MeshLambertMaterial({ color: 0xf59ac2, map: foliage, alphaTest: 0.41, side: T.DoubleSide }),
    );
    m.userData.ownMap = true;
    m.position.set(r.x, 0, r.z);
    meshes.push(m);
  }
  for (const b of [body, detail, light, water, bark]) {
    const m = b.finish(),
      g = m.geometry;
    if (!g.attributes.position.count) {
      g.dispose();
      m.material.dispose();
      continue;
    }
    m.position.set(r.x, 0, r.z);
    if (b === bark) {
      m.userData.ownMap = true;
      const map = new T.CanvasTexture(barkCanvas());
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = map.wrapT = T.RepeatWrapping;
      m.material.map = map;
      const uv = g.attributes.uv,
        pos = g.attributes.position;
      for (let j = 0; j < pos.count; j++) uv.setXY(j, (pos.getX(j) + pos.getZ(j)) * 0.54, pos.getY(j) * 0.25);
    } else if (b === water) {
      m.material.dispose();
      m.castShadow = false;
      const time = { value: 0 };
      m.material = new T.MeshPhongMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        forceSinglePass: true,
        side: T.DoubleSide,
        specular: 0x8dbcc5,
        shininess: 47,
      });
      m.material.onBeforeCompile = (shader) => {
        shader.uniforms.poolTime = time;
        shader.fragmentShader =
          'uniform float poolTime;\n' +
          shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `
       // Fase fija en el mundo: al girar la cámara las ondas permanecen en la pila.
       vec3 uvw=cameraPosition+(vec4(-vViewPosition,0.0)*viewMatrix).xyz;
       vec2 waves=vec2(sin(uvw.x*9.0+sin(uvw.z*13.0)+poolTime), cos(uvw.z*12.0+sin(uvw.x*5.0)+poolTime*.76));
       waves+=.36*vec2(cos(uvw.z*24.+poolTime*1.9),sin(dot(uvw.xz,vec2(16.,21.))-poolTime*2.1));
       normal=normalize(normal+mat3(viewMatrix)*vec3(waves.x*.09,0.,waves.y*.079));
       float rim = pow(1.0-max(0.,dot(normal,normalize(vViewPosition))),3.);
       float glint=smoothstep(1.02,1.34,waves.x*waves.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.138,.152),.32);
       diffuseColor.rgb+=vec3(.22,.34,.39)*rim+vec3(.056,.092,.096)*glint;
       diffuseColor.a=mix(.78,.96,rim);
     `,
          );
      };
      m.onBeforeRender = () => {
        time.value = performance.now() * 0.00072;
      };
    } else if (b === light) {
      m.material.dispose();
      m.material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
      m.castShadow = false;
    } else {
      if (b === body) patina07(g,r.sid);
      const material = m.material;
      material.map = walls[3]?.map || null;
      if (material.map)
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
       vec3 grain=texture2D(map,vMapUv*0.52).rgb;
       diffuseColor.rgb *= clamp(0.59+2.18*grain,0.55,1.51);
     `,
          );
        };
    }
    m.userData.collision = b === body || b === bark;
    meshes.push(m);
  }
  if (shadows.length) {
    const positions = [],
      colors = [],
      ix = [];
    for (const [x, z, r, d] of shadows) {
      const start = positions.length / 3;
      for (let k = 0; k <= 2; k++)
        for (let j = 0; j < 12; j++) {
          const a = (tau * j) / 12;
          positions.push(x + 0.5 * r * k * cos(a), 0.053, z + 0.5 * d * k * sin(a));
          colors.push(0.043, 0.027, 0.014, [0.84, 0.42, 0][k]);
          const i = start + k * 12 + j,
            b = start + k * 12 + ((j + 1) % 12);
          if (k) ix.push(i, b, i - 12, b, b - 12, i - 12);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
    g.setIndex(ix);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        vertexColors: true,
        depthWrite: false,
        forceSinglePass: true,
      }),
    );
    m.position.set(r.x, 0, r.z);
    meshes.push(m);
  }
  return meshes;
}

export class Courts054 {
  constructor(world, parent, colliders, maps) {
    this.parent = parent;
    this.colliders = colliders;
    this.maps = maps;
    this.rooms = world.courts.map((room) => ({ room, meshes: [], tier: 0 }));
    this.stats = { live: 0, triangles: 0 };
  }
  update(p, vis) {
    const s = this.stats;
    s.live = s.triangles = 0;
    for (const chunk of this.rooms) {
      const { room, meshes, tier } = chunk;
      const d = p.floor ? Infinity : Math.hypot(room.x - p.x, room.z - p.y);
      const q = d < (tier === 2 ? 34 : 29) ? 2 : d < (tier ? 69 : 56) ? 1 : 0;
      // Anticipar sólo la aproximación. Entre dos radios consecutivos
      // se construye una pieza por actualización. Un salto de ubicación
      // termina la tarea antes de resolver la cámara. No se retienen mallas
      // terminadas ni texturas si el jugador se aleja a mitad del proceso.
      const warm = q === tier && !p.floor ? (!tier && d < 68 ? 1 : tier === 1 && d < 42 ? 2 : 0) : 0;
      if (chunk.job && chunk.job.target !== (warm || q)) chunk.job = null;
      if (warm) {
        const job = (chunk.job ??= { target: warm, iter: build(room, this.maps, warm === 2) });
        if (!job.ready) job.ready = job.iter.next().value === true;
      }
      if (q !== tier) {
        for (const m of meshes) {
          const j = this.colliders.indexOf(m);
          if (j >= 0) this.colliders.splice(j, 1);
          m.removeFromParent();
          if (m.userData.ownMap) m.material.map.dispose();
          m.geometry.dispose();
          m.material.dispose();
        }
        chunk.tier = q;
        chunk.meshes = [];
        if (q) {
          const it = chunk.job?.iter || build(room, this.maps, q === 2);
          let result;
          do {
            result = it.next();
          } while (!result.done);
          chunk.meshes = result.value;
        }
        chunk.job = null;
        for (const m of chunk.meshes) {
          this.parent.add(m);
          m.updateMatrixWorld(true);
          if (m.userData.collision) this.colliders.push(m);
        }
      }
      const show = q && (d < 24 || !vis || vis.rectVisible(room.x - 16, room.z - 16, room.x + 16, room.z + 16));
      for (const m of chunk.meshes) {
        m.visible = !!show;
        if (show) {
          s.live++;
          s.triangles += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3;
        }
      }
    }
  }
}
