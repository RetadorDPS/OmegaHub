# Arte 07 · Integración del primer lote de juego

**Claude Code valida en Preview y decide la promoción.** Este lote está en GitHub. Codex no cambió producción ni la rama de ingeniería.

| Referencia | Valor |
|---|---|
| Rama artística | `codex/arte-07` |
| Ejecutable, web y modelos | [afcc4c553f21e2c319c5ad6dd4ba06d53f7f38de](https://github.com/RetadorDPS/OmegaHub/commit/afcc4c553f21e2c319c5ad6dd4ba06d53f7f38de) |
| Base artística | [6e31d995a797c1b50e0f92bef13a8eacce95f55a](https://github.com/RetadorDPS/OmegaHub/blob/6e31d995a797c1b50e0f92bef13a8eacce95f55a/maze-runner/DESPLEGAR_CON_CLAUDE.md), ejecutable 80c6503 |
| Ingeniería incluida | `9b60b5bff43a615f3dd3a8a1edcb99a5b8c1ecba` de `claude/funny-edison-k3a4i4`, f7c5 |
| Worker y autónomo | `maze-runner-f7c5-arte07-1b` · 34 966 254 B · SHA-256 `0aa99ccf7f68dc1dd67e9372b554408cc2a0680db2477433f627b40027217921` |
| Documentación de la punta | [Resultados y costes](docs/codex/arte-07/README.md) · [Archivos del ejecutable](docs/codex/arte-07/archivos.txt) · [Imágenes](docs/codex/arte-07/PARA_CHATGPT.md) · [Coordinación](docs/codex/COORDINACION.md) |

## Alcance para validar

En el juego se activan el retrato y la sarga del viajero local, ajustes en los cuatro comerciantes, seis especies, cambios de acabado y agrupación en el catálogo, cinco arcos flexibles y ocho cubiertas de recintos. La escena con equipo de Brann baja de 368 a 291 llamadas y de 106 373 a 105 169 triángulos. [Tiempos de las escenas completas y limitaciones](docs/codex/arte-07/README.md#mediciones). El autónomo aumenta 179 918 bytes respecto a 80c6503. No se ha certificado fluidez ni temperatura en teléfono.

Preservar `layout054`. Una partida individual nueva ve los recintos. Las continuaciones conservan la opción de su guardado. No forzar `courts` para cooperativo o ranuras antiguas. No cambiar economía, semilla, perfiles, suministros ni botín. **Mantener los guardianes fuera del generador** hasta probar arena, IA, sonido y progresión según el [contrato](docs/codex/arte-07/README.md#guardianes). La web puede consumir el adaptador bajo demanda. El autónomo no incluye las reservas opcionales de art05.

## Validación reproducible

Desde la raíz, usar un árbol separado. El commit ejecutable es autosuficiente. Los informes finales, inventario de licencias y resultados están en el commit documental posterior.

```bash
git fetch origin refs/heads/codex/arte-07:refs/remotes/origin/codex/arte-07
git fetch origin refs/heads/claude/funny-edison-k3a4i4:refs/remotes/origin/claude/funny-edison-k3a4i4
art=afcc4c553f21e2c319c5ad6dd4ba06d53f7f38de
base=6e31d995a797c1b50e0f92bef13a8eacce95f55a
git merge-base --is-ancestor "$base" "$art"
git diff --stat "$base" "$art" -- maze-runner
git worktree add --detach ../omega-validar-07 "$art"
git worktree add --detach ../omega-comparar-06 "$base"
cd ../omega-validar-07/maze-runner
sha256sum MazeRunner.html
```

El juego web es estático. Incluye Three.js r169 y Meshopt. No necesita Blender, servicios nuevos ni compilación del servidor. Para QA se usaron Node 24.22.3, Chromium, playwright-core 1.64.1 y puppeteer-core 24.43.1. Si faltan los paquetes de prueba instalarlos localmente con `npm install --no-save --package-lock=false playwright-core@1.64.1 puppeteer-core@24.43.1`. Ejecutar dentro de maze-runner.

```bash
export CHROME=/usr/bin/chromium
export OUT07="$(mktemp -d)/" PORT07=8706
node tools/test-world.mjs
node tools/test-sectors.mjs 4242 42
SALIDA_DEFORMACION="${OUT07}rig.json" node tools/art05/deformacion.mjs
GUARDIA07="${OUT07}guardianes.json" node tools/art07/guardia.mjs
BASE07=6e31d99 PRESUPUESTO06="${OUT07}presupuesto.json" node tools/art06/tercera/control.mjs
python3 -m http.server 8010 --bind 127.0.0.1 &
python3 -m http.server 8706 --bind 127.0.0.1 --directory ../../omega-comparar-06/maze-runner &
node tools/test-grips.mjs
bash tools/art06/tercera/fisica.sh
RESIDENCIA07="${OUT07}recintos.json" node tools/art05/residencia054.mjs
node tools/art07/prueba.mjs
node tools/art07/campo.mjs
mkdir -p "${OUT07}unico" "${OUT07}juego"
OUT07="${OUT07}unico/" node tools/art07/campo.mjs --archivo equipo equipo-abierto
cp docs/codex/arte-05/lote3/ruta.json "${OUT07}juego/"
OUT053="${OUT07}juego/" node tools/art05/territorio.mjs --juego s1
node tools/art05/tramo054.mjs --antes --fijo
node tools/art05/tramo054.mjs --fijo
```

## Fusión y publicación

1. Crear una rama de integración desde la **punta actual** de Claude. Si Arte 06 aún no entró, esta rama ya incluye su entrega 3. Revisar `git log --left-right --cherry-pick --oneline origin/claude/funny-edison-k3a4i4...origin/codex/arte-07`. Usar `git merge --no-ff --no-commit origin/codex/arte-07`. Si la historia se ha integrado mediante squash, comparar contra `6e31d99` y aplicar sólo los cambios artísticos ausentes. No sustituir archivos completos a ciegas.
2. Conservar la lógica funcional posterior y las llamadas a `buildActor`, `gaze07` y `Courts054`. Revisar `gear3d`, `weaponmodels`, las máscaras de retrato y `sw.js`. Si cambia el candidato, rotar la clave del worker, ejecutar `node tools/build-single.mjs` en lugar de resolver manualmente el HTML y repetir las pruebas. Actualizar licencias con `node tools/build-licenses.mjs` desde la copia completa del repositorio. Registrar SHA, huella y URL resultantes. Usar `[skip ci]` para evitar distribuir APK durante la validación. Si la fusión no es segura, abortarla en esa rama de integración.
3. Guardar identificador, URL, SHA y caché del despliegue actual. Comprobar Root Directory `maze-runner` en el proyecto vinculado `maze-runner-laberinto`. Crear Preview de la revisión elegida mediante `vercel deploy` desde la raíz vinculada, sin `--prod`. Validar desde la carpeta web.

```bash
preview=https://URL-DE-LA-PREVIEW
for path in sw.js src/{render3d,retratos,bovedas07}.js src/designs/{buril07,flex07,troquel07}.js models/{viajero07,*05}.glb textures/{sarga07,buril07}.webp; do
  curl -fsSL "$preview/$path" | cmp - "$path" || exit 1
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c5-arte07-1b'
```

4. Ajustar la clave anterior si se rotó al fusionar. Probar actualización desde la PWA de producción y un perfil limpio. Reabrir dos veces y verificar worker activo y eliminación de caché antigua. No borrar partidas. Comprobar clases, cuatro dificultades, cooperativo, mapa táctil con joystick presionado, guardar y continuar, mochila, desgaste, cambios de casco, combate, Caja y regreso al menú. Repetir `tools/test-parkour.mjs` y `tools/test-adapt-memoria.mjs` con render continuo y GPU. La ejecución aislada de física no cubre los problemas de temporización registrados en Arte 06.
5. En `/index.html?diagnostico05=1` medir 600 segundos por perfil según [ESTANDAR](docs/codex/arte-06/ESTANDAR.md). Comparar frente a la versión vigente. Si hay regresiones importantes o pérdida de contexto, detener la promoción y remitir mediciones. Con validación favorable Claude puede promover el mismo despliegue verificado desde Vercel o con `vercel promote "$preview"`. Repetir comprobaciones en el dominio.
6. Si falla producción, restaurar la revisión registrada mediante Rollback. Verificar el worker en una instalación existente. Si hace falta revertir la fusión, hacerlo en rama nueva, rotar versión del worker y regenerar el autónomo. Conservar el almacenamiento de usuario.
