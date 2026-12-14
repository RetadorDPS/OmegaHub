// Maze Runner · Experiencia estilizada — cielo y ciclo de día y noche.
// hora ∈ [0, 1): 0 medianoche · 0,25 amanecer · 0,5 mediodía · 0,75 ocaso.
import * as T from '../vendor/three.module.js';

const { sin, cos, PI, max, min } = Math;
const col = (r, g, b) => new T.Color(r, g, b);
// Paleta por momentos del día: cielo alto, horizonte, sol, suelo, niebla.
const KEYS = [
  { h: 0.0, top: col(0.025, 0.035, 0.07), hor: col(0.07, 0.085, 0.13), sun: col(0.32, 0.4, 0.62), gnd: col(0.06, 0.055, 0.06), fog: col(0.06, 0.075, 0.11), amb: 0.55 },
  { h: 0.22, top: col(0.05, 0.06, 0.12), hor: col(0.2, 0.15, 0.17), sun: col(0.5, 0.36, 0.3), gnd: col(0.1, 0.08, 0.07), fog: col(0.17, 0.14, 0.15), amb: 0.6 },
  { h: 0.28, top: col(0.24, 0.32, 0.5), hor: col(0.92, 0.6, 0.4), sun: col(1.25, 0.72, 0.42), gnd: col(0.28, 0.2, 0.15), fog: col(0.62, 0.5, 0.42), amb: 0.8 },
  { h: 0.36, top: col(0.32, 0.47, 0.7), hor: col(0.72, 0.74, 0.72), sun: col(1.3, 1.08, 0.82), gnd: col(0.34, 0.28, 0.2), fog: col(0.6, 0.64, 0.66), amb: 1 },
  { h: 0.5, top: col(0.3, 0.48, 0.74), hor: col(0.7, 0.76, 0.8), sun: col(1.36, 1.2, 0.95), gnd: col(0.36, 0.3, 0.22), fog: col(0.62, 0.67, 0.71), amb: 1 },
  { h: 0.66, top: col(0.3, 0.42, 0.66), hor: col(0.82, 0.7, 0.56), sun: col(1.32, 0.98, 0.66), gnd: col(0.34, 0.26, 0.18), fog: col(0.66, 0.6, 0.54), amb: 0.95 },
  { h: 0.73, top: col(0.2, 0.22, 0.4), hor: col(0.95, 0.48, 0.28), sun: col(1.25, 0.55, 0.3), gnd: col(0.26, 0.17, 0.12), fog: col(0.55, 0.36, 0.3), amb: 0.75 },
  { h: 0.79, top: col(0.06, 0.07, 0.15), hor: col(0.22, 0.14, 0.18), sun: col(0.5, 0.36, 0.42), gnd: col(0.1, 0.08, 0.08), fog: col(0.15, 0.12, 0.15), amb: 0.6 },
  { h: 1.0, top: col(0.025, 0.035, 0.07), hor: col(0.07, 0.085, 0.13), sun: col(0.32, 0.4, 0.62), gnd: col(0.06, 0.055, 0.06), fog: col(0.06, 0.075, 0.11), amb: 0.55 },
];
function sample(h) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i],
    b = KEYS[i + 1],
    t = (h - a.h) / (b.h - a.h);
  const s = (x) => x * x * (3 - 2 * x);
  const k = s(Math.max(0, Math.min(1, t)));
  const out = {};
  for (const key of ['top', 'hor', 'sun', 'gnd', 'fog']) out[key] = a[key].clone().lerp(b[key], k);
  out.amb = a.amb + (b.amb - a.amb) * k;
  return out;
}

export function cielo(scene, L) {
  const u = {
    top: { value: new T.Color() },
    hor: { value: new T.Color() },
    sunDir: { value: new T.Vector3() },
    sunCol: { value: new T.Color() },
    night: { value: 0 },
    time: L.u.time,
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(120, 24, 12),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * .99999; }`,
      fragmentShader: /* glsl */ `
uniform vec3 top, hor, sunDir, sunCol; uniform float night, time; varying vec3 vD;
float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main(){
  float y = max(vD.y, -.1);
  vec3 c = mix(hor, top, pow(clamp(y * 1.6, 0., 1.), .65));
  float s = max(dot(vD, sunDir), 0.);
  c += sunCol * (pow(s, 600.) * 3. + pow(s, 12.) * .22) * (1. - night * .75);
  // Luna al otro lado del sol y estrellas de noche.
  float m = max(dot(vD, -sunDir), 0.);
  c += vec3(.75, .82, 1.) * (smoothstep(.9994, .9997, m) * 1.2 + pow(m, 40.) * .08) * night;
  vec2 g = floor(vD.xz / (vD.y + .25) * 90.);
  float st = step(.9965, h21(g)) * smoothstep(.1, .5, y) * (0.6 + .4 * sin(time * 2. + h21(g + 3.) * 40.));
  c += vec3(st) * night;
  // Nubes altas suaves.
  vec2 q = vD.xz / (vD.y + .18) * 2. + time * .004;
  float cl = sin(q.x * 1.3 + sin(q.y * .9)) * sin(q.y * 1.1 + q.x * .4) * .5 + .5;
  cl = smoothstep(.55, .95, cl) * smoothstep(.02, .3, y);
  c = mix(c, mix(hor * 1.15, vec3(1.), .25) * (1. - night * .8), cl * .35);
  gl_FragColor = vec4(c, 1.);
}`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);
  // Luces para los personajes (materiales estándar): cielo, sol/luna y faroles.
  const hemi = new T.HemisphereLight(0xcfdbee, 0x6b5039, 0.9),
    sun = new T.DirectionalLight(0xffe0b0, 1.6);
  scene.add(hemi, sun, sun.target);
  const sunV = new T.Vector3();
  let lastBake = new T.Vector3(0, -1, 0);
  function set(h, cam, follow) {
    const S = sample(((h % 1) + 1) % 1);
    // El sol recorre un arco inclinado; de noche, la luna toma su sitio.
    const a = (h - 0.25) * 2 * PI;
    sunV.set(cos(a) * 0.75, sin(a), 0.42 + 0.2 * cos(a)).normalize();
    const day = sunV.y > -0.02;
    const light = day ? sunV.clone() : sunV.clone().negate();
    light.y = max(light.y, 0.18);
    light.normalize();
    const night = 1 - Math.max(0, Math.min(1, (sunV.y + 0.08) / 0.24));
    L.u.sunDir.value.copy(light);
    L.u.sunCol.value.copy(S.sun).multiplyScalar(day ? 1 : 0.42);
    L.u.skyCol.value.copy(S.top).lerp(S.hor, 0.55).multiplyScalar(S.amb);
    L.u.gndCol.value.copy(S.gnd);
    L.u.fogCol.value.copy(S.fog);
    L.u.night.value = night;
    u.top.value.copy(S.top);
    u.hor.value.copy(S.fog).lerp(S.hor, 0.5);
    u.sunDir.value.copy(sunV);
    u.sunCol.value.copy(S.sun);
    u.night.value = night;
    hemi.color.copy(L.u.skyCol.value).multiplyScalar(1.5);
    hemi.groundColor.copy(S.gnd).multiplyScalar(1.6);
    hemi.intensity = 0.75 + 0.35 * (1 - night);
    sun.color.copy(L.u.sunCol.value);
    sun.intensity = day ? 1.6 : 0.6;
    if (follow) {
      sun.position.copy(follow).addScaledVector(light, 30);
      sun.target.position.copy(follow);
    }
    dome.position.copy(cam.position);
    // ¿Se ha movido la luz lo bastante para volver a hornear sombras?
    if (light.angleTo(lastBake) > 0.05) {
      lastBake.copy(light);
      return light;
    }
    return null;
  }
  return { set, dome, hemi, sun, sunV, sample };
}

// Nombre de la hora para la interfaz.
export function horaTexto(h) {
  const m = Math.floor(((h % 1) + 1) % 1 * 24 * 60);
  const hh = String(Math.floor(m / 60)).padStart(2, '0'),
    mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
export const esNoche = (h) => {
  const x = ((h % 1) + 1) % 1;
  return x < 0.24 || x > 0.78;
};
