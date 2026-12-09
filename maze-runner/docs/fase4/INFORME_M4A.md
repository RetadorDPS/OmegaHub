# Informe · Misión 4 · Parte A: biomas

Rama `claude/funny-edison-k3a4i4`. Commit base: `a1e56f0` (producción antes de M4). La misión completa está en `docs/continuidad/misiones/M04_A_biomas.md`, y la decisión de arquitectura es el ADR-014 (`docs/fase1/DECISIONES.md`).

> **Cómo se ha probado.** Todo lo de este informe se midió en este contenedor:
> - pruebas automáticas en Node;
> - Chrome sin pantalla con GL por software (SwiftShader).
>
> **No se ha probado en un móvil físico.** Los fps de SwiftShader no representan un teléfono: sirven para comparar antes y después en el mismo equipo.

## 1. Qué se ha hecho

### 1.1 Arquitectura en tres capas (ADR-014)

| Capa | Archivo | Qué contiene |
|---|---|---|
| Datos | `src/data/biomes.js` | Catálogo central con 10 tipos de casilla (`TILES`), 31 tipos de accesorio (`DRESS_KINDS`) y los biomas (`BIOME_CATALOG`). Cada bioma define identidad, paleta, casillas, luz y niebla de día y de noche, partículas, agua, audio (camas de día y de noche, sonidos puntuales, reverberación, filtros), vestido, presupuesto y transiciones, además de peligros, recursos, criaturas y puntos de interés, que quedan **declarados** para la parte B. `validateBiomes()` lo comprueba. |
| Lógica | `src/biomeworld.js` | Capa determinista, con azar propio que **no consume el del mundo**. Calcula: <ul><li>el terreno: seco, agua, barro y caminos secos garantizados;</li><li>la influencia de los biomas vecinos (radio de 24 u);</li><li>los accesorios por bloques de 32 × 32 celdas, perezosos;</li><li>los obstáculos con colisión, el frenado y la superficie de los pasos.</li></ul> |
| Presentación | `src/biome3d.js` | Vestido 3D por bloques, con una malla fusionada por material y bloque, carga de un bloque por fotograma y liberación al alejarse. También las partículas por bioma. |

La atmósfera (`render3d._biomeMix`) y el audio (`ambience._catalogMix`) leen el mismo catálogo y mezclan los biomas vecinos según su influencia.

### 1.2 Los cinco biomas (sectores de las Ruinas Exteriores, `r02`)

| Bioma | Sectores | Qué lo distingue |
|---|---|---|
| **Bosque del laberinto** | Los Contrafuertes (`s02`), Los Arcos Rotos (`s11`) | Muro con musgo profundo (casilla 9) y suelo de bosque. Árboles en las salas, raíces, helechos, hojas, enredaderas y columnas de luz. Polen de día, luciérnagas de noche. Pájaros de día, grillos y bestias de noche. |
| **Pantano** | El Jardín Ahogado (`s08`), El Acueducto (`s09`) | Muro verdoso y suelo de barro (casilla 6). Agua real que frena (×0,85) y suena a agua, barro (×0,9), juncos, pasarelas de tablones sobre los caminos secos, árboles muertos y niebla más densa. Mosquitos de día, luciérnagas de noche. Camas de agua y grillos. |
| **Ruinas antiguas** | La Brecha (`s01`), El Foso Seco (`s03`), La Gran Plaza (`s05`), El Osario (`s10`) | Columnas enteras y caídas, arcos monumentales sobre los pasillos, estatuas de custodios, altares, losas con inscripciones y cascotes. Polvo en suspensión. Viento suave. |
| **Cavernas** | Las Criptas (`s12`, bajo tierra) | Roca de cueva (casilla 7), estalactitas, estalagmitas (con colisión), cristales que brillan, cauces de agua y luz fría. Goteo, agua y zumbido grave, con filtro y reverberación de túnel. |
| **Fortaleza** | Las Grietas (`s04`), La Torre Caída (`s06`), Las Salas Hundidas (`s07`) | Sillares y losas (casilla 8), almenas sobre los muros, braseros, estandartes, rejillas, armeros y pilas de armaduras. Ceniza de día, brasas de noche. Ráfagas y viento. |

La Región 1 sigue **idéntica**: los mismos muros, el mismo consumo de azar y ningún obstáculo nuevo. Solo recibe vestido decorativo sin colisión (raíces, hojas, enredaderas, helechos), y El Área conserva la suya.

### 1.3 El sonido diurno

**Antes.** Todo el laberinto sonaba de día igual: viento 0,42, ráfagas 0,15, zumbido 0,1 y pájaros 0,15. Era una cama grave y constante, y es el «sonido diurno desagradable y excesivamente alto».

**Después.** Cada bioma tiene su propia mezcla de día y de noche. El zumbido desaparece de día, y las camas pasan por los controles de volumen por categoría. Se mide con `tools/audio-loudness.py` (ffmpeg y numpy sobre los archivos reales del banco; suma de potencias con las ganancias de cada mezcla):

| Mezcla | RMS (dBFS) | P90 (dBFS) |
|---|---|---|
| ANTES · laberinto, día (todos los sectores) | **−33,2** | −32,1 |
| ANTES · laberinto, noche | −29,4 | −28,2 |
| DESPUÉS · bosque, día | −38,2 | −35,6 |
| DESPUÉS · pantano, día | −41,7 | −41,2 |
| DESPUÉS · ruinas, día | −41,0 | −39,9 |
| DESPUÉS · cavernas, día | −39,1 | −36,4 |
| DESPUÉS · fortaleza, día | −41,9 | −41,2 |
| DESPUÉS · noches (5 biomas) | −35,4 … −39,5 | |

El día baja entre 5 y 9 dB, y deja de ser el mismo zumbido en todas partes. Si se quiere repetir la medida: `node _tmp/m4/mixes.mjs | python3 tools/audio-loudness.py`.

### 1.4 Día y noche

Por bioma y en las dos franjas cambian:
- la luz del sol y la hemisférica, con su tinte;
- la densidad y el tinte de la niebla;
- las partículas;
- las camas de audio.

Con los perfiles altos, el vestido proyecta sombras. Las partículas se apagan durante la intro y en El Área.

### 1.5 Colisiones

Árboles, columnas, estatuas, altares, braseros, columnas caídas, árboles muertos y estalagmitas tienen colisión real (`world.circleBlocked`), tanto para el jugador como para las criaturas. Las criaturas los rodean (`bio.blockerAhead` en `entities.js`).

Un obstáculo solo se coloca si cumple todo esto:
- queda fuera de la Región 1;
- no está a menos de su radio + 1,3 u de un punto de interés, una escotilla, una puerta o un punto de aparición;
- deja un paso de 2,6 u como mínimo;
- está a más de 3 celdas del borde de su bloque;
- **no parte en dos las celdas libres de alrededor**. Esto se comprueba con una conectividad local, con el radio del jugador; se añadió en esta misión porque `test-biomes` encontró rincones aislados.

### 1.6 Carga dinámica y liberación

El vestido se construye **por bloques** de 32 × 32, **uno por fotograma**, solo dentro del alcance del perfil gráfico:

| Perfil | Alcance (`bioRange`) | Detalle pequeño (`bioNear`) |
|---|---|---|
| Bajo | 64 u | 26 u |
| Medio | 80 u | 32 u |
| Alto | 96 u | 40 u |
| Ultra | 128 u | 52 u |

Los bloques se liberan (geometría con `dispose`) al pasar del alcance + 20 u o al cambiar de planta. Los materiales y texturas se comparten entre bloques. Los datos de un bloque se calculan una vez y no se rehacen. Los de la Región 1 se rehacen si sus muros cambian por la noche.

Nunca se cargan todos los biomas a la vez.

## 2. Pruebas

### 2.1 `tools/test-biomes.mjs` (nueva)

`node tools/test-biomes.mjs` (servidor en :8010; `--node` para hacer solo la parte 1). **Resultado: 120 de 120 correctos.**

**Parte 1, en Node, con 4 semillas:**
- el catálogo es válido;
- los 5 biomas están asignados a sectores;
- la capa es determinista;
- la capa no altera la rejilla, las regiones ni el consumo de azar del mundo;
- ningún obstáculo en la Región 1, junto a un punto de interés ni fuera del suelo;
- **los obstáculos no aíslan ninguna celda libre**: BFS con el radio del jugador en las dos plantas;
- en los sectores con agua, hay camino seco hasta todas las entradas y puntos de interés. El agua ocupa entre el 25 y el 30 % del pantano y en torno al 5 % de las cavernas.

**Parte 2, en Chrome:**

*En cada bioma, de día y de noche (la noche es real: `cycleT ≥ DAY_LEN`, `dayFactor` 0,18):*
- el jugador está en el bioma;
- el material propio de muro y suelo está cargado;
- el vestido 3D está construido;
- salen las partículas del catálogo;
- las camas de audio y los sonidos puntuales son los del bioma.

*Resto de comprobaciones:*
- en el agua, el frenado es ×0,82 y los pasos suenan a agua; en seco no hay frenado;
- en el borde entre ruinas y fortaleza pesan los dos biomas, y la niebla y el audio se mezclan;
- al volver a El Área se liberan los bloques (194 liberados; quedan 4);
- una segunda vuelta por los 5 biomas no hace crecer la geometría (531 → 519 geometrías; 202 → 203 texturas);
- en las 4 dificultades (fácil, normal, difícil y pesadilla), una partida nueva tiene los biomas activos;
- no hay errores de JavaScript.

**Defecto que encontró la prueba y quedó corregido (`6555b37`).** Antes de corregirlo:
- entre 1 y 8 celdas libres por semilla quedaban aisladas por obstáculos, en rincones sin salida tapados por una columna o un árbol;
- en 3 semillas había un obstáculo a menos de 2,6 u de un punto de interés.

Ahora `biomeworld._keepsFlow` comprueba la conectividad local y `_clearNear` mide la distancia desde la posición final del obstáculo. La densidad se compensa: con la semilla 1 había 2167 obstáculos antes y hay 2007 ahora.

### 2.2 Regresión completa

Ejecutada en este entorno el 9 de diciembre de 2026, sobre el código de cierre de la parte A. Todo son **pruebas automáticas** (Node, o Chrome con SwiftShader, sin GPU). Nada de esto se ha probado en un móvil físico.

**Primera pasada completa** (CONTINUIDAD §7, con `test-biomes`, y `test-oldsave` contra las dos versiones publicadas anteriores):

| Prueba | Resultado | Prueba | Resultado |
|---|---|---|---|
| `test-world` | ✅ | `test-occlusion` | ✅ |
| `test-sectors` (Región 1 idéntica) | ✅ | `test-stream` | ✅ |
| `test-nav` | ✅ | `test-expansion` | ✅ |
| `test-slots` | ✅ | `test-devtools` | ✅ |
| `test-coop-slots` | ✅ 7/7 | `test-xnav` | ✅ |
| `test-gameplay` | ✅ 64/64 | `test-loco` | ✅ 49/49 |
| `test-mobile` | ✅ 12/12 | `test-perf` | ✅ 9/9 |
| `test-m42-ui` | ✅ | `test-ai` | ✅ 28/28 |
| `test-audio` | ✅ 18/18 | `test-cine` | ✅ |
| `test-escape` | ✅ 18/18 | `test-expedition` | ✅ 17/17 |
| `test-v19` | ✅ 26/26 | `test-coop` (dos clientes contra Supabase real) | ✅ 25/25 |
| `test-oldsave` contra `a1e56f0` (M3) | ✅ | `test-oldsave` contra `2920694` (E2) | ✅ |

**Cuatro pruebas fallaron en la primera pasada** y se resolvieron así:

- **`test-bowpad` (6/7) y `test-biomes` (118/120).** No eran fallos del juego, sino de la prueba: medían con el reloj de pared, y con SwiftShader el juego va a 1–3 fps, así que en el tiempo de espera no daba tiempo a que el juego avanzara. Ahora miden en tiempo de juego (`game.time`). Repetidas: **bowpad 7/7, biomes 120/120**.
- **`test-difficulty` y `test-runs-server`.** Con la máquina cargada, `test-difficulty` agotó su tiempo, y `test-runs-server` no llegaba a Supabase porque Node no usaba el proxy del entorno (hace falta `NODE_USE_ENV_PROXY=1`, documentado en ENTORNO_Y_HERRAMIENTAS). Repetidas: **difficulty 56/56, runs-server 16/16**.
- **`test-singlefile`.** Fallaba porque `MazeRunner.html` era el de la versión anterior. Se regenera al cerrar la parte (ver más abajo).

**Después de la optimización de rendimiento** (§2.3), que solo toca el dibujo, se repitieron las pruebas que la tocan: **`test-sectors` ✅, `test-biomes` 120/120, `test-mobile` 12/12, `test-perf` 9/9 y `test-singlefile` 5/5** (con `MazeRunner.html` regenerado). `test-perf` falló una vez en «geometrías y texturas no crecen»: las geometrías **bajaban** (371 → 206 → 195), y la comprobación usaba el valor absoluto y tomaba la muestra a los 4 s de reloj, a mitad de la construcción de bloques. Antes del cambio pasó en las dos repeticiones siguientes; ahora espera 4 s de juego y solo falla si crecen, y con el cambio da 9/9. Como el cambio toca la vegetación de los muros y el vestido, se repitieron también `test-gameplay` (64/64), `test-stream` ✅ (de 1480 geometrías creadas por la carga dinámica, 0 sin liberar) y `test-occlusion` ✅ (la oclusión no cambia la imagen).

### 2.3 Rendimiento

Medido con `tools/bench-scenes.mjs` en Chrome con SwiftShader: es render **por CPU**, sin GPU, y sirve para comparar versiones entre sí, no para predecir los fps de un teléfono. Se usa `NOADAPT=1` (sin la adaptación automática, que en un móvil bajaría la resolución o el perfil). «Antes» es `a1e56f0` (M3, en producción hasta ahora); «después» es el cierre de la parte A. Cada celda tiene fps, triángulos dibujados y llamadas de dibujo. Con SwiftShader las medidas oscilan alrededor de ±1 fps entre una pasada y otra.

| Escena | Medio antes | Medio después | Bajo antes | Bajo después |
|---|---|---|---|---|
| campamento | 3,5 fps · 132 726 tri · 351 llam. | 4 fps · 132 764 tri · 355 llam. | 7 fps · 132 726 tri · 351 llam. | 7,8 fps · 132 726 tri · 351 llam. |
| pasillo día | 5 fps · 124 215 tri · 283 llam. | 5,3 fps · 104 591 tri · 290 llam. | 12,5 fps · 87 065 tri · 270 llam. | 11,9 fps · 78 095 tri · 282 llam. |
| pasillo noche | 5,2 fps · 120 395 tri · 158 llam. | 4,9 fps · 100 769 tri · 164 llam. | 10,9 fps · 72 341 tri · 123 llam. | 12,7 fps · 63 353 tri · 128 llam. |
| túneles | 9,1 fps · 26 223 tri · 43 llam. | 6,8 fps · 26 223 tri · 43 llam. | 15,9 fps · 26 223 tri · 43 llam. | 18,1 fps · 26 223 tri · 43 llam. |
| ruinas día | 5,1 fps · 107 733 tri · 125 llam. | 4,7 fps · 94 350 tri · 161 llam. | 11,2 fps · 63 387 tri · 105 llam. | 11,8 fps · 59 438 tri · 125 llam. |
| ruinas noche | 5,3 fps · 130 527 tri · 81 llam. | 5,7 fps · 87 485 tri · 98 llam. | 11,9 fps · 74 999 tri · 62 llam. | 13,1 fps · 54 516 tri · 73 llam. |
| **bosque día** | 5,4 fps · 84 837 tri · 124 llam. | **3,7 fps** · 147 719 tri · 186 llam. | 12,2 fps · 57 600 tri · 110 llam. | **9,2 fps** · 105 136 tri · 164 llam. |
| **bosque noche** | 5,7 fps · 99 861 tri · 155 llam. | **3,7 fps** · 163 863 tri · 218 llam. | 12,6 fps · 63 704 tri · 122 llam. | **8 fps** · 111 240 tri · 176 llam. |
| pantano día | 4,2 fps · 188 177 tri · 92 llam. | 4,7 fps · 122 503 tri · 112 llam. | 10,3 fps · 135 118 tri · 89 llam. | 10,6 fps · 94 478 tri · 104 llam. |
| fortaleza día | 5,8 fps · 75 058 tri · 78 llam. | 5,9 fps · 54 335 tri · 107 llam. | 15 fps · 43 921 tri · 65 llam. | 13,7 fps · 36 037 tri · 89 llam. |
| cavernas | 8 fps · 26 767 tri · 43 llam. | 6,5 fps · 41 317 tri · 70 llam. | 19 fps · 24 799 tri · 39 llam. | 15,9 fps · 38 037 tri · 62 llam. |

Carga hasta el menú: unos 9–10 s en las dos versiones.

**Optimización hecha antes de cerrar.** La primera medida del cierre dio, en «bajo», 7,2 fps y 140 111 triángulos en el bosque de día, y 8,5 fps en el pantano. Desglosando el dibujo por sistema (`BD=1`) salió que:
- casi la mitad de los triángulos era la vegetación de los muros (`wallflora3d.js`), y en ella pesaban sobre todo tres piezas pequeñas: la seta (844 triángulos cada una), la hierba rizada (440) y el trébol (353);
- el vestido de los biomas costaba unos 2 fps en el bosque, repartidos entre lo pequeño, los árboles y el resto.

Cambios (solo de dibujo; ni el mundo, ni las colisiones, ni el azar):
- **`floraLite`** (perfiles «bajo» y «medio»): esas tres piezas se cambian por la hierba corta (149) y una planta (48), con el mismo consumo de azar;
- **`floraNear`** («bajo» 14 u, «medio» 20 u; antes 26 u para todos): alcance de lo pequeño de los muros;
- **`bioTreeNear`** («bajo» 22 u, «medio» 32 u): más allá, el árbol del paquete de naturaleza se sustituye por un árbol sencillo (tronco y copa en planos);
- en «bajo», el vestido pequeño de los biomas pasa de densidad 0,55 a 0,45 y de 26 a 20 u de alcance.

Resultado en «bajo»: bosque de día de 7,2 a 9,2 fps (de 140 111 a 105 136 triángulos), pantano de 8,5 a 10,6 fps (ya por encima de antes y con menos triángulos que antes).

**Lo que queda, sin maquillar:**
- **El bosque sigue siendo más caro que antes**: unos 3 fps menos en «bajo» (12,2 → 9,2) y unos 1,7 fps menos en «medio» (5,4 → 3,7). Es el bioma con más vestido nuevo: árboles, raíces, helechos y hojas.
- **Las cavernas** bajan de 19 a 15,9 fps en «bajo» y de 8 a 6,5 en «medio», aunque siguen siendo la escena más ligera.
- **El resto** (Región 1, ruinas, pantano, fortaleza) queda igual o mejor, dentro del ruido de la medida.
- **En un móvil no se ha medido.** En un teléfono real la adaptación automática bajaría la resolución o el perfil si el bosque no llega a su objetivo de fps. Que eso baste está **sin comprobar en dispositivo físico**.

## 3. Capturas

Las tomó `test-biomes` en el juego real, con Chrome y SwiftShader. El perfil gráfico lo elige la adaptación automática; con SwiftShader suele acabar en «Bajo».

| | Día | Noche |
|---|---|---|
| Bosque | ![](m4a/bosque_dia.png) | ![](m4a/bosque_noche.png) |
| Pantano | ![](m4a/pantano_dia.png) | ![](m4a/pantano_noche.png) |
| Ruinas | ![](m4a/ruinas_dia.png) | ![](m4a/ruinas_noche.png) |
| Fortaleza | ![](m4a/fortaleza_dia.png) | ![](m4a/fortaleza_noche.png) |
| Cavernas | ![](m4a/cavernas_dia.png) | ![](m4a/cavernas_noche.png) |

Transición entre ruinas y fortaleza: ![](m4a/transicion.png)

## 4. Recursos

**No se incorporó ningún recurso externo nuevo.** No se hizo una búsqueda nueva en catálogos externos. La decisión fue construir los biomas con:
- texturas y modelos que ya están en el repositorio y en `docs/LICENCIAS.md` (Poly Haven CC0, Quaternius CC0, el pack de naturaleza del propietario);
- geometría y texturas procedurales propias: 8 texturas nuevas en `src/textures.js` y toda la geometría de `src/biome3d.js`.

El motivo es que no añade descargas ni riesgos de licencia y cabe en el presupuesto de memoria de un móvil.

**Pendiente heredado.** `models/nature.glb`, `nat_bark` y `nat_leaves` siguen sin autor ni licencia documentados. Ver `docs/continuidad/RECURSOS_Y_LICENCIAS.md`.

## 5. Criterios de aceptación (§16)

Estado de cada criterio y la prueba que lo respalda. «Automática» quiere decir Node o Chrome con SwiftShader en este entorno; nada se ha comprobado en un móvil físico.

| Criterio | Estado | Cómo se comprobó |
|---|---|---|
| Funcionamiento de las misiones anteriores | ✅ Cumplido | Regresión completa en verde (§2.2), con la Región 1 idéntica (`test-sectors`) y las partidas de M3 y E2 cargando (`test-oldsave`). Automática. |
| Existencia real y jugable de los cinco biomas | ✅ Cumplido | `test-biomes`: el jugador entra en cada bioma, de día y de noche, con su material, vestido, partículas y audio. Automática, y capturas en §3. |
| Diferenciación visual | ✅ Cumplido | Material propio de muro y suelo por bioma (comprobado por la prueba), vestido distinto y capturas de §3. La valoración estética es de quien mire las capturas. |
| Transiciones ambientales | ✅ Cumplido | `test-biomes`: en el borde entre ruinas y fortaleza pesan los dos biomas, y la niebla y el audio se mezclan. Captura `transicion.png`. |
| Audio propio por región | ✅ Cumplido | `test-biomes` comprueba que las camas y los sonidos puntuales son los del bioma, de día y de noche; `test-audio` 18/18. |
| Mejora del sonido diurno | ✅ Cumplido | El día baja entre 5 y 9 dB RMS según el bioma (§1.3), medido sobre los archivos reales con `tools/audio-loudness.py`. Es una medida, no una escucha en un teléfono. |
| Integración con día y noche | ✅ Cumplido | Luz, niebla, partículas y audio cambian por bioma y franja; `test-biomes` usa una noche real (`cycleT ≥ DAY_LEN`). |
| Colisiones | ✅ Cumplido | `test-biomes`, parte en Node: ningún obstáculo aísla celdas (BFS con el radio del jugador, en las dos plantas) y hay camino seco hasta las entradas. En Chrome: el agua frena ×0,82 y en seco no. `test-gameplay` 64/64. |
| Carga dinámica | ✅ Cumplido | Los bloques del vestido se crean por cercanía, uno por fotograma; al volver a El Área se liberan (194 liberados; quedan 4). |
| Rendimiento | ⚠️ Cumplido con reservas | Optimizado antes del cierre (§2.3). La Región 1, las ruinas, el pantano y la fortaleza quedan igual o mejor. **El bosque sigue unos 3 fps por debajo de antes en «bajo»** y las cavernas bajan algo. Medido con SwiftShader, sin GPU; **sin medir en un móvil físico**. |
| Liberación de recursos | ✅ Cumplido | Una segunda vuelta por los 5 biomas no hace crecer la memoria de la GPU (531 → 519 geometrías; 202 → 203 texturas). |
| Compatibilidad con las cuatro dificultades | ✅ Cumplido | `test-biomes`: en fácil, normal, difícil y pesadilla una partida nueva tiene los biomas activos; `test-difficulty` 56/56. |

## 6. Limitaciones conocidas

- **Sin móvil físico.** Nada de esto se ha probado en un teléfono real.
- **Nombres de sector heredados.** Algunos nombres de la M3 ya no describen su bioma: «Las Grietas» es ahora fortaleza y «El Acueducto» es pantano. Se conservan porque aparecen en mapas, avisos y partidas guardadas. Cambiarlos es una decisión de producto.
- **Licencia de `nature.glb`.** Sigue pendiente (ver §4).
- **Rendimiento del bosque.** Sigue por debajo de antes, sobre todo en «bajo» (§2.3). Si en un teléfono real no llega, el siguiente paso sería una copa de árbol con menos hojas recortadas (lo que más dibuja), o menos árboles por sala en «bajo».
- **Solo datos, para la parte B.** Peligros, recursos, criaturas por bioma, puntos de interés y el multiplicador de criaturas de día y de noche (`dayNight.creatures`) están declarados en el catálogo, pero no tienen efecto en el juego.

## 7. Qué corresponde a la parte B

Secretos, exploración, recursos por bioma, peligros ambientales (agua profunda, derrumbes, gas, trampas), criaturas propias de cada bioma y puntos de interés nuevos.

Los campos ya existen en `BIOME_CATALOG`; la parte B los convertirá en mecánicas.
