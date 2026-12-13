# Arte 06 · entrega 3 · validación de Los Primeros

**Claude Code debe validar primero en Preview.** La entrega artística no se ha desplegado. [Guía histórica de la entrega 2](https://github.com/RetadorDPS/OmegaHub/blob/9b60b5bff43a615f3dd3a8a1edcb99a5b8c1ecba/maze-runner/DESPLEGAR_CON_CLAUDE.md).

| Referencia | Valor |
|---|---|
| Rama | `codex/arte-06` |
| Ejecutable | [80c6503c41b28823079d07d5de8220c75c97f284](https://github.com/RetadorDPS/OmegaHub/commit/80c6503c41b28823079d07d5de8220c75c97f284) |
| Base de Claude incorporada | `9b60b5bff43a615f3dd3a8a1edcb99a5b8c1ecba` de `claude/funny-edison-k3a4i4` con f7c5 publicada en ec33146 |
| Caché de validación | `maze-runner-f7c5-arte06-3b` |
| Autónomo | `MazeRunner.html` de 34 786 336 B, frente a 35 074 083 B en la base. SHA-256 `aee8ea992dea306ee290de28f65b0bd8aea177e77fc8ce0e53599173ab0b10f8` |
| Evidencias en la punta documental | [Comparaciones y rendimiento](docs/codex/arte-06/tercera/README.md) · [Diferencias con Claude](docs/codex/arte-06/tercera/archivos.txt) · [Contrato](docs/codex/COORDINACION.md) |

## Alcance

En partida se usan los cinco interiores, los ajustes de los cuatro habitantes, los seis animales con LOD, la Caja y sus pictogramas de suelo. Se conservan `camp.delivery`, `ports`, `oficios`, guardados y economía. No cambiar `src/suministros06.js` para incorporar el lote. El porte de cada comerciante queda preparado en `preparePorters` y depende de rutinas futuras. Los guardianes sólo se actualizan en los contratos de Arte 05. No replicar sus archivos dentro de models ni crear encuentros en producción.

Los interiores tienen una llamada propia y entre 4 698 y 10 080 triángulos. La fogata conserva 263 llamadas y 95 790 triángulos. La herrería reduce 5 798 y la lonja aumenta 280. La descarga de las seis especies baja un 35,5 %. No hay certificación de FPS o calentamiento en móvil.

## Integración recuperable

Desde la raíz del repositorio, usar una copia separada y limpia. Para validar exactamente los activos entregados, no hace falta reconstruir arte ni instalar Blender. La web estática usa Three.js r169 y Meshopt ya incluidos.

```bash
git fetch origin codex/arte-06 claude/funny-edison-k3a4i4
art=80c6503c41b28823079d07d5de8220c75c97f284
base=9b60b5bff43a615f3dd3a8a1edcb99a5b8c1ecba
git merge-base --is-ancestor "$base" "$art"
git diff --stat "$base" "$art" -- maze-runner
git worktree add --detach ../omega-validar-603 "$art"
cd ../omega-validar-603/maze-runner
sha256sum MazeRunner.html
```

Para integrar en ingeniería, abrir otra rama desde la punta actual de Claude y fusionar la rama artística con `git merge --no-ff --no-commit origin/codex/arte-06`. Si hay conflictos, conservar los cambios funcionales posteriores de Claude. Revisar la llamada `bakePickups(this.spriteTex)` en el constructor del renderer, la liberación de interiores y torno en `releaseLevel`, el cargador Meshopt, las versiones de caché y las rutas de models y textures. Regenerar el archivo único desde el código fusionado con `node tools/build-single.mjs`, sin elegir una versión del HTML a ciegas. Registrar la huella y el nuevo SHA si cambian y validar ese candidato. Ante incompatibilidades, cancelar la fusión en la copia de integración. Mantener el prefijo de commit `[skip ci]` para no iniciar la distribución de APK.

## Pruebas desde maze-runner

Node 24.22.3. Sólo los guiones de navegador requieren Chromium, playwright-core 1.64.1 y puppeteer-core 24.43.1. Los guiones complementarios y las capturas acompañan al commit documental posterior. Usar la punta de `codex/arte-06` para esos controles.

```bash
node tools/test-world.mjs
node tools/test-sectors.mjs 4242 42
node tools/art06/oficios.mjs
node tools/art06/entregas.mjs
node tools/art06/coste-caja.mjs
SALIDA_DEFORMACION=/tmp/rig603.json node tools/art05/deformacion.mjs
PRESUPUESTO06=/tmp/presupuesto603.json node tools/art06/tercera/control.mjs
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma carpeta, con CHROME apuntando a Chromium para las herramientas de arte. Los dos guiones de Claude esperan /usr/bin/google-chrome.

```bash
OUT06=/tmp/tomas603/ node tools/art06/partida.mjs area brann-interior mara-interior teo-interior silas-interior lonja-interior
OUT06=/tmp/torno603/ node tools/art06/caja.mjs carga retirada
OUT06=/tmp/unico603/ node tools/art06/partida.mjs --archivo silas-interior
OUT06=/tmp/detalles603/ node tools/art05/lote2.mjs mara brann silas lobo
bash tools/art06/tercera/fisica.sh
node tools/art06/tercera/adaptacion.mjs
node tools/test-parkour.mjs
node tools/test-adapt-memoria.mjs
```

Pasaron mundo, sectores, 20 montajes, cancelación, entrega persistente, deformaciones, costes, poses y 47 comprobaciones con el dibujo aislado. **Pendiente con render continuo**. En SwiftShader hubo fallos de tiempo de carga de clips y de gestos del mapa. La prueba de adaptación espontánea dio 6 de 7. Con intervalos controlados el perfil redujo y guardó la escala. Repetir los dos guiones completos con GPU y revisar [los resultados y sus limitaciones](docs/codex/arte-06/tercera/README.md#comprobaciones-y-alcance).

## Preview, promoción y reversión

1. Registrar el ID de producción actual, URL, SHA y caché. En el proyecto gratuito vinculado `maze-runner-laberinto`, confirmar Root Directory `maze-runner`. Desplegar la revisión a Preview desde Vercel o con `vercel deploy` desde la raíz vinculada. No usar `--prod`. Verificar desde la carpeta web con la URL obtenida.
2. En la Preview exacta, comparar los archivos servidos. Si se ha rotado la caché en la integración, comprobar la nueva clave.

```bash
preview=https://URL-DE-LA-PREVIEW
for path in sw.js src/render3d.js src/torno06.js src/oficios06.js src/faunaOrganica.js src/retratos.js textures/{oficios06,suministros06}.webp models/oficios/*.glb models/*05.glb; do
  curl -fsSL "$preview/$path" | cmp - "$path" || exit 1
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c5-arte06-3b'
```

3. Probar actualización desde f7c5 y PWA limpia. Cerrar pestañas, reabrir dos veces, verificar worker activo y eliminación de caché anterior sin borrar partidas. Validar las cuatro orientaciones, cambios de perfil, multijugador, las cuatro dificultades, ranuras antiguas, inventario lleno, recarga tras recoger y retorno al menú.
4. En teléfono usar `/index.html?diagnostico05=1` durante al menos 600 segundos por perfil. Conservar JSON, temperatura, mediana, percentiles y pérdidas de contexto. Comparar campamento, casas, mapa con joystick pulsado, combate y manada contra f7c5. Resolver los fallos de entrada o adaptación reproducibles y cualquier regresión antes de promover la misma Preview aprobada.
5. Ante regresión, restaurar el despliegue registrado mediante Rollback. Verificar de nuevo el worker. Revertir la fusión en una rama nueva, rotar la caché y regenerar el autónomo. No borrar el almacenamiento de usuario.
