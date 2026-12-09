# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M04.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-09 (relevo 2) |
| Misión activa | **Misión 4.** Parte A **cerrada, verificada y desplegada** (`8fe3f23`, `dpl_7NZT6Y4WDwVqYEk4p2AaFVm7E4sc`, `sw.js` `f4m4a`, APK correcta). Parte B **cerrada, verificada y desplegada** (`95cfc79`, `dpl_8upizSkxwKQLmM4mvvp6TgreQMfV`, `sw.js` `f4m4b`, APK correcta: ejecución `48333250510`). **Esperando el texto de la M5** |
| Instrucciones | `misiones/M04_A_biomas.md`, `misiones/M04_B_exploracion.md` y la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Después | El mensaje final exacto: «MISIÓN 4 COMPLETADA Y VERIFICADA (partes A y B). Listo para la MISIÓN 5: pásame el texto.» **No empezar la M5** hasta tener su texto, y guardarlo íntegro en `misiones/M05_*.md` |
| Último commit | `95cfc79` (cierre de la M4B, desplegado) y el de este punto de control (solo documentos) |

## Relevo 2 (sesión del 2026-12-09)

Orden del propietario: A) cerrar la M4A; B) corregir **todos** los errores de `ESTADO_ACTUAL` §4 (y los nuevos); C) **la M4B está autorizada**; D) el mensaje final de arriba.

Progreso:
- [x] P-M4-7 (era la prueba). P-M4-1 (`stream.update` antes de `_updateCamera`). P-16 (`tools/build-single.mjs`).
- [x] P-M4-8: bowpad, biomes y perf esperaban con el reloj de pared; ahora en tiempo de juego.
- [x] Regresión completa en verde (`docs/fase4/INFORME_M4A.md` §2.2).
- [x] Bench antes/después en «medio» y en «bajo» (§2.3). Optimización `floraLite`, `floraNear`, `bioTreeNear`; queda P-M4-9 (bosque más caro que antes, mitigado).
- [x] Informe de la 4A completo, sin marcadores. `MazeRunner.html` regenerado; `test-singlefile` 5/5.
- [x] **4A desplegada**: `8fe3f23` en producción, `sw.js` `f4m4a` comprobado, APK correcta (ejecución `48296185913`).
- [ ] P-03, P-M4-5 y P-M4-6: **preguntados al propietario**; esperar respuesta sin bloquear.
- [x] M4B cerrada: regresión final en verde, `INFORME_M4B.md` completo, `test-singlefile` 5/5. Desplegada (`95cfc79`) y mensaje final enviado.

Servidores para pruebas: `:8010` (actual), `:8020` (`/old` = `a1e56f0`, `/new` = actual), `:8021` (`/old` = `2920694`), `:8030` (raíz de `a1e56f0`), `:8040` (worktree de la M4B).

## La M4B, ya en la rama

Traída del worktree con cherry-pick (`7d54938`, `ea74002`) y subida. El worktree `/home/user/m4b` ya no hace falta.
- Código: `src/data/exploration.js`, `src/exploreworld.js`, `src/discovery.js`, `src/discovery3d.js` y cambios en `world.js`, `biomeworld.js`, `game.js`, `entities.js`, `player.js`, `minimap.js`, `camp.js`, `ui.js`, `stream3d.js`, `expansion.js`, `render3d.js`, `explore.js`, `explore3d.js`, `variants.js`, `index.html`, `styles.css`. `sw.js` → `f4m4b`.
- Pruebas: `tools/test-explore.mjs` **45/45** (añadidas en este relevo: emboscada, sumergidas, actividad de día/noche y pistas de oído sin acumulación). La prueba de sumergidas encontró un fallo real (no se borraba `submerged` al salir del agua), ya corregido.
- Capturas: 32 en `docs/fase4/m4b/` (`tools/shots-explore.mjs`).
- Documentos: ADR-015 en `docs/fase1/DECISIONES.md` y `docs/fase4/NARRATIVA_M4B.md`.
- **Hecho:** primera regresión con arreglos (guardianes reutilizados, `test-stream`, `test-coop`), bench M4A/M4B y fusión de piezas por material (`mergeStatic`).
- **Hecho:** regresión final. Tres fallos con una causa común: la M4B alarga la generación del mundo (P-M4-10). `test-m42-ui` y `test-audio` ahora esperan al juego; `test-gameplay` era ruido de la medida (5 a 10 fps en las dos versiones). Repetidas: 37/37, 18/18, 64/64. Inicio de partida medido en Chrome, M4A frente a M4B: dentro del ruido.
- **Hecho:** 6 capturas en «bajo» (`docs/fase4/m4b/bajo/`), informe sin marcadores, `MazeRunner.html` regenerado (5/5).
- **Hecho:** despliegue de producción `dpl_8upizSkxwKQLmM4mvvp6TgreQMfV` (READY) con `95cfc79`; `sw.js` de producción con `f4m4b`; APK correcta (`48333250510`). Mensaje final enviado.
- **Siguiente:** nada hasta que llegue el texto de la M5; guardarlo íntegro en `misiones/M05_*.md` antes de empezar. P-03, P-M4-5 y P-M4-6 siguen esperando respuesta del propietario.

## Última tarea terminada

Cierre de la M4A: optimización de rendimiento, informe y archivo único.

| Cambio | Dónde |
|---|---|
| `floraLite` («bajo» y «medio»): seta, hierba rizada y trébol de los muros → hierba corta y planta (de 844/440/353 a 149/48 triángulos), con el mismo consumo de azar | `src/wallflora3d.js` `LITE`, `src/profiles.js` |
| `floraNear` («bajo» 14 u, «medio» 20 u; antes 26 u): alcance de lo pequeño de los muros | `src/wallflora3d.js`, `src/render3d.js` |
| `bioTreeNear` («bajo» 22 u, «medio» 32 u): más lejos, árbol sencillo en vez del del paquete | `src/biome3d.js` (`putTree`, grupos `trees`/`far`) |
| «bajo»: `bioDress` 0,55 → 0,45 y `bioNear` 26 → 20 | `src/profiles.js` |
| `test-perf`: espera en tiempo de juego y solo falla si las geometrías crecen | `tools/test-perf.mjs` |

Resultado en «bajo», con SwiftShader: bosque de día de 7,2 a 9,2 fps (antes de la M4A, 12,2); pantano de 8,5 a 10,6 (antes, 10,3).

## Tarea en ejecución

Ninguna a medias en la rama.

`docs/fase4/m4a/*.png` aparece como modificado cada vez que se pasa `test-biomes`, porque las reescribe. Las del commit de cierre son las buenas: descartar con `git checkout -- docs/fase4/m4a/`.

## Diseño decidido (resumen de la ADR-014; léela entera)

- **Datos.** `src/data/biomes.js` contiene `BIOME_CATALOG` (bosque, pantano, ruinas, cavernas, fortaleza y los heredados pradera, industrial, cruel) y `TILES` (casillas de material de la 0 a la 9).
  - Casillas nuevas: 6 = pantano, 7 = caverna, 8 = fortaleza, 9 = bosque profundo.
- **Reparto de las Ruinas Exteriores (r02):**
  - bosque: s02 y s11;
  - ruinas: s01, s03, s05 y s10;
  - pantano: s08 y s09;
  - fortaleza: s04, s06 y s07;
  - cavernas: s12 (subsuelo).
  - Cada sector lleva `legacyBiome` con su bioma de la M3, del que salen sus vetas y la variedad de sus criaturas.
- **Región 1:** «Clásico» pasa a ser el bosque y «Ruinas» las ruinas antiguas. Solo se añade decoración **sin colisión**, con azar propio.
- **Lógica:** `src/biomeworld.js` (terreno de agua y barro con caminos secos, accesorios, obstáculos e influencia para las transiciones).
- **Render:** `src/biome3d.js` (bloques de 32 celdas con geometría fusionada por material).
- **Atmósfera y audio:** se mezclan según la influencia del bioma.
- **Sonido diurno:** el viento del laberinto, a 0,42, más las ráfagas y el zumbido forman una cama grave constante y demasiado alta. Se baja y se sustituye por las capas de cada bioma.

## Próxima acción exacta (para el siguiente agente)

### 1. Levantar el entorno
```bash
cd maze-runner && python3 -m http.server 8010 --bind 127.0.0.1 &
```

Versiones anteriores para `test-oldsave`:
```bash
git worktree add --detach /tmp/oldM3 a1e56f0
mkdir -p /tmp/srvM3
ln -s /tmp/oldM3/maze-runner /tmp/srvM3/old
ln -s $PWD /tmp/srvM3/new
(cd /tmp/srvM3 && python3 -m http.server 8020 --bind 127.0.0.1 &)
```

Repetir lo mismo con `2920694` (E2) en :8021.

### 2. La 4A ya está desplegada
No hay que hacer nada. Para la M4B se despliega igual: `create_deployment` con el proyecto `prj_w7kQAxMjScFA8B5HJA9yrAKBueob`, el equipo `team_iCU3mbOauqXzl0ZGO0dkynZG`, `gitSource` (rama `claude/funny-edison-k3a4i4` y SHA completo) y `target` production. Para comprobar `sw.js`, usar la herramienta `web_fetch_vercel_url`: el proxy del contenedor bloquea el acceso directo a `vercel.app`.

### 3. Traer la M4B a la rama (hecho)
1. Desde `/home/user/m4b`, llevar los commits de `m4b-local` a la rama (cherry-pick o parche) **sin** reescribir lo publicado.
2. `sw.js` → `VERSION = 'f4m4b'`.
3. `test-explore` en :8010; `test-sectors`, `test-oldsave` (:8020 y :8021) y `test-biomes` en verde.
4. Capturas nuevas (`tools/shots-explore.mjs`) en `docs/fase4/m4b/`.

### 4. Cerrar la M4B
Regresión completa, bench, `docs/fase4/INFORME_M4B.md`, documentos de continuidad, `MazeRunner.html`, despliegue y el mensaje final exacto.

## Criterio para dar por terminada la parte A (cumplido: ver `docs/fase4/INFORME_M4A.md` §5)

Los 12 criterios de M04_A §16 tienen que pasar con pruebas automatizadas y capturas:
- los 5 biomas, jugables;
- diferencias visuales;
- transiciones;
- audio por región;
- un sonido diurno mejor;
- día y noche;
- colisiones;
- carga dinámica;
- rendimiento;
- liberación de recursos;
- las 4 dificultades;
- y las misiones anteriores sin regresiones.

Después hay que escribir el informe `docs/fase4/INFORME_M4A.md`, actualizar `docs/continuidad/*`, desplegar y enviar el mensaje de cierre.

## Riesgos conocidos

- **Partidas existentes:**
  - no cambiar el consumo de azar de `world.js` ni de `worldx.js` en lo que ya existe; lo nuevo usa flujos propios;
  - comprobar con `test-sectors` y `test-oldsave`.
- **Rendimiento:**
  - el bosque es la escena más cara (P-M4-9); la M4B no debe añadir peso ahí sin medirlo;
  - medir con `bench-scenes` (y `BD=1` para el desglose) y respetar `profiles.js` (Bajo nítido).
