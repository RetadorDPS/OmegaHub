# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M05.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-09 (relevo 2) |
| Misión activa | **Misión 5, parte A**: calidad del personaje, agarre de armas y animaciones. M4 cerrada y desplegada (`95cfc79`, `sw.js` `f4m4b`) |
| Instrucciones | `misiones/M05_A_personaje_armas.md` (íntegra) y la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Al terminar | Mensaje exacto: «MISIÓN 5 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: supervivencia, refugios, descanso, equilibrio táctico y mapa». **No empezar la parte B.** |
| Último commit | el de este punto de control (preguntas heredadas, sustituto de naturaleza, ADR-016) |

## Qué hay hecho

- **Agarre por familias** (ADR-016 en `docs/fase1/DECISIONES.md`):
  - datos: `src/data/grips.js`;
  - lógica: `src/grips.js`;
  - integración: `src/actor3d.js`, `src/viewmodel.js` y `src/character3d.js`.
  - Prueba: `tools/test-grips.mjs` (19/19).
  - Banco interno: `tools/armas.html`, que no se publica (`.vercelignore`).
- **Preguntas heredadas:** `docs/fase5/PREGUNTAS_M5A.md`.
  - P-03: documentado.
  - P-M4-5: nombres cambiados.
  - P-M4-6: sustituto propio (`src/proctex.js`, `?natura=0`), y corregidos los árboles negros sin el pack.
  - P-M4-10: medido, sin cambios.

## Siguiente acción exacta

1. Capturas «después»:
   - `node tools/shots-armas.mjs`, con salida en `docs/fase5/m5a/despues/`;
   - `node tools/shots-juego-armas.mjs`, con salida en `docs/fase5/m5a/juego/`.
2. Regresión completa:
   - `oldsave` contra E2 (:8020), M3 (:8021) y M4 (:8022), servidos con `git worktree` en `/tmp/oldE2`, `/tmp/oldM3` y `/tmp/oldM4`, y `/tmp/srvXX/{old,new}`;
   - además: `test-grips`, `test-singlefile` y el banco de rendimiento.
3. `sw.js` a `f5m5a`, `MazeRunner.html`, `docs/fase5/INFORME_M5A.md`, y actualizar ESTADO_ACTUAL, HOJA_DE_RUTA, HISTORIAL y DOCUMENTO_MAESTRO.
4. Desplegar en Vercel el commit verificado y comprobar `sw.js` y el APK.
5. Mensaje final exacto (arriba). No empezar la parte B.

Servidores para pruebas: `:8010` (el repositorio) y `:8020`, `:8021` y `:8022` (versiones anteriores para `oldsave`).
