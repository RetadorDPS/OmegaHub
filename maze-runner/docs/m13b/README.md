# Misión M13-B · Actualización visual, equipamiento, animaciones, criaturas e inventario 3D

Rama `ccr-7cc92560-h40v46` (propia de esta sesión, independiente de la del otro desarrollador). **Sólo Preview.
Producción sigue en `40c1c2c` hasta que el propietario lo autorice.** Presupuesto 0 €: ningún crédito de Tripo,
ningún servicio de pago. Todas las pruebas de este documento son automáticas en Chrome sin pantalla con
SwiftShader (GPU por software) salvo que se diga otra cosa: **nada se ha medido en un móvil físico**.

Entregas: B.1 personajes y arquitectura · B.2 armas · B.3 armaduras · B.4 inventario 3D y miniaturas ·
B.5 comparación, prueba e inspección · B.6 criaturas y animaciones · B.7 efectos y eventos sonoros ·
B.8 lesiones y supervivencia · B.9 optimización, pruebas y revisión.

## B.1 · Personajes y arquitectura de equipamiento

### Qué había (auditoría)
- Capa de vida de los humanos (`src/actorlife.js`, intervención C0): respiración según el esfuerzo y mirada de
  cuello y cabeza hacia la amenaza, la cámara o quien habla.
- Cuello y cabeza de Mateo, Iria y Marea a plomo con el pecho (M13, `src/tripo01.js` `cuelloAPlomo`).
- Encajes de las manos medidos con los huesos (`src/grips.js`), vainas y espalda por familia
  (`src/data/grips.js` `stow`), salida por fuera de la mochila (M13), farol de cintura (`src/designs/lantern.js`).

### Qué cambia
| Problema | Causa medida | Arreglo |
|---|---|---|
| Mirada baja o «triste» en partida | La mirada del protagonista seguía el cabeceo de la cámara: al inclinarla hacia abajo, la cabeza bajaba hasta −0,55 rad (31°). | En calma la mirada no baja de −0,16 rad aunque la cámara mire al suelo. Medido: con la cámara a −0,6 rad, la cabeza se queda en −0,067 (mínimo). |
| Personaje quieto como un maniquí | Sin nada que mirar, la cabeza no se movía. | Microgestos (dos senos lentos desfasados, ±2°) y vistazos al entorno cada 4–9 s cuando no hay amenaza (parado o andando). Barbilla +2,3° en calma: porte seguro. |
| Cansancio sin postura | La fatiga sólo aceleraba la respiración. | Agotado: la cabeza baja hasta 0,2 rad y los hombros se vencen hacia delante (medido: −0,14 con la resistencia a 0). |
| Golpe sin reacción de la cabeza | El golpe ponía el clip de impacto, pero la mirada seguía igual. | La cabeza se aparta del lado del impacto (`p.hitDir`, `p.hitT`): con un golpe por la derecha, −0,09 rad y vuelta suave. |

**Parpadeo y ojos: no viable con estas mallas.** Los cuerpos de Tripo traen los ojos y los párpados pintados en
la textura, sin geometría de párpado ni globo ocular: un parpadeo exigiría esculpir párpados nuevos y pintarlos.
No se ha fingido con sombras ni con distancia de cámara. La dirección de la mirada se consigue con cuello y cabeza.

### Puntos de sujeción (`src/anclajes.js`)
Registro único por nombre de los anclajes que ya existen. No crea anclajes nuevos.
`puntosDeSujecion(grupo)`, `posicionDe(grupo, nombre)` y `resumenSujeciones(grupo)`.

| Nombre | Dónde | Lo monta |
|---|---|---|
| `mano_der`, `mano_izq` | encajes de la mano (palma medida) | `src/grips.js` buildSocket |
| `arma_machete`, `arma_spear`, `arma_bow` | vaina o espalda de cada tipo, fuera de la mochila si se lleva | `src/grips.js` buildStow, `src/actor3d.js` |
| `escudo_brazo`, `escudo_espalda` | antebrazo izquierdo / espalda | `src/actor3d.js` |
| `mochila` | `spine_01` (procedural o Tripo 02) | `src/actor3d.js`, `src/tripo02props.js` |
| `carcaj` | cadera | `src/actor3d.js` |
| `farol` | cinturón (Mateo/Iria) o cadera (explorador) | `src/designs/lantern.js`, `src/tripo01.js` |
| `cabeza`, `cadera`, `pecho` | huesos de referencia | esqueleto del actor |

Prueba (partida de ensayo, Mateo): todos los puntos salen con su hueso. La hoja está en la vaina (`pelvis`), el
escudo en el brazo y el farol en la cadera.

## B.2 · Las 14 armas y escudos de Tripo 02 en el juego

Todas parten de copias derivadas: `tools/m13b/armas.mjs` lee `models/tripo02/<archivo>.glb` (no lo modifica) y
escribe `models/tripo02/juego/<archivo>.glb` (~3 600 triángulos, mapas de 512 px) y `<archivo>-m.glb` (~2 000,
256 px, perfil gráfico bajo). Mide cada pieza con un perfil de 48 franjas a lo largo del eje largo (guarda,
empuñadura, cabeza, puntas de la cuerda, cara del escudo). Guarda las medidas en `tools/m13b/datos/armas.json`.

| Arma | id | Familia | Largo | Hueco | Medido |
|---|---|---|---|---|---|
| espada-acero | `espada_acero` | espada larga | 1,05 m | hoja | guarda 0,69 · puño a 0,83 de alto |
| espada-clara | `espada_clara` | espada larga | 1,10 m | hoja | guarda 0,67 |
| espada-marfil | `espada_marfil` | espada pesada (2 manos) | 1,30 m | hoja | guarda 0,76 |
| hacha-doble | `hacha_gemela` | hacha de guerra | 1,12 m | hoja | puño al 16 % desde abajo |
| hacha-lava | `hacha_lava` | hacha de guerra | 1,05 m | hoja | idem |
| hacha-ornada | `hacha_ornada` | hacha de guerra | 1,15 m | hoja | idem |
| baston | `baston_vigia` | bastón | 1,75 m | hoja | puño al 42 % |
| lanza-hueso / ornada / roja | `lanza_*` | lanza | 2,35 m | lanza | punta −1,75 · regatón +0,60 |
| arco-de-marfil | `arco_marfil` | arco | 1,45 m | arco | cuerda en reposo a 0,32 m del puño |
| arco-oscuro | `arco_oscuro` | arco pesado | 1,45 m | arco | cuerda a 0,34 m |
| escudo-facetado | `escudo_facetado` | escudo | 0,78 m | escudo | cara en XY, frente +Z |
| escudo-punta | `escudo_punta` | escudo | 0,95 m | escudo | idem |

**Cómo entran.** En `src/arsenal11.js`, `ARMAS_TRIPO02` define cada una: ficha del catálogo con las
estadísticas en la escala de su familia y nivel, agarre por arma (`WEAPON_GRIPS`: largo, equilibrio, segunda
mano; el mandoble usa las posturas de los mandobles) y modelo (`registrarArma`). Llevan `reward: 'tripo'`: no
salen en el botín al azar ni en las tiendas normales hasta que el propietario decida dónde aparecen. Se pueden
probar en la partida de ensayo (armería de pruebas, una a una) y en la tienda de desarrollo.

**Enganches nuevos.**
- `EXTERNOS.spear` y `EXTERNOS.bow` (`src/externos.js`), que rellena `elite/equipo.js`.
- En `makeWeapon` (`src/weaponmodels.js`), la lanza GLB sustituye a la procedural mientras exista. El arco GLB
  lleva cuerda y flexión: `flexGLB` dobla las palas con un morph calculado una vez por geometría (el GLB va
  cuantizado: el desplazamiento se pasa del espacio del arco al de cada malla). La cuerda sale de las puntas
  medidas y va a la mano que tensa.
- Cuando termina de cargar un modelo, el renderizador vuelve a montar también el arco y la lanza, no sólo la
  hoja y el escudo.

**Error antiguo arreglado.** `bowStats` (`src/combat.js`) sólo conocía los arcos de `BOWS` y los que
llevan `bowBase`. Cualquier otro arco del catálogo disparaba con las estadísticas por defecto. Ahora usa su
ficha. Medido: Arco de Marfil, tensado de 0,8 s; Arco Oscuro, 1,0 s.

**Comprobado (partida de ensayo, Chrome sin GPU, SwiftShader).** No se ha probado en un móvil físico.
- Las 14 en la mano de Mateo, en reposo y en guardia (`cap/b2-reposo.jpg`, `cap/b2-guardia.jpg`): hojas y
  hachas en la mano derecha con la cabeza hacia delante; bastón y lanzas con la punta arriba; escudos en el
  antebrazo con la cara hacia fuera.
- Arcos: tensado hasta 1,0. Las palas se doblan (la punta de arriba pasa de 0,714 / 0,322 a 0,681 / 0,399).
  Cada uno disparó su flecha: 30 → 29 → 28 (`cap/b2-arco-tensado.jpg`).
- Golpes reales con pulsación de ATACAR: espada → `slashR`; hacha, bastón y mandoble → `sweep`; lanza →
  `thrust`.
- Regresión: `test-sectors` (8 semillas, Región 1 idéntica), `test-mobile` (0 errores JS) y `test-combate`
  correctos.

**Pendiente de B.2.**
- Revisar a 360° la cara del escudo facetado en el laboratorio de modelos (B.L). En guardia se ve la cara
  que el perfil marcó como frente, pero la pieza es casi simétrica.
- Revisar la convivencia de arco y lanza a la espalda con la mochila de Tripo (B.4/B.9).

## B.L y B.6 · Laboratorio de modelos: los 65 modelos funcionando en el motor

Petición del propietario: que **todos** los modelos técnicamente aprovechables (61 del lote Tripo 02 de Codex,
`88617fa`, y 4 del lote Tripo 01, `64fcc94`) queden preparados y funcionando en el motor, incluidos los de
biomas futuros. Además, que se puedan inspeccionar, animar y comprobar uno a uno.

### El laboratorio (`laboratorio.html`, `src/laboratorio/`)

- Página aparte con el mismo motor del juego: el actor, el renderizador de armas, `faunaOrganica` y los
  materiales de `matlib`. No toca la partida ni las ranuras de guardado.
- Se entra por *Ajustes → Desarrollador → 🔬 Laboratorio de modelos*, o directamente con
  `laboratorio.html?m=<archivo>`.
- **Lista** de los 65 modelos, agrupada y filtrable por estado:
  - **En el juego** (8): funciona en la partida.
  - **Listo** (55): preparado y probado en el motor, pero apagado en la partida hasta que se decida dónde
    aparece.
  - **Reserva** (2): las variantes P2 sin textura de Mateo y Marea. No son los personajes finales.
- **Ficha** de cada modelo: qué es, cómo se ha preparado, triángulos, archivo, y estadísticas si es un arma.
- **Barra de animaciones** de cada tipo, que se pueden probar una a una. El suelo se mueve a la velocidad real
  de la marcha, así que se ve si los pies patinan.
- **Visor**: arrastrar para girar, pellizcar o rueda para acercar, doble toque para reencuadrar. Casilla para
  ver la malla en alambre.
- `sw.js` no precarga ni el laboratorio ni el lote: sólo se descargan si se abren.
- `tools/m13b/lab-recorrido.mjs` recorre los 65 modelos con todas sus animaciones. Saca una captura de cada uno
  y un informe JSON con errores, triángulos y llamadas de dibujo.

### Cómo se ha preparado cada familia (sin Tripo, sin créditos)

| Familia | Modelos | Tubería | Esqueleto | Animaciones |
|---|---|---|---|---|
| Armas y escudos | 14 | `tools/m13b/armas.mjs` (B.2) | — | en la mano: reposo, guardia, combinación, golpe pesado, tensar, cubrirse |
| Personas, armaduras de cuerpo entero y criaturas bípedas | 27 | `tools/m13b/cuerpos/rig.py` | 65 huesos del protagonista | las 12 humanas: andar, trotar, correr, agacharse, sentarse, esquivar, golpe, agotamiento, muerte… |
| Cuadrúpedos | 8 (+ lobo) | `tools/m13b/cuadrupedos.mjs` | 12 huesos del lobo (`faunaOrganica`) | paso, trote y galope sin deslizar, acecho, mordisco, salto, comer, descansar, golpe, muerte |
| Aves, libélula y serpiente | 4 | `tools/m13b/estaticos.mjs` + `src/criaturasT2.js` | propio, creado al cargar | ave: 8 · libélula: 6 · serpiente: 7 |
| Estatua y piezas del «conjunto» | 1 + 4 | `tools/m13b/estaticos.mjs` | ninguno (decorado) | quieta / girar |
| Cofre y mochila | 2 | M13.5 | bisagra / espalda | abrir y cerrar / con arco y lanza |

**Bípedos (`tools/m13b/cuerpos/`).** Es la tubería de `tools/tripo01` (Mateo, Iria, Marea), generalizada:
1. `prep.mjs` orienta el modelo a +Z y lo apoya en el suelo.
   - `corte` quita la peana (minotauro del martillo).
   - `objetivo` junta las mallas y simplifica respetando las costuras de UV. El licántropo pasa de 3 mallas
     y 97 948 triángulos a 23 994.
2. `adivinar.py` estima la entrepierna, las axilas, el cuello y los hombros sobre la silueta. Las fórmulas
   están calibradas con las medidas a mano de Mateo e Iria.
3. `medir.py` ajusta las articulaciones. Es una copia tolerante de `fit.py`, con anchos relativos y repuestos
   cuando una franja falla.
4. `skel.py` monta la pose en los marcos del actor. Si una mano sale girada más de 100°, se usa «sin giro».
5. `weights.py` calcula los pesos por calor en Blender. Hay dos repuestos nuevos:
   - una malla vóxel intermedia;
   - por último, pesos por distancia a los huesos.
6. `build.mjs` monta el GLB final: una sola calidad (el atlas de 640 px no aguanta más reducción) y metal a 0
   salvo en las armaduras.

Para corregir una estimación, `cuerpos.json` guarda la altura en metros y los `ajustes` de cada modelo
(cuernos, alas o coronas que se confundían con brazos). Salida: `models/tripo02/juego/cuerpos/<archivo>.glb`,
27 cuerpos, unos 12 MB. En el motor: `p.cuerpoT2 = '<archivo>'` (`src/tripo01.js`, `CUERPOS_T2`).

**Cuadrúpedos (`tools/m13b/cuadrupedos.mjs`).**
- Medición automática:
  - patas, por la división mediana de los vértices cercanos al suelo;
  - lomo y cruz;
  - escala, para que el tronco mida lo que el del lobo.
- Comprobación: con el lobo da los mismos valores que se midieron a mano.
- Escribe `models/tripo02/juego/<id>.glb` con dos niveles de detalle (`Cuerpo` / `Distancia`).
- Las fichas están en `src/tripo02.js` (`t2.fauna.<id>`: anatomía, pasos, salto). `entradaT2(id)` se la da a
  `wild05(spec, entrada)`.
- Siguen en `estado: 'reserva'` y sin `especie`, para que la partida no cambie.

**Aves, libélula y serpiente (`src/criaturasT2.js`).**
- `estaticos.mjs` deja cada malla orientada y en metros.
- Al cargarla, el módulo mide la malla, crea los huesos y calcula los pesos:
  - **ave**: cuerpo, cuello, cabeza, alas, patas y cola;
  - **libélula**: cuerpo, cabeza, 4 alas en contrafase y cola de dos tramos;
  - **serpiente**: el anillo del suelo quieto y una cadena de 6 huesos hasta la cabeza.
- La animación es procedural y se elige por nombre: `update(nombre, t, dt)`.
- El mismo archivo carga la estatua del arquero y las cuatro piezas del «conjunto», separadas por franjas:
  armadura expuesta, espada, escudo y capa.

### Comprobado (automático, Chrome sin pantalla con SwiftShader)

Nada de esto se ha probado en un móvil físico, y no se dan cifras de rendimiento móvil.
- `rig.py`: 27 de 27 cuerpos montados sin fallo.
- `lab-recorrido.mjs`: los **65 modelos** cargan y prueban sus **600 animaciones** (todas las de la barra de
  cada uno) sin ningún error de JavaScript ni fallo de carga. Se hizo en dos tandas: la primera se cortó tras 55
  modelos, al llegar al límite de 30 minutos de las tareas en segundo plano, y la segunda probó los 10 que
  faltaban. Muestras en `cap/lab-muestra.jpg` y `cap/lab-criaturas.jpg`.
- Encuadre: cada modelo empieza en el mismo ángulo. Lo grande (criaturas de más de 1,95 m, animales, aves y
  serpiente) se encuadra entero por encima de la barra de animaciones.
- Capturas por animación de las aves, la libélula, la serpiente, la estatua, el conjunto, el licántropo, el
  leopardo, el ciervo, el explorador y el demonio alado: se mueven sin romperse y sin errores de JavaScript.

- Regresión del juego después de estos cambios: `test-sectors` (8 semillas, Región 1 idéntica), `test-oldsave`
  (partida guardada con el código de producción `40c1c2c` y continuada con este), `test-mobile`, `test-combate`,
  `test-dev`, `test-devtools`, `test-species` (41/41), `test-criaturas` (40/40), `test-slots` (22/22; el
  cooperativo no toca las ranuras), `test-title-after-run` y `test-m12-movil`: todos correctos, sin errores de
  JavaScript.

### Pendiente y límites conocidos

- **Manchas en los bordes de las islas de textura.** Los atlas de Tripo son de 640 px, con cientos de islas
  sin margen. Se nota un poco en algunos cuerpos de cerca. El arreglo es volver a hornear la textura con
  margen (como `hornear.py` hizo con la mochila).
- **Articulaciones aproximadas** en las criaturas de forma rara (oyente, aleta glacial, entidad de hielo,
  corona nocturna). Funcionan con las animaciones humanas, pero un codo o una rodilla pueden no caer donde un
  artista los pondría. Se corrigen con `ajustes` en `cuerpos.json`.
- **Integración en la partida.** Que estos cuerpos y animales aparezcan como PNJ, enemigos o fauna de un bioma
  le corresponde al otro equipo (mundo, IA, ecosistema).
  - Bípedos: poner `cuerpoT2` en el estado del actor.
  - Cuadrúpedos: dar `especie` a la ficha `t2.fauna.<id>`.
  - Aves, libélula y serpiente: `cargarCriaturaT2(id)` y `update(nombre, t, dt)`.
  - Nada de esto está encendido en la partida.
- **Armaduras como objeto vestible (B.3).** Las 5 armaduras y el traje ya animan como cuerpo entero. Falta
  darles su ficha en el catálogo, sin tocar las partidas guardadas.

- **Procedencia.** Todas las copias de `models/tripo02/juego/` salen de los GLB del lote de Codex (`88617fa`),
  generados con la cuenta de Tripo del propietario. Los originales no se modifican y no se ha gastado ningún
  crédito. Antes de distribuir el juego comercialmente hay que documentar el permiso de uso de cada pieza, como
  pide el README de Codex. Las variantes P2 sin textura siguen en reserva.

**Archivos que pueden chocar con el otro equipo.**
- Sólo añaden: `src/tripo02.js` (fichas `t2.fauna.*`, `entradaT2`) y `src/faunaOrganica.js` (parámetro
  opcional `forzado` en `wild05` / `malla`).
- Cambia el comportamiento: `src/tripo01.js` (`quien()` mira primero `p.cuerpoT2`).
- Una fila en `index.html` y una línea en `src/ui.js` para el botón del laboratorio.
