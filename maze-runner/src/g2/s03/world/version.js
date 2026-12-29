/* =============================================================
   G2 · Sector 3 · versión del trazado en la partida y migración.

   · Toda partida individual normal (nueva o guardada) usa la Ciudadela
     (`G2S03_VERSION`); el cooperativo, la expedición y la demo de la
     pantalla de título siguen con el Sector 3 de siempre.
   · Al cargar una partida de antes (sin `g2.s03`), se guarda UNA copia
     intacta en `mazerunner.slot.<n>.g2s03-v0` (no se sobrescribe nunca) y
     lo que había dentro del bloque se recoloca en el suelo seguro más cercano
     de la misma zona. Inventario, muertes, objetos, mapa y descubrimientos no
     se tocan.
   · Repetir la migración no cambia nada (idempotente). Con un cliente
     anterior, los campos nuevos se ignoran y su propio «nada dentro de un
     muro» saca al jugador de la piedra (comprobado en tools/g2-s03/test-partidas.mjs).
   ============================================================= */
import { G2S03_VERSION } from './layer.js';
export { G2S03_VERSION };

/** versión del trazado que pide una partida: `solo` = individual normal (no cooperativo ni expedición) */
export function g2s03For(resume, solo) {
  if (!solo) return 0;
  if (resume && resume.g2?.off) return 0;          // reservado: una partida que pida explícitamente el Sector 3 de antes
  return G2S03_VERSION;
}

/** lo que se guarda en la partida */
export function g2Save(game) {
  const L = game.world?.g2s03;
  return L ? { s03: L.version, layout: L.layout?.version ?? L.version, seed: L.seed, state: game.s03?.save?.() || null } : null;
}

/** recoloca lo que haya quedado en la piedra, en el agua honda o en el refugio secreto (sin descubrir).
    Devuelve el informe { movidos: {jugador, objetos, grievers}, desde } */
export function migrateS03(game, d) {
  const w = game.world, L = w?.g2s03;
  const out = { desde: d?.g2?.s03 || 0, a: L?.version || 0, movidos: { jugador: 0, objetos: 0, grievers: 0 } };
  if (!L) return out;
  const prev = w.pkCtx;
  try {
    const p = game.player;
    if (p && !(p.floor) && L.inBlock(p.x, p.y)) {
      const z = p.z || 0;
      w.pkCtx = { who: 'player', z, crouch: false };
      const onTop = z > 0.5 && w.pk && Math.abs(w.pk.groundAt(0, p.x, p.y, z + 0.5) - z) < 0.6;
      const bad = (!onTop && w.circleBlocked(0, p.x, p.y, p.radius || 0.3)) || (!onTop && z > 0.5) || L.waterAt(p.x, p.y) === 2
        || (L.zoneAt(p.x, p.y) === 'refugio' && !game.g2?.s03?.found?.grieta);
      if (bad) { const s = L.safeSpot(p.x, p.y); if (s) { p.x = s.x; p.y = s.y; p.z = 0; p.vz = 0; out.movidos.jugador = 1; } }
    }
    w.pkCtx = null;
    const fix = (o, r) => {
      if ((o.floor || 0) !== 0 || !L.inBlock(o.x, o.y)) return false;
      if (!w.circleBlocked(0, o.x, o.y, r) && L.waterAt(o.x, o.y) !== 2 && L.zoneAt(o.x, o.y) !== 'refugio') return false;
      const s = L.safeSpot(o.x, o.y); if (!s) return false;
      o.x = s.x; o.y = s.y; return true;
    };
    for (const it of game.items || []) if (fix(it, 0.2)) out.movidos.objetos++;
    for (const g of game.grievers || []) if (!g.g2 && fix(g, 0.7)) out.movidos.grievers++;
  } finally { w.pkCtx = prev; }
  return out;
}
