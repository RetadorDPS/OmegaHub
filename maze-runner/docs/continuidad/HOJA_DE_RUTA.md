# Hoja de ruta: las 10 misiones de la evolución (Fase 1 en adelante)

**Estados:** Pendiente · En ejecución · Parcialmente implementada · Implementada · Verificada · Bloqueada.

«Verificada» significa que pasó las pruebas automáticas y la regresión, y que está desplegada. **Ninguna** misión se ha verificado en un móvil físico desde el entorno de los agentes.

Las instrucciones completas solo existen para las misiones recibidas. Están en `misiones/`. **No se inventan** las de las misiones futuras.

| # | Misión | Estado | Instrucciones | Informe |
|---|---|---|---|---|
| 1 | Auditoría técnica, arquitectura y plan de construcción | **Verificada** | `misiones/M01_auditoria_y_arquitectura.md` | `docs/fase1/AUDITORIA.md`, `DECISIONES.md`, `RECURSOS.md`, `PLAN_ENTREGA2.md` |
| 2 | Dificultad, muerte, progresión y recompensas | **Verificada** | `misiones/M02_dificultad_muerte_progresion.md` | `docs/fase2/INFORME_E2.md` |
| 3 | Expansión del mundo y arquitectura escalable de sectores | **Verificada** (commit `a1e56f0`, desplegada) | `misiones/M03_expansion_del_mundo.md` | `docs/fase3/INFORME_M3.md` |
| 4A | Biomas, diversidad ambiental y construcción del mundo | **Cerrada y verificada** (regresión completa, bench antes/después, informe). Ver el despliegue en `ESTADO_ACTUAL` | `misiones/M04_A_biomas.md` | `docs/fase4/INFORME_M4A.md` |
| 4B | Exploración, secretos, recursos y peligros ambientales | **Cerrada y verificada** (relevo 2: regresión completa, bench frente a la 4A, informe). Ver el despliegue en `ESTADO_ACTUAL` | `misiones/M04_B_exploracion.md` | `docs/fase4/INFORME_M4B.md` |
| 5A | Calidad del personaje, agarre de armas y animaciones | **Cerrada y verificada** (relevo 3: regresión 33/33, `test-grips` 19/19, capturas antes y después, informe). Ver el despliegue en `ESTADO_ACTUAL` | `misiones/M05_A_personaje_armas.md` | `docs/fase5/INFORME_M5A.md` |
| 5B | Supervivencia, parkour y mapa interactivo (con el anexo del minimapa) | **Cerrada, verificada y desplegada** (relevo 3: regresión completa, `test-parkour` 46/46; `aecb229`, `f5m5b`) | `misiones/M05_B_supervivencia_parkour_mapa.md`, `misiones/M05_B_ANEXO_minimapa.md` | `docs/fase5/INFORME_M5B.md` |
| EXTRA | Expedición asistida, diagnóstico, audio y cinemática | **Cerrada, verificada y desplegada** (`e5c43ef`, `f5x1`) | `misiones/M05_EXTRA_expedicion_asistida.md` | `docs/fase5/INFORME_EXTRA.md` |
| 6A | Arsenal, armaduras, rarezas y evolución del equipamiento (con el complemento: solo 3.ª persona, cámara y farol) | **Cerrada, verificada y desplegada** (relevo 3: regresión completa, `test-arsenal` 57/57, `test-camara` 26/26; `f6m6a`) | `misiones/M06_A_arsenal_armaduras.md` | `docs/fase6/INFORME_M6A.md` |
| 6B-1 | Escuadras autónomas en partidas normales, mapa, controles móviles, criaturas y población del mundo (el propietario redefinió la 6B en dos partes) | **En ejecución** | `misiones/M06_B1_escuadras_interfaz_criaturas.md` | `docs/fase6/AUDITORIA_M6B1.md` (auditoría) · informe al cerrar |
| 6B-2 | Botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online | Pendiente: **no empieza hasta recibir sus instrucciones** | — | — |
| 6C | Criaturas, población del mundo y ecosistemas | Pendiente (sin instrucciones) | — | — |
| 7 | Clases y habilidades | Pendiente (sin instrucciones) | — | — |
| 8 | Criaturas, enemigos y jefes | Pendiente (sin instrucciones; parte de su alcance pasa a la 6C) | — | — |
| 9 | Interacciones, mapa y experiencia | Pendiente (sin instrucciones) | — | — |
| 10 | Optimización y pruebas finales | Pendiente (sin instrucciones) | — | — |
| T | **Transversal:** continuidad permanente y relevo entre agentes | **Activa en todas las misiones** | `misiones/TRANSVERSAL_continuidad_y_relevo.md` | este directorio |

## Ampliación de la Misión 6 y nueva dirección creativa (encargo del 2026-12-10)

- La Misión 6 se divide en tres entregas: **6A** (arsenal, armaduras y equipamiento), **6B** (fabricación, herrería, reparación, mejoras y combinación) y **6C** (criaturas, población del mundo y ecosistemas).
- **Dirección creativa:** desde la 6A el juego **no está limitado por la película** que lo inspiró. Es un universo original de supervivencia, exploración, aventura, criaturas fantásticas, combate y progresión. Se conserva la identidad monumental del laberinto, y sus posibilidades se amplían libremente. Sigue vigente la regla de mecánicas propias y sin recursos protegidos.

## Mensajes de cierre que pide el propietario

- **4A:** «MISIÓN 4 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: secretos, exploración, recursos y peligros ambientales».
- **4B:** «MISIÓN 4 COMPLETADA Y VERIFICADA. Puedes solicitar la misión 5: Supervivencia, refugios, descanso y equilibrio táctico».
- **Relevo 2 (encargo vigente, sustituye a los dos anteriores):** «MISIÓN 4 COMPLETADA Y VERIFICADA (partes A y B). Listo para la MISIÓN 5: pásame el texto.»

- **5A:** «MISIÓN 5 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: supervivencia, refugios, descanso, equilibrio táctico y mapa».

## Antes de la Fase 1

Hubo versiones y misiones anteriores, de la V10 a la V22 y de la M1 a la M4.3. Sus encargos están en `misiones/anteriores-a-fase1/`: solo se guardaron los textos que había en el historial. Sus informes están en `docs/INFORME_*.md`.

- **5B:** «MISIÓN 5 COMPLETADA Y VERIFICADA. Puedes solicitar la misión 6: armas, armaduras, fabricación, herrería y evolución del equipamiento».
- **6A:** «MISIÓN 6A COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la misión 6B: fabricación, herrería, reparación, fusión y combinación de objetos».
- **6B-1:** «MISIÓN 6B — PARTE 1 COMPLETADA, VERIFICADA Y PUBLICADA. Solicita la parte 2: botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación online».
