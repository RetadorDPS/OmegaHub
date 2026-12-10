# Punto exacto de reanudación

> **Misión 6A cerrada, verificada y publicada (relevo 3). Se espera la 6B: no empezarla sin que se pida.**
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

- **U1–U6 y el complemento hechos** (ver `checkpoints/M06.md`).
- **Regresión completa en verde** (`regr_m6ad`, más `m6ae` tras el último cambio; detalle en `docs/fase6/INFORME_M6A.md` §2). La regresión destapó tres problemas, y se arreglaron:
  1. `test-squad`, intermitente también en M5B: navegación de la escuadra y `nav.point()`;
  2. tirones de ~2 s al cambiar el número de luces con el perfil: grupo de luces fijo;
  3. medidas de `test-coop`.
- **Cierre:** `MazeRunner.html` regenerado (`test-singlefile` 5/5) y `sw.js` en `'f6m6a'`.

## Siguiente acción exacta

- **Desplegado:** `7892705` → `dpl_EnGovpz6gkBngv8HmiLQ5mi4MdgW` (READY), `sw.js` en producción sirve `f6m6a`. APK de `7892705`: ejecución `48607452304`, correcta.
- Mensaje final enviado. **Esperar a que el propietario pida la misión 6B** (fabricación, herrería, reparación, fusión y combinación de objetos). No empezarla antes.
- Sigue sin probarse en un móvil físico. En SwiftShader: 13–16 fps frente a 15–19 de la M5B. Sigue el tirón al saltar la intro, que ya existía (ver `INFORME_M6A.md`).

**Servidores para pruebas:**
- `:8010`: el repositorio;
- `:8020`, `:8021` y `:8022`: E2, M3 y M4 para `oldsave` (directorios `/tmp/srvE2`, `/tmp/srvM3` y `/tmp/srvM4`; se pierden al reiniciar el contenedor).

**Pendiente del propietario** (no bloquea):
- confirmar la licencia de `weapons.glb` y del pack de naturaleza;
- decidir si se renombra el contenido de inspiración cinematográfica.
