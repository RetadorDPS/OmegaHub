# Punto exacto de reanudación

> **G2 · SECTOR 3 «CIUDADELA DE LOS OLVIDADOS» · A5 (integración y aceptación) · 30-dic-2026.** Encargo: `docs/G2-S03/README.md`, `CONTRATO.md`, `CLAUDE-1.md` (mundo, cámara, jugabilidad, integración) y `CLAUDE-2.md` (arte). Rama del mundo e integración `g2/s03-mundo`; arte en `g2/s03-arte` (integrada hasta `ee59c75`).
> - **Registro:** `docs/G2-S03/AVANCE-1.md` (Claude 1) y `AVANCE-2.md` (Claude 2). **Aceptación conjunta con comandos exactos y resultados: `docs/G2-S03/ACEPTACION.md`.**
> - **Publicado:** `8e2fb58` = `dpl_BafZj6rY463wgMU2o5gweLiXAc5i` (sw `f7c9-g2s03-1`), verificado en el dominio (ACEPTACION §7). **Vuelta atrás:** `0818c06` = `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3` (sw `f7c9-expedicion-1`).
> - **Siguiente:** esperar a que Daniel pruebe la Ciudadela en su teléfono. **No extender G2 ni empezar el Sector 4 hasta entonces.** Pendientes: medida en Android real (panel 📊), retirar el adaptador `world/adapta-materiales.js` cuando la vista lo haga sola (Claude 2), cámara M14 «correr-girando» (anterior a G2).
> - **Sin medir en un móvil físico.**

> **EXP-01C · RECONSTRUCCIÓN GRÁFICA PROFESIONAL · ENTREGADA · 22-dic-2026 · en producción `9711e95`, `dpl_7eTkodpj4LA3N5EWMjkpqnMYYJk6`, sw `f7c9-exp01c-1` (verificado: dominio, versión y APK); vuelta atrás `dpl_En1HfKgcu6kCT3yfzT5JvjTsCJHN` (M14.2).** Encargo literal: `docs/continuidad/misiones/EXP01C_reconstruccion_grafica.md`. **Informe con los 12 entregables: [docs/exp01c/README.md](docs/exp01c/README.md).** Checkpoints: `docs/continuidad/checkpoints/EXP01C.md`. Rama `claude/funny-edison-k3a4i4`. **El otro Claude está en la M14** (personajes, anatomía, animación, cámara del jugador, armas, armaduras, inventario, criaturas, combate, controles): esta misión no toca esos sistemas. Las escaleras (peldaño 0,4, paso 0,42) no se cambian sin acordarlo con la M14. **M14.1 y M14.2 integradas** (`5072af8`, `78167d9`; sw `f7c9-exp01c-1`).
> - **Hecho:**
>   - **§3 auditoría** (`docs/exp01c/AUDITORIA.md`) y **§19 antes/después**: 21 escenas fijas (`tools/shots-exp01c.mjs`), `docs/exp01c/{antes,despues,comparacion}/` (`tools/exp01c/comparar.py`) y vídeos reales (`tools/video-exp01c.mjs`).
>   - **§4/§7 biblioteca PBR CC0**: 22 materiales de Poly Haven en 512/1K/2K WebP, por bioma y por sector, con escala física, antirrepetición y carga perezosa (`src/data/surfaces.js`, `src/surfaces.js`); físico en Alto/Ultra, Lambert en Rendimiento/Equilibrado. La antirrepetición ya no triplica el fotograma (`textureLod` en Alto, `textureGrad` en Ultra).
>   - **§11 cielo**, **§12 lluvia que respeta los techos y superficies mojadas**, **§9 vegetación** (lianas que se mecen, verdes sin neón, enredaderas que serpentean, rosetas en rejilla y musgo-seto arreglados), **§13 coloso** apoyado en su pedestal con la arenisca del sector.
>   - **§10** `docs/exp01c/ILUMINACION.md`. **Bosque Hundido:** sin pasada de sombras del sol bajo tierra, árbol sencillo a partir de 44 u, luz de hongos 2,0 (2126 → 1045–1222 ms; 415k → 285k triángulos).
>   - **§15 menú** Rendimiento / Equilibrado / Alto / Ultra / Personalizado; **§18 panel 📊** con «Grabar sesión» y «Exportar JSON»; **§17** `docs/exp01c/MOTOR_THREEJS_VS_GODOT.md` (se sigue con three.js).
> - **Rendimiento (SwiftShader):** en Alto cada fotograma cuesta 1,3–1,5× más que antes con las mismas llamadas y triángulos (material físico por píxel). Equilibrado y Rendimiento no cambian de material.
> - **Revisión de imágenes (§19) y regresión:** arreglados la mancha verde rectangular de las trampillas (A17), el tirón al llegar la primera textura (A18), la prueba del Verdugo (A19), la herramienta de vídeo (A20) y el tirón del primer rastro en el suelo (A21). Regresión completa en verde, `test-camwall` 0 de 20 939 (informe §10).
> - **`MazeRunner.html`** regenerado (82,4 MB, sólo texturas de 512; `test-singlefile` 6/6).
> - **Siguiente:** esperar la orden del propietario. Lo pendiente está en el §11 del informe: medir Ultra/Alto en su teléfono con el panel 📊 (Exportar JSON), texturas KTX2/Basis, copas del Umbral, sombras en cascada y luz de entorno en Ultra.
> - **Sin medir en un móvil físico.**

> **M14 · GRAN ACTUALIZACIÓN DE JUGABILIDAD · EN CURSO · 21-dic-2026.** Encargo literal: `docs/continuidad/misiones/M14_gran_actualizacion_jugabilidad.md`. Registro de la misión (fases, pruebas, pendientes): **`docs/m14/README.md`**. Producción autorizada directamente (§1): cada fase funcional se publica en https://maze-runner-laberinto.vercel.app tras la regresión.
> - **M14.1** (sw `f7c8-m14-1b`, `ecb62f4`, **en producción: `dpl_5ZJhAqznZDSKXceaACR8crFuvngN`**, verificado en el dominio; incluye la producción `913265f` de la otra sesión, EXP-01C): protagonistas obsoletos fuera (§8: el explorador procedimental ya no es seleccionable ni aparece mientras carga Mateo/Iria), Piso 1 = superficie + subsuelo (§2, `src/data/floors.js`), pantalla «Preparando a …» y carga ligera primero. `tools/test-m14-protagonista.mjs`.
> - **M14.2** (sw `f7c8-m14-2`, `8f32e9c`, **en producción: `dpl_En1HfKgcu6kCT3yfzT5JvjTsCJHN`**, vuelta atrás `dpl_5ZJhAqznZDSKXceaACR8crFuvngN`): escaleras con medios peldaños de 0,2, pies apoyados con IK y cuerpo/cámara por una rampa suave (`tools/test-m14-escaleras.mjs` 55/55); escalada, cuelgue, subida a plataforma y muro bajo con manos y pies en asideros reales, por turnos y al tiempo del juego (`src/actor3d.js treparPose`, `tools/test-m14-escalada.mjs` 10/10). Después: escala de cuerda con peldaños rectos (`96bb036`).
> - **M14.2 (cont.) + M14.3** (sw `f7c9-m14-3`, `249f353` = fusión con la producción EXP01C.13 `9711e95`; **en producción: `dpl_BbajathHudFhjuuqdDVo5x3KWNeS`**, verificado en el dominio; vuelta atrás `dpl_7eTkodpj4LA3N5EWMjkpqnMYYJk6`):
>   - **Pasos bajos (§5):** agacharse bajo techos con margen 0,09 m, sin atravesar el techo (`agacharseBajo`).
>   - **Locomoción (§3):** pies plantados (`pisarSuelo`), zancadas medidas por clip (`src/gait.js STRIDE`) y traspaso de peso.
>   - **Escalada:** manos en el canto y en lo alto del muro a 30 FPS exactos, con el tronco inclinado al saltar el muro.
>   - **Reloj:** el protagonista se anima al reloj del juego.
>   - **Cámara (§6):** cámara por situación, paso bajo, seguimiento exponencial, arco con cambio de hombro y cambio de objetivo fijado con un gesto rápido.
>   - **Ajustes → Cámara:** campo de visión, hombro, suavidad, sensibilidad X/Y e invertir X, con «restablecer».
>   - **Toques del minimapa y del mapa:** se miden con la hora de los propios eventos.
>   - **Pruebas:** `tools/test-m14-locomocion.mjs`, `tools/test-m14-camara.mjs`.
>   - **Sin probar en un móvil físico:** todo se ha probado en Chrome sin pantalla con SwiftShader.
>   - **Conocido:** `test-audio` da 3 fallos que también tiene la versión publicada (pisadas `played:0`, voces, marcas).
>   - **Entorno lento:** máquina ~2× más lenta; las pruebas tienen esperas de inicio de 30 s.
>
>   Siguiente: M14.4 agarres (§9–§11). Quedan de §3–§5: pasar de lado y reptar (no hay clips) y escaleras de mano (no hay ninguna en el mundo).
> - **Otra sesión publica en el mismo dominio** (rama `claude/funny-edison-k3a4i4`, EXP-01C). Antes de cada publicación: `mcp__Vercel__list_deployments` y, si la activa no es nuestra, fusionar **exactamente** su commit publicado (no sus [WIP]).

> **EXP-01B · GRAN EXPANSIÓN TERRITORIAL · ENTREGADA · 21-dic-2026.** Encargo literal: `docs/continuidad/misiones/EXP01B_gran_expansion_territorial.md`. Checkpoints: `docs/continuidad/checkpoints/EXP01B.md`. Rama `claude/funny-edison-k3a4i4`.
> - **Hecho:**
>   - **EXP01B.0** (`1fbf0ad`): integra la rama del otro Claude (M12, Tripo 01/02, M13, M13-B.1) y añade la huella de la Región 2 (`tools/r2-fingerprint.mjs`, 8 semillas).
>   - **EXP01B.1** (`7922179`): espacios interiores también en la Región 1, como capa aparte (`w.r1Hollow`). La R1 lógica no cambia.
>   - **EXP01B.2** (`824ede4`, `71aba93`, `fd484c1`): **Región 3 «El Laberinto Antiguo»** (6 sectores, `src/worldx3.js`) y **piso 2 «El Bosque Hundido»** (primera zona, no terminado). Hitos monumentales (`src/landmarks3d.js`), abismos (`w.voids`), hongos luminosos. La R2 sigue idéntica salvo la Puerta de Hierro (ahora con palanca hacia las Murallas) y el camino seco al paso nuevo del pantano. `tools/test-r3.mjs` 88/88.
>   - **EXP01B.4 [WIP]** (`288ce30`): **el Verdugo del Paso** (`src/verdugo.js`): ronda real, arrastre de espada audible (sonidos nuevos `sword_*`), vista sólo con línea de visión, golpe avisado. Cuerpo provisional con `setModel()` para la M13-B. `tools/test-verdugo.mjs` 16/16.
> - **Regresión y etapa EXP01B.2+.4+.8** (`d919f3a` fusiona M13-B.2 y M13-B.L/B.6; `f5d0b3d`, `58989f1`, `e84050a`; sw `f7c7-exp01b-3`, desplegado como `dpl_KiiqjyeZdQ71KJqJ85khtpSte55D`; vuelta atrás `dpl_8yguYk33BaZLZAP1Y4aNjuTweJWW`):
>   - regresión completa (57 pruebas) sobre la instantánea; arreglados: `test-oldsave`, `test-biomes` (fallo real: `worldx.dryLink`), `test-camara` (fallo real: la cámara bajaba 0,6–0,7 m al dejar un muro; histéresis en `render3d`), `test-parkour` 29, `test-species` (peligro 5 de la R3) y `test-expansion` (Puerta de Hierro);
>   - `test-camwall` con la cámara nueva: **0 de 18 288** fotogramas con fallo;
>   - la Raíz Madre aparece en todas las semillas (`58989f1`);
>   - **mapa §12** (`e84050a`): selector de piso (botón «capas»), hitos monumentales vistos (♙ ∩ ♜ ❦ ♣ ⛺) y marcadores en el piso que se mira (`tools/test-mapa-pisos.mjs` 8/8);
>   - `test-gameplay` «Renderiza sin congelarse» falla también en producción `69fddce` en este entorno (4,5–4,8 fps contra 4,0–4,5 por software; el umbral es 5): límite del entorno, no medido en un móvil.
> - **EXP01B.7 · refugios y la Vigilia** (`533af5b`, `48653f9`; sw `f7c7-exp01b-4`, **desplegado como `dpl_8bnMAj4wMcZNGQGZSJDyfjYJfxBH` y verificado: dominio, versión y APK**; vuelta atrás `dpl_KiiqjyeZdQ71KJqJ85khtpSte55D`):
>   - **refugios (§7):** 7 clases con su mobiliario: escondite, habitación protegida, campamento antiguo, refugio derruido, refugio seguro, cabaña y refugio entre paredes. Hay entre 30 y 46 por partida, y ningún punto de la R3 ni del piso 2 queda a más de 180 m andando de uno (48 semillas). Algunos hay que repararlos (madera, fibra, piedra) y los escondites sólo cubren agachado. Quedan preparados los enganches para dormir, comer, beber, fracturas, reparar, guardar y animales (`src/data/refugios.js`, `src/refugios.js`, `src/refugios3d.js`);
>   - **la Vigilia (§8):** 12 cartas repartidas en refugios, el Sello ⊖ grabado en los muros (más reciente cuanto más cerca de la bajada), 16 carteles por partida (entre 6 y 10 mienten) y rastros: huellas que bajan y suben, tajos y huesos;
>   - `tools/test-refugios.mjs` 30/30; capturas en `docs/exp01b/refugio-*.jpg`;
>   - `test-explore` y `test-hollows` fallaban con la semilla de hoy también en producción (`e84050a`); eran fallos de las pruebas y están arreglados.
> - **EXP01B.5 · vestido de la R3 y trampas del paso A–B** (sw `f7c7-exp01b-5`; `src/data/vestido.js`, `src/vestido.js`, `src/vestido3d.js`, capa propia al final de `World.build`):
>   - **Galerías (§5-A):** cada cámara se viste según su papel. Hay unos 20 caídos por partida en **8 poses** de esqueleto articulado (sentado, acurrucado, boca abajo, de espaldas, bajo el escombro, partido en dos, sobre la mesa, de guardia) y 8 escenas (refugio, escondido, huida, sorpresa, atrapado, guardia, cartógrafo, duelo); ninguna composición se repite. Además: mochilas que se registran (madera, fibra, piedra y cuero para reparar refugios), mapas incompletos que copian otro sector en el tuyo con huecos, mensajes, una puerta tapiada, hoguera fría, lona, sacos, cajas, barriles, herramientas, cuerdas y marcas en los muros;
>   - **Paso del Verdugo (§5-C):** duelos fuera de la ronda, restos de combate, marcas de arrastre sobre la ronda, huidos en los callejones y flechas de tiza hacia las 4 bocas (rutas de retirada);
>   - **Paso de los Que Huyeron (A–B, secreto):** trampas de verdad en el túnel (techo inestable, losas, saeteras y losas del otro lado); el caído del túnel avisa y la trampa queda conocida;
>   - **Distrito (§5-E):** anclas `w.vestido.habitantes` para herrero, curandero, comerciantes y explorador dentro de sus edificios, cada una con su puesto vacío;
>   - modelos de la M13-B: `setDressModel(tipo, fn)` en `src/vestido3d.js`;
>   - arreglado un fallo que ya existía: dos piezas de un mismo espacio interior de la R3 compartían id (`hollows.js`; la primera conserva el suyo). `test-explore` fallaba a veces: el corredor moría entre secretos porque la prueba sólo le devolvía la vida al final;
>   - `tools/test-vestido.mjs` 28/28 (10 semillas + juego completo); capturas en `docs/exp01b/vestido-*.jpg`.
> - **EXP01B.6 · luz, niebla y sonido propios del Bosque Hundido; catálogo de pisos** (sw `f7c7-exp01b-6`):
>   - **fallo arreglado:** bajo tierra, todo lo que no era caverna tomaba la atmósfera de los túneles de CRUEL. El piso 2 tenía niebla roja casi negra (0,03) y sonaba a zumbido de máquinas;
>   - **bioma propio «hundido»** (`src/data/biomes.js`, casilla 10, campo `tile` del sector en `regions.js`): niebla verde azulada (0,021), luz de hongos sin día ni noche, esporas luminosas, goteo, insectos, crujidos de troncos, ranas y rugidos lejanos. Los rayos de luz son fríos y caen rectos desde el techo;
>   - **vestido nuevo:** corros de hongos luminosos y raíces que cuelgan del techo (`biome3d.js`), con una secuencia de azar aparte. El bioma se viste «como el bosque» (`dressAs`) con el mismo azar, de modo que **la generación del piso 2 no cambia** y las partidas lo encuentran igual (6 semillas: rejilla, exploración, refugios, vestido, criaturas y obstáculos);
>   - las criaturas y la exploración siguen siendo las del bosque;
>   - la sala segura al pie de cada bajada suena a bosque en calma, no a CRUEL (también en las cavernas);
>   - acústica: material de muro «roca viva con raíces» (`acoustics.js`);
>   - **`src/data/floors.js`:** los 6 pisos con estado, qué guarda la partida de cada uno y estado ambiental. El 1 es jugable y el 2 es una primera zona, no terminado. **Los pisos 3–6 son sólo arquitectura: no se generan**;
>   - `tools/test-hundido.mjs` 16/16; capturas en `docs/exp01b/hundido-*.jpg`.
> - **EXP01B.10 · preparación del ecosistema vivo (§10)** (sw `f7c7-exp01b-7`; `src/ecoprep.js`, `world.ecoPrep()`; detalle en `docs/exp01b/ECOSISTEMA.md`):
>   - capa de datos para la EXP-02. Se construye a petición, no se guarda y **no cambia nada del mundo** (10 semillas). Ningún sistema del juego la usa todavía;
>   - por sector: red de navegación con la holgura de cada tramo, territorios, rondas cerradas (casa → comida → agua → descanso) de día o de noche y unidas entre sí y con las entradas, cruces, zonas de caza según la dieta, descanso, guaridas, agua (real o por vestir), huidas a dos entradas rodeando a los depredadores, emboscadas mirando a las rondas, aparición nocturna, comida y refugios de animales donde uno grande no cabe;
>   - **enfrentamientos antes de que llegue el jugador** (caza, rivales, carroña, intrusos), con animales heridos que se podrán salvar;
>   - **minotauros aventureros:** talla (radio 1,3 u, alto 3,4 u), un centro por sector, rutas entre sectores y bajadas con sus estrechos, y un recorrido por región. En la R3, 88 de 100 pasos caben sin estrecharse;
>   - `tools/test-ecoprep.mjs` 14/14; mapas en `docs/exp01b/eco-*.png`; unos 0,3 s en Node.
> - **EXP01B.11 · preparación del sistema acústico (§11)** (`src/acoustics.js`; detalle en `docs/exp01b/ACUSTICA.md`):
>   - no cambia el audio de hoy: estructura para la EXP-03;
>   - materiales (piedra, metal, madera, tierra, agua, vegetación, hielo, roca de caverna) y espacios (habitación cerrada, pasillo largo, gran espacio abierto, caverna, corredor), medidos sobre la rejilla con su reverberación;
>   - **propagación por corredores** (`soundRoute`): el sonido rodea los muros, llega por la abertura y cuenta esquinas y puertas;
>   - `hear()` suma el camino directo a través del muro (grosor, material, puertas) y el rodeo. Da nivel, si se oye, dirección de llegada, filtro de agudos, reverberación y el suelo de los pasos;
>   - `roomGraph()` da las conexiones entre habitaciones;
>   - medido: tras una pared, más bajo (48/48, mediana −9 dB) y más apagado que en el corredor abierto a la misma distancia; un portón abierto deja pasar unos 42 dB más que cerrado;
>   - `tools/test-acustica.mjs` 20/20.
> - **Etapa EXP01B.5+.6+.10+.11 desplegada** (`331180b`, sw `f7c7-exp01b-7`, **`dpl_2BKLip8KWProaYuQFRyYRuJXHi9v`, verificado: dominio, versión y APK**; vuelta atrás `dpl_8bnMAj4wMcZNGQGZSJDyfjYJfxBH`). Regresión de 20 pruebas en verde, incluida `test-camwall` (0 de 18 288 fotogramas).
> - **EXP01B.9 · rendimiento antes/después (§13)** (`ea23d1f`; `tools/bench-exp01b.mjs`, datos en `docs/exp01b/bench-{antes,despues}.json`): recorrido R1 → Gran Plaza → 6 sectores de la R3 → piso 2 → R1, dos vueltas, contra `69fddce` (sin la EXP-01B). Al volver al inicio la memoria se queda igual entre vueltas (174 → 175 MB; antes 134 → 131), así que no hay fuga. Sólo SwiftShader.
> - **EXP01B.12 · escaleras, plantas altas y balcones de la R3** (sw `f7c7-exp01b-8`; `src/vertical.js`, estilos `loft`/`balcon` en `src/parkour3d.js`; detalle en `docs/exp01b/VERTICAL.md`):
>   - Distrito: escalera interior y planta alta de madera a 3,2 u en las casas de dos plantas donde cabe (87 de 140 en 10 semillas), con un cofre o unos restos arriba. Si el muro entero no está libre, la planta ocupa un tramo de 10 u con barandilla en el canto al aire;
>   - Colosos, Murallas y Galerías: escalinatas hasta balcones y adarves de piedra a 3,6 u, con mirador (34 en 10 semillas);
>   - peldaños de 0,4 u (el paso es 0,42): se sube andando, sin saltar. Las criaturas no suben;
>   - se coloca lo último, con azar propio, y no mueve nada de lo anterior. No tapa puertas, refugios, vestido, trampas, recursos ni criaturas, y no corta ninguna calle;
>   - la regresión encontró dos fallos de la capa nueva: apariciones bajo una plancha (`test-species`) y un balcón sobre una criatura de las Galerías (`test-sectors`, semilla 31337). Están arreglados;
>   - **fallo que ya existía, arreglado:** con las semillas 5 y 7 había criaturas que aparecían dentro de un obstáculo del bioma. `bio.reserve()` rehacía su bloque después de la población. `Population.settle()` las mueve al punto libre más cercano, con el mismo id;
>   - `tools/test-vertical.mjs` 16/16. `test-camwall` sube escaleras y escalinatas girando la cámara: **0 de 19 975** fotogramas con fallo. Regresión de 22 pruebas en verde.
> - **EXP01B.12 desplegada** (`d043f19`, sw `f7c7-exp01b-8`, **`dpl_FXQvkm9ktMeokukeLykQALdtkogf`, verificado: dominio, versión y APK**; vuelta atrás `dpl_2BKLip8KWProaYuQFRyYRuJXHi9v`).
> - **Entrega de la EXP-01B:** informe con los 15 entregables en **[docs/exp01b/README.md](docs/exp01b/README.md)**. Capturas de cada sector (cámara del juego y vista alta sin niebla) y mapas generales en `docs/exp01b/sectores/` (`tools/shots-exp01b.mjs`). `MazeRunner.html` regenerado (76,7 MB, antes 51 MB; `test-singlefile` 6/6): se acerca al límite de 100 MB de GitHub.
> - **Siguiente:** esperar la orden del propietario. Lo pendiente está en el §14 del informe; lo principal es medir en teléfonos reales, terminar el piso 2 y la EXP-02/EXP-03, que usarán las capas preparadas.
> - **Sin medir en un móvil físico.**

> **EXP-01 · FASE CRÍTICA · estructura, volumen y cámara · 20-dic-2026 · §1–§9 CERRADA.** Encargo literal: `misiones/EXP01_fase_critica_estructura_camara.md`. Informe con antes/después y regresión: **[docs/exp01/INFORME_FASE_CRITICA.md](../exp01/INFORME_FASE_CRITICA.md)**. Checkpoints: `checkpoints/EXP01.md`. Rama `claude/funny-edison-k3a4i4`, cierre `69fddce`, **en producción: `dpl_8yguYk33BaZLZAP1Y4aNjuTweJWW`, sw `f7c6-exp01-1` (verificado)**; vuelta atrás `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`.
> - **Cámara volumétrica** (`src/camvol.js` + `render3d._updateCamera`/`_camSafe`):
>   - antes, 185 de 5532 fotogramas tenían el plano cercano dentro de un muro (`tools/test-camwall.mjs`);
>   - después, **0 de 14 592** en 23 escenarios: 0 detrás de un sólido, 0 dentro del cuerpo, 0 bloques sin construir.
> - **Espacios interiores** en la masa de la expansión (`src/hollows.js`):
>   - salas, pasadizos, refugios (⌂ en el mapa), cámaras, trampas y especiales: unos 21–23 por semilla;
>   - portón enrasado: cerrado, es muro macizo para la colisión, la cámara, el sonido y la vista;
>   - mismo motor de secretos que la 4B;
>   - prueba `tools/test-hollows.mjs` (34/34).
> - **Acústica por muro** (`src/acoustics.js`) para la EXP-03.
> - **Pasos especiales preparados:** `src/data/passages.js` y `docs/exp01/PASOS_ESPECIALES.md` (faltan las animaciones del otro Claude).
> - **Regresión completa** (52 pruebas). Se arreglaron fallos reales que ya existían: las guaridas norte/sur sin señales (`ecology.js`) y giradas 45° (`fauna3d.js`), y la Égida de Pleamar sujeta como una espada (`arsenal11.js`). También se corrigieron 6 pruebas que medían mal.
> - **Siguen pendientes:**
>   - `test-equilibrio`: el mago de nivel 14 no vence al Custodio. Es una decisión de equilibrio de clases.
>   - `test-irion` y `test-visual-lab`: dependen del entorno.
> - **Pendiente del propietario:** ¿espacios también en la Región 1? Hay una opción recomendada en el informe.
> - Las demás fases de la EXP-01 y la EXP-03 **no están en el repositorio**: hay que pedir su texto antes de seguir.
> - **Sin medir en un móvil físico.**

> **MISIÓN 13 · Tripo 02 dentro del juego · 20-dic-2026 · SOLO PREVIEW `dpl_3ecdFBc75Ya84hydrnK6kGS5uoUV` (rama `ccr-7cc92560-h40v46`, commit `640f18e`, sw `f7c7-m13-1`). Producción sigue en `40c1c2c`: NO promover sin la orden del propietario.**
> - **Lote de Codex** `codex/laberinto-tripo-02` (`88617fa`): 61 GLB en `models/tripo02/`. Activos sólo cuatro, por ID estable en `src/tripo02.js`, con alternativa y carga perezosa por sector: lobo (sustituye la malla del lobo 05), cofre, mochila y espada-brasa (armería de pruebas). El resto, en reserva o bloqueo con motivo. `sw.js` no precarga nada del lote; apagarlo: `?t2=0`.
> - **Caras** (petición del propietario): cuello y cabeza de todo cuerpo Tripo giran ya con su pecho (`src/tripo01.js`, `cuelloAPlomo`). Iria tenía la cabeza caída 50° y el cuello estirado. Las corazas élite bajan el cuello sobre Mateo e Iria (morph «cuello bajo» en `elite/equipo.js`) y la gola se oculta.
> - **Farol de cintura** colgado del cinturón en Mateo e Iria (antes, dentro del muslo). En el explorador sigue medio metido en la cadera: es antiguo y queda pendiente de decisión.
> - **Rendimiento:** sin mejora y sin coste medible del lote (SwiftShader, ruido ±1,5 fps). Nada probado en un móvil físico.
> - **Detalle, matriz de los 61 GLB, incidencias, mediciones y capturas:** **[docs/m13/README.md](../m13/README.md)**. Siguiente: M14 (la expedición que borró el camino), sólo con la orden del propietario.

> **MISIÓN 12 · un solo juego: Mateo e Iria, sin clases · 19-dic-2026 · SOLO PREVIEW `dpl_3R1xCAYHeANPNAh3jAAKAkz6gSnm` (rama `ccr-7cc92560-h40v46`, commit `3dbef9a`, sw `f7c7-m12-1`). Producción sigue en `40c1c2c` hasta que el propietario lo pruebe: NO promover sin su orden.**
> - **Menú:** el menú principal sólo ofrece Continuar, Nueva partida, Cargar y Configuración.
> - **Fuera de la vista, con el código intacto:** el ensayo, la estilizada y Umbría, la expedición y el cooperativo local; los botones siguen en `.t-legacy`.
> - **Nueva partida:** se elige personaje, Mateo o Iria, en un visor 3D (`src/charview.js`).
> - **Sin clases:** la progresión es universal. Seis atributos, dominio por práctica que enseña las técnicas de cada arma, y misterios que se despiertan con ecos únicos. Las partidas de la 7B migran sin perder nada (`src/classes.js`, `src/data/classes.js`).
> - **Marea y Fragua:** son equipo real y el inicio temporal de las partidas nuevas. Las partidas guardadas las reciben desde Configuración → modo desarrollador.
> - **Detalle:** informe, mediciones (sólo SwiftShader) y pendientes en **[docs/m12/README.md](../m12/README.md)**. La prueba principal es `node tools/test-clases.mjs`; `test-equilibrio` queda retirada.

> **TRIPO 01 · Mateo, Iria, Marea y Fragua en la partida de ensayo · 19-dic-2026 · SOLO PREVIEW `dpl_BcLp4hbkrAJJbJNhxURAAn2K7mnR` (rama `ccr-7cc92560-h40v46`).** Codex subió los cuatro modelos (`codex/tripo-laberinto-01`, `64fcc94`, `models/tripo01/`). Claude los ha hecho piel sobre el esqueleto del protagonista: los mismos 65 huesos y sus 53 animaciones. Están en `models/tripo01/juego/` (dos calidades) y el proceso en `tools/tripo01/`. En la partida de ensayo, Mochila → «Cuerpo (Tripo 01)»: Explorador, Mateo o Iria, y Vestir/Quitar Marea; Fragua en la armería del ensayo. Código: `src/tripo01.js`, `src/arsenal11.js`, `src/ui.js`, `src/game.js`, `elite/equipo.js`. sw `f7c6-t01-1`. **No promover a producción hasta que Daniel lo pruebe en su móvil.** Informe, mediciones (solo SwiftShader) y plan de medida en Android: **[docs/tripo01/README.md](../tripo01/README.md)**.

> **MISIÓN 11 · regreso al Maze Runner original y arsenal de alta calidad · 15-dic-2026.** El **juego original vuelve a ser la línea principal**. La estilizada se queda como experimento y no se amplía. Rama `claude/funny-edison-k3a4i4`.
> - **Lote A** (`df8d785`, `dpl_9JYxjggNmb6PUkvbWjNiTvS46NCs`, sw `f7c6-m11-1`): Pleamar, el Estuario, Velaria y la Égida de Pleamar pasan al original (`src/arsenal11.js`, `elite/equipo.js`, `src/externos.js`). Añade la armería de pruebas en la partida de ensayo («🧪», no se guarda) y «👁 Examinar equipo».
> - **Lote B** (`51dffc6`, `dpl_DLp2TWyx4HRfc5h4t289dj7kdjY1`, sw `f7c6-m11-2`; refinado B.1 del hacha turquesa: `82fd289`, `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`, sw `f7c6-m11-3`, **en producción y verificado**): cinco armas forjadas en Blender (`tools/elite/{abismo,azur,hierro,turquesa,sombra}.py`). Son **versiones originales** de la lámina del propietario, porque no se pudieron comprobar sus derechos. Las armas: Hoja del Abismo, Hoja de Azur, Hacha de Hierro Negro, Hacha de los Antiguos y Colmillo de Umbra. Son excepcionales de nivel 5: salen como botín y no se venden.
> - **Lote C · Armadura del Lobo Áureo** (`40c1c2c`, `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`, sw `f7c6-m11-4`, **en producción y verificado**; vuelta atrás `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`): diseño del propietario (lo generó en Tripo Studio, que pide suscripción para exportar), **reconstruido a mano en Blender** a partir de los fotogramas de su vídeo, sin extraer nada de Tripo (`tools/elite/lobo.py` → `elite/lobo.glb`/`-m.glb`). Cinco piezas vestibles (yelmo, coraza, guanteletes, quijotes, escarpes); `elite/equipo.js` admite ahora varios conjuntos por archivo (`CONJUNTOS`). Detalle, vías de exportación estudiadas y mediciones: **[docs/m11/lobo.md](../m11/lobo.md)**.
> - Producción, derechos, estadísticas, armería, capturas y mediciones: **[docs/m11/README.md](../m11/README.md)**.
> - **Sin medir en un móvil físico**: solo SwiftShader y pruebas automáticas. `test-equilibrio` falla desde antes de M11 (equilibrio de clases) y sigue pendiente.

> **ARTE 10 · traspaso de Codex a Claude · Lote 1 · 15-dic-2026.** El trabajo de Arte 10 de Codex no está en GitHub (último commit de Codex: `fec4655`) y no se ha podido recuperar. Claude ha integrado en la experiencia estilizada lo más cercano que sí existía, Élite 03 de Codex: Yelmo de Pleamar, arnés, guanteletes, quijotes y escarpes del Estuario, y Velaria. Ha añadido un escudo nuevo con el DSL de Codex, la **Égida de Pleamar** (`tools/elite/shield.py`). Es el equipo inicial, se combina por piezas y tiene una pestaña gratuita «Élite · pruebas» en la armería. Integración: `estilo/elite.js`. **En producción: `30f2844` · `dpl_kYTumv87fpJ8GgUyCV99ps4Kmc5F` · sw `f7c6-arte10-1`** (verificado por etag; vuelta atrás `dpl_BegMBQATobqGtw85mgdaFYYF6S7M`). **Continuidad, técnica (bpy 5.3.1 por PyPI), mediciones y pendientes: [docs/codex/arte-10/README.md](../codex/arte-10/README.md).** Pruebas: `test-estilo` 35/35 y `test-estilo-oldsave` 4/4. Sin medir en un móvil físico.

> **MISIÓN 09 · experiencia estilizada jugable · 14-dic-2026.** Rama `claude/funny-edison-k3a4i4`, commit `cf8f41a`, despliegue `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` (producción, maze-runner-laberinto.vercel.app), sw `f7c6-estilo09-1`. El menú principal ofrece dos experiencias: la **original** (intacta) y la **estilizada** (`estilo.html` + `estilo/`, partidas propias en `mr_estilo_v1`, se juega en horizontal). Informe, sistemas y límites: **[docs/estilo/README.md](../estilo/README.md)**. Prueba: `node tools/test-estilo.mjs` (33/33 en SwiftShader). Capturas: `node tools/estilo/juego.mjs salida.png guion.js`. **Sin medir en un móvil físico.** El propietario decide qué dirección visual sigue el proyecto: **no retirar ninguna de las dos experiencias sin su orden.**

> **Arte 07 · 14-dic-2026.** Rama independiente `codex/arte-07`, ejecutable `afcc4c5` sobre 6e31d99 y la base funcional 9b60b5b. Validación y publicación a cargo de Claude. [Procedimiento](../../DESPLEGAR_CON_CLAUDE.md) · [Pruebas y guardianes pendientes](../../docs/codex/arte-07/README.md). No desplegado por Codex.

> **Arte 06 · entrega 3 para validar sobre f7c5.** Codex publicó `80c6503` en la rama artística `codex/arte-06`. Claude valida y despliega. Leer `maze-runner/DESPLEGAR_CON_CLAUDE.md` y `maze-runner/docs/codex/arte-06/tercera/README.md`. Faltan pruebas en teléfono de adaptación, gestos y temperatura. La entrega 2 ya se incorporó a f7c5.


> **MISIÓN PERMANENTE · f7c5 (v25.3) · 13-dic-2026.** Rama `claude/funny-edison-k3a4i4`. Documento compartido con Codex: **[docs/codex/COORDINACION.md](../codex/COORDINACION.md)** (último commit publicado, recursos, problemas, presupuestos, contratos, encargos). **En producción: `ec33146` · `dpl_47mffvu1MHALuxUq7wULutJiVWeq` · sw `f7c5`** (verificado en el dominio). Vuelta atrás: `dpl_5NrTb8CzkG8LpKWQBS6PfGNiGgWf` (`be5bcb6`, f7c4) y `dpl_2XLuhDEEqf1evQQzCKqYq1W4QGzr` (`60aee8c`, f7c3).
> - **Portada:** la cinemática del menú ya no se renderiza en vivo. Es el vídeo `video/umbral06.mp4` de Codex (`src/portada06.js`, rodado con el propio juego): 0 llamadas WebGL en el menú. Al volver al menú se libera el mundo de la partida (`releaseLevel`). La versión en vivo sigue disponible para rodar con `?rodaje=1`. Pruebas: `test-portada-ciclo`, `test-title-after-run`, `test-cine`.
> - **Corregido en motor (45d1178):** muros y suelo desaparecidos (oclusión de otro mundo y chunks sin cargar), 10 → 3 luces locales físicas, recompilaciones por `castShadow`, `percentExplored` cacheado. Pruebas: `test-stream-gate`, `test-title-after-run`.
> - **Integrado de Codex (arte-06, `63320dc`):** portada en vídeo, talleres con interior (`src/oficios06.js`, GLB bajo demanda), pátina, fauna y párpados, oclusión de contacto, sonidos de guardianes.
> - **Adaptación gráfica recordada (`maze_adapt_v1`):** antes el menú en vivo calibraba el equipo. Ahora la resolución dinámica aprendida por perfil y el descenso de «Automático» (7 días) se recuerdan, y por debajo de 20 fps baja el doble de rápido. Prueba: `test-adapt-memoria`.
> - **f7c5 · la Caja del Área (Codex `381ab55`):** ración diaria con torno en la plataforma central, recogida con ⚡ y guardada en `camp.delivery`. Pruebas: `tools/art06/entregas.mjs`, `oficios.mjs`, `caja.mjs`, `test-oldsave`, `test-slots`, `test-coop-slots`. El porte de los Primeros (`torno06.preparePorters`) está sin conectar.
> - **Sin medir en un móvil físico.** Todo lo anterior está medido en SwiftShader (GL por software) y en pruebas automáticas.

> **Arte 06 · Caja del Área · candidato de integración** en `codex/arte-06`, ejecución `4f28433` sobre v25.1. Codex integra arte y mide por escena. Claude valida la propuesta de entrega diaria, conecta el porte comercial, mide en teléfono y publica. [Criterios permanentes](../codex/arte-06/ESTANDAR.md) · [Contrato, evidencias y límites](../codex/arte-06/caja/README.md).

> **MISIÓN URGENTE + ORDEN DEL PROPIETARIO «publícalo todo» · 13-dic-2026.** Rama `claude/funny-edison-k3a4i4`, versión **v25.1 · sw `f7c3`**. Estado vivo y notas para Codex: **[docs/codex/arte-05/INTEGRACION_CLAUDE.md §0](../codex/arte-05/INTEGRACION_CLAUDE.md)**. **En producción: `60aee8c` · `dpl_2XLuhDEEqf1evQQzCKqYq1W4QGzr`** (comprobado con `sw.js`, `src/ui.js`, `src/thumbs.js` idénticos al repositorio). Vuelta atrás de producción: `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8` (`a334e17`, sw `f7c1`).
> - **Publicado juntos (todo en partidas normales):** Arte 03/04/05 (L1–L4) de Codex; Santuario de Irión (`src/sanctuary/`, `wx.state.irion`, Aguja del Alba + Manto de Irión); más variedad en la R1; partida de ensayo «🧪» (no guarda); 30/60 FPS y panel de rendimiento; páginas de estudio de Codex (`arte.html`, `visual-lab.html`, `elite.html`, enlazadas desde la portada).
> - **Modo desarrollador** (Ajustes → 🛠): piezas infinitas, tienda de desarrollo con TODO el catálogo (`panelDev`, `devGrant`), invulnerable, mapa entero (capa que no se guarda), ir al Santuario, teletransporte (`devtools.js`). Marca `player.devUsed` (no puntúa). Apagarlo → `game.setDev(false)` / `devRevert`: vuelven las piezas reales (`player.dev.coins`) y el equipo de antes (`player.dev.snap`); lo `from:'dev'` desaparece. También al continuar una partida si el ajuste ya está apagado. Prueba: `tools/test-dev.mjs`.
> - **Mochila y tiendas en cuadritos** con miniatura 3D real (`src/thumbs.js`: lienzo WebGL aparte, bajo demanda, se libera solo; `armorShowcase` en `gear3d.js`). Tienda de vendedor: tocar → ficha → «Comprar».
> - **Arreglado al integrar:** la Aguja del Alba estaba en `UNIQUES` sin `unique` → `uniqueFor` reventaba al soltar botín (lo detectaron `test-criaturas` y `test-expedition`).
> - **E3 pendiente:** causas reales de muros blancos / apariciones / picos, presupuesto de streaming, cabañas con interior y rutinas. Nada de esto se ha medido en un móvil físico.
> - Capturas desde producción: `node tools/shots-produccion.mjs <url> <carpeta>`.

> **Integración Arte 05 · 13 de diciembre de 2026.** Arte 05 lote 3 de Codex (`47fbfe11`) está integrado en `claude/funny-edison-k3a4i4` con la puerta de las altas de L3 y la integración funcional de zorro, lince y oso. Estado, pruebas, Previews y promoción: **[INTEGRACION_CLAUDE.md](../codex/arte-05/INTEGRACION_CLAUDE.md)** (documento de coordinación con Codex). Producción sigue en `a334e17` (`f7c1`) hasta que el propietario apruebe la Preview B.

> **El documento más importante del relevo.** Arriba está el estado actual. Se sobrescribe en cada punto de control. El detalle de cada paso está en `checkpoints/<misión>.md`. Los bloques antiguos (de la 6B a la 7B) están archivados, literalmente, en `archivo/PUNTO_DE_REANUDACION_hasta_7B.md`. Si este documento no coincide con `git log` o con `git status`, manda el código.

## 1. Estado actual

**[2026-12-13] INTEGRACIÓN ARTE 05 (lote 3 de Codex): INTEGRADA Y PROBADA EN AUTOMÁTICO, EN PREVIEW, PENDIENTE DE APROBACIÓN DEL PROPIETARIO.**

- **Documento de coordinación con Codex:** `docs/codex/arte-05/INTEGRACION_CLAUDE.md` (estado, pruebas, Previews, qué entra y qué no en producción, procedimiento de promoción y vuelta atrás).
- **Preview A** (Codex tal cual, `47fbfe11`): `dpl_FmSK9svMeWm32ae9FpXHZx6kMobh`. **Preview B** (candidato a producción, rama de Claude): ver el documento de coordinación.
- **Próxima acción exacta:** cuando el propietario apruebe la Preview B tras probarla en el móvil, promoverla (§6 del documento de coordinación) y publicar la APK. Mientras tanto, producción sigue en `a334e17` (`f7c1`). La parte 2 de la 7C sigue sin encargo: **no empezarla sin él**.
- **Pendiente funcional de Claude** antes de activar las altas de L3 en partidas nuevas: balance de zorro, lince y oso en las cuatro dificultades; prueba física de las terrazas. Guardianes y alfas de `art05/encuentros.js`: controlador, punto débil, progresión, guardado de derrota y recompensa única.

**[2026-12-13] MISIÓN 7C — PARTE 1/2 (reconstrucción artística de personajes, equipamiento y criaturas): CERRADA, VERIFICADA Y DESPLEGADA.**

- **Informe:** `docs/fase7/INFORME_M7C1.md`. Encargo literal: `misiones/M07_C1_reconstruccion_artistica.md`. Checkpoints: `checkpoints/M07C1.md`.
- **Desplegado:** commit `a334e17`, `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8`, `sw.js` `f7c1`. APK 49055170935 correcta. https://maze-runner-laberinto.vercel.app
- **Próxima acción exacta: esperar el encargo de la parte 2** (reconstrucción ambiental, arquitectura, vegetación, iluminación y parkour natural). **No empezarla sin él.**
- **Qué dejó esta parte:**
  - **Criaturas:**
    - `src/anatomy3d.js`: tubos anatómicos y nivel de detalle según el tamaño;
    - `src/beast3d.js`: reescrito por familias; la zancada coincide con el avance, sin patinaje (`tools/test-pisada.mjs`).
  - **Custodio:** `src/boss3d.js`, de piedra tallada, bronce con pátina y runas. Los criterios para los jefes de la M8 están en el informe, §5.
  - **Metales:** `src/matlib.js`, con entorno PMREM procedural que sigue a la luz de la escena.
  - **Humanos:** se conservan (Quaternius CC0 y `actorlife.js`).
  - **Licencias:** se retiró `models/weapons.glb`.
  - **Comparativas** antes/después: `docs/fase7/visual-7c/` (9 hojas).
  - **Fallos antiguos arreglados al cerrar:**
    - oclusión (`visibility.js`, bloque entero);
    - pelea territorial y carroñero (`entities.js`, `ecology.js`);
    - salto que metía al zancudo en un tronco;
    - arnés de `test-experiencia`;
    - esquiva de `test-gameplay`.
- **Para la parte 2:**
  - el pack de naturaleza (7 archivos sin licencia documentada, ver `docs/fase7/RECURSOS_M7C1.md`) es lo primero que hay que resolver;
  - la escena más cara en rendimiento es el bosque de día.

## 2. Servidores para pruebas

- `:8010`: el repositorio (`python3 -m http.server 8010 --bind 127.0.0.1` desde `maze-runner/`).
- `:8011`: una versión anterior para comparar capturas, rendimiento o `test-oldsave`. Para la parte 2, la referencia es la f7c1 (`a334e17`). Se crea con:
  ```
  git worktree add --detach <dir> a334e17
  cd <dir>/maze-runner && python3 -m http.server 8011
  ```
  Se pierde al reiniciar el contenedor.
- `test-oldsave` necesita las dos versiones bajo un mismo origen. Se monta una carpeta con dos enlaces simbólicos, `old` (la versión anterior) y `new` (el repositorio), servida en `:8020`, y se lanza `node tools/test-oldsave.mjs http://localhost:8020`.
- **La semilla del mundo es la fecha:** compara siempre dos versiones el mismo día.

## 3. Problemas abiertos (detalle en `ESTADO_ACTUAL.md` §4)

- **P-M7B-2:** equilibrio entre clases, 2 criterios de `test-equilibrio`. Fuera del alcance de la 7C.
- **P-M7B-3** (`test-criaturas`): hoy 40/40 dos veces, pero se mantiene como intermitente.
- **P-M7B-1** (`test-camara`): hoy pasa (programas 73 → 73). Si falla, la prueba dice qué programa se compiló de más.
- **P-M7A-1** (`test-xnav`): causa encontrada y arreglada en la 7C (el salto aplicaba X e Y sin comprobar la diagonal). Vigilar.
- **Pack de naturaleza sin licencia documentada:** parte 2.
- **Nada se ha probado en un móvil físico.**

## 4. Versiones recuperables

| Versión | Commit | Despliegue | `sw.js` |
|---|---|---|---|
| v25.1 · desarrollador + cuadritos + arte 3/4/5 (publicada) | `60aee8c` | `dpl_2XLuhDEEqf1evQQzCKqYq1W4QGzr` | `f7c3` |
| 7C parte 1 | `a334e17` | `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8` | `f7c1` |
| 7B | `df7204f` | `dpl_GL3xPFuXSkuAX28MDfXHksAyWUga` | `f7b2` |
| 7A | `95c9f01` | `dpl_HF59yqqtGPVQhfbShYVeKtaijZmG` | `f7a1` |

> Arte 04 · Rama independiente sobre e3de2d8. [Volver a la entrega de arte](checkpoints/ARTE04.md). No sustituye el estado funcional anterior.

> Entrega Arte 04 para Preview · `58c8afddb5b76f727d348a18c3a28e8100f0f64c` · [Guía histórica](https://github.com/RetadorDPS/OmegaHub/blob/90f7d3963843f8f7312a04eb9078aa5371ff1ca8/maze-runner/DESPLEGAR_CON_CLAUDE.md) · [Galería y datos](../codex/arte-04/PARA_CHATGPT.md). Sin publicar, independiente de la rama funcional.
