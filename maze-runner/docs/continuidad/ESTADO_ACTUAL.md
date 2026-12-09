# Estado técnico actual

> Se actualiza en cada punto de control.
>
> **Un commit no puede contener su propio hash.** Por eso «último commit» es siempre el **anterior** al que trae este archivo. El HEAD real se consulta con `git log -1`.

**Actualizado:** 2026-12-09 · Misión 4A, capa lógica de biomas integrada (sin render propio todavía).

## 1. Repositorio y rama

| | |
|---|---|
| Repositorio | `RetadorDPS/OmegaHub` (monorepo; el juego está en `maze-runner/`) |
| Rama activa | `claude/funny-edison-k3a4i4`. **Es la única que se usa.** Sin PR a `main`. |
| Commit base de la misión 4 (punto de recuperación) | `a1e56f0`: cierre de la M3, verificado y desplegado |
| Último commit antes de este punto de control | `ae72ce9` (M4A, todo subido). La lista de commits de la M4A está en `PUNTO_DE_REANUDACION.md` |

## 2. Los cuatro estados del código (no confundirlos)

| Estado | Qué hay |
|---|---|
| **Local** (contenedor del agente) | Lo que muestre `git status`. Si hay algo sin commit, se describe en `PUNTO_DE_REANUDACION.md`. |
| **En Git** (commits locales) | `git log`. |
| **Remoto** (GitHub, rama de trabajo) | Lo que tiene `origin/claude/funny-edison-k3a4i4`. **Solo esto lo puede recuperar otro agente.** |
| **Desplegado** (Vercel producción) | Commit `a1e56f0`, despliegue `dpl_8gbwpbHLKVJaWkRnGHYKVdJpbhHa`, `sw.js` `VERSION = 'f3m3'`. https://maze-runner-laberinto.vercel.app |
| **APK** | Generada para `a1e56f0`: GitHub Actions correcto, Release `maze-runner-apk`. |

## 3. Compilación, pruebas y migraciones

- **Compilación:** no hay; es un sitio estático. `MazeRunner.html` está roto (P-16) y **no se regenera**.
- **Pruebas:** la última batería completa pasó en `a1e56f0`, con 26 pruebas: world, sectors, nav, slots, coop-slots, coop, gameplay, expedition, v19, escape, difficulty, ai, loco, xnav, occlusion, stream, cine, m42-ui, mobile, bowpad, audio, oldsave, expansion, devtools, perf y bench.
- **Migraciones de Supabase pendientes:** ninguna.
- **Dependencias nuevas:** ninguna desde la M3.

## 4. Problemas conocidos

> **Orden del propietario (2026-12-09).** «Los errores son errores; si están desde hace tiempo, se arreglan también.» Cada problema de esta tabla se debe **corregir**, no solo anotar. Solo se deja abierto si depende de algo que únicamente el propietario puede dar (credenciales, una decisión de producto), y en ese caso se le pregunta.

| Id | Problema | Qué hacer |
|---|---|---|
| P-16 | `MazeRunner.html` (un solo archivo, `tools/build-single.mjs`) no arranca con `file://`. | **Arreglar.** Diagnosticar con `tools/test-singlefile.mjs`, probablemente imports de módulos o `fetch` de recursos bajo `file://`. La norma anterior «no regenerar» era para no publicar una versión rota; una vez arreglado y probado, se regenera. |
| **P-M4-7 (PRIMERO)** | `test-expedition` falla 7 casos con `5108d3c`: la criatura del guion no percibe al jugador (estado `null` a 24 u) y por eso fallan en cadena la música de tensión, el encuentro, el combate, el alivio y el regreso. No se ha comprobado si ya fallaba antes de la M4. | **Investigar y arreglar antes de desplegar.** 1) Ejecutar `test-expedition` contra `a1e56f0`: hace falta un worktree servido en :8010 o adaptar la URL de la prueba. 2) Si allí pasa, el fallo es de la M4A: candidatos, `entities.js` (desatasco de `ae72ce9`), `expansion.js` (`PARK_R × 0,85`) y `biomeworld` (obstáculos). Bisecar entre `a1e56f0` y `ae72ce9`. |
| P-M4-1 | `test-loco`: 3 de 1600 fotogramas con la cámara tapada por un muro. Intermitente; ya pasaba en `a1e56f0`. | **Arreglar** la colisión de la cámara: ver los casos que imprime `test-loco`. |
| P-03 | El proyecto Supabase del ranking antiguo es inaccesible. | **Preguntar al propietario** si se retira el código del ranking antiguo (los rankings públicos están fuera de alcance) o si da acceso. |
| P-M4-2 | Criaturas atascadas contra pilares sueltos de muro y bucle de aparcar/despertar en sectores grandes. | **Arreglado en `ae72ce9`** (`entities.js`, `expansion.js`). `test-xnav`: 0 atascadas en 2 ejecuciones. |
| P-M4-3 | Obstáculos de bioma que aislaban rincones o quedaban pegados a puntos de interés. | **Arreglado en `6555b37`** (`biomeworld._keepsFlow` y `_clearNear`). |
| P-M4-4 | `tools/bench-scenes.mjs`: la escena «noche» era en realidad el amanecer (`cycleT = 0`). | **Arreglado** (`cycleT = 630`). Las medidas antiguas de «noche» no son comparables. |
| P-M4-5 | Nombres de sector de la M3 que no casan con su bioma nuevo (p. ej. «Las Grietas» es fortaleza). | Decisión de producto: proponer al propietario nombres nuevos. Son cadenas visibles; el id `r02.sNN` no cambia, así que las partidas no se rompen. |
| P-M4-6 | Licencia de `models/nature.glb`, `nat_bark` y `nat_leaves` sin documentar. | Preguntar al propietario el origen. Si no se confirma, sustituir por `_fallbackTree` o por un pack CC0. |
| — | La semilla del mundo es la fecha: algunas pruebas cambian de un día a otro. | Conocido. Las pruebas eligen criaturas y lugares de forma robusta. |
| — | Nada se ha probado en un móvil físico desde el entorno de los agentes. | Limitación permanente del entorno. |

## 5. Archivos modificados o nuevos sin commit

Ninguno al cerrar este punto de control. Comprobar siempre con `git status`.
