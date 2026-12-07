/* =============================================================
   PerceptionSystem (Misión 2)

   Lo que una criatura sabe del jugador sale SÓLO de lo que percibe:
   - Vista: distancia (las mismas de SENSE/PAL_SENSE de entities.js),
     campo de visión propio de cada especie, línea de visión sin muros, y
     una zona cercana «periférica» en la que nota a cualquiera aunque no
     mire. Detectar lleva un instante (la «conciencia» sube de 0 a 1), salvo
     de muy cerca.
   - Oído: el ruido continuo del jugador (andar, trotar, correr, agacharse,
     lluvia: misma fórmula que antes) y los ruidos puntuales del bus de
     eventos (golpes, choques de armas, flechas que se clavan, saltos). Los
     muros atenúan: sin línea directa el alcance baja al 60 % y la criatura
     sólo sabe la zona aproximada, no la posición exacta.
   - Memoria: última posición conocida y cuándo; la persecución sigue esa
     pista (y la prolonga un poco en la dirección en que huías), no al
     jugador real.

   Nada de esto cambia daño, velocidad ni distancias de los Grievers.
   ============================================================= */

/** Estados de la IA (0-2 son los de siempre; el resto, nuevos). */
export const AI = { PATROL: 0, CHASE: 1, SEARCH: 2, ALERT: 3, INVESTIGATE: 4, RETURN: 5 };
export const AI_NAME = ['patrulla', 'persecución', 'búsqueda', 'alerta', 'investigación', 'regreso'];

/**
 * Personalidad de cada especie (identidad de comportamiento).
 * fov: campo de visión en grados · periph: fracción del alcance de vista
 * en la que nota algo aunque no mire · hear: oído relativo · curious:
 * probabilidad de ir a investigar un ruido · patience: duración relativa
 * de la búsqueda · react: rapidez al reconocer lo que ve.
 */
export const PERSONA = {
  comun: { fov: 150, periph: 0.3, hear: 1, curious: 0.85, patience: 1, react: 1 },
  acechador: { fov: 120, periph: 0.25, hear: 1.15, curious: 0.95, patience: 1.3, react: 1.3 },
  bruto: { fov: 110, periph: 0.32, hear: 0.85, curious: 0.55, patience: 0.7, react: 0.8 },
  escupidor: { fov: 170, periph: 0.3, hear: 1, curious: 0.75, patience: 1, react: 1.1 },
  palido: { fov: 230, periph: 0.45, hear: 1.25, curious: 1, patience: 1.4, react: 1.2 },
};

/** Alcance (unidades) de los ruidos puntuales del bus de eventos. */
const NOISE = {
  'combat.swing': 9, 'combat.hit': 16, 'combat.block': 18, 'combat.kill': 14,
  'bow.release': 5, 'player.land': 9, 'player.dodge': 6, 'player.hurt': 12,
};
const ARROW_NOISE = { stone: 18, wood: 12, flesh: 6 };

/** Ruidos puntuales recientes (se escuchan durante NOISE_LIFE segundos). */
const NOISE_LIFE = 0.5;
export class NoiseField {
  constructor(game) {
    this.game = game;
    this.list = [];
    const ev = game.events;
    if (!ev) return;
    for (const [type, r] of Object.entries(NOISE)) ev.on(type, (d) => this.add(d?.x, d?.y, r, type));
    ev.on('arrow.impact', (d) => this.add(d.x, d.y, ARROW_NOISE[d.surface] || 12, 'arrow', true));
  }

  add(x, y, r, type, world = false) {
    const p = this.game.player;
    if (!p) return;
    if (x === undefined || x === null) { x = p.x; y = p.y; }
    this.list.push({ x, y, r, type, world, floor: p.floor, t: performance.now() / 1000 });
    if (this.list.length > 24) this.list.shift();
  }

  prune() {
    const now = performance.now() / 1000;
    while (this.list.length && now - this.list[0].t > NOISE_LIFE) this.list.shift();
  }
}

/**
 * Percepción de una criatura en este fotograma.
 * o: {seeR, noiseR, dark, chasing}
 * Devuelve {see: 0..1 (0 = no le ve), close, heard: {x,y,exact,r} | null}.
 */
export function perceive(g, game, o) {
  const p = game.player, w = game.world;
  const P = PERSONA[g.variant] || PERSONA.comun;
  const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy);
  const out = { see: 0, close: false, heard: null, d };
  // --- vista
  if (d < o.seeR) {
    const fl = Math.hypot(g.fx || 0, g.fy || 0);
    let inCone = true;
    if (!o.chasing && fl > 0.01 && d > o.seeR * P.periph) {
      const cos = (dx * g.fx + dy * g.fy) / (d * fl || 1);
      inCone = cos >= Math.cos((P.fov / 2) * Math.PI / 180);
    }
    if (inCone && w.hasLineOfSight(g.floor, g.x, g.y, p.x, p.y, o.seeR)) {
      out.see = Math.max(0.05, 1 - d / o.seeR);
      out.close = d < o.seeR * P.periph;
    }
  }
  // --- oído: ruido continuo del jugador
  const hearMul = P.hear;
  if (o.noiseR > 0 && d < o.noiseR * hearMul) {
    // la línea directa sólo se comprueba si el ruido llega (ahorra rayos)
    const los = out.see > 0 || w.hasLineOfSight(g.floor, g.x, g.y, p.x, p.y, d + 1);
    const r = o.noiseR * hearMul * (los ? 1 : 0.6);
    if (d < r) {
      const exact = los && d < o.noiseR * hearMul * 0.6;
      const err = exact ? 0 : Math.min(9, d * 0.18);
      out.heard = { x: p.x + (Math.random() - 0.5) * err, y: p.y + (Math.random() - 0.5) * err, exact, r };
    }
  }
  // --- oído: ruidos puntuales (golpes, flechas…)
  const nf = game.noise;
  if (nf && !out.heard) {
    for (const n of nf.list) {
      if (n.floor !== g.floor) continue;
      const nd = Math.hypot(n.x - g.x, n.y - g.y);
      if (nd > n.r * hearMul) continue;
      const nlos = w.hasLineOfSight(g.floor, g.x, g.y, n.x, n.y, n.r);
      if (nd < n.r * hearMul * (nlos ? 1 : 0.6)) {
        const err = nlos ? 0.5 : Math.min(6, nd * 0.15);
        // un ruido del mundo (una flecha que se clava lejos) atrae hacia ESE
        // sitio: sirve para despistar, como lanzar una piedra
        out.heard = { x: n.x + (Math.random() - 0.5) * err, y: n.y + (Math.random() - 0.5) * err, exact: !n.world && nlos && nd < n.r * 0.5, r: n.r, world: n.world };
        break;
      }
    }
  }
  return out;
}
