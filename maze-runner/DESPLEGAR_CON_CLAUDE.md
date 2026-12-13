# Claude Code · Publicar Arte 04 en Preview

El propietario encarga a Claude el despliegue. Codex ha preparado una entrega web estática de Maze Runner. No se ha operado Vercel. El destino de esta entrega es **una Preview aislada**. Mantener el dominio principal, la rama de Claude y los despliegues anteriores sin cambios.

| Referencia | Valor |
|---|---|
| Repositorio | RetadorDPS/OmegaHub |
| Rama | `codex/produccion-artistica-04` |
| **SHA de ejecución a publicar** | `58c8afddb5b76f727d348a18c3a28e8100f0f64c` |
| Base de desarrollo | `claude/funny-edison-k3a4i4` en `e3de2d89e2e5629116b30007e84236c3d35e3b1e` |
| Raíz web | `maze-runner/` |
| Service worker | `f7c1-arte04-1` |
| Proyecto según continuidad | `maze-runner-laberinto` |

Este archivo se añade en un commit documental posterior al código. Usar el SHA de ejecución, no resolver HEAD de nuevo. El listado [para ChatGPT](docs/codex/arte-04/PARA_CHATGPT.md) y el [informe](docs/codex/arte-04/INFORME.md) se leen desde la rama.

## 1. Recuperar sin interferir con otro trabajo

Ejecutar en la raíz de OmegaHub con un nombre de carpeta de trabajo libre.

```sh
git fetch origin codex/produccion-artistica-04 claude/funny-edison-k3a4i4
art=58c8afddb5b76f727d348a18c3a28e8100f0f64c
base=e3de2d89e2e5629116b30007e84236c3d35e3b1e
git merge-base --is-ancestor "$base" "$art"
git diff --name-status "$base" "$art" -- maze-runner/
git worktree add --detach ../OmegaHub-arte04 "$art"
cd ../OmegaHub-arte04/maze-runner
git rev-parse HEAD
git status --short
```

El diff comprende `arte.html`, `art04/`, `tools/art04/`, `src/game.js`, `src/render3d.js`, `MazeRunner.html`, `sw.js`, `CLAUDE.md`, documentación de continuidad y `docs/codex/arte-04/`. En el juego sólo se engancha el montaje del piloto al inicio y el dibujo al final del render. El resto del catálogo vive en la página separada.

## 2. Ejecutar y verificar

La web usa módulos ES, WebGL y Three.js r169 vendorizado. No requiere instalar paquetes en producción, ejecutar un bundler, reconstruir GLB ni descargar fuentes artísticas. En local se usaron Node 24, Python 3, Chromium y playwright-core 1.64.1. Si faltan los paquetes de prueba, instalarlos únicamente en la copia de trabajo.

```sh
npm install --no-save --package-lock=false playwright-core@1.64.1 puppeteer-core@24.43.1 sharp@0.35.6
export CHROME=/usr/bin/chromium
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, en la misma carpeta, ejecutar en serie. Los scripts de auditoría escriben en docs/codex/arte-04. La publicación desde Git se mantiene en el SHA fijado.

```sh
export CHROME=/usr/bin/chromium
node tools/test-world.mjs
node tools/test-sectors.mjs
node tools/test-nav.mjs
node tools/art04/enlaces.mjs
node tools/art04/auditar.mjs
node tools/art04/control.mjs
node tools/art04/rutas.mjs --solo-rutas
node tools/art04/tactil.mjs
node tools/art04/piloto.mjs
```

Para cronometrar usar `node tools/art04/rutas.mjs` sin otras tareas de render. Para el vídeo instalar FFmpeg y ejecutar `node tools/art04/clip.mjs`. Ejemplo de captura individual con `node tools/art04/capturas.mjs 'traje.17/grifo/{"q":2}'`. La prueba de guardados existente necesita dos árboles publicados bajo un solo origen. Desde maze-runner/ se puede preparar así en una terminal aparte.

```sh
srv=$(mktemp -d)
mkdir "$srv/old"
git archive e3de2d89e2e5629116b30007e84236c3d35e3b1e . | tar -xf - -C "$srv/old"
ln -s "$PWD" "$srv/new"
python3 -m http.server 8020 --directory "$srv" --bind 127.0.0.1
```

Ejecutar `node tools/test-oldsave.mjs http://127.0.0.1:8020` y `BASE=http://127.0.0.1:8010/ node tools/test-pisada.mjs`. Los bancos históricos esperan /usr/bin/google-chrome. En el entorno de Codex se sustituyó esa ruta por /usr/bin/chromium en copias temporales y se ampliaron las esperas de navegación. La última pasada con render activo conservó 8.837 celdas, 260 criaturas y 110 objetos. No se necesita modificar los bancos del repositorio.

El archivo único se ha regenerado con `node tools/build-single.mjs`. Contiene el juego normal, 164 módulos y 347 recursos embebidos. La galería y el piloto requieren HTTP. Comprobar `node tools/test-singlefile.mjs` donde se permita file://. Chromium administrado bloqueó ese protocolo en Codex. Con la URL de prueba sustituida por http://127.0.0.1:8010/MazeRunner.html el paquete arrancó, dibujó la escena y terminó con cero errores JS. La versión web se publica por directorio, sin incluir ese archivo según .vercelignore. No hay cambios nativos que justifiquen publicar un APK.

## 3. Preview en Vercel

1. Confirmar en el proyecto autorizado que la raíz efectiva es maze-runner/ y que admite una Preview estática gratuita, sin despliegue automático sobre producción. Conservar la configuración de producción. Si la raíz no coincide, usar la copia de trabajo de esa carpeta en un proyecto de prueba.
2. En la creación de despliegue desde GitHub usar el repositorio y la rama indicados y fijar `gitSource.sha` al SHA de ejecución. Seleccionar Preview, sin promoción ni alias principal. Como alternativa por CLI en la carpeta estática limpia y vinculada al proyecto de prueba, ejecutar `vercel deploy` sin la opción de producción. No subir dependencias de desarrollo ni secretos.
3. Esperar READY. Verificar que la Preview es accesible para el propietario en teléfono, respetando los controles de acceso del proyecto. Sustituir la URL de ejemplo por la devuelta por Vercel y ejecutar en Bash desde la carpeta limpia del SHA de ejecución.

```sh
preview=https://URL-DE-LA-PREVIEW
set -eo pipefail
for path in arte.html src/game.js src/render3d.js art04/sala.js art04/hitos.js art04/piloto.js art04/harness-m.glb art04/orm.webp art04/relieve.webp sw.js; do
  curl -fsSL "$preview/$path" | cmp - "$path"
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c1-arte04-1'
```

4. Probar **/arte.html** y **/arte.html?id=a04.bioma.02&q=0** en vertical y horizontal. Combinar piezas, girar, acercar, cambiar luz, revisar las puertas y saltar. Abrir **/index.html?arte04=1** en ese origen de prueba. Empezar una partida nueva individual con semilla manual 4242, avanzar por la salida norte del Área hasta el arco y saltar el tronco. Revisar la Espada corta de bronce sin escudo. En otra sesión abrir **/index.html** con los mismos datos, comprobar que el paso está libre y que la red no pide art04/. El piloto también se excluye al reanudar, en cooperativo y en expedición.
5. Conservar el service worker de red primero. La versión ya está incrementada. Comprobar actualización, reapertura y ausencia de 404 de módulos, GLB y mapas. Los modelos opcionales se piden al utilizarlos. Para una integración posterior con otra versión del worker elegir una versión nueva que no reutilice una caché anterior.

## 4. Integración posterior y reversión

La Preview no requiere fusionar ramas. Para incorporar el arte en el futuro, comparar primero la nueva punta de Claude con la base. Crear otra rama de integración desde esa punta. Recuperar sólo art04/, arte.html y tools/art04/ del SHA probado, revisar los dos fragmentos de arranque y dibujo, conservar cambios funcionales posteriores y regenerar el archivo único desde el código combinado. Repetir las pruebas de mundo, guardado, cámara y móvil antes de ampliar el piloto. No resolver conflictos sustituyendo archivos funcionales completos. El repositorio tiene automatizaciones de publicación. Usar [skip ci] para checkpoints de arte sin publicación.

Para revertir la prueba, abrir el juego sin el parámetro y empezar o continuar fuera del piloto. Retirar la Preview o volver al despliegue de prueba previo. En una rama de integración revertir su commit mediante git revert, incrementar la versión del worker, regenerar el archivo único y volver a probar. No borrar partidas ni restablecer ramas compartidas.

Quedan pendientes la revisión de agarres y capas en todas las poses, anatomía y locomoción de fauna, validación en teléfonos, integración de progresión territorial e IA de guardianes. Hay componentes de exposición y adaptaciones de bases compartidas. El informe indica cuáles son.
