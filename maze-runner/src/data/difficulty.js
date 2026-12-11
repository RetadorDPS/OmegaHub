/* =============================================================
   Maze Runner — Fase 2 (E2): tabla central de dificultad

   ÚNICA fuente de verdad de lo que cambia cada dificultad. El resto del
   juego no pregunta «¿es Pesadilla?»; lee el atributo que necesita
   (`D.enemy.defense`, `D.death.coinLoss`…). Así una dificultad nueva, una
   clase o un sector se equilibran aquí, sin tocar cien archivos (ADR-002,
   ADR-006).

   Reglas de esta tabla:
   · NORMAL reproduce exactamente el juego anterior a la E2 (todo a 1 y
     los mismos valores de antes). Es la referencia del equilibrio.
   · Cada atributo se equilibra por separado: no hay un multiplicador
     general.
   · Los números son valores iniciales de diseño, pensados para ajustarse
     probando; no son definitivos.
   · Los ids ('facil', 'normal', 'dificil', 'pesadilla') están guardados
     en las partidas: no se renombran.
   ============================================================= */

export const DIFF_ORDER = ['facil', 'normal', 'dificil', 'pesadilla'];

const T = {
  facil: {
    id: 'facil', name: 'Fácil', icon: '🌿', risk: 1, color: '#7ed07a',
    tagline: 'Explora y progresa sin perderlo todo.',
    player: {
      maxHealth: 1.1,        // vida máxima
      damage: 1,             // daño de tus ataques
      armor: 1,              // eficacia de la armadura (reducción de daño)
      staminaMax: 1,         // aguante máximo
      staminaRegen: 1.25,    // recuperación de aguante (antes «stamRegen»)
      healthRegen: 1.3,      // regeneración de vida fuera de combate
    },
    enemy: {
      hp: 0.75, dmg: 0.6,    // vida y daño (valores de antes)
      defense: 1,            // divide el daño que reciben
      speed: 0.92, sense: 0.85,
      aggression: 0.85,      // ritmo de ataques (más = menos pausa entre golpes)
      resilience: 0.9,       // aguante al dolor: huida y tambaleo
      maxAttackers: 2,       // cuántos pueden estar atacándote a la vez
      xpValue: 1,            // experiencia que vale cada Griever
    },
    progression: {
      xpGain: 0.85,          // experiencia obtenida (antes «xp»)
      xpCurve: 1,            // experiencia necesaria por nivel
      coins: 1,              // piezas ⚙ que encuentras
      lootChance: 1,         // probabilidad de materiales al abatir
      bossReward: 1,         // recompensa de élites y jefes
      relicChance: 0,        // probabilidad de Esquirla de CRUEL en las cajas
    },
    gates: null,             // sin exigencias de nivel
    death: {
      permadeath: false,
      returnTo: 'camp',
      respawnHealth: 0.75,
      coinLoss: 0.1,         // fracción de piezas ⚙ que se pierden
      consumableLoss: 0.1,   // fracción de cada consumible de la mochila
      matLoss: 0,            // fracción de materiales
      ammoLoss: 0.1,         // fracción de flechas y bengalas
      dropBackpack: false,   // ¿la mochila se queda donde caíste?
      armorLoss: 0,          // piezas de armadura que caen con la mochila
      xpLoss: 0,             // fracción de la experiencia del nivel actual
      maxLevelLoss: 0,
      injury: null,          // penalización temporal de estadísticas
    },
    special: null,
    rewards: [],
  },

  normal: {
    id: 'normal', name: 'Normal', icon: '⚔', risk: 2, color: '#e8c36a',
    tagline: 'La supervivencia equilibrada: como en la película, la noche mata.',
    player: { maxHealth: 1, damage: 1, armor: 1, staminaMax: 1, staminaRegen: 1, healthRegen: 1 },
    enemy: { hp: 1, dmg: 1, defense: 1, speed: 1, sense: 1, aggression: 1, resilience: 1, maxAttackers: 3, xpValue: 1 },
    progression: { xpGain: 1, xpCurve: 1, coins: 1, lootChance: 1, bossReward: 1, relicChance: 0.25 },
    gates: null,
    death: {
      permadeath: false, returnTo: 'camp', respawnHealth: 0.55,
      coinLoss: 0.5,          // como antes: la mitad de las piezas
      consumableLoss: 0.35, matLoss: 0.25, ammoLoss: 0.35,
      dropBackpack: false, armorLoss: 0, xpLoss: 0, maxLevelLoss: 0,
      injury: null,
    },
    special: null,
    rewards: ['Esquirlas de CRUEL (25 %) para templar armas y armaduras'],
  },

  dificil: {
    id: 'dificil', name: 'Difícil', icon: '☠', risk: 3, color: '#ff9a52',
    tagline: 'Cada expedición es un riesgo: prepárate, administra y sabe cuándo volver.',
    player: { maxHealth: 1, damage: 1, armor: 0.9, staminaMax: 1, staminaRegen: 0.9, healthRegen: 0.8 },
    enemy: { hp: 1.2, dmg: 1.3, defense: 1.1, speed: 1.04, sense: 1.15, aggression: 1.15, resilience: 1.15, maxAttackers: 3, xpValue: 1.1 },
    progression: { xpGain: 1.3, xpCurve: 1.1, coins: 1.15, lootChance: 1.15, bossReward: 1.5, relicChance: 0.6 },
    // zonas que exigen preparación: por debajo de este nivel, los Grievers
    // de ese sector te superan en `pressure` niveles más
    gates: { sectors: { 2: 3, 6: 3, 4: 5, 8: 5 }, under: 4, cruelcrate: 6, pressure: 2 },
    death: {
      permadeath: false, returnTo: 'camp', respawnHealth: 0.4,
      coinLoss: 0.75, consumableLoss: 1, matLoss: 1, ammoLoss: 1,
      dropBackpack: true,     // TODO lo que llevas queda en una mochila donde caíste (recuperable una vez)
      armorLoss: 1,           // una pieza de armadura cae con ella
      xpLoss: 0.6,            // pierdes el 60 % de la experiencia del nivel…
      maxLevelLoss: 1,        // …y puedes bajar como mucho un nivel
      injury: { name: 'Convaleciente', icon: '🩼', maxHealth: 0.8, staminaRegen: 0.8, damage: 0.9, until: 'dawn' },
    },
    special: null,
    rewards: ['Más experiencia y piezas', 'Esquirlas de CRUEL (60 %)', 'Recompensas de élite ×1,5'],
  },

  pesadilla: {
    id: 'pesadilla', name: 'Pesadilla', icon: '🩸', risk: 4, color: '#e0303f',
    tagline: 'Una sola vida. Si caes, este corredor muere para siempre.',
    player: { maxHealth: 1, damage: 1, armor: 0.85, staminaMax: 1, staminaRegen: 0.8, healthRegen: 0.6 },
    enemy: { hp: 1.4, dmg: 1.6, defense: 1.2, speed: 1.08, sense: 1.3, aggression: 1.3, resilience: 1.3, maxAttackers: 4, xpValue: 1.2 },
    progression: { xpGain: 1.6, xpCurve: 1.15, coins: 1.3, lootChance: 1.3, bossReward: 2, relicChance: 1 },
    gates: { sectors: { 1: 2, 3: 2, 5: 2, 7: 2, 2: 4, 6: 4, 4: 7, 8: 7 }, under: 6, cruelcrate: 8, pressure: 3 },
    death: { permadeath: true, returnTo: null },
    // «Último aliento»: una vez por día, un golpe mortal te deja con 1 de
    // vida y un instante de invulnerabilidad para huir. No evita la muerte:
    // evita morir por un pico de daño sin ninguna opción.
    special: { lastBreath: { perDay: 1, invuln: 1.2 } },
    rewards: ['Corazones de Pesadilla del Acorazado: forja exclusiva (+35 % daño o protección)', 'Esquirlas de CRUEL en todas las cajas', 'Recompensas de élite ×2'],
  },
};

/** Variantes de objeto (rareza y procedencia). La variante se aplica sobre
    el objeto equipado en un hueco; `exclusive` la ata a su dificultad. */
export const VARIANTS = {
  templado: {
    id: 'templado', name: 'Templado', rarity: 'raro', color: '#5fb6ff', icon: '◆',
    dmg: 1.12, armor: 1.12, cost: { esquirla: 1 }, exclusive: null,
    desc: 'Brann lo templa con una Esquirla de CRUEL: +12 %.',
  },
  pesadilla: {
    id: 'pesadilla', name: 'de Pesadilla', rarity: 'legendario', color: '#e0303f', icon: '🩸',
    dmg: 1.35, armor: 1.3, cost: { corazon: 1 }, exclusive: 'pesadilla',
    desc: 'Forjado con el corazón de un Acorazado de Pesadilla: +35 % de daño o +30 % de protección. Sólo existe en Pesadilla.',
  },
};
export const VARIANT_SLOTS = ['blade', 'bow', 'head', 'torso', 'arms', 'hands', 'legs', 'feet'];

/* -------------------------------------------------------- acceso */

export const DIFFICULTY_TABLE = T;
export function diffDef(id) { return T[id] || T.normal; }

/** Descripción corta (para la ficha de la partida y compatibilidad). */
export function diffSummary(D) {
  const d = D.death;
  if (d.permadeath) return 'Una sola vida. Muerte permanente.';
  return `Al morir vuelves al Área · pierdes ${Math.round(d.coinLoss * 100)} % de piezas${d.dropBackpack ? ' y la mochila' : ''}`;
}

/** Penalizaciones por morir, en frases (interfaz). */
export function deathLines(D) {
  const d = D.death;
  if (d.permadeath) return [
    'Muerte permanente: si caes, el corredor y su partida terminan para siempre.',
    'No hay resurrección ni se puede recuperar con guardados anteriores.',
  ];
  const pct = (x) => `${Math.round(x * 100)} %`;
  const out = ['Al morir despiertas en el Área (fogata).'];
  out.push(`Pierdes el ${pct(d.coinLoss)} de tus piezas ⚙.`);
  if (d.dropBackpack) out.push('Tu mochila (objetos, materiales, flechas y una pieza de armadura) se queda donde caíste: recupérala antes de volver a morir.');
  else if (d.consumableLoss > 0) out.push(`Pierdes el ${pct(d.consumableLoss)} de los consumibles${d.matLoss ? ` y el ${pct(d.matLoss)} de los materiales` : ''}.`);
  if (d.xpLoss > 0) out.push(`Pierdes experiencia (puedes bajar ${d.maxLevelLoss} nivel).`);
  else out.push('No pierdes niveles.');
  if (d.injury) out.push(`Quedas ${d.injury.name.toLowerCase()} hasta el amanecer (menos vida, aguante y daño).`);
  return out;
}

/** Diferencias con Normal, en frases (interfaz). */
export function threatLines(D) {
  const e = D.enemy, x = (v) => (v >= 1 ? `+${Math.round((v - 1) * 100)} %` : `−${Math.round((1 - v) * 100)} %`);
  if (D.id === 'normal') return ['Grievers como en la película. Máximo 3 atacándote a la vez.'];
  const out = [`Grievers: vida ${x(e.hp)}, daño ${x(e.dmg)}, sentidos ${x(e.sense)}. Máximo ${e.maxAttackers} atacándote a la vez.`];
  if (D.gates) out.push('Zonas profundas y cajas de CRUEL exigen nivel: si no lo tienes, allí te superan.');
  if (D.player.healthRegen !== 1 || D.player.staminaRegen !== 1) out.push(`Te recuperas ${D.player.healthRegen > 1 ? 'antes' : 'más despacio'} (vida ${x(D.player.healthRegen)}, aguante ${x(D.player.staminaRegen)}).`);
  return out;
}

/** M7A: respiro mínimo entre dos ataques contra ti (s): entre los inicios y,
    algo menos, entre un impacto y el siguiente. Más corto cuanto más difícil. */
export const ATK_GAP = { facil: 0.8, normal: 0.5, dificil: 0.35, pesadilla: 0.22 };
