# Informe · Misión 5B: supervivencia, parkour y mapa interactivo (con el anexo del minimapa)

> **Etiquetas de evidencia.**
> - **[auto]**: prueba automática en Chrome sin cabeza (SwiftShader, sin GPU) de este entorno, o en Node.
> - **[captura]**: imagen generada y revisada a ojo por el agente.
> - **[no probado]**: nadie lo ha comprobado todavía.
>
> **Nada de esta misión se ha probado en un móvil físico.**

Auditoría previa (valores de partida, sacados del código): `docs/fase5/AUDITORIA_M5B.md`. Arquitectura: ADR-017 en `docs/fase1/DECISIONES.md`.

## 1. Qué se ha hecho

### 1.1 Movimiento contextual (`src/moveset.js`, `src/player.js`, `src/input.js`, `src/controls.js`)
- **Altura del jugador** (`p.z`, `p.vz`) con gravedad, *coyote* (0,12 s) y búfer de salto (0,16 s). La máquina de estados va `ground → air → vault | mantle | hang → ledgeUp | climb`, con un solo estado a la vez y trayectorias continuas, sin teletransportes.
- **Salto:** unos 0,6 u desde parado y 2,4 u de avance en movimiento. Cuesta 6 de aguante. Agotado, el salto es más corto (0,29 u).
- **Acción contextual con la misma tecla o botón:**
  - **superar** un obstáculo de hasta 1,25 m;
  - **subir** a un borde de hasta 1,35 m;
  - **agarrarse** a un borde de hasta 2,35 m y subirlo;
  - **escalar** solo las caras marcadas, que se reconocen por sus asideros, cuerdas o enredaderas.
- En el móvil, el botón **SALTAR** (nuevo) cambia de icono según lo que haya delante.
- **Agacharse:** bajo un techo bajo no puedes levantarte; aparece el aviso «No cabes de pie».
- **Caídas por tramos:**

  | Altura | Efecto |
  |---|---|
  | Hasta 2,5 m | Frenada, sin daño |
  | 4,5 m | 12 de daño |
  | 8 m | 55 de daño |
  | 4,5 m corriendo | Rueda y recibe la mitad del daño |

- **Armas:** durante las acciones con las dos manos no se ataca; el arma va a su vaina y el arco se destensa.
- **Animaciones:** clips de la biblioteca CC0 que ya estaba en el proyecto (Jump_*, NinjaJump_*, ClimbUp_1m_RM, Roll, Sitting_*), añadidos a `models/anims.glb` con `tools/make-anims.mjs`. No hay recursos nuevos de terceros.
- **Sonido:** cada acción usa sonidos del catálogo CC0 existente (`audio.moveFx`).

### 1.2 Capa de parkour en el mundo (`src/parkour.js`, `src/parkour3d.js`, `src/pkgame.js`)
- **Contenido:** 176 volúmenes con la semilla de las pruebas: obstáculos bajos, plataformas, pasos bajos con techo y piedras en el pantano.
- **Plantillas por bioma:** bosque, pantano, ruinas, cavernas, fortaleza y pradera.
- **Azar propio:** la Región 1 y su azar no cambian. En el Área solo hay un campo de entrenamiento (torre, tronco y cobertizo).
- **Lo que hay repartido por el mundo:**
  - 103 sitios;
  - **7 refugios con fogata** en 5 biomas (antes había 2);
  - **23 cofres**, 17 de ellos en alto y 6 escondidos tras un paso bajo;
  - **5 miradores** que cartografían lejos, pero solo lo que se ve.
- **Bloqueo según quién se mueve:**
  - el Griever común salta lo bajo;
  - el **Bruto** no salta ni repta;
  - el Escupidor no repta;
  - nadie atraviesa una plataforma.

  Así salen solas las **rutas de escape**: obstáculos de pasillo en los 6 biomas.
- **Dibujo:** se construye cerca y se libera lejos, con geometrías fusionadas. Las caras escalables siempre llevan asideros visibles. La cámara de tercera persona se queda bajo los techos bajos para que se vea al personaje agachado.

### 1.3 Supervivencia
- **Persecuciones:**
  - como mucho `maxAttackers + 2` perseguidores a la vez (4, 5, 5 y 6 según la dificultad);
  - como mucho `2 + maxAttackers/2` cazadores nocturnos (3, 3, 3 y 4);
  - el resto busca, sin converger todos a la vez.
- **En alto,** fuera del alcance cuerpo a cuerpo, no te golpean y acaban dejándote (en la prueba, a los 10,5 s).
- **El Bruto:**
  - vida ×1,9 → **×1,55**;
  - coraza frontal ×0,35 → **×0,55**, y **se agrieta** tras 4 golpes bloqueados: 3,5 s de daño completo, con aviso;
  - espalda ×1,25;
  - recuperación de su pisotón ×1,6.
- **Descanso junto al fuego** (el del Área o el de cualquier refugio):
  - aguante +80/s;
  - vida +(2 + 2,5 % de la vida máxima)/s;
  - el tiempo pasa ×4.
  - Nunca con una amenaza cerca: si aparece una, te levantas de un salto.
- **Piedra** (tecla K o acción rápida): el ruido de su caída atrae a los Grievers a ese punto.
- **Etiquetas** de los personajes más pequeñas al hablar.

### 1.4 Mapa interactivo (`src/mapview.js`, `src/minimap.js`, `src/ui.js`) y el anexo del propietario
- **El minimapa pequeño se quita.** El del HUD es ahora la versión intermedia, semitransparente.
- **En Ajustes:**
  - tamaño (60–160 %);
  - opacidad del minimapa (30–100 %);
  - alcance (16–70 m);
  - opacidad del mapa completo.
- **El alcance del minimapa** también se cambia **con dos dedos** sobre él, y se guarda.
- **Mapa completo:**
  - un toque en el minimapa lo abre **sin pausar**;
  - el joystick sigue funcionando y el jugador camina con el mapa abierto;
  - es **semitransparente** (72 % por defecto) y ocupa un lado de la pantalla, así que el juego se sigue viendo;
  - mientras está abierto, el minimapa, que queda debajo, se oculta, y la ✕ de esa misma esquina lo cierra.
- **Gestos del mapa completo:**
  - zoom con dos dedos o con la rueda;
  - arrastre con el dedo o el ratón;
  - ⌖ centra en el jugador y **lo sigue mientras camina**;
  - ▣ muestra todo lo cartografiado.
- **Marcadores:**
  - 8 tipos (entre ellos cofre y duda);
  - máximo 40;
  - solo sobre lo ya visto;
  - tocar uno lo quita;
  - más grandes y con borde;
  - en el minimapa, los que quedan fuera de vista se pegan al borde.
- **Lo que se ve se pinta:** un cono frontal de largo alcance pinta en el mapa el final de un pasillo que el jugador ve, sin tener que recorrerlo.
  - Llega a 60 m de día; de noche, 24 m con linterna y 7 m sin ella; bajo tierra, 20 m con linterna y 6 m sin ella.
  - Lo limitan la niebla, los muros y las puertas secretas, que siguen sin revelarse.

### 1.5 Guardado
- **Campos nuevos, todos opcionales:**
  - `pk`: cofres saqueados y miradores vistos;
  - `markers`: marcas del mapa, saneadas al cargar.
- El estado del movimiento no se guarda.
- Al cargar una partida antigua, nada queda dentro de una estructura nueva (`_pkSettle`).

## 2. Errores encontrados al verificar (y corregidos)
- **Cofres infinitos el día 0.** El cofre guardaba el día en que se abrió, y el día 0 se leía como «no abierto»: se podía saquear el mismo cofre una y otra vez. Ahora basta con que la marca exista (`pkgame.js`, `parkour3d.js`).
- **El personaje desaparecía bajo un techo bajo** en tercera persona: la cámara quedaba por encima del tejado. Ahora baja por debajo del techo mientras vas agachado. **[captura]** `docs/fase5/m5b/paso_bajo.png`.
- **El mapa completo tapaba el minimapa**, así que ese toque no llegaba a nadie. Ahora el minimapa se oculta mientras el mapa está abierto, y la ✕ (44 px) cierra el mapa desde la misma esquina.
- **Un fotograma de 0 ms se contaba como 16 ms** (error antiguo, de antes de la M5B). `render3d.js` usaba `this._dt || 0.016`, y en JavaScript un 0 cuenta como falso: la cámara de tercera persona, el alabeo y los suavizados avanzaban aunque no hubiera pasado tiempo. Ahora se usa `??` (también en `viewmodel.js`).
- **La prueba de oclusión fallaba con el mundo del 10-12-2026** (5 de 60 casos, hasta un 13 % de píxeles; la versión anterior, EXTRA e5c43ef, fallaba igual). No faltaba nada que el jugador pueda ver; había dos causas:
  - el caso de tercera persona era el error del fotograma de 0 ms: con el reloj de la prueba congelado, la cámara seguía moviéndose entre las dos imágenes que se comparan;
  - los 4 casos de primera persona eran un fallo de la prueba. Colocaba al jugador al azar, a veces a 0,01 u de un muro, algo imposible en el juego (el radio de colisión es de 0,34 u). Con la cámara pegada al muro, su plano cercano lo recorta y se ve a través, mientras que la oclusión cuenta el muro como opaco. Ahora la prueba solo elige sitios a más de 0,45 u de cualquier muro.
  - además, entre un caso y otro el bucle del juego sigue en marcha. Si un sitio caía sobre el vacío del Acantilado, el jugador empezaba a caer y la cámara de los casos siguientes quedaba bajo el suelo (y = −5 u y −15 u). Ahora la prueba descarta las casillas de vacío y reinicia la caída y la altura en cada caso.
  Lo confirmé con imágenes de diagnóstico, rayos contra la escena y la posición real del jugador: tras un fotograma de juego, la colisión lo saca a 0,57 u y el muro vuelve a verse.
- **En la prueba nueva** había fallos del propio arnés, no del juego:
  - códigos de tipo numéricos donde el juego usa texto;
  - el aguante se medía un segundo después del salto, cuando ya se había recuperado;
  - se escribía en una propiedad de solo lectura de las criaturas;
  - en CDP, `touchEnd` suelta los puntos que se le indican, y la prueba soltaba el dedo equivocado.

## 3. Verificación

### 3.1 `tools/test-parkour.mjs` (nueva): 46/46 **[auto]**
Cubre los puntos 1–25, 28 y 29 de §34, más el anexo del minimapa. Los valores medidos están en §1. Puntos destacados:
- **Multitáctil:** joystick y minimapa a la vez. El mapa se abre, el juego sigue en `play` y el joystick sigue pulsado (`moveY = -1`).
- **Con el mapa abierto** el jugador avanza 1,87 u en 1 s.
- **Zoom con dos dedos** en el mapa completo: de 110 u a 32 u.
- **Pellizco en el minimapa:** el alcance pasa de 34 a 16 m y el mapa no se abre.
- **Lo que se ve se pinta:** el final de una visual de 40 celdas se pinta de día y no de noche sin luz.
- **Rendimiento de la capa** (§34.29):
  - construcción en 3,8 ms en el navegador (8–17 ms en Node);
  - 0,16 µs por consulta;
  - 4 de 103 sitios construidos a la vez.

### 3.2 Capturas **[captura]**: `docs/fase5/m5b/`
- **Acciones** (`tools/shots-parkour.mjs`, 0 errores de JS): superar, trepar, agarre, escalar, salto, paso bajo y descanso.
- **Un sitio por bioma:** pradera, ruinas, bosque, fortaleza y pantano.
- **Mapa superpuesto** (`mapa.png`).
- Revisadas a ojo: las posturas encajan con la estructura y las caras escalables tienen asideros.

### 3.3 Regresión integral **[auto]**
La semilla del mundo es la fecha: el 10-12-2026 salió un mundo que destapó fallos que ya existían antes de la M5B. Los comprobé contra la versión anterior (EXTRA, `e5c43ef`, servida aparte con el mundo del mismo día): allí fallaban igual `test-biomes`, `test-occlusion` (los mismos 5 casos) y `test-explore`. Todos se han corregido (ver §2) y la batería completa está en verde:

| Prueba | Resultado |
|---|---|
| `test-world`, `test-sectors` (Región 1 intacta), `test-nav`, `test-slots` | OK |
| `test-parkour` (nueva) | 46/46 |
| `test-explore` | 45/45 (la prueba ahora despierta la criatura que toma prestada) |
| `test-biomes` | OK. La prueba ahora espera a que la carga dinámica suelte los bloques: 12 s de juego y lecturas estables. Antes medía a los 4 s de reloj, solo 2,2 s de juego con SwiftShader. Segunda vuelta: 501 → 497 geometrías, escena idéntica |
| `test-occlusion` | OK: 60 casos, peor diferencia 0,059 % de píxeles; −61 % de llamadas de dibujo y −36 % de triángulos |
| `test-coop-slots`, `test-difficulty` (4 dificultades), `test-runs-server` | OK |
| `test-gameplay` | 64/64 |
| `test-mobile`, `test-m42-ui`, `test-audio`, `test-bowpad` | OK |
| `test-stream`, `test-expansion`, `test-devtools`, `test-xnav` | OK |
| `test-loco` | 49/49 |
| `test-perf` | 9/9 (carga de la partida en 25,1 s con SwiftShader; geometrías estables partida tras partida: 566 → 566 → 566) |
| `test-ai`, `test-cine`, `test-escape`, `test-expedition`, `test-v19`, `test-grips` | OK |
| `test-squad` | 26/26. Los refugios de parkour también cuentan como refugio, y la prueba ahora busca un sitio fuera de ellos para comprobar que fuera no se descansa |
| `test-oldsave` contra E2, M3 y M4 | OK las tres. El cono de visión largo pinta 2 casillas más al cargar; la prueba ahora exige que no se pierda ninguna casilla vista, en vez de una cifra exacta |
| `test-coop` | 25/25 |
| `test-singlefile` (`MazeRunner.html`, 32,5 MB) | 5/5 |

Tras el arreglo del fotograma de 0 ms en `render3d.js` repetí las pruebas de cámara y dibujo: parkour, loco, gameplay, perf, mobile, stream, xnav, v19 y occlusion, todas en verde.

**Los 32 puntos de §34:**
- 1–25, 28 y 29: `test-parkour` y las capturas;
- 26: `test-oldsave` ×3;
- 27: `test-coop`, `test-coop-slots` y `test-squad`;
- 30: despliegue en Vercel;
- 31: `test-singlefile`;
- 32: la APK de GitHub Actions.

Los resultados del 30 y el 32 se anotan en `ESTADO_ACTUAL.md` §2.

## 4. Limitaciones reales
- **Nada probado en un móvil físico.** El multitáctil y los gestos se probaron con eventos táctiles simulados (CDP) en Chrome sin cabeza.
- **No se ha hecho un recorrido jugado de punta a punta por todos los biomas.** Hay capturas de un sitio por bioma y pruebas deterministas de cada acción.
- **La navegación de las criaturas no conoce la capa de parkour.** Un Bruto que choca con un obstáculo de pasillo acaba dándose la vuelta, pero no busca un rodeo inteligente (ADR-017).
- **Los muros del laberinto no se escalan.** Es una decisión de diseño: protege las puertas, los guardianes y la progresión.
- **Con el mapa completo abierto,** arrastrar sobre él mueve el mapa, no la cámara. Los botones táctiles siguen por encima y funcionan, pero para girar la vista hay que arrastrar fuera del mapa o cerrarlo.
- **El alcance de la vista en el mapa** es una aproximación por rayos sobre la rejilla. No usa el dibujo real (vegetación, objetos sueltos).
