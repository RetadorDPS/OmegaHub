/* =============================================================
   Misión 7C (parte 1, §18) — Biblioteca de materiales compartida.

   Hasta la M7B ningún material tenía entorno que reflejar: el acero, el
   bronce y el oro se veían como plástico de color. Aquí se genera UNA
   sola vez un mapa de entorno (PMREM) a partir de una escena procedural
   (cielo, suelo y tres paneles de luz), sin descargar nada, y se asigna
   material a material SOLO a los metales (armas, escudos, piezas de
   armadura, el Custodio). El resto de la escena no cambia (la parte 2 se
   ocupa del ambiente) y no se recompila ningún sombreador del mundo.

   La intensidad del reflejo sigue a la luz de la escena (render3d llama
   a setEnvLevel con la del hemisferio): de noche o bajo tierra el metal
   no brilla como a mediodía.
   ============================================================= */
import * as THREE from '../vendor/three.module.js';

let ENV = null, LEVEL = 1;
const LIST = new Set();   // materiales metálicos registrados (con su intensidad base)

function envScene() {
  const sc = new THREE.Scene();
  // cúpula: cielo frío arriba, horizonte cálido, suelo oscuro (gradiente por vértice)
  const g = new THREE.SphereGeometry(10, 32, 16), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const sky = new THREE.Color(0x9fb4cc), hor = new THREE.Color(0xd8c4a0), gnd = new THREE.Color(0x2a241c), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    if (y > 0) c.copy(hor).lerp(sky, Math.min(1, y * 1.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 4));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // paneles de luz (dan el brillo alargado que se lee como «metal pulido»)
  const panel = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * 0.96, k * 0.9), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  panel(6, 2.2, 0, 7, 4, 3.2); panel(2, 6, -7, 2.5, -2, 1.6); panel(3, 3, 6, 1.5, -5, 1.1);
  return sc;
}

/** Se llama una vez con el renderizador del juego (o de una herramienta). */
export function initEnv(renderer) {
  if (ENV) return ENV;
  const pm = new THREE.PMREMGenerator(renderer);
  const sc = envScene();
  ENV = pm.fromScene(sc, 0.03).texture;
  pm.dispose();
  sc.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  for (const m of LIST) { m.envMap = ENV; m.needsUpdate = true; }
  return ENV;
}

/** Registra un material metálico: recibe el entorno (ahora o cuando exista). */
export function metalEnv(m, k = 1) {
  if (!m || m.userData.envK != null) return m;
  m.userData.envK = k * (0.4 + 0.5 * (m.metalness ?? 0));
  m.envMapIntensity = m.userData.envK * LEVEL;
  LIST.add(m);
  if (ENV) { m.envMap = ENV; m.needsUpdate = true; }
  return m;
}

/** Luz de la escena (0..1): el reflejo del metal sigue a la luz que hay. */
export function setEnvLevel(k) {
  k = Math.max(0.06, Math.min(1, k * k * 1.1));   // curva: de noche (≈0,3) el reflejo baja a ≈0,1; a mediodía, entero
  if (Math.abs(k - LEVEL) < 0.02) return;
  LEVEL = k;
  for (const m of LIST) m.envMapIntensity = m.userData.envK * LEVEL;
}

export const envStats = () => ({ ready: !!ENV, metals: LIST.size, level: LEVEL });

// Los diseños (src/designs/*.js) reciben THREE por parámetro y no importan módulos:
// usan este enganche global para registrar sus metales.
globalThis.__mrMetal = (m) => metalEnv(m);
