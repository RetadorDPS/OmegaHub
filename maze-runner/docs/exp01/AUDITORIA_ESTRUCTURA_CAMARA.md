# EXP-01 · Fase crítica · §1 Auditoría de la estructura y de la cámara

> Encargo: `docs/continuidad/misiones/EXP01_fase_critica_estructura_camara.md`.
> Medido el 2026-12-20 sobre `3443cd8` (el código anterior a esta fase). Todo
> lo de este documento es **prueba automática en Chrome sin GPU (SwiftShader)**
> o cálculo sobre la rejilla en Node. **Nada se ha medido en un móvil físico.**

## 1. Cómo está construido el laberinto

| Pieza | Cómo es | Consecuencia |
|---|---|---|
| **Lógica** | Rejilla de casillas de 1 u (`w.grid[piso]`): `FLOOR`, `WALL`, `DOOR`, `HATCH_*`, `EXIT`, `PROP` y `VOID` (abismo del Acantilado). Altura de muro por casilla (`wallH/16`) y techo del subsuelo por casilla (`ceilH/16`). | Ya es una **representación lógica de ocupación completa**: cada casilla es transitable o sólida. No hay casillas «sin definir». |
| **Muros visibles** (`buildWallGeoms`, `render3d.js`) | Solo se construyen las **caras expuestas** de las casillas de muro (las que dan a un pasillo o al abismo). Se fusionan en tiras por fila y columna, se agrupan por bloque de 48 u y por bioma, y la base baja a −0,3 u para tapar la junta con el suelo. Hay franjas entre muros de alturas distintas. | Es la técnica correcta (sin caras internas ni miles de cubos). Pero **el muro es una cáscara hueca de una sola cara**: por dentro no hay nada. |
| **Material** | `MeshLambertMaterial`, cara frontal únicamente (*backface culling*). | Vistas desde dentro, las caras no se dibujan. **Si el plano cercano de la cámara entra en un muro, se ve a través:** el cielo (blanco de día), los pasillos de detrás y los bordes del mundo. Son los «espacios blancos» de las pruebas reales. |
| **Tapas** | Solo los muros bajos de la expansión (< 8 u) llevan tapa. Los colosales de la Región 1, no. | Desde arriba de un muro colosal se vería su interior. Con la cámara actual no se llega a esa altura (máximo medido ≈ 7 u). |
| **Colisión del jugador y criaturas** | Círculo contra la rejilla (`circleBlocked`), más puertas, obstáculos de bioma, capa de parkour y reja de la cámara del Custodio. | Exacta y coherente con la rejilla. |
| **Colisión de la cámara (antes)** | Rayos finos contra las **mallas** (`camColliders`): 5 rayos paralelos (centro, ±0,25 u en horizontal y en vertical), retroceso de 0,25 u **a lo largo del rayo**, y una comprobación final con un solo rayo (`_camGuard`). | Ver §2: ocho defectos concretos. |
| **Oclusión** (`visibility.js`) | Rayos 2,5D sobre la rejilla lógica desde la cámara; dibuja solo los bloques que pueden verse. | Si la cámara está dentro de un muro, el primer rayo choca y se ocultan bloques que sí se ven a través del hueco: más «blanco». |
| **Carga por sectores** (`stream3d.js`) | Radio seguro ≥ 70 u siempre construido; lo urgente (< 40 u) se construye aunque se pase del presupuesto. | En las pruebas no se ha visto ningún bloque sin construir junto a la cámara (§3). |

## 2. Defectos encontrados en la cámara (causas de raíz)

| # | Defecto | Dónde | Efecto |
|---|---|---|---|
| C1 | **Distancia mínima que ignora el choque**: `wantD = max(min(1,05, L), libre)`. Con un muro a menos de 1,05 m, la cámara se colocaba a 1,05 m igualmente, **dentro del muro**. | `render3d.js`, `_updateCamera` | Atravesar el muro al pegarse, retroceder o combatir en pasillos. |
| C2 | Otro mínimo: `libre = max(0,5, choque − 0,3)`. | `tryArm` | Igual que C1, a menos de 0,8 m. |
| C3 | **Rayos que empiezan dentro del muro**: con el personaje pegado, los rayos laterales (±0,25 u) nacen dentro de la cáscara. Como las caras son de una sola cara, no chocan con nada y cuentan como «libre». | `_camHits` | El rayo lateral no protege justo cuando hace falta. |
| C4 | **Retroceso a lo largo del rayo, no de la superficie**: 0,25 u en un rayo casi paralelo al muro dejan la cámara a pocos milímetros. Las esquinas del plano cercano llegan a ≈ 0,21 u del centro (FOV de hasta 89° y pantalla 2,16:1). | `tryArm`, `_camGuard` | El borde de la imagen corta el muro. |
| C5 | **El hombro y el suavizado van después de la colisión.** La posición suavizada (interpolación lineal entre dos poses válidas) puede cortar una esquina al girar deprisa. La única comprobación final es un rayo fino (C3, C4). | `_updateCamera` | Atravesar esquinas al girar 360°. |
| C6 | **El techo del subsuelo solo se mira en la casilla del jugador** (`ceilMargin`). | `_updateCamera` | En el subsuelo, la cámara asomaba por encima del techo vecino (captura `antes/fallo_17_…jpg`). |
| C7 | **Cámara del arco**: un solo rayo con mínimo de 0,35 u, y después se mezcla con la pose suavizada (la mezcla no se comprueba). | Bloque del arco | 16,4 % de los fotogramas con el arco tensado pegado al muro dejaban ver a través. |
| C8 | La capa de parkour devuelve «libre» para la cámara (`blocked(..., who:'cam')`), y los obstáculos de bioma (troncos, columnas, rocas) no estaban en `camColliders`. | `parkour.js`, `biomeworld.js` | La cámara podía meterse en columnas y troncos de la expansión. |

## 3. Reproducción (antes de tocar nada)

Prueba nueva **`tools/test-camwall.mjs`**. Intenta romper la cámara a propósito y mide en cada fotograma si alguno de los 9 puntos del **plano cercano** (4 esquinas, 4 puntos medios y el centro) está dentro de un sólido. Los sólidos son: muro por debajo de su altura, suelo, techo del subsuelo, hoja de puerta cerrada, capa de parkour o fuera del mundo. Mide también:
- la cámara detrás de un sólido (tramo seguimiento → cámara);
- la cámara dentro del cuerpo visible;
- los bloques sin construir a menos de 6 u de la cámara.

Mismo guion (`--quick`), código anterior servido aparte (`3443cd8`, puerto 8030):

| Escenario | Fotogramas | Plano cercano en sólido |
|---|---|---|
| Pegado al muro · 360° rápido | 360 | 5 (1,4 %) |
| Esquina exterior · 360° rápido | 180 | 2 (1,1 %) |
| Saltar girando junto al muro | 432 | 14 (3,2 %) |
| Caída de fotogramas (5 fps) girando | 60 | 0 |
| Órbita lateral/frontal pegado al muro | 540 | 14 (2,6 %) |
| Retroceder contra el muro | 432 | 16 (3,7 %) |
| Correr contra el muro | 432 | 0 |
| Combate en pasillo estrecho | 540 | 19 (3,5 %) |
| **Arco tensado pegado al muro** | 360 | **59 (16,4 %)** |
| Agachado junto a una puerta | 180 | 0 |
| Expansión · superficie · 360° | 480 | 28 (5,8 %) |
| Expansión · correr contra el muro | 576 | 0 |
| Subsuelo · 360° con cabeceo | 240 | 5 (2,1 %) |
| Subsuelo · saltar girando | 180 | 3 (1,7 %), y 3 dentro del cuerpo |
| 4 relaciones de aspecto (19,5:9, iPhone, 4:3, vertical) | 4 × 135 | 5 cada una (3,7 %) |
| **Total** | **5532** | **185 (3,34 %)** |

Capturas de las poses exactas del fallo: `docs/exp01/camwall/antes/` (28). En `fallo_13_…jpg` (arco) el borde derecho corta el muro y se ve el cielo blanco. En `fallo_17` (subsuelo) la cámara está por encima del techo.

## 4. Estructura: medidas sobre la rejilla

`node tools/audit-structure.mjs` (semilla 20261105, mundo 714 × 606):

| Piso · zona | Transitable | Muro expuesto | Masa interior (no se ve) | Bolsas de masa ≥ 25 casillas | Salas 3×3 que caben en la masa |
|---|---|---|---|---|---|
| Superficie · Región 1 | 69 686 | 16 289 | 42 067 (32,5 %) | 60 | 1 947 |
| Superficie · expansión | 169 677 | 35 534 | 96 469 (31,8 %) | 143 | 3 913 |
| Subsuelo · Región 1 | 66 492 | 20 020 | 43 052 (33,2 %) | 49 | 2 097 |
| Subsuelo · expansión | 30 052 | 8 308 | 264 760 (87,3 %) | 25 | 10 501 |

- **Masa interior = espacio residual.** Hoy ya es lógicamente sólida y no tiene geometría (solo se dibujan las caras expuestas). No hay que «rellenarla» con cubos: basta con que nada (cámara, proyectiles, criaturas) pueda entrar. Esta masa es la reserva para las salas del §3 del encargo.
- **Defectos que dejan ver el vacío:**
  - rendijas entre muro y techo en el subsuelo: 0;
  - vacío fuera del Acantilado: 0;
  - **12 casillas de borde abierto**, que son los dos **portones sellados** hacia las regiones futuras (`r02-r03.hierro` en x = 708 y `r02-r04.bajada` en y = 600). Están cerrados (`open = 0`), y detrás no hay mundo. Cuando se abran para los sectores nuevos, hará falta geometría de respaldo o la región siguiente cargada (§8 del encargo).

## 5. Qué se ha cambiado (resumen; detalle en el informe de la fase)

- **`src/camvol.js` (nuevo).** La cámara es una esfera que envuelve su plano cercano (radio = distancia a la esquina más lejana + 3 cm). Se barre contra la rejilla: muros, suelo, techo casilla a casilla, hojas de puertas, capa de parkour, obstáculos de bioma y fuera del mundo. Es exacto y barato: no recorre triángulos.
- **`render3d.js`:**
  - los brazos de la cámara usan el barrido de volumen. Los rayos quedan solo para las mallas que no están en la rejilla (muros marcados `gridWall`);
  - se quitan los mínimos que ignoraban el choque (C1, C2);
  - nuevo brazo vertical para cuando la espalda está contra el muro;
  - **última barrera `_camSafe`:** la pose final (tras suavizado, hombro, esquiva, arco y examen) se vuelve a barrer desde el punto de seguimiento. Si choca, la cámara se queda en lo libre y el suavizado se reinicia ahí. Si la esfera no cabe, se encoge el plano cercano, o se vuelve a la última posición segura. El cuerpo se oculta si la cámara acaba en su volumen.
