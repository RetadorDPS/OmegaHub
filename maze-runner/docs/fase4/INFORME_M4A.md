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

[REGR]

### 2.3 Rendimiento

[BENCH]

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

[CRITERIOS]

## 6. Limitaciones conocidas

- **Sin móvil físico.** Nada de esto se ha probado en un teléfono real.
- **Nombres de sector heredados.** Algunos nombres de la M3 ya no describen su bioma: «Las Grietas» es ahora fortaleza y «El Acueducto» es pantano. Se conservan porque aparecen en mapas, avisos y partidas guardadas. Cambiarlos es una decisión de producto.
- **Licencia de `nature.glb`.** Sigue pendiente (ver §4).
- **Prueba de locomoción.** `test-loco` mantiene el fallo previo P-M4-1 (3 de 1600 casos), que ya fallaba igual en `e163fe2`, antes de M4.
- **Solo datos, para la parte B.** Peligros, recursos, criaturas por bioma, puntos de interés y el multiplicador de criaturas de día y de noche (`dayNight.creatures`) están declarados en el catálogo, pero no tienen efecto en el juego.

## 7. Qué corresponde a la parte B

Secretos, exploración, recursos por bioma, peligros ambientales (agua profunda, derrumbes, gas, trampas), criaturas propias de cada bioma y puntos de interés nuevos.

Los campos ya existen en `BIOME_CATALOG`; la parte B los convertirá en mecánicas.
