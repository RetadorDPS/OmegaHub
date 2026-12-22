# M14 · Gran actualización de jugabilidad — registro de la misión

Encargo literal: `docs/continuidad/misiones/M14_gran_actualizacion_jugabilidad.md` (recibido el 21-dic-2026).
Producción autorizada directamente (§1). Antes de publicar: regresión, `sw.js` con versión nueva, partidas protegidas (`test-oldsave`) y versión anterior recuperable.

Las pruebas de este documento se han hecho con **Chrome sin pantalla y SwiftShader** (render por software). **Nada se ha probado aún en un móvil físico.**

## Fases (§25)

| Fase | Contenido | Estado |
|---|---|---|
| M14.1 | Integración, auditoría, protagonistas obsoletos (§8) y primer piso (§2) | **en producción** (sw `f7c8-m14-1b`, `ecb62f4`, `dpl_5ZJhAqzn…`) |
| M14.2 | Locomoción, escaleras, saltos y escalada (§3–§5) | escaleras y escalada en producción desde `8f32e9c`; **pasos bajos, locomoción sin patinar, traspaso de peso y manos en el canto a 30 FPS: sw `f7c9-m14-3`** (ver «Publicación de M14.2 (cont.) + M14.3»). Pendiente: escaleras de mano con peldaños (no hay ninguna en el mundo: §4 sin objeto todavía), pasar de lado y reptar (no hay clips ni pasos que lo pidan) |
| M14.3 | Cámara y sus ajustes (§6) | **en producción: sw `f7c9-m14-3`, `249f353`, `dpl_BbajathHudFhjuuqdDVo5x3KWNeS`** (vuelta atrás `dpl_7eTkodpj4LA3N5EWMjkpqnMYYJk6`): cámara por situación (explorar, correr, paso bajo, trepar, escalera, combate y arco, medidas fotograma a fotograma), paso bajo, seguimiento exponencial, arco, cambio de objetivo fijado y Ajustes → Cámara con valores predeterminados |
| M14.4 | Agarres de arcos, lanzas, espadas, hachas, escudos y bastones (§9–§11) | pendiente |
| M14.5 | Sujeciones corporales y armaduras modulares (§12, §13) | pendiente |
| M14.6 | Criaturas Tripo en partida y el Verdugo (§7, §14, §15) | pendiente |
| M14.7 | Combate (§16) | pendiente |
| M14.8 | Efectos visuales y sonoros (§17) | pendiente |
| M14.9 | Botín (§18) | pendiente |
| M14.10 | Inventario 3D y presentación de hallazgos (§19, §20) | pendiente |
| M14.11 | Controles táctiles y supervivencia (§21, §22) | pendiente |
| M14.12 | Optimización, pruebas visuales y entrega (§23, §24, §26) | pendiente |

## Publicación de M14.1 y otra sesión en paralelo

Al ir a publicar, producción ya no era `d043f19`: otra sesión (rama `claude/funny-edison-k3a4i4`, misión EXP-01C) había
publicado tres versiones; la activa era `913265f` («Retirar Umbral y llevar braseros, ondas y halo del farol a la partida
original», SW `f7c7-exp01b-luz1`). Para no borrar su trabajo:
- se fusionó **exactamente** `913265f` (lo publicado) en M14.1 → `ecb62f4`. Sus commits posteriores marcados [WIP]
  (`7c4aa2b`, `6efc3ff`…) **no** se incorporaron: no estaban publicados y siguen en curso;
- único conflicto: `sw.js` → versión nueva `f7c8-m14-1b` (distinta de las dos);
- regresión sobre la fusión (SwiftShader): m14-protagonista, sectors, hundido, title-after-run, mobile, slots, combate, dev,
  mapa-pisos, vertical (16/0), parkour (47/0), stream-gate, refugios (30/0) en verde; **oldsave desde producción
  `913265f`**: mundo, Región 1, posición, objetos (109) y criaturas (406) intactos, re-guardado en el formato nuevo;
- publicado `dpl_5ZJhAqznZDSKXceaACR8crFuvngN` y comprobado en el dominio: `sw.js` = `f7c8-m14-1b`, `src/tripo01.js` de
  M14.1 y `src/data/surfaces.js` de EXP-01C presentes. Versión recuperable: `dpl_6ps3Qk3BLrVLFdCxu1XxbCgLLbKp` (`913265f`).

**Aviso para la otra sesión:** si vuelve a publicar desde su rama sin fusionar `ccr-7cc92560-h40v46`, se pierde M14.
Y al revés: cada publicación de M14 comprueba antes la versión activa y fusiona lo que haya.

## M14.1 · protagonistas obsoletos y Piso 1

**§8 · protagonistas obsoletos.** El explorador procedimental (el muñeco de antes de Mateo e Iria) ya no se elige ni se ve:
- `src/tripo01.js`: `IDENTIDADES` sólo tiene a Mateo e Iria. Una partida o ensayo con `explorador` guardado pasa a Mateo. `quien()` siempre devuelve un cuerpo.
- Carga **ligera primero** (`Mateo-m`/`Iria-m`, luego la buena). Si la buena no llega se queda la ligera. Sólo si fallan las dos aparece el explorador, como último recurso.
- Mientras el cuerpo no está, el actor se oculta en lugar de enseñar el explorador. Cuando llega aparece con un fundido de 350 ms.
- `src/game.js startRun`: si el protagonista no está listo, fundido a negro con «Preparando a Mateo…» hasta que llega (como mucho 9 s). La carga se adelanta desde el menú (`precargarTripo` en `main.js`/`ui.js`).
- `tools/test-m14-protagonista.mjs`: carga lenta (actores 3 s, Iria 6 s), partida antigua sin `personaje`, Mateo de alta calidad caído (404) y ensayo con `explorador` guardado. Se muestrea cada 100 ms qué cuerpo se ve: **0 fotogramas** con el explorador o el muñeco procedimental fuera de la intro.

**§2 · todo lo construido es el Piso 1.** `src/data/floors.js`: Piso 1 «El Laberinto» = superficie (R1–R3) + subsuelo (R4, Bosque Hundido, primera zona). Los futuros pisos pasan a ser 2–5. El mapa dice «superficie / subsuelo» (`mapview.js`, `diag.js`). La generación no cambia: `test-hundido` comprueba «partidas intactas».

**Regresión de M14.1** (26 pruebas sobre la instantánea; resumen en el commit):
- en verde: m14-protagonista, sectors (Región 1 idéntica), vertical, parkour, mobile, combate, slots, species, dev, title-after-run, m12-movil, mapa-pisos, verdugo, r3, refugios, vestido, explore, hollows, expansion, ecoprep, acustica, stream-gate, hundido y oldsave (partida de producción `c29ee80` cargada en M14.1: mundo, posición, piezas, objetos y criaturas intactos);
- criaturas (39/40) y camara (salto) fallaron una vez con la máquina cargada y pasaron al repetirlas (40/40, «vuelve a 0,005 m»);
- **biomes falla igual en producción** (`c29ee80`): «otra vuelta por los 5 biomas sin fugas de geometría» (+31 geometrías netas en producción, +16 aquí). Fallo antiguo: queda apuntado para arreglarlo en M14.12;
- camwall completo pasa de 30 min con los 19 sectores; con `--quick` (61 guiones): **TODO EN VERDE**.

## M14.2 · escaleras (§4) y escalada (§5)

**Escaleras: peldaños de verdad.** Antes cada escalón subía 0,4 m de golpe (`VERT.rise`) y el cuerpo saltaba.
- `src/vertical.js`: cada tramo lleva `sub` (medios peldaños: 2n+1 contrahuellas de ≈0,2 m en lugar de n de 0,4).
  `src/parkour.js`: `subAltura` (altura del medio peldaño bajo un punto), `groundAt`/`sueloAt`/`standingOn` la usan,
  `rampaAt` (rampa continua, suavizada en las puntas) y `blocked()` mide contra el medio peldaño, no contra el tramo
  entero (antes, corriendo escaleras arriba, el cuerpo se frenaba cada 4–5 fotogramas). La física no cambia fuera de
  las escaleras (`test-vertical`, `test-parkour`).
- `src/parkour3d.js`: los tramos se dibujan con sus medios peldaños y su mamperlán.
- `src/render3d.js`: en escalera el cuerpo sigue la rampa (sin escalones en la altura visual); fuera, como antes.
- `src/actor3d.js pisarSuelo`: cada pie busca su peldaño (`userData.suelo`), el cuerpo baja lo que pida el pie más
  bajo (la pierna de apoyo se flexiona) y la otra rodilla se dobla con IK de dos huesos. El pie **sube al instante**
  cuando su suelo sube (nunca se mete en el peldaño) y baja suavizado, menos cuanto más deprisa se va. Va al **tiempo
  del juego** (`userData.tJuego`), no al reloj: antes, a 60 FPS, el suavizado llegaba tarde y el pie de apoyo se
  hundía hasta 10 cm; las pruebas no lo veían porque cada fotograma de prueba tardaba ~70 ms de reloj.
- `tools/test-m14-escaleras.mjs`: casa y escalinata, andando y corriendo, subiendo y bajando, con espada, lanza, arco,
  escudo y la armadura más pesada (Forjado de Brann, 19 kg): exceso de bote del cuerpo, tirones entre fotogramas,
  contrahuella ≤ 0,21 m y holgura del pie de apoyo respecto al llano. Capturas en `docs/m14/escaleras/`.

**Escalada con contactos reales.** `src/actor3d.js treparPose` (después de la animación y de `pisarSuelo`):
- **Trepar**: cada mano y cada pie se agarra a un asidero **dibujado** (las columnas y filas de `climbFace`:
  a0+0,45+0,7·i a lo largo de la cara, 0,45+0,55·j de alto; en las torres, travesaños de 0,62 m donde caben las dos
  manos). El asidero es de mundo: la mano no resbala mientras el cuerpo sube. Se mueven por **parejas diagonales y por
  turnos** (mano izq. + pie der. / mano der. + pie izq.), con arco separándose de la pared, anticipando el movimiento.
- **Colgarse**: las manos van al canto (alcanzándolo desde donde estén) y los pies buscan el muro; **subir el borde**
  y **subirse a una plataforma**: las manos se quedan en el canto hasta que el cuerpo pasa por encima y entonces los
  brazos empujan hacia abajo; **muro bajo**: la mano izquierda se planta en lo alto, en medio del recorrido.
- **Alcance**: si una mano no llega a su agarre (la animación base no sabe dónde está el canto), el esqueleto entero se
  desplaza lo justo hacia él (máx. 0,7 m, suavizado): sube al colgarse, se acerca y queda bajo al subirse a una
  plataforma, se agacha sobre el muro bajo. Al empujar vuelve poco a poco a su sitio.
- Todo va al tiempo del juego y la velocidad del cuerpo sale de la física, no de la altura visual suavizada (antes el
  resultado cambiaba de una ejecución a otra).
- `tools/test-m14-escalada.mjs`: error de IK, manos sobre el plano de la pared, deslizamiento de la mano que sujeta,
  alternancia de parejas, manos en el canto (colgado y plataforma), apoyo en el muro bajo. Capturas laterales en
  `docs/m14/escalada/`.

**Regresión de M14.2** (Chrome sin pantalla y SwiftShader; nada en un móvil físico): m14-escaleras 55/55, m14-escalada 10/10,
vertical 16/0, parkour 47/0, sectors (Región 1 idéntica), mobile, title-after-run, m14-protagonista, hundido 16/0, slots 22/0,
combate, refugios 30/0, stream-gate, mapa-pisos 8/0, dev, camwall `--quick` (61 guiones) TODO EN VERDE, y **oldsave desde la
producción `ecb62f4`**: mundo, Región 1, posición, objetos (110) y criaturas (398) intactos, re-guardado en el formato nuevo.

## M14.2 (cont.) · pasos bajos (§5) y locomoción (§3)

**Pasos bajos sin atravesar el techo.** Todos los pasos para pasar agachado del mundo (cobertizo hundido, losa, tronco,
túnel y rastrillo) tienen el techo a **1,05 m**. Antes se cruzaban con la animación de andar agachado sin más, y la cabeza
(1,14 m), la mochila (1,30), la lanza (1,39) y el arco (1,37) se metían en el techo.
- `src/player.js`: `p.techo`, la altura libre sobre el cuerpo y un paso por delante y por detrás (`pk.ceilAt`).
- `src/actor3d.js agacharseBajo` (después de `pisarSuelo`): cada fotograma mide la coronilla, la mochila y lo que va a la
  espalda (escudo, arco, lanza, carcaj) sobre sus **vértices reales**, contra el techo menos 9 cm. Se adapta poco a poco:
  - primero **tumba lo largo** de la espalda: una búsqueda en dos ejes, delante y detrás y a cada lado, deja cada pieza
    donde menos sobresale;
  - después **inclina el tronco** desde la cintura; la cabeza se levanta algo para seguir mirando al frente;
  - si aún no basta, **dobla más las rodillas**; los pies siguen apoyados porque `pisarSuelo` baja el cuerpo y levanta
    los pies lo mismo.

  Entra deprisa y se suelta despacio al salir.
- No hay animación de reptar ni de ir de lado en la librería. Con 1,05 m basta ir muy agachado, y así se ha hecho. Tampoco
  hay en el mundo rendijas para pasar de lado: no se ha inventado ninguna.

**Locomoción sin patinar.** Se midió en la partida el resbalón del pie apoyado: talón o punta, a menos de 6 cm del suelo, con
signo, a lo largo del cuerpo.
- Andar (1,4 m por ciclo) y agachado (1,5) ya cuadraban.
- Al **trotar y correr** el pie resbalaba hacia atrás a **2,2 y 2,6 m/s**: la animación iba demasiado deprisa para la
  velocidad.
- Barriendo la zancada, el cero está en **5,75 m** (trote) y **6,2 m** (carrera), frente a 3,7 y 4,7 antes (`src/gait.js
  STRIDE`). Ahora el pie apoyado se queda clavado: mediana de 0,02 m/s al trotar y 0,01 al correr.

**Traspaso de peso.** Al arrancar o acelerar el tronco se adelanta, hasta 0,14 rad. Al frenar se echa atrás, hasta −0,11 rad,
y el cuello lo compensa. Va suavizado y sólo actúa en marcha libre: no en guardia, ataque, esquiva, agachado ni en el aire.

`tools/test-m14-locomocion.mjs` (capturas en `docs/m14/locomocion/`) comprueba:
- el resbalón del pie en andar, trote lento, trote, carrera, agachado y curvas andando y corriendo;
- el tronco al arrancar, al frenar y parado;
- en los cuatro pasos bajos del piso 0, con mochila, machete, arco, lanza y escudo: que se cruzan agachado, que nada pasa
  del techo, que los pies siguen apoyados y que el cuerpo recupera su postura al salir.

**Manos en el canto y en lo alto del muro, a 30 FPS de verdad.** La prueba de escalada daba fotogramas de 1/30 s al juego,
pero no al reloj del render, y la máquina lenta hacía cada fotograma «largo». Al fijar también ese reloj a 30 FPS, como
en un móvil, **la versión publicada fallaba**:
- muro bajo: la mano se quedaba a 0,20 m de lo alto;
- plataforma: la mano derecha, a 0,09–0,12 m del canto.

Hasta ahora lo tapaba la lentitud de la máquina. Se ha corregido en `src/actor3d.js treparPose`:
- **Medir sin arrastrar el fotograma anterior.** Al calcular cuánto le falta a cada mano, el esqueleto aún llevaba puesta
  la corrección del fotograma anterior: sólo se pedía el resto y la corrección iba a la zaga u oscilaba. Ahora el
  esqueleto vuelve a su base antes de medir.
- **Las dos manos a la vez.** La corrección cumple las dos, eje por eje; antes sólo la mayor.
- **Hombros nivelados en el canto.** El clip de subir lleva el tronco ladeado, con el hombro derecho hasta 24 cm más alto.
  Con las dos manos en un canto horizontal, el tronco se endereza desde la cintura, sólo hasta nivelarlo.
- **Muro bajo como una valla.** La mano se apoya mientras el cuerpo sube (antes, en lo más alto, donde el hombro queda a
  0,7 m y no llega) y el tronco se vuelca hacia ella hasta 1,15 rad. Así hace falta hundir menos el cuerpo: máximo 0,58 m
  frente a 0,67, y los pies no se meten en el muro.
- **Seguimiento rápido al saltar y al subir.** El hombro sube 10–14 cm por fotograma, y ahí la corrección le sigue más
  deprisa.
- **Trepar por turnos de verdad.** Para elegir qué pareja se mueve (mano izquierda con pie derecho, o mano derecha con
  pie izquierdo), ir adelantado en el sentido de la marcha ya no cuenta como error: quien va por delante espera. Antes,
  a 30 FPS, la misma pareja repetía 2 de cada 8 cambios: izq · der · der · izq · der · izq · izq · der. Ahora alterna
  siempre, con un asidero por paso.
- **Al acabar no hay hundimiento.** Terminada la acción ya no se pide alcance: antes el cuerpo bajaba de golpe en el
  primer fotograma en el suelo.

Resultado, a 30 FPS exactos: plataforma, las dos manos a 0,00 m del canto en el primer tercio; muro bajo, la mano a 0,00
m de lo alto entre el 18 % y el 42 % del salto.

Además, el protagonista se anima al ritmo del juego mientras éste avanza (`render3d.js _animateCharacter`). Antes iba al
reloj: con menos de 20 FPS, durante el «hitstop» o con la cámara lenta, las transiciones entre clips iban por delante de
la física. Con el juego quieto (intro, pausa, muerte) sigue al reloj, como antes.

## M14.3 · cámara para cada momento (§6)

**Situaciones.** `tools/test-m14-camara.mjs` juega cada una en la partida y mide fotograma a fotograma:
- que se vea al personaje: cabeza, tronco y cadera dentro de la imagen y sin tapar;
- que la cámara no esté dentro de un muro;
- que no tiemble: segunda diferencia del vector cámara→cuerpo;
- y lo propio de cada situación.

| Situación | Resultado (SwiftShader) |
|---|---|
| explorar andando, correr, correr girando | personaje visto 100 %, temblor ≤ 0,024 |
| paso bajo (losa de 1,05 m) | visto 100 %, la cámara baja **antes** de entrar (a 0,77 m) y se queda a 3,9 m sin meterse en el cuerpo |
| trepar | visto 100 %, el canto de arriba en la imagen |
| escalera (casa) | visto 100 %, temblor 0,009 |
| combate | visto 100 %, el rival en la imagen |
| arco apuntando | la mira libre y el personaje a un lado |

**Arreglos de la cámara**
- **Paso bajo.** Antes el barrido de seguridad tocaba la losa, la cámara se metía en el cuerpo y lo ocultaba, con un temblor
  de 2,6. Ahora mira el techo un poco por delante y por detrás del cuerpo, y donde está la propia cámara, y se pone por
  debajo con margen.
- **Seguimiento.** Era lineal con el tiempo del fotograma; en un fotograma largo saltaba de golpe un metro al correr. Ahora es
  exponencial y el resultado no depende de los FPS.
- **Arco.** Cambia de hombro cuando hay pared a la derecha y sitio a la izquierda, o si se elige el hombro izquierdo en Ajustes.
- **Objetivo fijado.** Un barrido rápido de la cámara hacia un lado (0,35 rad en menos de 0,3 s) pasa a la criatura más
  cercana por ese lado. Mover la cámara despacio no lo suelta ni lo cambia.

**Ajustes → Cámara y movimiento** (se guardan con la partida de ajustes, no con las partidas):
- sensibilidad general, horizontal y vertical, por separado;
- invertir el eje X (además del Y);
- campo de visión, de 80 a 125 %;
- hombro: automático, derecho, izquierdo o centrado;
- intensidad del seguimiento, de suave a firme;
- además, los que ya había: distancia, altura, vibración y asistencia;
- botón **«Restaurar la cámara a sus valores predeterminados»** (`Store.CAM_DEFAULTS`).

## Regresión y publicación de M14.2 (cont.) + M14.3

**El entorno va la mitad de rápido que en la sesión de M14.2.** Varias pruebas antiguas esperaban la partida 5–8 s o
muestreaban ventanas fijas, y desde M14.1 la partida espera al protagonista hasta 9 s.
- Se comprobó que **la versión publicada (`8f32e9c`) fallaba igual** aquí: carga de 4,5–5,4 s, menú → partida unos 10 s,
  cuerpo visible tras la intro a unos 35 s.
- Se ampliaron sólo los plazos, sin tocar lo que se comprueba:
  - `test-mobile`, `test-ai`, `test-parkour`, `test-audio`, `bench-fps` y `shots-parkour`: espera de inicio a 30 s;
  - `test-ai` y `test-camara`: `protocolTimeout` a 15 min;
  - `test-m14-protagonista`: muestreo de 60 s;
  - `test-dev`: miniaturas a 300 s.
- `test-m14-escalada` da ahora fotogramas de 30 FPS también al reloj del render. Gracias a eso salieron los fallos
  reales de las manos al trepar, explicados arriba.
- `test-camara` («seguimiento suave por un pasillo»): el personaje avanzaba 1/30 s por fotograma, pero la cámara
  seguía con el tiempo real entre fotogramas. Bajo carga, eso fabricaba tirones que en el juego no existen, donde los dos
  avanzan con el mismo tiempo. Ahora los fotogramas son de 30 FPS también para la cámara.
- **Toques del minimapa y del mapa** (`src/ui.js`, `src/mapview.js`): un toque cuenta si dura menos de 450 ms. Se medía
  con la hora en que se ejecutaba el manejador, así que un fotograma largo entre bajar y subir el dedo convertía un toque
  corto en una pulsación. Ahora se mide con la hora de los propios eventos.
  - En este entorno, el navegador automatizado tarda unos 2 s en entregar cada toque, porque espera al fotograma por
    software. Por eso `test-parkour` §20 (multitáctil del minimapa) fallaba aquí, **también en la versión publicada**, y
    al romperse la prueba no llegaban a ejecutarse los §21–23 del mapa.
  - Ahora la prueba pone a cada toque la hora en que ocurre, según sus propias esperas, como hace el sistema en un móvil:
    **47/47**.

**Fusión con la producción de la otra sesión.** Al ir a publicar, la producción activa era `9711e95` (EXP01C.13, rama
`claude/funny-edison-k3a4i4`, `dpl_7eTkodpj…`), que ya incluía nuestro `8f32e9c`. Se fusionó exactamente ese commit:
- dos conflictos, `src/ui.js` (se conservan las dos llamadas, `camFill` y `gcSet`) y `sw.js`;
- versión nueva del service worker: **`f7c9-m14-3`**;
- el resto de la regresión de abajo se repitió sobre la fusión;
- `MazeRunner.html` (el archivo único) es el que generó EXP-01C y no lleva estos cambios.
- Regresión repetida sobre la fusión (Chrome sin pantalla con SwiftShader):
  - todo en verde: sectors (Región 1 idéntica), m14-escalada 10, m14-camara 42, m14-escaleras 55, m14-locomocion 29,
    parkour 47, vertical 16, controls6b 17, hundido 16, slots 22, title-after-run, **exp01c 16/16**, m14-protagonista,
    loco, combate, mobile, ai, camara, refugios 30, stream-gate, mapa-pisos 8, dev;
  - **oldsave 9/9** con la partida guardada en `9711e95` (la producción de antes);
  - camwall no se repitió: es el resultado de abajo, sobre nuestro código antes de fusionar. EXP-01C no cambia la
    geometría que mira la cámara, sólo el tinte de las trampillas, el cielo y los materiales.

Resultados (Chrome sin pantalla con SwiftShader; **nada en un móvil físico**):

| Prueba | Resultado |
|---|---|
| m14-locomocion | 29/29 |
| m14-camara | 42/42 |
| m14-escaleras | 55/55 |
| m14-escalada | 10/10 (a 30 FPS exactos) |
| sectors (Región 1 idéntica, 8 semillas) | OK |
| oldsave (partida de `8f32e9c` → esta) | 9/9 |
| loco, combate, ai, mobile, dev, stream-gate | OK |
| m14-protagonista | todo OK |
| vertical | 16/16 |
| controls6b | 17/17 |
| hundido | 16/16 |
| slots | 22/22 |
| refugios | 30/30 |
| mapa-pisos | 8/8 |
| title-after-run | OK |
| parkour | 47/47 (con los §20–23 del minimapa y el mapa) |
| camara (cámara de C2–C4, farol, capturas) | 26/26 |
| camwall `--quick` (23 escenarios junto a muros, esquinas, escaleras, subsuelo y 4 proporciones de pantalla) | 0 de 7246 fotogramas con el plano cercano en un sólido, la cámara tras un sólido o dentro del cuerpo |
| audio | 3 fallos, **los mismos que da la versión publicada**: pisadas `played:0`, voces `missing:170`, marcas de sonido 0 |

**Publicado.** `249f353` (fusión de `5d61a74` con `9711e95`) en producción: `dpl_BbajathHudFhjuuqdDVo5x3KWNeS`. El dominio
sirve `sw.js` con `VERSION = 'f7c9-m14-3'`, comprobado con la herramienta de Vercel. Para volver atrás:
`dpl_7eTkodpj4LA3N5EWMjkpqnMYYJk6` (`9711e95`, EXP01C.13). **Sin probar en un móvil físico.**
