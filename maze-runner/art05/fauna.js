import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { sin, cos } from '../art04/taller.js';
import { creature } from '../art04/fauna.js';
export function revised(d) {
  return d.category === 'guardian' || ['a04.salvaje.01', 'a04.alfa.06'].includes(d.id);
}
export async function specimen(d, q) {
  if (!revised(d)) return creature(d, q);
  if (d.category === 'guardian') return (await import('./guardianes.js')).guardian(d.i, q);
  if (d.category === 'alfa') return (await import('./alacran.js')).scorpion(q);
  return lynx(q);
}
const smooth = T.MathUtils.smoothstep;
async function lynx(q) {
  const { scene } = await new GLTFLoader().loadAsync('art05/lince-' + (q ? 'h' : 'm') + '.glb');
  const obj = new T.Group(),
    bones = [];
  function bone(name, y, z) {
    const b = new T.Bone();
    b.position.set(0, y, z);
    b.name = name;
    obj.add(b);
    bones.push(b);
    return b;
  }
  const spine = bone('dorso', 0.48, 0),
    head = bone('nuca', 0.56, 0.354),
    tail = bone('cola', 0.55, -0.439);
  for (const s of [-1, 1])
    for (const f of [-1, 1]) {
      bone('raíz' + s + ':' + f, 0.47, f * 0.265);
      bone('carpo' + s + ':' + f, 0.225, f * 0.31);
    }
  const detail = scene.getObjectByName('Mirada');
  detail.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  head.attach(detail);
  detail.castShadow = true;
  const g = scene.children[0].geometry,
    p = g.attributes.position;
  const indices = [],
    weights = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    let neck = smooth(z, 0.28, 0.41) * smooth(y, 0.37, 0.548),
      tip = smooth(-z, 0.428, 0.52);
    let leg = (1 - neck) * (1 - tip) * (1 - smooth(y, 0.315, 0.609)) * smooth(Math.abs(z), 0.055, 0.16);
    const j = 3 + (x > 0 ? 4 : 0) + (z > 0 ? 2 : 0),
      lower = leg * (1 - smooth(y, 0.074, 0.32));
    indices.push(0, neck ? 1 : 2, j, j + 1);
    weights.push(1 - neck - tip - leg, neck + tip, leg - lower, lower);
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  coat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 rest;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;');
    s.fragmentShader =
      'varying vec3 rest;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec3 v=rest*vec3(620.,560.,95.);
 v.y+=sin(v.z*0.39+v.x*.07)*1.62;
 float fibre=fract(sin(dot(floor(v),vec3(12.23,74.621,18.1)))*1571.62);
 diffuseColor.rgb*=1.+(fibre-.5)*.49/(1.+length(fwidth(v))); `,
      );
  };
  const body = new T.SkinnedMesh(g, coat);
  obj.add(body);
  body.castShadow = body.receiveShadow = true;
  obj.updateMatrixWorld(true);
  body.bind(new T.Skeleton(bones));
  return {
    obj,
    dispose: () => body.skeleton.dispose(),
    tick(t, pose) {
      const rate = pose === 2 ? 12 : 6.4,
        walk = pose === 2 ? 0.22 : pose === 1 ? 0.147 : 0;
      const spring = pose === 3 ? Math.max(0, sin(t * 4)) ** 3 : 0;
      spine.position.y = 0.48 + 0.005 * sin(3 * t) + walk * 0.105 * cos(rate * t * 2) - 0.08 * spring;
      spine.position.z = 0.144 * spring;
      head.rotation.y = 0.097 * sin(1.7 * t);
      head.rotation.x = 0.034 * sin(3 * t) + 0.225 * spring;
      head.position.y = spine.position.y + 0.08;
      head.position.z = 0.354 + 0.183 * spring;
      tail.rotation.z = 0.24 * sin(t * 3);
      tail.rotation.x = -spring;
      for (let n = 0; n < 4; n++) {
        let a = t * rate + [0, 3.55, Math.PI, 0.41][n],
          lift = Math.max(0, sin(a)),
          front = n % 2;
        const b = bones[3 + 2 * n],
          c = bones[4 + 2 * n];
        b.position.z =
          (front ? 1 : -1) * 0.265 + walk * (cos(a) * 0.55 + (front ? 0.36 : -0.36) * lift) + spring * 0.083;
        c.position.z = (front ? 1 : -1) * 0.31 + walk * cos(a) + spring * (front ? 0.166 : 0);
        c.position.y = 0.225 + walk * lift * 0.56 + spring * (front ? 0.087 : 0);
      }
    },
  };
}
