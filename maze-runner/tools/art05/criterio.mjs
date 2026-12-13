// Cada línea corresponde a una vista revisada de 58c8afd, en orden de catálogo.
import { registry } from '../../art04/registro.js';
import fs from 'node:fs';
const labels = {
  A: 'Aprobado para producción',
  F: 'Necesita refinamiento',
  R: 'Necesita reconstrucción',
  V: 'Variante visual',
  X: 'Recurso experimental',
  I: 'Pendiente de integración funcional',
};
const notes = {};
function review(category, lines) {
  const items = [...registry.values()].filter((d) => d.category === category);
  let choices = lines.trim().split('\n');
  if (items.length !== choices.length) throw Error(category);
  items.forEach((d, i) => {
    const [state, ...text] = choices[i].split(' ');
    if (!labels[state]) throw Error(d.id);
    notes[d.id] = { state, reason: text.join(' ') };
  });
}
review(
  'espada',
  `
F El bronce inicial se lee negro, sin una pátina identificable.
R Juncia pierde el perfil sobre fondo medio.
F El canal ancho de Grada funciona, falta un remate propio.
V Lengua y Juncia comparten la lectura de aguja.
F La curva tiene buena tensión visual, la guarda se confunde con la mano.
F Triángulo de la guarda muy plano en tres cuartos.
F Buena simetría de Bastarda, falta una transición entre metales.
R Estocada desaparece al alejar la cámara.
F La curvatura de Aleta se entiende, el latón queda uniforme.
V Guadaña comparte contorno con Alfanje sin identidad solar.
R El supuesto corte del montante apenas se percibe.
F Quilla tiene buena silueta de hoja, falta contraste en la espiga visual central.
V Trébol reutiliza la lectura recta de Juncia.
X El perfil ondulado destaca, revisar parpadeo a distancia.
V Vela se parece a Corte de la luna vista de lado.
F La cesta larga genera un hueco extraño junto al guante.
X La sierra ocupa todo el borde y compite con el personaje.
V Segunda ondulación muy próxima a Niebla.
F Mandoble reconocible, comprobar pose a dos manos y reflejo del acero.
F Las aletas de Reina se confunden con el borde al girar.
`,
);
review(
  'daga',
  `
F Lasca presenta un plano central demasiado oscuro.
X Aro abierto muy grande respecto al puño.
F El abrecartas se distingue, necesita detalle de taller.
V La media curva recuerda al alfanje reducido.
F Guarda inspirada en alas sin relieve lateral.
X La cesta de Alacrán pesa visualmente tanto como la hoja.
R Dentado uniforme de Desollador, lectura mecánica.
V Aguja repite Niebla y la guarda del Estilete.
F El perfil vegetal del Augur funciona, falta escala de grabado.
R Bíforo no comunica el doble perfil desde la cámara del jugador.
`,
);
review(
  'hacha',
  `
R El pedernal parece acero negro limpio.
V Cuña corta con el mismo mango recto del primer diseño.
F El faldón ancho de Barba es reconocible, el borde parece blanco plano.
V La media luna se pierde frente al patrón de Cuña.
R Pico se percibe como otra cuña compacta.
F El óxido funciona sólo de cerca, falta ruptura del eje.
F La simetría doble necesita ornamentos en profundidad.
V Creciente hereda la cabeza doble de Astilla.
R Garra no transmite origen minero.
V Verdugo se confunde con Luna en silueta.
F Mariposa tiene vuelo propio, revisar la segunda mano.
V Ocaso depende del naranja para diferenciarse de Creciente.
`,
);
review(
  'maza',
  `
R El nudo de olmo se lee como un cristal facetado.
F El bloque de León necesita relieve de cantera.
X Aguacero parece una joya ceremonial.
V Llamador repite el facetado de Nudo.
F Columnas se reconoce, faltan arañazos y relieve lateral.
R El disco de Erizo no expresa su nombre.
V Cáliz conserva el diamante oscuro de Llamador.
F Yunque tiene proporción útil, transición de cuero demasiado homogénea.
V Sol repite el disco central de Erizo.
X El orbe de Quebramarea requiere revisar su escala en acción.
`,
);
review(
  'asta',
  `
R Junco apenas conserva separación entre punta y cuerpo.
V Talla de hueso queda indistinguible de Junco a distancia.
F Pica requiere una lectura de perfil mayor.
V Víbora no expresa curvatura en la vista corta.
F Guja conserva asimetría clara, metal sin contraste.
R Arpón presenta una lectura de horquilla.
F Tridente legible a distancia, transición dorada brusca.
F La hoja ancha se vuelve muy estrecha en tres cuartos.
F Partelunas tiene perfil propio, falta distinguir cara y canto.
V Horca comparte silueta con Arpón.
V Alabarda parece la Guja con cabezal oscuro.
X Faro se acerca más a un cetro, validar su pose.
`,
);
review(
  'arco',
  `
F El perfil de Avellano es casi recto, pierde la veta.
F Cuerno conserva una curva continua, extremos muy finos.
V Vara se confunde con Avellano.
V Tejo apenas varía la curva de Cuerno.
F Recurvo pierde los extremos sobre el fondo.
F Martín destaca por las inflexiones, falta contraste de cuerda.
X Alas genera una tangencia entre adorno y cuerda.
R Espino se lee como un bastón partido.
F El blanco de Cuerno de cabra satura en los extremos.
R La bifurcación de Rama desaparece en perspectiva.
V Olas hereda el esquema del Recurvo.
F Creciente necesita variación de rugosidad en marfil.
V Roble comparte el eje de Tejo.
F Viento necesita un distintivo en la zona de la mano.
X Cuerda solar requiere pruebas con luz diurna.
F Doble meridiano pierde el segundo contorno a distancia.
V Árbol repite las puntas de Martín sin presencia de hielo.
F Órbita tiene terminales reconocibles sólo en primer plano.
`,
);
review(
  'ballesta',
  `
I Caracola usa la pose de arco y carece de familia funcional.
V Gavilán mantiene la silueta horizontal de Caracola.
X Raíz ensancha el frente pero falta verificar la pose de arco.
I Albatros requiere animación y referencia propia de inventario.
V Herrumbrosa se distingue sobre todo por el color.
R Las alas partidas sólo se perciben en inspección lateral.
V Basilisco se parece a Raíz con borde de metal.
X Carro del sol requiere un perfil de animación específico.
`,
);
review(
  'baston',
  `
R Ascua es un fuste delgado con una sola luz.
V Brasa repite Ascua con pinzas.
F El cáliz de Cetro necesita lectura volcánica bajo luz neutra.
V Lengua conserva la copa de Brasa.
R El núcleo del cráter depende del color.
F Escarcha tiene buena cabeza, cuerpo excesivamente recto.
F Lirio pierde los pétalos al pasar a cámara de juego.
X Cuerno polar presenta piezas finas separadas en el remate.
V Aguja repite la corona de Escarcha.
V Invierno es próximo a Lirio en silueta.
F Cobre pierde el ritmo de la trenza bajo el foco.
R La bifurcación del Diapasón no se distingue.
F Llave necesita un cierre superior propio.
V Anillos compite directamente con Cobre.
X Relámpago se identifica por el brillo, probar sin emisión.
F Mimbre tiene una curva útil, faltan fibras y desgaste.
F Trenza de savia necesita mayor volumen en la raíz.
V Espejo conserva el remate de Mimbre.
F El aro del Reloj apenas se distingue del mineral.
F Corona del viento pierde sus radios al equiparse.
`,
);
review(
  'reliquia',
  `
V Abanico recuerda a Ascua acortada.
X Llave de la fosa necesita un lenguaje distinto al de un cetro.
F Garra tiene un perfil dividido legible, falta envejecimiento.
R La Lira no se lee como instrumento.
V Media rueda repite el núcleo de Abanico.
F Corona serrada necesita relieve propio en las puntas.
X Doble espiral se confunde con una lámpara.
V Sol de lanzas conserva la silueta de Lira.
R La flor de cobre se lee como otro cristal de fuego.
V Meridiano comparte la corona de Garra.
`,
);
review(
  'escudo',
  `
R La rodela de mimbre carece de trama visible.
V Ojo conserva la misma estrella central.
F Tablas necesita separación material entre listones.
F La Torre tiene proporción propia, canto muy delgado.
F La punta de Cometa funciona, roseta repetida.
V Ala repite el centro de Torre sobre contorno hexagonal.
R Bastión parece una placa plana sin refuerzos.
F Pétalo tiene buen contorno, interior vacío.
X Pavés muy claro bajo luz cenital, revisar su reverso.
F Estrella requiere una transición más orgánica en el borde.
V Piedra de paso comparte la gema de Bastión.
F Media almendra necesita emblema asimétrico.
F Sol funciona de perfil, cara interior demasiado oscura.
V Gota se confunde con Pétalo a distancia.
F Estandarte necesita desgaste de tela o heráldica.
V Grieta apenas cambia el motivo de Bastión.
F Muralla tiene escala útil, falta borde de invierno.
F Escama se identifica por sus puntas, falta solapamiento.
F Flor destaca en guardia, comprobar la muñeca en carrera.
V Puerta repite la estrella radial de Escama.
`,
);
review(
  'traje',
  `
F Ropa oscura sin lectura de bolsillos laterales.
F Dar caída a la pieza corta sobre los muslos.
V Curtidora conserva el perfil del barquero.
F Falta distinguir costuras de la capucha del borde del cuello.
F Separar el jubón verde del faldón de caza.
F La cintura del nómada necesita peso y pliegues.
F Los dos paños laterales parecen rígidos.
F La hombrera dentada compite con el arco.
R Túnica roja necesita volumen de tela y capas.
V Silueta de lector en turquesa.
F El paño violeta necesita abertura en carrera.
F El cuello dorado debe seguir el movimiento del mentón.
F El contraste rojo sirve, comprobar cintura en flexión.
F Bronce uniforme de pies a cabeza.
F Separar guante y brazal en el lado de la espada.
F Revisar unión de cadera y muslo del jinete.
F Las bandas rojas ocultan la articulación del hombro.
F Faltan oclusiones bajo las franjas doradas del torso.
F Las púas externas necesitan espacio al levantar el brazo.
V Repite la masa de jinete y sus bandas de cintura.
`,
);
review(
  'casco',
  `
F Falta espesor en la abertura marrón.
F Oscurecer encuentro del cuero con la ceja.
V Mismo patrón de costura que cuero hervido.
V La lana comparte borde de vado.
F El cobre casi negro necesita brillo localizado.
F Revisar separación nasal respecto al labio.
V La cofia repite capucha sin caída.
F Engarce de la sien demasiado claro.
V Misma tela del vado en rojo.
F Carrillera recta sin forro.
R Las aletas blancas parecen planas y ajenas al metal.
F La máscara triangular necesita articulación.
F La punta lateral tapa la unión de placas.
F La joya frontal se pierde sobre la nariz.
F La visera tiene franjas uniformes sin espesor.
V Repite el perfil de lobo con mentón cerrado.
F El latón necesita transición en la nuca.
F Buen perfil cerrado, comprobar espacio con cuello alto.
V Misma frente que capitán, alas claras.
V Repite la mandíbula de visera rota.
F La corona se confunde con los laterales.
F Demasiados salientes confluyen sobre el visor.
F Las aletas escalonadas se funden en blanco.
V Perfil de cuervo con otra cimera.
F Demasiadas aristas doradas de igual grosor.
V Repite campana en metal gris.
V Mismo remate ocular que pico de garza.
V La silueta se confunde con máscara de ceniza.
F El frontal dorado pide contraste con la abertura.
V Cierre de regente con cresta añadida.
`,
);
review(
  'persona',
  `
F Barba recortada con borde irregular en mejilla.
R Mara muestra cortes negros en coronilla y frente.
R Mechones grises de Orso forman bandas de casco.
F Vera necesita canas menos fragmentadas y párpados propios.
F Danel pierde ojos y boca sobre piel en sombra.
R Naira comparte mandíbula y entradas con Vera.
`,
);
review(
  'hallazgo',
  `
F Falta volumen posterior de herrajes.
F Cordón blanco demasiado recto.
F Los discos necesitan relieve de acuñación.
X Rombo de calibración sin caras minerales.
F Vidrio opaco, corcho sin veta.
F Cristales sin transición a la matriz gris.
F Diferenciar laminillas del pie.
I Silueta de aro legible, falta correspondencia de botín.
F Separar madera del remate oscuro.
R Las fibras parecen piedras facetadas.
R El pan carece de corteza y greña.
`,
);
review(
  'nativa',
  `
F Hocico largo, revisar corvejones y pisada.
F La capa dorsal de musgo corta el lomo.
R Oído recto, sin muslo saltador de liebre.
F Revisar arrastre y apoyo abdominal.
R Ojos de esfera sobre cara plana.
R Patas de alambre y pares de focos rojos.
F Torso pétreo sin puente de hombros.
V Repite chasis de lobo con lomo amarillo.
F Necesita onda de apoyo segmentaria.
F Extremo anterior difícil de identificar.
F Articular élitros y patas del escarabajo.
R La cabeza canina no corresponde al carnero.
X Guardia de articulaciones cilíndricas.
F La membrana no define dedos de ala.
R Sombrero liso con puntos verdes aislados.
R Abdomen colgante y patas demasiado finas.
F Poca diferencia entre cabeza y cola.
R Silueta de cánido diminuto en la rata.
`,
);
review(
  'salvaje',
  `
R Testa angulosa, pies estrechos, cola larga y dorso bajo.
F Espinas sobre lomo sin inserción en piel.
R Pico ancho y alas de varillas sin rémiges.
R Dorso esférico y garras de color plano.
F Falta antebrazo plegado de captura.
R Concha como un aro, sin espiral.
V Bípedo de torso mamífero próximo al lince.
V Repite la cresta dorsal de rémora.
R Las manos de pala no forman pinzas.
F Hombros potentes, revisar conexión del colmillo.
R Confusión de araña e insecto en las patas.
X Humanoide desnudo de bloques de referencia.
`,
);
review(
  'alfa',
  `
R La cornamenta domina un tronco sin cintura escapular.
R Faltan inserciones de los miembros de arrastre.
R Cíclope con hombros planos y manos pequeñas.
F Falta diferenciación de las tres cabezas en perfil.
F Insertar la cresta en placas de piel.
R Faltan metasoma segmentado, pinzas opuestas y marcha lateral.
V Repite el caparazón de cangrejo con cresta.
V Uro de brezal con otra textura.
V Repite garza y la cresta de rémora.
R Silueta de prior y dos formas suspendidas.
X Vela vertical sin soporte anatómico claro.
F Diferenciar segmentos perforadores y patas portantes.
`,
);
review(
  'guardian',
  `
R Nhal se confunde con Gran zancada por la copa de ramas.
R Ossia combina pinzas, abanico y ramas sin transición torácica.
R Urd presenta tubos dorados sobre un maniquí.
R Veyra tiene alas rígidas y se pierde contra el horizonte.
`,
);
review(
  'bioma',
  `
R Bosque sin veredas, tronco transversal de calibración.
R Claustro sin patio ni deambulatorio.
R La pasarela divide el mismo recorrido sin islas.
R La geoda carece de boca y desnivel interior.
R La muralla no delimita un patio defendido.
R El observatorio repite el arco de claustro.
R El hielo es un carril con bordes uniformes.
R La fundición no muestra el proceso industrial.
`,
);
review(
  'refugio',
  `
F Dar forma de asamblea a los robles.
F Los toldos necesitan puestos y pasillos.
R Falta un frente lateral de atraque.
F Incluir vetas y escombrera en el abrigo.
R El patio militar repite toldos del mercado.
V Mismo acceso del patio en arena.
`,
);
review(
  'camara',
  `
F El atrio necesita estratos vegetales y raíces.
R La cisterna parece una pasarela sobre agua.
F Diferenciar el ábside de la puerta.
F Abrir espacio vertical para la entrada en vuelo.
`,
);
if (Object.keys(notes).length !== 271 || registry.size !== 271) throw Error('Inventario incompleto');
const dir = 'docs/codex/arte-05/',
  read = (file) => JSON.parse(fs.readFileSync('docs/codex/arte-04/' + file + '.json'));
const { rows } = read('control'),
  geo = read('geometria'),
  mod = read('modulos');
let out =
  '# Dictamen inicial · Arte 04\n\nCorte 58c8afd. Lectura individual de encuadre WebGL a calidad móvil. Las caras y los tocados se observan sobre el mismo torso. Cada enlace abre su hoja en orden. Las cifras son triángulos publicados en 04, por pieza aislada (P), módulo completo (M) o vista de control con sus accesorios (C). No sumar las vistas.\n\nEl dictamen prioriza la siguiente intervención. Una variante aún necesita control técnico. No se aprueba por fotografía. Faltan pruebas por ficha de oclusión, pisada o agarre, transición de animaciones, coste en móvil físico y compatibilidad en partida. La vista no demuestra fallos de movimiento. Se conservan las versiones anteriores y sus IDs.\n\n';
for (let s in labels)
  out += '- ' + labels[s] + ' · ' + Object.values(notes).filter((x) => x.state === s).length + '\n';
let last;
for (const { id, name, category } of registry.values()) {
  if (last !== category)
    out +=
      '\n## [' +
      category +
      '](revision/' +
      category +
      '.jpg)\n\nID | Recurso | Dictamen | Observación o control | Tri\n---|---|---|---|---:\n';
  last = category;
  const n = notes[id];
  out +=
    [
      id,
      name,
      labels[n.state],
      n.reason,
      geo[id] ? geo[id][0] + ' P' : mod[id] ? mod[id].tri + ' M' : rows[id].tri + ' C',
    ].join(' | ') + '\n';
}
fs.writeFileSync(dir + 'AUDITORIA.md', out);
