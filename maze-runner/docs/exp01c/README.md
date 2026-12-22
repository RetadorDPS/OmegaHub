# EXP-01C · Reconstrucción gráfica profesional · informe de entrega

Encargo literal: [`docs/continuidad/misiones/EXP01C_reconstruccion_grafica.md`](../continuidad/misiones/EXP01C_reconstruccion_grafica.md) · checkpoints: [`docs/continuidad/checkpoints/EXP01C.md`](../continuidad/checkpoints/EXP01C.md) · rama `claude/funny-edison-k3a4i4`.

**Cómo se ha medido.** Todo lo que aparece aquí está medido en el contenedor de los agentes: Chrome sin GPU (SwiftShader, WebGL por software), 1280×640, perfil Alto salvo que se diga otra cosa, semilla `20261221`, Mateo, hora fija. Las escenas salen de los datos del mundo y no del azar (`tools/shots-exp01c.mjs`). **Nada está medido en un teléfono físico.** Los milisegundos sirven para comparar versiones entre sí; no son los FPS de un móvil. Las llamadas de dibujo, los triángulos, las texturas y los programas sí se trasladan tal cual.

El reparto con la M14 se ha respetado: esta misión no ha tocado personajes, animación, cámara del jugador, armas, armaduras, inventario, criaturas, combate ni controles. Las escaleras siguen con peldaño 0,4 y paso 0,42. La M14.1 del otro Claude está integrada (`5072af8`), y con ella pasan `test-m14-protagonista`, `test-exp01c`, `test-hundido` y `test-sectors`.

## 1. Versión de producción

Ver §13 (se rellena al desplegar).

## 2. Commit activo

Ver §13.

## 3. Comparaciones antes / después

Hay 21 escenas con el «antes» arriba y el «después» abajo, cada una con sus llamadas y triángulos, en [`comparacion/`](comparacion/). Se regeneran con `python3 tools/exp01c/comparar.py`. Las capturas sueltas están en [`antes/`](antes/) (servidas desde la instantánea anterior a la EXP-01C) y [`despues/`](despues/), cada carpeta con su `medidas.json`.

| Escena | Qué cambia a la vista |
|---|---|
| `galerias`, `galerias-colosos` | Caliza y mampostería fotográficas (Poly Haven) a escala física, con relieve y rugosidad. Desaparece el seto de neón al pie de los muros (era el musgo calcomanía) y las rosetas de hojas en rejilla (eran lianas con el atlas de copas). |
| `colosos` | La estatua ya no es una campana gris azulada flotando: el manto se recoge en los pies sobre una cornisa del pedestal, y la piedra es la arenisca del sector. |
| `corredor-r1` | La piedra verde de la R1 deja de tener los bloques al doble de su tamaño real. La R1 lógica es idéntica (`test-sectors`). |
| `area-*` | Cielo con nubes; muros del Área con su propio material (antes, camuflaje verde). |
| `umbral` | Haces de luz como degradado (antes eran placas rectangulares); verdes menos saturados. |
| `bosque-hundido` | Luz de hongos más alta: el suelo ya no queda negro con la linterna. Bastante menos coste (§5). |
| `lluvia-*` | La lluvia no cae bajo techos, balcones ni arcos; suelos y muros mojados (más oscuros, charcos y brillo) que se secan despacio. |
| `*-noche` | Luna con mares y halo, estrellas que titilan. |

## 4. Capturas y vídeos

- Capturas: [`antes/`](antes/), [`despues/`](despues/), [`comparacion/`](comparacion/).
- Vídeos reales del juego (la partida corre a paso fijo y se graba fotograma a fotograma; no hay montaje): `despues/video-*.mp4`, hechos con `node tools/video-exp01c.mjs`:
  - `video-galerias-colosos.mp4`: caminata por el sector de referencia (§16);
  - `video-colosos.mp4`: barrido de cámara frente al coloso;
  - `video-umbral.mp4`: el claro del Umbral de las Raíces;
  - `video-lluvia.mp4`: el Distrito con lluvia y suelo mojado.

## 5. Rendimiento

PENDIENTE_TABLA

## 6. Recursos incorporados y licencias

- **22 materiales PBR de Poly Haven, licencia CC0 1.0** (color, normal OpenGL y AO/rugosidad/metal), en 512 px, 1K y 2K WebP (`textures/pbr/`: 4,4 MB + 17 MB + 35 MB). Sólo se descarga la resolución del perfil que se usa, y por carga perezosa: lo que no está en pantalla no se baja. Ficha por material (medida real en metros, uso, autores): [`recursos-pbr.json`](recursos-pbr.json). Cada archivo tiene su fila en [`docs/LICENCIAS.md`](../LICENCIAS.md) (168 filas). Proceso reproducible: `tools/exp01c/fetch-pbr.py`.
- Ningún servicio ni API de pago, y ninguna dependencia nueva. No se han gastado créditos de Tripo.

## 7. Configuraciones gráficas

En Configuración → **Calidad gráfica**, y en Pausa con las mismas fichas:

| Perfil | Materiales | Texturas | Sombras | Resto |
|---|---|---|---|---|
| Automática | elige por la GPU que declara el navegador y baja sola si caen los FPS (la bajada se puede quitar) | | | |
| Rendimiento | Lambert, sin antirrepetición | 512 | sin sombras | vegetación y partículas reducidas |
| Equilibrado | Lambert, sin antirrepetición | 1K | 1024 | |
| Alto | **físico** (normal, rugosidad, AO), antirrepetición rápida (`textureLod`) | 1K | 2048 | sombras de hojas |
| Ultra | físico, antirrepetición con derivadas exactas (`textureGrad`) | **2K** | **4096** | más vegetación, distancia y partículas |
| Personalizado | se parte de un perfil y se cambia: texturas (512/1K/2K), material físico, antirrepetición, sombras (0/1024/2048/4096), resolución, distancia, vegetación, partículas y nubes | | | |

Se guarda en los ajustes del aparato, no en la partida. Si el contexto WebGL se pierde, el juego lo recupera; dos pérdidas en 3 minutos bajan un perfil.

## 8. Comparativa técnica del motor

[`MOTOR_THREEJS_VS_GODOT.md`](MOTOR_THREEJS_VS_GODOT.md): qué da three.js r169 + WebGL2, qué daría Godot 4 en la web y en Android, el coste de migrar (218 módulos, unas 74 600 líneas, el formato de partidas, unas 60 pruebas de navegador y la M14 entera) y un plan de mejora sin cambiar de motor. La iluminación tiene su propio documento: [`ILUMINACION.md`](ILUMINACION.md) (SSAO y mapas de luz evaluados y descartados, con el motivo; ACES y exposición).

## 9. Recomendación sobre Godot

**Seguir con three.js.** En la web, que es donde se juega, Godot 4 sólo exporta con el renderizador Compatibility (WebGL2): el mismo techo que tenemos, con un motor WASM de 30–40 MB más. Sólo el Android nativo (Vulkan) subiría el techo, a cambio de rehacer todo el juego y mantener dos productos. No se ha encontrado ninguna limitación del motor que impida la calidad pedida. La prueba con Godot no se ha hecho aquí porque el contenedor no tiene GPU (comparar dos rasterizadores por software no dice nada de un teléfono). El procedimiento para hacerla está en el documento.

## 10. Defectos corregidos

| # | Defecto | Causa | Arreglo |
|---|---|---|---|
| A1 | Haces de luz como placas rectangulares | `alphaMap` lee el canal verde y el degradado estaba en el alfa (fallo antiguo; el comentario decía que estaba arreglado) | degradado en el verde (`biome3d.js`) |
| A2 | Verdes de juguete | atlas del paquete y tintes sin corregir | hojas del paquete, briznas, lianas y musgo sin neón (`nature3d.js`, `biome3d.js`, `walldecor.js`) |
| A3 | Enredaderas como barras rectas | una caja de arriba abajo | tramos que serpentean (`parkour3d.js`) |
| A4 | Lianas rígidas | calcomanía sin animación | se mecen ancladas a la coronación |
| A5 | Una foto para todo el mapa, piedras al doble de tamaño, repetición visible | UV sin escala física | biblioteca PBR por sector con escala física y antirrepetición |
| A6 | Muros planos | Lambert | material físico en Alto/Ultra |
| A7 | Cielo plano | cúpula con degradado | nubes, luna, estrellas |
| A8 | La lluvia atraviesa techos | las gotas no conocían la geometría | mapa de alturas visto desde arriba (`render3d._rainCover`) |
| A9 | Con lluvia el suelo no cambia | — | superficies mojadas |
| A10 | Bosque Hundido: la escena más cara y casi negra | el sol vale 0 bajo tierra, pero su mapa de sombras se recalculaba cada fotograma (548k triángulos); árboles completos a cualquier distancia; luz ambiente de noche | sin pasada de sombra bajo tierra, árbol sencillo a partir de 44 u bajo tierra, luz de hongos 2,0 |
| A12 | Área con camuflaje verde | textura antigua | superficie propia del Área |
| A13 | Rosetas de hojas flotando en rejilla (Galerías, Colosos) | las lianas `vines`/`mossDrape` usaban el atlas de copas en mosaico | material propio de cortina (la textura de liana) |
| A14 | Coloso como campana flotante gris azulada | manto de radio 5–8 u sobre un pedestal de 4×4 u; la piedra era la foto de la fortaleza a escala de muro | manto recogido en los pies sobre una cornisa; arenisca del sector |
| A15 | Seto de neón al pie de los muros | musgo calcomanía con saturación 40–65 % y hasta 2,3 u de alto | oliva apagado, a ras de suelo |
| A16 | La antirrepetición triplicaba el fotograma | 4 mapas × 3 lecturas con `textureGrad` | ruido y derivadas una vez por píxel, 2.ª lectura sólo en la franja de mezcla, ARM leído una vez, `textureLod` en Alto (Área: 1722 → 513 ms) |

## 11. Problemas pendientes

- **Alto cuesta más que antes por fotograma** (§5): es el precio del material físico por píxel. En teléfonos de gama media la calidad automática elige Equilibrado (Lambert, igual de caro que antes); hay que medir en el teléfono del propietario si Alto aguanta 60 FPS en el suyo.
- **Sin medir en un móvil físico.** El panel 📊 graba la sesión y exporta un JSON para hacerlo (§12).
- Texturas comprimidas KTX2/Basis (75–85 % menos memoria de vídeo): necesitan la herramienta `basisu` y el transcodificador; es el siguiente paso recomendado.
- Copas de árbol del Umbral: algunas siguen leyéndose como bolas (A11).
- Sombras en cascada en Ultra y luz de entorno (PMREM) desde el cielo: plan en `MOTOR_THREEJS_VS_GODOT.md` §5.
- §13/§14: la arquitectura y el decorado se han tocado sólo donde había defectos (coloso, lianas, musgo). Las escaleras no se cambian sin la M14.
- `MazeRunner.html` crece con las texturas PBR (límite de 100 MB de GitHub, ver §13).

## 12. Cómo probar la calidad Ultra

1. Abrir el juego (dominio en §13). Si ya estaba abierto o instalado, cerrarlo del todo y volver a abrirlo una vez, para que el service worker tome la versión nueva.
2. **Configuración → Calidad gráfica → Ultra.** Para afinar: **Personalizado…** → «Basado en: Ultra», y cambiar texturas, sombras, distancia o vegetación.
3. Abrir el panel de rendimiento: Configuración → «📊 Panel de rendimiento», o Pausa → Diagnóstico, o F3 con teclado.
4. Pulsar **● Grabar sesión** y jugar unos minutos por los sitios de referencia: Galerías → Colosos (Región 3), el Distrito con lluvia, el Bosque Hundido.
5. **■ Parar** y **Exportar JSON**: el archivo trae una muestra por segundo (FPS, ms medio y peor, llamadas de dibujo, triángulos, geometrías, texturas, memoria, memoria estimada de texturas, densidad de píxeles, perfil y sector). Ese archivo es la medida real del teléfono.
6. Si Ultra no aguanta, repetir con Alto y con Equilibrado para tener las tres medidas.

## 13. Despliegue

PENDIENTE_DESPLIEGUE
