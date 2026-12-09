# Punto exacto de reanudación

> **EXTRA cerrada (relevo 3).** Regresión 32/32 tras dos correcciones de rendimiento (`docs/fase5/INFORME_EXTRA.md` §6.1); `sw.js` en `f5x1`; `MazeRunner.html` regenerado (5/5). **Siguiente:** desplegar el commit de cierre en Vercel, comprobar que se sirve `f5x1` y la APK, informar al propietario y seguir con la **M5B**. La M5B y el **anexo del minimapa** (`misiones/M05_B_ANEXO_minimapa.md`, se despliegan juntos) están en un worktree local `/tmp/m5b` (commits locales `bf2f4ee` y `0446f49` sobre `faf0f24`): hay que traerlos a la rama (cherry-pick sobre el cierre de la EXTRA) y verificarlos (`tools/test-parkour.mjs`, `tools/shots-parkour.mjs`, regresión completa). Si el worktree se perdió, se rehace desde `docs/fase5/AUDITORIA_M5B.md` y ADR-017.

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M05.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-09 (relevo 3) |
| Misión activa | **EXTRA prioritaria: Expedición asistida, audio y cinemática** (`misiones/M05_EXTRA_expedicion_asistida.md`). Se publica en cuanto funcione. **Después**, la **M5B** (`misiones/M05_B_supervivencia_parkour_mapa.md`), ya recibida |
| Al terminar la EXTRA | Informar brevemente: enlace, cómo activar la expedición y el diagnóstico, commit publicado y limitaciones. Seguir con la M5B sin esperar |
| Al terminar la M5B | Mensaje exacto: «MISIÓN 5 COMPLETADA Y VERIFICADA. Puedes solicitar la misión 6: armas, armaduras, fabricación, herrería y evolución del equipamiento». No empezar la M6 |
| Último commit | ver `git log -3` |

## Estado

**EXTRA cerrada y verificada** (expedición asistida, diagnóstico, audio, cinemática). Informe: `docs/fase5/INFORME_EXTRA.md`.

**M5A cerrada y verificada.**
- Regresión 33/33; `test-grips` 19/19; `MazeRunner.html` regenerado (5/5); `sw.js` en `f5m5a`.
- Informe: `docs/fase5/INFORME_M5A.md`. Preguntas: `docs/fase5/PREGUNTAS_M5A.md`. ADR-016.
- El despliegue y el APK se anotan en `ESTADO_ACTUAL.md` §2.

## Siguiente acción exacta

1. Hecho: el commit de cierre `143b2e4` está desplegado (`dpl_HCYfvRS7LMyJcXt9mwk8ax9xLsMy`, READY, `sw.js` `f5m5a` comprobado en producción) y su APK salió bien (ejecución `48367222678`).
2. **EXTRA en curso:** empezar por el equipo autónomo (prioridad máxima), luego el panel de diagnóstico, el audio y la cinemática.

**Pendiente del propietario** (no bloquea):
- P-M4-6: confirmar la licencia del pack de naturaleza (guardar su `License.txt`) o mandar el sustituto propio por defecto;
- P-03: dar acceso al proyecto Supabase antiguo si quiere recuperarlo.

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (worktrees en `/tmp/oldE2`, `/tmp/oldM3` y `/tmp/oldM4`; se pierden al reiniciar el contenedor).
