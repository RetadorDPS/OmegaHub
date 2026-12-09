# Punto exacto de reanudación

> **El documento más importante del relevo.** Se sobrescribe en cada punto de control y el historial queda en `checkpoints/M05.md`. Si lo que dice no coincide con `git log` o `git status`, manda el código: investiga antes de seguir.

## Punto de control

| Campo | Valor |
|---|---|
| Fecha | 2026-12-09 (relevo 2) |
| Misión activa | **Misión 5, parte A**: calidad del personaje, agarre de armas y animaciones. M4 cerrada y desplegada (`95cfc79`, `sw.js` `f4m4b`) |
| Instrucciones | `misiones/M05_A_personaje_armas.md` (íntegra) y la transversal `misiones/TRANSVERSAL_continuidad_y_relevo.md` |
| Al terminar | Mensaje exacto: «MISIÓN 5 — PARTE A COMPLETADA Y VERIFICADA. Solicita la parte B: supervivencia, refugios, descanso, equilibrio táctico y mapa». **No empezar la parte B.** |
| Último commit | el de este punto de control (`[WIP] M5A · Sistema de agarre…`) |

## Qué hay hecho (en la rama, a medias)

- **Causa raíz** del arma mal agarrada (tercera persona): las armas colgaban de un ancla de la mano cuyo eje Y va de los dedos a la muñeca, con un giro fijo `rotY π` y `rotation.x = 0.5`; con el brazo colgando la hoja subía por el antebrazo. El arco tenía otro apaño de cuaternión (cruzaba el torso) y la lanza iba horizontal a la cintura. No hay clips de locomoción armada y el reposo armado usaba `Sword_Idle` (agachado).
- **ADR-016 (por escribir en `docs/fase1/DECISIONES.md`): agarre por familias.**
  - Datos: `src/data/grips.js` (`GRIP_FAMILIES`: blade1h, heavy1h, heavy2h, polearm, bow, dagger, shield, staff; `WEAPON_GRIPS` por arma; `gripFor(id)`, `validateGrips()`).
  - Lógica: `src/grips.js` (marco de la mano medido en los huesos, zócalo del arma hijo de la mano, IK de dos huesos, cierre de dedos, capa de pose por estado con mezcla y transición de desenvainar, mano secundaria).
  - Integración: `src/actor3d.js` (`buildActor`, `animateActor`, `bowPose`) y `src/character3d.js` (`setCharacterBlade`).
- **Banco de calibración** (solo desarrollo): `tools/armas.html` + `tools/armas.js` (parámetros en la cabecera; detector de intersecciones por cápsulas). Capturas: `tools/shots-armas.mjs`.
- **Capturas «antes»**: `docs/fase5/m5a/antes/` (27 + `informe.json`).

## Siguiente acción exacta

1. Quedan dos contactos del detector: pomo del machete contra el antebrazo derecho (≈ 4 cm; puede ser falso positivo por la exclusión cerca de la mano) y regatón de la lanza en reposo contra el muslo derecho (≈ 3–4 cm). Lanza y arco en guardia ya limpios.
2. Repetir `tools/shots-armas.mjs` con fases de ataque (`PH=0.2,0.5,0.8`) y las 6 cámaras; añadir hacha (familias pesadas) al banco.
3. Arco: tensado, suelta y vuelta de la cuerda; mano secundaria en ataques a dos manos.
4. Primera persona, cooperativo, rendimiento, P-03, P-M4-5, P-M4-6, P-M4-10, ADR-016, prueba automática, regresión, informe `docs/fase5/INFORME_M5A.md`, cierre.

Servidores para pruebas: `:8010` (repo).

## Tarea en ejecución

Ajuste fino de las poses de `src/data/grips.js` con el banco.
