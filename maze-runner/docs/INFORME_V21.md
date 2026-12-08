# Informe · v21.0: la película completa (Acantilado, secuencia, cuenta atrás, Ilan y asedio)

Versión anterior recuperable: **v20.0, commit `3ca3870`** (rama
`claude/funny-edison-k3a4i4`). Antes de ella, v19.1 (`04a5949`).

Igual que en el informe de la v20:
**[MEDIDO]** = comprobado en este proyecto con la prueba indicada;
**[ESTIMADO]** = deducción, no medida.
Todo se ha probado en un contenedor Linux con Chrome sin GPU (SwiftShader).
**No se ha probado en ningún móvil real.**

No se ha añadido ningún recurso externo: el Acantilado, el Agujero, el panel,
Ilan (montado con piezas ya incluidas de Quaternius, CC0) y los sonidos nuevos
(sintetizados) son procedurales. El registro de licencias no cambia.

## 1. Qué hay de nuevo

| Sistema | Qué hace en el juego | Archivos |
|---|---|---|
| **El Acantilado** | El sector de la salida termina en un borde sobre el vacío (`T.VOID`, 4 filas). Un camino de losas lleva hasta una plataforma con el **Agujero de los Griever** y su panel. Andando, el borde te detiene; corriendo o trotando puedes caer: caída visible de 1,3 s y muerte («abismo») | `world.js`, `cliff3d.js`, `render3d.js`, `player.js`, `render.js` |
| **Secuencia de sectores** | Cada noche se mueve un sector siguiendo un orden fijo por partida (6 de los 7 sectores que no son la salida). Cada amanecer descubres qué sector se movió; cada código recogido revela 2 posiciones más. La secuencia completa es la clave del panel del Agujero. Una secuencia equivocada hace sonar una alarma que atrae a los Grievers | `sequence.js`, `game.js`, `ui.js`, `minimap.js`, `progress.js` |
| **Cuenta atrás de puertas** | Al atardecer el HUD muestra el tiempo hasta el cierre y la distancia a la puerta del Área. Si te quedas fuera, la puerta se cierra contigo dentro del Laberinto (ya existía; ahora es una carrera visible) | `doorrun.js`, `game.js` |
| **Ilan, compañero** | Corredor original (no es un personaje de la película). Se recluta de día junto a la fogata; te sigue con rutas A*, avisa de Grievers, pelea, espera en la escotilla y vuelve a casa de noche. Si cae, tienes **30 s** para levantarlo; si no, muere y su nombre queda tachado en el Muro de los Nombres | `companion.js`, `render3d.js`, `actor3d.js`, `explore.js` |
| **Asedio del Área** | Una vez por partida (con 2 códigos desde el día 2, o desde el día 4), una noche las puertas del Área no se cierran. Llegan 3 oleadas (2/2/3 Grievers) hacia la fogata; los Primeros pelean y pueden quedar heridos (nunca mueren). Al amanecer: 120 XP, descubrimiento y entrada en el diario | `siege.js`, `game.js`, `progress.js` |

Se guardan en la partida: `seqKnown`, `seqMoves`, `seqTries`, el estado de
Ilan y el del asedio. Las partidas de la v20 siguen cargando: la secuencia
se deduce de los días pasados y de los códigos recogidos.

## 2. Cambios que afectan a lo existente

- **La victoria ya no es «llegar a la salida con 3 códigos»**: hay que
  teclear la secuencia en el panel del Agujero. Los códigos siguen siendo
  necesarios en la práctica (revelan la secuencia). La prueba
  `test-gameplay` se actualizó a este diseño.
- **El sector de la salida no se reorganiza de noche** (el Acantilado y su
  camino no pueden cambiar). Si el sector que toca moverse está ocupado por
  el jugador, el movimiento cuenta en la secuencia pero no cambia los muros
  (antes se elegía otro sector).
- **Los mundos de la v20 cambian de forma** con la misma semilla: el bloque
  de la salida se elige antes de excavar. Las partidas guardadas cargan igual
  (el mundo se regenera y lo que quede atascado se reubica).
- El asedio es **peligroso de verdad**: en la simulación de 3 oleadas, Ilan
  murió quedándose en el campamento. Es intencionado (película), no un fallo.
- Daño, economía, reglas del día y la noche y estadísticas existentes: sin
  cambios. Las cifras nuevas (Ilan 70 PV, golpe 7 cada 1,2 s; vendedores
  6 cada 1,6 s; 120 XP del asedio) son sólo de los sistemas nuevos.

## 3. Pruebas [MEDIDO]

`tools/test-v19.mjs` — 26 comprobaciones deterministas (el juego se pausa y
se avanza a mano con pasos de 0,05 s):

- el Acantilado existe, es alcanzable desde el Área y el panel está en la plataforma;
- andar hacia el borde no hace caer; correr sí, con muerte por «abismo»;
- la reorganización nocturna sigue la secuencia; el amanecer revela una posición; un código revela dos;
- secuencia incorrecta → alarma y ruido; correcta → victoria;
- el HUD muestra la cuenta atrás y la distancia a la puerta;
- Ilan: reclutar, seguir (19,4 u → 2,5 u), caer, levantarlo, morir a los 30 s y aparecer tachado en el muro;
- asedio: puertas abiertas, oleadas dentro del Área, fin al amanecer, una sola vez;
- guardar y cargar con todo lo anterior.

Regresión completa (v19, gameplay, audio, world, ai, mobile, single-file,
expedition, perf y oclusión). En la primera pasada fallaron 3 pruebas y se
corrigió así:

- `test-gameplay` · victoria: la prueba seguía esperando «llegar a la salida
  con 3 códigos». Se actualizó al diseño nuevo (abrir el panel y teclear la
  secuencia, de pie junto al panel: el Agujero ocupa 4×4 u en el centro de
  la celda de salida). La escena final, que dependía de ella, vuelve a pasar.
- `test-ai` · cámara contra un muro: con el mapa nuevo, el pasillo que
  elegía la prueba seguía abierto 20 u hacia atrás (no había muro detrás) o
  caía en el Acantilado. Ahora la prueba busca un pasillo con muro a la
  espalda y fuera del Acantilado. La cámara del juego no se tocó.
- `test-ai` · patrulla (fallo intermitente): uno de los Grievers de la
  prueba se alejaba a más de 140 u del jugador y quedaba latente (el
  streaming de IA lo congela a propósito), así que recorría < 50 u. No era
  un atasco: la celda estaba libre. La prueba acepta ahora ese caso (si ya
  había recorrido > 25 u) y además limpia los ruidos y la memoria que
  dejaban las comprobaciones anteriores. La IA no se tocó.
- `test-perf` · error de JS puntual (`isReady` de three.js): `compileAsync`
  fallaba si un material se liberaba mientras esperaba a los sombreadores
  (reinicios rápidos de partida). Se sustituyó por una espera propia que
  tolera materiales liberados. Fallo real, corregido en `render3d.js`.

Resultado final [MEDIDO]: todas pasan (código 0) — v19, gameplay, audio,
world, ai, mobile, single-file, expedition y perf. Oclusión con 60 casos: peor
diferencia 0,082 % de píxeles (ruido de base 0,219 %), llamadas de dibujo
8070 → 4451 (−44,8 %), triángulos −28,9 %: el Acantilado no rompe la oclusión.

También se corrigió que el nombre de zona del HUD no mostraba «El Área ·
Asedio» durante el asedio (sólo lo hacía el aviso de zona).

## 4. Capturas

`docs/v21/capturas/`: `losas`, `agujero`, `panel`, `cuaderno`, `carrera`,
`caida`, `ilan-recluta`, `ilan-sigue`, `ilan-caido`, `asedio`
(1920×900, SwiftShader).

## 5. Limitaciones conocidas

- Un solo compañero (Ilan). El sistema (`Companion`) está pensado para
  ampliarse, pero no se ha probado con varios.
- El vacío del Acantilado es un plano oscuro a −70 u con niebla; de día, con
  la niebla clara, el fondo se ve más claro que oscuro.
- Rendimiento: los sistemas nuevos sólo añaden lógica ligera y la geometría
  del Acantilado (pocas decenas de mallas) [ESTIMADO]. No se ha medido en
  móvil.
