import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { sustitutoFauna, marcarCaido, tomar, soltar } from './tripo02.js';

// Nuca, grupa, carpo, cruz, eje de las patas, amplitud, talla. Metros de autor.
export const anatomy05 = {
  lobo: [0.57, 0.607, 0.23, 0.68, 0.362, 0.27, 1.08],
  jabali: [0.52, 0.716, 0.23, 0.635, 0.413, 0.18, 1.15],
  caiman: [0.577, 0.58, 0.105, 0.211, 0.399, 0.15, 1],
  zorro: [0.558, 0.584, 0.222, 0.673, 0.369, 0.23, 0.69],
  lince: [0.351, 0.467, 0.177, 0.546, 0.282, 0.197, 1.1],
  oso: [0.72, 0.742, 0.316, 0.81, 0.477, 0.279, 1.32],
};
const smooth = T.MathUtils.smoothstep;
function rig(g, spec) {
  const [neck, hip, knee, height, leg] = anatomy05[spec],
    reptile = spec === 'caiman',
    p = g.attributes.position;
  const joints = [],
    weights = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const head = smooth(z, neck - 0.114, neck + 0.16) * smooth(y, height * 0.44, height * 0.84);
    const tail = smooth(-z, hip - 0.072, hip + 0.1) * (reptile ? 1 : smooth(y, 0.11, height * 0.66)),
      tip = tail * smooth(-z, hip + 0.22, hip + 0.62);
    const paw = reptile
      ? smooth(Math.abs(x), 0.209, 0.361)
      : (1 - smooth(y, height * 0.49, height * 1.013)) *
        smooth(Math.abs(z), 0.09, leg * 0.8) *
        smooth(Math.abs(x), 0.008, spec === 'lince' ? 0.061 : 0.09);
    const ankle = 1 - smooth(y, knee * 0.41, knee * 1.53);
    const n = 4 + (x > 0 ? 4 : 0) + (z > 0 ? 2 : 0);
    if (tail > 0.65 || (tail > 0 && !paw)) {
      joints.push(0, 2, 3, 0);
      weights.push(1 - tail, tail - tip, tip, 0);
    } else {
      // El oso es plantígrado. Toda la planta, incluido el talón
      // interior, permanece en el hueso de apoyo cuando baja la grupa.
      const sole = spec === 'oso' ? 1 - smooth(y, 0.058, 0.171) : 0;
      const k = Math.max(sole, paw) * (1 - head) * (1 - tail);
      joints.push(0, head ? 1 : 2, n, n + 1);
      weights.push(1 - head - tail - k, head + tail, k * (1 - ankle), k * ankle);
    }
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  return g;
}
// Duración de apoyo, desfase posterior/anterior, elevación del carpo y balanceo.
export const tracks05 = {
  lobo: [0.57, 0.412, 0.12, 0.021],
  zorro: [0.546, 0.46, 0.106, 0.017],
  lince: [0.606, 0.38, 0.119, 0.018],
  jabali: [0.628, 0.33, 0.083, 0.027],
  oso: [0.664, 0.214, 0.138, 0.041],
  caiman: [0.687, 0.273, 0.041, 0.009],
};
function mantle(shader, reptile) {
  shader.vertexShader =
    'varying vec3 rest052;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest052=position;');
  shader.fragmentShader =
    'varying vec3 rest052;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      reptile
        ? `#include <color_fragment>
    // Osteodermos escalonados. Muestreo en posición de reposo para acompañar la cola.
    vec2 grid05=vec2(rest052.z*16.,(abs(rest052.x)-rest052.y*.78)*23.);
    grid05.y+=.23*sin(12.*rest052.z)+.096*sin(29.*rest052.x);
    float aa05=length(fwidth(grid05));
    grid05.x+=.5*mod(floor(grid05.y),2.);
    vec2 cell05=abs(fract(grid05)-.5);
    float margin05=max(cell05.x,cell05.y)+.24*min(cell05.x,cell05.y);
    float tint05=fract(1689.21*sin(dot(floor(grid05),vec2(12.92,73.64))));
    float scale05=mix(1.09,.61,smoothstep(.39,.55,margin05))+.27*(tint05-.45);
    diffuseColor.rgb*=mix(1.,scale05,1.-smoothstep(.19,.89,aa05));`
        : `#include <color_fragment>
    vec3 grain=rest052*vec3(410.,340.,74.);
    grain.y+=12.*sin(rest052.z*16.)+2.3*sin(rest052.x*152.);
    float hair=fract(sin(dot(floor(grain),vec3(12.23,74.621,18.1)))*1571.62);
    diffuseColor.rgb*=1.+(hair-.5)*.8/(1.+length(fwidth(grain))); `,
    );
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Malla compartida por especie (o por pieza de tripo02): [cerca, lejos, material del GLB o null].
// Se pide al acercarse, se reutiliza entre instancias y se suelta 40 s después de la última (M13).
function cargar(ruta, spec, horneado) {
  return loader.loadAsync(ruta).then(({ scene }) => {
    const mesh = scene.getObjectByName('Cuerpo');
    const low = scene.getObjectByName('Distancia');
    // copias de tripo02: pesos ya horneados (tools/tripo02/derivar.mjs) y mapas propios
    const fix = (g) => (horneado && g.attributes.skinIndex ? g : rig(g, spec));
    const mat = horneado ? mesh.material : (mesh.material.dispose(), null);
    return [fix(mesh.geometry), low ? fix(low.geometry) : null, mat];
  });
}
function liberarMalla([geo, far, mat]) {
  geo.dispose();
  far?.dispose();
  if (mat) {
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) mat[k]?.dispose();
    mat.dispose();
  }
}
async function malla(spec, forzado = null) {
  const alt = forzado || sustitutoFauna(spec);
  if (alt) {
    try {
      return { clave: alt.id, alt, data: await tomar(alt.id, () => cargar(alt.ruta, spec, true), liberarMalla) };
    } catch (e) {
      marcarCaido(alt.id, e);   // la copia no llegó o no se decodifica: el lobo de siempre
    }
  }
  if (!anatomy05[spec]) throw Error("Sin malla orgánica alternativa: "+spec);
  return { clave: spec, alt: null, data: await tomar(spec, () => cargar('models/' + spec + '05.glb', spec, false), liberarMalla) };
}
/** forzado: una entrada de tripo02 (entradaT2) aunque esté apagada; sólo el laboratorio de modelos. */
export async function wild05(spec, forzado = null) {
  const { clave, alt, data } = await malla(spec, forzado);
  const [geo, farGeometry, glbMat] = data;
  const [neck, hip, knee, height, leg, amplitude, scale] = alt?.anat || anatomy05[spec],
    reptile = spec === 'caiman';
  const skin = glbMat ? glbMat.clone() : new T.MeshStandardMaterial({ vertexColors: true, roughness: reptile ? 0.62 : 0.87 });
  if (glbMat) skin.emissive = new T.Color(0);   // destello de golpe por individuo; los mapas se comparten
  skin.onBeforeCompile = (shader) => {
    if (!glbMat) mantle(shader, reptile);
    // Luz difusa rebotada, modulada por el pigmento para recuperar el hocico a contraluz.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*${reptile ? '0.358' : glbMat ? '0.12' : '0.159'};`,
    );
  };
  skin.customProgramCacheKey = () => (reptile ? 'caiman05' : glbMat ? 'tripo02' : 'pelo05');
  const obj = new T.Group(),
    bones = [];
  const bone = (y, z) => {
    const b = new T.Bone();
    b.position.set(0, y, z);
    obj.add(b);
    bones.push(b);
    return b;
  };
  const torso = bone(height, 0),
    head = bone(height, neck),
    tail = bone(height, -hip),
    tip = bone(height * 0.6, -hip - 0.28);
  for (let n = 0; n < 4; n++) {
    bone(height, n % 2 ? leg : -leg);
    bone(knee, n % 2 ? leg : -leg);
  }
  const body = new T.SkinnedMesh(geo, skin);
  body.castShadow = body.receiveShadow = true;
  obj.add(body);
  obj.updateMatrixWorld(true);
  body.bind(new T.Skeleton(bones));
  body.boundingSphere = geo.boundingSphere.clone();
  body.boundingSphere.radius += 0.42;
  obj.rotation.y = Math.PI;
  obj.scale.setScalar(scale);
  // Mancha de contacto graduada. Una sola malla, sin textura ni luz nueva.
  const pad = new T.PlaneGeometry(spec === 'oso' ? 1.25 : 0.85, leg * 4.4, 8, 12).rotateX(-Math.PI / 2);
  const uv = pad.attributes.uv,
    rgba = [];
  for (let n = 0; n < uv.count; n++)
    rgba.push(0, 0, 0, 0.54 * Math.max(0, 1 - 4 * ((uv.getX(n) - 0.5) ** 2 + (uv.getY(n) - 0.5) ** 2)) ** 2);
  pad.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
  const shade = new T.Mesh(
    pad,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  shade.position.y = 0.018;
  obj.add(shade);
  const [stance, offset, rise, bob] = alt?.pasos || tracks05[spec];
  let phase = 0,
    gallop = 0,
    gone = false;
  return {
    obj,
    body,
    id: alt?.id || null,
    dispose() {
      if (gone) return;
      gone = true;
      body.skeleton.dispose();
      pad.dispose();
      shade.material.dispose();
      skin.dispose();
      obj.removeFromParent();
      soltar(clave);
    },
    update(gv, t, step, wind, strike, dk, flash, distance = 0, dt = 1 / 30) {
      if (farGeometry && (distance > 8 || distance < 6.5)) body.geometry = distance > 8 ? farGeometry : geo;
      const rest = gv.sleeping || ['sleep', 'rest', 'stone'].includes(gv.posture);
      // M13 (tripo02): salto con las patas recogidas; la marcha se congela en el aire
      const a = gv.atk,
        leapP = alt?.salto && a?.kind === 'leap' && a.phase === 'strike' ? Math.min(1, a.t / (a.dur || 0.44)) : -1,
        airborne = leapP >= 0;
      const flex = rest || dk || airborne ? 0 : Math.min(1, step / Math.max(0.001, 1.2 * dt));
      // M13 (tripo02): al correr la zancada se alarga (galope), sin cambiar el apoyo: la mano sigue clavada
      if (alt?.zancada) {
        const run = smooth(step / Math.max(1e-3, dt), 2.2, 5.5);
        gallop += (run - gallop) * Math.min(1, dt * 1.5);
      }
      const stride = amplitude * (1 + (alt?.zancada || 0) * gallop);
      const low = gv.submerged ? 0.15 : rest ? height * 0.42 : wind * height * (alt ? 0.16 : 0.126);
      const arc = spec === 'jabali' ? 0.29 : spec === 'oso' ? 0.18 : 0.11;
      const attack = airborne
        ? alt.salto * Math.sin(leapP * Math.PI)
        : strike * (a?.kind === 'leap' ? (alt ? 0 : 0.27) : 0.1);
      // mordisco: en el salto, la boca llega adelante al caer (el golpe cuenta a partir del 60 %)
      const bite = airborne ? smooth(leapP, 0.3, 0.7) * (1 - smooth(leapP, 0.9, 1)) : strike;
      const hurt = alt?.retroceso && gv.hitT > 0 ? Math.min(1, gv.hitT / 0.25) : 0;
      if (flex > 0)
        phase =
          (phase + Math.min(Math.PI, (step * Math.PI * stance) / (stride * scale * flex))) % (2 * Math.PI);
      shade.visible = !dk && !gv.submerged && distance < 15;
      shade.position.y = 0.018 - attack;
      shade.material.opacity = 1 - attack * 2;
      // con mapas propios el rojo del golpe satura antes que con colores de vértice
      skin.emissive.copy(flash);
      if (glbMat) skin.emissive.multiplyScalar(0.5);
      obj.rotation.z = dk * 1.53;
      obj.position.y = attack + dk * (reptile ? 0.22 : 0.191) * scale;
      torso.position.y = height + 0.008 * Math.sin(t * 2.7) + bob * flex * Math.cos(2 * phase) - low - 0.035 * hurt;
      torso.rotation.y = reptile ? 0.105 * flex * Math.sin(phase) : 0.026 * flex * Math.sin(phase);
      torso.rotation.z = (reptile ? 0.012 : bob * 1.6) * flex * Math.sin(phase);
      head.position.y = torso.position.y + bite * 0.038;
      head.position.z = neck + (alt ? 0.16 : 0.126) * bite - 0.048 * wind - 0.05 * hurt;
      head.rotation.x =
        (rest ? 0.23 : gv.posture === 'feed' ? 0.32 : 0) +
        arc * wind -
        0.16 * bite +
        0.028 * Math.sin(2.17 * t) -
        0.3 * hurt;
      head.rotation.y = 0.086 * Math.sin(t * 1.31) - torso.rotation.y + 0.22 * hurt * Math.sin(t * 31);
      tail.position.y = torso.position.y;
      // La cola continúa el balanceo de la grupa con retardo distal.
      const sweep = reptile ? 0.27 : spec === 'oso' ? 0.038 : spec === 'zorro' ? 0.182 : 0.116;
      tail.rotation.y = sweep * Math.sin(t * 1.5 + phase);
      tail.rotation.x = reptile ? 0 : (spec === 'zorro' ? 0.088 : 0.031) * Math.cos(phase + t * 1.35);
      tip.rotation.y = 1.5 * sweep * Math.sin(t * 1.5 + phase - 0.46);
      tip.rotation.x = 0.86 * tail.rotation.x;
      tip.position.y =
        height * 0.6 + (reptile ? 0 : torso.position.y - height + 0.28 * Math.sin(tail.rotation.x));
      tip.position.x = -0.28 * Math.sin(tail.rotation.y);
      for (let j = 0; j < 4; j++) {
        const upper = bones[4 + 2 * j],
          lower = bones[5 + 2 * j];
        const f = j % 2 ? 1 : -1;
        const cycle = (phase / (2 * Math.PI) + (j >= 2 ? 0.5 : 0) + (j % 2 ? offset : 0)) % 1;
        const air = Math.max(0, (cycle - stance) / (1 - stance));
        // En apoyo la suela retrocede step/scale. El retorno empieza y termina en reposo.
        const swing =
          stride * flex * (cycle <= stance ? 1 - (2 * cycle) / stance : -Math.cos(air * Math.PI));
        const lift = Math.sin(air * Math.PI) ** 2 * flex;
        lower.position.x = (j >= 2 ? 1 : -1) * lift * (reptile ? 0.057 : 0.012);
        upper.position.z = f * leg + 0.43 * swing + f * (reptile ? -0.05 : 0.063) * lift;
        upper.position.y = height - low * 0.68 + 0.046 * lift;
        lower.position.z = f * leg + swing + f * (rest ? 0.14 : 0);
        lower.position.y = knee + lift * rise;
        // Sólo durante el vuelo. Mantener el plano de apoyo del pie al plantar.
        lower.rotation.x = (reptile ? 0.042 : 0.142) * lift * Math.cos(air * Math.PI);
        upper.rotation.x = (reptile ? 0.034 : 0.093) * lift * f;
        if (airborne) {
          // en el aire: manos estiradas hacia la presa, pies empujando atrás, ambas recogidas
          const s = Math.sin(leapP * Math.PI), reach = smooth(leapP, 0.15, 0.6);
          lower.position.z += f > 0 ? 0.26 * reach : -0.2 * s;
          lower.position.y += (f > 0 ? 0.1 : 0.16) * s;
          upper.position.z += f > 0 ? 0.08 * reach : -0.06 * s;
          lower.rotation.x = (f > 0 ? -0.5 : 0.6) * s;
        } else if (alt && wind > 0 && a?.kind === 'leap') {
          // preparación del salto: pies recogidos bajo la grupa
          lower.position.z += f > 0 ? 0 : 0.1 * wind;
        }
      }
    },
  };
}
