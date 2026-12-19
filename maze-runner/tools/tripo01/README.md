# Tripo 01 · de los GLB de Codex a cuerpos del juego

Proceso que convierte los cuatro modelos de `models/tripo01/` (entregados por Codex, commit `64fcc94`) en
los GLB que usa la partida de ensayo (`models/tripo01/juego/`). No hace falta conectarse a Tripo ni gastar créditos.
Los originales de Codex no se tocan.

## Qué hace

1. **Medir las articulaciones** de cada cuerpo (pose A) a partir de su malla: cortes horizontales, centroides
   y grupos de brazos, con una estimación inicial de alturas por modelo (`datos/<Modelo>.guess.json`).
   `python3 py/fit.py <Modelo> datos/<Modelo>.guess.json $TRIPO01_TRABAJO/<Modelo>.fit.json`
   (`py/overlay.py` dibuja el esqueleto encima de la silueta para revisarlo).
2. **Esqueleto en pose A con los huesos del protagonista** (los mismos 65 huesos y marcos locales que
   `models/actor_*.glb`, volcados en `datos/actor_rest.json` con `node dump-actor.mjs datos/actor_rest.json`
   con el juego servido en `:8010`). Cada hueso gira de su dirección de reposo a la medida; la mano lleva el
   giro de la palma (la mitad pasa al antebrazo) y los dedos van rígidos con la mano.
   `python3 py/skel.py <Modelo> <K>` (K: 1,88 Mateo e Iria; 1,905 Marea).
3. **Pesos de piel** con el calor de huesos de Blender (`ARMATURE_AUTO`) sobre la malla soldada,
   devueltos a los vértices originales (4 influencias).
   `<python con bpy> py/weights.py <Modelo>` (en esta sesión: Blender 5.3 como módulo `bpy` en un venv).
4. **Montaje** con gltf-transform: nodos de huesos con la jerarquía del actor, matrices inversas de la pose A,
   soldar, simplificar (meshopt), texturas WebP (2048 base / 1024 normal y metal-rugosidad; la ligera, la mitad),
   cuantizar y comprimir con meshopt. Fragua se invierte, se centra en su empuñadura y se orienta a la
   convención del catálogo (hoja +Y, filo +Z, empuñadura en el origen).
   `node build.mjs models/tripo01 models/tripo01/juego $TRIPO01_TRABAJO`
   (necesita `@gltf-transform/core`, `/extensions`, `/functions`, `meshoptimizer` y `sharp`: se instalan
   aparte, no son dependencias del juego).

`datos/` guarda las entradas pequeñas (estimaciones, reposo del actor) y los esqueletos resultantes
(`*.skel.json`) para poder rehacer el montaje sin volver a medir. Los pesos (`*.j.bin`, `*.w.bin`) se
regeneran con Blender en la carpeta de trabajo (`TRIPO01_TRABAJO`, por defecto `/tmp/tripo01`).

## Resultado

| Archivo | Triángulos | Tamaño | Uso |
|---|---|---|---|
| Mateo.glb / Mateo-m.glb | 35 990 / 15 102 | 1,08 MB / 0,44 MB | perfil alto / medio y bajo |
| Iria.glb / Iria-m.glb | 35 998 / 15 110 | 1,07 MB / 0,43 MB | |
| Marea.glb / Marea-m.glb | 42 000 / 17 638 | 1,57 MB / 0,63 MB | |
| Fragua.glb / Fragua-m.glb | 3 900 / 1 950 | 0,42 MB / 0,18 MB | arma (≤ 4 000 triángulos) |

En el juego: `src/tripo01.js` (cuerpos), `src/arsenal11.js` (Fragua y el enganche al fotograma),
`src/ui.js` (fila «Cuerpo (Tripo 01)» de la mochila en la partida de ensayo). Informe: `docs/tripo01/`.
