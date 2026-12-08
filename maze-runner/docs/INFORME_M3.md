# Informe · Misión 3 (v20.0): dirección de experiencia, inmersión, integración y optimización

Versión anterior recuperable: **v19.1, commit `04a5949`** (rama
`claude/funny-edison-k3a4i4`). Arquitectura y contratos:
`docs/experiencia/README.md`. Registro de licencias: `docs/LICENCIAS.md`.

En este informe se separa siempre:
**[MEDIDO]** = medido en este proyecto, con la herramienta indicada;
**[ESTIMADO]** = deducción razonada, no medida;
**[OBJETIVO]** = meta, no verificada.

Todas las mediciones son en un contenedor Linux con Chrome sin GPU
(**SwiftShader**, renderizado por CPU). **No se ha probado en ningún móvil
real**: no hay cifras de FPS de móviles en este informe.

## 1. Auditoría (qué se revisó y qué se encontró)

| Área | Hallazgo | Acción |
|---|---|---|
| Rendimiento del laberinto | Se dibujaban todos los bloques dentro del plano lejano aunque estuvieran detrás de muros de 10–25 u | Oclusión 2.5D por bloques (`visibility.js`) |
| Subsuelo | Las bombillas eran un único InstancedMesh: ~130 000 triángulos siempre | Partidas por bloque, entran en la oclusión |
| Plano lejano | Fijo, aunque la niebla ya borraba todo mucho antes | Far dinámico según la densidad de niebla (mismo aspecto) |
| Memoria | **Fuga**: +21 texturas por partida nueva (texturas de canvas y texturas de huesos de los esqueletos de Pálido y animales) | `_disposeGroup` libera materiales/texturas; `skeleton.dispose()` |
| Sistemas duplicados | La música la decidían audio.js (con sus temporizadores de daño, golpe, descubrimiento y regreso) **y** el estado del juego | Un único responsable: el director |
| Calidad gráfica | Un número suelto (`quality`) sin perfiles; sin bajada automática | Perfiles BAJO/MEDIO/ALTO/ULTRA + Automático + adaptación |
| Accesibilidad | Sin control de efectos ambientales ni de sacudidas de cámara | Ajustes nuevos (independientes) |
| Sombras + oclusión | (encontrado al validar) en three r169 la pasada de sombras filtra por las capas de la cámara principal: un muro tapado perdía su sombra | La pasada de sombras ve también la capa de lo tapado |
| Licencias | Registro repartido en varios CREDITOS; 8 archivos aportados por el dueño sin autor/licencia | Registro consolidado por archivo + aviso de pendientes |

Sin cambios (revisados, correctos): IA y navegación de M2 (con LOD de IA ya
existente), combate, economía, daño, reglas temporales del día/noche y
puertas, controles, cámara (salvo el ajuste de sacudidas), UI de juego.

## 2. Investigación de bibliotecas (sólo lo compatible con el motor)

| Biblioteca | Versión (npm) | Licencia | Decisión |
|---|---|---|---|
| three.js | 0.187.0 | MIT | Se mantiene **r169** vendorizada: subir 18 versiones cambia API de luces/sombras/color y obligaría a revalidar todo; no aporta nada que falte |
| pmndrs/postprocessing | 6.39.6 | Zlib | **No adoptada**: cada pasada es una pantalla completa extra; en móvil cuesta más que lo que ahorra la oclusión. La viñeta del director se hace con CSS (coste ~0) |
| glTF-Transform | 4.5.1 | MIT | Ya se usa en `tools/` para optimizar modelos |
| meshoptimizer | 1.3.0 | MIT | Ya se usa (decodificador en `vendor/`) |
| basis_universal / KTX2 | — | Apache-2.0 | **No adoptada todavía**: necesita el transcodificador WASM (~200 KB) y reconvertir todas las texturas; beneficio real sólo en memoria de GPU de móviles. Recomendado como siguiente paso |
| stats.js | 0.17.0 | MIT | **No adoptada**: el juego ya mide FPS, llamadas, triángulos y memoria en `bench-scenes` y en la adaptación |
| Playwright | 1.65.2 | Apache-2.0 | Las pruebas usan Puppeteer-core (mismo Chrome); no hace falta otra dependencia |

## 3. Implementado

1. **Director de experiencia** (`src/director.js`): fases emocionales,
   transiciones, música, mezcla de ambientes, viñeta y niebla. Sólo lee el
   juego; calma garantizada de 25 s tras cada pico; sin sonidos falsos
   durante persecuciones.
2. **Área → laberinto**: el Área (refugio) tiene música de campamento, menos
   niebla y ningún sonido inquietante; al salir, transición `sale_area` con
   música de exploración y ambientes del laberinto; al volver, `vuelve_area`
   con la pista de regreso.
3. **Oclusión 2.5D por bloques** (`src/visibility.js`) para suelos, techos,
   muros, decoración, lámparas del subsuelo, plantas y criaturas tapadas.
4. **Far dinámico** según niebla, y la baliza de salida se mantiene visible
   dentro del far con el mismo tamaño aparente.
5. **Perfiles gráficos** BAJO/MEDIO/ALTO/ULTRA + Automático + adaptación
   dinámica (baja resolución y, si no basta, un perfil).
6. **Accesibilidad**: efectos ambientales 0–100 %, sacudidas de cámara
   0–100 %, aviso del perfil activo; se suman a volúmenes por grupo,
   vibración, sensibilidad e indicadores visuales de sonido (M1/M2).
7. **Fugas de memoria** corregidas.
8. **Registro consolidado de licencias** (`tools/build-licenses.mjs`).
9. **Pruebas nuevas**: oclusión, bancos por perfil, expedición de 13 pasos,
   rendimiento y regresión.

## 4. Mediciones [MEDIDO, SwiftShader]

### Oclusión (`node tools/test-occlusion.mjs 60`)

60 posiciones al azar (Área, laberinto de día y de noche, subsuelo, 1ª y 3ª
persona): cada fotograma se dibuja con y sin oclusión y se compara píxel a
píxel.

| Métrica | Resultado |
|---|---|
| Peor diferencia de imagen | 0,086 % de píxeles (ruido entre dos fotogramas idénticos: 0,25 %) → **sin diferencia visible** |
| Llamadas de dibujo | 7 271 → 4 116 (**−43,4 %**) |
| Triángulos | 5 244 137 → 3 946 031 (**−24,8 %**) |
| Coste del cálculo de visibilidad | 0,11 ms por recálculo |

La primera pasada de esta prueba encontró 2 casos de 60 con diferencia
(0,9 % y 9,5 %): sombras de muros tapados que desaparecían. Corregido (§8).

### Antes / después por escena (`tools/bench-scenes.mjs`, perfil ALTO)

| Escena | Métrica | v19.1 | v20.0 |
|---|---|---|---|
| Pasillo | triángulos | 125 847 | 70 767 (BAJO: 44 494) |
| Túneles | triángulos | 185 331 | ~33 000–37 000 |
| Túneles | llamadas de dibujo | 160 | 53–60 |
| Campamento | llamadas de dibujo | 356 | 341 (lo domina el reparto de personajes, ~79 000 tri.) |

### FPS por perfil en SwiftShader (CPU, no representa un móvil)

| Escena | BAJO | MEDIO | ALTO | ULTRA |
|---|---|---|---|---|
| Pasillo de día | 31,3 | 28,1 | 23,5 | 9,9 |
| Túneles | 35,1 | 27,8 | 31,2 | 28,3 |
| Campamento | 15,9 | 2,3 (valor atípico: pico de compilación de sombreadores) | 14,5 | 2,0 |

ULTRA con sombras de 4096 en CPU da 2 FPS al inicio; la adaptación lo baja
sola. Esto es lo esperado en SwiftShader, no en una GPU.

### Memoria (`tools/test-perf.mjs`)

Tres partidas nuevas seguidas (pasada final): texturas 123 → 123 → 123,
geometrías 524 → 523 → 523, memoria JS sin crecer (−24 MB entre la 1ª y la
3ª). Antes de la corrección: +21 texturas por partida. Carga de página
3,6 s, título 5,7 s y partida 11,3 s en SwiftShader.

### Comparaciones visuales (`docs/experiencia/capturas/`)

Misma partida, misma posición y hora; arriba v19.1, abajo v20.0 (perfil ALTO):
`v19.1-vs-v20-pasillo.jpg`, `-persecucion.jpg`, `-tuneles.jpg`,
`-campamento.jpg`. La imagen es la misma: la oclusión y el far dinámico no
quitan nada visible. `perfiles-pasillo.jpg` y `perfiles-campamento.jpg`:
arriba BAJO (sin sombras, menos plantas decorativas, menos resolución),
abajo ULTRA. `ajustes-imagen-accesibilidad.jpg`: el panel nuevo.

## 5. Estimaciones y objetivos

- **[OBJETIVO]** 30 FPS en móvil de gama media con el perfil Automático
  (MEDIO). **No verificado en dispositivo.**
- **[ESTIMADO]** En una GPU móvil el coste suele estar en píxeles y llamadas
  de dibujo: −44 % de llamadas en el laberinto y −84 % de triángulos en el
  subsuelo deberían notarse, pero la mejora real sólo se sabrá midiendo.
- **[ESTIMADO]** El cálculo de visibilidad (~0,1 ms en CPU de escritorio)
  podría costar 0,3–0,5 ms en un móvil; se recalcula como mucho al cambiar
  de celda de 2 u o cada 600 ms.

## 6. Expedición completa (`node tools/test-expedition.mjs`) [MEDIDO]

13 pasos en partida real: 1 aparecer en el Área → 2 calma → 3 preparación
(mochila y mapa, la partida se pausa y se reanuda) → 4 salida del Área →
5 entrada al laberinto → 6 exploración 60–120 u adentro → 7 suceso (sector
nuevo descubierto) → 8 percepción (criatura real al fondo de un pasillo) →
9 transición musical → 10 encuentro → 11 combate con golpes reales hasta
abatirla → 12 vuelta a la calma (alivio garantizado, sin tensión añadida)
→ 13 regreso al Área.
Todos superados. Transiciones observadas: `descubrimiento → sale_area → …
→ presencia → persecucion → escapa → vuelve_area`; música:
`discovery → tension → chase → combat → … → explore_day → return`.

## 7. Resultados de pruebas

| Prueba | Resultado |
|---|---|
| test-occlusion (60 casos) | OK (peor 0,086 %) |
| test-expedition (13 pasos) | OK |
| test-perf (carga, pausa, pestaña, 3 reinicios, ajustes) | OK |
| test-gameplay, test-audio, test-world, test-ai, test-mobile, test-singlefile | OK (las 6, código de salida 0) |

## 8. Correcciones durante la misión

- Fuga de texturas al empezar partida nueva (canvas + huesos).
- Bombillas del subsuelo como una sola malla gigante.
- Sombras perdidas de bloques tapados (three r169 filtra la pasada de
  sombras por las capas de la cámara principal): la pasada de sombras ve
  ahora también la capa de lo tapado; las criaturas tapadas dentro del
  alcance de la sombra se siguen dibujando para que su sombra asome.
- Prueba de oclusión con ruido del 39 %: reloj falso y comparación contra
  dos fotogramas idénticos.

## 9. Limitaciones y bloqueos

- **Sin pruebas en móvil real**: el contenedor no tiene dispositivos ni GPU.
- **8 archivos sin licencia documentada** (`models/weapons.glb`,
  `models/nature.glb` y 6 texturas `nat_*`), aportados por el dueño del
  proyecto. Antes de vender el juego hay que confirmar su licencia o
  sustituirlos por equivalentes CC0. No se han retirado porque no hay
  sustituto equivalente y retirarlos eliminaría sistemas existentes.
- KTX2/Basis no adoptado (ver §2).
- La oclusión es 2.5D: asume muros verticales en rejilla (cierto en este
  juego). Un elemento nuevo que no siga la rejilla debe ir sin `cx/cy`
  (siempre se dibuja).

## 10. Volver atrás

```
git checkout 04a5949 -- maze-runner
```
o desplegar en Vercel el commit `04a5949`. Sin tocar código, se puede
desactivar la oclusión en consola con
`__maze.game.renderer.occlusion = false`.

## 11. Recomendaciones

1. Medir en 2–3 móviles reales (gama baja/media/alta) con
   `tools/bench-scenes.mjs` adaptado a depuración remota de Chrome.
2. Confirmar o sustituir los 8 recursos sin licencia.
3. Texturas KTX2 (Basis) para bajar memoria de GPU en móviles.
4. Reducir el coste del campamento: LOD de los personajes del Área
   (dominan el dibujo allí).
