# EXP-01B §10 · Preparación del ecosistema vivo

Para la EXP-02. Código: `src/ecoprep.js`. Prueba: `node tools/test-ecoprep.mjs` (sólo Node). Mapas: `docs/exp01b/eco-*.png` (semilla 42, R3 y piso 2).

## Qué es y qué no es

Es una **capa de datos**: rutas, territorios y lugares preparados para que las criaturas vivan en el mundo. **No coloca criaturas nuevas y no cambia nada de lo que ya existe**:

- se construye **a petición**, con `world.ecoPrep()`;
- usa sólo datos de la generación: rejilla lógica, `w.pop` (M6B/M6C), refugios, exploración y terreno;
- es determinista con la semilla;
- su azar es propio (`exp01b:eco:<sector>`) y sólo decide los enfrentamientos;
- **no se guarda**: la partida no cambia;
- la prueba comprueba en 10 semillas que el mundo es idéntico antes y después de construirla.

Hoy **ningún sistema del juego la usa**. La EXP-02 es quien hará que las criaturas recorran estas rutas.

**Tiempo de construcción** (Node, este entorno): media 306 ms y máximo 446 ms para los 19 sectores. No está medido en un móvil.

## Qué hay en cada sector (`E.sectors[sid]`)

| Campo | Qué es |
|---|---|
| `graph` | Red de navegación. Los **nodos** son zonas: plaza, sala o cruce (celdas de 3–4 salidas juntas), callejón, entrada y paso. Los **tramos** son pasillos con su largo y su **holgura mínima** (`minClear`), que dice qué tamaño de criatura cabe. `entries` son los pasos a otros sectores y las bajadas. |
| `territories` + `terrMap` | El territorio de cada grupo de `w.pop`: manada, guarida, pasto, solitario, guardián o fijo. Es un Voronoi limitado por el alcance de la especie. |
| `patrols` | **Rondas cerradas**: casa → comida → agua → descanso → casa. Tienen horario: de día, de noche, siempre o quieto (los que no se mueven no tienen ronda). La ronda del Verdugo se incluye como `existing`. |
| `patrolLinks` | La **red de rondas**: une todas las rondas entre sí y con todas las entradas del sector, siempre por el camino más corto. Desde una ronda se llega a cualquier otra y se sale del sector. |
| `crossings` | Celdas por donde pasan rondas de dueños distintos. Ahí se cruzan las criaturas. |
| `hunting` | Zonas de caza de cada depredador, según la dieta de `data/ecology.js`. Hay dos tipos: `presa` (el pasto de una presa que vive allí) y `abierto` (sin presas cerca, el sitio más abierto de su territorio). |
| `rest` | Lugares de descanso: guarida, sol (serpientes) y callejones tranquilos. |
| `lairs` | Las guaridas de `w.pop`, con su celda. |
| `water` | Puntos de agua. `real: true` es la orilla de agua de verdad (pantano, cavernas). Donde no la hay (la R3 y el piso 2), `real: false` marca **anclas por vestir**: `filtracion` bajo tierra, `aljibe` o `charca` arriba. |
| `feeding` | Lugares de alimentación: pasto, carroña, claro, hongos (piso 2) y agua. |
| `escapes` | Rutas de huida de cada grupo hacia **dos entradas distintas**. Rodean el territorio de sus depredadores, que cuesta 4 veces más. |
| `ambush` | Posiciones de emboscada: bocacalles y esquinas junto a una ronda, mirando hacia ella (`facing`). Llevan la cobertura (callejón, vegetación o esquina) y las especies emboscadoras del bioma. |
| `clashes` | **Una criatura contra otra antes de que llegue el jugador**. Tipos: caza, rivales y carroña disputada; si nadie se cruza, un intruso de un sector vecino. Estados: acecho, persecución, presa abatida, presa herida, amenaza, pelea, retirada herida. `rescatable: true` marca un animal herido que en el futuro se podrá salvar (domesticación). |
| `night` | Zonas de aparición nocturna: a 30 u o más de refugios, entradas y bajadas, con un peso que crece con el peligro. |
| `animalRefuges` | Refugios naturales para animales pequeños: **huecos donde un minotauro no cabe** (holgura menor que 1,3 u), lejos de los depredadores. |

## Minotauros aventureros (`E.minotaur`)

- **Talla** (`MINOTAUR`):
  - radio 1,3 u, es decir, 2,6 u de ancho libre (el Verdugo mide 0,9);
  - alto 3,4 u y techo de 3,8 u; con techo de 2,8 a 3,8 u pasa **agachado**;
  - 1,7 u de holgura para darse la vuelta.
- **Holgura de cada celda:** el mejor de 5 puntos (el centro y 4 puntos a 1,5 u), con la colisión real del juego (`circleBlocked`: muros, obstáculos de bioma, parkour, puertas).
- **`hubs`:** un centro por sector con sitio para darse la vuelta.
- **`routes`:** una ruta por cada paso entre sectores vecinos, incluidas las bajadas entre pisos. Cada ruta lleva:
  - la lista de **estrechos** (`pinch`: estrecho, agachado o techo bajo);
  - `fits` (cabe en todo el camino) y `crouch` (sólo tiene que agacharse);
  - `needs`, lo que exige el propio paso: despejar el derrumbe, llave o palanca, abrir la puerta, conocer el paso secreto, etc.
- **`tours`:** un recorrido por región que va de sector en sector y vuelve.
- **`blocked`:** los pasos que no se pueden recorrer. Los de la Región 1 quedan fuera de esta capa; la Escalera Sellada lleva a una región que todavía no existe.

**Resultado en 10 semillas:**
- en la R3 y la bajada al piso 2, **88 de 100** pasos los recorre un minotauro sin estrecharse; los demás tienen estrechos anotados;
- en las cavernas de la R2 (techo de 3,4 u) pasa agachado en 20 rutas;
- en la Fortaleza (r02.s04), los pasillos de unos 2 u son estrechos para él.

## Mapas

`eco-r03-s0N.png` y `eco-r04-s01.png`. 1 px son 1/3 u.

**Fondo y rutas**

| Elemento | Cómo se ve |
|---|---|
| Muro | negro |
| Suelo | gris |
| Territorio | tinte del color de su dueño |
| Ronda | línea gruesa del color del dueño |
| Enlaces de rondas | gris claro punteado |
| Huida | blanco punteado |
| Ruta de minotauro | amarilla |

**Marcadores**

| Símbolo | Color | Qué es |
|---|---|---|
| ■ | azul | agua real |
| ■ | azul claro | agua por vestir |
| ■ | marrón | descanso |
| ✕ | rojo | guarida |
| ▲ | naranja | emboscada |
| ◆ | magenta | enfrentamiento |
| ○ | violeta | aparición nocturna |
| ○ | rojo | zona de caza |
| ■ | verde | comida |
| ■ | cian | refugio de animales |
| ● | amarillo | centro del minotauro |
| ■ | rojo | estrecho del minotauro |
| ■ | naranja | estrecho del minotauro (pasa agachado) |
