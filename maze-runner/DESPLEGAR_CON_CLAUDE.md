# Claude Code · Arte 05 · lote 2

**Destino inmediato** · Preview aislada del proyecto autorizado maze-runner-laberinto. Claude Code gestiona Vercel. El lote tiene cambios visibles en el juego normal desde el primer arranque. Faltan QA física y aprobación artística. No promover aún.

| Referencia | Valor |
|---|---|
| Repositorio y raíz web | RetadorDPS/OmegaHub · maze-runner/ |
| Rama | codex/produccion-artistica-05 |
| SHA ejecutable | `a2a5ac7d0c8d7ef7d769d0b8060761343ab2c5b4` |
| Base funcional verificada | claude/funny-edison-k3a4i4 · e3de2d89e2e5629116b30007e84236c3d35e3b1e |
| Base de continuidad del lote 1 | `2b667165c9541fcccc1d493c79d844a2a2477b0b` |
| Ejecutable del lote 1 | `1fbc716742e779bc99c8589eb0ab8d9959c5dc82` |
| Padre documental de Arte 04 | 90f7d3963843f8f7312a04eb9078aa5371ff1ca8 |
| Último ejecutable de Arte 04 | 58c8afddb5b76f727d348a18c3a28e8100f0f64c |
| Caché web | maze-runner-f7c1-arte05-2 |

Este documento, [informe](docs/codex/arte-05/lote2/INFORME.md) e [índice](docs/codex/arte-05/lote2/PARA_CHATGPT.md) llegan en un commit posterior de documentación. Fijar el ejecutable anterior. [Guía histórica de Arte 04](https://github.com/RetadorDPS/OmegaHub/blob/90f7d3963843f8f7312a04eb9078aa5371ff1ca8/maze-runner/DESPLEGAR_CON_CLAUDE.md).

## 1 · Recuperación e integración

Desde la raíz del repositorio en una terminal Bash con nombre de carpeta de destino disponible.

```bash
git fetch origin codex/produccion-artistica-05 claude/funny-edison-k3a4i4
art=a2a5ac7d0c8d7ef7d769d0b8060761343ab2c5b4
base=e3de2d89e2e5629116b30007e84236c3d35e3b1e
git merge-base --is-ancestor "$art" origin/codex/produccion-artistica-05
git merge-base --is-ancestor "$base" "$art"
git rev-parse origin/claude/funny-edison-k3a4i4
git diff --name-status 2b66716 "$art" -- maze-runner/
git diff --stat "$base" "$art" -- maze-runner/src/
git worktree add --detach ../OmegaHub-arte05 "$art"
cd ../OmegaHub-arte05/maze-runner
git rev-parse HEAD
git status --short
```

Si Claude avanzó, conservar esta copia como referencia y abrir otra rama de integración desde su nueva punta. Examinar los cambios de ambos lados en cada módulo compartido. Integrar el árbol de arte incluyendo las dependencias de 04 sin sustituir archivos funcionales completos. Resolver en particular el arranque, las mallas del actor, el render, el rol del piloto de 04, los diseñadores de equipo y el worker. Regenerar el archivo único después de combinar. Dar al resultado otro SHA y repetir validación. Evitar push forzado, cambios sobre la rama de Claude y publicación de APK desde los checkpoints de arte. Usar [skip ci] en checkpoints.

- Lote 2 en partidas normales. models/ incorpora tres NPC y tres animales. textures/humus*.webp alimenta el suelo. En src/ revisar actor3d, retratos, gear3d, props3d y memoriaDelArea para los Primeros. Ver faunaOrganica y beast3d para encuentros. Revisar render3d y wallshade para visibilidad, carga y materiales. galerias y galerias3d añaden elementos en sectores 1 y 2, parkour y parkour3d los conectan a colisiones. Mantener el orden de los identificadores. No mezclar versiones en cooperativo.
- Lote 2 pendiente de integración. art05/colosos.js, GLB de guardianes, oso y zorro. Sin alta de enemigos, experiencia, equipo ni avance de territorio. Usar los contratos del informe. Los cambios de herramientas y las licencias van en tools/, docs/licencias.csv y art05/NOTICE.txt.
- Juego normal heredado del primer lote. src/actor3d.js, retratos.js, gear3d.js y models/mara05.glb para Mara. src/designs/ con cambios en arsenal, focos, mareas, cascos y petos para cinco piezas de mano, casco y peto. src/beast3d.js para arana. src/parkour3d.js, props3d.js y ramaje.js para troncos y copas. src/main.js, render3d.js y diagnostico05.js permiten medir con parámetro.
- Taller. arte.html, art04/ y art05/ contienen los seis estudios de fauna y guardianes, ocho recorridos, tocados, trajes, retratos y contrato. No añadirlos a tablas de botín, IA o progresión sin integración adicional. Consultar art05/contratos.js. El piloto arte04=1 sigue siendo opcional.
- Soporte. sw.js, MazeRunner.html, tools/art04/, tools/art05/, tools/test-singlefile.mjs y docs/codex/arte-05/lote2/. La lista exhaustiva sale del diff anterior.

## 2 · Pruebas en copia desechable

Sitio estático con Three.js r169 local, sin instalación ni compilación en Vercel. Blender y FFmpeg sólo se precisan para autoría y vídeo. Node 24, Python 3 y Chromium 156 se usaron en Linux. Instalar paquetes de prueba sólo si faltan. Los bancos reescriben evidencias locales y deben quedar fuera del despliegue. Publicar desde el SHA limpio de GitHub.

```bash
npm install --no-save --package-lock=false playwright-core@1.64.1 puppeteer-core@24.43.1 sharp@0.35.6
export CHROME=/usr/bin/chromium
node tools/test-world.mjs
node tools/test-sectors.mjs
node tools/test-nav.mjs
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma raíz web, iniciar las copias de referencia. Los archivos históricos se extraen sólo de maze-runner/.

```bash
srv=$(mktemp -d)
mkdir "$srv/old" "$srv/lote1"
git archive 1fbc716742e779bc99c8589eb0ab8d9959c5dc82 . | tar -xf - -C "$srv/lote1"
git archive e3de2d89e2e5629116b30007e84236c3d35e3b1e . | tar -xf - -C "$srv/old"
ln -s "$PWD" "$srv/new"
python3 -m http.server 8051 --directory "$srv/lote1" --bind 127.0.0.1 &
python3 -m http.server 8020 --directory "$srv" --bind 127.0.0.1
```

En una tercera terminal de la misma raíz web.

```bash
export CHROME=/usr/bin/chromium
# Los dos bancos heredados fijan Chrome. Generar adaptaciones locales sólo para pruebas.
for t in combate oldsave
do
  sed -E "s|/usr/bin/google-chrome|$CHROME|g; s/timeout: [0-9]+/timeout: 180000/g" "tools/test-$t.mjs" > "tools/.local-$t.mjs"
done
node tools/.local-combate.mjs
node tools/.local-oldsave.mjs http://127.0.0.1:8020
node tools/art05/sectores.mjs
node tools/art05/deformacion.mjs
sh tools/art05/gestos.sh
node tools/art05/lote2.mjs --antes
node tools/art05/lote2.mjs
node tools/art05/lote2.mjs --saltos
node tools/art05/inspeccion.mjs lobo jabali caiman zorro oso
sh tools/art05/umbrales.sh
LOTE=2 node tools/art05/coste.mjs
LOTE=2 node tools/art05/clip.mjs
SINGLE_HTTP=1 node tools/test-singlefile.mjs
```

El ejecutable ya incluye MazeRunner.html con 173 módulos y 356 recursos. Para regenerarlo en una integración ejecutar `node tools/build-single.mjs` y repetir la prueba. En un navegador que permita file:// repetir sin SINGLE_HTTP. El taller requiere HTTP. El vídeo requiere FFmpeg. gestos.sh detiene el dibujo sólo para el tramo de eventos de mapa. Repetir con dibujo activo en equipo acelerado y teléfono. Los ensayos de captura colocan el personaje en coordenadas controladas. Verificar los resultados de la rama en [pruebas](docs/codex/arte-05/lote2/pruebas.txt).

## 3 · Publicación de validación

Guardar antes el ID y URL del último despliegue de producción confirmado y su SHA. Confirmar que el proyecto y plan admiten la Preview sin coste, la raíz efectiva maze-runner/ y los controles de acceso del propietario. En la creación de despliegue Git de Vercel seleccionar Preview del repositorio, rama y gitSource.sha indicado en la tabla. Sin alias de producción. Si el proyecto sólo permite elegir una rama, crear una referencia de validación al SHA exacto y comprobar el SHA resuelto antes de publicar. Esperar READY y comprobar desde móvil. Mantener fuera tools/ y node_modules/ como en .vercelignore. Si el acceso está protegido usar la sesión autorizada de prueba.

```bash
set -eo pipefail
preview=https://URL-DEVUELTA-POR-VERCEL
for path in index.html arte.html src/actor3d.js src/retratos.js src/designs/focos.js src/diagnostico05.js src/faunaOrganica.js src/galerias.js src/galerias3d.js src/memoriaDelArea.js models/{mara,brann,teo,silas,lobo,jabali,caiman}05.glb textures/humus{,_nor}.webp art05/{nhal,ossia,urd,veyra}-{m,h}.glb art05/colosos.js art05/contratos.js art05/lince-m.glb art04/orm.webp sw.js
do
  curl -fsSL "$preview/$path" | cmp - "$path"
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c1-arte05-2'
```

- Abrir /index.html sin parámetros. Comprobar partida nueva y reanudada, Mara, inventario, guardia, equipo y combate. No debe pedir art04/ ni art05/. Validar las cuatro dificultades, clases, mapa, persistencia y una sesión cooperativa real. Separar los datos de prueba de las partidas del propietario.
- Con semilla 4242 verificar los cuatro retratos a 11, 14 y 16 m, los caminos, puestos y chozas. En S1 pasar por (146,21) y (209,105). En S2 comprobar (277,69). Verificar el paso, la noche, reanudación, cámara y cruce de puertas desde ambos lados. En la expansión comprobar lobo, jabalí y caimán durante aviso, combate y muerte. Si falla una descarga, verificar la malla de reserva.
- Ensayar /arte.html?id=a04.guardian.01&q=0 hasta .04 en las dos calidades y sus respectivas cámaras. Ensayar /arte.html?id=a04.salvaje.01&q=0 y /arte.html?id=a04.bioma.01&q=0 en ambas orientaciones. Cambiar calidad, girar y recorrer los ocho módulos. Probar /arte.html?id=a04.bioma.01&q=0&calibrar04 como referencia técnica.
- En /index.html?diagnostico05=1 iniciar semilla manual 4242. Por cada perfil, recargar y jugar 600 segundos activos. Alternar dos minutos en el Área, tres de recorrido y parkour, tres de combate y dos de regreso. Pulsar «600 s · JSON». Guardar modelo de teléfono, navegador, perfil, temperatura percibida y JSON. Repetir con el mismo dispositivo en la base funcional por un trazado equiparable usando el mismo medidor en una copia de ensayo. Revisar p50, p95, p99, media y mediana de FPS, pérdidas, picos, consumo y calentamiento. Las muestras sintéticas del banco no acreditan 30 FPS sostenidos.
- En una instalación de ensayo sobre el mismo origen, actualizar el worker, reabrir y revisar en Application que sólo quede la caché esperada. Comprobar red primero, recarga, ausencia de 404 y reapertura de lo ya visitado sin red. No asumir precarga de cada GLB. En futuras integraciones cambiar VERSION a una etiqueta inédita.

## 4 · Promoción y reversión

Mientras falten revisión artística de los problemas del informe, validación física o regresión funcional, mantener el lote en Preview. Cuando se apruebe, promover en el proyecto autorizado el despliegue validado por su ID y SHA. Si cambia el código, la configuración o el entorno de ejecución, validar de nuevo. Repetir verificación de archivos, worker, reanudación, cámara y combate en el dominio final. Registrar SHA, fecha y despliegue.

En caso de fallo detener la promoción o devolver el alias de producción al despliegue previo confirmado mediante Rollback. Verificar el worker recuperado y reabrir la PWA con red. Si quedan cachés mixtas, desplegar una corrección desde el código previo con una VERSION inédita. Conservar almacenamiento local, IndexedDB y partidas. No borrar datos para resolver un fallo de caché. Corregir en otra rama y repetir el circuito.
