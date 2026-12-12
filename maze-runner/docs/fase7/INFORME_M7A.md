# Informe de la misión 7A: combate avanzado, realismo físico y control del personaje

Encargo: `docs/continuidad/misiones/M07_A_combate_avanzado.md`. Auditoría previa: `docs/fase7/AUDITORIA_M7A.md` (A1–A10). Checkpoints: `docs/continuidad/checkpoints/M07A.md`.

Rama `claude/funny-edison-k3a4i4`. Punto de partida `568bdee` (`sw.js` `f6c2`), que queda como versión recuperable.

## 1. Resumen

El combate deja de ser «animación genérica + cono de daño». Ahora **cada golpe es el recorrido real del arma** (`src/strikes.js`): el mismo dato mueve los brazos con IK y produce el impacto. La hoja barre, choca con los muros y solo daña si cruza el cuerpo de la criatura.

Sobre eso hay decisiones de verdad:
- golpe ligero o pesado cargado;
- guardia, parada a tiempo y contraataque;
- esquiva según el peso del equipo;
- aguante que no se recupera mientras luchas;
- ataques imparables avisados en rojo;
- criaturas que se turnan y rondan en lugar de atacar todas a la vez.

Todo con los mismos botones de antes.

## 2. Qué se hizo, punto por punto

| Punto del encargo | Hecho | Dónde |
|---|---|---|
| 1 Auditoría | Diez causas estructurales (A1–A10) con capturas antes/después. | `docs/fase7/AUDITORIA_M7A.md`, `tools/shots-m7a.mjs` |
| 2 Agarre profesional con IK | Arcos de golpe por familia (1 mano, 2 manos, puños, daga) que mueven el brazo con IK de dos huesos; muñecas ≤ 80°; sin atravesar el cuerpo (795 posturas, dos cuerpos). Explorando, el arma va baja y relajada: una mano de −38° a −62°; hachas y martillos grandes con una mano al costado; mandobles a dos manos en diagonal baja. La segunda mano vuelve en guardia, bloqueo y golpe. | `src/strikes.js`, `src/grips.js`, `src/data/grips.js` |
| 3 Colisiones físicas reales | Cuerpos sólidos separados de los volúmenes de impacto. Durante la esquiva el jugador sigue ocupando sitio (nadie lo atraviesa). La hoja se frena en los muros (`stoneSeg`, a la altura de cada punto) y nada recibe daño tras un muro fino (`stoneBetween`). | `src/bodies.js`, `src/combat.js` |
| 4 Movimiento natural en combate | Postura de combate automática con una criatura cerca: orientación hacia ella y velocidades de guardia. Paso del golpe ajustado al objetivo (`stepFor`): la punta llega, sin alcances mágicos. | `src/player.js`, `src/combat.js` |
| 5–6 Ataques | Tocar = ligero (combo); mantener = pesado cargado (tabla `HEAVY` por familia, con aplomo en las pesadas). Contraataque tras parada o esquiva justa. Golpe tras esquiva y en carrera. Daño solo si el arma llega. | `src/combat.js` |
| 7 Identidad por familia | Daga rápida y de estocada; espada equilibrada; hacha y martillo lentos, con aplomo y que rebotan en los muros; lanza y bastón de alcance; escudo con la mejor guardia. Guardia, parada y esquiva propias. | `HEAVY`, `GUARD`, `MOVES`, `DODGES` |
| 8 Combinaciones | Ventanas de entrada en la recuperación; ligero→ligero, ligero→pesado, parada→contraataque, esquiva→golpe. Coste de aguante y recuperación: no hay cadenas infinitas. | `src/combat.js` |
| 9 Esquivas | Voltereta, paso lateral (en guardia) y paso atrás; distancia, duración e invulnerabilidad según el peso (`DODGES`). Se puede esquivar a tiempo. | `src/combat.js`, `src/actor3d.js` |
| 10 Bloqueo, parada, guardia rota, imparables | ESQUIVA sin dirección = guardia. Subirla justo antes del golpe = parada (ventana × dificultad), con chispas, hitstop, sonido propio y vibración. Bloquear gasta aguante; sin aguante la guardia se rompe. Ataques `unblock`/`shieldOnly` marcados en rojo. | `src/combat.js`, `src/entities.js`, `src/combatfx3d.js` |
| 11 Sensación de impacto | Hitstop y retroceso según el arma, chispas en los muros, sonidos (golpe, choque, parada) y vibración opcional (golpe, pesado, bloqueo, parada, muerte). | `src/combat.js`, `src/audio.js`, `src/haptics.js` |
| 12 Criaturas | Respiro entre ataques por dificultad (`ATK_GAP`): sus golpes no coinciden. Las que esperan turno rondan a 2,8–3,6 m. Aviso visual (rombo ámbar o rojo «!»). | `src/data/difficulty.js`, `src/rules.js`, `src/entities.js` |
| 13 Arco | Revisado con capturas de cerca: agarre, cuerda, flecha encajada, anclaje en la mandíbula y suelta, correctos. Nuevo: disparo **rápido** (poca tensión: sale antes y se desvía) frente a **preparado** (a tope ≥ 0,25 s: aviso, anillo brillante, ×1,18 y exacto); mantenerlo demasiado cansa. El joystick de apuntar adapta su radio al hueco hasta el borde. Multitáctil (andar, apuntar y disparar a la vez) comprobado en `test-controls6b`. | `src/combat.js`, `src/input.js` |
| 14 Cámara | Solo tercera persona. Encuadra al rival (o a la criatura fijada). Con criaturas grandes se separa y sube. Fijación de objetivo **opcional**: doble toque en la zona de cámara, L o rueda del ratón. Mover la cámara a mano siempre manda. | `src/render3d.js`, `src/combat.js` |
| 15 Pasillos estrechos | Tajos anchos convertidos en estocada o tajo vertical cuando el sitio es estrecho. Las armas pesadas rebotan en los muros. La cámara se acerca y sube (C0). | `src/combat.js` |
| 16 Aguante | Golpes, pesado, esquiva y bloqueo gastan aguante; no se recupera mientras golpeas, esquivas o justo después (`stamPause`); ventanas de parada y respiro de las criaturas según la dificultad. | `src/combat.js`, `src/data/difficulty.js` |
| 17 Mandos | Ningún botón nuevo: todo es contextual (mantener, con o sin dirección, doble toque). Hueco reservado `#skillSlots` para la 7B (vacío, invisible). Pistas la primera vez que aparece cada situación. Ayuda actualizada. | `index.html`, `styles.css`, `src/combat.js` |
| 18 Animaciones | Investigación y licencias: no se añade nada nuevo. Se mantienen los clips CC0 de Quaternius y la capa de IK propia. | `docs/fase7/ANIMACIONES_M7A.md` |
| 19 Arquitectura para la 7B | `src/combatkit.js`: modificadores por fuente (`mod`), recargas, efectos y registro de habilidades. El combate ya los consulta (daño, pesado, aturdimiento, aguante, velocidad, guardia, parada, esquiva, contraataque, tensado y daño del arco). No se guardan en la partida. | `src/combatkit.js`, `src/save.js` |
| 20 Rendimiento | Barrido por subpasos solo durante el impacto; línea de visión de la fijación cada 0,25 s; contexto de cámara 8 veces por segundo; reserva fija de 5 rombos. Sin medir en un móvil físico. | — |
| 21–22 Pruebas y publicación | Ver §3 y §4. | — |

## 3. Pruebas

> Distinción obligatoria: todo lo de aquí son **pruebas automáticas** (Node y Chrome sin pantalla, con SwiftShader). **Nada se ha probado en un móvil físico.**

- Nueva `tools/test-combate.mjs`: 39 comprobaciones (impacto real, muro, pesado, combo, guardia, parada, contraataque, guardia rota, imparables, esquivas por peso, invulnerabilidad, sin atravesar, aguante, turnos de 4 criaturas, aviso visual, pasillo estrecho, base 7B, arco rápido/preparado/cansancio, joystick junto al borde, fijación).
- `test-grips` 34/34 (con las nuevas posturas de exploración y la segunda mano en guardia), `test-arsenal` en verde, `test-bowpad` 7/7, `test-controls6b` 17/17 ×3.
- **Regresión completa** (48 `tools/test-*.mjs` en serie, script fuera del repo; registros en `_tmp/regr7a/`, que no se suben): todo en verde salvo los casos de abajo, todos resueltos o explicados:
  - `test-gameplay` · Pálido «salta … y ataca»: **fallo del arnés que destapó la 7A**. La prueba movía al Pálido con el reloj de la partida parado, y la primera embestida fallida retenía para siempre el turno de ataques nuevo (`rules.attackSlotFree`: respiro `ATK_GAP` entre ataques). En el bucle real el tiempo avanza y el turno caduca. La prueba ahora avanza `game.time` como el bucle real: 64/64 dos veces seguidas.
  - `test-gameplay` · «Esquivar a tiempo evita el golpe»: falló **una vez** mientras corría otra prueba a la vez (máquina cargada). La prueba pulsa ESQUIVA en cuanto ve la fase de golpe, que es una carrera con el fotograma. Aislado, 8 de 8; en la regresión y en dos repeticiones, verde. No se ha tocado.
  - `test-criaturas` · director «paso liebre»: **fallo real del juego, de la 6C** (la 6C publicada fallaba igual con el mundo de hoy). `behaviors.preyTick` llevaba todo el movimiento de las presas y nunca leía el destino del director: la liebre daba saltitos junto a su casa. Ahora va a saltos por la ruta A* hasta el sitio (de 80 m a 14 m de ti en 25 s).
  - `test-criaturas` · director «olfato carroñero» (intermitente): **fallo de la prueba**. Su bucle movía las criaturas sin reponer el presupuesto de A* (`nav.frame`, que el bucle real llama cada fotograma) y las rutas quedaban aplazadas para siempre. Arreglado: 40/40 en 2 de 2 y los dos casos forzados en verde.
  - `test-parkour` · «Salto en movimiento»: **fallo de la prueba, de la 6C** (igual con la 6C y el mundo de hoy): a 6 m de la fogata había algo sólido a 1,5 m. Ahora busca una pista libre de 6 m: 47/47.
  - `test-perf` · tiempo de carga (partida 34 s > 30 s): fue mientras yo corría dos pruebas a la vez. Sola: página 7,8 s, título 11,1 s, partida 24,3 s; verde.
  - `test-biomes` · fugas de geometría: falló una vez por +18 (tolerancia 12) y pasó al repetir (632 → 623; hoy 638 → 681 → 680). Intermitente, ya conocido.
  - `test-xnav` · «ninguna criatura dentro de un muro»: falló **una vez de cuatro** (un acechador, `r02.s02.c2`, rozando el borde de un muro en (463,98; 47,82)). Las otras tres pasaron, y la 6C también pasó hoy. La ronda nueva de la 7A mueve con la misma comprobación de colisión que el resto y en esta prueba el jugador no esquiva, así que no hay ningún cambio de la 7A que lo explique. **Queda abierto como intermitente (P-M7A-1).**
- `test-oldsave`: partida guardada con la 6C (`568bdee`) y con la M4 (`95cfc79`) y continuada con la 7A: 9/9 en las dos (mundo y Región 1 idénticos, nada perdido, se vuelve a guardar).
- `test-sectors` (Región 1 sin cambios), `test-world`, `test-nav`, `test-coop` 26/26, `test-coop-slots` 7/7, `test-squad`, `test-eco` 32/32, `test-ecolargo` 24/24, `test-species` 41/41: verde.
- `test-singlefile` 5/5 con el `MazeRunner.html` nuevo (33,3 MB, 155 módulos y 348 recursos).

## 4. Publicación

- Commit desplegado: `95c9f01` → despliegue de producción `dpl_HF59yqqtGPVQhfbShYVeKtaijZmG` (READY).
- Comprobado en producción: `sw.js` sirve `VERSION = 'f7a1'` y `src/strikes.js` (nuevo en la 7A) se sirve.
- APK Android: GitHub Actions run 48984857540 (commit `95c9f01`) correcta.
- Enlace público: https://maze-runner-laberinto.vercel.app
- Versión recuperable anterior: 6C (`70edf0a`/`568bdee`, `dpl_J2S97B14S3ZaCd6EQtrPqb6ozkVv`, `f6c2`).
- `MazeRunner.html` (un solo archivo) regenerado en el mismo commit.

## 5. Límites y pendientes conocidos

- **Sin dispositivo físico.** No se ha medido ni el rendimiento real ni el tacto en un teléfono.
- **El doble toque para fijar** está pensado para no chocar con mirar arrastrando: toque < 260 ms, < 12 px, dos toques en < 380 ms y a < 60 px. Hay que confirmarlo en un móvil de verdad.
- **IK de pies en desniveles:** no se ha hecho (ver `ANIMACIONES_M7A.md` §2).
- **La semilla del mapa es la fecha:** las pruebas que buscan un sitio (muro, pasillo) cambian de un día a otro. `test-combate` ya acepta los dos resultados válidos del muro.
- **`test-controls6b`:** los toques cortos pausan solo el dibujo 3D durante el toque. Con SwiftShader, un fotograma de ~300 ms convertía un toque de 90 ms en «mantenido».
