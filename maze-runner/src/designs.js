import { inlay07 } from './designs/buril07.js';
/* =============================================================
   Maze Runner Mobile — Diseños externos

   Aquí se "enchufan" los diseños hechos aparte por otro Claude (ver
   ENCARGO_DISENOS.md) sin tocar el resto del juego. Cada archivo de
   src/designs/ exporta por defecto un array de piezas:
     { id, name, tier, desc, lore, stats, recipe, icon (svg), build(THREE, kit) }

   v15: llegan los 5 arcos y los 5 tipos de flecha.
     · Arcos: eje en el plano YZ, +Z hacia el blanco, empuñadura en el origen;
       userData.stringTop / stringBottom = extremos de la cuerda (la cuerda la
       dibuja el juego para poder tensarla).
     · Flechas: culatín en el origen, punta hacia +Z (z ≈ 0,75).
     · Espadas: hoja hacia +Y, filo hacia +Z, empuñadura en el origen.
     · Cascos (anclaje cabeza), petos (torso + buildPauldron(side) en el
       hombro), guantes (muñeca), pantalones (buildBelt cadera, buildThigh,
       buildShin), botas (tobillo). side = +1 izquierda, −1 derecha.
   Los datos (nombres, stats, recetas) están copiados en gearstats.js para
   la lógica del juego. Si un diseño falla al construirse se usa el de serie.
   ============================================================= */

import BOW_LIST from './designs/arcos.js';
import ARROW_LIST from './designs/flechas.js';
import SWORD_LIST from './designs/espadas.js';
import HELMET_LIST from './designs/cascos.js';
import CHEST_LIST from './designs/petos.js';
import BOOT_LIST from './designs/botas.js';
import GLOVE_LIST from './designs/guantes.js';
import PANTS_LIST from './designs/pantalones.js';
import ARSENAL_LIST from './designs/arsenal.js';
import { SWORD_DATA } from './gearstats.js';
import { weaponModel } from './weapons3d.js';
import { studio, blade as irionBlade, mantle as irionMantle } from './sanctuary/art.js';

export const BOWS = Object.fromEntries(BOW_LIST.map((d) => [d.id, d]));
export const ARROWS = Object.fromEntries(ARROW_LIST.map((d) => [d.id, d]));
export const SWORD_MODELS = Object.fromEntries(SWORD_LIST.map((d) => [d.id, d]));
// M6A: arsenal procedural propio (src/designs/arsenal.js), también para las 4
// armas que antes salían de models/weapons.glb (licencia sin confirmar)
for (const d of ARSENAL_LIST) SWORD_MODELS[d.id] = d;
// v17.2: armas del pack low-poly (models/weapons.glb). Hasta que carga el GLB
// build() falla → buildDesign devuelve null y se ve el machete de serie.
for (const d of SWORD_DATA) {
  if (!d.model || SWORD_MODELS[d.id]) continue;
  SWORD_MODELS[d.id] = { ...d, build() { const m = weaponModel(d.model); if (!m) throw new Error('modelo aún no cargado'); return m; } };
}
// URG E2: la Aguja del Alba de Codex (src/sanctuary/art.js): hoja +Y como los diseños del arsenal
SWORD_MODELS.aguja_alba = { id: 'aguja_alba', name: 'Aguja del Alba', build() { const b = irionBlade(studio()); const h = b.children[0]; if (h) h.rotation.x = 0; inlay07(b); return b; } };
export const HELMET_MODELS = Object.fromEntries(HELMET_LIST.map((d) => [d.id, d]));
export const CHEST_MODELS = Object.fromEntries(CHEST_LIST.map((d) => [d.id, d]));
CHEST_MODELS.manto_irion = { id: 'manto_irion', name: 'Manto de Irión', build() { return irionMantle(studio()); } };
export const BOOT_MODELS = Object.fromEntries(BOOT_LIST.map((d) => [d.id, d]));
export const GLOVE_MODELS = Object.fromEntries(GLOVE_LIST.map((d) => [d.id, d]));
export const PANTS_MODELS = Object.fromEntries(PANTS_LIST.map((d) => [d.id, d]));
export const BOW_ORDER = BOW_LIST.map((d) => d.id);
export const ARROW_ORDER = ARROW_LIST.map((d) => d.id);
export const DEFAULT_BOW = 'arco_rama';
export const DEFAULT_ARROW = 'flecha_comun';

/** Construye un diseño con seguridad: si falla, null (y se usa el de serie). */
export function buildDesign(THREE, d, kit = null) {
  if (!d) return null;
  try { return d.build(THREE, kit); } catch (e) { console.warn('diseño', d.id, e); return null; }
}

export const DESIGNS = { armor: {}, weapons: {}, outfits: {} };
