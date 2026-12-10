/* =============================================================
   Maze Runner — Etapas territoriales del botín (M6B-2 §4–§6)

   Una sola tabla decide qué se puede encontrar en cada parte del
   Laberinto. Se apoya en los sectores reales (src/data/regions.js):
   los 8 sectores de siempre son la etapa temprana; las regiones nuevas
   suben de etapa con su peligro. Ampliar el mundo = añadir una fila.

   Cada etapa:
     tier    [mín, máx] nivel de las piezas (1..5)
     maxRar  rareza máxima que puede salir allí (la dificultad puede bajarla)
     basic   «principalmente equipo básico»: lo común pesa mucho más
     frag    probabilidad de un fragmento de reliquia en botín de élite/guarida

   El Legado (src/legacy.js): cada guardián abatido abre la etapa
   siguiente. Con el primero, la etapa temprana deja de estar topada
   en raro (sube a épico) y todas las demás ganan un nivel de pieza.
   ============================================================= */

import { NO_SECTOR, sectorByN } from '../sectors.js';

export const STAGES = [
  { id: 'temprana', name: 'Etapa temprana', desc: 'Los 8 sectores de siempre: armas básicas, armadura ligera y los primeros raros.',
    match: (s) => s.legacy, tier: [1, 2], maxRar: 'raro', basic: true, frag: 0.05 },
  { id: 'subsuelo', name: 'Subsuelo de CRUEL', desc: 'Túneles bajo el Laberinto: chatarra de CRUEL, componentes y piezas de serie.',
    match: (s) => s.under, tier: [2, 3], maxRar: 'epico', basic: false, frag: 0.1 },
  { id: 'media', name: 'Etapa media', desc: 'Regiones nuevas de peligro bajo: equipo de serie, antiguo y algún épico.',
    match: (s) => s.danger <= 2, tier: [2, 3], maxRar: 'epico', basic: false, frag: 0.12 },
  { id: 'avanzada', name: 'Etapa avanzada', desc: 'Peligro 3: piezas forjadas y antiguas, legendarias muy raras.',
    match: (s) => s.danger === 3, tier: [3, 4], maxRar: 'legendario', basic: false, frag: 0.2 },
  { id: 'profunda', name: 'Etapa profunda', desc: 'Peligro 4–5: lo mejor del Laberinto, defendido por lo peor.',
    match: () => true, tier: [4, 5], maxRar: 'legendario', basic: false, frag: 0.3 },
];
export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));
const RAR_UP = { raro: 'epico', epico: 'legendario', legendario: 'legendario' };

/** Datos del sitio (sector y piso) que usa la tabla. */
export function siteAt(game, floor, x, y) {
  const w = game?.world;
  const n = w?.regionAt?.(floor, x, y);
  const legacy = n != null && n !== NO_SECTOR && n >= 0 && n <= 8;
  const S = legacy ? null : sectorByN(n);
  return { n, legacy: legacy && floor !== 1, under: floor === 1 && legacy, danger: S?.danger || (legacy ? 1 : 2), biome: S?.biome || null, sector: S };
}

/** Etapa y nivel de botín de un punto del mapa. */
export function stageAt(game, floor, x, y) {
  const s = siteAt(game, floor, x, y);
  const st = STAGES.find((e) => e.match(s)) || STAGES[STAGES.length - 1];
  const lv = game?.player?.level || 1;
  const legacy = game?.legacy?.stage || 0;   // guardianes abatidos (src/legacy.js)
  let [lo, hi] = st.tier;
  // dentro de la etapa, el nivel del corredor y el peligro empujan hacia arriba
  let tier = Math.round(lo + (hi - lo) * Math.min(1, (lv - 1) / 12 + (s.danger - 1) * 0.15));
  let maxRar = st.maxRar, basic = st.basic;
  if (legacy > 0) {
    if (st.basic) { maxRar = RAR_UP[maxRar]; basic = false; hi = Math.min(5, hi + 1); }
    else { tier = Math.min(5, tier + 1); hi = Math.min(5, hi + 1); }
  }
  tier = Math.max(lo, Math.min(hi, tier));
  return { stage: st.id, name: st.name, tier, lo, hi, maxRar, basic, frag: st.frag, danger: s.danger, biome: s.biome, legacy: s.legacy };
}
