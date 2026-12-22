# EXP-01C §10 · Iluminación: qué hay, qué se evaluó y qué se decide

Medidas con Chrome sin GPU (SwiftShader), 1280×640, perfil Alto, semilla 20261221 (`tools/shots-exp01c.mjs`). Sirven para comparar opciones entre sí. **No son los milisegundos de un teléfono.**

## 1. Lo que ya tiene el motor

| Pieza | Dónde | Estado |
|---|---|---|
| Mapeo de tonos **ACES Filmic**, exposición 1,3, salida sRGB | `render3d.js` (constructor) | Ya estaba. Se conserva. |
| Sol direccional con sombras PCF suaves, mapa según el perfil (1024/2048/4096) | `render3d._applyShadows` | Ya estaba. **Arreglado:** bajo tierra el sol vale 0, pero su mapa de sombras se recalculaba en cada fotograma. En el Bosque Hundido eran 548k triángulos de árboles en esa pasada; ahora no se actualiza bajo tierra (ver §4). |
| Luz de cielo y suelo (hemisférica) teñida por la hora y el bioma | `render3d._updateAtmosphere` | Ya estaba. El Bosque Hundido sube de 1,05 a 1,3, porque el suelo quedaba casi negro (§5: la oscuridad no debe esconder el escenario). |
| **Oclusión ambiental de contacto horneada desde la rejilla** (el suelo se oscurece al pie del muro) y base de muro húmeda | `wallshade.js` | Ya estaba. Hace el papel del SSAO donde más se nota (encuentro muro-suelo), sin pasada extra. |
| **Oclusión de la foto PBR** (canal R del mapa ARM) en Alto/Ultra | `surfaces.js` | Nuevo en la EXP-01C. |
| Luces puntuales de faroles, braseros y hongos, repartidas por cercanía | `lightrig` (M6A) | Ya estaba. |
| Brillo del metal según la luz del entorno | `setEnvLevel` (M7C) | Ya estaba. |

## 2. SSAO (oclusión ambiental en pantalla): no se activa

- **Coste:** una pasada más de profundidad y normales de toda la escena (en el Área son 300–700 llamadas de dibujo), una pasada a pantalla completa con 8–16 lecturas por píxel y dos de desenfoque. En un móvil de gama media, a 720p, son varios milisegundos por fotograma solo para la oclusión. Además duplica la geometría dibujada, que es justo el cuello de botella medido en el Bosque Hundido.
- **Qué aportaría:** sobre todo el oscurecimiento en el encuentro muro-suelo y en las esquinas. Eso ya lo hace la oclusión horneada de `wallshade.js` y, en Alto/Ultra, la de la propia foto.
- **Decisión:** no se añade. Queda como opción para un perfil por encima de Ultra cuando haya WebGPU (ver `MOTOR_THREEJS_VS_GODOT.md`).

## 3. Mapas de luz (lightmaps) horneados: no se usan

El laberinto se genera por semilla en cada partida (2 pisos, 6 sectores en la R3 y una R1 que cambia de noche). No hay una escena fija que hornear antes. Hornearlo en el móvil al empezar la partida costaría segundos y mucha memoria de vídeo. Lo que sí se hace es su equivalente barato: la oclusión de contacto calculada desde la rejilla (`wallshade.js`, un mapa de muros suavizado por planta), que no depende de la hora y se genera con el mundo.

## 4. Cambios de iluminación hechos en esta misión

- **Cielo** (§11): nubes, luna con mares y halo, estrellas que titilan, brillo del ocaso y sierras lejanas en el horizonte.
- **Lluvia y superficies mojadas** (§12): más oscuras, rugosidad baja y charcos en Alto/Ultra, escorrentía al pie del muro. Lo cubierto no se moja.
- **Haces de luz:** eran placas rectangulares, porque el `alphaMap` lee el canal verde y el degradado estaba en el alfa. Ahora son degradados suaves.
- **Bajo tierra sin pasada de sombras del sol:** Bosque Hundido de 2684 a 1223 ms por fotograma (SwiftShader), sin cambiar `castShadow`, así que no se recompila ningún sombreador.
- **Luz de hongos del Bosque Hundido:** de 1,05 a 1,3.

## 5. Exposición

ACES con exposición 1,3 da blancos que no se queman en el mediodía del Área y conserva la lectura en la tarde. Las capturas «después» (`docs/exp01c/despues/`) son la referencia para juzgarlo en cada hora. Sin medir en una pantalla de teléfono real.
