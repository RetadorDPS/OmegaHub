# Punto exacto de reanudación

> **Misión 6A en ejecución (relevo 3).**
> - El encargo literal está en `misiones/M06_A_arsenal_armaduras.md`: arsenal, armaduras, rarezas y evolución del equipamiento. La M6 se divide en 6A, 6B y 6C (ver `HOJA_DE_RUTA.md`).
> - La M5B está cerrada y desplegada: `aecb229` → `dpl_DcsxRF3J9gJg9tjw37cbFCU3bJAW`, `f5m5b`, APK correcta.
> - Al terminar la 6A, el mensaje exacto está en la misión. **No empezar la 6B sin que se pida.**

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control; el historial está en `checkpoints/M06.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-10 (relevo 3, M6A) |
| Misión activa | **M6A** (`misiones/M06_A_arsenal_armaduras.md`) |
| Al terminar | Mensaje exacto: «MISIÓN 6A COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 6B: fabricación, herrería, reparación, fusión y combinación de objetos». No empezar la 6B |
| Último commit | ver `git log -3` |

## Estado

- **U1–U5 hechas** (ver `checkpoints/M06.md`). U6: `tools/test-arsenal.mjs` 52/52, informe `docs/fase6/INFORME_M6A.md` escrito y documentos de continuidad actualizados (`3c2b85b`).
- **En curso:** la regresión completa (`regr.sh m6a`, 33 pruebas).

## Siguiente acción exacta

1. Revisar el resultado de la regresión y corregir los fallos; volver a pasar `test-arsenal`.
2. `node tools/build-single.mjs && node tools/test-singlefile.mjs`.
3. `sw.js`: `VERSION` → `'f6m6a'`.
4. Actualizar `ESTADO_ACTUAL`, `HOJA_DE_RUTA` (6A cerrada) y el §3 del informe con las cifras; commit «M6A · cierre», empuje, despliegue en Vercel, comprobación de `sw.js` en producción y de la APK.
5. Mensaje final exacto (ver arriba).

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
