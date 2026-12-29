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
