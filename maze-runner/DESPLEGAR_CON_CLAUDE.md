# Claude Code · Arte 05 · lote 3

**Destino inmediato** · Preview aislada del proyecto autorizado maze-runner-laberinto. Claude Code gestiona Vercel. El lote tiene cambios visibles en el juego normal desde el primer arranque. Faltan QA física y aprobación artística. No promover aún.

| Referencia | Valor |
|---|---|
| Repositorio y raíz web | RetadorDPS/OmegaHub · maze-runner/ |
| Rama | codex/produccion-artistica-05 |
| SHA ejecutable | `47fbfe11d87f9b508a6b430bf68e81788944d32c` |
| Base funcional verificada | claude/funny-edison-k3a4i4 · e3de2d89e2e5629116b30007e84236c3d35e3b1e |
| Anterior ejecutable · lote 2 | `a2a5ac7d0c8d7ef7d769d0b8060761343ab2c5b4` |
| Evidencias · 41 JPG y 11 archivos de datos | `4525b0300d380f71167f96d645e8381c13ec386c` |
| SHA-256 de MazeRunner.html | `193aee95cac3b372730e70765be312ffa2b2198d5e35f6293a4973746489f384` |
| Base de continuidad del lote 1 | `2b667165c9541fcccc1d493c79d844a2a2477b0b` |
| Ejecutable del lote 1 | `1fbc716742e779bc99c8589eb0ab8d9959c5dc82` |
| Padre documental de Arte 04 | 90f7d3963843f8f7312a04eb9078aa5371ff1ca8 |
| Último ejecutable de Arte 04 | 58c8afddb5b76f727d348a18c3a28e8100f0f64c |
| Caché web | maze-runner-f7c1-arte05-3b |

Este documento, [informe](docs/codex/arte-05/lote3/INFORME.md) e [índice](docs/codex/arte-05/lote3/PARA_CHATGPT.md) llegan en un commit posterior de documentación. Para Preview fijar el SHA ejecutable de la tabla. [Guía histórica de Arte 04](https://github.com/RetadorDPS/OmegaHub/blob/90f7d3963843f8f7312a04eb9078aa5371ff1ca8/maze-runner/DESPLEGAR_CON_CLAUDE.md).

La comparativa visual se tomó con `0bba1cbb`. El candidato de la tabla incorpora además los dos pilares físicos en cada uno de los 18 pasos bajos de la muestra. En [apoyos.json](docs/codex/arte-05/lote3/apoyos.json) se registran 36 empujes laterales válidos con el controlador. Tras el ajuste se repitieron movimiento, combate con el oso, restauración, mundo, rutas, sectores y archivo único. No se ha repetido todo el presupuesto gráfico desde ese cambio.

## 1 · Recuperación e integración

Desde la raíz del repositorio en una terminal Bash con nombre de carpeta de destino disponible.

```bash
git fetch origin codex/produccion-artistica-05 claude/funny-edison-k3a4i4
art=47fbfe11d87f9b508a6b430bf68e81788944d32c
base=e3de2d89e2e5629116b30007e84236c3d35e3b1e
git merge-base --is-ancestor "$art" origin/codex/produccion-artistica-05
git merge-base --is-ancestor "$base" "$art"
git rev-parse origin/claude/funny-edison-k3a4i4
git diff --name-status a2a5ac7d "$art" -- maze-runner/
git diff --stat "$base" "$art" -- maze-runner/src/
git worktree add --detach ../OmegaHub-arte05 "$art"
cd ../OmegaHub-arte05/maze-runner
git rev-parse HEAD
git status --short
```

Si Claude avanzó, conservar esta copia como referencia y abrir otra rama de integración desde su nueva punta. Examinar los cambios de ambos lados en cada módulo compartido. Integrar el árbol de arte incluyendo las dependencias de 04 sin sustituir archivos funcionales completos. Resolver en particular el arranque, las mallas del actor, el render, el rol del piloto de 04, los diseñadores de equipo y el worker. Regenerar el archivo único después de combinar. Dar al resultado otro SHA y repetir validación. Evitar push forzado, cambios sobre la rama de Claude y publicación de APK desde los checkpoints de arte. Usar [skip ci] en checkpoints.

- Integrado en el juego. src/actor3d, retratos, memoriaDelArea, props3d, biome3d, wallflora3d y render3d. Cuatro retratos por distancia, trama de prendas, mercado agrupado y vegetación filtrada. src/hitos, vestigios3d y galerias3d distribuyen frentes de S1 a S8. En src/galerias y parkour3d las nuevas terrazas se conectan con las colisiones existentes.
- Partidas individuales nuevas. src/game, world y expansion controlan y guardan wx.art053. Respetar su ausencia en partidas anteriores y excluir expedición y cooperativo. Revisar src/data/species, habitats, population, faunaOrganica y beast3d. Se suman zorro, lince y oso en Ruinas Exteriores a las tres adaptaciones del lote 2. Activación condicionada a la marca. Mantener el orden de escenarios, colisiones y apariciones. No mezclar versiones de clientes.
- Pendientes y aislados. art05/encuentros.js contiene las reservas de los 12 alfas y cuatro guardianes. Corresponde a Claude validar controlador, mayor radio de giro, punto débil, progresión, guardado y recompensa única. No activar ni importar esos estudios en el controlador normal. No condicionar la publicación de mejoras aprobadas a la terminación de los guardianes.
- Si se aplaza la aprobación de las nuevas altas, preparar otra rama de integración desde el ejecutable. En src/game.js limitar la activación de art053 a la reanudación individual con wx.art053 explícitamente true. Así no se añaden animales ni terrazas a otras partidas nuevas y se conservan las partidas ya creadas con marca. Regenerar el único, cambiar VERSION y revalidar el nuevo SHA. No eliminar datos ni utilizar un checkpoint intermedio con HTML desactualizado.
- Juego normal heredado del primer lote. src/actor3d.js, retratos.js, gear3d.js y models/mara05.glb para Mara. src/designs/ con cambios en arsenal, focos, mareas, cascos y petos para cinco piezas de mano, casco y peto. src/beast3d.js para arana. src/parkour3d.js, props3d.js y ramaje.js para troncos y copas. src/main.js, render3d.js y diagnostico05.js permiten medir con parámetro.
- Taller. arte.html, art04/ y art05/ contienen los seis estudios de fauna y guardianes, ocho recorridos, tocados, trajes, retratos y contrato. No añadirlos a tablas de botín, IA o progresión sin integración adicional. Consultar art05/contratos.js. El piloto arte04=1 sigue siendo opcional.
- Soporte. sw.js, MazeRunner.html, tools/art04/, tools/art05/, tools/test-singlefile.mjs y docs/codex/arte-05/lote3/. La lista exhaustiva sale del diff anterior.

## 2 · Pruebas en copia desechable

Sitio estático con Three.js r169 local, sin instalación ni compilación en Vercel. Blender y FFmpeg sólo se precisan para autoría y vídeo. Node 24, Python 3 y Chromium 156 se usaron en Linux. Instalar paquetes de prueba sólo si faltan. Los bancos reescriben evidencias locales y deben quedar fuera del despliegue. Publicar desde el SHA limpio de GitHub.

```bash
npm install --prefix . --no-save --package-lock=false playwright-core@1.64.1 puppeteer-core@24.43.1 sharp@0.35.6
export CHROME=/usr/bin/chromium
node tools/test-world.mjs
node tools/test-sectors.mjs
node tools/test-nav.mjs
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma raíz web, iniciar las copias de referencia. Los archivos históricos se extraen sólo de maze-runner/.

```bash
srv=$(mktemp -d)
mkdir "$srv/old" "$srv/lote2"
git archive a2a5ac7d0c8d7ef7d769d0b8060761343ab2c5b4 . | tar -xf - -C "$srv/lote2"
git archive e3de2d89e2e5629116b30007e84236c3d35e3b1e . | tar -xf - -C "$srv/old"
ln -s "$PWD" "$srv/new"
python3 -m http.server 8053 --directory "$srv/lote2" --bind 127.0.0.1 &
mkdir "$srv/compat"
ln -s "$srv/lote2" "$srv/compat/old"
ln -s "$PWD" "$srv/compat/new"
python3 -m http.server 34853 --directory "$srv/compat" --bind 127.0.0.1 &
python3 -m http.server 8020 --directory "$srv" --bind 127.0.0.1
```

En una tercera terminal de la misma raíz web.

```bash
export CHROME=/usr/bin/chromium
# Los bancos heredados fijan Chrome. Generar adaptaciones locales sólo para pruebas.
mkdir -p _tmp
for t in combate oldsave grips coop-slots
do
  sed -E "s|/usr/bin/google-chrome|$CHROME|g; s/localhost/127.0.0.1/g; /await page.goto/i page.setDefaultNavigationTimeout(180000);
 s/timeout: [0-9]+/timeout: 180000/g" "tools/test-$t.mjs" > "tools/.local-$t.mjs"
done
node tools/.local-combate.mjs
node tools/.local-oldsave.mjs http://127.0.0.1:8020
node tools/.local-oldsave.mjs http://127.0.0.1:34853
node tools/.local-grips.mjs
node tools/.local-coop-slots.mjs
node tools/test-species.mjs
node tools/art05/pasos.mjs
node tools/art05/deformacion.mjs
node tools/art05/reservas.mjs
sh tools/art05/gestos.sh
sh tools/art05/camara053.sh
sh tools/art05/oclusion053.sh 8
node tools/art05/puntos.mjs
git show 4525b0300d380f71167f96d645e8381c13ec386c:maze-runner/docs/codex/arte-05/lote3/ruta.json | cmp - docs/codex/arte-05/lote3/ruta.json
node tools/art05/territorio.mjs --antes
node tools/art05/territorio.mjs --juego
sed -n '4p' tools/art05/umbrales.sh | LOTE=3 sh
sha256sum MazeRunner.html
SINGLE_HTTP=1 node tools/test-singlefile.mjs
```

El ejecutable ya incluye MazeRunner.html con 176 módulos y 359 recursos. Para regenerarlo en una integración ejecutar `node tools/build-single.mjs` y repetir la prueba. En un navegador que permita file:// repetir sin SINGLE_HTTP. El taller requiere HTTP. gestos.sh detiene el dibujo sólo para el tramo de eventos de mapa. Repetir con dibujo activo en equipo acelerado y teléfono. Los ensayos de captura colocan el personaje en coordenadas controladas. Verificar los resultados de la rama en [pruebas](docs/codex/arte-05/lote3/pruebas.txt).

En Linux con Chromium 156 y SwiftShader pasaron mundo, rutas, ocho semillas, 30 ascensos, 18 pasos bajos, intercambio de golpes con el oso, dos reanudaciones entre versiones, 37 pruebas de combate, 41 de especies, 34 de agarres, 47 de movimiento y mapa, 26 de cámara, 8 vistas de oclusión, 7 de ranura y el único por HTTP. Se ejecutaron por etapas con tiempos de espera extendidos. Los bancos de cámara y oclusión omiten rasterizar durante la preparación. El único no hizo solicitudes locales adicionales. Ver [registro](docs/codex/arte-05/lote3/pruebas.txt).

Fogata de control a 1200 × 720, 358 → 257 llamadas y 229.845 → 141.524 triángulos. La suma de las doce vistas cae un 15,1 % y un 21,2 % respectivamente. Hay incrementos locales en S1 y S6 de triángulos. Archivo único de 39.871.663 a 34.158.073 bytes. Picos de RAM, rendimiento en GPU móvil y una partida cooperativa con dos dispositivos siguen pendientes. No autorizar un cambio de balance sin validar las tres especies en las cuatro dificultades.

## 3 · Publicación de validación

Guardar antes el ID y URL del último despliegue de producción confirmado y su SHA. Confirmar que el proyecto y plan admiten la Preview sin coste, la raíz efectiva maze-runner/ y los controles de acceso del propietario. En la creación de despliegue Git de Vercel seleccionar Preview del repositorio, rama y gitSource.sha indicado en la tabla. Sin alias de producción. Si el proyecto sólo permite elegir una rama, crear una referencia de validación al SHA exacto y comprobar el SHA resuelto antes de publicar. Esperar READY y comprobar desde móvil. Mantener fuera tools/ y node_modules/ como en .vercelignore. Si el acceso está protegido usar la sesión autorizada de prueba.

```bash
set -eo pipefail
preview=https://URL-DEVUELTA-POR-VERCEL
for path in index.html arte.html src/actor3d.js src/retratos.js src/designs/focos.js src/diagnostico05.js src/faunaOrganica.js src/galerias.js src/galerias3d.js src/memoriaDelArea.js models/{mara,brann,teo,silas,lobo,jabali,caiman}05.glb textures/humus{,_nor}.webp art05/{nhal,ossia,urd,veyra}-{m,h}.glb art05/colosos.js art05/contratos.js art05/lince-m.glb art04/orm.webp sw.js
do
  curl -fsSL "$preview/$path" | cmp - "$path"
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c1-arte05-3b'
```

- Abrir /index.html sin parámetros. Comprobar partida nueva y reanudada, Mara, inventario, guardia, equipo y combate. No debe pedir art04/ ni art05/. Validar las cuatro dificultades, clases, mapa, persistencia y una sesión cooperativa real. Separar los datos de prueba de las partidas del propietario.
- Con semilla 4242 verificar los cuatro retratos a 5, 6 y 8 m y la fauna a 11, 13, 16 y 36 m, los caminos, puestos y chozas. En S1 pasar por (146,21) y (209,105). En S2 comprobar (277,69). Verificar el paso, la noche, reanudación, cámara y cruce de puertas desde ambos lados. En la expansión comprobar lobo, jabalí, caimán, zorro, lince y oso durante aviso, combate y muerte. Si falla una descarga, verificar la malla de reserva.
- Repetir [la ruta](docs/codex/arte-05/lote3/ruta.json) y probar también bordes y laterales en los cambios de día. Comprobar que una partida previa no recibe las tres altas, que una nueva las guarda con su ID y que el equipo de cada clase, fabricación y mapa siguen operativos. Usar ranuras de prueba separadas y exportar el guardado antes de un cambio de versión.
- Ensayar /arte.html?id=a04.guardian.01&q=0 hasta .04 en las dos calidades y sus respectivas cámaras. Ensayar /arte.html?id=a04.salvaje.01&q=0 y /arte.html?id=a04.bioma.01&q=0 en ambas orientaciones. Cambiar calidad, girar y recorrer los ocho módulos. Probar /arte.html?id=a04.bioma.01&q=0&calibrar04 como referencia técnica.
- En /index.html?diagnostico05=1 iniciar semilla manual 4242. Por cada perfil, recargar y jugar 600 segundos activos. Alternar dos minutos en el Área, tres de recorrido y parkour, tres de combate y dos de regreso. Pulsar «600 s · JSON». Guardar modelo de teléfono, navegador, perfil, temperatura percibida y JSON. Repetir con el mismo dispositivo en la base funcional por un trazado equiparable usando el mismo medidor en una copia de ensayo. Revisar p50, p95, p99, media y mediana de FPS, pérdidas, picos, consumo y calentamiento. Las muestras sintéticas del banco no acreditan 30 FPS sostenidos.
- En una instalación de ensayo sobre el mismo origen, actualizar el worker, reabrir y revisar en Application que sólo quede la caché esperada. Comprobar red primero, recarga, ausencia de 404 y reapertura de lo ya visitado sin red. No asumir precarga de cada GLB. En futuras integraciones cambiar VERSION a una etiqueta inédita.

## 4 · Promoción y reversión

Mientras falten revisión artística de los problemas del informe, validación física o regresión funcional, mantener el lote en Preview. Cuando se apruebe, promover en el proyecto autorizado el despliegue validado por su ID y SHA. Si cambia el código, la configuración o el entorno de ejecución, validar de nuevo. Repetir verificación de archivos, worker, reanudación, cámara y combate en el dominio final. Registrar SHA, fecha y despliegue.

En caso de fallo detener la promoción o devolver el alias de producción al despliegue previo confirmado mediante Rollback. Verificar el worker recuperado y reabrir la PWA con red. Si quedan cachés mixtas, desplegar una corrección desde el código previo con una VERSION inédita. Conservar almacenamiento local, IndexedDB y partidas. No borrar datos para resolver un fallo de caché. Corregir en otra rama y repetir el circuito.

La vuelta de partidas nuevas con wx.art053 a una versión anterior no está validada. Mantener las copias previas a la prueba. Si existen guardados con los nuevos ID, aislarlos y recuperar con un ejecutable que conozca la marca antes de sobrescribir o volver a guardar. No utilizar una partida real para ensayar el retroceso.
