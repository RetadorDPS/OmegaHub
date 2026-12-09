# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M05.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-09 (relevo 2) |
| Misión activa | **Misión 5, parte A**: calidad del personaje, agarre de armas y animaciones. M4 cerrada y desplegada (`95cfc79`, `sw.js` `f4m4b`) |
| Instrucciones | `misiones/M05_A_personaje_armas.md` (íntegra) y la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Al terminar | Mensaje exacto: «MISIÓN 5 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: supervivencia, refugios, descanso, equilibrio táctico y mapa». **No empezar la parte B.** |
| Último commit | el cierre de la M5A (ver `git log -3`) |

## Estado

**M5A cerrada y verificada.**
- Regresión 33/33; `test-grips` 19/19; `MazeRunner.html` regenerado (5/5); `sw.js` en `f5m5a`.
- Informe: `docs/fase5/INFORME_M5A.md`. Preguntas: `docs/fase5/PREGUNTAS_M5A.md`. ADR-016.
- El despliegue y el APK se anotan en `ESTADO_ACTUAL.md` §2.

## Siguiente acción exacta

1. Hecho: el commit de cierre `143b2e4` está desplegado (`dpl_HCYfvRS7LMyJcXt9mwk8ax9xLsMy`, READY, `sw.js` `f5m5a` comprobado en producción) y su APK salió bien (ejecución `48367222678`).
2. **Esperar a que el propietario pida la parte B** (supervivencia, refugios, descanso, equilibrio táctico y mapa). **No empezarla.**

**Pendiente del propietario** (no bloquea):
- P-M4-6: confirmar la licencia del pack de naturaleza (guardar su `License.txt`) o mandar el sustituto propio por defecto;
- P-03: dar acceso al proyecto Supabase antiguo si quiere recuperarlo.

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (worktrees en `/tmp/oldE2`, `/tmp/oldM3` y `/tmp/oldM4`; se pierden al reiniciar el contenedor).
