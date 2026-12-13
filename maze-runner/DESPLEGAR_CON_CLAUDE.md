# Arte 06 · entrega 1 para Claude Code

**Candidato a Preview.** Codex entrega contenido y pruebas. Claude valida la integración funcional, mide en teléfono y publica. No hay despliegue de Arte 06 todavía.

| Dato | Valor |
|---|---|
| Rama independiente | `codex/arte-06` |
| [Ejecutable](https://github.com/RetadorDPS/OmegaHub/commit/a3318a224238dc9617e8a3a9cb55c43751636e97) | `a3318a224238dc9617e8a3a9cb55c43751636e97` |
| Base funcional | `2b3c152092eefa610d462ef5f0aaf0703e9ed885` de `claude/funny-edison-k3a4i4`, v25.1, incluye Arte 05 e Irión |
| Web | `maze-runner/` de RetadorDPS/OmegaHub, estática, Three.js r169 local |
| Caché | `maze-runner-f7c3-arte06` |
| SHA-256 del archivo autónomo | `fc96eb2c9e14c8c09169b990de08bd304f853fa27c04ed9e46473236f50d995c` |

Las evidencias y la guía están en el commit documental posterior. [Informe](docs/codex/arte-06/INFORME.md) · [Comparaciones](docs/codex/arte-06/PARA_CHATGPT.md) · [Archivos](docs/codex/arte-06/archivos.txt) · [Coordinación](docs/codex/arte-05/INTEGRACION_CLAUDE.md) · [Guía anterior](https://github.com/RetadorDPS/OmegaHub/blob/2b3c152/maze-runner/DESPLEGAR_CON_CLAUDE.md)

## Copia exacta y pruebas

Desde la raíz del repositorio, usar un directorio libre. No se requieren Blender, FFmpeg, npm ni reconstrucción de modelos para publicar.

```bash
git fetch origin codex/arte-06
sha=a3318a224238dc9617e8a3a9cb55c43751636e97
git merge-base --is-ancestor "$sha" FETCH_HEAD
git worktree add --detach ../revision-arte06 "$sha"
cd ../revision-arte06/maze-runner
echo 'fc96eb2c9e14c8c09169b990de08bd304f853fa27c04ed9e46473236f50d995c  MazeRunner.html' | sha256sum -c -
node tools/test-world.mjs
node tools/test-sectors.mjs 4242 42
node tools/art06/oficios.mjs
node tools/art06/suelo.mjs
SALIDA_DEFORMACION=/tmp/rig06.json node tools/art05/deformacion.mjs
python3 -m http.server 8010 --bind 127.0.0.1
```

En otra terminal, desde la misma carpeta. Se usaron Node 24, Playwright Core 1.64.1 y Chromium. Instalar la dependencia de pruebas sólo si falta. Ejecutar en la copia de revisión, pues el ensayo de portada escribe una captura.

```bash
npm install --no-save --package-lock=false playwright-core@1.64.1
export CHROME=/usr/bin/chromium
node tools/art06/portada.mjs
OUT06=/tmp/web06/ node tools/art06/partida.mjs
OUT06=/tmp/unico06/ node tools/art06/partida.mjs --archivo brann-interior
```

## Integración E3

1. Si ingeniería avanzó, crear otra rama desde su último SHA. Integrar los cambios fuente de `0a5026a`, `8869aed`, `ecae6ad`, `18e88d0` y `a3318a2` en ese orden. No forzar la sustitución de `src/game.js`, `src/render3d.js`, `src/props3d.js`, `src/wallshade.js` ni `sw.js`. Si ya hay cabañas E3, elegir un solo propietario del mobiliario y conservar el esquema de colisión y las rutinas de Claude.
2. En la copia fusionada generar `node tools/build-single.mjs` desde las fuentes combinadas. No resolver conflictos del HTML generado eligiendo una versión anterior. Si cambia la versión del worker, asignar otra clave nueva. Repetir las pruebas y anotar el SHA resultante. Usar `[skip ci]` en los commits de pruebas para evitar la publicación automática de APK.
3. En web, el menú reproduce `video/umbral06.mp4` con cartel de respaldo. El autónomo usa sólo el cartel. `?rodaje=1` reserva la ruta antigua para el test histórico de cámara. No usarlo para usuarios.
4. En partida, consumir `oficios(world.decor.huts)` de `src/oficios06.js` para resolver puestos. No reutilizar coordenadas de la semilla 4242. Los cuatro vendedores mantienen sus tiendas y asientos originales. Faltan rutas, horarios y comprobación dinámica de ocupantes. Los guardianes sólo tienen contrato visual y referencias sonoras. No activar IA, recompensas o progresión con esta entrega.

## Preview y producción

Desde la raíz de la copia exacta del repositorio vinculada al proyecto gratuito `maze-runner-laberinto`, confirmar Root Directory `maze-runner`, registrar ID/URL/SHA de producción y crear una Preview del SHA mediante Vercel o `vercel deploy` sin promoción. En la carpeta web contrastar con la URL obtenida.

```bash
preview=https://URL-DE-LA-PREVIEW
for path in index.html sw.js src/portada06.js src/oficios06.js models/oficios/mara.glb models/oficios/brann.glb textures/tejido06.webp video/umbral06.mp4 MazeRunner.html; do
  curl -fsSL "$preview/$path" | cmp - "$path" || exit 1
done
curl -fsSL "$preview/sw.js" | grep -F 'f7c3-arte06'
```

- Probar instalación limpia y PWA sobre v25.1. Actualizar registro, cerrar pestañas, reabrir dos veces, revisar caché activa y retirada de la anterior. Comprobar reproducción en línea, movimiento reducido, vídeo bloqueado, regreso al menú y ausencia de solicitudes parciales de vídeo al worker.
- Continuar una ranura anterior y probar partida nueva, puertas, apuntado, inventario, mapa, parkour, noche, Irión, cooperativo y clases. Comprobar huecos, esquinas y que el equipo de cada comerciante no obstaculice la interacción.
- Medir en el teléfono del propietario con `/index.html?diagnostico05=1` durante 600 s activos por calidad. Repetir la misma ruta pasando por fogata, talleres, entrada norte y combate. Descargar JSON con el botón superior. Comparar percentiles, pausas, pérdidas del contexto y temperatura frente a v25.1. Revisar específicamente la lonja y Teo. No certificar fluidez a partir de SwiftShader.
- Tras validar, promover esa misma Preview en Vercel. Si E3 necesita más trabajo, aislar primero el cambio de portada `0a5026a` sobre la base compatible y regenerar autónomo y caché en la rama de integración. Validar ese subconjunto por separado.
- Si hay regresión, restaurar el despliegue registrado con Rollback de Vercel. Revisar de nuevo la PWA en línea. En Git, revertir el commit de integración en una rama nueva, regenerar el autónomo y rotar la clave de caché. No borrar datos locales. Este lote no introduce campos de guardado.
