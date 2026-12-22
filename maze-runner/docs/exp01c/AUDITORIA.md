# EXP-01C · §3 Auditoría del motor gráfico (antes)

Referencia «antes»: commit `51e6ec8` (instantánea servida aparte; `git archive HEAD maze-runner`), perfil **Alto**, semilla `20261221`, personaje Mateo, 1280×640, compañero apartado. Herramienta: `tools/shots-exp01c.mjs` (18 escenas fijas; misma posición, hora, semilla, personaje y resolución para el «después»). Capturas: `docs/exp01c/antes/*.jpg`; medidas: `docs/exp01c/antes/medidas.json`.

**Medido sólo con SwiftShader** (WebGL por software, sin GPU) en el contenedor de los agentes. Los milisegundos sirven para comparar escenas y versiones entre sí, **no** indican los FPS de un teléfono. Nada de esto está medido en un móvil físico.

## 1. Arquitectura del render (lo que hay)

| Pieza | Cómo es | Dónde |
|---|---|---|
| Motor | three.js r169 vendorizado, WebGL2, módulos ES sin empaquetador | `vendor/three.module.js` |
| Tono y color | ACES Filmic, exposición 1,3, salida sRGB | `render3d.js` |
| Niebla | `FogExp2`; el plano lejano sigue a la niebla (90–420 u) | `render3d._updateAtmosphere` |
| Muros, suelos, techos | `MeshLambertMaterial` con color de vértice, una foto 1K por familia (muro, suelo, roca) para todo el mapa + retoques de sombreador (musgo, chorreones, grietas, oclusión al pie) | `render3d._buildMaterials`, `wallshade.js` |
| Geometría | quads fusionados por trozo de 16×16 casillas y por bioma; los sectores de la expansión se cargan por cercanía | `buildWallGeoms`, `stream3d.js` |
| Visibilidad | oclusión 2,5D por bloques + descarte por cámara | `visibility.js` |
| Luz | sol direccional con sombras (mapa según perfil), hemisferio, linterna/farol, presupuesto de luces locales por perfil (`LightRig`) | `lights.js`, `render3d.js` |
| Cielo | cúpula con degradado, sol y estrellas; sin nubes ni luna con forma | `render3d.makeSkyDome` |
| Vegetación | Quaternius (CC0) al pie de los muros, instanciada por bloques de 32×32 con viento; árboles y plantas por bioma fusionados por trozo; lianas pintadas como calcomanía en los muros | `wallflora3d.js`, `biome3d.js`, `walldecor.js` |
| Agua | Phong oscuro con mapa normal móvil | `biome3d.js` |
| Lluvia | 2 200 segmentos alrededor de la cámara, en el sombreador | `render3d._buildRain` |
| Perfiles | bajo, medio, alto, ultra (resolución, sombras, lejanía, densidad, partículas); bajada automática si cae el rendimiento | `profiles.js` |

## 2. Medidas de referencia (antes · Alto · SwiftShader)

> **22-dic-2026:** `antes/` se volvió a capturar con la versión final de la herramienta (21 escenas, con las tres de lluvia y la oclusión asentada antes de medir), así que `antes/medidas.json` ya no coincide con esta tabla de la primera pasada. La carga de la máquina cambia mucho de una hora a otra (la misma escena da de 466 a 718 ms). Por eso la comparación válida es la intercalada del informe ([README.md](README.md) §5): antes y después medidos uno tras otro.

| Escena | Hora | ms/fotograma | Llamadas | Triángulos | Texturas | Programas | Memoria JS (MB) |
|---|---|---|---|---|---|---|---|
| area-manana | mañana | 720 | 342 | 133k | 195 | 73 | 289 |
| area-mediodia | mediodía | 776 | 324 | 155k | 202 | 76 | 277 |
| area-tarde | tarde | 844 | 319 | 155k | 202 | 77 | 285 |
| area-noche | noche | 749 | 316 | 151k | 203 | 77 | 283 |
| corredor-r1 | mediodía | 603 | 134 | 118k | 214 | 84 | 301 |
| galerias | mediodía | 613 | 271 | 159k | 229 | 90 | 340 |
| galerias-colosos | mediodía | 605 | 196 | 161k | 237 | 93 | 354 |
| colosos | mediodía | 718 | 353 | 263k | 238 | 93 | 200 |
| verdugo | mediodía | 690 | 413 | 150k | 251 | 96 | 215 |
| murallas | mediodía | 502 | 191 | 91k | 251 | 96 | 257 |
| distrito | mediodía | 542 | 218 | 131k | 256 | 98 | 269 |
| umbral | mediodía | 1031 | 227 | 180k | 260 | 100 | 286 |
| bosque-hundido | mediodía | **3032** | 388 | **415k** | 265 | 102 | 190 |
| sala-oculta | mediodía | 463 | 71 | 69k | 265 | 102 | 201 |
| refugio | mediodía | 443 | 74 | 92k | 265 | 102 | 208 |
| escalera-casa | mediodía | 453 | 143 | 113k | 265 | 102 | 259 |
| balcon | mediodía | 627 | 404 | 185k | 267 | 102 | 222 |
| galerias-noche | noche | 588 | 249 | 156k | 270 | 102 | 244 |

Las texturas y programas crecen a lo largo del recorrido porque es una sola partida que visita las escenas en orden (lo cargado se queda en caché).

## 3. Defectos visuales encontrados (capturas «antes»)

| # | Defecto | Dónde se ve | Causa | Estado |
|---|---|---|---|---|
| A1 | **Haces de luz como placas rectangulares translúcidas** de bordes rectos | `umbral.jpg` | `alphaMap` lee el canal **verde**; el degradado se pintó en el alfa y el verde valía 255 en todo el rectángulo. Fallo antiguo (el comentario decía que ya se había arreglado). | Arreglado (`biome3d.js`) |
| A2 | Verdes de juguete: hojas, briznas y lianas muy saturadas | `umbral.jpg`, `distrito.jpg`, `galerias-colosos.jpg`, `area-*.jpg` | textura de hojas del paquete de naturaleza sin corregir; tinte de las lianas 0,82–1,0 / 1 / 0,74–0,89 | Corregido en el sombreador (saturación 0,66–0,72) y en los tintes |
| A3 | Enredaderas de las caras escalables: barras rectas verticales | `galerias-colosos.jpg` | una caja de arriba abajo | Tramos que serpentean (`parkour3d.vineChain`) |
| A4 | Lianas rígidas, sin viento | todas | calcomanía sin animación | Se mecen ancladas a la coronación (`walldecor.swayVine`) |
| A5 | Una sola foto por familia para todo el mapa; piedras al doble de su tamaño real; repetición visible | `corredor-r1.jpg`, `distrito.jpg`, `galerias.jpg` | UV 0,5 por unidad con fotos de 1–4 m sin escala física | Biblioteca PBR por sector con escala física y antirrepetición (§7) |
| A6 | Muros planos sin relieve ni rugosidad | todas | Lambert | Material físico con normal, rugosidad y oclusión en Alto/Ultra (§7) |
| A7 | Cielo plano: sin nubes, luna sin forma | `area-*.jpg`, `galerias-noche.jpg` | cúpula con degradado | Nubes, luna con mares y halo, estrellas que titilan (§11) |
| A8 | La lluvia atraviesa techos, balcones y arcos | (en juego) | las gotas no sabían nada de la geometría | Mapa de alturas desde arriba (§12) |
| A9 | Con lluvia el suelo no cambia | (en juego) | — | Superficies mojadas, charcos y escorrentía al pie (§12) |
| A10 | El Bosque Hundido es la escena más cara (≈ 4× la media; 415k triángulos) y muy oscura | `bosque-hundido.jpg` | árboles densos fusionados, sin niveles de detalle | **Pendiente** (§18) |
| A11 | Copas de árbol como bolas flotantes sobre troncos finos | `umbral.jpg` | modelo procedural del bioma | Pendiente (§9) |
| A12 | El Área: muros bajos con textura de camuflaje verde y lianas brillantes | `area-mediodia.jpg` | textura antigua del Área | Superficie propia del Área (§7) |

## 4. Límites del entorno de medida

- SwiftShader no reproduce el coste real de una GPU móvil (relleno, ancho de banda, compresión de texturas). Lo que sí indica bien es el **número de llamadas, triángulos, texturas y programas**, que son los que cuestan en un teléfono.
- No hay medición en un dispositivo físico. El panel de rendimiento (📊) ahora graba la sesión y exporta un JSON para que el propietario mida en su teléfono (§18).
