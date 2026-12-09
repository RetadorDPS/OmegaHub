# Estado técnico actual

> Se actualiza en cada punto de control.
>
> **Un commit no puede contener su propio hash.** Por eso «último commit» es siempre el **anterior** al que trae este archivo. El HEAD real se consulta con `git log -1`.

**Actualizado:** 2026-12-09 · Misión 4A, apartado 0 (sistema de continuidad).

## 1. Repositorio y rama

| | |
|---|---|
| Repositorio | `RetadorDPS/OmegaHub` (monorepo; el juego está en `maze-runner/`) |
| Rama activa | `claude/funny-edison-k3a4i4`. **Es la única que se usa.** Sin PR a `main`. |
| Commit base de la misión 4 (punto de recuperación) | `a1e56f0`: cierre de la M3, verificado y desplegado |
| Último commit antes de este punto de control | `a1e56f0` |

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

| Id | Problema | Estado |
|---|---|---|
| P-16 | `MazeRunner.html` (un solo archivo) no arranca | Pendiente de decisión del propietario |
| P-03 | El proyecto Supabase del ranking antiguo es inaccesible | Pendiente del propietario |
| — | La semilla del mundo es la fecha: algunas pruebas cambian de un día a otro | Conocido. Las pruebas eligen criaturas o lugares de forma robusta. |
| — | Sin pruebas en un móvil físico desde el entorno de los agentes | Limitación permanente del entorno |

## 5. Archivos modificados o nuevos sin commit

Ninguno al cerrar este punto de control. Comprobar siempre con `git status`.
