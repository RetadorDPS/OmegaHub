# G2 · Sector 3 · Avance de Claude 1 (mundo, cámara, jugabilidad e integración)

Rama `g2/s03-mundo` (desde `origin/g2-sector-3` `5bccdd6` + docs `16e7c02` de EXP-01C). Producción al empezar:
`0818c06` = `dpl_4JZbdPiBitR9odK1WvvBRxnXdTt3` (**SHA y despliegue de vuelta atrás**). Claude 2 trabaja en `g2/s03-arte`
(aún no existe en el remoto al empezar).

---

## Hito A1.0 · medición base (antes de tocar nada)

### Dónde está el Sector 3
- `src/world.js`, `SECTOR_DEF` `{ n: 3, r: 1, c: 2, biome: BIOME.A }`: bloque 3×3 de la Región 1, fila 1 y columna 2. Su
  tamaño depende de la semilla: `colW[2]` ∈ {17, 19, 21} y `rowH[1]` ∈ {23, 25, 27} celdas lógicas. Con DIL = 6 da
  102–126 × 138–162 m. Lo tallan `carveMaze` (backtracking + trenzado 7 %) y `dilate`.
- `src/data/regions.js`: `'r01.s03': R1(3, 'Sector 3', { danger: 1 })`, más el enlace
  `{ id: 'r01-r02.brecha', a: 'r01.s03', b: 'r02.s01', type: 'door', lever: 'a', name: 'Portón de la Brecha' }`.
- `src/sectors.js`: nombre visible «Sector 3». Es `isLegacy`. No está en `w.sectors` ni en `w.sectorById`, que sólo
  tienen la expansión.
- **Accesos:**
  - oeste: la puerta de El Área (es el «acceso este desde el Área»);
  - norte: la puerta del Sector 2;
  - sur: la puerta del Sector 4;
  - este: el portón `r01-r02.brecha` (`w.gates[0]`, en la columna de anillo lx 64), con su palanca
    `r01.s03.lever-r01-r02.brecha` (`w.pois`) del lado de S03. Lleva a `r02.s01` «La Brecha».

### Inventario de lo que hay en S03 (revisión `0818c06`)
| Qué | Dónde | Cómo se guarda o cómo depende de las coordenadas |
|---|---|---|
| Puertas R1 (3) y portón de la Brecha | anillo del bloque | `w.doors` y `w.gates` por índice; `doorIdx` en la rejilla |
| Palanca de la Brecha | junto al portón, lado a | `w.pois`, id estable; estado `wx.state.gates` |
| Objetos y Grievers de la R1 | `randCell(3)` desde `w.cellsByRegion[0][3]` | **consumo de azar de la R1**: no puede cambiar de longitud |
| Restos, trampas, tiza, escarabajos (V17) | `Explore.generate` sobre las celdas de región | posición guardada en la partida |
| Huecos R1 de **otros** sectores | `r01.s02.esp2`, `r01.s04.esp1` caen dentro del rectángulo de S03 (frontera doble) | `w.r1Hollow.cells`; **no se tocan** |
| Rasgos de parkour (troncos, raíces) | 12 por semilla | índices de `w.pk.feats` (no se pueden desplazar) |
| Vestigio del sector 3 | `vestigios3d.js`: higuera estranguladora con cisterna | sólo dibujo |
| Noche | `game.reshuffleSector` → `world.reshuffleSector(3)` re-excava el interior entero; `save.js` lo repite al cargar | `reshuffleLog` en la partida |
| Navegación | `ai/nav.js`: la R1 se lee en la rejilla **lógica** (`lgrid`) | — |
| Mapa | `minimap.seen` por celda física | guardado |
| Secuencia | `sequence.js`: orden de sectores que se mueven | — |
| Misiones/NPC | ninguna atada a S03, aparte de la frase de Teo «el Sector 3 otra vez» (`camp.js`) y la ruta hacia la Brecha | — |

### Medidas base (Node, `node tools/g2-s03/medir.mjs`; datos en `evidencia/medidas-antes.json`; mapas `evidencia/antes-<semilla>.png`)
| Semilla | Bloque (x, y, ancho, alto) | m² | Suelo alcanzable | Bifurcaciones | Callejones | Entrada→Brecha | →Norte | →Sur | Generación del mundo |
|---|---|---|---|---|---|---|---|---|---|
| 1234 | 264,126 · 126×138 | 17 388 | **8 280** | 29 | 12 | 265 m | 203 m | 62 m | 1,8 s |
| 44 | 264,126 · 102×150 | 15 300 | **7 164** | 18 | 11 | 321 m | 181 m | 246 m | 1,5 s |
| 227 | 276,114 · 126×162 | 20 412 | **9 972** | 37 | 10 | 185 m | 191 m | 454 m | 1,2 s |
| 778 | 252,126 · 126×162 | 20 412 | **9 936** | 43 | 16 | 227 m | 261 m | 62 m | 1,1 s |

- Las distancias son caminos reales (BFS a 1 m). Trotando a 5,8 m/s, de la entrada a la Brecha se tarda 32–55 s.
- **Todo** el suelo es de una sola altura: pasillos de 6 m entre muros de 6 m. No hay ninguna superficie elevada
  aparte de troncos y raíces.

### Pruebas iniciales
- `node tools/test-sectors.mjs`: OK. 8 semillas; Región 1 idéntica, enlaces, alcance y superficie.
- `node --no-warnings tools/test-expedition.mjs`: OK. 365 criaturas, 8 trofeos, persistencia, rastro y rescate.

### Consecuencias para el diseño (A1)
1. **No cabe 2,5× en una sola altura.** El suelo ya ocupa el 47–49 % del bloque, y 2,5× sería el 119 % de su planta.
   La ampliación se hace con **superficies superpuestas que se pueden pisar**: galerías sobre arcadas (se anda por
   encima y por debajo), adarves y puentes. Así lo permite CLAUDE-1 A1 («superficies superpuestas navegables si
   escasea terreno»). Además, en planta baja se aprovecha mejor el terreno: muros de 2–3 m en vez de 6 m, sin tocar
   `colW`, `rowH` ni `DIL`.
2. **Capa propia al final de `World.build`** (`src/g2/s03/world/`), con azar propio `g2s03:<semilla>`:
   - la rejilla lógica, el consumo de azar de la R1 y todo lo que generan los demás sectores no se mueven;
   - las celdas tocadas quedan en `w.g2s03.cells`, como `r1Hollow`, para la huella y la navegación;
   - `cellsByRegion[0][3]` mantiene la **longitud** y se reasigna a celdas válidas, así que la R1 consume el mismo
     azar y nada aparece dentro de la piedra.
3. **Se conservan** el anillo exterior con sus puertas, el portón y la palanca de la Brecha, los huecos de otros
   sectores y los índices de los rasgos de parkour (los de dentro de S03 se apagan con `off`, no se borran).
4. **Noche:** `reshuffleSector(3)` deja de re-excavar todo el sector y pasa a reconfigurar sólo ramales seguros
   (tarea de A3).
5. **Versión del trazado:** `g2s03` v1 en la partida. Las partidas anteriores se migran: una posición dentro de la
   piedra pasa al suelo seguro más cercano de la misma zona.

---

## Hito A1.1 · capa de la Ciudadela y medida «después» (sólo motor; el juego todavía no la activa)

**Qué hay:**
- `src/g2/s03/world/plan.js`: plano proporcional de las seis zonas sobre el interior del bloque (90–114 × 126–150 m).
  Se refleja de norte a sur para que la avenida quede siempre del lado de la puerta del Área.
  Contiene avenida, galerías con la cámara del contrapeso, cruce de cuatro caminos, jardín con canal, vado, repisa
  tras la cascada y charcas, plaza circular de 47 m con su muro, refugio cerrado con la grieta del salón y la salida
  trasera, y salón de la Brecha. También rejas, escondites, escaleras, puentes y anclas (torno, estatuas, nota,
  braseros, cadenas, palanca, farol, Oyente…).
- `src/g2/s03/world/layer.js` (`buildS03`): aplica el plano **al final de `World.build`**, con su propio azar
  `g2s03:<semilla>`, y sólo si la partida lo pide: `new World(seed, art053, layout, { g2s03: 1 })`. Sin esa opción
  el mundo es el de siempre (`test-sectors`, `test-world` y `test-nav` siguen en verde).
  - Se conservan las bocas del anillo (puertas, portón y palanca de la Brecha, pasos) y los huecos de otros sectores
    (cerrados con muro). Cada boca se une al interior por el camino más corto.
  - Los rasgos de parkour del interior se apagan (`off`) y se añaden los suyos: terrazas macizas a 4 m, **soportales**
    de 8 m de fondo junto a las calles (pilares cada 6 m; se anda por abajo y por arriba), **subgalerías** de 3 m bajo
    la masa, **ronda cubierta** bajo el adarve del anillo con bocas cada 24 m, 9 escaleras de peldaño 0,4 × 0,7, 3–4
    puentes con arcada, pretiles con un hueco de 2 m cada 16 m, y **escalas** automáticas allí donde un adarve no
    tiene escalera.
  - `cellsByRegion[0][3]` conserva su longitud y se reparte por el suelo nuevo (nunca en el refugio). Las apariciones
    y los puntos de interés que caen en la piedra se mueven al suelo libre más cercano, sin azar.
  - Trazado del contrato para la vista: `w.g2s03.layout = {seed, version, zones, pieces, anchors}`, con unas
    800–900 piezas (terrazas, soportales, muros, rejas, grietas, pretiles, escaleras, puentes, pilas, agua, escalas
    y accesorios).
- Motor (`src/world.js`): opción `opts.g2s03` y gancho al final de `build`.
  - `isBlocked`: la terraza maciza es piedra a ras de suelo.
  - `circleBlocked`: quien va por encima (`pkCtx.z ≥ 3,55`) la pisa.
  - El agua honda no tapa la línea de visión y `nearestFloor` ignora las terrazas.
  - `reshuffleSector(3)` ya no re-excava la ciudadela.

**Medida (Node, `node --no-warnings tools/g2-s03/comparar.mjs`; datos en `evidencia/medidas-despues.json`):**
- Se cuenta el suelo que se puede pisar **y que se alcanza** andando desde la puerta oeste (BFS a 1 m en dos alturas
  unidas por escaleras y escalas).
- No cuentan el agua honda, los techos, los muros ni los duplicados. Un m² de soportal cuenta dos veces porque son
  dos superficies que se pisan: el suelo de abajo y el adarve de arriba.

| Semilla | Antes | Después | Planta baja | Adarves | Escaleras | **Factor** | Sin alcanzar | Bocas unidas |
|---|---|---|---|---|---|---|---|---|
| 1234 | 8 280 | 21 181 | 14 133 | 6 747 | 301 | **2,56×** | 40 | 4/4 |
| 44 | 7 164 | 18 363 | 12 562 | 5 500 | 301 | **2,56×** | 20 | 4/4 |
| 227 | 9 972 | 24 951 | 16 910 | 7 740 | 301 | **2,50×** | 132 | 4/4 |
| 778 | 9 936 | 25 012 | 16 916 | 7 795 | 301 | **2,52×** | 121 | 4/4 |

- **12 semillas aleatorias más** (`tools/g2-s03/test-mundo.mjs`): mínimo 2,42×, mediana 2,50×, máximo 2,56×.
- **Desviación:** en 6 de esas 12 semillas el factor queda entre 2,42× y 2,48×. Son bloques donde las bocas del
  anillo caen cerca de las esquinas y la ronda cubierta tiene menos bocas.
  - Ensanchar los soportales a 9 m sólo sube el mínimo a 2,43× y empeora la vista bajo cubierta, así que se queda
    en 8 m.
  - Las cuatro semillas del contrato superan 2,5×.
- Mapas: `evidencia/despues-<semilla>.png` (zonas, agua, rasgos y anclas en rojo) y `evidencia/alcance-<semilla>.png`
  (morado: adarve alcanzado; naranja y rojo: lo que queda sin alcanzar).
- Generación de la capa: 0,9–1,7 s en total para el mundo con ciudadela (antes 1,1–1,8 s; misma máquina, misma
  variación).

**Pruebas:**
- `node --no-warnings tools/g2-s03/test-mundo.mjs 12`: **OK 212 comprobaciones** (16 semillas).
  - Fuera de la ciudadela, rejilla, regiones y alturas idénticas en todos los pisos.
  - Misma longitud en todas las listas de celdas, mismo azar del mundo, mismas puertas y portones, celdas del
    portón de la R1 intactas.
  - Ninguna celda de aparición de la R1 en piedra ni en el refugio; ninguna aparición ni punto en la piedra.
  - Las cuatro bocas unidas y alcanzadas, y el plano completo.
- `test-sectors`, `test-world` y `test-nav`: OK (mundo por defecto sin cambios).

**Defectos medidos / pendiente:**
- Sólo es lógica: la vista, la cámara, la navegación de criaturas por las dos alturas y la versión en la partida
  vienen ahora (A1.2 y A2).

**Siguiente paso exacto:**
1. Versión del trazado en la partida y migración (A1.2).
2. Después, la vista mínima local y la cámara diagonal (A2).

## Hito A1.2 · versión del trazado en la partida y migración · `2691922`

**Qué funciona:**
- **Partidas:**
  - Toda partida individual normal usa la Ciudadela (`g2s03For`, `src/g2/s03/world/version.js`). El cooperativo, la
    expedición y la demo del título siguen con el Sector 3 de siempre.
  - La partida guarda `g2: { s03, layout, seed }`.
  - Al cargar una partida sin esa marca:
    - se guarda **una** copia intacta en `<ranura>.g2s03-v0`, que no se sobrescribe nunca;
    - se recoloca en el suelo seguro más cercano de su zona lo que haya quedado en la piedra, en el agua honda o en
      el refugio todavía sin descubrir: jugador, objetos y criaturas.
  - Repetir la migración no cambia nada.
- **Navegación (`ai/nav.js`):** las celdas del bloque son «físicas». La masa maciza y las escaleras no se cruzan en
  planta baja.
- **Criaturas (`parkour.js`):** no suben a los adarves ni a las escaleras; bajo los tableros pasan por debajo.

**Pruebas:** `test-oldsave` OK, con una partida real del commit de producción `0818c06` que se guardó en el Sector 3
y se continúa aquí. `test-nav`, `test-sectors` y `test-world` OK.

## Hito A2.0–A2.1 · la Ciudadela se ve y se juega con la cámara diagonal · `eba0054`, `0abef08`

**Integración con la vista de Claude 2 (B1, fusionada en `cd76dc2`):**
- **`src/g2/s03/world/pieces.js`** traduce la capa lógica al vocabulario `KINDS`, con las **mismas medidas que la
  colisión**.
  - Piezas: suelo por zona (piedra, adoquín, hierba), caras de la masa a 4 m, adarves y tableros, pilares,
    dinteles, muros altos, el anillo de la plaza en arcos (`curve`) entre las rejas, rejas y rastrillo, escaleras,
    escalas, puentes, pretiles, agua y accesorios de las anclas.
  - Para semilla 1234 son 1 501 piezas.
  - **Grupos de corte:** cada masa, cada tablero de soportal o paso cubierto y el techo del refugio cuelgan de
    **una** pieza alta por `surfaceId`. Al recortarla desaparece entera y queda el zócalo con su tapa.
  - Los 215 tableros tienen ancla: un pilar cercano o, en los pasos cubiertos bajo la masa, la masa contigua.
- **Muestra para Claude 2:** `docs/G2-S03/muestra-trazado-1234.json`, con el trazado real, los grupos y un evento de
  ataque `windup` y `strike` con todos los campos del contrato.
- **`src/g2/s03/world/integrate.js`** (`S03Bridge`):
  - crea la vista con el mundo y la destruye al cambiarlo;
  - cada fotograma calcula `frame`:
    - zona del contrato;
    - noche;
    - actores dentro del bloque;
    - `cutIds`, por cuatro rayos de la cámara al corredor (cabeza, cintura y pies a cada lado) sobre una rejilla
      de lo que se puede recortar;
    - `visibleIds`;
    - eventos `windup` y `strike` de las criaturas;
  - aplica `applyMood` tras la atmósfera y pasa las luces virtuales a `_allocLights`.
- **`render3d.js` y decorado de la R1:** suelo, muros, musgo, vegetación de pie de muro y rasgos de parkour se saltan
  las celdas de la Ciudadela, que dibuja la vista. Sin solapes ni parpadeo.

**Cámara diagonal (§A2):**
- **Pose:** 50° hacia abajo y azimut 45°: la pantalla «arriba» es el noreste. FOV 45° y el corredor en torno al 13 %
  del alto útil.
- **Seguimiento:** amortiguación exponencial, con una anticipación de 0,32 s según la velocidad.
- **Modos:**
  - se abre ×1,45 en la plaza cuando el Guardián está activo;
  - con el arco tensado vuelve la cámara de puntería al hombro, que empieza hacia donde mira el cuerpo.
- **Al entrar y salir del bloque:** mezcla suave de posición, orientación y FOV con la cámara de siempre, que fuera
  vuelve intacta.
- Dentro de la Ciudadela no se aplica `_camSafe`: lo que tapa se recorta en vez de empujar la cámara. Si la cámara
  cae sobre un muro alto de la R1, sube por encima.
- **Movimiento relativo a la pantalla:** `preUpdate` fija el rumbo de la cámara antes de mover al corredor. La mirada
  arrastrada no gira el mundo y la guardia mira hacia el cuerpo, no hacia la cámara (`player.js`, `camFree`).
- **Recortes y secretos:** el refugio no se recorta desde fuera mientras la grieta no esté descubierta, y sus
  piezas secretas sólo se enseñan con `visibleIds`.
- **Rejas, rastrillo y grieta** abren y cierran la rejilla de verdad (`L.setGate(id, open)`). Cerradas son muro: chocan
  y tapan la vista y el sonido.
- **Ajustes del trazado:**
  - los pasos a la plaza entran radiales, así que las rejas quedan perpendiculares al muro (antes, tangentes de 12 m);
  - el puente de la avenida tiene una pila central y jambas con colisión.

**Pruebas:**
- `node --no-warnings tools/g2-s03/test-juego.mjs` (navegador, bucle real `game.update` + `render`): **11/11 OK**.
  - Joystick arriba → −41° (noreste), derecha → 36° (sureste), invertir → 122° (suroeste) sin girar la cámara.
  - Fuera del bloque vuelve la cámara de siempre (k = 0).
  - Bajo un soportal se recorta su grupo.
  - El refugio no se abre desde fuera.
  - La reja abre y cierra la rejilla.
  - 0 errores de página.
- `test-mundo` (4 semillas) OK; `test-oldsave` OK.

**Evidencia:** `evidencia/vista/*.jpg` (entrada, avenida, torno, galerías, jardín, cruce, plaza y refugio; 1280×576,
SwiftShader), con `tools/g2-s03/vista.mjs`.

**Defectos medidos / pendiente:**
- La vista construye todas las zonas: ≈1,1 M triángulos en memoria, 300–490 k dibujados y 90–130 llamadas.
  Rendimiento sin medir todavía (A5).
- Charcos del cruce: los rectángulos `water` someros se leen como losas celestes. Lo hablo con Claude 2 en el
  hito de arte.
- Bajo un **puente** el tablero no se recorta (la vista corta a `h+0,05`). El corredor queda tapado unos pasos.
- Todavía no están: mecanismos del Sector, director de criaturas, Guardián y diario (A3 y A4).

**Siguiente paso exacto:** A3:
- estado del Sector en la partida: grieta, contrapeso, rastrillo, reja del retorno y caché;
- descubrimiento de la grieta y el refugio (curar, cama hasta el amanecer, caché única, mapa parcial);
- atajos, escondites y recolocación nocturna segura.

## Hito A2.3 · integración B2/B3 de Claude 2 sobre el mundo real · (este commit)

**Integración:**
- Fusionada `g2/s03-arte` `e9dc078` (B2 y B3), sin conflictos.
- La vista compone la Ciudadela desde mi capa lógica (`adaptaS03`): masas por manzanas de 6 m, plaza en arcos con
  estandartes, islas, estanque anular y mobiliario del refugio.
- **Ahora ese trazado se calcula una sola vez al generar el mundo**, en `src/g2/s03/world/obstacles.js`
  (111 ms en Node, puro y determinista). Con él:
  - la vista lo recibe tal cual y no lo recalcula;
  - sus **213 `estorbos`** (estatuas, torno, islas, mobiliario, troncos, arcos de la plaza…) **chocan** en
    `world.circleBlocked` a la altura de los pies, para el corredor y las criaturas;
  - las celdas cuyo centro tapan no se usan para aparecer, recolocar ni navegar (`nav.js`);
  - `pieces.js` queda como trazado de respaldo si el adaptador fallara.
- **Recortes:** la rejilla se arma con lo que la vista declara recortable: techos de cada manzana, arcos de la plaza
  con su caja y lo que cuelga de ellos con su propia altura.
- **Actores:** cada actor lleva `species`, `variant`, `atk {phase, kind}` y `dead`, para las firmas de aviso de B3.

**Pruebas:** `test-juego` 11/11, `test-mundo` (4 semillas) OK, `test-sectors` OK y `test-nav` OK.

**Para Claude 2 (defecto medido en la vista):**
- En las galerías (semilla 1234, punto `galerias` de `tools/g2-s03/vista.mjs`) la copa de
  `isla.jardinera.379.1` (`tree`, h 0,5, alto 6,9) tapa al corredor.
- La pieza **está en `frame.cutIds`**, pero las hojas no se recortan: el tronco y la copa siguen enteros. Parece que
  el material de hojas o tarjetas no aplica `uCut`.
- Captura: `evidencia/vista/galerias-copa.jpg`.

## Hito A3.1 · estado de la Ciudadela, refugio, mecanismos y rutas comprobadas · (este commit)

**Qué funciona (juego real):**
- **Estado de la Ciudadela en la partida.** `src/g2/s03/world/sector.js` guarda `game.g2.s03.found` en `g2.state` de la
  partida. Es un campo opcional: una partida sin él empieza con todo cerrado. Al construir el mundo y al cargar se
  vuelven a abrir las rejas y grietas descubiertas.
- **Grieta → Refugio oculto.**
  - Antes de descubrirlo, el refugio no se dibuja en el minimapa ni en el mapa grande, aunque Teo te copie el sector.
    Lo cartografiado no se borra: se oculta sólo al dibujar.
  - Tampoco se recorta ni enseña sus secretos con la cámara diagonal (A2).
  - Dentro:
    - el fuego cura un 35 % y deja descansar;
    - el catre, de noche, duerme hasta el amanecer: el reloj corre ×36, no se congela, y una amenaza despierta;
    - la mesa copia un mapa parcial (avenida, jardín, galerías y cruce; la plaza queda tachada);
    - el alijo da su botín una sola vez por partida, también tras guardar y continuar;
    - la salida trasera se abre desde dentro y es un atajo a la ronda.
- **Anillos y nota.** Los tres anillos y la nota del operador quedan apuntados en el diario. La nota explica el
  contrapeso.
- **Contrapeso de las galerías → rastrillo del torno.** Se abre de verdad en la rejilla, como atajo entre el cruce y la
  avenida.
- **`onBossDefeated()`, que llamará el Guardián (A4).**
  - Abre la Reja del Retorno (plaza → avenida).
  - Repara el torno con la cadena del Guardián: en las visitas siguientes sube solo el rastrillo.
- **Portón sellado de la plaza.** Explica que el Portón de la Brecha está en el salón del este con su palanca, y que
  sus condiciones no cambian se venza o no al Guardián.

**Defectos encontrados y arreglados:**
- **El rastrillo no cerraba nada.** Las arcadas convertían toda la masa a menos de 8 m de cualquier calle en planta
  baja transitable. La franja de 4 m entre el cruce y la avenida era un soportal continuo y se rodeaba la reja por
  debajo: con ella cerrada se daba la vuelta en 11 m.
  - **Arreglo en `layer.js`:** cada celda de soportal pertenece a su calle más cercana. Entre la avenida y el cruce, o
    el paso del rastrillo, queda un tabique macizo donde las dos distancias casi coinciden.
  - Las subgalerías tampoco pueden abrirse a dos calles distintas.
  - Soportales de 10 m (antes 8) para no perder suelo: semillas del contrato 2,50–2,60×.
  - Ahora el rastrillo ahorra 29–35 m.
- **El minimapa borraba celdas vistas de partidas antiguas.** Las primeras versiones ocultaban el refugio poniendo el
  mapa a cero y además repetían celdas. `test-oldsave` lo detectó: 24 celdas perdidas. Ahora se oculta sólo al dibujar,
  sin duplicados y restaurando en orden inverso: 0 pérdidas.

**Noche:** la Ciudadela no cambia de forma al moverse el Laberinto. `reshuffle` no existe en la capa, así que el
mundo devuelve `null`. Nunca se corta una ruta ni se encierra a nadie; la variación nocturna será la ruta del cazador
(A4).

**Pruebas:**
- `tools/g2-s03/test-partidas.mjs` (navegador, juego real) **18/18**.
- `tools/g2-s03/test-rutas.mjs` (Node, rejilla real, semillas 1234/44/227/778) **80/80**:
  - las cinco zonas se alcanzan desde la puerta del Área;
  - dos rutas avenida → cruce (sin galerías y sin jardín) y el rodeo jardín ↔ galerías;
  - el refugio sólo se alcanza con la grieta abierta, que mide 2 m;
  - la palanca de la Brecha se alcanza sin pisar la plaza;
  - atajos: rastrillo 29–35 → 3, retorno 48–66 → 4, trasera 36 → 6;
  - 10–12 circuitos entre zonas, 3 escondites y la cámara del contrapeso;
  - avenida de 26 m y plaza de 48 m.
- `test-juego` 11/11 (ahora comprueba las 57 piezas del refugio de la vista), `test-mundo` 212/212,
  `test-sectors`, `test-nav`, `test-world`, `test-oldsave` y `test-expedition` OK.

**Siguiente:** A4. Director de criaturas del S03 (≥ 10 especies, avisos y sin apariciones a la vista), centinela y
minotauro de élite, y el Guardián de la Brecha, que llamará a `onBossDefeated()`.

## Hito A3.2 · integración de B3/B4 (`2a4d747`) · (este commit)

- **Fusión:** `g2/s03-arte` `2a4d747` (mandos horizontales, avisos ligados al ataque real, refugio cálido de noche,
  recortes propios de la vista), sin conflictos.
- **Mandos:** `emitAction` usa el `aplicaAccion(game.input, a)` de Claude 2, así que consumo, daño, arco y cancelación
  son los del juego. La dirección se transforma una sola vez, en `preUpdate`. Los mandos se encienden dentro de la
  Ciudadela, jugando y con pantalla táctil (`pointer: coarse`, o `?mandos=1` para probar en escritorio), y se apagan
  al salir. El HUD de siempre vuelve tal cual.
- **Eventos `gate`:** llevan `actorId` (id de la reja, el rastrillo o la grieta) y `open` booleano, como pide la vista.
- **Secretos:** `frame.visibleIds` sale de las piezas `secret` del trazado compuesto.
- **Sombra del sol:** ±30 u dentro del sector (±75 fuera), con el mismo mapa de 2048.
- **Pruebas:**
  - `test-juego` 11/11.
  - `tools/g2-s03/partida.mjs` de Claude 2 sobre esta rama: todo bien. Cuatro direcciones; los siete ataques con su
    aviso dentro y fuera; el aviso se borra al morir la criatura; cinco viajes sin crecer (367 geometrías y 141
    texturas en cada uno).

## Hito A4 · vida, élites y Guardián de la Brecha · (este commit)

**Archivos nuevos (míos):** `src/g2/s03/world/director.js` (`S03Director`) y `src/g2/s03/world/guardian.js`
(`GuardianBrain`). **Enganches en archivos compartidos míos:**
- `game.js`: `onKill` del Guardián y `die()` → `director.onDeath()`;
- `expansion.js`: no toca criaturas con `g2`;
- `render3d.js`: escala del cuerpo del Guardián;
- `world.js`: letrero «Ciudadela de los Olvidados · <ambiente>»;
- `sector.js`: guarda `life` y llama al director;
- `integrate.js`: especie del actor, avisos propios del Guardián, cámara abierta en combate y `frame.hud.boss`.

- **Elenco:** 16 criaturas de 13 tipos, cada una en su ambiente y con un azar propio (`<semilla>:g2s03:vida`), así que
  la R1 y la expansión no cambian:
  - avenida: dos lobos en manada;
  - jardín: ciervo (de día), leopardo, cigüeña, castor y dos libélulas;
  - galerías: dos lanceros del Osario y el **centinela de hierro** (élite), atado al contrapeso;
  - cruce: jabalí (de día), **minotauro** (noche, élite, cazador) y **licántropo** (noche, élite, flanqueo);
  - paso: el Oyente, al acecho;
  - plaza: el **Guardián de la Brecha**.
- **Director:**
  - no hace aparecer a nadie a la vista (comprobado con la oclusión real);
  - como mucho 6 hostiles despiertos y **nunca dos élites a la vez**;
  - las criaturas lejanas o fuera de su hora se retiran cuando nadie mira;
  - reaparición: 1 día la fauna, 2 los comunes y 3 las élites;
  - muertes y rescate se guardan en `s03.life` (opcional: las partidas anteriores cargan limpias).
- **Minotauro:**
  - cada noche hace una ronda de 5 puntos distinta;
  - embiste con línea de vista a 4,5–12 u;
  - si choca contra una columna se queda **agotado 3,2 s**, expuesto, con aviso e impacto para la vista.
- **Licántropo:** entra por un flanco fuera de la vista y no carga de frente mientras flanquea.
- **Refugio:** una vez descubierto, `wx.refugeAt` lo cuenta como refugio, así que la IA del juego no persigue dentro.
- **Rastro de confianza:**
  - el primer día que llegas al vado, el ciervo está herido y el leopardo al acecho;
  - si abates al leopardo, el ciervo camina por el suelo de la Ciudadela hasta la grieta, sólo mientras lo sigues y lo
    ves;
  - al llegar se descubre `g2s03_rastro` (unos 21–26 s siguiéndolo).
- **Guardián de la Brecha** (`guardian-brecha`; propio, no es `bossId`, así que el Custodio, su Arcón y el Verdugo con
  sus premios no se tocan):
  - se ve de pie entre los braseros y despierta al entrar en la plaza (o con un golpe);
  - **abanico** (5,2 u), **línea** (9 u × 1,6) y **tirón de cadena** (11 u, te arrastra a 2,2 u y encadena un golpe
    corto), todos con aviso de **0,85–1,3 s** y su forma (`fan`, `line`, `chain`) en el evento `windup`;
  - si la línea muerde la piedra, se queda **trabado 2,6 s** y recibe ×1,6;
  - por la espalda recibe ×1,35 y de frente ×0,8;
  - **bajo el 45 %** encadena dos ataques con una **pausa de 0,85 s** entre ellos;
  - si huyes de la plaza 7 s, vuelve a su sitio entero;
  - si caes en el combate (`game.die`), se recompone;
  - la barra va en el HUD de siempre y en los mandos táctiles (`frame.hud.boss`).
- **Victoria:**
  - XP y entrada en el diario;
  - `onBossDefeated()`: abre la Reja del Retorno (atajo plaza → avenida) y repara el torno;
  - **Guanteletes de la Cadena** (`guantes_cadena`, manos, legendario; épico en fácil) **una sola vez**, en la mochila,
    o en un saco en el suelo si está llena; más 2 vestigios y 3 de hierro;
  - nunca salen como botín aleatorio;
  - al continuar la partida no se duplican.
- **Fallos encontrados y arreglados en este hito:**
  - el Guardián quedaba «aparcado», y el combate del juego no lo podía fijar ni golpear (la prueba ahora apunta con
    `aimMelee`);
  - cada vuelta a su sitio multiplicaba su XP ×5;
  - el ciervo del rastro no llegaba (las metas del director de encuentros se anulaban en persecución). Ahora sigue un
    camino propio por la rejilla del bloque.
- **Pruebas:**
  - `tools/g2-s03/test-vida.mjs` (navegador, juego real) **34/34 en 1234, 44, 227 y 778, dos rondas seguidas sin
    fallos**;
  - `test-partidas` y `test-juego` OK; `partida.mjs` de Claude 2: todo bien;
  - `test-sectors` (R1 idéntica), `test-world`, `test-nav`, `test-rutas` 80, `test-mundo` 212, `test-oldsave` (0
    celdas perdidas) y `test-expedition` (8 trofeos intactos) OK.

**Para Claude 2:**
- El Guardián usa de momento el cuerpo de la forma `demonio-guardia` (Tripo, demonio rojo con cuernos), escalado
  ×1,35. El concepto 06 es un caballero esquelético con espadón: si haces su modelo, se engancha por `gv.form` /
  `ExpeditionModel` o te dejo un `setModel`.
- Los Guanteletes usan el diseño `guantes_antiguo`.
- Sus eventos `windup` y `strike` llevan `shape` (`fan` con `arc`/`radius`, `line` con `width`/`radius`, `chain`) y
  `actorId`; `species` = `guardian-brecha`.

**Siguiente:** A5 (integrar lo último de `g2/s03-arte`, aceptación conjunta, rendimiento, capturas y publicación).

## Hito A5.1 · integración de B2–B5 (`b0fe764`) · (este commit)

- **Fusión:** `g2/s03-arte` `c91befb` (luz por zona, calidad ligera real, relleno nocturno, medidas y evidencias), sin
  conflictos.
- **Guía de Claude 2, punto por punto:**
  1. Mandos: ya estaba (A3.2).
  2. `frame.quality` y la calidad de `createS03View` leen `renderer.profileName`. Antes llegaba siempre `'alto'`.
  3. Avisos de criaturas: sin cambios; el Guardián manda los suyos.
  4. **Guardián:**
     - el cuerpo es ya el original de Claude 2 (`view/guardian.js`, caballero esquelético con mandoble en llamas),
       escala 1,9. `ExpeditionModel` acepta un `bodyFn`; el resto de las formas no cambia;
     - su `atk` usa los nombres del cuerpo (`fan`, `line`, `chain`, `swipe`) con `wind`/`dur`/`rec`;
     - tras resolver el golpe, el cuerpo termina el tajo y la recuperación. Es sólo animación y no hace daño;
     - eventos con `shape`, `windupId` y `cancel`. Mientras ataca, el actor sigue en `frame.actors`.
  5. Impactos: sin cambios.
  6. **Pisadas:** `audio.surfaceAt` pregunta a `view.superficie()` dentro de la Ciudadela (agua, alfombra, piedra).
  7. HUD: sin cambios.
  8. Secretos: sin cambios.
  9. **Cámara:** en combate (con el Guardián, o con la criatura fijada) el encuadre se adelanta hacia el enemigo hasta
     3 m, de forma suavizada.
  10. **Patio «Las dos madres»:** sus rasgos de parkour (tejo, tocón, tronco caído, raíces) ya estaban apagados en la
      capa (`off` y fuera del índice), así que no hay colisión invisible. Sólo quedaba el vestido, que la vista oculta.
      No se toca su generación, para no mover el azar de la R1.
- **Pruebas:**
  - `test-vida` 34/34 (1234 y 778);
  - `test-juego` OK; `partida.mjs`: todo bien.

## Hito A5.2 · aceptación conjunta, alturas, rendimiento · (este commit)

Sobre `12aef81` (fusión de `g2/s03-arte` `ee59c75`). Detalle, comandos exactos y resultados: **[ACEPTACION.md](ACEPTACION.md)**.

- **Fallos de juego encontrados y corregidos:**
  - la escalera del bastión no llegaba arriba: la estatua oeste caía sobre los peldaños 7–10 (`plan.js`);
  - una caja de los suministros encima de la escalera del suroeste (semilla 227) (`plan.js`);
  - escupitajos que daban a quien estaba en un adarve o un puente, volando por debajo; ya existía en producción (`game.js`, `entities.js`);
  - las flechas salían siempre a 1,45 m del suelo, también desde un puente (`combat.js`);
  - sobre un puente sonaba piedra en lugar de tablas (`audio.js`).
- **Pruebas nuevas:**
  - `tools/g2-s03/test-conjunta.mjs`: CONTRATO §1 y §3 con los dos protagonistas;
  - `tools/g2-s03/test-alturas.mjs`: escaleras, puentes, salto, nada encima de peldaños ni tableros, disparos entre alturas;
  - `tools/g2-s03/test-vacio.mjs`: vacío visible junto a los muros y sonido de las pisadas;
  - `tools/g2-s03/rendimiento.mjs` y `perfil-cpu.mjs`: CONTRATO §5;
  - `tools/g2-s03/video.mjs`: vídeo continuo de la partida.
- **Rendimiento:**
  - ligero bien por debajo de su meta;
  - alto en el límite de 16,7 ms en el emulador;
  - Android sin medir.

### A5.3 · cierre de la integración (30-dic)
- **Cero vacío visible en las 4 semillas** (`test-vacio` 1234, 44, 227, 778: 0,00 % en las 10 zonas). Cámara diagonal que se empina
  junto a los bordes del bloque, caras y tapas de la R1 junto a la Ciudadela, y suelo de seguridad bajo el bloque (`integrate.js`).
- **Adaptador provisional sobre la vista de Claude 2** (anotado según el CONTRATO): `src/g2/s03/world/adapta-materiales.js`.
  `view/materiales.js · pbr()` pide las fotos PBR de 1K en Alto/Ultra, pero `MazeRunner.html` (archivo único) sólo lleva las de
  512. `test-singlefile` lo detectó: «archivo local pedido fuera del paquete». El adaptador las cambia por las de 512 **sólo en el
  archivo único**; la web y el APK no cambian. **Para Claude 2:** basta con que `pbr()` mire `window.__mrSingleFile`; entonces
  se borra el adaptador y su `import` en `integrate.js`.
- `test-oldsave` acepta que la carga aparte al corredor a una casilla libre cercana (≤ 3 m) cuando el sitio guardado cae en algo
  nuevo de la Ciudadela. Con la semilla del día caía en la escalinata de las Galerías.
- Vídeo: el guion moría en el paso de ronda y grababa la pantalla de muerte. Ahora la vida está asistida (≥ 80 %, se dice en
  la franja) y, si el corredor muere, no se guarda el vídeo.

