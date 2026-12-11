# Auditoría M7A · Combate actual (punto de partida `568bdee`)

Revisado en el código real (`src/combat.js`, `src/player.js`, `src/grips.js`, `src/data/grips.js`, `src/actor3d.js`, `src/game.js damagePlayer`, `src/entities.js`, `src/rules.js`, `src/bodies.js`, `src/input.js`) y con capturas dentro del juego (`tools/shots-m7a.mjs`, en `_tmp/m7a/antes`, no se suben).

## Lo que funciona y se conserva

- **Golpes por fases** (preparación, impacto, recuperación) y combos por familia (`MOVES`), con su ritmo, alcance, arco, embestida, aturdimiento y coste.
- **Agarre con IK de dos huesos** (`src/grips.js`): el encaje sale de los huesos de la mano, los dedos se cierran sobre el mango y el brazo va a la postura de su familia y estado (reposo, andar, correr, guardia, bloqueo y agotado), con balanceo según el pie contrario. **Al explorar va bien**: la espada cuelga hacia abajo y relajada (capturas `espada_brann_1reposo`, `_2andar`).
- **Criaturas**: ataques telegrafiados (preparación con sonido, golpe y recuperación), límite de atacantes por dificultad y por anchura del sitio (`rules.js`), vulnerabilidad durante la recuperación (×1,35), puntos débiles y heridas (6C).
- **Cuerpos sólidos** (`src/bodies.js`) y **cámara adaptativa** (C0).
- **Arco**: física de la flecha con subpasos, clavado y rebote, flechas especiales, ayuda al apuntar y almohadilla táctil de apuntado.

## Causas estructurales de los problemas

| # | Problema | Causa |
|---|---|---|
| A1 | El golpe no se parece a lo que dice ser (el «tajo a la derecha» levanta la espada recta sobre la cabeza; captura `espada_brann_5act`) | Durante el golpe la capa de agarre se apaga (`attack.layer = 0`) y manda un **clip genérico** de la biblioteca (`Sword_Regular_A/B`, `Sword_Attack`). El clip no sabe qué arma lleva: ni su largo, ni si es de dos manos, ni su peso. Sólo la estocada (espada y lanza) y el barrido de lanza tienen postura propia. |
| A2 | Impactos invisibles o adelantados; golpes que «atraviesan» esquinas | El daño se aplica en un **instante fijo** (35 % del impacto) a todo lo que está en un cono numérico (alcance 2,6 m de la espada, más el radio de la criatura y 0,5 m), sin relación con dónde está la hoja. Los muros sólo se comprueban con una línea de centro a centro; el «pasillo estrecho» es una regla aparte con un aviso. |
| A3 | Machacar el botón es la mejor táctica | Una sola entrada: tocar encadena el combo y mantener **repite golpes**. No hay golpe pesado, cargado, contraataque, golpe tras esquiva ni golpe en carrera (correr sólo suma un 10 %). |
| A4 | El aguante no limita | Se recupera a 20/s (quieto) **también mientras golpeas**: un combo de espada (7 por golpe, ~2 golpes/s) casi no gasta. |
| A5 | El bloqueo no es una decisión | El escudo para **solo** y de frente, sin pulsar nada. No hay guardia activa, ni parada a tiempo, ni contraataque. Las armas no bloquean. Los ataques de las criaturas no distinguen entre bloqueables y los que hay que esquivar. |
| A6 | La esquiva es igual con cualquier equipo | Mismos 13 m/s, 0,32 s y 0,26 s de invulnerabilidad; el peso sólo cambia el coste. Durante la esquiva sólo se comprueban muros (las criaturas se atraviesan hasta que los cuerpos sólidos las separan). Esquivar justo a tiempo no da nada (existe `onDodged` pero no premia). |
| A7 | Del paseo al combate no hay transición | La guardia (`stance`) sólo aparece 0,9 s después de golpear: con una criatura encima, el personaje sigue en postura de paseo y no se orienta hacia ella. |
| A8 | Las criaturas se amontonan delante | Las que esperan turno sólo retrasan su ataque y siguen viniendo en línea recta; los cuerpos sólidos las apilan delante del jugador. |
| A9 | Sin fijación de objetivo | La cámara es buena explorando (C0), pero en combate contra varios no hay forma de centrarse en uno. |
| A10 | Mandos | ATACAR, ESQUIVA, SALTAR, USAR, CORRER y 4 ranuras. No hay sitio para más botones; lo nuevo tiene que ser contextual (mantener, combinar). |

## Plan (entregas)

- **E1 · Núcleo del combate**: golpes como **arcos del arma** (un solo dato que mueve el brazo con IK y del que sale el impacto: la hoja barre, choca con los muros y daña al cruzarse con el cuerpo de la criatura); ligero, pesado (mantener), contraataque, golpe tras esquiva y en carrera; guardia activa (mantener ESQUIVA), parada a tiempo y rotura de guardia; ataques imbloqueables; esquiva según el peso (paso, voltereta), con colisión con criaturas y esquiva perfecta; aguante con pausa de recuperación; sensación de impacto según el arma; criaturas que rodean en vez de apilarse; postura de combate automática; arquitectura de acciones y modificadores para la 7B.
- **E2 · Visual y control**: posturas de golpe por familia verificadas con capturas, arco, fijación de objetivo opcional, cámara de combate y mandos.
- **E3 · Pruebas y publicación.**
