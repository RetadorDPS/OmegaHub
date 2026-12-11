/* =============================================================
   Maze Runner — Recetas (M6B-2, bloque IV §24–34)

   Un solo catálogo para todo lo que se fabrica, se combina o se forja.
   src/crafting.js lo aplica sobre el inventario de siempre (p.mats,
   p.inv, p.ammo, p.arrows y los ejemplares de equipo de src/inventory.js):
   no hay un inventario paralelo.

   Campos de una receta:
     id        identificador estable (se guarda en las operaciones hechas)
     name      nombre en pantalla · icon · desc
     cat       'municion' | 'consumible' | 'herramienta' | 'luz' | 'arma' | 'armadura' | 'componente'
     out       resultado:
                 { k:'arrows', id, n }      flechas (flecha_comun va a p.arrows)
                 { k:'item', id, n }        objeto de la mochila (p.inv)
                 { k:'inst', def, rar }     una pieza de equipo (ejemplar nuevo)
                 { k:'light', id }          una fuente de luz (src/data/lights.js)
                 { k:'mat', id, n }         un material o componente
     mats      materiales que gasta { id: cantidad } (p.mats)
     items     objetos de la mochila que gasta { tipo: cantidad } (p.inv)
     ammo      flechas que gasta { id: cantidad } (combinaciones)
     coins     monedas (la forja de Brann cobra la mano de obra)
     station   'portatil' (en cualquier sitio) | 'banco' (junto a una hoguera o
               refugio) | 'forja' (la forja de Brann o un yunque del Laberinto)
     level     nivel del corredor necesario
     time      segundos de trabajo (se ven en la barra; 0 = al momento)
     unlock    condición para que aparezca:
                 null              siempre
                 { found:'mat' }   cuando has tenido alguna vez ese material
                 { stage:n }       tras n guardianes (src/legacy.js)
                 { flag:'id' }     un descubrimiento (game.progress)
     limit     { max:n } cuántas veces se puede hacer (luces y mejoras únicas)
     only      dificultad exclusiva (nunca viaja a otras partidas)

   Cantidades pensadas para no convertir la aventura en recolección:
   lo común cuesta 1–3 unidades; lo raro (lumita, savia, ámbar, vestigios)
   se reserva para lo mejor, y sólo aparece en regiones nuevas, guaridas,
   guardianes y lugares secretos (§34).
   ============================================================= */

export const STATIONS = {
  portatil: { name: 'Sobre la marcha', icon: '🎒', desc: 'Lo que se hace con las manos y una navaja, en cualquier sitio tranquilo.' },
  banco: { name: 'Banco de hoguera', icon: '🔥', desc: 'Junto a una hoguera o un refugio de corredores: calor, luz y una piedra plana.' },
  forja: { name: 'Forja', icon: '⚒', desc: 'La forja de Brann en el Área o un yunque antiguo del Laberinto: metal, temple y reparaciones.' },
};
export const STATION_ORDER = ['portatil', 'banco', 'forja'];

const R = (o) => ({ unlock: null, level: 1, time: 0, coins: 0, items: null, ammo: null, limit: null, only: null, ...o });

export const RECIPES = [
  // ---------------------------------------------------------------- munición
  R({ id: 'r_flechas', name: 'Flechas ×5', icon: '➶', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_comun', n: 5 }, mats: { madera: 1, chatarra: 1 },
      desc: 'Astiles de rama y puntas de chapa. Lo de siempre.' }),
  R({ id: 'r_flechas_hierro', name: 'Flechas ×5 (hierro)', icon: '➶', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_comun', n: 5 }, mats: { junco: 2, hierro: 1 },
      desc: 'Juncos rectos del pantano y chapa de CRUEL: otra forma de hacer flechas.' }),
  R({ id: 'r_flecha_reforzada', name: 'Flechas reforzadas ×4', icon: '➶', cat: 'municion', station: 'banco', time: 3,
      out: { k: 'arrows', id: 'flecha_reforzada', n: 4 }, mats: { madera: 1, acero: 1, fibra: 1 },
      desc: 'Astil atado con fibra y punta de acero: casi nunca se rompe y empuja más.' }),
  R({ id: 'r_flecha_hueso', name: 'Flechas de hueso ×4', icon: '🦴', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_hueso', n: 4 }, mats: { hueso: 1, madera: 1, fibra: 1 },
      desc: 'Puntas de hueso con muescas: atraviesan la piel blanda.' }),
  // combinaciones (§31): flecha + componente
  R({ id: 'c_flecha_luminosa', name: 'Flechas luminosas ×3', icon: '✳', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_luminosa', n: 3 }, ammo: { flecha_comun: 3 }, mats: { cristal: 1 },
      desc: 'Flecha + cristal de cueva: al clavarse, alumbra el sitio un buen rato. Para ver antes de entrar.' }),
  R({ id: 'c_flecha_bengala', name: 'Flechas luminosas ×4 (bengala)', icon: '✳', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_luminosa', n: 4 }, ammo: { flecha_comun: 4 }, items: { flare: 1 },
      desc: 'Flecha + una bengala partida en cuatro: luz lejana sin gastar cristales.' }),
  R({ id: 'c_flecha_incendiaria', name: 'Flechas incendiarias ×3', icon: '🔥', cat: 'municion', station: 'banco', time: 3,
      out: { k: 'arrows', id: 'flecha_incendiaria', n: 3 }, ammo: { flecha_comun: 3 }, mats: { resina: 1, fibra: 1 },
      desc: 'Flecha + trapo con resina, encendido en la hoguera: arde al impactar.' }),
  R({ id: 'c_flecha_aguijon', name: 'Flechas de aguijón ×3', icon: '🦂', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_aguijon', n: 3 }, ammo: { flecha_comun: 3 }, mats: { aguijon: 1 },
      desc: 'Flecha + aguijón con su veneno: lo que toca se frena.' }),
  R({ id: 'c_flecha_veneno', name: 'Flechas de veneno ×4', icon: '🧪', cat: 'municion', station: 'portatil', time: 2,
      out: { k: 'arrows', id: 'flecha_aguijon', n: 4 }, ammo: { flecha_comun: 4 }, mats: { veneno: 1 },
      desc: 'Flecha + glándula de serpiente: el veneno frena lo que toca (cuatro puntas por glándula).' }),
  R({ id: 'c_flecha_silbadora', name: 'Flechas silbadoras ×2', icon: '🎐', cat: 'municion', station: 'banco', time: 3,
      out: { k: 'arrows', id: 'flecha_silbadora', n: 2 }, ammo: { flecha_comun: 2 }, mats: { engranaje: 1 },
      desc: 'Flecha + rueda de mecanismo con ranuras: silba al volar y atrae a las criaturas lejos de ti.' }),

  // ---------------------------------------------------------------- consumibles y herramientas
  R({ id: 'r_botiquin', name: 'Botiquín', icon: '❤', cat: 'consumible', station: 'portatil', time: 3,
      out: { k: 'item', id: 'medkit', n: 1 }, mats: { hierba: 2, fibra: 1 },
      desc: 'Hierbas machacadas y vendas de fibra: +40 de vida.' }),
  R({ id: 'r_botiquin_hongo', name: 'Botiquín (hongos)', icon: '❤', cat: 'consumible', station: 'banco', time: 3,
      out: { k: 'item', id: 'medkit', n: 1 }, mats: { hongo: 2, cuero: 1 },
      desc: 'Hongos del pantano hervidos y una tira de cuero limpio.' }),
  R({ id: 'r_botiquin_seda', name: 'Botiquín (seda)', icon: '❤', cat: 'consumible', station: 'portatil', time: 3,
      out: { k: 'item', id: 'medkit', n: 1 }, mats: { seda: 1, hierba: 1 },
      desc: 'Vendas de seda de araña: cierran la herida con una sola hierba.' }),
  R({ id: 'r_racion', name: 'Ración', icon: '🍖', cat: 'consumible', station: 'banco', time: 2,
      out: { k: 'item', id: 'food', n: 1 }, mats: { raiz: 2 },
      desc: 'Raíces asadas en la hoguera. Saben a tierra, pero llenan.' }),
  R({ id: 'r_bateria', name: 'Batería', icon: '🔋', cat: 'consumible', station: 'banco', time: 4,
      out: { k: 'item', id: 'battery', n: 1 }, mats: { cristal: 1, circuito: 1 },
      desc: 'Un cristal de cueva cableado a un circuito de escarabajo: +55 de linterna.' }),
  R({ id: 'r_bengala', name: 'Bengala', icon: '🎇', cat: 'consumible', station: 'portatil', time: 2,
      out: { k: 'item', id: 'flare', n: 1 }, mats: { resina: 1, fibra: 1 },
      desc: 'Resina prensada en un canuto de fibra: arde roja y espanta.' }),
  R({ id: 'r_antorcha', name: 'Antorcha', icon: '🔥', cat: 'luz', station: 'portatil', time: 2,
      out: { k: 'item', id: 'antorcha', n: 1 }, mats: { madera: 1, resina: 1 },
      desc: 'Se clava en el suelo y alumbra cuatro minutos. Las criaturas sensibles no se acercan a su fuego.' }),
  R({ id: 'r_afilador', name: 'Piedra de afilar', icon: '🪨', cat: 'herramienta', station: 'portatil', time: 2,
      out: { k: 'item', id: 'kit_afilar', n: 1 }, mats: { piedra: 2 },
      desc: 'Repara un 35 % del arma que llevas sin volver a la forja.' }),
  R({ id: 'r_remiendos', name: 'Kit de remiendos', icon: '🧵', cat: 'herramienta', station: 'portatil', time: 2,
      out: { k: 'item', id: 'kit_remiendo', n: 1 }, mats: { cuero: 1, fibra: 2 },
      desc: 'Repara un 30 % de toda la armadura puesta, en cualquier sitio.' }),
  R({ id: 'r_remiendos_seda', name: 'Kit de remiendos (seda)', icon: '🧵', cat: 'herramienta', station: 'portatil', time: 2,
      out: { k: 'item', id: 'kit_remiendo', n: 1 }, mats: { seda: 2 },
      desc: 'Hilo de seda de araña: repara un 30 % de toda la armadura puesta.' }),
  R({ id: 'r_cepo', name: 'Cepo', icon: '⛓', cat: 'herramienta', station: 'banco', time: 4,
      out: { k: 'item', id: 'cepo', n: 1 }, mats: { chatarra: 2, engranaje: 1 },
      desc: 'Una trampa de dientes que dejas en el suelo: atrapa y hiere a lo primero que la pisa.' }),
  R({ id: 'r_cepo_hueso', name: 'Cepo de hueso', icon: '⛓', cat: 'herramienta', station: 'banco', time: 4,
      out: { k: 'item', id: 'cepo', n: 1 }, mats: { hueso: 2, fibra: 2 },
      desc: 'Hueso tallado y fibra tensada: menos fiable que el de hierro, pero sale del bosque.' }),

  // ---------------------------------------------------------------- luces (§33)
  R({ id: 'l_farol_reforzado', name: 'Farol reforzado', icon: '🏮', cat: 'luz', station: 'forja', time: 6, level: 2,
      out: { k: 'light', id: 'farol_reforzado' }, mats: { hierro: 2, cristal: 1, circuito: 1 }, coins: 10, limit: { max: 1 },
      desc: 'Más alcance (12 m), menos parpadeo y gasta un poco menos.' }),
  R({ id: 'l_cristal', name: 'Cristal luminoso', icon: '💠', cat: 'luz', station: 'banco', time: 6, level: 4,
      out: { k: 'light', id: 'cristal' }, mats: { cristal: 3, lumita: 1 }, limit: { max: 1 }, unlock: { found: 'lumita' },
      desc: 'Un farol de cintura que no gasta nada: luz fría y corta (7 m), para siempre.' }),
  R({ id: 'u_lente', name: 'Lente de cristal (linterna)', icon: '🔦', cat: 'componente', station: 'banco', time: 4,
      out: { k: 'upgrade', id: 'lens' }, mats: { cristal: 2, fibra: 1 }, limit: { max: 2 },
      desc: 'Linterna: +15 % de alcance y de intensidad por lente (hasta 2).' }),
  R({ id: 'u_pila', name: 'Celda de ámbar (linterna)', icon: '🔶', cat: 'componente', station: 'banco', time: 4, level: 3,
      out: { k: 'upgrade', id: 'cell' }, mats: { ambar: 1, circuito: 2 }, limit: { max: 2 }, unlock: { found: 'ambar' },
      desc: 'Linterna y farol: gastan un 20 % menos por celda (hasta 2).' }),

  // ---------------------------------------------------------------- componentes de mejora
  R({ id: 'k_placa', name: 'Placa templada', icon: '🛡', cat: 'componente', station: 'forja', time: 4,
      out: { k: 'mat', id: 'placa', n: 1 }, mats: { acero: 1, mineral: 2 },
      desc: 'Componente para mejorar armaduras en la forja.' }),
  R({ id: 'k_filo', name: 'Filo de lumita', icon: '🔷', cat: 'componente', station: 'forja', time: 4,
      out: { k: 'mat', id: 'filo', n: 1 }, mats: { lumita: 1, hierro: 2 }, unlock: { found: 'lumita' },
      desc: 'Componente para mejorar armas en la forja (niveles altos).' }),
  R({ id: 'k_hierro', name: 'Hierro fundido ×2', icon: '🔩', cat: 'componente', station: 'forja', time: 3,
      out: { k: 'mat', id: 'hierro', n: 2 }, mats: { mineral: 3 },
      desc: 'Mineral de las cavernas fundido en lingotes de hierro.' }),

  // ---------------------------------------------------------------- armas y armaduras (forja)
  R({ id: 'f_hacha_hueso', name: 'Hacha de hueso', icon: '🪓', cat: 'arma', station: 'forja', time: 6,
      out: { k: 'inst', def: 'hacha_hueso', rar: 'comun' }, mats: { hueso: 3, madera: 1, fibra: 1 }, coins: 6,
      desc: 'Una quijada afilada en un mango de fresno.' }),
  R({ id: 'f_maza_hueso', name: 'Maza de hueso', icon: '🦴', cat: 'arma', station: 'forja', time: 6,
      out: { k: 'inst', def: 'maza_hueso', rar: 'comun' }, mats: { hueso: 4, cuero: 1 }, coins: 6,
      desc: 'Un fémur enorme con tiras de cuero en la empuñadura.' }),
  R({ id: 'f_alfanje', name: 'Alfanje', icon: '🗡', cat: 'arma', station: 'forja', time: 8, level: 3,
      out: { k: 'inst', def: 'alfanje', rar: 'poco_comun' }, mats: { hierro: 4, cuero: 1 }, coins: 18,
      desc: 'Hoja curva y ancha, rápida en los barridos.' }),
  R({ id: 'f_lucero', name: 'Lucero del alba', icon: '✴', cat: 'arma', station: 'forja', time: 8, level: 4,
      out: { k: 'inst', def: 'lucero_alba', rar: 'poco_comun' }, mats: { hierro: 4, chatarra: 3, madera: 1 }, coins: 22,
      desc: 'Una bola de púas en un mango corto. Abre corazas.' }),
  R({ id: 'f_bastarda', name: 'Espada bastarda', icon: '⚔', cat: 'arma', station: 'forja', time: 10, level: 6,
      out: { k: 'inst', def: 'espada_bastarda', rar: 'poco_comun' }, mats: { acero: 3, hierro: 3, cuero: 1 }, coins: 35,
      desc: 'Larga para una mano, corta para dos: Brann la equilibra a tu brazo.' }),
  R({ id: 'f_martillo_guerra', name: 'Martillo de guerra', icon: '🔨', cat: 'arma', station: 'forja', time: 10, level: 6,
      out: { k: 'inst', def: 'martillo_guerra', rar: 'poco_comun' }, mats: { acero: 3, mineral: 3, madera: 1 }, coins: 35,
      desc: 'Cabeza de acero macizo. Lento y demoledor.' }),
  R({ id: 'f_lanza_cazador', name: 'Lanza de cazador', icon: '🔱', cat: 'arma', station: 'banco', time: 8, level: 2,
      out: { k: 'inst', def: 'lanza_cazador', rar: 'comun' }, mats: { madera: 2, hueso: 1, fibra: 2 },
      desc: 'Un asta de fresno con punta de hueso atada con fibra: alcance para mantener a raya a las bestias.' }),
  R({ id: 'f_escudo_hueso', name: 'Escudo de hueso', icon: '🛡', cat: 'arma', station: 'forja', time: 8, level: 2,
      out: { k: 'inst', def: 'escudo_hueso', rar: 'comun' }, mats: { hueso: 4, cuero: 2, madera: 1 }, coins: 8,
      desc: 'Un caparazón de bestia montado sobre listones.' }),
  // conjuntos: cazador (cuero y hueso, banco) y guerrero de acero (forja)
  ...['casco', 'peto', 'guantes', 'pantalon', 'botas'].flatMap((s, i) => [
    R({ id: `f_${s}_cazador`, name: `${['Capucha', 'Jubón', 'Guantes', 'Calzas', 'Botas'][i]} de cazador`, icon: ['⛑', '🦺', '🧤', '👖', '🥾'][i], cat: 'armadura', station: 'banco', time: 6, level: 2,
        out: { k: 'inst', def: `${s}_cazador`, rar: 'comun' }, mats: { cuero: [2, 3, 1, 2, 2][i], hueso: [1, 1, 0, 1, 1][i] || 0, fibra: 1 },
        desc: 'Cuero curtido y hueso cosido: ligero y silencioso.' }),
    R({ id: `f_${s}_guerrero`, name: `${['Yelmo', 'Coraza', 'Guanteletes', 'Grebas', 'Escarpes'][i]} de guerrero`, icon: ['⛑', '🛡', '🧤', '👖', '🥾'][i], cat: 'armadura', station: 'forja', time: 10, level: 5,
        out: { k: 'inst', def: `${s}_guerrero`, rar: 'poco_comun' }, mats: { acero: [2, 3, 1, 2, 1][i], hierro: [2, 3, 1, 2, 2][i], cuero: 1 }, coins: [16, 24, 10, 16, 12][i],
        desc: 'Acero de las armerías de la fortaleza, reforzado en la forja.' }),
  ]),
];

/** Receta por id. */
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

/* ---------------------------------------------------------------- materiales nuevos (§25)
   Los de siempre están en src/explore.js (MATS) y los del exterior en
   src/data/exploration.js (RESOURCES). Aquí, los que añade la fabricación. */
export const CRAFT_MATS = {
  hueso: { name: 'Hueso', icon: '🦴', desc: 'De las bestias abatidas y de sus guaridas: puntas de flecha, armas y cepos.' },
  // M6C (E2): botín con uso de las especies nuevas
  seda: { name: 'Seda de araña', icon: '🕸', desc: 'De las arañas tejedoras y de sus telares: vendas que no se pudren y remiendos que aguantan.' },
  veneno: { name: 'Glándula de veneno', icon: '🧪', desc: 'De las serpientes de ciénaga: puntas de flecha que frenan lo que tocan.' },
  placa: { name: 'Placa templada', icon: '🛡', desc: 'Componente forjado: mejora armaduras.', component: true },
  filo: { name: 'Filo de lumita', icon: '🔷', desc: 'Componente forjado: mejora armas en niveles altos.', component: true },
};

/* ---------------------------------------------------------------- mejoras (§29)
   Niveles +1…+máx según la rareza. Cada nivel suma poco y los topes de
   src/gearcalc.js (daño ≤ ×2, protección ≤ 70 %) siguen mandando. */
export const UPGRADE = {
  max: { comun: 1, poco_comun: 2, raro: 3, epico: 4, legendario: 5, mitico: 5 },
  per: { dmg: 0.06, red: 0.06, dur: 0.1 },
  /** coste del nivel n (1…5): materiales y monedas. */
  cost(kind, n) {
    if (kind === 'weapon') return { mats: n <= 2 ? { hierro: 1 + n, chatarra: n } : n <= 4 ? { acero: n - 1, hierro: 2, vestigio: n - 2 } : { filo: 1, vestigio: 3 }, coins: 8 * n * n };
    return { mats: n <= 2 ? { cuero: 1 + n, hierro: n } : n <= 4 ? { placa: n - 2, acero: n - 2, vestigio: n - 2 } : { placa: 2, vestigio: 3 }, coins: 8 * n * n };
  },
};

/* ---------------------------------------------------------------- fusión (§30)
   Dos ejemplares de la MISMA pieza y la MISMA rareza → uno de la rareza
   siguiente. Se queda la mejora más alta (recortada al máximo de la nueva
   rareza) y la durabilidad llena. Nunca por encima del techo de la
   dificultad ni de épico (lo legendario no se fabrica: se encuentra). */
export const FUSION = {
  maxResult: 'epico',
  cost: { poco_comun: { mats: { hierro: 2 }, coins: 10 }, raro: { mats: { acero: 1, hierro: 2 }, coins: 25 }, epico: { mats: { vestigio: 2, acero: 2 }, coins: 60 } },
};

/* ---------------------------------------------------------------- reparación (§28)
   Coste por pieza: desgaste × (nivel + rareza). Material según la pieza
   (metal → hierro; cuero/hueso → cuero). Las piezas raras o mejores
   gastan menos durabilidad por golpe (ver inventory.wear). */
export const REPAIR = { coinsPer: 1, matPer: 0.35, rareWear: { raro: 0.85, epico: 0.7, legendario: 0.55, mitico: 0.5 } };
