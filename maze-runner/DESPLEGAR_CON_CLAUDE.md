# Arte 06 · entrega 2 · la Caja del Área

**Candidato a Preview.** Codex entrega contenido y pruebas. Claude valida la integración funcional, mide en teléfono y publica. No hay despliegue de Arte 06 todavía.

| Dato | Valor |
|---|---|
| Rama independiente | `codex/arte-06` |
| [Ejecutable](https://github.com/RetadorDPS/OmegaHub/commit/4f284338022cd0000847538c2ba09385f9040523) | `4f284338022cd0000847538c2ba09385f9040523` |
| Base funcional | `2b3c152092eefa610d462ef5f0aaf0703e9ed885` de `claude/funny-edison-k3a4i4`, v25.1, incluye Arte 05 e Irión |
| Web | `maze-runner/` de RetadorDPS/OmegaHub, estática, Three.js r169 local |
| Caché | `maze-runner-f7c3-arte06-caja` |
| SHA-256 del archivo autónomo | `d911fd3603069f8bc633d382548c0415d12a22c29b35c9fd9e94573bc59e108a` |

Las evidencias y la guía están en el commit documental posterior. [Informe](docs/codex/arte-06/INFORME.md) · [Comparaciones](docs/codex/arte-06/PARA_CHATGPT.md) · [Archivos](docs/codex/arte-06/archivos.txt) · [Coordinación](docs/codex/arte-05/INTEGRACION_CLAUDE.md) · [Guía anterior](https://github.com/RetadorDPS/OmegaHub/blob/2b3c152/maze-runner/DESPLEGAR_CON_CLAUDE.md)

## Diferencias desde la entrega 1

Partir de `63320dc` si los oficios ya están incorporados. Aplicar `e69e070` y después `4f28433`. [Lista incremental](docs/codex/arte-06/caja/archivos.txt) · [Pruebas, costes y contrato](docs/codex/arte-06/caja/README.md) · [Estándar de autoría](docs/codex/arte-06/ESTANDAR.md).

- En partida individual ordinaria se mantiene la reposición original. Se añade una unidad personal por día jugable. La selección inicial propuesta admite ración y batería. Al descubrir un sector también admite botiquín. Claude debe validar el equilibrio en las cuatro dificultades antes de promover. Si cambia la tabla, modificar sólo `dispatch` y mantener la entrega ya generada. No conectar un segundo generador, vendedor ni guardado.
- El manifiesto de `Camp` y el inventario se escriben en la misma ranura. La partida anterior sin manifiesto espera a la próxima entrega. Cooperativo, ensayo y expedición siguen sin concesión personal. No cambiar el formato de las ranuras. Conservar `lastSupplyDay` y la marca `taken` también en la integración con los puntos de control.
- Probar semilla 4242, partida nueva, clase guerrero, esperar 30 s de día fuera de la introducción y tres segundos de elevación. Despejar la mitad norte de la plataforma, mirar desde el sur, pulsar ⚡, reanudar y verificar una sola ración. Repetir con bolsillos llenos, sin espacio local, al anochecer y en subsuelo. Comprobar el torno y el retorno del inventario con la PWA desconectada tras una primera visita. Escuchar motor, topes y recogida con sonido activo. La automatización WebGL usa sonido desactivado.
- La visita ocasional a la Caja reutiliza la rutina del campamento. Activar el porte comercial únicamente al confirmar la ruta funcional. El adaptador visual de transporte no toca el inventario. La validación en teléfono y de la rutina sigue pendiente.

## Copia exacta y pruebas

Desde la raíz del repositorio, usar un directorio libre. No se requieren Blender, FFmpeg, npm ni reconstrucción de modelos para publicar.

```bash
git fetch origin codex/arte-06
sha=4f284338022cd0000847538c2ba09385f9040523
git merge-base --is-ancestor "$sha" FETCH_HEAD
git worktree add --detach ../revision-arte06 "$sha"
cd ../revision-arte06/maze-runner
echo 'd911fd3603069f8bc633d382548c0415d12a22c29b35c9fd9e94573bc59e108a  MazeRunner.html' | sha256sum -c -
node tools/test-world.mjs
node tools/test-sectors.mjs 4242 42
node tools/art06/oficios.mjs
node tools/art06/entregas.mjs
node tools/art06/coste-caja.mjs
node tools/art06/suelo.mjs
SALIDA_DEFORMACION=/tmp/rig06.json node tools/art05/deformacion.mjs
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma carpeta. Se usaron Node 24, Playwright Core 1.64.1 y Chromium. Instalar la dependencia de pruebas sólo si falta. Ejecutar en la copia de revisión, pues el ensayo de portada escribe una captura.

```bash
npm install --no-save --package-lock=false playwright-core@1.64.1
export CHROME=/usr/bin/chromium
node tools/art06/portada.mjs
OUT06=/tmp/caja-web/ node tools/art06/caja.mjs
OUT06=/tmp/caja-archivo/ node tools/art06/caja.mjs --archivo retirada
OUT06=/tmp/web06/ node tools/art06/partida.mjs
OUT06=/tmp/unico06/ node tools/art06/partida.mjs --archivo brann-interior
```

## Integración E3

1. Si ingeniería avanzó, crear otra rama desde su último SHA. Integrar los cambios fuente de `0a5026a`, `8869aed`, `ecae6ad`, `18e88d0`, `a3318a2`, `e69e070` y `4f28433` en ese orden. No forzar la sustitución de `src/game.js`, `src/render3d.js`, `src/props3d.js`, `src/wallshade.js` ni `sw.js`. Si ya hay cabañas E3, elegir un solo propietario del mobiliario y conservar el esquema de colisión y las rutinas de Claude.
2. En la copia fusionada generar `node tools/build-single.mjs` desde las fuentes combinadas. No resolver conflictos del HTML generado eligiendo una versión anterior. Si cambia la versión del worker, asignar otra clave nueva. Repetir las pruebas y anotar el SHA resultante. Usar `[skip ci]` en los commits de pruebas para evitar la publicación automática de APK.
3. En web, el menú reproduce `video/umbral06.mp4` con cartel de respaldo. El autónomo usa sólo el cartel. `?rodaje=1` reserva la ruta antigua para el test histórico de cámara. No usarlo para usuarios.
4. En partida, consumir `oficios(world.decor.huts)` de `src/oficios06.js` para resolver puestos. No reutilizar coordenadas de la semilla 4242. Los cuatro vendedores mantienen sus tiendas y asientos originales. Faltan rutas, horarios y comprobación dinámica de ocupantes. Los guardianes sólo tienen contrato visual y referencias sonoras. No activar IA, recompensas de guardianes ni progresión territorial con esta entrega.

## Preview y producción

Desde la raíz de la copia exacta del repositorio vinculada al proyecto gratuito `maze-runner-laberinto`, confirmar Root Directory `maze-runner`, registrar ID/URL/SHA de producción y crear una Preview del SHA mediante Vercel o `vercel deploy` sin promoción. En la carpeta web contrastar con la URL obtenida.

```bash
preview=https://URL-DE-LA-PREVIEW
for path in index.html sw.js src/portada06.js src/oficios06.js src/torno06.js src/suministros06.js src/camp.js src/game.js models/oficios/torno.glb models/oficios/fardo.glb textures/curtido06.webp models/oficios/mara.glb models/oficios/brann.glb textures/tejido06.webp video/umbral06.mp4 MazeRunner.html; do
  curl -fsSL "$preview/$path" | cmp - "$path" || exit 1
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c3-arte06-caja'
```

- Probar instalación limpia y PWA sobre v25.1. Actualizar registro, cerrar pestañas, reabrir dos veces, revisar caché activa y retirada de la anterior. Comprobar reproducción en línea, movimiento reducido, vídeo bloqueado, regreso al menú y ausencia de solicitudes parciales de vídeo al worker.
- Continuar una ranura anterior y probar partida nueva, puertas, apuntado, inventario, mapa, parkour, noche, Irión, cooperativo y clases. Comprobar huecos, esquinas y que el equipo de cada comerciante no obstaculice la interacción.
- Medir en el teléfono del propietario con `/index.html?diagnostico05=1` durante 600 s activos por calidad. Repetir la misma ruta pasando por fogata, talleres, entrada norte y combate. Descargar JSON con el botón superior. Comparar percentiles, pausas, pérdidas del contexto y temperatura frente a v25.1. Revisar específicamente la lonja y Teo. No certificar fluidez a partir de SwiftShader.
- Tras validar, promover esa misma Preview en Vercel. Si E3 necesita más trabajo, aislar primero el cambio de portada `0a5026a` sobre la base compatible y regenerar autónomo y caché en la rama de integración. Validar ese subconjunto por separado.
- Si hay regresión, restaurar el despliegue registrado con Rollback de Vercel. Revisar de nuevo la PWA en línea. En Git, revertir el commit de integración en una rama nueva, regenerar el autónomo y rotar la clave de caché. No borrar datos locales. Este lote no introduce campos de guardado.
