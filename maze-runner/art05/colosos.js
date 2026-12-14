import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
const plans = [
  ['nhal', 'semilla', 3.1, 0.94, 0.87, 0.02],
  ['ossia', 'manto', 1.66, 1.24, 0.39, 0.09],
  ['urd', 'badajo', 1.72, 1.84, 0.63, 0.54],
  ['veyra', 'branquias', 2.52, 1.17, 0.48, 0.19],
];
const { sin, cos, abs } = Math,
  ramp = T.MathUtils.smoothstep;
export async function guardian(i, q) {
  const [id, node, h, z0, roughness, metalness] = plans[i];
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('art05/' + id + '-' + (q ? 'h' : 'm') + '.glb');
  const base = scene.getObjectByName('Cauce');
  const g = base.geometry,
    p = g.attributes.position,
    obj = new T.Group();
  base.material.dispose();
  if (i < 3) {
    g.computeBoundingBox();
    g.translate(0, -g.boundingBox.min.y, 0);
    // Corregir sólo la suela tras la reducción de polígonos.
    for (let n = 0; n < p.count; n++) {
      const y = p.getY(n);
      if (y < 0.08) p.setY(n, y * ramp(y, 0.021, 0.08));
    }
    g.computeVertexNormals();
  }
  const bones = [];
  function joint(name, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    bones.push(b);
    obj.add(b);
    return b;
  }
  const spine = joint('eje', 0, h, 0),
    core = joint(node, 0, h, z0);
  // Tres parejas de apoyos. En Veyra definen secciones consecutivas de la aleta.
  for (let j = 0; j < 3; j++)
    for (const s of [-1, 1]) {
      const x = [1.49, 1.11, 1.58, 1.03 + j * 1.52][i];
      joint('radio' + j + '/' + s, s * x, [2.88, 0.89, 2.4, 2.57][i], i === 3 ? 0 : (j - 1) * 1.5);
    }
  const idx = [],
    ws = [];
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n),
      y = p.getY(n),
      z = p.getZ(n),
      u = abs(x);
    let a,
      b,
      k = z < -0.74 ? 0 : z > 0.74 ? 2 : 1,
      tip = 0;
    if (i === 0) {
      a = ramp(z, 0.92, 1.68) * (1 - ramp(u, 0.64, 1.22));
      k = z < -0.49 ? 0 : 2;
      b = (1 - ramp(y, 1.92, 3.54)) * ramp(u, 0.31, 1.24);
    } else if (i === 1) {
      a = ramp(z, 1, 1.87) * ramp(y, 0.34, 1.06);
      b = (1 - ramp(y, 0.26, 1.47)) * ramp(Math.hypot(x, z - 0.4), 1.1, 2.7);
    } else if (i === 2) {
      a = +(u < 0.31 && z > 1.557 && y < 1.78);
      b = ramp(u, 1.43, 2.25) * (1 - ramp(y, 2.16, 3.39));
    } else {
      a = ramp(-z, 1.33, 4.52) * (1 - ramp(u, 1.13, 1.85));
      b = ramp(u, 0.75, 1.97);
      k = u > 3.1 ? 1 : 0;
      tip = ramp(u, 1.52 + k * 1.58, 3.1 + k * 1.58);
    }
    if (i < 3) {
      const stance = 1 - ramp(y, 0.12, 0.47);
      a *= 1 - stance;
      b = Math.max(b, stance);
    }
    b *= 1 - a;
    const j = 2 + k * 2 + (x > 0 ? 1 : 0);
    idx.push(0, 1, j, tip ? j + 2 : 0);
    ws.push(1 - a - b, a, b * (1 - tip), b * tip);
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(ws, 4));
  const m = new T.MeshStandardMaterial({ vertexColors: true, metalness, roughness });
  m.customProgramCacheKey = () => 'relieve053-' + id;
  // Dirección del grano definida en la pose de enlace. Los surcos se
  // deforman con la piel. Un perfil de material por criatura.
  const surface = [
    '13.*relief.x+1.6*sin(relief.y*2.+relief.z*7.)',
    '13.*length(relief.zy-vec2(2.42,-.75))+.3*sin(5.*relief.x)',
    'relief.y*9.+.47*sin(11.*relief.x)+.33*cos(5.*relief.z)',
    '6.*relief.z+sin(relief.x*3.)+3.*relief.y',
  ][i];
  // Three usa la cadena de la función como clave por defecto, sin cerrar
  // sobre surface. Cada relieve necesita su propio programa al compartir escena.
  m.customProgramCacheKey = () => 'relieve06-' + id;
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 relief;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrelief=position;');
    s.fragmentShader =
      'varying vec3 relief;\n' +
      s.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
 vec3 cells=relief*vec3(73.,87.,67.);
 float pore=fract(673.23*sin(dot(floor(cells),vec3(18.9,71.17,44.38))))-.5;
 float grit=pore/(1.+length(fwidth(cells)));
 roughnessFactor=clamp(roughnessFactor+.3*grit,.21,.98);
 float phase05 = ${surface};
 float vein05 = 1.-smoothstep(.015,.16,abs(fract(phase05)-.5));
 float crevice05 = vein05/(1.+8.*fwidth(phase05));
 float stain05 = smoothstep(.3,.72,sin(phase05*.47+relief.z*2.9)*.35+.44+grit*.3);
 diffuseColor.rgb*=mix(vec3(.71,.64,.59),vec3(1.,.98,.93),stain05)*(1.+grit*.72-.29*crevice05);
 diffuseColor.rgb*=mix(vec3(.48,.45,.43),vec3(1.),smoothstep(0.,.97,relief.y));
 roughnessFactor=clamp(roughnessFactor+.1*stain05+.13*crevice05,.22,.96);`,
      );
  };
  const skin = new T.SkinnedMesh(g, m);
  obj.add(skin);
  skin.castShadow = skin.receiveShadow = true;
  obj.updateMatrixWorld(true);
  skin.bind(new T.Skeleton(bones));
  skin.computeBoundingSphere();
  skin.boundingSphere.radius += 1.48;
  return {
    obj,
    dispose: () => skin.skeleton.dispose(),
    tick(t, p, atk) {
      const cycle = t * [1.78, 1.34, 1.09, 1.92][i] * (p === 2 ? 2 : 1);
      const step = p === 1 || p === 2 ? 1 : 0;
      // Sin reloj externo, el ensayo repite un gesto completo. En combate
      // se obedece el progreso normalizado de la fase que entrega la IA.
      const u = (cycle / 4) % 1;
      const ease = (x) => ramp(x, 0, 1);
      const sync = Number.isFinite(atk?.progress) && ['wind', 'strike', 'recover'].includes(atk.phase);
      const wind = sync
        ? atk.phase === 'wind'
          ? ease(atk.progress)
          : atk.phase === 'strike'
            ? 1 - ease(atk.progress * 2)
            : 0
        : p === 3
          ? ease(u / 0.37) * (1 - ease((u - 0.37) / 0.15))
          : 0;
      const hit = sync
        ? atk.phase === 'wind'
          ? 0
          : atk.phase === 'strike'
            ? ease(atk.progress)
            : 1 - ease(atk.progress)
        : p === 3
          ? ease((u - 0.37) / 0.18) * (1 - ease((u - 0.55) / 0.4))
          : 0;
      const dy =
        i === 3 ? 0.241 * cos(cycle) - hit * 0.51 : 0.042 * sin(cycle) + step * 0.054 * cos(2 * cycle);
      spine.position.y = h + dy + [-0.19, 0.13, -0.116, 0.38][i] * wind;
      spine.rotation.x = [0.21, -0.19, 0.071, 0.18][i] * hit - [0.125, -0.084, 0.11, 0.18][i] * wind;
      core.position.y = h + dy + [-0.23, 0.29, 0.17, 0.48][i] * wind;
      core.position.z = z0 + [0.382, 0.41, 0, -0.08][i] * hit - [0.19, 0.12, 0.21, 0][i] * wind;
      core.rotation.x = [0.117, 0.18, 0, 0.24][i] * sin(cycle) - 0.15 * hit;
      core.rotation.z = i === 2 ? 0.52 * sin(cycle * 2.39) - 0.46 * wind : 0;
      core.rotation.y = i === 3 ? 0.36 * cos(cycle) : 0.081 * sin(cycle * 0.61);
      for (let j = 0; j < 6; j++) {
        const b = bones[2 + j],
          s = j % 2 ? 1 : -1,
          row = j >> 1,
          f = cycle * 2 + (j + row) * Math.PI;
        if (i === 3) {
          b.position.y = 2.57 + dy + 0.43 * row * sin(cycle - 0.39 * row);
          b.rotation.z = s * (0.38 * sin(cycle - 0.52 * row) + 0.24 * hit - 0.27 * wind);
        } else if (i === 1) {
          b.rotation.y = s * (0.146 + 0.1 * step) * cos(cycle + j) - s * wind * 0.19;
          b.position.y = 0.89 + step * 0.16 * Math.max(0, sin(f + j * 0.49)) + hit * (row === 2 ? 0.56 : 0);
        } else {
          b.position.z = (row - 1) * 1.5 + 0.32 * step * cos(f) + (row === 2 ? hit * 0.45 : 0);
          b.position.y =
            (i === 0 ? 2.88 : 2.4) + step * 0.31 * Math.max(0, sin(f)) + (row === 2 ? 0.43 * hit : 0);
          b.rotation.z = s * 0.029 * step * Math.max(0, sin(f));
        }
      }
    },
  };
}
