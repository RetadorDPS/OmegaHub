# Claude Code · Arte 05 · lote 4

**Candidato para Preview aislada.** Claude Code integra, valida y publica. No se ha desplegado este lote. [Informe](docs/codex/arte-05/lote4/INFORME.md) · [Fotos y datos](docs/codex/arte-05/lote4/PARA_CHATGPT.md) · [Guía histórica del lote 3](https://github.com/RetadorDPS/OmegaHub/blob/14f3bdcd4fcc5d93542fd0d10164de668866a957/maze-runner/DESPLEGAR_CON_CLAUDE.md).

| Referencia | Valor |
|---|---|
| Rama | `codex/arte-05-lote-4` |
| **Ejecutable completo** | `c36dd4f2e23b6fc94db25d5cf92776dd2860b928` |
| Evidencias | `db67fb579a818222d99ce13f7142f28e3615e241` |
| Base de ejecución solicitada | `47fbfe11d87f9b508a6b430bf68e81788944d32c` |
| Rama funcional observada | `claude/funny-edison-k3a4i4` · `e3de2d89e2e5629116b30007e84236c3d35e3b1e` |
| Raíz web | `maze-runner/` de RetadorDPS/OmegaHub |
| Worker | `maze-runner-f7c1-arte05-4` |
| SHA-256 de MazeRunner.html | `10f8a7dbe695feddc966964575dc532094c20f4ccfe990b84aed06a56f810876` |
| Archivo único | 34.184.237 bytes · 180 módulos · 359 recursos |

El commit de evidencias y el de esta guía son posteriores al ejecutable. Usar el ejecutable para la Preview exacta. La rama del lote 3 se mantiene disponible. Todos los commits de este lote llevan [skip ci] para evitar la publicación de APK.

## Recuperar sin tocar el trabajo en curso

Desde la raíz del repositorio con una carpeta de destino disponible.

```bash
set -eo pipefail
git fetch origin codex/arte-05-lote-4 claude/funny-edison-k3a4i4
art=c36dd4f2e23b6fc94db25d5cf92776dd2860b928
prev=47fbfe11d87f9b508a6b430bf68e81788944d32c
git merge-base --is-ancestor "$art" origin/codex/arte-05-lote-4
git merge-base --is-ancestor "$prev" "$art"
git rev-parse origin/claude/funny-edison-k3a4i4
git diff --name-status "$prev" "$art" -- maze-runner/
git worktree add --detach ../OmegaHub-L4 "$art"
cd ../OmegaHub-L4/maze-runner
git status --short
echo '10f8a7dbe695feddc966964575dc532094c20f4ccfe990b84aed06a56f810876  MazeRunner.html' | sha256sum -c -
```

Si Claude avanzó, mantener este worktree como referencia. En otra copia crear una rama de integración desde la nueva punta. Comprobar el ancestro común, y si ya está el lote 3 aplicar sólo el delta de ejecución posterior a 47fbfe11. Resolver manualmente cualquier cambio compartido en generación, navegación, guardados, mando, equipo o cámara. Si se incorporó el lote 3 por squash, comprobar primero la equivalencia del árbol. No sobrescribir archivos funcionales con los del worktree. Regenerar el único y volver a medir con el nuevo SHA.

## Qué se entrega

- src/recintos.js, world.js, game.js, expansion.js y ai/nav.js añaden el contrato `wx.courts=1` sólo a partidas individuales nuevas elegibles y sus reanudaciones. En una ranura previa se mantiene el trazado original. No añadir la marca a mano. Los ocho sectores, puertas, spawns, economía y reglas de progreso conservan sus identificadores.
- src/obra3d.js, estratos3d.js, lecho3d.js, galerias3d.js, render3d.js y stream3d.js producen arquitectura y liberan recursos. src/parkour.js, player.js y moveset.js distinguen el techo inferior del suelo superior.
- src/actor3d.js, retratos.js, beast3d.js, faunaOrganica.js, gear3d.js y designs/petos.js actualizan animación y aspecto. Conservan inventario y reglas nativas. El juego identifica los tres petos mediante peto_explorador, peto_hueso y peto_guerrero.
- art04/forja.js, art04/mundos.js y art05/ contienen ensayos de guardianes, cámaras, alacrán y focos del catálogo. No hay nuevas altas funcionales. Antes de usarlos leer [reservas](docs/codex/arte-05/lote4/reservas.json) y art05/encuentros.js. Revisar la envolvente de Ossia y la altura de Veyra. Nunca activar por mera presencia del GLB.
- sw.js y MazeRunner.html se han actualizado. tools/art05/ y tools/test-singlefile.mjs sirven para reproducir los controles.

## Validación local

Three.js r169 y módulos locales, web estática. Sin instalación o compilación de producción. No hace falta Blender para publicar. Para pruebas usar Node 24, Python 3 y Chromium. Desde el worktree de validación, no desde el directorio que se enviará a Vercel si se instalan dependencias temporales.

```bash
npm install --prefix . --no-save --package-lock=false playwright-core@1.64.1 puppeteer-core@24.43.1 sharp@0.35.6
export CHROME=/usr/bin/chromium
mkdir -p docs/codex/arte-05/lote4
node tools/test-world.mjs
node tools/test-nav.mjs
node tools/test-sectors.mjs
node tools/art05/topologia.mjs
node tools/art05/pasos.mjs
node tools/art05/deformacion.mjs
node tools/art05/reservas.mjs
node tools/build-single.mjs
git diff --exit-code -- MazeRunner.html
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma raíz web. Los controles que toman fotos escriben resultados en la copia de prueba.

```bash
export CHROME=/usr/bin/chromium
node tools/art05/residencia054.mjs
node tools/art05/inventario054.mjs
node tools/art05/cuencas.mjs --andar
OUT054=/tmp/l4archivo/ node tools/art05/cuencas.mjs --archivo --andar solo
SINGLE_TIMEOUT=480000 SINGLE_HTTP=1 node tools/test-singlefile.mjs
node tools/art05/tramo054.mjs
sh tools/art05/umbrales.sh
```

Para los pares y la carga cruzada, servir una copia de la versión anterior en 8454 y ambas bajo el mismo origen en 8020. La prueba original de guardados usa Google Chrome. En Linux sustituir la ruta por la de Chromium si es preciso. Para la ejecución aquí se amplió la espera de navegación a 540 s y la de estado a 360 s en una copia de la prueba.

```bash
srv=$(mktemp -d)
mkdir "$srv/old"
git archive 47fbfe11d87f9b508a6b430bf68e81788944d32c . | tar -xf - -C "$srv/old"
ln -s "$PWD" "$srv/new"
python3 -m http.server 8454 --bind 127.0.0.1 --directory "$srv/old" &
http_old=$!
python3 -m http.server 8020 --bind 127.0.0.1 --directory "$srv" &
http_pair=$!
trap 'kill "$http_old" "$http_pair"' EXIT
node tools/art05/cuencas.mjs --antes
node tools/art05/tramo054.mjs --antes
node tools/test-oldsave.mjs http://127.0.0.1:8020
```

[Resultados durante el lote](docs/codex/arte-05/lote4/pruebas.txt). Pasaron mundo, rutas, sectores, ocho semillas antes y después de la noche, guardado entre versiones, pruebas de movimiento, geometría, liberación y archivo único. Se repitieron esperas agotadas de Chromium con más margen. Regeneración del paquete final idéntica por SHA-256. En el giro de S1, 157 → 175 llamadas y 101326 → 174910 triángulos medianos. En fogata, 288 → 275 y 160641 → 159205. SwiftShader en CPU compartida. Sin prueba de fluidez móvil.

## Publicación y vuelta atrás

1. Anotar ID y URL de producción y su SHA. Verificar el proyecto autorizado maze-runner-laberinto, el plan gratuito y Root Directory maze-runner. Desde la raíz de la copia limpia asociada lanzar Preview con Vercel CLI mediante `vercel deploy` sin opción de producción, o crear el despliegue del SHA exacto desde el panel. Si hay exclusión por [skip ci], usar el flujo manual. No cambiar el proyecto de producción para saltar esa exclusión.
2. En la copia local de la raíz web contrastar los bytes con la URL devuelta. Usar la autenticación autorizada si la Preview está protegida.

```bash
preview=https://URL-DEVUELTA-POR-VERCEL
for path in index.html sw.js src/recintos.js src/obra3d.js src/faunaOrganica.js models/mara05.glb models/caiman05.glb art05/ossia-m.glb MazeRunner.html; do
  curl -fsSL "$preview/$path" | cmp - "$path"
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c1-arte05-4'
```

3. Actualizar el worker en instalación de ensayo, reabrir por red y comprobar caché activa, limpieza de versiones anteriores y segunda apertura. Revisar red y consola. Probar continuar una ranura anterior, alta nueva, reanudar encima y bajo el puente y en la cripta, noche, inventario, guardia, equipo mixto, encuentros, mapa, dificultades, clases y cooperativo. Revisar cámara y manos en escaleras, dintel y cornisa. Probar los seis animales con su IA real. Mantener los guardianes en arte.html.
4. En /index.html?diagnostico05=1 ejecutar al menos 600 s activos por dispositivo y calidad. Medir temperatura, tiempos p50 y p95, contexto WebGL y tirones al entrar y salir. Si el coste de S1, S4 o S5 resulta inaceptable, separar la activación del plano para nuevas partidas en otra rama. Mantener la lectura de la versión 1 para las que la tengan. No promover sin la validación de Claude y la aprobación del propietario. Tras ella, promover desde Vercel el mismo despliegue verificado y repetir la comprobación de SW y rutas.
5. En caso de fallo detener la promoción. Antes de un Rollback preservar una copia de los guardados. Las ranuras con wx.courts=1 pueden tener coordenadas dentro de roca en el lote anterior. No abrirlas ni regrabarlas en la versión antigua. Si ya hay usuarios en v1 preferir una revisión compatible que conserve la geometría y retire sólo el cambio defectuoso. Con ranuras antiguas o sin exposición de v1, devolver el alias al despliegue registrado, actualizar el worker y verificar la PWA con red. No borrar localStorage.
