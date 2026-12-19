/* =============================================================
   Maze Runner — Agarre de armas por familia (M5A, ADR-016)

   ÚNICA fuente de verdad de CÓMO se sujeta y se lleva cada arma en el
   personaje con esqueleto (src/actor3d.js). La lógica está en
   src/grips.js; aquí sólo hay datos.

   Convenciones
   - Marco del arma (makeWeapon, src/weaponmodels.js): la hoja / la punta /
     la dirección de tiro miran a −Z, el filo a −Y y el punto de agarre
     principal está en el origen.
   - Marco del cuerpo: el del personaje (+Z adelante, +Y arriba, +X a su
     IZQUIERDA). Las posturas dan la posición del punto de agarre respecto
     al hombro de la mano que empuña (m) y hacia dónde apunta el arma.
   - El encaje (socket) se calcula con los huesos de la propia mano: el
     mango cruza la palma del meñique al índice y la hoja sale por el lado
     del pulgar. No hay giros fijos "a ojo" por arma.

   Campos de una familia
     hand        mano principal ('r' | 'l')
     off         mano secundaria: { at, tilt?, states? }: distancia (m) del 2.º
                 agarre por el mango, hacia la punta (+) o hacia el pomo (−);
                 inclinación del mango en esa palma (rad); estados en los que
                 agarra (sin states: siempre). null = una mano
     socket      { tilt, roll, along, palm }: inclinación de la hoja hacia los
                 dedos (rad), giro del filo alrededor del mango (rad), punto de
                 agarre desde la muñeca hacia los nudillos (m) y separación de
                 la palma (m: radio del mango + grosor de los dedos)
     curl        cierre de los dedos (0 abierta … 1 puño sobre un mango fino)
     weight      peso visual (0 ligera … 1 muy pesada): más caída y menos
                 balanceo al andar, más inclinación del tronco
     poses       por estado: idle, walk, run, ready (guardia), block, tired
                 (agotado). Cada una: { at: [x,y,z] punto de agarre desde el
                 hombro, dir: [x,y,z] hacia dónde apunta el arma, up: [x,y,z]
                 hacia dónde mira el lomo (opcional: sin él, el giro que deja la
                 muñeca más recta), pole: codo, swing:
                 balanceo con la marcha (m), lift: subida con el paso (m) }
     attack      { layer, moves? }: cuánto se mantiene la postura durante un
                 golpe (0 = manda el clip de ataque; el arma sigue en la mano).
                 moves[anim] = { wind, act, rec? } (posturas como las de poses):
                 golpe propio de la familia, de la guardia a wind, a act y a rec
                 (o de vuelta a la guardia)
     stow        dónde se lleva guardada (hueso y posición) cuando no se empuña
     draw        de dónde sale la mano al equiparla (desenvainar): { at, dir }
   Campos de un arma (WEAPON_GRIPS): family, y opcionalmente len (m),
   balance (fracción desde el agarre hacia la punta), scale, grip (ajuste del
   punto de agarre a lo largo del mango, m), y cualquier campo de la familia
   para sobrescribirlo.
   ============================================================= */

const d = (x, y, z) => [x, y, z];

export const GRIP_FAMILIES = {
  /* Espadas cortas, machetes y hojas de una mano. Explorando: brazo
     relajado, codo algo doblado y la hoja hacia abajo, adelante y un poco
     hacia fuera. En guardia: hoja al frente a la altura del pecho. */
  blade1h: {
    hand: 'r', off: null,
    socket: { tilt: 0.4, roll: 0, along: 0.083, palm: 0.027 },
    curl: 1, weight: 0.25,
    poses: {
      idle: { at: d(-0.07, -0.56, 0.1), dir: d(-0.2, -0.62, 0.76), pole: d(-0.6, -0.4, -0.7), swing: 0, lift: 0 },
      walk: { at: d(-0.09, -0.55, 0.08), dir: d(-0.22, -0.7, 0.68), pole: d(-0.6, -0.4, -0.7), swing: 0.1, lift: 0.015 },
      run: { at: d(-0.1, -0.47, 0.13), dir: d(-0.2, -0.42, 0.88), pole: d(-0.5, -0.5, -0.7), swing: 0.17, lift: 0.03 },
      ready: { at: d(-0.02, -0.3, 0.36), dir: d(0.12, 0.3, 0.95), up: d(0, 1, 0), pole: d(-0.7, -0.6, -0.1), swing: 0.02, lift: 0.01 },
      block: { at: d(0.12, -0.13, 0.3), dir: d(0.75, 0.55, 0.36), pole: d(-0.8, -0.4, 0.1), swing: 0, lift: 0 },
      tired: { at: d(-0.05, -0.55, 0.04), dir: d(-0.12, -0.92, 0.36), pole: d(-0.6, -0.3, -0.7), swing: 0.06, lift: 0.01 },
    },
    // M6A: estocada de espada y daga (la biblioteca no la trae para una mano):
    // carga junto a la cadera derecha, por fuera del pecho, y estira al frente
    attack: {
      layer: 0,
      moves: {
        thrust: {
          wind: { at: d(-0.17, -0.32, 0.06), dir: d(-0.05, 0.12, 0.99), pole: d(-0.7, -0.5, -0.4) },
          act: { at: d(-0.03, -0.26, 0.5), dir: d(0.06, 0.16, 0.98), pole: d(-0.8, -0.5, 0.1) },
        },
      },
    },
    stow: { bone: 'pelvis', pos: d(0.22, 0.07, -0.1), dir: d(0.3, -0.78, -0.55) },   // vaina en la cadera izquierda, algo atrás (la pierna adelanta en la estocada)
    draw: { at: d(0.3, -0.48, 0.12), dir: d(0.2, -0.75, -0.6) },                       // desenvainar: de la cadera izquierda
  },

  /* Hachas y mazas de una mano: el peso tira del brazo hacia abajo, la
     cabeza por delante y menos balanceo. */
  heavy1h: {
    hand: 'r', off: null,
    socket: { tilt: 0.4, roll: 0, along: 0.08, palm: 0.029 },
    curl: 1, weight: 0.65,
    poses: {
      idle: { at: d(-0.06, -0.58, 0.06), dir: d(-0.12, -0.85, 0.5), pole: d(-0.6, -0.3, -0.7), swing: 0, lift: 0 },
      walk: { at: d(-0.07, -0.58, 0.05), dir: d(-0.12, -0.88, 0.45), pole: d(-0.6, -0.3, -0.7), swing: 0.06, lift: 0.01 },
      run: { at: d(-0.06, -0.5, 0.1), dir: d(-0.15, -0.62, 0.77), pole: d(-0.5, -0.5, -0.7), swing: 0.12, lift: 0.025 },
      ready: { at: d(-0.1, -0.22, 0.22), dir: d(-0.25, 0.8, 0.5), pole: d(-0.7, -0.6, -0.2), swing: 0.015, lift: 0.01 },
      block: { at: d(0.1, -0.14, 0.3), dir: d(0.8, 0.5, 0.3), pole: d(-0.8, -0.4, 0.1), swing: 0, lift: 0 },
      tired: { at: d(-0.08, -0.56, 0.02), dir: d(-0.15, -0.95, 0.25), pole: d(-0.6, -0.3, -0.7), swing: 0.04, lift: 0.005 },
    },
    attack: { layer: 0 },
    stow: { bone: 'pelvis', pos: d(0.22, 0.04, -0.05), dir: d(0.2, -0.85, -0.48) },
    draw: { at: d(0.28, -0.5, 0.08), dir: d(0.25, -0.9, -0.3) },
  },

  /* Armas pesadas a dos manos (hachas dobles, martillos grandes, mandobles):
     la derecha cerca del extremo del mango y la izquierda 32 cm más arriba,
     hacia la cabeza; el arma se lleva cruzada delante del cuerpo. */
  heavy2h: {
    hand: 'r', off: { at: 0.32, states: ['ready', 'block'] },
    socket: { tilt: 0.05, roll: 0, along: 0.08, palm: 0.029 },
    curl: 1, weight: 0.9,
    poses: {
      // M7A: explorando, el arma baja (relajada) en la mano derecha, al
      // costado y con la cabeza por delante y abajo; la izquierda vuelve al
      // mango en guardia, al bloquear y al golpear (off.states). Corriendo
      // sube un poco para no rozar el suelo
      idle: { at: d(0.1, -0.48, 0.24), dir: d(0.18, -0.5, 0.85), pole: d(-0.7, -0.6, -0.3), swing: 0, lift: 0 },
      walk: { at: d(0.12, -0.47, 0.27), dir: d(0.18, -0.48, 0.86), pole: d(-0.7, -0.6, -0.3), swing: 0.03, lift: 0.012 },
      run: { at: d(0.13, -0.41, 0.3), dir: d(0.22, -0.2, 0.95), pole: d(-0.7, -0.6, -0.3), swing: 0.05, lift: 0.025 },
      ready: { at: d(0.14, -0.3, 0.34), dir: d(0.25, 0.75, 0.6), pole: d(-0.7, -0.6, -0.2), swing: 0.015, lift: 0.01 },
      block: { at: d(0.16, -0.2, 0.32), dir: d(0.95, 0.25, 0.1), pole: d(-0.8, -0.4, 0.1), swing: 0, lift: 0 },
      tired: { at: d(0.05, -0.55, 0.18), dir: d(0.3, -0.6, 0.74), pole: d(-0.6, -0.5, -0.5), swing: 0.02, lift: 0.005 },
    },
    attack: { layer: 0 },
    stow: { bone: 'spine_03', pos: d(0, 0.05, -0.22), dir: d(-0.55, 0.78, 0.22) },
  },

  /* Lanzas y armas de asta: la derecha atrás (el pulgar hacia la punta) y
     la izquierda 45 cm por delante. Explorando, el asta va inclinada con la
     punta arriba y adelante (no barre el suelo ni las piernas); en guardia,
     casi horizontal hacia delante. */
  polearm: {
    hand: 'r', off: { at: 0.45, tilt: 0.55, states: ['ready', 'block'] },
    socket: { tilt: 0.4, roll: 0, along: 0.08, palm: 0.028 },
    curl: 1, weight: 0.5,
    poses: {
      // explorando: a un lado, codo doblado y antebrazo adelante (muñeca recta),
      // la punta arriba y adelante y el regatón detrás y hacia fuera (lejos del muslo)
      idle: { at: d(-0.09, -0.34, 0.18), dir: d(0.1, 0.9, 0.42), pole: d(-0.6, -0.5, -0.6), swing: 0, lift: 0 },
      walk: { at: d(-0.09, -0.35, 0.17), dir: d(0.1, 0.88, 0.46), pole: d(-0.6, -0.5, -0.6), swing: 0.05, lift: 0.012 },
      run: { at: d(-0.08, -0.33, 0.2), dir: d(0.08, 0.72, 0.69), pole: d(-0.6, -0.5, -0.6), swing: 0.08, lift: 0.025 },
      ready: { at: d(-0.04, -0.42, 0.16), dir: d(0.13, 0.1, 0.98), pole: d(-0.7, -0.6, -0.2), swing: 0.015, lift: 0.01 },
      block: { at: d(0.12, -0.25, 0.25), dir: d(0.97, 0.22, 0.1), pole: d(-0.8, -0.4, 0.1), swing: 0, lift: 0 },
      tired: { at: d(-0.02, -0.58, 0.08), dir: d(0.1, 0.25, 0.96), pole: d(-0.6, -0.4, -0.6), swing: 0.02, lift: 0.005 },
    },
    // la biblioteca no trae golpes de lanza: estocada y barrido propios
    // (el clip pone las piernas y el tronco; los brazos, estas posturas)
    attack: {
      layer: 0.35,
      moves: {
        thrust: {
          wind: { at: d(-0.1, -0.26, 0.02), dir: d(0.04, 0.2, 0.98), pole: d(-0.7, -0.5, -0.4) },   // por fuera del tronco (Corredora incluida)
          act: { at: d(-0.08, -0.28, 0.36), dir: d(0.06, 0.2, 0.98), pole: d(-0.8, -0.5, 0.1) },
        },
        thrust2: {
          wind: { at: d(-0.1, -0.18, 0.03), dir: d(0.04, 0.3, 0.95), pole: d(-0.7, -0.5, -0.4) },   // regatón lejos del muslo y asta por fuera del tronco
          act: { at: d(-0.08, -0.26, 0.37), dir: d(0.06, 0.22, 0.97), pole: d(-0.8, -0.5, 0.1) },
          rec: { at: d(-0.06, -0.3, 0.2), dir: d(0.12, 0.2, 0.97), pole: d(-0.7, -0.6, -0.2) },   // el clip sigue agachado
        },
        sweep: {
          wind: { at: d(-0.2, -0.2, 0.14), dir: d(-0.72, -0.15, 0.68), pole: d(-0.7, -0.6, -0.3) },   // punta baja a la derecha
          act: { at: d(0.04, -0.3, 0.34), dir: d(0.7, 0.2, 0.68), pole: d(-0.8, -0.5, 0.2) },
          rec: { at: d(-0.04, -0.28, 0.24), dir: d(0.2, 0.25, 0.95), pole: d(-0.7, -0.6, -0.2) },
        },
      },
    },
    stow: { bone: 'spine_03', pos: d(0.02, -0.08, -0.25), dir: d(0.42, 0.9, 0.12) },
    draw: { at: d(0.05, -0.1, -0.15), dir: d(0.3, 0.9, -0.2) },                      // de la espalda
  },

  /* Arco: se sujeta con la izquierda por la empuñadura. Explorando: brazo
     bajado y el arco al costado, fuera del cuerpo, inclinado como lo lleva un
     cazador (pala de arriba adelante, la de abajo atrás): así la muñeca no se
     dobla; ni el arco ni la cuerda tocan el tronco ni las piernas.
     Al tensar manda bowPose (src/actor3d.js: IK de los dos brazos). */
  bow: {
    hand: 'l', off: null,
    socket: { tilt: 0.0, roll: 0, along: 0.08, palm: 0.028, kind: 'bow' },
    curl: 0.85, weight: 0.2,
    poses: {
      idle: { at: d(0.12, -0.5, 0.1), dir: d(0.05, -0.65, 0.76), up: d(0.05, 0.76, 0.65), pole: d(0.7, -0.4, -0.6), swing: 0, lift: 0 },
      walk: { at: d(0.13, -0.5, 0.09), dir: d(0.05, -0.65, 0.76), up: d(0.05, 0.76, 0.65), pole: d(0.7, -0.4, -0.6), swing: 0.08, lift: 0.012 },
      run: { at: d(0.12, -0.44, 0.13), dir: d(0.05, -0.5, 0.86), up: d(0.05, 0.86, 0.5), pole: d(0.6, -0.5, -0.6), swing: 0.13, lift: 0.025 },
      ready: { at: d(0.06, -0.2, 0.36), dir: d(-0.1, -0.15, 0.98), up: d(0.5, 0.84, 0.1), pole: d(0.7, -0.5, -0.3), swing: 0.02, lift: 0.01 },
      block: { at: d(0.06, -0.2, 0.36), dir: d(-0.1, -0.15, 0.98), up: d(0.5, 0.84, 0.1), pole: d(0.7, -0.5, -0.3), swing: 0, lift: 0 },
      tired: { at: d(0.11, -0.56, 0.06), dir: d(0.04, -0.75, 0.66), up: d(0.04, 0.66, 0.75), pole: d(0.7, -0.3, -0.6), swing: 0.05, lift: 0.005 },
    },
    attack: { layer: 0 },
    stow: { bone: 'spine_03', pos: d(0.03, -0.08, -0.24), dir: d(0.92, 0.4, 0.0), up: d(-0.4, 0.92, 0) },   // cruzado y plano a la espalda (M6A: algo más bajo y atrás: el tajo a dos manos lo rozaba)
    draw: { at: d(-0.05, -0.05, -0.12), dir: d(0.0, -0.6, 0.8) },                     // del hombro
  },

  /* Preparadas para la M6 (no hay todavía armas de estas familias en el
     juego): dagas (agarre corto), escudos (antebrazo izquierdo) y bastones
     (dos manos separadas, punta abajo al andar). */
  dagger: { base: 'blade1h', socket: { tilt: 0.3, roll: 0, along: 0.085, palm: 0.024 }, weight: 0.1 },
  /* M6A: escudo en el antebrazo izquierdo. `dir` es su −Z (de la cara hacia
     las correas): la cara mira afuera al llevarlo y al frente al cubrirse. */
  shield: {
    hand: 'l', off: null, socket: { tilt: 0, roll: 0, along: 0.06, palm: -0.07, kind: 'shield' }, curl: 1, weight: 0.5,
    poses: {
      idle: { at: d(0.1, -0.45, 0.16), dir: d(-1, 0, 0), up: d(0, 1, 0.2), pole: d(0.8, -0.4, -0.4), swing: 0, lift: 0 },
      walk: { at: d(0.1, -0.45, 0.16), dir: d(-1, 0, 0), up: d(0, 1, 0.2), pole: d(0.8, -0.4, -0.4), swing: 0.04, lift: 0.01 },
      run: { at: d(0.1, -0.4, 0.2), dir: d(-0.9, 0, -0.3), up: d(0, 1, 0.3), pole: d(0.8, -0.4, -0.4), swing: 0.08, lift: 0.02 },
      ready: { at: d(0.17, -0.12, 0.34), dir: d(-0.62, 0, -0.78), up: d(0, 1, 0), pole: d(0.8, -0.5, -0.2), swing: 0.01, lift: 0.005 },
      block: { at: d(-0.12, -0.1, 0.36), dir: d(-0.15, -0.1, -0.98), up: d(0, 1, 0), pole: d(0.8, -0.5, 0), swing: 0, lift: 0 },
      tired: { at: d(0.1, -0.52, 0.1), dir: d(-1, 0, 0), up: d(0, 1, 0.3), pole: d(0.8, -0.3, -0.4), swing: 0.03, lift: 0.005 },
    },
    attack: { layer: 0.6 }, stow: { bone: 'spine_03', pos: d(0, 0.02, -0.27), dir: d(0, 0, 1), up: d(0, 1, 0) },   // a la espalda, la cara afuera
  },
  staff: { base: 'polearm', off: { at: 0.55 }, weight: 0.35 },
};

/* Armas que existen hoy (y modelos del paquete para cuando se usen). */
/* M7A: los mandobles van a dos manos también explorando (la izquierda junto
   al pomo): bajos, cruzando hacia la izquierda para que el pomo no toque el
   tronco ni el muslo. */
const MANDOBLE_POSES = {
  idle: { at: d(0.1, -0.48, 0.26), dir: d(0.45, -0.3, 0.84) },
  walk: { at: d(0.14, -0.43, 0.38), dir: d(0.45, -0.28, 0.85) },
  run: { at: d(0.15, -0.37, 0.38), dir: d(0.5, -0.05, 0.86) },
  ready: { at: d(0.14, -0.3, 0.45) },
  tired: { at: d(0.03, -0.52, 0.22) },
};

export const WEAPON_GRIPS = {
  machete: { family: 'blade1h', len: 0.55, balance: 0.3 },
  // hojas del diseñador (src/designs/espadas.js)
  espada_chapa: { family: 'blade1h', len: 0.62, balance: 0.28 },
  espada_machete_area: { family: 'blade1h', len: 0.6, balance: 0.3 },
  espada_aguijon: { family: 'blade1h', len: 0.66, balance: 0.27, socket: { tilt: 0.44 } },
  espada_brann: { family: 'blade1h', len: 0.86, balance: 0.24, weight: 0.4, socket: { tilt: 0.42 } },
  espada_cruel: { family: 'blade1h', len: 0.9, balance: 0.24, weight: 0.4, socket: { tilt: 0.42 } },
  // diseños de gearstats con modelo de weapons.glb (se llevan en la mano del machete)
  daga_corredor: { family: 'dagger', len: 0.48, balance: 0.35 },
  hacha_area: { family: 'heavy1h', len: 0.72, balance: 0.78, weight: 0.55 },
  martillo_forja: { family: 'heavy1h', len: 0.8, balance: 0.8, weight: 0.7 },
  hacha_doble: { family: 'heavy2h', len: 1.05, balance: 0.8 },
  spear: { family: 'polearm', len: 2.1, balance: 0.35 },
  bow: { family: 'bow', len: 1.12 },
  // M6A: arsenal procedural (src/designs/arsenal.js; familias de data/items.js)
  daga_hueso: { family: 'dagger', len: 0.4, balance: 0.35 },
  cuchillo_monte: { family: 'dagger', len: 0.41, balance: 0.35 },
  cuchillo_curvo: { family: 'dagger', len: 0.43, balance: 0.35 },
  colmillo_umbral: { family: 'dagger', len: 0.46, balance: 0.35 },
  machete_desbroce: { family: 'blade1h', len: 0.73, balance: 0.33 },
  espada_bronce: { family: 'blade1h', len: 0.7, balance: 0.3 },
  espada_peregrino: { family: 'blade1h', len: 0.9, balance: 0.25, weight: 0.38, socket: { tilt: 0.42 } },
  aguja_alba: { family: 'blade1h', len: 0.9, balance: 0.25, weight: 0.34, socket: { tilt: 0.42 } },
  la_paciente: { family: 'blade1h', len: 0.94, balance: 0.25, weight: 0.38, socket: { tilt: 0.42 } },
  // espadas a dos manos: la otra mano va en el mango, hacia el pomo
  // mandobles: empuñadura larga (la izquierda junto al pomo); en guardia y
  // agotado, las manos más adelantadas para que el pomo no toque el tronco;
  // al andar y correr, 4 cm más adelante para no rozar el muslo (cuerpo femenino, 6C)
  mandoble_ruinas: { family: 'heavy2h', len: 1.45, balance: 0.4, off: { at: -0.2 }, poses: MANDOBLE_POSES },
  eco_laberinto: { family: 'heavy2h', len: 1.5, balance: 0.4, off: { at: -0.2 }, poses: MANDOBLE_POSES },
  hachuela: { family: 'heavy1h', len: 0.57, balance: 0.75, weight: 0.45 },
  hacha_barbada: { family: 'heavy2h', len: 1.0, balance: 0.8 },
  maza_clavos: { family: 'heavy1h', len: 0.7, balance: 0.78, weight: 0.6 },
  maza_rebordes: { family: 'heavy1h', len: 0.75, balance: 0.8, weight: 0.65 },
  quiebramuros: { family: 'heavy1h', len: 0.82, balance: 0.82, weight: 0.75 },
  martillo_asedio: { family: 'heavy2h', len: 1.3, balance: 0.75 },
  baston_viajero: { family: 'staff', len: 1.27, balance: 0.5 },
  tuberia: { family: 'heavy1h', len: 0.7, balance: 0.7, weight: 0.5 },
  garrote: { family: 'heavy1h', len: 0.66, balance: 0.75, weight: 0.45 },
  escudo_tablas: { family: 'shield' }, rodela_cuero: { family: 'shield' }, escudo_cometa: { family: 'shield' }, muro_ultima_puerta: { family: 'shield' },
  // M6B-2: ampliación del arsenal (largo total = hoja o cabeza + mango, src/designs/arsenal.js)
  estilete: { family: 'dagger', len: 0.48, balance: 0.32 },
  daga_ritual: { family: 'dagger', len: 0.44, balance: 0.35 },
  alfanje: { family: 'blade1h', len: 0.8, balance: 0.38 },
  espada_dentada: { family: 'blade1h', len: 0.72, balance: 0.3 },
  espada_bastarda: { family: 'blade1h', len: 1.05, balance: 0.27, weight: 0.42, socket: { tilt: 0.42 } },
  filo_custodio: { family: 'blade1h', len: 0.95, balance: 0.25, weight: 0.38, socket: { tilt: 0.42 } },
  montante_hierro: { family: 'heavy2h', len: 1.36, balance: 0.4, off: { at: -0.2 }, poses: MANDOBLE_POSES },
  hacha_hueso: { family: 'heavy1h', len: 0.62, balance: 0.75, weight: 0.45 },
  hacha_verdugo: { family: 'heavy2h', len: 1.0, balance: 0.82 },
  lucero_alba: { family: 'heavy1h', len: 0.76, balance: 0.82, weight: 0.65 },
  maza_hueso: { family: 'heavy1h', len: 0.7, balance: 0.76, weight: 0.5 },
  martillo_guerra: { family: 'heavy1h', len: 0.8, balance: 0.8, weight: 0.65 },
  baston_herrado: { family: 'staff', len: 1.31, balance: 0.5 },
  baston_aprendiz: { family: 'staff', len: 1.33, balance: 0.5 },
  vara_cristal: { family: 'staff', len: 1.34, balance: 0.5 },
  baculo_brasas: { family: 'staff', len: 1.35, balance: 0.5 },
  pata_cabra: { family: 'heavy1h', len: 0.7, balance: 0.65, weight: 0.5 },
  escudo_hueso: { family: 'shield' }, paves_ruinas: { family: 'shield' }, egida_custodio: { family: 'shield' }, egida_pleamar: { family: 'shield' },
  // modelos del paquete (models/weapons.glb), aún no se empuñan en el juego
  Axe_Small: { family: 'heavy1h', len: 0.72, balance: 0.75 },
  Axe: { family: 'heavy1h', len: 0.95, balance: 0.78, weight: 0.75 },
  Axe_Double: { family: 'heavy2h', len: 1.05, balance: 0.8 },
  Hammer_Small: { family: 'heavy1h', len: 0.8, balance: 0.8 },
  Hammer_Double: { family: 'heavy2h', len: 0.95, balance: 0.82 },
  Dagger: { family: 'dagger', len: 0.42, balance: 0.35 },
  Dagger_2: { family: 'dagger', len: 0.48, balance: 0.35 },
  Shield_Round: { family: 'shield' }, Shield_Heater: { family: 'shield' },
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) out[k] = isObj(v) && isObj(a[k]) ? merge(a[k], v) : v;
  return out;
}
const cache = new Map();
/** Configuración completa de un arma (familia + herencia + ajustes propios). */
export function gripFor(id) {
  if (cache.has(id)) return cache.get(id);
  const w = WEAPON_GRIPS[id] || { family: GRIP_FAMILIES[id] ? id : 'blade1h' };
  let fam = GRIP_FAMILIES[w.family] || GRIP_FAMILIES.blade1h;
  if (fam.base) fam = merge(GRIP_FAMILIES[fam.base], fam);
  const { family, ...own } = w;
  const g = merge(fam, own);
  g.id = id; g.family = family;
  cache.set(id, g);
  return g;
}
/** Para la herramienta de calibración: olvida lo calculado tras editar los datos. */
export function clearGripCache() { cache.clear(); }

/** Comprueba la coherencia de los datos (familias, estados y vectores). */
export function validateGrips() {
  const errs = [], STATES = ['idle', 'walk', 'run', 'ready', 'block', 'tired'];
  for (const id of Object.keys(WEAPON_GRIPS)) {
    const g = gripFor(id);
    if (!['r', 'l'].includes(g.hand)) errs.push(`${id}: mano`);
    for (const s of STATES) {
      const P = g.poses?.[s];
      if (!P) { errs.push(`${id}: falta la postura ${s}`); continue; }
      for (const k of ['at', 'dir', 'pole']) if (!Array.isArray(P[k]) || P[k].length !== 3 || P[k].some((x) => !Number.isFinite(x))) errs.push(`${id}.${s}.${k}`);
      const reach = Math.hypot(...P.at);
      if (reach > 0.6) errs.push(`${id}.${s}: el agarre queda a ${reach.toFixed(2)} m del hombro (el brazo con la mano llega a ~0,6)`);
    }
  }
  return errs;
}
