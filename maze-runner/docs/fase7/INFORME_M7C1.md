# Informe de la misión 7C, parte 1: reconstrucción artística de personajes, equipamiento y criaturas

- **Encargo literal:** `docs/continuidad/misiones/M07_C1_reconstruccion_artistica.md` (23 puntos y la directriz final).
- **Checkpoints:** `docs/continuidad/checkpoints/M07C1.md`.
- **Rama:** `claude/funny-edison-k3a4i4`.
- **Versión recuperable anterior:** 7B (`df7204f`, `dpl_GL3xPFuXSkuAX28MDfXHksAyWUga`, `sw.js` `f7b2`).
- **Documentos de esta parte:**
  - auditoría con capturas: `docs/fase7/AUDITORIA_M7C1.md`;
  - recursos y licencias: `docs/fase7/RECURSOS_M7C1.md`;
  - capturas antes/después: `docs/fase7/visual-7c/` (9 hojas y un README).

## 1. Resumen

La auditoría (con capturas reales de la f7b2) encontró tres déficits grandes y uno pequeño:
- las **18 especies de fauna** eran prototipos de esferas y cilindros;
- el **Custodio** eran cajas que, con la luz de su cámara, se veían casi blancas;
- **ningún material tenía entorno que reflejar**, así que el acero de las 63 armas y de las armaduras se veía de cobre o de plástico;
- los **humanos** (Quaternius CC0, trabajados en la C0) ya estaban bien.

Por eso esta parte se concentra donde la mejora se nota durante el juego:

1. **Criaturas con anatomía continua** (`src/anatomy3d.js` y `src/beast3d.js`):
   - tubos de sección elíptica a lo largo de una curva, en lugar de primitivas;
   - tórax, cintura, cuello con gorguera, cráneo con hocico, patas digitígradas con almohadilla y dedos, pezuñas hendidas, orejas, colmillos y cola con su caída;
   - contrasombreado por vértice (vientre claro, lomo oscuro) y relieve sacado de cada textura.
   - Cada familia tiene su silueta propia:
     - cuadrúpedos;
     - caimán aplanado con cresta;
     - araña con las rodillas por encima del cuerpo, 8 ojos, quelíceros y cruz;
     - escarabajo con élitros, sutura y pronoto;
     - ciempiés de patas segmentadas;
     - serpiente continua con cabeza y lengua;
     - murciélago con dedos y membrana festoneada;
     - centinela de roca tallada.
2. **Patas que no patinan:** la zancada de los cuadrúpedos ahora coincide con su avance. El pie apoyado se queda en su sitio: el deslizamiento neto era del 75–89 % del avance y ahora es de −17 a +23 %. Lo mide la prueba nueva `test-pisada`.
3. **El Custodio**, un coloso de piedra tallada:
   - bronce con pátina, cinchas, remaches y liquen en los hombros;
   - corona con una punta rota;
   - runas en el pecho y en la frente que laten con el núcleo;
   - maza de roca y escudo de losa.
   - Conserva el mismo esqueleto, los mismos ataques, puntos débiles y recompensas, y la misma animación.
4. **Metales creíbles en todo el equipamiento** (`src/matlib.js`):
   - un único mapa de entorno PMREM generado por código (cielo, horizonte, suelo y tres paneles de luz), sin descargar nada, que reciben solo los materiales metálicos;
   - el reflejo sigue a la luz de la escena: de noche y bajo tierra el metal no brilla como a mediodía;
   - el arsenal procedural pierde el sombreado facetado y gana acero forjado (rugosidad con vetas y picaduras, relieve).
5. **Rendimiento controlado:**
   - nivel de detalle por tamaño de especie: la rata pasó de 9,1k triángulos (primer borrador de la anatomía) a 3,7k; la media de las 18 especies queda en 4,3k (2,6k en la f7b2);
   - geometría fusionada por pivote y material: las 18 especies juntas cuestan solo 13 llamadas de dibujo más que en la f7b2;
   - medición contra la f7b2 en el juego real y en el bestiario (§4): mismos fps en las 12 escenas; las criaturas, +73 % de triángulos con el mismo tiempo de fotograma al andar.
6. **Licencias limpias:** `models/weapons.glb`, de licencia desconocida y sin uso desde la M6A, deja de publicarse.

## 2. Qué se hizo, punto por punto

| Punto | Hecho | Dónde |
|---|---|---|
| 1 Continuidad | Se leyó el estado, la 7B y el encargo, y se partió de lo que funciona. No se rehízo ningún sistema: mismas API de `BeastModel` y del Custodio, mismos pivotes y misma animación, mismo `actorlife.js`. | `PUNTO_DE_REANUDACION.md` |
| 2 Dirección artística | Realismo estilizado: silueta reconocible primero, materiales creíbles después, sin brillo gratuito. Una sola biblioteca de formas (`anatomy3d`) y otra de materiales (`matlib`) dan coherencia. | `src/anatomy3d.js`, `src/matlib.js` |
| 3 Auditoría | Capturas reales de la f7b2 servida aparte y clasificación de cada elemento (externo, procedural o provisional). | `docs/fase7/AUDITORIA_M7C1.md` |
| 4 Recursos | Se investigaron Quaternius (humanos, animales y monstruos), espejos CC0, OpenGameArt, ambientCG y Poly Haven. Ningún pack gratuito y verificable cubre las 18 especies con un estilo común, así que se eligió un sistema procedural común, que no añade bytes. `weapons.glb` se retiró. El pack de naturaleza (7 archivos) queda para la parte 2. | `docs/fase7/RECURSOS_M7C1.md` |
| 5 Humanos | **Se conservan** los Quaternius CC0: no hay una base gratuita superior que sea compatible con el esqueleto, las animaciones, el IK de la 7A y el equipo. Ya tenían complexión, edad, encorvamiento, peinado, barba y ropa propios (C0). Cambio de esta parte: hebillas y remaches reflejan el entorno. | `src/actor3d.js` (sin cambios), `src/matlib.js` |
| 6 Fogata | Se conservan los Primeros diferenciados de la C0 y `actorlife.js` (respiración, mirada, sentarse y levantarse). En las capturas «fogata» se ven igual, con los metales nuevos. | `docs/fase7/visual-7c/08_humanos_fogata.jpg` |
| 7 Sistema humano común | Ya existe: un solo par de mallas base (masculina y femenina) con variantes por parámetros (`look`). Lo usan el jugador, los NPC, los compañeros, la escuadra y el cooperativo. No se duplican modelos. | `src/actor3d.js` |
| 8 Armas | Las 63 armas usan ahora acero, hierro, bronce y oro creíbles. El arsenal procedural (40 armas) pierde el sombreado facetado y gana rugosidad forjada y relieve. Las proporciones (calibradas en la M5A y la 7A) no cambian. | `src/designs/*.js`, `src/weaponmodels.js` |
| 9 Identidad | La diferencia entre lo básico y lo avanzado ya estaba en la forma y la ornamentación (guardas doradas, acero oscuro, grabados de los diseños de la M6A y la 6B). Ahora se lee porque el metal parece metal. No se añadió ningún brillo nuevo. | `docs/fase7/visual-7c/05_armeria_metales.jpg` |
| 10 Agarre | No se tocó el IK de la 7A. Se revisó en las capturas `arma_*` y `clase_*` (reposo, guardia, golpe pesado, apuntado y lanzamiento) sin penetraciones nuevas. `test-grips` en verde. | `src/grips.js` (sin cambios) |
| 11 Armaduras | Las piezas metálicas de los 11 conjuntos reflejan el entorno: el conjunto del custodio deja de verse negro y el antiguo se ve de bronce. Las estadísticas, rarezas y reglas no cambian. | `src/gear3d.js`, `src/designs/` |
| 12 Clases | La silueta de cada clase la dan su equipo y su postura. Efectos sin cambios, así que el equilibrio no se toca. | `07_clases_en_juego.jpg` |
| 13 Criaturas | Reconstrucción por familias (§1). Las 18 especies conservan su escala, su radio y sus datos. | `src/beast3d.js`, `01–03_*.jpg` |
| 14 Movimiento | Zancada igual al avance: sin patinaje neto. Al paso lento la rodilla se levanta y el pie no se arrastra. Las animaciones de ataque, descanso, daño y muerte se conservan. | `src/beast3d.js`, `tools/test-pisada.mjs` |
| 15 Custodio | Peligro, antigüedad y poder. Los criterios para los jefes de la M8 están en §5. Ningún jefe nuevo. | `src/boss3d.js`, `04_custodio.jpg` |
| 16 Colisiones | Los modelos nuevos mantienen la escala y el radio de su especie, así que los volúmenes de `bodies.js` siguen siendo correctos. `test-c0` y `test-xnav` en verde (§3). | — |
| 17 Cámara | Se conserva la tercera persona y se revisó en el paso estrecho y en combate (`09_camara_pasillo.jpg`). P-M7B-1: `test-camara` pasa, y si vuelve a fallar dirá qué programa se compiló de más. | `tools/test-camara.mjs` |
| 18 Materiales | Color base, mapa normal (de cada textura), rugosidad por tipo (pelo 0,86, escama 0,62, quitina 0,45, piedra 0,95) y metalicidad. La oclusión la da el contrasombreado por vértice, sin una textura más. Materiales y texturas compartidos por especie y por tipo. | `src/beast3d.js`, `src/matlib.js` |
| 19 Rendimiento | Se midió antes de integrar. Nivel de detalle por tamaño, geometría fusionada y texturas de lienzo (0 bytes). Ninguna dependencia nueva. | §4 |
| 20 Límites | Sin cambios en la escuadra, el mapa, las clases, la narrativa ni la dificultad. | — |
| 21 Comparación | Antes y después con el mismo encuadre, la misma semilla y la misma hora. 9 hojas optimizadas (1,5 MB) en `docs/fase7/visual-7c/`. Sin imágenes conceptuales. | `docs/fase7/visual-7c/README.md` |
| 22 Verificación | §3 y §6. | — |
| 23 Cierre | §7. | — |

## 3. Verificación

**Pruebas automáticas** (Chrome sin GPU; no es un móvil):

**Regresión completa** de todas las `tools/test-*.mjs` (`_tmp/regr7c/`, 44 pruebas) con la máquina cargada, y después cada fallo repetido solo y comparado con la f7b2 servida aparte con la misma semilla del día:

- **En verde a la primera (36):** ai, audio, biomes, bowpad, c0, cine, clases, combate, controls6b 17/0, coop-slots, coop 26/0, craft, crew, criaturas 40/40, difficulty 56/0, ecolargo 24/24, escape, expansion, expedition, explore 45/0, grips 34/34, journal, loco, loot, lootdrop, m42-ui 37/0, mobile, nav, parkour 47/0, sectors, slots 22/0, squad, stream, v19, walk6b2 y world.
- **Fallos de la regresión, todos anteriores a esta parte** (la f7b2 fallaba igual hoy) **y arreglados**, porque los errores se arreglan aunque vengan de antes:

  | Prueba | Qué fallaba | Causa | Arreglo | Ahora |
  |---|---|---|---|---|
  | `test-occlusion` | 1 de 60 encuadres con un 0,47 % de píxeles distintos (igual en la f7b2) | La oclusión miraba solo el centro de cada bloque de 6×6 celdas: una rendija en el borde «tapaba» un muro lejano que sí se ve | `src/visibility.js`: cada celda lógica toma la altura más baja de su bloque entero (se calcula una vez por planta) | 60/60, peor 0,001 %; ahorro igual (−48,7 % de llamadas, −29,6 % de triángulos) |
  | `test-eco` | «La pelea de territorio no es a muerte»: jabalí y ariete al 100 % (igual en la f7b2) | Entre criaturas, la pelea iba en línea recta y se quedaba para siempre contra un tronco a 4 u. Además, el alcance (2,2 u) era menor que la separación de los dos cuerpos | `src/entities.js`: si el paso directo no avanza, sigue la ruta A* o se desliza; el alcance cuenta los dos radios | 32/32 en 4 de 4 |
  | `test-eco` | «El carroñero acude al cadáver» (intermitente, también en la f7b2) | Un carroñero que te rastreaba a ciegas guardaba el cadáver como objetivo, pero seguía buscándote | `src/ecology.js`: el olor de la carroña gana a un rastreo a ciegas; quien va a comer no empieza a rastrear (`entities.js`) | 32/32 |
  | `test-xnav` | Un zancudo dentro de un tronco (intermitente, también en la f7b2) | El salto (`leap`) comprobaba X e Y desde la posición de partida y los aplicaba juntos: en diagonal contra un tronco redondo, el punto final quedaba dentro | `src/entities.js`: un eje detrás del otro | 4 de 4 sin criaturas dentro de muros |
  | `test-experiencia` | 6 criterios: 0,12 encuentros/min y huecos de 12–14 min (igual en la f7b2) | **Fallo del arnés de la prueba**, no del juego: de noche se cierran las puertas de la Región 1, el arnés descartaba para siempre los sitios sin camino (incluida la palanca del Portón de la Brecha) y se quedaba parado | `tools/test-experiencia.mjs`: los sitios sin camino se reintentan cada 20 s | 12/0: 0,87 y 0,76 encuentros/min, 16 y 10 especies, huecos máximos de 81 y 148 s |
  | `test-gameplay` | «Esquivar a tiempo» (intermitente desde la 7A) | La prueba pulsaba la esquiva ya en pleno golpe, con 0 fotogramas de margen | La prueba esquiva al final del aviso (el 80 % de la preparación), que es lo que ve el jugador; esquivar tarde sigue sin servir | 3 de 3 |
  | `test-devtools` | 1 fallo | Error de sintaxis mío en `beast3d.js` durante el trabajo, ya corregido | — | En verde |

- **Sigue abierto, fuera de alcance:** `test-equilibrio`, 2 criterios (P-M7B-2): a nivel 6 el guerrero tarda 4,6 s frente a 2,0 s del arquero, y a nivel 14 el mago pierde contra el Custodio. Esta parte no cambia reglas ni equilibrio (punto 20). Las estadísticas del Custodio son las mismas.
- **Fuera de la batería, en verde:** test-species 41/41, test-boss, test-arsenal, test-camara (programas 73 → 73: P-M7B-1 no se reprodujo), test-perf (carga 8,9 s, 0 errores JS), test-oldsave contra la f7b2 (partidas de la 7B cargan en la 7C), test-runs-server 16/0 y test-singlefile (§6).
- **Nueva, `test-pisada`:** el pie apoyado ya no patina. El deslizamiento neto del pie respecto al avance del cuerpo es lobo −8 %, jabalí −11 %, carroñero +11 %, liebre +21 %, ariete −21 % y rata +8 %. En la f7b2 era de +75 a +89 %. Criterio: |neto| < 30 %.

**Clientes independientes:** el cooperativo (`test-coop` 26/0 y `test-runs-server` 16/0, contra Supabase real) no cambia en esta parte.

**Dispositivo físico:** ninguno. Nada de esta parte se ha probado en un móvil.

## 4. Rendimiento frente a la f7b2

Las dos versiones se midieron una detrás de otra, en el mismo equipo, con la misma semilla del día y la calidad «alta» fija (sin adaptación). El equipo es Chrome con GL por software (SwiftShader): **los fps no representan un móvil**. Sirven para comparar.

**a) Las 18 especies a la vez** (`tools/bench-7c.mjs`: bestiario, 960×540, 60 fotogramas; mide el coste de las criaturas sin el resto del mundo):

| Pose | ms por fotograma | llamadas | triángulos | geometrías | texturas | programas |
|---|---|---|---|---|---|---|
| andar · f7b2 → f7c1 | 2,87 → 2,86 | 333 → 346 | 43.242 → 74.588 | 326 → 339 | 7 → 13 | 6 → 8 |
| atacar · f7b2 → f7c1 | 2,85 → 3,12 | 348 → 361 | 46.362 → 77.708 | 341 → 354 | 7 → 13 | 6 → 8 |

Triángulos por especie (f7b2 → f7c1): lobo 2.396 → 5.516 · jabalí 3.196 → 6.504 · liebre 2.424 → 3.816 · caimán 4.044 → 6.228 · sapo 3.368 → 5.044 · zancudo 2.540 → 3.356 · centinela 608 → 1.992 · carroñero 3.436 → 5.758 · ciempiés 3.952 → 5.228 · escarabajo 1.600 → 5.522 · ariete 4.116 → 7.264 · murciélago 792 → 1.668 · araña 2.720 → 6.038 · serpiente 4.004 → 4.646 · rata 1.920 → 3.710. Reptador, guardia y hongo no cambian. Media: 2.572 → 4.304. Todas por debajo del presupuesto de 8k.

**b) El juego real** (`tools/bench-scenes.mjs alto`, `NOADAPT=1`, 640×360, máquina sin otra carga; misma semilla del 13-12-2026):

| Escena | fps | peor fotograma (ms) | llamadas | triángulos | geometrías | texturas | render (ms) |
|---|---|---|---|---|---|---|---|
| campamento | 3,2 → 3,2 | 359 → 349 | 423 → 423 | 134.905 → 134.905 | 444 → 528 | 183 → 192 | 14,9 → 15,33 |
| pasillo_dia | 4,4 → 4,5 | 275 → 249 | 169 → 169 | 152.718 → 152.718 | 498 → 580 | 195 → 202 | 8,87 → 8,55 |
| pasillo_noche | 4,4 → 4,6 | 268 → 263 | 144 → 144 | 152.652 → 152.652 | 499 → 581 | 195 → 202 | 7,09 → 7,51 |
| tuneles | 7,4 → 7,3 | 162 → 166 | 85 → 85 | 29.023 → 29.023 | 511 → 593 | 202 → 209 | 5,11 → 5,73 |
| ruinas_dia | 4,1 → 4,1 | 281 → 278 | 233 → 234 | 108.717 → 108.973 | 750 → 826 | 217 → 223 | 24,21 → 25,29 |
| ruinas_noche | 4,5 → 4,3 | 275 → 271 | 158 → 165 | 177.171 → 177.809 | 841 → 918 | 221 → 228 | 23,62 → 25,09 |
| bosque_dia | 2,3 → 2,2 | 519 → 595 | 339 → 343 | 300.437 → 315.675 | 837 → 903 | 226 → 237 | 28,55 → 35,38 |
| bosque_noche | 2,4 → 2,4 | 490 → 510 | 389 → 381 | 309.725 → 319.479 | 937 → 986 | 226 → 237 | 15,34 → 15,87 |
| pantano_dia | 3,6 → 3,5 | 319 → 338 | 166 → 165 | 418.785 → 420.969 | 899 → 979 | 229 → 241 | 15,92 → 21,78 |
| fortaleza_dia | 4,9 → 4,9 | 234 → 227 | 79 → 80 | 51.694 → 51.696 | 962 → 1041 | 229 → 242 | 21,15 → 22,85 |
| cavernas | 5,6 → 5,6 | 201 → 215 | 175 → 195 | 75.685 → 82.321 | 1005 → 1072 | 230 → 243 | 10,93 → 11,46 |
| fauna_cerca | 4,1 → 4,1 | 271 → 285 | 234 → 235 | 108.719 → 108.975 | 1061 → 1153 | 230 → 244 | 25,93 → 27,06 |

Lectura:
- **fps y peor fotograma, iguales** dentro del ruido de medida (±0,2 fps) en las 12 escenas. La escena más cara (bosque de día) pasa de 519 a 595 ms en el peor fotograma y su render de 28,6 a 35,4 ms: es la que más fauna tiene a la vista y la que hay que vigilar en un móvil.
- **Triángulos:** iguales donde no hay criaturas a la vista (campamento, pasillos, túneles, fortaleza); +5 % en el bosque, +9 % en las cavernas y +0,5 % en el pantano.
- **Llamadas de dibujo:** iguales (±1), salvo en las cavernas (+20).
- **Memoria:** +49 a +92 geometrías (+5 a +19 %, por los modelos de criatura que ya están creados) y +7 a +14 texturas de lienzo (relieve por especie y entorno PMREM). El montón de JS se mueve entre 150 y 215 MB en las dos versiones, sin una tendencia clara.
- `fauna_cerca` saca 8 especies junto al jugador en r02.s05. Con el mundo de hoy quedan fuera del encuadre (los triángulos casi no cambian), así que **el coste de las criaturas se lee en la tabla a)**.
- **Carga:** 10,1 s → 11,5 s hasta el menú, y 27,6 s → 28,3 s hasta la partida, en el mismo equipo sin GPU. La diferencia está dentro de la variación habitual de esta medida.

## 5. Criterios artísticos para los jefes de la M8

1. **La silueta antes que el detalle.** A 15 m y de noche, el jefe se reconoce por su contorno: hombros, corona y arma propios. Nada de cajas ni de esferas sueltas.
2. **La edad se cuenta con el material:** pátina en el bronce, liquen o costras en lo horizontal, una pieza rota (la punta de la corona) y bordes facetados (`rockGeo`), no lisos.
3. **El poder se lee sin luz de la sala:** runas aditivas (sin luces dinámicas) que laten con su estado (núcleo, fase o rabia) en el pecho y en la cara.
4. **El metal pasa siempre por `matlib.metalEnv`:** así brilla según la luz del sitio, y no como plástico ni como espejo.
5. **Mismo esqueleto de pivotes que el Custodio** (caderas, torso, cabeza, brazos con codo, piernas con rodilla) y animación por estados. Los puntos débiles van en pivotes con nombre, para que el combate los encuentre.
6. **Presupuesto en móvil:** ≤ 8k triángulos, materiales compartidos, texturas de lienzo o atlas de 512 px como máximo y ninguna luz propia.

## 6. Publicación

- **Commit desplegado:** `a334e17` («M7C1 · cierre…») en `claude/funny-edison-k3a4i4`.
- **Despliegue de Vercel:** `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8`, producción, READY. https://maze-runner-laberinto.vercel.app
- **Comprobado en producción:**
  - `sw.js` sirve `VERSION = 'f7c1'`;
  - `src/anatomy3d.js` se sirve;
  - `src/visibility.js` trae la oclusión nueva (`_hlog`);
  - `models/weapons.glb` da 404: ya no se publica.
- **APK:** GitHub Actions 49055170935 (`a334e17`), correcta. La 49045848020 (`9a6a97e`, WIP intermedio) falló al compilar el APK; las tres siguientes salieron bien con el código posterior.
- **`MazeRunner.html`** regenerado (33,2 MB: 164 módulos y 347 recursos). `test-singlefile` 5/5 y 0 errores JS.
- **Versión recuperable anterior:** 7B (`df7204f`, `dpl_GL3xPFuXSkuAX28MDfXHksAyWUga`, `f7b2`).

## 7. Limitaciones y pendientes

- **Nada se ha probado en un móvil físico:** ni el aspecto, ni el rendimiento, ni la lectura de las criaturas en una pantalla pequeña.
- **Humanos:** no se reconstruyeron. Se mantuvo la base Quaternius CC0 porque no hay alternativa gratuita y compatible que la supere. Rostro y manos siguen el estilo de esa base.
- **Armas:** no se remodeló ninguna. Ganaron material, pero la ornamentación por calidad es la de la M6A y la 6B.
- Las animaciones de las criaturas son las de la M6B y la 6C, con la zancada corregida. No hay captura de movimiento ni animaciones nuevas.
- **P-M7B-2** (equilibrio) sigue abierto: esta parte no toca reglas. **P-M7B-3** (`test-criaturas`) pasó 40/40 en las dos tandas de hoy, pero sigue apuntado como intermitente.
- **Rendimiento en un móvil:** sin medir. La escena más cara en este equipo es el bosque de día (peor fotograma +15 %); hay que mirarla primero en un dispositivo real.
- **Arreglos de comportamiento hechos al cerrar** (pelea entre criaturas, carroñero, salto del zancudo): se verificaron con pruebas automáticas, no jugando.
- El pack de naturaleza (7 archivos sin licencia documentada) corresponde a la parte 2.
