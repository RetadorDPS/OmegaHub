> **G2 · SECTOR 3 «CIUDADELA DE LOS OLVIDADOS» · 30-dic-2026 · integración conjunta (Claude 1 mundo + Claude 2 arte).** Rama `g2/s03-mundo` (arte de `g2/s03-arte` fusionado). Encargo: `docs/G2-S03/{README,CONTRATO,CLAUDE-1,CLAUDE-2}.md`. **Aceptación, comandos y resultados: [docs/G2-S03/ACEPTACION.md](docs/G2-S03/ACEPTACION.md)**; registros `AVANCE-1.md` y `AVANCE-2.md`. **EN PRODUCCIÓN: `8e2fb58` = `dpl_BafZj6rY463wgMU2o5gweLiXAc5i`, sw `f7c9-g2s03-1` (verificado: dominio, versión, actualización desde el sw anterior, arranque en frío y APK).** Vuelta atrás: `0818c06` = `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3` (sw `f7c9-expedicion-1`). **No extender G2 ni empezar el Sector 4 hasta que Daniel lo pruebe.** Sin medir en un móvil físico.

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

> **EXP-01 · FASE CRÍTICA · estructura, volumen y cámara · 20-dic-2026 · §1–§9 CERRADA.** Encargo literal: `docs/continuidad/misiones/EXP01_fase_critica_estructura_camara.md`. Informe con antes/después y regresión: **[docs/exp01/INFORME_FASE_CRITICA.md](docs/exp01/INFORME_FASE_CRITICA.md)**. Checkpoints: `docs/continuidad/checkpoints/EXP01.md`. Rama `claude/funny-edison-k3a4i4`, cierre `69fddce`, **en producción: `dpl_8yguYk33BaZLZAP1Y4aNjuTweJWW`, sw `f7c6-exp01-1` (verificado)**; vuelta atrás `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`.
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

> **MISIÓN 12 · un solo juego: Mateo e Iria, sin clases · 19-dic-2026 · SOLO PREVIEW (rama `ccr-7cc92560-h40v46`, sw `f7c7-m12-1`). Producción sigue en `40c1c2c` hasta que el propietario lo pruebe: NO promover sin su orden.**
> - **Menú:** el menú principal sólo ofrece Continuar, Nueva partida, Cargar y Configuración.
> - **Fuera de la vista, con el código intacto:** el ensayo, la estilizada y Umbría, la expedición y el cooperativo local; los botones siguen en `.t-legacy`.
> - **Nueva partida:** se elige personaje, Mateo o Iria, en un visor 3D (`src/charview.js`).
> - **Sin clases:** la progresión es universal. Seis atributos, dominio por práctica que enseña las técnicas de cada arma, y misterios que se despiertan con ecos únicos. Las partidas de la 7B migran sin perder nada (`src/classes.js`, `src/data/classes.js`).
> - **Marea y Fragua:** son equipo real y el inicio temporal de las partidas nuevas. Las partidas guardadas las reciben desde Configuración → modo desarrollador.
> - **Detalle:** informe, mediciones (sólo SwiftShader) y pendientes en **[docs/m12/README.md](docs/m12/README.md)**. La prueba principal es `node tools/test-clases.mjs`; `test-equilibrio` queda retirada.

> **TRIPO 01 · 19-dic-2026 · SOLO PREVIEW `dpl_BcLp4hbkrAJJbJNhxURAAn2K7mnR` (rama `ccr-7cc92560-h40v46`) (no promover hasta que Daniel lo pruebe).** Mateo, Iria, Marea y Fragua (de Codex, `64fcc94`) se pueden elegir y equipar en la partida de ensayo. Usan la piel sobre el esqueleto y las animaciones del protagonista (`src/tripo01.js`; GLB en `models/tripo01/juego/`; proceso en `tools/tripo01/`). Informe y plan de medida en Android: **[docs/tripo01/README.md](docs/tripo01/README.md)**.

> **MISIÓN 11 · regreso al Maze Runner original y arsenal de alta calidad · 15-dic-2026.** El **juego original vuelve a ser la línea principal**. La estilizada se queda como experimento y no se amplía. Rama `claude/funny-edison-k3a4i4`.
> - **Lote A** (`df8d785`, `dpl_9JYxjggNmb6PUkvbWjNiTvS46NCs`, sw `f7c6-m11-1`): Pleamar, el Estuario, Velaria y la Égida de Pleamar pasan al original (`src/arsenal11.js`, `elite/equipo.js`, `src/externos.js`). Añade la armería de pruebas en la partida de ensayo («🧪», no se guarda) y «👁 Examinar equipo».
> - **Lote B** (`51dffc6`, `dpl_DLp2TWyx4HRfc5h4t289dj7kdjY1`, sw `f7c6-m11-2`; refinado B.1 del hacha turquesa: `82fd289`, `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`, sw `f7c6-m11-3`, **en producción y verificado**): cinco armas forjadas en Blender (`tools/elite/{abismo,azur,hierro,turquesa,sombra}.py`). Son **versiones originales** de la lámina del propietario, porque no se pudieron comprobar sus derechos. Las armas: Hoja del Abismo, Hoja de Azur, Hacha de Hierro Negro, Hacha de los Antiguos y Colmillo de Umbra. Son excepcionales de nivel 5: salen como botín y no se venden.
> - **Lote C · Armadura del Lobo Áureo** (`40c1c2c`, `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK`, sw `f7c6-m11-4`, **en producción y verificado**; vuelta atrás `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW`): diseño del propietario (lo generó en Tripo Studio, que pide suscripción para exportar), **reconstruido a mano en Blender** a partir de los fotogramas de su vídeo, sin extraer nada de Tripo (`tools/elite/lobo.py` → `elite/lobo.glb`/`-m.glb`). Cinco piezas vestibles (yelmo, coraza, guanteletes, quijotes, escarpes); `elite/equipo.js` admite ahora varios conjuntos por archivo (`CONJUNTOS`). Detalle, vías de exportación estudiadas y mediciones: **[docs/m11/lobo.md](docs/m11/lobo.md)**.
> - Producción, derechos, estadísticas, armería, capturas y mediciones: **[docs/m11/README.md](docs/m11/README.md)**.
> - **Sin medir en un móvil físico**: solo SwiftShader y pruebas automáticas. `test-equilibrio` falla desde antes de M11 (equilibrio de clases) y sigue pendiente.

> **ARTE 10 · traspaso de Codex a Claude · Lote 1 · 15-dic-2026.** El trabajo de Arte 10 de Codex no está en GitHub (último commit de Codex: `fec4655`) y no se ha podido recuperar. Claude ha integrado en la experiencia estilizada lo más cercano que sí existía, Élite 03 de Codex: Yelmo de Pleamar, arnés, guanteletes, quijotes y escarpes del Estuario, y Velaria. Ha añadido un escudo nuevo con el DSL de Codex, la **Égida de Pleamar** (`tools/elite/shield.py`). Es el equipo inicial, se combina por piezas y tiene una pestaña gratuita «Élite · pruebas» en la armería. Integración: `estilo/elite.js`. **En producción: `30f2844` · `dpl_kYTumv87fpJ8GgUyCV99ps4Kmc5F` · sw `f7c6-arte10-1`** (verificado por etag; vuelta atrás `dpl_BegMBQATobqGtw85mgdaFYYF6S7M`). **Continuidad, técnica (bpy 5.3.1 por PyPI), mediciones y pendientes: [docs/codex/arte-10/README.md](docs/codex/arte-10/README.md).** Pruebas: `test-estilo` 35/35 y `test-estilo-oldsave` 4/4. Sin medir en un móvil físico.

> **MISIÓN 09 · experiencia estilizada jugable · 14-dic-2026.** Rama `claude/funny-edison-k3a4i4`, commit `cf8f41a`, despliegue `dpl_BegMBQATobqGtw85mgdaFYYF6S7M` (producción, maze-runner-laberinto.vercel.app), sw `f7c6-estilo09-1`. El menú principal ofrece dos experiencias: la **original** (intacta) y la **estilizada** (`estilo.html` + `estilo/`, partidas propias en `mr_estilo_v1`, se juega en horizontal). Informe, sistemas y límites: **[docs/estilo/README.md](docs/estilo/README.md)**. Prueba: `node tools/test-estilo.mjs` (33/33 en SwiftShader). Capturas: `node tools/estilo/juego.mjs salida.png guion.js`. **Sin medir en un móvil físico.** El propietario decide qué dirección visual sigue el proyecto: **no retirar ninguna de las dos experiencias sin su orden.**

> **Arte 07 · 14-dic-2026.** Rama independiente `codex/arte-07`, ejecutable `afcc4c5` sobre 6e31d99 y la base funcional 9b60b5b. Validación y publicación a cargo de Claude. [Procedimiento](DESPLEGAR_CON_CLAUDE.md) · [Pruebas y guardianes pendientes](docs/codex/arte-07/README.md). No desplegado por Codex.

> **Arte 06 · Caja del Área · candidato de integración** en `codex/arte-06`, ejecución `4f28433` sobre v25.1. Codex integra arte y mide por escena. Claude valida la propuesta de entrega diaria, conecta el porte comercial, mide en teléfono y publica. [Criterios permanentes](docs/codex/arte-06/ESTANDAR.md) · [Contrato, evidencias y límites](docs/codex/arte-06/caja/README.md).

> **Arte 06 · entrega 3 para validar sobre f7c5.** Codex publicó `80c6503` en la rama artística `codex/arte-06`. Claude valida y despliega. Leer `maze-runner/DESPLEGAR_CON_CLAUDE.md` y `maze-runner/docs/codex/arte-06/tercera/README.md`. Faltan pruebas en teléfono de adaptación, gestos y temperatura. La entrega 2 ya se incorporó a f7c5.


> **Arte 05 · lote 3 integrado, pendiente de aprobación.** Codex (rama `codex/produccion-artistica-05`) dirige arte, modelado, materiales, equipamiento, criaturas, arquitectura, biomas, animación y optimización visual. Claude Code mantiene las funciones, integra y despliega en Vercel. Coordinación permanente: [INTEGRACION_CLAUDE.md](docs/codex/arte-05/INTEGRACION_CLAUDE.md) (Claude) y [DESPLEGAR_CON_CLAUDE.md](DESPLEGAR_CON_CLAUDE.md) (Codex). Producción: `a334e17` hasta que el propietario apruebe.

# Maze Runner: puerta de entrada para agentes

Eres un agente que continúa el desarrollo de **Maze Runner**, un juego de supervivencia y exploración en un laberinto monumental. Se juega en el navegador y como APK, y está pensado primero para móvil.

**No empieces desde cero, no rehagas sistemas que ya funcionan y no confíes en tu memoria: la memoria del proyecto es este repositorio.**

## 1. Lee en este orden (≈ 15 min)

1. `docs/continuidad/PUNTO_DE_REANUDACION.md`: **dónde se quedó el trabajo y la próxima acción exacta.** Es lo más importante.
2. `docs/continuidad/EMPEZAR_AQUI.md`: el protocolo de relevo (13 pasos) y el índice de documentos, con **una sola fuente de verdad por tema**.
3. `docs/continuidad/ESTADO_ACTUAL.md`: rama, commits, despliegue, pruebas y problemas conocidos.
4. La misión activa, **completa**: `docs/continuidad/misiones/` (el nombre está en el punto de reanudación).
5. Según lo que vayas a tocar:
   - `docs/CONTINUIDAD.md`: mapa técnico, módulos y datos que no se pueden romper;
   - `docs/PROTOCOLO.md`: cómo se ejecuta una misión;
   - `docs/fase1/DECISIONES.md`: las decisiones de arquitectura (ADR), que son vinculantes.
6. Solo si hace falta: `docs/continuidad/DOCUMENTO_MAESTRO.md` (visión) y `docs/continuidad/HOJA_DE_RUTA.md` (las 10 misiones).

## 2. Normas que no se negocian (resumen; el detalle está en `docs/PROTOCOLO.md` §0)

- **Dinero:**
  - 0 € de presupuesto;
  - sin servicios ni APIs de pago;
  - sin dependencias innecesarias.
- **Qué se conserva:**
  - no reconstruir el juego ni cambiar el motor (three.js r169 vendorizado, JS con módulos ES y sin bundler);
  - **la Región 1 no cambia**: mismas dimensiones, misma estructura y mismo consumo de azar (`node tools/test-sectors.mjs`);
  - **las partidas guardadas se protegen**: los campos nuevos son opcionales y cada versión carga las anteriores (`node tools/test-oldsave.mjs`);
  - los datos del cooperativo nunca tocan las 3 ranuras individuales.
- **Secretos:** nunca subir `service_role`, tokens ni contraseñas.
- **Fuera de alcance:** chat, voz, PvP, rankings, clanes y emparejamiento público.
- **Honestidad:** no inventar resultados. Distinguir siempre entre prueba automática, clientes independientes y dispositivo físico. Hasta hoy, nada se ha probado en un móvil físico desde el entorno de los agentes.
- **Git:**
  - una misión cada vez; al terminarla se informa y **se espera** a la siguiente;
  - nada de `force-push`, `reset` sobre la rama publicada ni borrar ramas.
- **`MazeRunner.html`** (un solo archivo): se regenera con `node tools/build-single.mjs` y se comprueba con `node tools/test-singlefile.mjs`, **solo al cerrar una misión o parte** (pesa unos 30 MB: regenerarlo en cada commit llenaría el historial). P-16 quedó arreglado en el relevo 2 de la M4.

## 3. Comprobar el estado del código

```bash
cd maze-runner && git status --short && git log --oneline -5
git branch --show-current                          # debe ser claude/funny-edison-k3a4i4
node tools/test-world.mjs && node tools/test-sectors.mjs && node tools/test-nav.mjs   # Node, ~1 min
python3 -m http.server 8010 --bind 127.0.0.1 &      # para las pruebas con navegador (tools/test-*.mjs)
```

Los comandos completos están en `docs/continuidad/ENTORNO_Y_HERRAMIENTAS.md`.

## 4. Cómo trabajar

- **Rama:** `claude/funny-edison-k3a4i4`. Se empuja con `git push -u origin claude/funny-edison-k3a4i4`, con hasta 4 reintentos y espera creciente. Sin PR.
- **Commits pequeños**, con el prefijo de la misión (`M4A · …`). Un trabajo a medias se guarda igualmente con el prefijo `[WIP]` y se dice en el punto de reanudación.
- **Puntos de control.** Después de cada unidad de trabajo, actualiza `docs/continuidad/PUNTO_DE_REANUDACION.md` y añade una línea en `docs/continuidad/checkpoints/<misión>.md`. Después, commit y empuje. La sesión puede cortarse sin aviso.
- **Idioma:** informes y documentos en español.

## 5. Qué puedes hacer sin preguntar, y cuándo hay que consultar

**Autorizado:**
- investigar, implementar, probar, corregir y optimizar;
- tomar decisiones técnicas reversibles;
- desplegar en Vercel el commit verificado (proyecto `maze-runner-laberinto`).

**Consulta al propietario solo si hay:**
- una decisión de producto que no esté definida;
- un bloqueo importante;
- riesgo para los datos;
- un cambio irreversible;
- necesidad de dinero, credenciales o permisos;
- una contradicción grave.

Si hay que consultar a ChatGPT, prepara un mensaje independiente que incluya el contexto, las alternativas y una recomendación.
