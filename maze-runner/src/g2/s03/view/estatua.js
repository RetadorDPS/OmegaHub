/* G2 · S03 · Juramentados: escultura original (tools/g2-s03/estatua.py) con el mismo material de piedra. Llega tarde: si la vista
   ya se soltó o se reconstruyó, no se añade. */
import * as THREE from '../../../../vendor/three.module.js';
import { GLTFLoader } from '../../../../vendor/GLTFLoader.js';
let pide = null, vivos = 0;
const base = () => (pide ||= new GLTFLoader().loadAsync('models/g2s03/juramentado.glb').then((g) => { let m; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) m ||= o; }); const q = m.geometry; if (!m.matrixWorld.equals(new THREE.Matrix4())) q.applyMatrix4(m.matrixWorld); return q; }).catch((e) => { pide = null; throw e; }));
export function ponEstatuas(v, z, p, padre) {
  const gen = v.gen, mats = v.mats; vivos++; const t = base().then((q) => {
    if (v.muerta || v.gen !== gen || v.mats !== mats) return; const g = new THREE.BufferGeometry(), n = q.attributes.position.count, P = q.attributes.position, N = q.attributes.normal, C = q.attributes.color, H = (p.height || 6) * .8, U = new Float32Array(n * 2), A = new Float32Array(n).fill(-(v.corteDe(p) || 0)), K = new Uint8Array(n * 3), G = new Uint8Array(n * 4), T = v.tono(p), mu = v.humedad(p);
    for (let i = 0; i < n; i++) { const x = P.getX(i) * H, y = P.getY(i) * H, zz = P.getZ(i) * H, k = C ? C.getX(i) : 1; U[i * 2] = Math.atan2(x, zz) * H * .045; U[i * 2 + 1] = y * .22; for (let j = 0; j < 3; j++) K[i * 3 + j] = Math.min(255, T[j] * 1.06 * 127); G[i * 4] = Math.min(255, 255 * mu * (.35 + .75 * Math.max(0, N.getY(i))) * (y < H * .3 ? 1.2 : .8)); G[i * 4 + 3] = Math.min(255, k * 270 - 10); }
    g.setAttribute('position', P); g.setAttribute('normal', N); g.setIndex(q.index); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(A, 1)); g.setAttribute('color', new THREE.BufferAttribute(K, 3, true)); g.setAttribute('aG', new THREE.BufferAttribute(G, 4, true));
    const m = new THREE.Mesh(g, mats.de('piedra')); m.name = 'g2s03:juramentado'; m.castShadow = m.receiveShadow = true; m.position.set(p.x, (p.h || 0) + Math.min(1.3, (p.height || 6) * .2) - .02, p.y); m.rotation.y = -(p.yaw || 0); m.scale.setScalar(H); padre.add(m); void z;
  }).catch((e) => console.warn('G2 S03: estatua', e)); (v.estatuas ||= []); v.estatuas = Promise.all([v.estatuas, t]);
}
void vivos;
