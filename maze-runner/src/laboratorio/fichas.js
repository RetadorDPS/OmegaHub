import { forms } from '../expedition.js';
const enRuta = new Set([...Object.keys(forms),'jabali','leopardo','ciervo','depredador','castor','ignarion','ciguena','libelula','ave-azul']);
/* =============================================================
   M13-B · Laboratorio de modelos — fichas de los 65 modelos
   (61 del lote Tripo 02 de Codex, 88617fa, y 4 del lote Tripo 01, 64fcc94).

   Cada ficha dice QUÉ es la pieza, en qué ESTADO está dentro del motor
   y CÓMO se prueba en el laboratorio:

     estado  'juego'      funciona en la partida (con sus animaciones)
             'listo'      preparado en el motor y probado aquí, apagado en
                          la partida hasta que se decida dónde aparece
             'adaptar'    falta trabajo técnico (esqueleto, despiece…):
                          se inspecciona el original, sin animación aún
             'reserva'    no se usará tal cual (referencia, duplicado…)
     vista   'humano'     cuerpo con piel sobre el esqueleto del juego
             'arma'       en la mano del personaje (y suelta)
             'fauna'      cuadrúpedo con la marcha del juego (faunaOrganica)
             'cofre'      tapa con bisagra
             'mochila'    a la espalda del personaje
             'criatura'   ave, insecto o serpiente con esqueleto propio, o pieza
                          estática (src/criaturasT2.js)
             'original'   el GLB tal como lo exportó Tripo (sin animar)

   El estado no es una promesa: lo que dice 'juego' o 'listo' se ha
   comprobado (docs/m13b/README.md). Lo que dice 'adaptar' lleva el motivo.
   ============================================================= */

const T2 = 'models/tripo02/';
const T1 = 'models/tripo01/';

// [archivo, nombre, grupo, estado, vista, extra, nota]
const F = [
  // ---------- lote 1 (Tripo 01) ----------
  ['Mateo', 'Mateo', 'Personajes', 'juego', 'humano', { lote: 1, personaje: 'mateo' }, 'Protagonista jugable. Cuerpo con piel sobre los 65 huesos del actor del juego (tools/tripo01).'],
  ['Iria', 'Iria', 'Personajes', 'juego', 'humano', { lote: 1, personaje: 'iria' }, 'Protagonista jugable. Mismo esqueleto y clips que Mateo.'],
  ['Marea', 'Marea (armadura completa)', 'Armaduras', 'juego', 'humano', { lote: 1, personaje: 'mateo', armadura: 'marea' }, 'Armadura de cuerpo entero (ranura de torso, deja libres las demás).'],
  ['Fragua', 'Fragua', 'Armas', 'juego', 'arma', { lote: 1, arma: 'fragua' }, 'Espada larga. Equipo inicial de las partidas nuevas.'],

  // ---------- lote 2: armas y escudos (M13-B.2) ----------
  ['espada-brasa', 'Brasa', 'Armas', 'juego', 'arma', { arma: 'espada_brasa' }, 'Espada larga. Armería de prueba y tienda de desarrollo.'],
  ['espada-acero', 'Acero de Vigilia', 'Armas', 'juego', 'arma', { arma: 'espada_acero' }, 'Espada larga, 1,05 m.'],
  ['espada-clara', 'Clara', 'Armas', 'juego', 'arma', { arma: 'espada_clara' }, 'Espada larga, 1,10 m.'],
  ['espada-marfil', 'Mandoble de Marfil', 'Armas', 'juego', 'arma', { arma: 'espada_marfil' }, 'Espada pesada a dos manos, 1,30 m.'],
  ['hacha-doble', 'Hacha Gemela', 'Armas', 'juego', 'arma', { arma: 'hacha_gemela' }, 'Hacha de guerra, 1,12 m.'],
  ['hacha-lava', 'Hacha de Lava', 'Armas', 'juego', 'arma', { arma: 'hacha_lava' }, 'Hacha de guerra, 1,05 m.'],
  ['hacha-ornada', 'Hacha Ornada', 'Armas', 'juego', 'arma', { arma: 'hacha_ornada' }, 'Hacha de guerra, 1,15 m.'],
  ['baston', 'Bastón del Vigía', 'Armas', 'juego', 'arma', { arma: 'baston_vigia' }, 'Bastón, 1,75 m.'],
  ['lanza-hueso', 'Lanza de Hueso', 'Armas', 'juego', 'arma', { arma: 'lanza_hueso' }, 'Lanza, 2,35 m.'],
  ['lanza-ornada', 'Lanza Ornada', 'Armas', 'juego', 'arma', { arma: 'lanza_ornada' }, 'Lanza, 2,35 m.'],
  ['lanza-roja', 'Lanza Roja', 'Armas', 'juego', 'arma', { arma: 'lanza_roja' }, 'Lanza, 2,35 m.'],
  ['arco-de-marfil', 'Arco de Marfil', 'Armas', 'juego', 'arma', { arma: 'arco_marfil' }, 'Arco con cuerda y palas que se doblan al tensar.'],
  ['arco-oscuro', 'Arco Oscuro', 'Armas', 'juego', 'arma', { arma: 'arco_oscuro' }, 'Arco pesado con cuerda y palas que se doblan al tensar.'],
  ['escudo-facetado', 'Escudo Facetado', 'Armas', 'juego', 'arma', { arma: 'escudo_facetado' }, 'Escudo de antebrazo.'],
  ['escudo-punta', 'Escudo de Punta', 'Armas', 'juego', 'arma', { arma: 'escudo_punta' }, 'Escudo de antebrazo.'],

  // ---------- lote 2: utilería ----------
  ['cofre', 'Cofre', 'Utilería', 'juego', 'cofre', {}, 'Sustituye la caja procedural de los cofres en alto y de la expansión. Tapa con bisagra.'],
  ['mochila', 'Mochila', 'Utilería', 'juego', 'mochila', {}, 'Mochila del protagonista (sustituye la de lona procedural).'],
  ['traje-viajero', 'Traje de viajero', 'Armaduras', 'adaptar', 'original', {}, 'Traje sin cuerpo: hay que ajustarlo a la silueta de Mateo/Iria y pesarlo a sus huesos (B.3).'],
  ['armadura-acero', 'Armadura de acero', 'Armaduras', 'adaptar', 'original', {}, 'Armadura con cuerpo: entra como cuerpo entero (como Marea) por la tubería de tools/tripo01 (B.3).'],
  ['armadura-azul', 'Armadura azul', 'Armaduras', 'adaptar', 'original', {}, 'Igual que la armadura de acero (B.3).'],
  ['armadura-carmesi', 'Armadura carmesí', 'Armaduras', 'adaptar', 'original', {}, 'Igual que la armadura de acero (B.3).'],
  ['armadura-nocturna', 'Armadura nocturna', 'Armaduras', 'adaptar', 'original', {}, 'Igual que la armadura de acero (B.3).'],
  ['armadura-verde', 'Armadura verde', 'Armaduras', 'adaptar', 'original', {}, 'Igual que la armadura de acero (B.3).'],
  ['arquero', 'Arquero (estatua)', 'Utilería', 'listo', 'criatura', {}, 'Estatua de 3,2 m con su peana, lista para colocar como decorado (tools/m13b/estaticos.mjs). Es de piedra: sin esqueleto a propósito.'],
  ['conjunto', 'Conjunto de piezas', 'Utilería', 'listo', 'criatura', { piezas: ['conjunto-armadura', 'conjunto-espada', 'conjunto-escudo', 'conjunto-capa'] }, 'La malla traía cuatro piezas juntas; tools/m13b/estaticos.mjs las separa en armadura expuesta (1,8 m), espada (1,05 m), escudo (0,8 m) y capa (1,3 m), cada una con su archivo. Son piezas de decorado (expositor, armero); para llevarlas puestas habría que pesarlas al cuerpo (B.3).'],

  // ---------- lote 2: personas y humanoides ----------
  ['explorador', 'Explorador', 'Personas', 'adaptar', 'original', {}, 'Candidato a PNJ: tubería humana de tools/tripo01 (medir articulaciones, esqueleto de 65 huesos, pesos).'],
  ['exploradora', 'Exploradora', 'Personas', 'adaptar', 'original', {}, 'Candidata a PNJ: tubería humana.'],
  ['cazador', 'Cazador', 'Personas', 'adaptar', 'original', {}, 'Candidato a PNJ: tubería humana.'],
  ['viajero-calavera', 'Viajero de la calavera', 'Personas', 'adaptar', 'original', {}, 'Candidato a PNJ: tubería humana.'],
  ['mateo-p2', 'Mateo (referencia P2)', 'Personas', 'reserva', 'original', {}, 'Variante sin texturas. NO es el personaje final (el final es Mateo del lote 1).'],
  ['marea-p2', 'Marea (referencia P2)', 'Personas', 'reserva', 'original', {}, 'Variante sin texturas. NO es la armadura final.'],
  ['esqueleto-asta', 'Esqueleto con asta', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana + clips del actor.'],
  ['esqueleto-pesado', 'Esqueleto pesado', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana + clips del actor.'],
  ['espectro', 'Espectro', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo flotante: esqueleto superior y túnica sin piernas.'],
  ['demonio-guardia', 'Demonio guardián', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana con proporciones propias.'],
  ['demonio-alado', 'Demonio alado', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo con alas: huesos extra para las alas.'],
  ['golem', 'Gólem', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo macizo: esqueleto propio (rígido por piezas).'],
  ['gigante-glacial', 'Gigante glacial', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo grande: tubería humana escalada.'],
  ['aleta-glacial', 'Aleta glacial', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo anfibio: tubería humana.'],
  ['entidad-hielo', 'Entidad de hielo', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana.'],
  ['licantropo', 'Licántropo', 'Criaturas', 'adaptar', 'original', {}, 'Venía en 3 mallas y 97 948 triángulos: se juntan y se simplifican a 24 000 antes del esqueleto.'],
  ['licantropo-guerrero', 'Licántropo guerrero', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana con patas digitígradas.'],
  ['minotauro', 'Minotauro', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana con cabeza de toro.'],
  ['minotauro-martillo', 'Minotauro del martillo', 'Criaturas', 'adaptar', 'original', {}, 'Sobre una peana: separarla antes del esqueleto.'],
  ['bosque', 'Guardián del bosque', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo vegetal: tubería humana.'],
  ['campana', 'Campana', 'Criaturas', 'adaptar', 'original', {}, 'Bípedo: tubería humana.'],
  ['corona-nocturna', 'Corona nocturna', 'Criaturas', 'adaptar', 'original', {}, 'Aparición: tubería humana.'],
  ['oyente', 'Oyente', 'Criaturas', 'adaptar', 'original', {}, 'Acechador: tubería humana.'],
  ['ave-azul', 'Ave azul', 'Criaturas', 'listo', 'criatura', {}, 'Ave de 1,4 m con esqueleto propio de 8 huesos creado al cargarla (cuerpo, cuello, cabeza, alas, patas y cola; src/criaturasT2.js): reposo, andar sin deslizar, picotear, aletear, volar, atacar, golpe y muerte.'],
  // ---------- lote 2: cuadrúpedos ----------
  ['lobo', 'Lobo', 'Fauna', 'juego', 'fauna', { especie: 'lobo' }, 'Sustituye al lobo de siempre. 12 huesos de faunaOrganica, marcha sin deslizar, galope y salto.'],
  ['depredador', 'Depredador', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo en pose de paso (patas cruzadas): reponerlo a cuatro apoyos antes de la marcha.'],
  ['leopardo', 'Leopardo', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo: esqueleto de faunaOrganica (como el lobo).'],
  ['jabali', 'Jabalí', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo: esqueleto de faunaOrganica (como el lobo).'],
  ['ciervo', 'Ciervo', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo: esqueleto de faunaOrganica (como el lobo).'],
  ['toro-yeti', 'Toro yeti', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo grande: esqueleto de faunaOrganica.'],
  ['castor', 'Castor', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo pequeño: esqueleto de faunaOrganica.'],
  ['ignarion', 'Ignarion', 'Fauna', 'adaptar', 'original', {}, 'Jefe cuadrúpedo: esqueleto de faunaOrganica escalado.'],
  ['coloso-glacial', 'Coloso glacial', 'Fauna', 'adaptar', 'original', {}, 'Cuadrúpedo colosal: esqueleto de faunaOrganica escalado.'],
  // ---------- lote 2: voladores y especiales ----------
  ['ciguena', 'Cigüeña', 'Fauna', 'listo', 'criatura', {}, 'Ave zancuda de 1,6 m con el esqueleto de ave de src/criaturasT2.js (8 huesos): reposo, andar, picotear, aletear, volar, atacar, golpe y muerte.'],
  ['libelula', 'Libélula', 'Fauna', 'listo', 'criatura', {}, 'Insecto gigante de 1,5 m de envergadura: 8 huesos (cuerpo, cabeza, 4 alas en contrafase y cola de dos tramos; src/criaturasT2.js): posada, vuelo quieto, vuelo, lanzarse, golpe y muerte.'],
  ['abismo', 'Abismo (serpiente)', 'Fauna', 'listo', 'criatura', {}, 'Serpiente erguida de 3 m: el anillo del suelo queda quieto y una cadena de 6 huesos sube hasta la cabeza (src/criaturasT2.js): reposo, ondular, acechar, atacar, sisear, golpe y muerte.'],
];

/* M13-B.6 · Cuerpos con piel sobre los 65 huesos del actor (tools/m13b/cuerpos, src/tripo01.js CUERPOS_T2): se ven
   con todas las animaciones humanas. altura: metros en el juego (tools/m13b/cuerpos/cuerpos.json). */
export const CON_ESQUELETO = {
  explorador: 1.82, exploradora: 1.72, cazador: 1.85, 'viajero-calavera': 1.9,
  'armadura-acero': 1.86, 'armadura-azul': 1.86, 'armadura-carmesi': 1.86, 'armadura-nocturna': 1.86, 'armadura-verde': 1.86, 'traje-viajero': 1.84,
  'esqueleto-asta': 2.0, 'esqueleto-pesado': 2.3, 'demonio-guardia': 2.6, 'demonio-alado': 3.0, golem: 3.0, 'gigante-glacial': 3.4,
  'aleta-glacial': 2.2, 'entidad-hielo': 2.1, 'licantropo-guerrero': 2.5, minotauro: 2.5, 'minotauro-martillo': 2.6, bosque: 2.8,
  campana: 2.2, 'corona-nocturna': 2.3, oyente: 2.4, espectro: 2.0, licantropo: 2.4,
};
/* M13-B.6 · Cuadrúpedos sobre el esqueleto de 12 huesos del lobo (tools/m13b/cuadrupedos.mjs, src/tripo02.js). cruz: m. */
export const CUADRUPEDOS_T2 = { depredador: 0.95, leopardo: 0.72, jabali: 0.9, ciervo: 1.35, 'toro-yeti': 1.7, castor: 0.38, ignarion: 1.6, 'coloso-glacial': 2.6 };
const NOTA_CUAD = 'Malla con pesos sobre el esqueleto de 12 huesos del lobo (medida automática de manos, pies y lomo): paso, trote y galope sin deslizar, acecho, mordisco, salto, comer, descansar, golpe y muerte. ';
const NOTA_ESQ = 'Piel sobre los 65 huesos del actor (medida automática de articulaciones + pesos por calor en Blender): anda, corre, se agacha, esquiva, recibe y cae como el protagonista. ';
export const FICHAS = F.map(([archivo, nombre, grupo, estado, vista, extra, nota]) => {
  const lote = extra.lote || 2;
  if (lote === 2 && CON_ESQUELETO[archivo]) {
    estado = 'listo'; vista = 'humano';
    extra = { ...extra, cuerpo: archivo, altura: CON_ESQUELETO[archivo] };
    nota = NOTA_ESQ + (archivo === 'licantropo' ? 'Venía en 3 mallas y 97 948 triángulos: juntado y simplificado a 24 000 (prep.mjs, «objetivo»). ' : '') + 'Altura ' + String(CON_ESQUELETO[archivo]).replace('.', ',') + ' m.';
  }
  if (lote === 2 && CUADRUPEDOS_T2[archivo]) {
    estado = 'listo'; vista = 'fauna';
    extra = { ...extra, faunaT2: 't2.fauna.' + archivo, cruz: CUADRUPEDOS_T2[archivo] };
    nota = NOTA_CUAD + 'Lomo a ' + String(CUADRUPEDOS_T2[archivo]).replace('.', ',') + ' m. Apagado en la partida hasta que el equipo de mundo le dé especie.';
  }
  if (lote===2 && enRuta.has(archivo)) {
    estado='juego';
    nota=formasNota(archivo);
  }
  function formasNota(id) {
    if (forms[id]) return forms[id][0]+' · Encuentro de expedición en el primer piso.';
    return id==='ciguena'?'Ave ambiental de las zonas húmedas.':'Fauna del primer piso. Su presencia depende del hábitat.';
  }
  return {
    id: (lote === 1 ? 't1.' : 't2.') + archivo,
    archivo, nombre, grupo, estado, vista, nota, lote, ...extra,
    original: (lote === 1 ? T1 : T2) + archivo + '.glb',
  };
});

export const ESTADOS = {
  juego: ['En el juego', 'Funciona en la partida'],
  listo: ['Listo', 'Preparado y probado en el motor; apagado en la partida hasta decidir dónde aparece'],
  adaptar: ['Por adaptar', 'Se inspecciona el original; falta trabajo técnico'],
  reserva: ['Reserva', 'No se usará tal cual'],
};
export const GRUPOS = ['Personajes', 'Armas', 'Armaduras', 'Utilería', 'Personas', 'Criaturas', 'Fauna'];
