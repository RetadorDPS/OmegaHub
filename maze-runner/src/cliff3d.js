/* ============================================================
   V19 — El Acantilado en 3D: el abismo bajo la cornisa, la boca del
   Agujero de los Griever sobre su plataforma y el panel donde se
   introduce la secuencia de sectores. Geometría procedimental (sin
   recursos externos); la roca usa el material de muro del bioma.
   ============================================================ */
import * as THREE from '../vendor/three.module.js';
import { CLIFF_DEPTH } from './world.js';

export function buildCliff(world, wallMat) {
  const c = world.cliff;
  if (!c) return null;
  const root = new THREE.Group();
  root.name = 'cliff';
  const r = c.rect, top = c.side === 'top';

  // fondo del abismo: plano oscuro muy por debajo, que se prolonga más allá
  // del borde del mundo (con niebla se funde con el horizonte)
  const ext = 900, wpad = 400;
  const aw = (r.x1 - r.x0) + wpad * 2, ah = (r.y1 - r.y0) + ext;
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(aw, ah), new THREE.MeshBasicMaterial({ color: 0x04060a }));
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.set((r.x0 + r.x1) / 2, -CLIFF_DEPTH, top ? r.y1 - ah / 2 : r.y0 + ah / 2);
  root.add(abyss);
  // (sin velos de bruma planos: con la niebla parecían un suelo; la
  // profundidad la dan las paredes de roca que se funden con la niebla)
  abyss.material.color.set(0x0a0d12);

  // la boca del Agujero: un pozo negro con un aro de metal oxidado y luces de
  // servicio frías (es una instalación, no una cueva)
  const h = c.hole;
  const pit = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  pit.rotation.x = -Math.PI / 2; pit.position.set(h.x, 0.03, h.y);
  root.add(pit);
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5f63, roughness: 0.55, metalness: 0.8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 10, 48), metal);
  ring.rotation.x = -Math.PI / 2; ring.position.set(h.x, 0.08, h.y);
  ring.castShadow = true;
  root.add(ring);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x7fe9ff });
  const led = new THREE.SphereGeometry(0.07, 8, 6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const m = new THREE.Mesh(led, ledMat);
    m.position.set(h.x + Math.cos(a) * 2.05, 0.12, h.y + Math.sin(a) * 2.05);
    root.add(m);
  }

  // el panel: pedestal de metal con la pantalla inclinada hacia la cornisa
  const p = c.panel, face = p.face || 1;
  const panel = new THREE.Group();
  panel.position.set(p.x, 0, p.y);
  panel.rotation.y = face > 0 ? 0 : Math.PI;   // la pantalla mira hacia +z (o −z)
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.05, 0.45), metal);
  ped.position.y = 0.525; ped.castShadow = true;
  panel.add(ped);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.7), metal);
  head.position.set(0, 1.12, 0.08); head.rotation.x = 0.5; head.castShadow = true;
  panel.add(head);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.52), new THREE.MeshBasicMaterial({ map: screenTexture(), toneMapped: false }));
  screen.position.set(0, 1.185, 0.1); screen.rotation.x = -Math.PI / 2 + 0.5;
  panel.add(screen);
  root.add(panel);

  return { root, colliders: [ped] };
}

function screenTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 86;
  const g = cv.getContext('2d');
  g.fillStyle = '#04140c'; g.fillRect(0, 0, 128, 86);
  g.strokeStyle = '#2bd47a'; g.lineWidth = 2; g.strokeRect(4, 4, 120, 78);
  g.fillStyle = '#2bd47a'; g.font = 'bold 13px monospace'; g.textAlign = 'center';
  g.fillText('SECUENCIA', 64, 26);
  g.font = 'bold 18px monospace'; g.fillText('_ _ _ _ _ _', 64, 54);
  g.font = '9px monospace'; g.fillText('CRUEL · PROTOCOLO', 64, 74);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
