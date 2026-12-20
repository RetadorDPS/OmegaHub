/* =============================================================
   Misión 3 — Registro de sectores y topología (sin three.js ni DOM).

   Única puerta de entrada a src/data/regions.js para el resto del juego:
   · sectorByN(n) / sectorById(id): definición de un sector.
   · sectorName(n): nombre visible ("Sector 3", "La Gran Plaza").
   · isLegacy(n): ¿es de la Región 1 (el laberinto original, 0..8)?
   · validateCatalog(): comprobaciones estáticas de los datos (ids únicos,
     números únicos y estables, enlaces a sectores existentes, tipos y
     requisitos válidos). La coherencia espacial (que cada entrada lleve a
     suelo, que todo sea alcanzable) la comprueba tools/test-sectors.mjs
     sobre el mundo ya generado.
   ============================================================= */
import { SECTORS, REGIONS, LINKS, LINK_TYPES, BIOMES, POI_KINDS } from './data/regions.js';
import { validateBiomes } from './data/biomes.js';

const BY_N = new Map();
const BY_ID = new Map();
for (const [id, d] of Object.entries(SECTORS)) {
  const s = { id, ...d };
  BY_N.set(d.n, s);
  BY_ID.set(id, s);
}

export const NO_SECTOR = 255;

export function sectorByN(n) { return BY_N.get(n) || null; }
export function sectorById(id) { return BY_ID.get(id) || null; }
export function allSectors() { return [...BY_ID.values()]; }
export function regionSectors(rid) { return allSectors().filter((s) => s.region === rid); }
export function isLegacy(n) { return n >= 0 && n <= 8; }
export function regionOf(n) { const s = BY_N.get(n); return s ? REGIONS[s.region] : null; }
export function biomeOf(n) { const s = BY_N.get(n); return s?.biome ? BIOMES[s.biome] : null; }

/** Nombre visible de un sector (los de la R1 conservan "Sector N"). */
export function sectorName(n) {
  if (n === 0) return 'El Área';
  const s = BY_N.get(n);
  return s ? s.name : `Sector ${n}`;
}

/** Enlaces que tocan un sector (por id). */
export function linksOf(id) { return LINKS.filter((l) => l.a === id || l.b === id); }

/** Comprobaciones estáticas del catálogo. Devuelve una lista de errores (vacía = bien). */
export function validateCatalog() {
  const errs = [...validateBiomes()];
  const ns = new Set();
  for (const [id, s] of Object.entries(SECTORS)) {
    if (!/^r\d\d\.s\d\d$/.test(id)) errs.push(`id con formato inválido: ${id}`);
    if (!REGIONS[s.region]) errs.push(`${id}: región desconocida ${s.region}`);
    if (!id.startsWith(s.region + '.')) errs.push(`${id}: el id no empieza por su región ${s.region}`);
    if (!Number.isInteger(s.n) || s.n < 0 || s.n >= NO_SECTOR) errs.push(`${id}: n fuera de rango (${s.n})`);
    if (ns.has(s.n)) errs.push(`${id}: n repetido (${s.n})`);
    ns.add(s.n);
    if (s.legacy) { if (s.n > 8) errs.push(`${id}: los sectores de la R1 son 0..8`); continue; }
    if (s.n <= 8) errs.push(`${id}: los números 0..8 son de la R1`);
    if (s.biome && !BIOMES[s.biome]) errs.push(`${id}: bioma desconocido ${s.biome}`);
    if (s.biome && BIOMES[s.biome]?.future) errs.push(`${id}: bioma ${s.biome} aún sin contenido`);
    if (s.legacyBiome && !BIOMES[s.legacyBiome]) errs.push(`${id}: bioma heredado desconocido ${s.legacyBiome}`);
    if (!(s.danger >= 1 && s.danger <= 5)) errs.push(`${id}: danger debe ir de 1 a 5`);
    if (s.wallH != null && !(s.wallH > 0 && s.wallH <= 25)) errs.push(`${id}: wallH fuera de 0..25 u (la oclusión asume ≤ 25)`);
    if (s.floor === 'under') {
      if (!Array.isArray(s.under) || !s.under.length) errs.push(`${id}: un sector subterráneo necesita 'under'`);
      for (const u of s.under || []) if (!SECTORS[u]) errs.push(`${id}: 'under' apunta a ${u}, que no existe`);
    } else if (!s.slot || !['east', 'south', 'r03'].includes(s.slot.band)) errs.push(`${id}: falta slot (band east|south|r03)`);
    if (s.fauna && !(s.fauna[0] <= s.fauna[1] && s.fauna[2] >= 0 && s.fauna[2] <= 1)) errs.push(`${id}: fauna inválida`);
  }
  const lids = new Set();
  for (const l of LINKS) {
    if (lids.has(l.id)) errs.push(`enlace repetido: ${l.id}`);
    lids.add(l.id);
    if (!LINK_TYPES.includes(l.type)) errs.push(`${l.id}: tipo desconocido ${l.type}`);
    if (!SECTORS[l.a]) errs.push(`${l.id}: el lado a (${l.a}) no existe`);
    if (l.type === 'sealed') {
      // EXP-01B: una sellada hacia una región que ya se genera se abre a un sector concreto (`opensTo`)
      if (!REGIONS[l.b]) errs.push(`${l.id}: región desconocida ${l.b}`);
      else if (REGIONS[l.b].gen !== 'future' && !(SECTORS[l.opensTo]?.region === l.b)) errs.push(`${l.id}: una puerta sellada lleva a una región futura o abre a un sector suyo (opensTo)`);
    }
    else if (!SECTORS[l.b]) errs.push(`${l.id}: el lado b (${l.b}) no existe`);
    if (l.type === 'door' && !['a', 'b'].includes(l.lever)) errs.push(`${l.id}: el portón necesita 'lever' a|b`);
    if (l.type === 'shortcut' && !['a', 'b'].includes(l.openFrom)) errs.push(`${l.id}: el atajo necesita 'openFrom' a|b`);
    if (l.type === 'oneway' && !['a', 'b'].includes(l.from)) errs.push(`${l.id}: la compuerta necesita 'from' a|b`);
    if (l.type === 'locked' && !(l.req && l.req.level > 0)) errs.push(`${l.id}: la reja necesita req.level`);
    if (l.type === 'vertical' && SECTORS[l.b]?.floor !== 'under') errs.push(`${l.id}: el lado b de un enlace vertical debe ser subterráneo`);
    for (const p of l.pick || []) if (!SECTORS[p] || !l.pickB?.[p] || !SECTORS[l.pickB[p]]) errs.push(`${l.id}: candidato ${p} sin pareja válida`);
  }
  for (const k of Object.keys(POI_KINDS)) if (typeof POI_KINDS[k].persistent !== 'boolean') errs.push(`POI ${k}: falta persistent`);
  return errs;
}
