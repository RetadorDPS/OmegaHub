# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M04.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha y hora | 2026-12-09 (relevo: el agente anterior agotó su límite semanal) |
| Misión activa | **Misión 4, parte A**: biomas. **Código terminado y probado; falta el cierre** (regresión final, bench, informe, despliegue) |
| Instrucciones | `docs/continuidad/misiones/M04_A_biomas.md` y la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Después | M4 parte B (`misiones/M04_B_exploracion.md`, texto ya recibido) **solo cuando el propietario la pida**. El propietario ha dicho que luego pasará la **Misión 5** |
| Último commit | `ae72ce9` en `origin/claude/funny-edison-k3a4i4` (todo subido). **Sin desplegar**: producción sigue en `a1e56f0` (`sw.js` `f3m3`) |

## Relevo 2 (sesión del 2026-12-09, en curso)

Orden del propietario para este relevo: A) cerrar la M4A; B) corregir **todos** los errores de `ESTADO_ACTUAL` §4 (y los nuevos); C) **la M4B está autorizada**; D) al terminar, avisar con «MISIÓN 4 COMPLETADA Y VERIFICADA (partes A y B). Listo para la MISIÓN 5: pásame el texto.»

Progreso:
- [x] P-M4-7 arreglado (era la prueba, no el juego: ver `ESTADO_ACTUAL` §4).
- [x] P-M4-1 arreglado (`render3d.render`: `stream.update` antes de `_updateCamera`). `test-loco` 49/49.
- [ ] Regresión completa, bench, informe M4A y despliegue.
- [x] P-16 arreglado (`tools/build-single.mjs` nuevo; `test-singlefile` 5/5). `MazeRunner.html` **aún no regenerado**: se regenera al cerrar la M4A (≈ 30 MB).
- [ ] P-03, P-M4-5 y P-M4-6: **preguntados al propietario**; esperar respuesta sin bloquear.
- [ ] M4B.

Servidores para pruebas: `:8010` (actual), `:8020` (`/old` = `a1e56f0`, `/new` = actual), `:8021` (`/old` = `2920694`), `:8030` (raíz de `a1e56f0`; `BASE=http://localhost:8030/ node tools/test-expedition.mjs`).

## Última tarea terminada

Commits de la M4A, en orden:

| Commit | Qué hace |
|---|---|
| `218bc56` | ADR-014 |
| `d3323d0` | Catálogo de biomas |
| `231384c` | Capa lógica |
| `2e7b13f` | Materiales 6–9 |
| `568b251` | `biome3d` |
| `b4ede0c` | Atmósfera y partículas |
| `7db7a00` | Audio por bioma y arreglo del sonido diurno |
| `6555b37` | `tools/test-biomes.mjs` y obstáculos que no aíslan rincones |
| `a7796fb` | `test-oldsave` admite versiones que ya tienen la expansión |
| `ae72ce9` | Criaturas: desatasco por falta de progreso y fin del bucle aparcar/despertar en Las Criptas |

- **Corrección.** El mensaje del commit `6555b37` dice «63 controles»; en realidad `test-biomes` tiene **120**.
- **Regresión final, comenzada después de `ae72ce9`.** Pasan (rc = 0, 0 fallos): world, sectors, nav, slots, biomes (120/120), coop-slots, difficulty (56), runs-server (16), gameplay (64), mobile (12), m42-ui (37), audio (18) y bowpad (7).
  - Después pasaron también **occlusion, stream, expansion, devtools y xnav** (0 atascadas, con `ae72ce9`).
  - Después: `test-loco`, 1 fallo (P-M4-1, el conocido: 2/1600 fotogramas); `test-perf`, `test-ai`, `test-cine` y `test-escape` en verde.
  - **`test-expedition` FALLA 7 casos (P-M4-7 en `ESTADO_ACTUAL` §4). Es lo primero que hay que resolver; NO desplegar hasta entonces.**
  - `test-v19` (26) en verde; `test-oldsave` en verde contra `a1e56f0` (9/9) y contra `2920694` (9/9).
  - `test-coop` en verde (25/25). **Regresión completa: 27 pruebas; 25 en verde; fallan `test-expedition` (P-M4-7, el primer asunto) y `test-loco` (P-M4-1, el antiguo).**
  - En la regresión anterior, antes de los arreglos de criaturas, también pasaron occlusion, stream, expansion y devtools.

## Tarea en ejecución

Ninguna a medias en el código.

`docs/fase4/m4a/*.png` aparece como modificado porque `test-biomes` las reescribe en cada ejecución:
- o se hace commit de las últimas;
- o se descartan con `git checkout -- docs/fase4/m4a/`.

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

### 2. Regresión (ya ejecutada entera; repetir solo tras corregir P-M4-7 y P-M4-1)
Pruebas pendientes:
- `test-loco`, `test-perf` (occlusion, stream, expansion, devtools y xnav ya pasaron con `ae72ce9`);
- `test-ai`, `test-cine`, `test-escape`, `test-expedition`, `test-v19`;
- `test-oldsave http://localhost:8020` y `test-oldsave http://localhost:8021`;
- `test-coop`, y **después** `git checkout -- docs/m43/`.

### 3. Bench (misma escena antes y después; la noche ya es noche real)
```bash
BASE=http://localhost:8020/old/ NOADAPT=1 node tools/bench-scenes.mjs medio antes_m4a
```
```bash
NOADAPT=1 node tools/bench-scenes.mjs medio despues_m4a
```

Comparar los dos resultados en `_tmp/bench/`. Ojo con el bosque: el vestido llega a unos 155 000 triángulos a la vista. Si el perfil Bajo sufre, bajar `bioDress` o `bioRange` en `profiles.js`.

### 4. Informe
Rellenar los marcadores `[REGR]`, `[BENCH]` y `[CRITERIOS]` de `docs/fase4/INFORME_M4A.md` con resultados reales.

### 5. Errores pendientes (el propietario exige arreglarlos aunque sean antiguos)
Están en `ESTADO_ACTUAL.md` §4: P-16, P-M4-1 y P-03. Corregir lo que sea posible.

### 6. Documentos
Actualizar `ESTADO_ACTUAL`, `HOJA_DE_RUTA` (4A cerrada), `HISTORIAL_DE_MISIONES`, `DOCUMENTO_MAESTRO` (fila de biomas: hecho) y `checkpoints/M04.md`.

### 7. Publicar
1. Commit sin `[WIP]` y push.
2. Desplegar en Vercel el commit verificado: proyecto `prj_w7kQAxMjScFA8B5HJA9yrAKBueob`, `gitSource` con la rama `claude/funny-edison-k3a4i4` y el SHA completo.
3. Comprobar que `https://maze-runner-laberinto-retadordps-projects.vercel.app/sw.js` tiene `VERSION = 'f4m4a'`.
4. Comprobar el APK en GitHub Actions.

### 8. Cierre
Enviar el mensaje de cierre de M04_A §17:

«MISIÓN 4 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: secretos, exploración, recursos y peligros ambientales»

**No empezar la parte B ni la Misión 5 sin que el propietario la entregue.**

## Criterio para dar por terminada la parte A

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
  - la vegetación y el agua del pantano son lo más caro;
  - medir con `bench-scenes` y respetar `profiles.js` (Bajo nítido).
