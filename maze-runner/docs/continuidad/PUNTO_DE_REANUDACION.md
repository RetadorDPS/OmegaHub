# Punto exacto de reanudación

> **El documento más importante del relevo.** Arriba está el estado actual. Se sobrescribe en cada punto de control. El detalle de cada paso está en `checkpoints/<misión>.md`. Los bloques antiguos (de la 6B a la 7B) están archivados, literalmente, en `archivo/PUNTO_DE_REANUDACION_hasta_7B.md`. Si este documento no coincide con `git log` o con `git status`, manda el código.

## 1. Estado actual

**[2026-12-13] MISIÓN 7C — PARTE 1/2 (reconstrucción artística de personajes, equipamiento y criaturas): EN CIERRE.**

- **Encargo literal:** `misiones/M07_C1_reconstruccion_artistica.md`. Checkpoints: `checkpoints/M07C1.md`.
- **No empezar la parte 2** (ambiente, arquitectura, vegetación, iluminación y parkour natural) sin el encargo.
- **Hecho y guardado en GitHub:**
  - **Auditoría** con capturas «antes» de la f7b2: `docs/fase7/AUDITORIA_M7C1.md`.
  - **Recursos y licencias:** `docs/fase7/RECURSOS_M7C1.md`. Se retiró `models/weapons.glb` (sin licencia y sin uso). Quedan 7 archivos pendientes del pack de naturaleza, que corresponden a la parte 2.
  - **Criaturas:** `src/anatomy3d.js` (tubos anatómicos, patas, pezuñas, orejas, garras, rocas y nivel de detalle según el tamaño) y `src/beast3d.js`, reescrito por familias.
  - **Custodio:** `src/boss3d.js`, de piedra tallada, bronce con pátina, liquen y runas que laten.
  - **Metales:** `src/matlib.js`, con entorno PMREM procedural. El reflejo sigue a la luz de la escena con una curva: de noche baja a ≈0,1. Lo usan todos los diseños de armas y armaduras.
  - **Humanos (Quaternius CC0):** se conservan, igual que la capa `actorlife.js`. Solo cambian sus metales.
  - **Rendimiento:** escena `fauna_cerca` en `tools/bench-scenes.mjs` y `tools/bench-7c.mjs`. Resultados en el informe.
  - **P-M7B-1:** `test-camara` dice ahora qué programa se compila de más, si vuelve a fallar.
- **Próxima acción exacta:**
  1. Revisar las capturas «después» (`_tmp/7c/despues/`, generadas por `tools/shots-7c.mjs` y `tools/shot-armeria.mjs`).
  2. Componer las comparativas en `docs/fase7/visual-7c/`.
  3. Pasar la regresión: oldsave, combate, grips, clases, mobile, c0, coop, difficulty, journal, lootdrop…
  4. Ejecutar `build-single` y `test-singlefile`.
  5. Commit, despliegue y comprobación en producción (`sw.js` ya está en `f7c1`), y la APK.
  6. Escribir `docs/fase7/INFORME_M7C1.md` y actualizar ESTADO_ACTUAL.
  7. Mensaje final (texto exacto en el encargo, §23).

## 2. Servidores para pruebas

- `:8010`: el repositorio (`python3 -m http.server 8010 --bind 127.0.0.1` desde `maze-runner/`).
- `:8011`: la f7b2 publicada (árbol de trabajo en `df7204f`), para las capturas «antes», el rendimiento y `test-oldsave`. Se crea con:
  ```
  git worktree add --detach <dir> df7204f
  cd <dir>/maze-runner && python3 -m http.server 8011
  ```
  Antes hay que copiar a ese árbol las herramientas nuevas (`tools/bestiario.html`, `tools/armeria.html`, `tools/bench-scenes.mjs`). Se pierde al reiniciar el contenedor.

## 3. Problemas abiertos (detalle en `ESTADO_ACTUAL.md` §4)

- **P-M7B-1** (`test-camara`, intermitente): hoy pasa. El diagnóstico ya informa del programa culpable.
- **P-M7B-2:** el equilibrio entre clases es estrecho, según las cifras del bot.
- **P-M7B-3** (`test-criaturas`, director de encuentros): intermitente desde la 7A.
- **P-M7A-1** (`test-xnav`): intermitente.
- **Pack de naturaleza sin licencia documentada:** parte 2.
- **Nada se ha probado en un móvil físico.**

## 4. Versiones recuperables

| Versión | Commit | Despliegue | `sw.js` |
|---|---|---|---|
| 7B (publicada) | `df7204f` | `dpl_GL3xPFuXSkuAX28MDfXHksAyWUga` | `f7b2` |
| 7A | `95c9f01` | `dpl_HF59yqqtGPVQhfbShYVeKtaijZmG` | `f7a1` |
