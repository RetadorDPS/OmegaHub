# M14 · Gran actualización de jugabilidad — registro de la misión

Encargo literal: `docs/continuidad/misiones/M14_gran_actualizacion_jugabilidad.md` (recibido el 21-dic-2026).
Producción autorizada directamente (§1). Antes de publicar: regresión, `sw.js` con versión nueva, partidas protegidas (`test-oldsave`) y versión anterior recuperable.

Las pruebas de este documento se han hecho con **Chrome sin pantalla y SwiftShader** (render por software). **Nada se ha probado aún en un móvil físico.**

## Fases (§25)

| Fase | Contenido | Estado |
|---|---|---|
| M14.1 | Integración, auditoría, protagonistas obsoletos (§8) y primer piso (§2) | **en producción** (sw `f7c8-m14-1b`, `ecb62f4`, `dpl_5ZJhAqzn…`) |
| M14.2 | Locomoción, escaleras, saltos y escalada (§3–§5) | escaleras y escalada **en producción** (sw `f7c8-m14-2`, `8f32e9c`, `dpl_En1HfKgcu6kCT3yfzT5JvjTsCJHN`, verificado en el dominio; vuelta atrás `dpl_5ZJhAqzn…`); siguen escalas de mano, pasos estrechos y locomoción |
| M14.3 | Cámara y sus ajustes (§6) | pendiente |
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
