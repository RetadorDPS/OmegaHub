# Informe · v22.0: La Huida (final jugable)

Versión anterior recuperable: **v21.0, commit `a08bc8d`** (rama
`claude/funny-edison-k3a4i4`).

Igual que en los informes anteriores:
**[MEDIDO]** = comprobado en este proyecto con la prueba indicada;
**[ESTIMADO]** = deducción, no medida.
Todo se ha probado en un contenedor Linux con Chrome sin GPU (SwiftShader).
**No se ha probado en ningún móvil real.**

No se ha añadido ningún recurso externo. La puerta de salida, las luces de
emergencia y el letrero son geometría y texturas de lienzo generadas en el
propio juego. Los sonidos reutilizan los que ya había (trueno, golpe metálico,
caída). El registro de licencias no cambia.

## 1. Qué hay de nuevo

Antes, la victoria era teclear la secuencia correcta en el panel del Agujero.
Ahora ese momento abre el último acto.

| Sistema | Qué hace en el juego | Archivos |
|---|---|---|
| **La caída** | Con la secuencia correcta, el Agujero se abre y caes a los túneles de CRUEL, justo debajo (el impacto mueve la cámara y suena un retumbo). El aguante empieza lleno | `escape.js`, `sequence.js` |
| **Ruta a la salida** | Se calcula un recorrido por el subsuelo de **190 a 260 u** hasta una salida lejana, preferiblemente un fondo de saco. Va marcado con **luces blancas en el suelo** y un pulso que corre hacia la salida. Al final hay una puerta de luz con el letrero «SALIDA ▶». El minimapa dibuja la ruta discontinua y la salida (✶), y la brújula la señala | `escape.js`, `escape3d.js`, `minimap.js` |
| **Persecución** | Por el Agujero caen Grievers despiertos en oleadas: 3 a los 6 s, 2 a los 24 s y 2 a los 46 s. Siempre saben dónde estás y te persiguen. Son los Grievers normales del subsuelo (mismo nivel, daño y dificultad); no se cambió ninguna estadística | `escape.js` |
| **Alarma de CRUEL** | Durante la huida, las escotillas están **selladas** («🔒 La escotilla está sellada…») y las **salas seguras no protegen**. Las trampas que quedaban sobre la ruta se retiran (ver §3), y los Grievers dormidos cerca de la ruta no se despiertan | `escape.js`, `entities.js`, `game.js` |
| **Ilan en la huida** | Si te seguía, salta contigo («¡Salto contigo!») y corre a tu ritmo: acelera hasta tu velocidad si se queda atrás. Puede caer como siempre; puedes levantarlo o seguir corriendo | `companion.js`, `render3d.js` |
| **Final según lo ocurrido** | La escena final y el epílogo cambian: «La puerta de CRUEL cede…», y una línea sobre Ilan según cómo acabó: salió contigo, se quedó caído en el túnel o murió. La pantalla final añade la estadística **HUIDA** (tiempo de la carrera) | `game.js`, `ui.js` |
| **Morir en la huida** | La alarma se apaga y el Agujero sigue abierto. Si te reviven, el panel te deja volver a saltar sin teclear la clave | `escape.js`, `sequence.js` |

También se puede guardar y cargar a mitad de la huida: se conservan la oleada,
el tiempo y la ruta. Durante la huida no empieza el asedio ni la cuenta atrás
de las puertas del Área.

## 2. Ritmo y equilibrio

No se tocaron el daño, la vida, la velocidad, la economía ni las reglas del día
y la noche. Sólo se ajustaron los valores nuevos de la huida: longitud de la
ruta (`ESC_MIN/ESC_MAX`) y momentos de las oleadas (`ESC_WAVES`).

Para ajustarlos se simuló a un jugador con la IA real y con daño real. El
piloto automático sigue la ruta, esprinta mientras tiene aguante (> 30) y
trota si se queda sin él (< 6).

- **Ruta de 150–230 u**: el piloto llegaba con más de 22 u de ventaja. Era
  demasiado fácil, no había persecución.
- **Ruta de 220–320 u**: el piloto moría por agotamiento. Era imposible sin
  pelear.
- **Ruta de 190–260 u**: elegida. Los Grievers llegan a estar a 2,5 u y sólo
  se escapa si no te paras.

## 3. Fallo encontrado durante las pruebas

Con la ruta definitiva, el piloto seguía muriendo a los 12 s sin que ningún
Griever le alcanzara. Se registró cada llamada a `damagePlayer`: la causa era
una **trampa de foso del subsuelo justo en la ruta**. Las trampas de foso y de
cuchillas no se pueden desactivar, así que la huida era injusta. Ahora
`begin()` retira las trampas del subsuelo que quedan a menos de 3,2 u de la ruta.

## 4. Pruebas [MEDIDO]

`tools/test-escape.mjs` hace 18 comprobaciones deterministas: el juego se
pausa y se avanza a mano con pasos de 0,05 s. Todas pasan.

| Comprobación | Resultado |
|---|---|
| La secuencia correcta empieza la huida, no la victoria | caes al subsuelo (piso 1) |
| Longitud de la ruta | 240 u, 41 celdas |
| La ruta es continua y no atraviesa muros | 0 saltos, 0 muros |
| Empiezas bajo el Agujero | a 1 u |
| Salas seguras desactivadas y escotillas selladas | sí |
| Ilan salta contigo | estado `run`, piso 1 |
| Viabilidad con daño real | **llega a la salida en 36,3 s**, vida mínima 100, Grievers a 2,5 u como mínimo, 2 oleadas |
| Ilan corre a tu lado | media 4,5 u, máximo 8,5 u; en esta simulación cayó cerca del final |
| Epílogo | «La puerta de CRUEL cede…» y «Ilan se quedó en el suelo del túnel…» |
| Estadística HUIDA | 36 s |
| Quedarse quieto | los Grievers te alcanzan y mueres |
| Morir y revivir | se apaga la alarma, el Agujero sigue abierto y se puede volver a saltar (intento 2) |
| Guardar y cargar a mitad | oleada 1, t = 10 s, ruta de 240 u |
| Errores de JavaScript | ninguno |

`test-gameplay` · victoria: se actualizó al diseño nuevo (panel → huida →
salida de CRUEL → victoria).

Regresión completa, todas con código 0: escape, v19, gameplay, audio, world,
ai, mobile, single-file, expedition y perf.

Oclusión con 60 casos: la peor diferencia es 0,042 % de píxeles. Las llamadas
de dibujo bajan de 8084 a 4454 (−44,9 %) y los triángulos un 29,0 %.

El archivo único `MazeRunner.html` (737 KB, sólo 2D) incluye el código de la
huida y pasa `test-singlefile`. Esa prueba no recorre la huida, así que en el
archivo único no está probada de principio a fin.

## 5. Cambios visuales tras revisar las capturas

- La puerta de salida, su halo, el letrero y las luces del suelo **ya no
  desaparecen en la niebla** del subsuelo (`fog: false`). En la primera
  captura, la puerta apenas se veía a 21 u.
- **El cartel de nombre de Ilan se oculta si está pegado a la cámara.**
  Corriendo detrás de ti, su cartel llegaba a tapar media pantalla.
- **La pantalla final cuenta la huida.** Antes repetía el texto de la versión
  anterior. Ahora dice el tiempo de la carrera y qué pasó con Ilan.

## 6. Capturas

En `docs/v22/capturas/`: `caida`, `tunel`, `persecucion` (cámara de frente),
`mapa`, `salida`, `puerta`, `final` (1920×900, SwiftShader). Se tomaron con el piloto
automático y el jugador inmortal sólo para fotografiar; la jugabilidad no se
tocó.

## 7. Limitaciones conocidas

- La ruta es una sola: la más corta por el subsuelo hasta la salida elegida.
  Puedes salirte de ella, pero los Grievers te siguen igual.
- La viabilidad se ha medido con un piloto automático en una semilla, en la
  dificultad por defecto. Un jugador real que se equivoque de giro o pelee
  tardará más **[ESTIMADO]**.
- No hay luces reales en el túnel, sólo materiales emisivos: es más barato.
  El coste de rendimiento de la huida no se ha medido en móvil.
