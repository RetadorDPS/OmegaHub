/* =============================================================
   EXP-01B §7–§8 — Catálogo de refugios y relatos de la Región 3.

   Sólo datos (sin three.js). La capa que los coloca está en
   src/refugios.js; el aspecto, en src/refugios3d.js.

   ESTADOS de un refugio (lo que hace HOY, no promesas):
     · seguro   — las criaturas no entran, recuperas vida despacio y
                  puedes descansar (el mismo descanso de las hogueras).
     · reparar  — está roto: no protege hasta que lo arreglas con
                  materiales de la mochila (se guarda en la partida).
     · expuesto — es un escondite: sólo te cubre si estás agachado
                  dentro; de pie, lo que te persigue entra.

   SERVICIOS: puntos de conexión para la supervivencia de misiones
   futuras. 'ahora' = ya funciona; 'futura' = el refugio lo declara y
   expone el gancho (refugios.services(id)), pero aún no hace nada.
   ============================================================= */

export const SERVICES = {
  noche:    { name: 'Protegerse durante la noche', now: true },
  energia:  { name: 'Recuperar energía', now: true },          // descanso junto al fuego / tumbado (pkgame)
  curar:    { name: 'Curar heridas', now: true },              // vida despacio dentro (expansion.update)
  dormir:   { name: 'Dormir', now: false },
  comer:    { name: 'Comer', now: false },
  beber:    { name: 'Beber', now: false },
  fractura: { name: 'Recuperarse de fracturas', now: false },
  reparar:  { name: 'Reparar equipamiento', now: false },
  guardar:  { name: 'Guardar objetos', now: false },
  animales: { name: 'Cuidar animales heridos', now: false },
};

/** Mobiliario (lo dibuja src/refugios3d.js; `serves` = qué servicio sostiene). */
export const FURNITURE = {
  cama:        { name: 'Cama improvisada', serves: ['dormir', 'fractura'] },
  manta:       { name: 'Mantas', serves: ['dormir', 'noche'] },
  mesa:        { name: 'Mesa', serves: ['reparar', 'comer'] },
  hoguera:     { name: 'Hoguera', serves: ['energia', 'comer'] },
  recipiente:  { name: 'Recipientes', serves: ['beber'] },
  almacen:     { name: 'Arcón para guardar', serves: ['guardar'] },
  puerta:      { name: 'Puerta de tablas', serves: ['noche'] },
  cerradura:   { name: 'Cerradura', serves: ['noche', 'guardar'] },
  provisiones: { name: 'Restos de provisiones', serves: ['comer'] },
  herramientas:{ name: 'Herramientas', serves: ['reparar'] },
  medico:      { name: 'Material médico', serves: ['curar', 'fractura', 'animales'] },
  escombro:    { name: 'Escombro', serves: [] },
};

/**
 * Las siete clases que pide el §7.
 * state: estado con el que aparece. fire: tiene fuego (para el descanso).
 * r: radio de protección. repair: materiales para dejarlo seguro.
 */
export const REFUGE_TYPES = {
  escondite: {
    name: 'Escondite improvisado', icon: '⌂', state: 'expuesto', fire: false, r: 2.6,
    furn: ['manta', 'recipiente', 'provisiones'],
    text: 'Un hueco tapado con tablas y una manta. Agachado aquí dentro, desde el pasillo no se te ve.',
  },
  protegida: {
    name: 'Habitación protegida', icon: '⌂', state: 'seguro', fire: false, r: 3.6,
    furn: ['cama', 'manta', 'mesa', 'puerta', 'cerradura', 'almacen', 'recipiente'],
    text: 'Una estancia con puerta de tablas y cerrojo por dentro. Alguien la preparó para pasar muchas noches.',
  },
  campamento: {
    name: 'Campamento antiguo', icon: '⌂', state: 'reparar', fire: true, r: 4.5,
    furn: ['hoguera', 'cama', 'recipiente', 'herramientas', 'provisiones', 'escombro'],
    repair: { madera: 3, fibra: 2 },
    text: 'Un campamento de una expedición antigua. La barricada está en el suelo; levantada otra vez, aguantaría.',
  },
  derruido: {
    name: 'Refugio derruido', icon: '⌂', state: 'reparar', fire: false, r: 3.8,
    furn: ['cama', 'mesa', 'escombro', 'herramientas'],
    repair: { piedra: 3, madera: 2 },
    text: 'Medio techo caído y un muro abierto. Con piedra y unas tablas se podría cerrar.',
  },
  seguro: {
    name: 'Refugio seguro', icon: '⌂', state: 'seguro', fire: true, r: 5,
    furn: ['hoguera', 'cama', 'manta', 'recipiente', 'almacen', 'medico', 'puerta'],
    text: 'Un refugio bien hecho: fuego, mantas secas, vendas y agua. Las criaturas no se acercan a este sitio.',
  },
  cabana: {
    name: 'Cabaña de habitantes', icon: '⌂', state: 'seguro', fire: true, r: 4.5,
    furn: ['hoguera', 'cama', 'mesa', 'almacen', 'herramientas', 'recipiente', 'puerta'],
    text: 'Una cabaña de piedra y tablas. Quien vivía aquí no estaba de paso: hay herramientas colgadas y una cama hecha.',
  },
  entremuros: {
    name: 'Refugio entre paredes', icon: '⌂', state: 'seguro', fire: false, r: 3,
    furn: ['cama', 'manta', 'provisiones', 'medico', 'cerradura'],
    text: 'Un cuarto dentro del muro. Desde fuera no hay nada que ver; desde dentro se oye todo.',
  },
};

/** Qué servicios declara un tipo (de su mobiliario). */
export function servicesOf(type) {
  const T = REFUGE_TYPES[type]; if (!T) return [];
  const out = new Set(['noche', 'curar', 'energia']);
  for (const f of T.furn) for (const s of FURNITURE[f]?.serves || []) out.add(s);
  return [...out].filter((s) => SERVICES[s]);
}

/* =============================================================
   §8 — LA VIGILIA. Una expedición antigua bajó al Bosque Hundido,
   encontró algo y volvió para impedir que subiera: pintó el Sello en
   cada paso hacia abajo, cambió las flechas de los cruces y montó
   guardias en los refugios. No se explica qué era. Cada pieza deja
   una pregunta.
   ============================================================= */

/** Cartas y documentos (uno en algunos refugios; se leen en orden de colocación). */
export const DOCUMENTS = [
  '«Turno de guardia, noche 1. Nadie sube por la bajada. Esa es la única orden.» — Vigilia, puesto 3',
  '«Hemos cambiado las flechas de los cruces. Si encuentras esto: no las sigas. Y no las corrijas.»',
  '«Marta bajó hasta los árboles. Dice que allí abajo es de día. No puede ser de día debajo de la piedra.»',
  '«Las raíces han movido el sello del segundo pozo. Las raíces no mueven piedras.»',
  '«Provisiones: 4 odres, 2 vendas, sal.» Hay una línea tachada: «cuerda». Al margen: «ya no hace falta».',
  '«Si oyes el raspado, quédate quieto. Él no busca. Él guarda. Hasta que deja de guardar.»',
  '«Pintad el sello en cada paso hacia abajo. Que lo vean antes de verlo.»',
  '«Esta noche algo ha subido por la bajada. Lo oímos detrás del muro hasta el amanecer. Por la mañana, el sello estaba del revés.»',
  '«Éramos catorce. Somos once. No ha muerto nadie: tres se han quedado abajo porque han querido.»',
  '«Alguien ha vuelto a poner flechas buenas en el cruce grande. Nosotros no fuimos.»',
  '«La puerta de abajo no se abre desde arriba. Entonces, ¿quién la abrió?»',
  '«El refugio con la manta azul es seguro. Los demás, depende de quién llegue antes.»',
];

/** El Sello: un círculo con una raya que baja y un travesaño. Más hondo cuanto más cerca de la bajada. */
export const SELLO = {
  glyph: '⊖',
  lejos: [
    'Un círculo pintado en el muro, con una raya que baja hasta un travesaño. La pintura es vieja.',
    'El mismo signo de antes: círculo, raya hacia abajo, travesaño. Alguien lo pintó deprisa.',
  ],
  medio: [
    'Otra vez el signo. Aquí lo han repasado muchas veces, con manos distintas.',
    'El signo, y debajo una raya por cada día. Se paran en el diecinueve.',
  ],
  cerca: [
    'El signo está tallado, no pintado, tan hondo que cabe un dedo. Querían que durase.',
    'Dos signos: uno del revés, antiguo, y otro derecho pintado encima. El de encima es más reciente.',
    'El signo, grabado con algo que no es un cincel. Las estrías van de abajo arriba.',
  ],
};

/**
 * Carteles de los cruces. Los VERDADEROS apuntan por el camino más corto
 * a lo que anuncian; los FALSOS los cambió la Vigilia. Hay una pista
 * coherente (no se explica en ningún sitio): en los falsos, la flecha está
 * pintada encima de otra rascada.
 */
export const CARTELES = {
  refugio: {
    label: 'REFUGIO',
    true: 'Un cartel de tablas clavado a un poste: «REFUGIO», y una flecha. La pintura de la flecha y la de las letras son la misma.',
    false: 'Un cartel de tablas: «REFUGIO», y una flecha. Debajo de la flecha se ve otra, rascada a cuchillo.',
  },
  bajada: {
    label: 'SALIDA',
    true: 'Una flecha de tiza azul en el poste, y una palabra: «VOLVED». Apunta hacia donde el suelo baja.',
    false: 'Un cartel grande: «SALIDA», con una flecha nueva. Debajo, casi borrado, alguien había escrito otra cosa y la habían rascado.',
  },
};

/** Rastros del escenario. */
export const RASTROS = {
  bajan:  'Muchas huellas de bota, todas en la misma dirección: hacia abajo. Ninguna vuelve.',
  suben:  'Huellas que vienen de la bajada. No son de bota: cuatro dedos largos y un talón que no apoya.',
  tajos:  'Tajos de espada en la piedra, a la altura del pecho, todos del mismo lado. Alguien defendió este paso.',
  huesos: 'Huesos de algo grande, más largos que un brazo. Les falta la cabeza; el corte es limpio.',
  sellada:'Una puerta tapiada con piedras de otro color. En la argamasa hay huellas de manos, por fuera y por dentro.',
};
