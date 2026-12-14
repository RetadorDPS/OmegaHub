import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import * as T from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

// Las cintas siguen arcos de la bóveda craneal. Un solo recorte alfa, sin ordenación.
const { sin, cos, PI } = Math;
// Una textura por orientación de UV. Los GLB llegan con la V ya invertida.
const threads07 = [];
function threadMap(glb = false) {
  const id = Number(glb);
  if (threads07[id]) return threads07[id];
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  for (let j = 0; j < 180; j++) {
    const u = (j * 31.817) % 128,
      w = 1 - Math.abs(1 - u / 64) ** 5;
    g.beginPath();
    g.moveTo(u, 0);
    g.bezierCurveTo(
      u + sin(j) * 6,
      80,
      u + 5 * cos(3 * j),
      140,
      64 + (u - 64) * 0.47 + sin(j) * 9,
      187 + w * (35 + 30 * sin(j * 27)),
    );
    const l = 84 + Math.floor(38 * cos(j * 22.3));
    g.strokeStyle = 'rgba(' + l + ',' + Math.floor(l * 0.68) + ',' + Math.floor(l * 0.49) + ',' + w + ')';
    g.lineWidth = j % 3 ? 1.07 : 2.33;
    g.stroke();
  }
  // Veladura sobre el pelo existente. No endurecer el borde recortado de las tarjetas.
  g.globalCompositeOperation = 'source-atop';
  const wash = g.createLinearGradient(0, 0, 19, 244);
  wash.addColorStop(0, '#1b1009a0');
  wash.addColorStop(0.38, '#dca57028');
  wash.addColorStop(0.58, '#29170e35');
  wash.addColorStop(1, '#331a1000');
  g.fillStyle = wash;
  g.fillRect(0, 0, 128, 256);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  t.flipY = !glb;
  threads07[id] = t;
  return t;
}
export function coiffure(i, q) {
  const verts = [],
    uv = [],
    ix = [],
    N = q ? 98 : 67;
  function strip(fn, steps = 10) {
    const offset = verts.length / 3;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      for (const s of [-1, 1]) {
        verts.push(...fn(t, s));
        uv.push((s + 1) / 2, 1 - t);
      }
      const a = offset + j * 2;
      if (j) ix.push(a - 2, a, a - 1, a - 1, a, a + 1);
    }
  }
  // Límite del cuero cabelludo en el sistema local del GLB, desde la raya a la nuca.
  const rings = [
    [0.169, 0.007, 0.012],
    [0.165, 0.033, 0.044],
    [0.155, 0.054, 0.064],
    [0.141, 0.069, 0.079],
    [0.121, 0.079, 0.094],
    [0.1, 0.084, 0.103],
    [0.08, 0.086, 0.107],
    [0.058, 0.086, 0.108],
    [0.025, 0.086, 0.101],
    [-0.006, 0.082, 0.09],
    [-0.033, 0.073, 0.081],
  ];
  for (let a = 0; a < N; a++) {
    const angle = a * 2.39996,
      lum = 0.0034 * sin(a * 37);
    const front = Math.max(0, cos(angle)),
      back = Math.max(0, -cos(angle));
    const end =
      7.75 -
      (i === 1 ? 3.34 : 2.6) * front ** 2 +
      2.21 * back +
      0.18 * sin(angle * 5) +
      0.46 * sin(angle * 3) * front +
      0.19 * cos(a * 7);
    strip((t, s) => {
      const b = angle + s * 0.169 + (0.76 + 0.26 * sin(i)) * (1 - t) ** 1.39,
        u = Math.min(9.999, t * end);
      const n = Math.floor(u),
        [y, x, z] = rings[n].map((e, h) => e + (rings[n + 1][h] - e) * (u - n));
      return [(x + lum) * sin(b) + 0.01 * (1 - t) ** 3, y + lum, 0.014 + (z + lum) * cos(b)];
    }, 14);
  }
  if (i === 2) {
    // Melena canosa bajo el ala. Los mechones se abren a ambos lados de la bufanda.
    for (let j = 0; j < 82; j++)
      strip((t, v) => {
        const a = 1.03 + (4.19 * j) / 81 + 0.063 * v + 0.18 * t * sin(j * 6.92 + t * 2);
        return [
          (0.075 + 0.025 * t + 0.012 * sin(4 * t)) * sin(a),
          0.106 - (0.18 + 0.032 * sin(39 * j)) * t,
          0.004 + (0.093 + 0.031 * t) * cos(a) - 0.024 * t,
        ];
      }, 9);
  }
  if (i === 1) {
    for (let j = 0; j < 41; j++)
      strip((t, v) => {
        const s = j % 2 ? 1 : -1,
          k = (j % 11) / 11,
          a = 0.82 + 0.48 * k + 0.012 * v + 0.42 * t + 0.057 * sin(7 * t + 3 * j),
          length = 0.116 + 0.069 * cos(j * 37);
        return [
          s * (0.075 + 0.013 * t + 0.017 * sin(PI * t)) * sin(a),
          0.126 - length * t,
          0.017 + 0.104 * cos(a),
        ];
      }, 11);
    // Raya lateral. Interpolar dos abanicos de mechones que se curvan
    // hacia cada sien, con extremos independientes de la línea de base.
    for (const dir of [-1, 1]) {
      const count = dir > 0 ? 32 : 17;
      for (let j = 0; j < count; j++) {
        const f = j / count,
          free = j % 7 === 0 ? 1 : 0;
        strip((t, v) => {
          const w = f + v * (free ? 0.009 : 0.057) * (1 - 0.32 * t),
            a = -0.44 + dir * (t * (dir > 0 ? 1.82 : 1.04) + 0.35 * w * t + 0.055 * sin(j * 13)),
            n = Math.sin(PI * t),
            h = 0.128 + 0.032 * w + 0.006 * cos(j * 4),
            end = 0.013 + 0.05 * w + 0.014 * sin(j * 13) - 0.018 * free,
            y = h + (end - h) * t + (dir > 0 ? 0.006 : 0.014) * n + 0.011 * sin(2 * PI * t),
            u = Math.max(
              0,
              Math.min(
                9.999,
                rings.findLastIndex(([e]) => e >= y),
              ),
            ),
            k = Math.min(9, Math.floor(u)),
            r = (rings[k][0] - y) / (rings[k][0] - rings[k + 1][0]),
            rad = (index) =>
              rings[k][index] * (1 - r) +
              rings[k + 1][index] * r +
              0.001 +
              n * (0.005 + 0.002 * cos(j * 4) + 0.003 * free);
          return [rad(1) * sin(a), y, 0.014 + rad(2) * cos(a)];
        }, 18);
      }
    }

    // Mechones sueltos en la raya y sobre el pabellón de cada oreja.
    for (const dir of [-1, 1])
      for (let j = 0; j < 21; j++) {
        strip((t, v) => {
          const lift = 0.009 * sin(t * PI),
            fringe = j % 4 === 0;
          const a = -0.42 + dir * t * (dir > 0 ? 1.49 : 0.89) + 0.009 * v + 0.061 * cos(j * 71);
          const y = 0.142 - t * (fringe ? 0.145 : 0.084) + 0.014 * sin(j * 91) + 0.014 * sin(t * PI * 2);
          const scale = 0.73 + 0.29 * sin(t * 2.25) + 0.042 * sin(5 * j) + lift;
          return [0.088 * scale * sin(a), y, 0.015 + 0.108 * scale * cos(a) + 0.0023 * cos(t * 13 + j)];
        }, 12);
      }
    for (let a = 0; a < 37; a++) {
      const angle = a * 2.399;
      strip((t, s) => {
        const b = angle + s * 0.225 + t * 2.47,
          u = t * 2.85;
        return [0.053 * sin(b) * sin(u), 0.09 + 0.052 * cos(b) * sin(u), -0.101 - 0.051 * cos(u)];
      });
    }
    for (const s of [-1, 1])
      for (let a = 0; a < 7; a++)
        strip((t, v) => {
          const b = 0.86 + a * 0.047 + 0.23 * t + v * 0.043;
          return [
            s * ((0.069 + 0.025 * sin(t * 2.5)) * sin(b) + 0.004 * sin(t * 8)),
            0.116 - t * (0.129 + 0.045 * sin(a)),
            0.012 + 0.096 * cos(b) + 0.004 * cos(t * 9),
          ];
        });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map: threadMap(),
      color: [0x987565, 0xe9bc9c, 0xe9dddd, 0xdfc9bc, 0x765d5e, 0xff9670][i],
      alphaTest: 0.49,
      roughness: 0.71,
      side: T.DoubleSide,
    }),
  );
}

export function sculpt(g, index) {
  // Desplazamiento local. Anclar la órbita permite reutilizar los párpados y los ojos.
  if (index === 1) return;
  const [jaw, chin, bridge, cheek, lip, age] = [
    [0.08, -0.003, 0.003, 0.001, 0.0008, 0],
    null,
    [0.14, -0.006, 0.007, -0.002, -0.001, 1],
    [-0.03, 0.002, 0.001, 0.004, -0.001, 0.83],
    [0.11, 0.005, -0.004, 0.003, 0.003, 0],
    [-0.13, -0.004, 0.003, 0.005, 0.002, 0.35],
  ][index];
  for (const part of ['skin', 'locks']) {
    const geo = g.getObjectByName(part).geometry,
      p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      let x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j);
      if (z < 0.02) continue;
      const w = (a, b, h, l) =>
        Math.exp(-(((Math.abs(x) - a) / h) ** 2 + ((y - b) / l) ** 2)) *
        T.MathUtils.smoothstep(z, 0.02, 0.055);
      const fold = w(0.034, 0.024, 0.016, 0.005) + w(0.029, -0.016, 0.005, 0.014);
      p.setXYZ(
        j,
        x * (1 + jaw * w(0.045, -0.04, 0.031, 0.023)),
        y + chin * w(0, -0.067, 0.046, 0.026) - age * fold * 0.0013,
        z +
          bridge * w(0, 0.01, 0.014, 0.025) +
          cheek * w(0.05, 0.01, 0.022, 0.021) +
          lip * w(0, -0.031, 0.02, 0.008) -
          age * 0.0019 * fold,
      );
    }
    if (part === 'skin') geo.computeVertexNormals();
  }
}
function iris(role) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  // El iris ocupa 12 mm sobre el globo. La esclerótica y la sombra del
  // párpado comparten una única superficie, incluso al mirar de perfil.
  g.fillStyle = '#b99884';
  g.fillRect(0, 0, 256, 256);
  g.save();
  g.translate(128, 128);
  g.scale(0.354, 0.354);
  g.translate(-128, -128);
  g.beginPath();
  g.arc(128, 128, 128, 0, 2 * PI);
  g.clip();
  const palette = {
    viajero: ['#9b682a', '#496253', '#29372d'],
    mara: ['#b68845', '#69734a', '#2d483b'],
    brann: ['#c28344', '#774228', '#39251c'],
    teo: ['#bf904e', '#977947', '#50301e'],
    silas: ['#817054', '#658084', '#2d3e4b'],
  }[role];
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [i, s] of [
    [0, '#000000'],
    [0.41, '#0d0a09'],
    [0.46, palette[0]],
    [0.65, palette[1]],
    [0.9, palette[2]],
    [1, '#0c0907'],
  ])
    grad.addColorStop(i, s);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 320; j++) {
    g.save();
    g.translate(128, 128);
    g.rotate(j * 2.39);
    g.fillStyle = j % 3 ? '#1a13113a' : '#ead79646';
    g.fillRect(49 + Math.sin(j) * 7, 0, 42 + 25 * Math.cos(j * 2.5), 1.6);
    g.restore();
  }
  const lid = g.createLinearGradient(0, 0, 0, 149);
  lid.addColorStop(0, '#120b09b8');
  lid.addColorStop(1, '#120b0900');
  g.fillStyle = lid;
  g.fillRect(0, 0, 256, 149);
  g.fillStyle = '#fffbec';
  g.beginPath();
  g.arc(90, 86, 15, 0, 7);
  g.fill();
  g.restore();
  const shade = g.createLinearGradient(0, 72, 0, 152);
  shade.addColorStop(0, '#1c100be8');
  shade.addColorStop(0.52, '#120b0977');
  shade.addColorStop(0.91, '#120b0900');
  g.fillStyle = shade;
  g.fillRect(0, 0, 256, 256);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function expression(g, surface, role = 'mara') {
  const skin = g.getObjectByName('skin'),
    hair = g.getObjectByName('locks');
  skin.material = surface('skin');
  hair.material = surface('locks');
  const tint = {
    brann: [0.083, 0.044, 0.023],
    silas: [0.27, 0.2, 0.139],
    mara: [0.098, 0.041, 0.019],
    teo: [0.07, 0.04, 0.019],
    viajero: [0.052, 0.032, 0.019],
  }[role];
  skin.material.customProgramCacheKey = () => 'retrato07-orbita';
  skin.material.onBeforeCompile = (shader) => {
    shader.uniforms.traveler = { value: role === 'viajero' ? 1 : 0 };
    shader.uniforms.browTint = { value: new T.Color(...tint) };
    shader.uniforms.weather = { value: { viajero: 0.39, mara: 0.13, brann: 0.78, silas: 1, teo: 0.2 }[role] };
    shader.vertexShader =
      'varying vec3 portrait;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nportrait=position;');
    shader.fragmentShader =
      'varying vec3 portrait; uniform vec3 browTint; uniform float weather; uniform float traveler;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 q=portrait;
 vec2 st=q.xy*1153.;
 float tiny=fract(sin(dot(floor(st),vec2(79.29,11.31)))*42785.);
 float cheek=smoothstep(.058,.096,q.z)*(1.-smoothstep(.004,.023,length(vec2(abs(q.x)-.048,q.y-.022))));
 diffuseColor.rgb*=1.-.4*step(.96,tiny)*cheek/(1.+length(fwidth(st)));
 float line=abs(q.x+.044-q.y*.233+.00032*sin(894.*q.y));
 // Pigmentación bajo la ceja y en la línea de las pestañas. El ruido
 // pierde contraste en la distancia, sin endurecer toda la cuenca.
 float t=clamp((abs(q.x)-.011)*23.,0.,1.);
 float arch=.055+(.008-.004*weather)*sin(t*3.14)-.003*t+.00069*sign(q.x);
 float mask=smoothstep(.052,.08,q.z)*smoothstep(.007,.014,abs(q.x))*(1.-smoothstep(.047,.056,abs(q.x)));
 float fibre=sin((q.y-q.x*sign(q.x)*.31)*4527.+9.*sin(q.x*455.))/(1.+length(fwidth(q*2450.)));
 float brow=1.-smoothstep(.0012,.0054-.002*t,abs(q.y-arch+.0006*fibre));
 float socket=exp(-pow(abs((q.y-.035)/.016),2.))*mask;
 float stipple=(tiny-.5)/(1.+length(fwidth(st)));
 diffuseColor.rgb*=1.+stipple*.16-.31*socket;
 diffuseColor.rgb=mix(diffuseColor.rgb,browTint*(.81+.34*fibre),brow*mask*.96);
 float crease=abs(q.y-.025-.0017*sin(137.*q.x));
 diffuseColor.rgb*=1.-weather*mask*.29*(1.-smoothstep(.00035,.00144,crease));
 float chin=smoothstep(.04,.08,q.z)*(1.-smoothstep(-.055,-.02,q.y))*smoothstep(.012,.036,abs(q.x));
 diffuseColor.rgb*=1.+weather*chin*(stipple*.66-.18);
 float beard=smoothstep(.031,.063,q.z)*(1.-smoothstep(-.008,.009,q.y+.043-1.11*max(0.,abs(q.x)-.025)));
 diffuseColor.rgb=mix(diffuseColor.rgb,browTint*(.85+.9*stipple),beard*smoothstep(.23,.38,weather)*.65);
 // Borde del labio, surco del mentón y transición de barba a mejilla.
 float seam=q.y+.019+traveler*(.012+.003*smoothstep(.011,.023,abs(q.x))-.0008*cos(462.*q.x));
 vec2 lip=vec2(q.x*44.,seam*132.);
 float mouth=(1.-smoothstep(.42,1.04,dot(lip,lip)))*smoothstep(.066,.083,q.z);
 diffuseColor.rgb*=vec3(1.,1.-mouth*.21,1.-mouth*.16);
 float contour=1.-smoothstep(.00045,.00135+.4*fwidth(seam),abs(seam));
 diffuseColor.rgb*=1.-traveler*mouth*(vec3(.11,.29,.21)+.72*contour);
 diffuseColor.rgb*=1.-weather*.24*(1.-smoothstep(.00035,.0016,line))*smoothstep(.013,.027,q.y)*(1.-smoothstep(.061,.079,q.y))*step(.075,q.z);
 `,
      );
  };

  const map = iris(role);
  const eyes = new T.Mesh(
    mergeGeometries(
      [-1, 1].map((side) => {
        const g = new T.SphereGeometry(0.0158, 12, 8),
          { position, uv } = g.attributes;
        for (let j = 0; j < position.count; j++) {
          uv.setXY(j, 0.5 + position.getX(j) / 0.034, 0.5 + position.getY(j) / 0.034);
        }
        return g.translate(0.03165 * side, 0.041, role === 'viajero' ? 0.0782 : 0.0796);
      }),
    ),
    new T.MeshStandardMaterial({ map, roughness: 0.62, color: 0xd9cec6 }),
  );
  eyes.name = 'esclerotica';
  g.add(eyes);
  const a = skin.geometry.attributes.position;
  const lids = a.clone(),
    brow = a.clone();
  for (let j = 0; j < a.count; j++) {
    let x = a.getX(j),
      y = a.getY(j),
      z = a.getZ(j),
      u = Math.abs(x) - 0.03165,
      v = y - 0.041;
    if (z < 0.082) continue;
    const w =
      Math.min(1, Math.max(0, (0.024 - Math.abs(u)) / 0.009)) *
      Math.max(0, Math.min(1, (0.019 - Math.abs(v)) / 0.01));
    lids.setY(j, y - v * w);
    lids.setZ(j, z + Math.abs(v) * w * 0.53);
    const f = Math.exp(-((u + 0.008) ** 2 / 0.00028 + (v - 0.018) ** 2 / 0.000078));
    brow.setY(j, y - 0.004 * f);
  }
  skin.geometry.morphAttributes.position = [lids, brow];
  skin.updateMorphTargets();
  return (t, angry) => {
    // Cierre rápido y recuperación más lenta. El iris sigue al párpado.
    const blink = (t % 4.3) - 3.85;
    skin.morphTargetInfluences[0] = 1 - T.MathUtils.smoothstep(Math.abs(blink), 0, blink < 0 ? 0.081 : 0.158);
    skin.morphTargetInfluences[1] = angry
      ? 0.96
      : 0.18 + 0.13 * Math.sin(t * 1.63) + 0.07 * Math.sin(t * 3.71);
    // El blanco se recoge sobre el eje del párpado en lugar de asomar al parpadear.
    eyes.scale.y = 1 - 0.92 * skin.morphTargetInfluences[0];
    eyes.position.y = 0.041 * (1 - eyes.scale.y);
    map.offset.set(-0.031 * Math.tanh(5 * sin(t * 0.97)) - 0.008 * sin(t * 2.7), -0.012 * cos(t * 1.14));
  };
}

export const doctor = async (high) =>
  (
    await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(high ? 'art05/mara.glb' : 'models/mara05.glb')
  ).scene;
export async function dressFirst(u, role) {
  const group =
    role === 'mara'
      ? await doctor(false)
      : (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/' + role + '05.glb'))
          .scene;
  const tick = expression(
    group,
    () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, side: T.DoubleSide }),
    role,
  );
  if (role === 'brann' || role === 'silas') fibers07(group.getObjectByName('locks'));
  if (role === 'silas' || role === 'mara') {
    const hair = coiffure({ mara: 1, silas: 2, teo: 0 }[role], 0);
    if (role === 'silas') hair.material.color.setRGB(5.2, 4.9, 4.5);
    group.add(hair);
  }
  const pigment = group.getObjectByName('skin').material;
  pigment.emissive.setHex({ mara: 0x27150f, silas: 0x241811, teo: 0x22150f, brann: 0x1e0e07 }[role]);
  // Los anclajes del NPC están más altos que los del traje de exposición.
  group.position.y = role === 'mara' ? -0.018 : -0.005;
  const neck = new T.LatheGeometry(
    [
      [0.052, -0.173],
      [0.057, -0.123],
      [0.058, -0.109],
      [0.053, -0.071],
      [0.05, -0.042],
      [0.054, -0.02],
    ].map((v) => new T.Vector2(...v)),
    24,
  );
  neck.translate(0, 0, -0.013);
  group.add(
    new T.Mesh(
      neck,
      new T.MeshStandardMaterial({
        color: { brann: 0x73472e, silas: 0x946650, mara: 0x9d694d, teo: 0x956447 }[role],
        roughness: 0.83,
      }),
    ),
  );
  group.scale.set(1.055, 1.055, 1.055);
  // Un cuello de tejido con pliegues sigue el anclaje del cuello. Reutiliza el cuello de piel.
  if (role === 'teo' || role === 'mara') {
    const folded = new T.LatheGeometry(
      [
        [0.095, -0.17],
        [0.113, -0.151],
        [0.116, -0.143],
        [0.101, -0.13],
        [0.096, -0.128],
        [0.102, -0.119],
        [0.089, -0.098],
        [0.083, -0.093],
        [0.074, -0.105],
      ].map((x) => new T.Vector2(...x)),
      30,
    );
    const p = folded.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      p.setY(i, p.getY(i) + 0.004 * Math.sin(5 * a) - Math.max(0, Math.cos(a)) ** 4 * 0.027);
    }
    folded.computeVertexNormals();
    group.add(
      new T.Mesh(
        folded,
        new T.MeshStandardMaterial({
          color: role === 'mara' ? 0x49746c : 0x365966,
          side: T.DoubleSide,
          roughness: 0.96,
        }),
      ),
    );
  }
  group.name = role + '05';
  // Conservar bata, gafas, mochila, animación y prop de la doctora original.
  const obsolete = [];
  u.root.traverse((o) => {
    if (
      o.isSkinnedMesh &&
      o.visible &&
      [o.name, o.parent.name].some(
        (n) => ['Head_Skin', 'Eyes', 'Eyebrows'].includes(n) || n.startsWith('Hair_'),
      )
    )
      obsolete.push(o);
  });
  if (!obsolete.length) return;
  for (const o of obsolete) o.visible = false;
  u.meshes.hair = [];
  for (const child of u.head.children) {
    if (child.name === 'montura05') {
      child.position.y -= 0.095;
      for (const lens of child.children)
        if (lens.geometry.type === 'CircleGeometry') {
          lens.material = lens.material.clone();
          lens.material.opacity = 0.074;
          lens.material.depthWrite = false;
        }
    }
    if (child.name === 'ala05') child.position.y -= 0.081;
    if (child.name === 'panuelo05') {
      child.position.set(0, -0.076, 0.016);
      child.scale.set(1.02, 1.08, 1.07);
    }
  }
  u.head.add(group);
  // Histéresis. Sólo se restauran los elementos que llevaba puestos este NPC.
  u.lod05 = (distance) => {
    const near = distance < (group.visible ? 7 : 5.75);
    if (near === group.visible) return;
    group.visible = near;
    for (const o of obsolete) o.visible = !near;
  };
  u.face05 = (t, angry) => {
    if (group.visible) tick(t + { mara: 0, brann: 1.04, silas: 0.66, teo: 2.4 }[role], angry);
  };
}

// Mismo recorte en las dos barbas y en la melena del viajero. El albedo
// horneado distingue las canas, las raíces y las puntas de cada mechón.
function fibers07(hair) {
  const m = hair.material;
  m.map = threadMap(true);
  m.color.setRGB(5.3, 8.6, 13);
  m.alphaTest = 0.33;
  m.roughness = 0.93;
}

export async function viajero07(u, brooch) {
  const g = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('models/viajero07.glb'))
    .scene;
  const cloth = g.getObjectByName('Manto');
  const hair = g.getObjectByName('locks');
  const tick = expression(
    g,
    () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, side: T.DoubleSide }),
    'viajero',
  );
  fibers07(hair);
  // La parte de barba permanece visible bajo los cascos abiertos.
  const geo = hair.geometry,
    pos = geo.attributes.position,
    indices = geo.index.array;
  const beard = [],
    scalp = [];
  for (let i = 0; i < indices.length; i += 3) {
    const j = indices[i],
      k = indices[i + 1],
      l = indices[i + 2];
    const front = (pos.getZ(j) + pos.getZ(k) + pos.getZ(l)) / 3;
    const h = (pos.getY(j) + pos.getY(k) + pos.getY(l)) / 3;
    (h < 0.017 && front > 0.009 ? beard : scalp).push(j, k, l);
  }
  indices.set(beard);
  indices.set(scalp, beard.length);
  const map = await new T.TextureLoader().loadAsync('textures/sarga07.webp');
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  cloth.material = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.96,
    side: T.DoubleSide,
  });
  const nape = g.getObjectByName('Nuca'),
    skin = g.getObjectByName('skin');
  nape.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  nape.visible = false;
  g.getObjectByName('skin').material.emissive.setHex(0x211409);
  g.scale.setScalar(1.055);
  g.position.y = -0.006;
  u.root.traverse((o) => {
    if (o.isSkinnedMesh && ['Head_Skin', 'Eyes', 'Eyebrows', 'Hair_SimpleParted'].includes(o.name))
      o.visible = false;
  });
  u.meshes.hair = [];
  brooch.add(cloth);
  u.head.add(g);
  const eyes = g.getObjectByName('esclerotica');
  const sight = new T.Vector3(),
    front = new T.Vector3();
  u.gaze07 = (camera) => {
    g.updateWorldMatrix(true, false);
    sight.setFromMatrixPosition(g.matrixWorld).sub(camera.position).normalize();
    front.setFromMatrixColumn(g.matrixWorld, 2).normalize();
    const dot = sight.dot(front);
    eyes.visible = dot < 0.44;
    nape.visible = dot > (nape.visible ? 0.62 : 0.72);
    skin.visible = !nape.visible;
  };
  u.art07 = (t, A, p) => {
    cloth.visible = !(A.torso || A.arms || u.bag.visible);
    const body = u.meshes.parts.Male_Ranger_Body;
    if (body)
      body.visible = !(u.armor?.built[A.torso]?.length && (A.torso === 'alpha' || A.torso === 'peto_cruel'));
    g.visible = !(A.head === 'casco_cruel' && u.armor?.built[A.head]?.length);
    hair.visible = A.head !== 'casco_cruel';
    geo.setDrawRange(0, A.head ? beard.length : indices.length);
    const helmet = u.armor?.built[A.head]?.[0];
    if (helmet && (A.head === 'casco_brann' || A.head === 'casco_cruel')) {
      helmet.position.y = A.head === 'casco_brann' ? -0.092 : -0.079;
      helmet.scale.set(0.89, 0.98, 0.98);
    }
    if (g.visible && skin.visible) tick(t, !!(p.stance || p.pose === 'rise'));
  };
}
