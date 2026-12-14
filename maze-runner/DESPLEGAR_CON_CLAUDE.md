# Misión 08 · Umbría · Validación web por Claude Code

**Publicar únicamente una Preview independiente.** Mantener intactos el dominio principal, la rama de Claude y la progresión. El propietario decidirá si aprueba la dirección artística después de probarla.

| Dato | Revisión |
|---|---|
| Rama | `codex/laberinto-experimental-08` |
| Ejecutable exacto | [925ca2deabe5f24ec2862ad778ebf584e4f5a74d](https://github.com/RetadorDPS/OmegaHub/commit/925ca2deabe5f24ec2862ad778ebf584e4f5a74d) |
| Base artística | [02632fde70131111d71d7b48575f6611427ffd78 · conservar el procedimiento de Arte 07](https://github.com/RetadorDPS/OmegaHub/blob/02632fde70131111d71d7b48575f6611427ffd78/maze-runner/DESPLEGAR_CON_CLAUDE.md) |
| Ingeniería incluida | `9b60b5bff43a615f3dd3a8a1edcb99a5b8c1ecba` de `claude/funny-edison-k3a4i4` |
| Entrada y destino | `/index.html` → **Laberinto experimental** → `/umbria.html` |
| Caché web | `maze-runner-f7c5-umbria08-1` |
| Evidencia | [Guía, licencias y mediciones](docs/codex/arte-08/README.md) · [16 capturas y vídeo](docs/codex/arte-08/PARA_CHATGPT.md) |

## Obtener el paquete

Desde la raíz de OmegaHub, usar una copia separada para no mover la rama de ingeniería. Las revisiones posteriores al ejecutable solo aportan documentación y evidencias.

```bash
git fetch origin refs/heads/codex/laberinto-experimental-08:refs/remotes/origin/codex/laberinto-experimental-08
art=925ca2deabe5f24ec2862ad778ebf584e4f5a74d
base=02632fde70131111d71d7b48575f6611427ffd78
git merge-base --is-ancestor "$art" origin/codex/laberinto-experimental-08
git diff --stat "$base" "$art" -- maze-runner
git worktree add --detach ../omega-validar-08 "$art"
cd ../omega-validar-08/maze-runner
```

El juego es web estático. Servir `maze-runner/` completo. No hay compilación, API nueva ni dependencia de pago. Three.js r169, Meshopt y los recursos de Arte 05–07 ya están en el árbol. No extraer únicamente `umbria/`. Se importan los módulos de `src/` y `vendor/`, modelos de `models/` y `art05/`, audio y texturas existentes. Los cuatro WebP ya están horneados. Python, NumPy, SciPy y Pillow solo se necesitan para regenerarlos con `python3 tools/art08/stone.py`.

El acceso web de `index.html` ya está incluido. La versión autónoma `MazeRunner.html` se conserva sin esta experiencia. `tools/build-single.mjs` retira el enlace al empaquetar. Se regeneró en directorio temporal y se verificó igualdad binaria con el original, SHA-256 `0aa99ccf7f68dc1dd67e9372b554408cc2a0680db2477433f627b40027217921`. No publicar un APK.

## Pruebas

Ejecutar en una copia de validación. Para los scripts se usaron Node 24, Chromium en `/usr/bin/chromium` y `playwright-core@1.64.1`. Si falta, instalar solo en esa copia con `npm install --no-save --package-lock=false playwright-core@1.64.1`. Arrancar `python3 -m http.server 8108 --bind 127.0.0.1` y, para repetir el control de Arte 07, otro servidor en 8010. Desde otra terminal, también en `maze-runner/`, ejecutar en serie. Los scripts de captura y medición escriben en la carpeta de evidencias.

```bash
set -e
mkdir -p docs/codex/arte-08
node tools/test-world.mjs
node tools/art08/check.mjs
node tools/art08/survey.mjs
node tools/art08/route.mjs
node tools/art08/mobile.mjs
OUT07=docs/codex/arte-08/ node tools/art05/tramo054.mjs --fijo
node tools/art08/coste.mjs
node tools/art08/evidencia.mjs
node tools/art08/evidencia.mjs video
```

El último script imprime una carpeta temporal con una secuencia de JPEG. Para empaquetarla, sustituir RUTA por esa carpeta en `ffmpeg -framerate 10 -i RUTA/%03d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart ruta.mp4`.

Se verificaron el mundo base, el catálogo, los tres perfiles de combate contra Urd, la reaparición tras derrota, el bloqueo de la reja y el muro, la apertura única del cofre y el recorrido sin teletransporte. El guion tardó 80,85 segundos simulados hasta el regreso y luego comprobó el alacrán. La prueba táctil de Chromium validó menú, intro, selección de equipo y perfil, palanca, ataque, esquiva, cámara, integridad de localStorage y retorno. Solo el guion emplea `?qa08=1` para controlar la simulación. Compartir la URL limpia.

En el control con cinco animales, el campamento anterior registró 338 llamadas y 187.210 triángulos. El refugio experimental registró 52 y 48.122. El escenario de estrés con tres enemigos activos y un guerrero registró 104 y 89.956. Son escenas de validación distintas bajo SwiftShader. El jardín tuvo la mediana más alta del nuevo sector. Falta verificar dispositivos físicos y la distribución de caché en la Preview. El combate breve de prueba, los cortes de pared al rotar y las combinaciones extremas requieren revisión humana.

## Preview y verificación

1. Usar el proyecto autorizado de Vercel con Root Directory `maze-runner`. En una copia limpia del SHA ejecutable, desde la raíz vinculada del repositorio ejecutar `vercel deploy` sin `--prod`. Si la vinculación local es diferente, verificar primero que se sirve la raíz web correcta. No asignar el alias de producción. Si Vercel ya generó una Preview del SHA exacto, utilizarla.
2. Desde `maze-runner/` comparar los recursos descargados con la copia local. Si hay protección de Preview, usar el mecanismo de acceso autorizado del proyecto. Guardar la URL resultante y comprobar que el propietario puede abrirla en el teléfono.

```bash
preview=https://URL-DE-LA-PREVIEW
for path in index.html sw.js umbria.html umbria/* vendor/three.module.js models/viajero07.glb art05/urd-m.glb
do
  curl -fsSL "$preview/$path" | cmp - "$path" || exit 1
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c5-umbria08-1'
```

3. Probar primero en una pestaña nueva y después recargando con el service worker activo. Confirmar la versión en Application → Cache Storage, MIME de módulos y ausencia de errores de shader, 404 o recursos antiguos. El worker existente usa red primero. La primera visita al sector requiere conexión.
4. Entregar `/umbria.html` y el menú al propietario. Validar orientación horizontal y vertical, controles, pausa, caída de FPS y temperatura durante al menos diez minutos en el POCO F7 Pro. En la mochila, abrir **Rendimiento de esta sesión**, reiniciar y recoger el informe sin cambiar de perfil. Repetir en un teléfono más modesto. Verificar que se puede cargar una partida previa después de salir.
5. Para descartar la prueba basta retirar su Preview. Si más adelante se autoriza incorporar el acceso a una rama reciente, revisar el delta `02632fd..925ca2d`. Conservar los cambios de Claude en `index.html`, `sw.js` y el empaquetador. Portar el único enlace, el filtro y una versión de caché nueva, además de los archivos nuevos de Umbría y sus herramientas. Validar de nuevo las API de actores, armas y combate. Para revertir esa integración, revertir su commit en la rama de validación y publicar una versión de caché nueva. El experimento carece de migraciones de datos.
