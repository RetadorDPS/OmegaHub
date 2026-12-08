/* =========================================================
   Maze Runner — V22: lo que se ve de la Huida.

   - Luces de emergencia blancas en el suelo del túnel a lo largo de la
     ruta (una InstancedMesh), con un pulso que corre hacia la salida.
   - La salida de CRUEL: marco metálico, hoja de luz blanca, halo
     (sprite aditivo, sin luces reales: no recompila sombreadores) y
     un letrero «SALIDA».
   Todo procedural (sin recursos externos).
   ========================================================= */
import * as THREE from '../vendor/three.module.js';
import { DIL } from './world.js';

const STEP = 2.6;            // separación de las luces (u)

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(225,242,255,0.55)'); g.addColorStop(1, 'rgba(200,230,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#0d1a12'; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = '#9dffbf'; x.lineWidth = 4; x.strokeRect(4, 4, 248, 56);
  x.fillStyle = '#c8ffd9'; x.font = 'bold 38px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('SALIDA ▶', 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Construye las luces y la puerta de la ruta de la Huida. */
export function buildEscape(esc) {
  const root = new THREE.Group();
  root.name = 'huida';
  const P = esc.path;
  if (!P || P.length < 2) return { root, update() {} };

  // puntos cada STEP u a lo largo de la ruta
  const pts = [];
  let carry = 0;
  for (let k = 1; k < P.length; k++) {
    const a = P[k - 1], b = P[k], L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = carry; s < L; s += STEP) pts.push({ x: a.x + (b.x - a.x) * s / L, y: a.y + (b.y - a.y) * s / L, d: Math.atan2(b.y - a.y, b.x - a.x) });
    carry = (carry - L) % STEP; if (carry < 0) carry += STEP;
  }
  const geo = new THREE.BoxGeometry(0.62, 0.05, 0.16);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
  const strip = new THREE.InstancedMesh(geo, mat, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  pts.forEach((p, i) => {
    q.setFromAxisAngle(up, -p.d);
    m4.compose(v.set(p.x, 0.03, p.y), q, sc);
    strip.setMatrixAt(i, m4);
    strip.setColorAt(i, new THREE.Color(0x8fb8d8));
  });
  strip.frustumCulled = false;
  root.add(strip);

  // la salida: marco, hoja de luz, halo y letrero
  const g = esc.goal, f = g.face ?? 0;
  const back = DIL / 2 - 0.35;
  const door = new THREE.Group();
  door.position.set(g.x - Math.cos(f) * back, 0, g.y - Math.sin(f) * back);
  door.rotation.y = -f + Math.PI / 2;
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f44, metalness: 0.8, roughness: 0.45 });
  const W = 2.6, H = 3.2;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, 0.4), metal);
    post.position.set(s * (W / 2 + 0.15), H / 2, 0);
    door.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.35, 0.45), metal);
  lintel.position.set(0, H + 0.17, 0);
  door.add(lintel);
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0xf4fbff, toneMapped: false, side: THREE.DoubleSide, fog: false }));
  leaf.position.set(0, H / 2, -0.05);
  door.add(leaf);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xdff0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  halo.scale.set(9, 7, 1); halo.position.set(0, H / 2, 0.6);
  door.add(halo);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false, fog: false }));
  sign.position.set(0, H + 0.62, 0.24);
  door.add(sign);
  root.add(door);

  const col = new THREE.Color(), dim = new THREE.Color(0x6d8fb0), hot = new THREE.Color(0xffffff);
  return {
    root,
    /** Pulso que corre hacia la salida (≈ 9 luces por segundo). */
    update(t) {
      const n = pts.length, head = (t * 9) % (n + 12);
      for (let i = 0; i < n; i++) {
        const k = Math.max(0, 1 - Math.abs(i - head) / 5);
        col.copy(dim).lerp(hot, k);
        strip.setColorAt(i, col);
      }
      strip.instanceColor.needsUpdate = true;
      halo.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.2);
    },
    dispose() {
      root.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      });
    },
  };
}
