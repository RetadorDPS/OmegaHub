# Misión 4.1 — Locomoción, cámara, resistencia y progresión

Todo se hizo sobre el juego existente (mismo motor three.js r169, mismo mapa,
mismas mecánicas). No se ha eliminado ningún sistema. Daño, economía, XP y
dificultad de los Grievers no se han tocado; sí cambian, porque lo pide la
misión, las velocidades de caminar y la curva de resistencia por nivel.

## 1. Qué fallaba (inspección del código)

| Síntoma | Causa encontrada |
|---|---|
| El corredor «patinaba» | La orientación del cuerpo **era** la de la cámara (`p.dir`). Moverse a la derecha o hacia atrás desplazaba un cuerpo que seguía mirando al frente. |
| Caminar lento e impreciso | La velocidad crecía con lo que se empujaba el joystick: casi toda la zona de caminar era «paseo» (0,1–1,07 m/s). |
| Correr pedía arrastrar fuera del círculo | La carrera completa llegaba con un empuje de 1,1–1,3 (fuera del aro). |
| Se gastaba aguante contra un muro | El gasto no miraba si de verdad avanzabas. |
| Subir de nivel rellenaba la barra | `progress.js` hacía `stamina = maxStamina`. |
| La resistencia crecía casi lineal con el nivel | En el nivel 30 se corría unos 44 s seguidos. |

## 2. Qué se ha hecho

### Locomoción (`src/locomotion.js`, nuevo, y `src/player.js`)
* Separados: **dirección del joystick**, **orientación del cuerpo** (`p.body`),
  **dirección de la cámara** (`p.dir`), **velocidad física** (`vx, vy,
  speedNow`) y **estado de animación** (`locoState`: idle, walk, trot,
  sprint, crouch, blocked, back, strafe).
* **Explorando**: el cuerpo gira hacia donde apunta el joystick, con un giro
  suave exponencial y de velocidad máxima limitada (12,5 rad/s; 10,5 rad/s
  andando), independiente de los FPS. Atrás significa media vuelta y
  caminar hacia la cámara. Mientras gira mucho, frena y pivota en lugar de
  deslizarse.
* **Guardia** (arco tensado, golpe en curso y 0,9 s después, o primera
  persona): el cuerpo mira a la mira o al golpe. Se puede ir de lado (×0,82)
  o hacia atrás (×0,62).
  - La biblioteca gratuita de animaciones (UAL, CC0) no trae clips de paso
    lateral ni hacia atrás. Por eso en `actor3d.js` las **caderas giran hacia
    donde vas** y el tronco se contrarrota para seguir mirando al frente.
  - Hacia atrás, **la fase de la zancada retrocede**, así que los pies no
    patinan y las pisadas suenan también al retroceder (`audio.js`).
* **Sincronía animación–velocidad**: la zancada avanza con la velocidad
  **real** (lo que se desplaza de verdad). Contra un muro, el estado pasa a
  `blocked`, no se corre en el sitio y no se gasta aguante. La mezcla
  Walk→Jog se movió a 2,3–3,2 m/s para que caminar a 2,0 m/s sea un paso
  limpio.
* Salir de un callejón: basta tirar del joystick hacia atrás; la cámara no
  se toca.
* Inclinación en curvas y voltereta: ahora se calculan respecto al cuerpo
  (`actor3d.js` y `character3d.js`), por segundo y no por fotograma.

### Joystick de tres velocidades (`src/input.js`, `styles.css`)
* Zonas del radio:

  | Empuje | 0–12 % | 12–58 % | 58–88 % | 88–100 % |
  |---|---|---|---|---|
  | Marcha | reposo | caminar | trotar | correr |

* Histéresis de ±3,5 %: el temblor del dedo en una frontera no cambia de
  marcha.
* Caminar: 2,0 m/s. Es un 13,6 % más que el máximo táctil anterior
  (≈1,76 m/s). Solo los primeros 10 % de la zona suben desde 1,1 m/s, para
  poder dar pasos cortos.
* Trotar y correr se mantienen en 5,8 y 8,1 m/s.
* Las diagonales están normalizadas: el joystick da una dirección unitaria y
  la marcha la decide la zona.
* Dos aros finos dentro de la base marcan el 58 % y el 88 %. El aro de la
  zona activa se ilumina. Agotado, el mando se ve apagado.
* No hace falta ningún botón para correr. El botón opcional sigue
  funcionando.
* Teclado: caminar (W/A/S/D) a 2,0 m/s, que antes era 3,2; trotar con V;
  correr con Mayús.

### Resistencia (centralizada, por segundo)
* Gasto: trotar 2,34/s y correr 7,8/s, multiplicados por la eficacia (si no
  avanzas, no gastas).
* Recuperación: quieto 20/s y caminando 12/s.
* Agotamiento:
  - la velocidad cae **progresivamente** hacia caminar en lugar de cortarse
    de golpe;
  - se puede seguir andando;
  - la barra se atenúa y el joystick se apaga;
  - suena el evento `player.exhausted`.
* Vuelta a correr: al 40 % aunque mantengas el dedo a fondo, o al 25 % (como en la v15.1) si
  aflojas a caminar (el «rearme»).
* La respiración sigue el **porcentaje** de aguante, no el valor absoluto.
  Así no cambia al subir de nivel.

### Progresión
* Máximo por nivel:

  `máx = 100 × (1 + 0,8 × (L−1)/(L−1+16))`

  Es creciente, con incrementos decrecientes, y se guarda con decimales.
* La recuperación **no** escala con el máximo.
* Los modificadores tienen tope: máximo ×0,85–1,25, gasto ×0,7–1,3 y
  recuperación ×0,6–1,4.
* Subir de nivel **no** rellena la barra. Se conserva el valor absoluto,
  limitado al nuevo máximo.
* Tabla completa, generada desde el mismo código: `node tools/loco-table.mjs --md`.

| Nivel | XP total | Máx. | Recup. quieto/s | Recup. andando/s | Gasto trote/s | Gasto carrera/s | Carrera hasta agotar (s) | Trote hasta agotar (s) | Volver a correr (30 %) quieto (s) | Lleno quieto (s) | Lleno andando (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 100.0 | 20.0 | 12.0 | 2.34 | 7.80 | 12.8 | 42.7 | 1.5 | 5.0 | 8.3 |
| 2 | 45 | 104.7 | 20.0 | 12.0 | 2.34 | 7.80 | 13.4 | 44.7 | 1.6 | 5.2 | 8.7 |
| 3 | 123 | 108.9 | 20.0 | 12.0 | 2.34 | 7.80 | 14.0 | 46.5 | 1.6 | 5.4 | 9.1 |
| 5 | 336 | 116.0 | 20.0 | 12.0 | 2.34 | 7.80 | 14.9 | 49.6 | 1.7 | 5.8 | 9.7 |
| 10 | 1089 | 128.8 | 20.0 | 12.0 | 2.34 | 7.80 | 16.5 | 55.0 | 1.9 | 6.4 | 10.7 |
| 15 | 2066 | 137.3 | 20.0 | 12.0 | 2.34 | 7.80 | 17.6 | 58.7 | 2.1 | 6.9 | 11.4 |
| 20 | 3217 | 143.4 | 20.0 | 12.0 | 2.34 | 7.80 | 18.4 | 61.3 | 2.2 | 7.2 | 12.0 |
| 25 | 4514 | 148.0 | 20.0 | 12.0 | 2.34 | 7.80 | 19.0 | 63.2 | 2.2 | 7.4 | 12.3 |
| 30 | 5939 | 151.6 | 20.0 | 12.0 | 2.34 | 7.80 | 19.4 | 64.8 | 2.3 | 7.6 | 12.6 |

### Cámara híbrida (`src/render3d.js`, `src/player.js`)
* Sigue al corredor con suavidad y se puede girar a mano como siempre.
* Ayuda de cámara en Ajustes: **desactivada / suave (por defecto) / completa**.
  - Solo actúa si llevas 0,6 s sin girar a mano.
  - **No cambia la referencia del joystick mientras lo sujetas**: medido, la
    cámara giró 84,8° y el rumbo varió 0,0°.
  - Corriendo hacia la cámara, la suave no gira (0,4°). La completa espera
    1,2 s y gira a 0,7 rad/s como máximo, hasta que la diferencia baja de
    unos 70°.
* Distancia (75–130 %) y **altura** (80–125 %) ajustables.
* Colisiones:
  - se lanzan 5 rayos (centro, izquierda, derecha, arriba y abajo), una
    aproximación a un «spherecast»;
  - después del suavizado, un **guardián** comprueba el tramo
    personaje→cámara: si choca con un muro, una puerta o el Acantilado, la
    cámara se acerca al punto libre;
  - la cámara nunca baja de 0,3 m sobre el suelo.
* En un hueco estrecho, la cámara sube hasta 0,35 m para mirar por encima
  del hombro. En guardia se acerca un 10 % y baja un poco para encuadrar.

### Para el cooperativo (M4.3)
`locoSnapshot(p)` devuelve el estado mínimo para dibujar a un compañero
(posición, cuerpo, velocidad, marcha, estado y fase de zancada). Ocupa unos
111 bytes en JSON.

### Contador de FPS (petición durante la misión)
* Se muestra bajo el minimapa, pequeño y sin recibir toques.
* Cuenta los fotogramas reales cada 0,5 s.
* Color: verde ≥ 50, ámbar 30–49, rojo < 30.
* Se activa o desactiva en Ajustes → «Mostrar FPS».

## 3. Investigación: three.js, camera-controls, rapier.js

| Biblioteca | Qué aporta | Decisión |
|---|---|---|
| **three.js** (MIT, ya en uso) | `Raycaster` contra mallas, `AnimationMixer` con pesos y `timeScale`. | Se usa: rayos de cámara y mezcla de clips por velocidad real. |
| **camera-controls** (yomotsu, MIT) | Cámara orbital con amortiguación (`smoothTime`), «dolly» y colisión con `colliderMeshes` usando rayos desde las esquinas del plano cercano. | **No se añade**: está pensada para órbita con ratón o gestos, no para seguir a un personaje con ayuda. Se adoptan sus ideas: amortiguación exponencial, varios rayos con volumen y comprobación tras el suavizado. |
| **rapier.js** (Apache-2.0) | `KinematicCharacterController`: deslizar por muros, escalones y ajuste al suelo. | **No se añade**: es un binario WebAssembly de más de 1 MB y duplicaría el sistema de colisión por rejilla, que ya resuelve deslizamiento y esquinas. Cambiar el motor de física sin autorización está fuera del alcance. |

## 4. Pruebas (`tools/test-loco.mjs`, juego real en Chrome sin pantalla)

Son pruebas **automáticas en un navegador sin pantalla con renderizado por
software** (SwiftShader). **No se ha probado en un móvil físico.** El tiempo
se avanza a mano con un `dt` fijo para que sea reproducible. Salida
completa: `docs/m41/test-loco.log`.

| Prueba | Resultado medido |
|---|---|
| 8 direcciones (cámara fija) | Cuerpo ±0,0°, avance ±1,4°, la cámara no se mueve. Las diagonales recorren lo mismo que las rectas (0,997). |
| Media vuelta (180°) | Gira en 0,30 s, se desliza 0,12 m y camina 2,54 m hacia la cámara. |
| Callejón sin salida real (sacado del laberinto lógico) | Contra el fondo: 100 % bloqueado, 0,00 m de avance, aguante +43,9 (no gasta), zancada +0,00 en 3 s. Sale 3,51 m tirando hacia atrás sin tocar la cámara. |
| Muro en diagonal | Se desliza a 0,91 m/s. |
| Tres velocidades | Reposo al 5 %. Caminar 1,91 / 2,0 / 2,0 m/s (al 20 / 40 / 55 %). Trotar 5,8. Correr 8,1. |
| Histéresis | Tabla de zonas correcta; 0 cambios de marcha con un temblor de ±2 % en la frontera. |
| Agotamiento | A los 13,0 s de carrera. Velocidad 6,72 m/s al agotarse → 5,11 a los 0,25 s → 2,15 a los 2 s. Sigue andando y la barra se marca como «cansada». |
| Rearme | Al 40,0 % con el dedo a fondo; al 25,8 % aflojando a caminar. |
| 30 / 60 / 120 FPS | Distancia 7,51 / 7,52 / 7,52 m. Giro 170,6° / 170,5° / 170,5°. Gasto 8,20 / 8,06 / 7,97. |
| Guardia hacia atrás | Estado `back`, 2,39 m mirando al frente, zancada al revés el 100 % del tiempo, 4 pisadas en 2 s. |
| Guardia de lado | Estado `strafe`, 2,34 m sin girar el cuerpo. |
| Niveles | Máximo 100 → 104,7 → 116 → 128,8 → 143,4 → 151,6. Incrementos por nivel 4,71 → 0,81. Subir de nivel (directo o por XP) no rellena. Recuperación fija en 20/s. Modificadores con tope. |
| Ayuda de cámara | Suave: la cámara giró 84,8° y el rumbo del joystick varió 0,0°. Corriendo hacia la cámara: 0,0° (suave) y 0,70 rad/s como máximo (completa). |
| Colisión de la cámara | 40 posiciones al azar × 40 fotogramas, con un giro brusco: **0 de 1600** fotogramas con algo entre el personaje y la cámara. Altura mínima 1,45 m; 15 correcciones del guardián. |
| Partidas antiguas | Cargan. El cuerpo se alinea con la cámara. Un aguante de 500 se ajusta al nuevo máximo. El estado instantáneo no se guarda. |
| Estado para el cooperativo | 112 bytes. |

### Fallos encontrados por las pruebas y corregidos en esta misión
* **Agotarse cortaba la carrera de golpe** a velocidad de caminar: el límite
  de cansancio actuaba como techo y no como suelo. Ahora la velocidad cae
  poco a poco.
* **El gasto dependía de los FPS** (hasta un 10 %). Había dos causas:
  - la posición avanzaba con la velocidad del final de cada paso; ahora usa
    la media del paso;
  - al pivotar en seco, el aguante pasaba de gastarse a recuperarse de
    golpe; ahora el paso de uno a otro es continuo.
* **La marca de «bloqueado» parpadeaba** con el temblor contra el muro. Ahora
  tiene histéresis y la zancada se congela mientras dura.
* **La dirección del último golpe se quedaba guardada** después del ataque.
  Lo detectó la prueba de jugabilidad: un escarabajo no recibía el golpe.
  Ahora se borra al acabar la guardia.
* **Equilibrio de la Huida.** Con un rearme del 60 % la Huida dejaba de ser
  superable, así que el rearme vuelve a los valores de la v15.1: 25 %
  aflojando el dedo y 40 % manteniéndolo. El piloto automático de la prueba
  ahora afloja el dedo al agotarse, usando la mecánica nueva.

### Antes y después (`_tmp/loco-baseline.mjs`, joystick táctil, 1,5 s desde parado)

| Empuje | 0,2 | 0,4 | 0,6 | 0,7 | 0,9 | 1,1 (fuera del aro) |
|---|---|---|---|---|---|---|
| Antes (m/s) | 0,10 | 0,52 | 1,07 | 3,65 | 4,96 | 5,61 |
| Después (m/s) | 1,84 | 1,93 | 1,93* | 5,61 | 5,61* | 7,83 |

\* En este script, el empuje de 0,6 y el de 0,9 conservan la marcha
anterior por la histéresis: 0,6 sale de caminar (0,58 + 0,035) y 0,9 sale de
trotar. Empezando desde parado, 0,6 trota y 0,9 corre (ver la tabla de
histéresis de la prueba).

La carrera larga choca con un muro en ambas versiones:
* **antes**, se agotaba a los 13,7 s aunque estuviera parado contra la
  pared;
* **después**, no se agota porque contra el muro no se gasta.

### Regresión (todas en el juego real, mismo navegador sin pantalla)
| Prueba | Resultado |
|---|---|
| test-loco (nueva) | Todo correcto |
| test-escape (V22) | Todas OK. El piloto afloja el dedo al agotarse. |
| test-v19 | Todas OK |
| test-gameplay | 0 fallos y 0 errores JS, tras corregir la dirección del golpe |
| test-audio | Todo correcto |
| test-world | Todo OK |
| test-ai | Todo correcto. Se actualizó la velocidad esperada al caminar: 3,2 → 2,0, un cambio pedido por la misión. |
| test-mobile | 0 errores JS |
| test-singlefile | 0 errores JS. `locomotion.js` añadido a `MazeRunner.html`. |
| test-occlusion | La oclusión no cambia la imagen |
| test-expedition | Expedición completa sin fallos |

## 5. Lo que queda pendiente o no se ha verificado
* No hay clips reales de paso lateral ni hacia atrás. Es una solución
  procedimental (giro de caderas, zancada inversa). Si se añaden clips CC0
  de ese tipo, `actor3d.js` ya tiene el lugar para mezclarlos.
* No se han medido FPS en dispositivos físicos.
* El contador de FPS muestra lo que mide el navegador de quien juega.
