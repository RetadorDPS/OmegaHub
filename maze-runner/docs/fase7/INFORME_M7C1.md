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
   - nivel de detalle por tamaño de especie: la rata baja de 9,1k a 3,7k triángulos;
   - geometría fusionada por pivote y material: menos geometrías en memoria que en la f7b2;
   - medición contra la f7b2 en el juego real (§4).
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

{{PRUEBAS}}

## 4. Rendimiento frente a la f7b2

Las dos versiones se midieron una detrás de otra, en el mismo equipo, con la misma semilla del día y la calidad «alta» fija (sin adaptación). El equipo es Chrome con GL por software (SwiftShader): **los fps no representan un móvil**. Sirven para comparar.

{{RENDIMIENTO}}

## 5. Criterios artísticos para los jefes de la M8

1. **La silueta antes que el detalle.** A 15 m y de noche, el jefe se reconoce por su contorno: hombros, corona y arma propios. Nada de cajas ni de esferas sueltas.
2. **La edad se cuenta con el material:** pátina en el bronce, liquen o costras en lo horizontal, una pieza rota (la punta de la corona) y bordes facetados (`rockGeo`), no lisos.
3. **El poder se lee sin luz de la sala:** runas aditivas (sin luces dinámicas) que laten con su estado (núcleo, fase o rabia) en el pecho y en la cara.
4. **El metal pasa siempre por `matlib.metalEnv`:** así brilla según la luz del sitio, y no como plástico ni como espejo.
5. **Mismo esqueleto de pivotes que el Custodio** (caderas, torso, cabeza, brazos con codo, piernas con rodilla) y animación por estados. Los puntos débiles van en pivotes con nombre, para que el combate los encuentre.
6. **Presupuesto en móvil:** ≤ 8k triángulos, materiales compartidos, texturas de lienzo o atlas de 512 px como máximo y ninguna luz propia.

## 6. Publicación

{{PUBLICACION}}

## 7. Limitaciones y pendientes

- **Nada se ha probado en un móvil físico:** ni el aspecto, ni el rendimiento, ni la lectura de las criaturas en una pantalla pequeña.
- **Humanos:** no se reconstruyeron. Se mantuvo la base Quaternius CC0 porque no hay alternativa gratuita y compatible que la supere. Rostro y manos siguen el estilo de esa base.
- **Armas:** no se remodeló ninguna. Ganaron material, pero la ornamentación por calidad es la de la M6A y la 6B.
- Las animaciones de las criaturas son las de la M6B y la 6C, con la zancada corregida. No hay captura de movimiento ni animaciones nuevas.
- **P-M7B-2** (equilibrio) y **P-M7B-3** (`test-criaturas`, intermitente) siguen abiertos. Esta parte no toca reglas.
- El pack de naturaleza (7 archivos sin licencia documentada) corresponde a la parte 2.
