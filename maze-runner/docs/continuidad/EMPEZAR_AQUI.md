# Empezar aquí: protocolo de relevo entre agentes

Si el propietario te dice «**Continúa el trabajo que estaba realizando el agente anterior. Lee las instrucciones de continuidad del repositorio y retoma desde el último punto de control**», sigue estos pasos.

## 1. Protocolo obligatorio (13 pasos)

1. Leer `maze-runner/CLAUDE.md`.
2. Leer este documento.
3. Identificar la misión activa en `PUNTO_DE_REANUDACION.md` (campo «Misión activa»).
4. Leer **completas** las instrucciones de esa misión en `misiones/`. Son el texto original del propietario.
5. Leer el último punto de reanudación y la última entrada de `checkpoints/<misión>.md`.
6. Verificar la rama y el commit:
   ```bash
   git fetch origin claude/funny-edison-k3a4i4
   git status
   git log --oneline -8
   ```
   - La rama tiene que ser `claude/funny-edison-k3a4i4`.
   - Compara tu HEAD con el «Último commit» de `ESTADO_ACTUAL.md`. Si el remoto va por delante, trae los cambios con `git merge --ff-only FETCH_HEAD`.
7. Inspeccionar los cambios existentes:
   - `git status`;
   - `git diff`;
   - los commits `[WIP]`.
8. Comparar la documentación con el código real. Si no coinciden, **investiga antes de cambiar nada**: el código manda y la documentación se corrige.
9. Ejecutar las comprobaciones rápidas:
   - `node tools/test-world.mjs`;
   - `node tools/test-sectors.mjs`;
   - y las que pida el punto de reanudación.
10. Recuperar la tarea incompleta.
11. Continuar desde la «Próxima acción exacta».
12. Actualizar `PUNTO_DE_REANUDACION.md`, `checkpoints/<misión>.md` y `ESTADO_ACTUAL.md` después de cada unidad de trabajo. Después, commit y empuje.
13. Mantener el protocolo de autonomía (`docs/PROTOCOLO.md` §7):
    - se actúa sin preguntar en lo ordinario;
    - solo se consulta por bloqueos importantes, decisiones de producto, riesgo para datos, cambios irreversibles, dinero o credenciales.

**Prohibido:**
- empezar de nuevo desde la misión 1;
- reconstruir funcionalidades que ya existen;
- deshacer una decisión registrada (ADR) sin escribir otra que la sustituya y explique por qué.

## 2. Índice: una sola fuente de verdad por tema

| Tema | Fuente de verdad | Notas |
|---|---|---|
| Dónde se quedó el trabajo y qué hacer ahora | `docs/continuidad/PUNTO_DE_REANUDACION.md` | Se sobrescribe en cada punto de control. |
| Historial de puntos de control | `docs/continuidad/checkpoints/<misión>.md` | Solo se añaden líneas; nunca se borra. |
| Estado de Git, despliegue, pruebas y problemas conocidos | `docs/continuidad/ESTADO_ACTUAL.md` | |
| Visión del juego y decisiones de producto | `docs/continuidad/DOCUMENTO_MAESTRO.md` | Separa lo **aprobado** de lo **propuesto**. |
| Las 10 misiones y su estado | `docs/continuidad/HOJA_DE_RUTA.md` | |
| Texto original de cada misión | `docs/continuidad/misiones/` | Íntegro. **No se edita.** |
| Qué se hizo en cada misión (resumen) | `docs/continuidad/HISTORIAL_DE_MISIONES.md` | El detalle está en los informes (`docs/INFORME_*.md`, `docs/fase*/INFORME_*.md`). |
| Mapa técnico: módulos, datos persistentes que no se rompen, lista de pruebas | `docs/CONTINUIDAD.md` | |
| Cómo se ejecuta una misión: auditoría, pruebas, cierre | `docs/PROTOCOLO.md` | Vinculante. |
| Decisiones técnicas (ADR): problema, alternativas, motivo, consecuencias | `docs/fase1/DECISIONES.md` | Vinculantes. Para cambiar una, se escribe otra que la sustituye. |
| Entorno, herramientas, comandos, servicios y variables | `docs/continuidad/ENTORNO_Y_HERRAMIENTAS.md` | Sin valores secretos. |
| Recursos externos y licencias | `docs/continuidad/RECURSOS_Y_LICENCIAS.md` (índice) → `docs/LICENCIAS.md` (cada archivo incluido) y `docs/fase1/RECURSOS.md` (investigados) | |
| Auditoría técnica completa (Fase 1) | `docs/fase1/AUDITORIA.md` | Problemas P-01…P-NN. |

## 3. Para ahorrar contexto

- **No hace falta leer los informes antiguos completos.** `HISTORIAL_DE_MISIONES.md` resume cada uno en pocas líneas.
- Antes de editar un archivo de código, busca con `grep -n` la función concreta y lee solo ese tramo. `game.js` (≈ 1 850 líneas) y `render3d.js` (≈ 2 400) son grandes.
- La tabla «Módulos clave» de `docs/CONTINUIDAD.md` §4 dice qué archivo hay que tocar para cada sistema.
