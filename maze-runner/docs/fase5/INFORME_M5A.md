# Informe · Misión 5 · Parte A: calidad del personaje, agarre de armas y animaciones

| Campo | Valor |
|---|---|
| Rama | `claude/funny-edison-k3a4i4` (punto de partida: `95cfc79`, M4 en producción con `sw.js` `f4m4b`) |
| Versión del service worker | `f5m5a` |
| Decisión de arquitectura | ADR-016 en `docs/fase1/DECISIONES.md` |
| Preguntas heredadas | `docs/fase5/PREGUNTAS_M5A.md` (P-03, P-M4-5, P-M4-6, P-M4-10) |
| Capturas | `docs/fase5/m5a/antes/`, `despues/`, `juego/` y `natura/` |

> **Qué se ha probado y dónde.** Todo lo de este informe son pruebas automáticas en el contenedor de los agentes: Chrome sin GPU (SwiftShader) y Node. **Nada se ha probado en un móvil físico.** Las medidas de tiempo son de la CPU del contenedor y sirven para comparar entre sí, no para predecir un móvil.

## 1. Auditoría y causa real

**Personaje.**
- Quaternius (Universal Base Characters), con 65 huesos y dedos completos (3 falanges por dedo y pulgar).
- Masculino (`actor_m.glb`) y femenino, la Corredora (`actor_f.glb`), con el mismo esqueleto.
- Animaciones: Universal Animation Library 1 y 2 (41 clips) en un `AnimationMixer`, con capas propias de esquiva, golpe e impacto.

**Causa del arma mal agarrada en tercera persona.** Es una combinación de factores, no uno solo:

1. **Orientación.** Las armas colgaban de un ancla de la mano cuyo eje Y va de los dedos a la muñeca. Encima llevaban un giro fijo (`rotY π`, `rotation.x = 0.5`) igual para todas. Con el brazo colgando, la hoja subía por el antebrazo.
2. **Animación incompatible.** No hay clips de locomoción armada. El reposo armado usaba `Sword_Idle`, que va agachado, y el brazo seguía el clip desarmado mientras el arma se quedaba fija.
3. **Arco.** Tenía otro apaño de cuaternión: cruzaba el torso y la cuerda atravesaba el cuerpo (15 contactos por postura en las capturas «antes»).
4. **Lanza.** Iba horizontal a la cintura y la estocada usaba `Sword_Regular_C`, que gira el tronco 90°: la punta salía por dentro del cuerpo.
5. **Diseños con modelo propio.** Daga, hacha de área, martillo de forja y hacha doble no tenían familia y caían a «espada».
6. **Dos manos.** El hacha doble no tenía mano secundaria, porque el hueco del machete no tenía encaje para la otra mano.

Las escalas y los pivotes de los modelos eran correctos. **No se aplicó ningún giro global** a todas las armas.

## 2. Solución (ADR-016)

**Datos por familia y por arma** (`src/data/grips.js`):

- **Familias:** `blade1h`, `dagger`, `heavy1h`, `heavy2h`, `polearm`, `staff`, `bow` y `shield`.
- **Cada familia define:**
  - la mano principal y la secundaria;
  - el encaje: inclinación, giro, punto a lo largo del mango y separación de la palma;
  - el cierre de los dedos y el peso visual;
  - las posturas de reposo, marcha, carrera, guardia, bloqueo y agotamiento;
  - los golpes propios;
  - la vaina y el desenvainado.
- **Cada arma** (`WEAPON_GRIPS`) elige familia y sobrescribe lo que haga falta (largo, equilibrio, inclinación). Una espada nueva es **una línea**.

**Lógica** (`src/grips.js`):
- el marco de la mano se mide con sus propios huesos;
- la IK de dos huesos lleva el agarre a la postura;
- el giro natural de la muñeca (`naturalUp`);
- la mano secundaria;
- el cierre de los dedos;
- la vaina medida en reposo.

**Capa del tren superior** (`src/actor3d.js`):
- la capa se mezcla sobre el clip según la marcha y la guardia, con balanceo y subida al paso;
- el peso visual reduce el balanceo y baja el arma;
- durante los golpes con postura propia, la capa manda del todo;
- con los demás golpes manda el clip, y el arma sigue en la mano.

## 3. Armas corregidas

| Arma (id) | Familia | Qué cambió |
|---|---|---|
| Machete (`machete`) | blade1h | **Explorando:** hoja hacia abajo, adelante y algo hacia fuera, con el codo flexionado. **En guardia:** hoja al frente a la altura del pecho. La muñeca pasa de 120° a unos 36° gracias al giro natural. Al trote va más hacia fuera, para no rozar el muslo (con la Corredora también). |
| Espadas (`espada_aguijon`, `espada_brann`, `espada_cruel`) | blade1h | Las mismas posturas, cada una con su inclinación (0,42–0,44). |
| Daga (`daga_corredor`) | dagger | Su propio encaje, más ligero. |
| Hacha de área y martillo de forja | heavy1h | Más caída y menos balanceo. Guardia con la cabeza alta y postura de agotamiento con el arma colgando. |
| Hacha doble (`hacha_doble`) | heavy2h | **Dos manos:** la segunda agarra a 0,32 m por el mango (antes agarraba el aire). Se guarda a la espalda. |
| Lanza (`spear`) | polearm | Explorando, en diagonal y con una mano; en guardia, con las dos. Golpes propios: estocada, estocada 2 y barrido (`wind`, `act`, `rec`). Las dos estocadas usan `Punch_Cross`, con el tronco al frente. Se guarda a la espalda. |
| Arco (`bow`) | bow | Explorando, se lleva como un cazador, separado del cuerpo. Al tensar, una mano en la empuñadura y la otra en la cuerda, con la flecha alineada. Al soltar, la cuerda vuelve con una vibración amortiguada de 0,22 s (también en primera persona). Se guarda cruzado y plano a la espalda. |

**Armas guardadas:**
- la hoja va en la cadera;
- la lanza, el arco y el hacha doble, a la espalda.
- Antes no se veían.
- **Fallo corregido:** al cambiar de hoja a mitad de partida, la vaina se medía con el hueso animado y quedaba desplazada. Ahora se mide en reposo.

## 4. Animaciones y estados

**Estados de la capa:**
- reposo, marcha y carrera, que se mezclan de forma continua según la velocidad;
- guardia (`stance` o apuntado), bloqueo y agotamiento;
- ataque (golpe propio o clip), esquiva e impacto, que atenúan la capa.

**Comportamiento en movimiento:**
- giros, retroceso y laterales usan los clips de locomoción de siempre, y la capa acompaña según la velocidad;
- al equipar, desenvaina desde la vaina con una curva suave;
- todas las transiciones se suavizan, sin saltos.

**Clips:**
- sustituciones: las dos estocadas de la lanza pasan a `Punch_Cross` (antes, `Sword_Regular_C` y `Sword_Dash_RM`);
- no se añadieron clips ni recursos.

## 5. Prevención de intersecciones

- Puntos de agarre medidos en la mano, posturas por familia, IK con codo de referencia y giro natural de muñeca.
- **Comprobación por volúmenes simples:** el banco calcula cápsulas del cuerpo frente a la geometría del arma. Así se han revisado las 300 posturas de la prueba automática y las 71 de la Corredora.
- **Tolerancia:** 1,5 cm de contacto y 80° de muñeca, en todas las fases de todos los golpes.
- **Excepción intencionada:** con el arco tensado, la cuerda toca el pecho y la cara, que es el punto de anclaje correcto. La prueba lo distingue de un choque.
- No hay física por arma.

## 6. Herramienta interna de calibración

**`tools/armas.html`**, con el servidor local en `:8010`. Muestra:
- huesos, pivotes y puntos de agarre;
- ejes del arma;
- cualquier estado y fase;
- 6 cámaras;
- cuerpo masculino o femenino;
- cualquier hoja;
- contactos en rojo con su profundidad.

**Edición en vivo:**
- `bench.tune` aplica un JSON de ajustes;
- un botón copia los datos para pegarlos en `src/data/grips.js`.

**No está en el juego:**
- no hay ningún enlace a ella;
- `.vercelignore` excluye `tools/` del despliegue web;
- el APK solo copia los archivos del juego.

## 7. Rendimiento

Coste de `animateActor` por personaje y fotograma, en la CPU del contenedor:

| Caso | Tiempo |
|---|---|
| Puños | ~0,04 ms |
| Con arma | 0,05–0,07 ms |
| Estocada de lanza o tensado del arco | ~0,12 ms |

- Sin reservas de memoria por fotograma: los vectores y cuaterniones son de módulo o se guardan por personaje.
- Sin modelos duplicados: la vaina reutiliza el mismo objeto del arma.
- Los personajes fuera de cámara no se animan, y los PNJ lejanos se animan uno de cada dos fotogramas (como antes).
- **Límite:** no hay medición en un móvil físico.

## 8. Pruebas visuales

**Capturas «antes»** (`antes/`, 27): machete, lanza y arco; reposo, marcha y ataque o tensado; frente, tres cuartos y juego.

**Capturas «después»** (`despues/`):
- `comparar/`: el mismo juego que «antes»;
- `6camaras/`: machete, hacha doble, lanza y arco al trote, desde frente, espalda, izquierda, derecha, tres cuartos y juego;
- `familias/`: espadas, daga, hachas y martillo en reposo, carrera y ataque;
- `fases/`: los 3 golpes de la lanza y del hacha doble, en dos fases cada uno;
- `fases_arco/`: el tensado al 20, 60 y 100 %.

Cada carpeta lleva su `informe.json`, con los contactos y medidas de cada captura.

**En partida** (`juego/`, `tools/shots-juego-armas.mjs`): el juego real, en tercera y primera persona, con machete, espada, hacha doble, lanza y arco, en reposo, carrera y ataque.

**Límites:**
- las capturas son de SwiftShader: sin sombras finas y a pocos fotogramas por segundo;
- la marcha se congela en una fase;
- **nadie las ha revisado en un dispositivo real.**

## 9. Prueba automática `tools/test-grips.mjs`: 19/19

Comprueba:
- los datos (`validateGrips`);
- que cada arma cuelgue de la mano que la empuña;
- 300 posturas: 9 armas × 9 estados de marcha y guardia, más los golpes en 9 fases o el tensado en 3, con el contacto del arma con el cuerpo y la doblez de la muñeca;
- 71 posturas más con el cuerpo de la Corredora: reposo, marcha, carrera, guardia y todos los golpes en 6 fases;
- las vainas;
- la segunda mano del hacha doble;
- la vuelta de la cuerda;
- que la página no tenga errores.

**Peor caso:** 0,6 cm de contacto; muñeca a 70° (hacha de área en agotamiento).

**La ampliación de la prueba encontró dos fallos, ya corregidos.** Al revisar las capturas de fases se vio un roce que la prueba, con solo 5 fases por golpe, no veía. Se pasó a 9 fases y a todos los golpes con la Corredora. Salieron dos fallos:
1. **Estocada 2 de la lanza.** El clip `Sword_Dash_RM` adelantaba la pierna contra el asta: 2,8 cm en el muslo con el cuerpo masculino y hasta 6 cm con la Corredora. Ahora usa `Punch_Cross` con otro ritmo, y las dos estocadas llevan el asta por fuera del tronco.
2. **Machete envainado.** Rozaba la pierna izquierda al adelantarla en la estocada (2,2 cm). La vaina va ahora algo más atrás.

## 10. Regresión

Ejecución completa al cerrar (Chrome con SwiftShader y Node, en el contenedor). **33 de 33 en verde.**

| Prueba | Resultado | Qué cubre de la lista de la misión |
|---|---|---|
| world, sectors, nav | OK (8 semillas: **Región 1 idéntica**) | mundo y Región 1 |
| slots, coop-slots | 22/22 y 7/7 | guardado en las 3 ranuras y aislamiento del cooperativo |
| explore, biomes | 45/45 y 120/120 | exploración y biomas |
| difficulty | 56/56 | las cuatro dificultades |
| runs-server | 16/16 | registro de partidas en Supabase (servidor real) |
| gameplay, mobile, m42-ui, bowpad | 64 controles sin errores, 12, 37/37 y 7/7 | movimiento, combate, daño, inventario, equipamiento, arco y control táctil |
| audio | OK | sonido |
| occlusion, stream, expansion, devtools, xnav | OK | render, carga por bloques y navegación |
| loco | 49 controles OK | locomoción y **cámara** (0 fotogramas tapados) |
| perf | 9 controles OK | ciclo de vida de geometrías |
| ai, cine, escape, expedition, v19 | 28, OK, 18, 17 y 26 | criaturas, cinemáticas y finales |
| **grips** (nueva) | 19/19 | agarre de armas (§9) |
| singlefile | 5/5 | **`MazeRunner.html`** regenerado: 29,7 MB, 102 módulos y 336 recursos; arranca con `file://` |
| oldsave contra E2 (`2920694`), M3 (`a1e56f0`) y M4 (`95cfc79`) | OK las tres | **partidas anteriores**: se juega y guarda con la versión vieja y se continúa con la nueva |
| coop | 25/25 | **cooperativo existente** (clientes independientes en el mismo contenedor, no en dispositivos distintos) |

**Compilación web y APK:**
- no hay paso de compilación;
- el commit de cierre `143b2e4` está desplegado en Vercel (`dpl_HCYfvRS7LMyJcXt9mwk8ax9xLsMy`, READY, `sw.js` `f5m5a` comprobado en producción);
- el flujo del APK salió bien para ese commit (ejecución `48367222678`).

**Límites:**
- ninguna prueba es en un móvil físico;
- `test-coop` usa varios navegadores en una sola máquina.

## 11. Referencias consultadas

El entorno no abre la mayoría de las webs (el proxy solo deja los registros de paquetes). Se consultaron resultados de buscador sobre las técnicas, sin descargar código ni recursos:

- IK de dos huesos para muñeca o tobillo:
  - [Unreal · Two Bone IK](https://docs.unrealengine.com/4.26/en-US/AnimatingObjects/SkeletalMeshAnimation/NodeReference/SkeletalControls/TwoBoneIK);
  - [Unity · SolveTwoBoneIK](https://docs.unity.com/en-us/engine/7000.0/script-reference/unity/animations/core/solvetwoboneik).
- Mano secundaria en armas a dos manos:
  - [Esoteric · Holding a two-handed weapon](https://eu.esotericsoftware.com/blog/Holding-a-two-handed-weapon);
  - [Kinemation · Attach Hand Layer](https://kinemation.gitbook.io/scriptable-animation-system/fundamentals/animator-layers/attach-hand-layer).
- Capas del tren superior y encajes en la mano:
  - [foro de Unity](https://forum.unity.com/threads/bone-position-in-animation-layers.561334/);
  - [foro de Unreal](https://forums.unrealengine.com/t/ik-hands-weapons/20899).
- Cuerda del arco que sigue a la mano, con rebote aditivo al soltar:
  - [foro de Unreal · Bow String Animation](https://forums.unrealengine.com/t/bow-string-animation/77387);
  - [How to make an animation of releasing the string of bow?](https://forums.unrealengine.com/t/how-to-make-an-animation-of-releasing-the-string-of-bow/359601).

**Adaptación al motor:**
- three.js no trae IK de manos;
- se escribió un solucionador propio (ley de cosenos) que se aplica después del mezclador, más una capa por huesos (brazos y dedos) en lugar de máscaras de clip;
- la cuerda se recalcula hacia el punto de la mano que tensa (`setBowDraw` con el punto de encoche); no se deforma ninguna malla con esqueleto.
- **Mecánica propia:** no se copian animaciones ni datos de ningún juego.

## 12. Limitaciones conocidas

- Las posturas aproximan clips de UAL pensados para otro gesto. Con algunos (giros bruscos o la esquiva), la mano secundaria se suelta un instante: es intencionado, porque la capa se atenúa durante la esquiva.
- La comprobación de choques es por posturas probadas, no continua.
- `shield` y `staff` están preparados en los datos, pero no hay escudos ni bastones en el juego (llegan en la M6).
- La lanza explorando se lleva con una sola mano.
- Nada se ha probado en un móvil físico.

## 13. Preparación de la parte B y de la M6

- **Catálogo futuro:** espadas largas, mazas, escudos, bastones y variantes. Basta con una entrada en `WEAPON_GRIPS`, o una familia nueva con `base`. Los golpes propios se declaran en `attack.moves`.
- **El banco y la prueba cubren cualquier id nuevo** sin tocar el código (`W=…`).
- **La parte B** (supervivencia, refugios, descanso, equilibrio táctico y mapa) no se ha empezado.
