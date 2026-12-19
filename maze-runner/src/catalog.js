/* =============================================================
   M6B-2 §21 — Catálogo de diagnóstico para el propietario.

   Cuenta el contenido REAL del juego tal como está en el código (armas,
   armaduras, criaturas, guardianes, regiones, etapas, fuentes de botín,
   compañeros) y separa lo jugable de lo preparado para el futuro.
   Sólo lee tablas: no toca la partida ni el progreso. Se ve en las
   herramientas de desarrollo (?dev=1 → «Catálogo») y en la consola
   (node tools/catalog.mjs).
   ============================================================= */
import { WEAPON_DEFS, FAMILIES, RARITY_ORDER, UNIQUE_IDS, AFFIXES } from './data/items.js';
import { ARMOR_SETS, SET_PIECES } from './data/armorsets.js';
import { SPECIES_IDS, SPECIES } from './data/species.js';
import { VARIANTS } from './entities.js';
import { REGIONS, SECTORS, POI_KINDS } from './data/regions.js';
import { STAGES } from './data/territory.js';
import { SOURCES } from './loot.js';
import { WEAPON_GRIPS } from './data/grips.js';
import ARSENAL, { SHIELD_IDS, SPEAR_LOOKS } from './designs/arsenal.js';
import { ROLES, FUTURE_ROLES } from './data/crew.js';
import { RECIPES, STATIONS, UPGRADE, FUSION } from './data/recipes.js';
import { BOSS } from './boss.js';
import { EXTERNOS } from './externos.js';

export function contentCatalog() {
  const W = Object.values(WEAPON_DEFS);
  const fam = {};
  for (const d of W) fam[d.family] = (fam[d.family] || 0) + 1;
  // un arma es «jugable» si tiene modelo propio y (hoja o escudo) agarre calibrado
  const LOOK_IDS = new Set([...ARSENAL.map((a) => a.id), ...SHIELD_IDS, ...Object.keys(SPEAR_LOOKS)]);
  const slot = (d) => d.slot || FAMILIES[d.family]?.slot;
  const hasModel = (d) => LOOK_IDS.has(d.id) || !!d.model || !!EXTERNOS.shield[d.id] ||   // M12: escudos élite (elite/equipo.js)
    !!d.legacy || !!d.bowBase || slot(d) === 'bow' || slot(d) === 'spear';
  const needsGrip = (d) => slot(d) === 'blade' || slot(d) === 'shield';
  const noModel = W.filter((d) => !hasModel(d)).map((d) => d.id);
  const noGrip = W.filter((d) => needsGrip(d) && !WEAPON_GRIPS[d.id]).map((d) => d.id);
  const reward = W.filter((d) => d.reward).map((d) => d.id);
  const sets = ARMOR_SETS.map((s) => ({ id: s.id, name: s.name, tier: s.tier, pieces: Object.keys(s.pieces || {}).length || 5, reward: s.reward || null }));
  const regions = Object.values(REGIONS).map((r) => {
    const secs = Object.values(SECTORS).filter((s) => s.region === r.id);
    return { id: r.id, name: r.name, gen: r.gen, playable: r.gen !== 'future', sectors: secs.length };
  });
  const poi = Object.entries(POI_KINDS || {});
  return {
    weapons: { total: W.length, families: Object.keys(fam).length, byFamily: fam, uniques: UNIQUE_IDS.length, guardianOnly: reward, playable: W.length - new Set([...noModel, ...noGrip]).size, noModel, noGrip },
    armor: { sets: sets.length, newPieces: Object.keys(SET_PIECES).length, list: sets },
    creatures: { grieverTypes: Object.keys(VARIANTS).length + 1 /* el Acorazado (élite) */, species: SPECIES_IDS.length, total: Object.keys(VARIANTS).length + 1 + SPECIES_IDS.length, speciesNames: SPECIES_IDS.map((k) => SPECIES[k].name) },
    guardians: { total: 1, playable: [BOSS.name], future: [] },
    regions: { total: regions.length, playable: regions.filter((r) => r.playable).length, future: regions.filter((r) => !r.playable).map((r) => r.name), list: regions, sectors: Object.keys(SECTORS).length },
    stages: STAGES.map((s) => s.id),
    loot: { sources: Object.keys(SOURCES), rarities: RARITY_ORDER.length, affixes: Object.keys(AFFIXES).length },
    poi: { total: poi.length, implemented: poi.filter(([, v]) => v.implemented).length, future: poi.filter(([, v]) => !v.implemented).map(([k]) => k) },
    crew: { roles: Object.keys(ROLES).length - FUTURE_ROLES.length, future: FUTURE_ROLES },
    // M6B-2 (entrega 2): fabricación, herrería, reparación, mejoras y fusión
    crafting: {
      recipes: RECIPES.length,
      byCat: RECIPES.reduce((o, r) => ((o[r.cat] = (o[r.cat] || 0) + 1), o), {}),
      byStation: RECIPES.reduce((o, r) => ((o[r.station] = (o[r.station] || 0) + 1), o), {}),
      stations: Object.keys(STATIONS).length,
      upgradeMax: UPGRADE.max, fusion: !!FUSION,
    },
    incomplete: [
      ...regions.filter((r) => !r.playable).map((r) => `Región «${r.name}»: preparada en el catálogo, sin generar`),
      ...FUTURE_ROLES.map((r) => `Rol de compañero «${ROLES[r]?.name || r}»: bloqueado (futuro)`),
      ...poi.filter(([, v]) => !v.implemented).map(([k, v]) => `Punto de interés «${v.name || k}»: sin implementar`),
      ...noModel.map((id) => `Arma ${id}: sin modelo propio`),
      ...noGrip.map((id) => `Arma ${id}: sin agarre calibrado`),
    ],
  };
}

/** Texto para el panel de desarrollo y la consola. */
export function catalogText(C = contentCatalog()) {
  const L = [];
  L.push(`ARMAS ${C.weapons.total} (jugables ${C.weapons.playable}) · ${C.weapons.families} familias · ${C.weapons.uniques} únicas · ${C.weapons.guardianOnly.length} sólo de guardián`);
  L.push(`ARMADURAS ${C.armor.sets} conjuntos: ${C.armor.list.map((s) => s.name).join(', ')}`);
  L.push(`CRIATURAS ${C.creatures.total} (${C.creatures.grieverTypes} tipos de Griever + ${C.creatures.species} especies)`);
  L.push(`GUARDIANES ${C.guardians.total}: ${C.guardians.playable.join(', ')}`);
  L.push(`REGIONES ${C.regions.total} (jugables ${C.regions.playable}; futuras: ${C.regions.future.join(', ') || '—'}) · ${C.regions.sectors} sectores`);
  L.push(`ETAPAS ${C.stages.join(' → ')}`);
  L.push(`BOTÍN ${C.loot.sources.length} fuentes · ${C.loot.rarities} rarezas · ${C.loot.affixes} afijos`);
  L.push(`PUNTOS DE INTERÉS ${C.poi.implemented}/${C.poi.total} implementados`);
  L.push(`COMPAÑEROS ${C.crew.roles} roles (futuros: ${C.crew.future.join(', ')})`);
  if (C.crafting) L.push(`FABRICACIÓN ${C.crafting.recipes} recetas en ${C.crafting.stations} estaciones (${Object.entries(C.crafting.byStation).map(([k, v]) => `${STATIONS[k]?.name || k} ${v}`).join(', ')}) · ${Object.entries(C.crafting.byCat).map(([k, v]) => `${k} ${v}`).join(', ')} · reparar, mejorar (+N) y fundir`);
  L.push('PENDIENTE:');
  for (const s of C.incomplete) L.push(`  · ${s}`);
  return L.join('\n');
}
