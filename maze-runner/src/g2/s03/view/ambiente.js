/* G2 · S03 · Ambientes: un carácter de luz por zona, de día y de noche. La vista NO toca las luces del juego por su cuenta:
   Renderer las reescribe cada fotograma, así que quien integra llama a view.applyMood(R) justo DESPUÉS de _updateAtmosphere. */
import * as THREE from '../../../../vendor/three.module.js';
import { VERDES } from './verde.js';
import { alias } from './adapta.js';

/* sol: color×fuerza · hemi: cielo/suelo×fuerza · niebla: color y densidad · bruma: cantidad, base, alto, color · exp: exposición */
const DIA = { sol: [1, .80, .53, 1.12], hemi: [.60, .66, 1.0, 1.30], suelo: [.42, .36, .27], niebla: [.78, .72, .60, .010], bruma: [0, 0, 1], bc: [.8, .8, .75], exp: 1.0, cielo: [.42, .58, .72] };
const NOCHE = { sol: [.30, .46, .95, 1.10], hemi: [.18, .29, .62, 1.7], suelo: [.05, .07, .13], niebla: [.045, .085, .17, .020], bruma: [.40, 0, 1.6], bc: [.10, .17, .30], exp: 1.18, cielo: [.05, .10, .22] };
export const ZONAS = {
  avenue: { humedad: .28, agua: 0, tono: [1.10, 1.06, 1.02], verdor: 'normal', pano: 'verde', dia: {}, noche: {} },
  garden: { humedad: .92, agua: .55, tono: [1.08, 1.05, .95], verdor: 'humedo', pano: 'verde', dia: { sol: [1, .84, .54, 1.22], hemi: [.56, .74, .84, 1.30], suelo: [.24, .34, .26], niebla: [.62, .74, .68, .016], bruma: [.22, 0, 1.4], bc: [.70, .82, .76], cielo: [.40, .62, .66] }, noche: { hemi: [.13, .32, .50, 1.2], bruma: [.5, 0, 1.6], bc: [.09, .20, .27] } },
  galleries: { humedad: .22, agua: 0, tono: [1.12, 1.02, .92], verdor: 'normal', pano: 'granate', dia: { sol: [1, .77, .50, 1.08], hemi: [.64, .62, .94, 1.24], suelo: [.48, .34, .22], niebla: [.80, .64, .48, .012], exp: 1.08 }, noche: {} },
  shelter: { humedad: .45, agua: .1, tono: [.90, .87, .82], verdor: 'normal', pano: 'verde', dia: { sol: [1, .82, .6, .55], hemi: [.42, .46, .60, .55], suelo: [.30, .22, .14], niebla: [.30, .30, .32, .018], exp: 1.1 }, noche: { sol: [.30, .46, .95, .85], hemi: [.30, .25, .30, 1.15], suelo: [.24, .13, .07], exp: 1.26 }, hogar: 2.5 },
  crossing: { humedad: .5, agua: .85, tono: [.86, .87, .90], verdor: 'normal', pano: 'verde', dia: { sol: [1, .86, .68, .8], hemi: [.55, .64, .80, 1.0], niebla: [.56, .60, .64, .020], bruma: [.25, 0, 1.4], bc: [.62, .66, .70] }, noche: { hemi: [.17, .25, .52, 1.35], bruma: [.42, 0, 1.3], bc: [.09, .15, .28] } },
  arena: { humedad: .10, agua: 0, tono: [1.18, 1.10, 1.06], verdor: 'rojo', pano: 'granate', dia: { sol: [1, .66, .38, 1.12], hemi: [.62, .54, .82, 1.22], suelo: [.42, .27, .18], niebla: [.72, .48, .33, .012], exp: 1.08, cielo: [.6, .45, .4] }, noche: { sol: [.66, .46, .52, .85], hemi: [.36, .25, .30, 1.2], suelo: [.24, .12, .08], niebla: [.12, .07, .08, .016], exp: 1.24, bruma: [.2, 0, 1.2], bc: [.17, .11, .12] }, hogar: 1.7 },
};
export const zona = (z) => ZONAS[z] || ZONAS[alias(z)] || ZONAS.avenue;
export const verdor = (z) => VERDES[zona(z).verdor];

const mez = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((x, i) => x + (b[i] - x) * k));
export class Ambiente {
  constructor() { this.a = null; this.k = 0; }
  meta(z, n) { const Z = zona(z), d = { ...DIA, ...Z.dia }, o = { ...NOCHE, ...Z.noche }, r = {}; for (const k of Object.keys(DIA)) r[k] = mez(d[k], o[k], n); return r; }
  /** acerca el ambiente al de la zona (≈1,2 s); la primera vez entra de golpe */
  avanza(z, n, dt) { const m = this.meta(z, n); if (!this.a) { this.a = m; return m; } const k = 1 - Math.exp(-dt * 2.4); for (const q of Object.keys(m)) this.a[q] = mez(this.a[q], m[q], k); return this.a; }
  /** aplica el ambiente sobre las luces ya calculadas del juego (R = game.renderer). fuerza 0..1 = entrada al sector */
  aplica(R, fuerza = 1) {
    const a = this.a; if (!a || !R?.sun) return; const f = fuerza, c = (o, v) => o.lerp(_c.setRGB(v[0], v[1], v[2]), f);
    // con el sol muy bajo los muros de 16 u de fuera dejarían el sector entero en sombra: no baja de ≈44° dentro de él
    if (R.sun.target) { _d.copy(R.sun.position).sub(R.sun.target.position); const L = _d.length() || 1, h = Math.hypot(_d.x, _d.z) || 1e-3, e = Math.atan2(_d.y, h), q = Math.max(e, SOL_MIN); if (q > e) { const u = e + (q - e) * f; _d.set(_d.x / h * Math.cos(u), Math.sin(u), _d.z / h * Math.cos(u)).multiplyScalar(L); R.sun.position.copy(R.sun.target.position).add(_d); } }
    c(R.sun.color, a.sol); const base = Math.max(1.2, Math.min(5.2, R.sun.intensity)); R.sun.intensity += (base * a.sol[3] - R.sun.intensity) * f;
    c(R.hemi.color, a.hemi); c(R.hemi.groundColor, a.suelo); R.hemi.intensity += (a.hemi[3] * 1.15 - R.hemi.intensity) * f;
    if (R.fogObj) { c(R.fogObj.color, a.niebla); R.fogObj.density += (a.niebla[3] - R.fogObj.density) * f; }
    this.exp0 ??= R.renderer.toneMappingExposure; R.renderer.toneMappingExposure = this.exp0 + (a.exp - this.exp0) * f; this.R = R;
  }
  suelta() { if (this.R && this.exp0 != null) this.R.renderer.toneMappingExposure = this.exp0; }
}
const _c = new THREE.Color(), _d = new THREE.Vector3(), SOL_MIN = .77;
