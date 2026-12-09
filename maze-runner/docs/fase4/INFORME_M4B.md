# Informe · Misión 4 · Parte B: exploración, secretos, recursos y peligros

Rama `claude/funny-edison-k3a4i4`. Punto de partida: `8fe3f23`, el cierre de la parte A, desplegado en producción. La misión completa está en `docs/continuidad/misiones/M04_B_exploracion.md`, la decisión de arquitectura es el ADR-015 (`docs/fase1/DECISIONES.md`) y la narrativa está en `docs/fase4/NARRATIVA_M4B.md`.

> **Cómo se ha probado.** Todo lo de este informe se midió en este contenedor:
> - pruebas automáticas en Node;
> - el juego real en Chrome sin pantalla, con GL por software (SwiftShader).
>
> **No se ha probado en un móvil físico.** Los fps de SwiftShader no representan un teléfono: sirven para comparar versiones en el mismo equipo.

## 1. Auditoría previa

Lo que había antes de la M4B, y lo que se hizo con cada cosa:

| Ya existía | Estado antes | Qué hace ahora la M4B |
|---|---|---|
| Portones de la M3 (`w.gates`: colisión, animación, guardado y sincronización del cooperativo) | Solo portones visibles con palanca | Se reutilizan para los **portones ocultos** de las salas secretas (`kind:'hidden'`, `ex:true`). No hay un segundo motor de puertas. |
| Cofres, restos y vetas de la M3 | Funcionaban; botín por sector | Se conservan. Las cámaras y alijos de la M4B son puntos nuevos, con botín determinista propio. |
| Inventario: `p.mats` y la mochila (`ui.js`) | Materiales de la M3 | Los 19 recursos nuevos van **al mismo** `p.mats`, con su propio bloque en la mochila. No hay inventario paralelo. |
| Trampas antiguas (`explore.js`: dardos y fosos) | **Se distinguían desde lejos** (la misión pide corregirlo) | De lejos se funden con el suelo; de cerca, o una vez vistas, se distinguen (`explore3d.js` `fadeable`). |
| Catálogo de biomas de la M4A (`BIOME_CATALOG`) | Peligros, recursos, criaturas, puntos de interés y `dayNight.creatures` **declarados sin efecto** (INFORME_M4A §6) | Todos tienen efecto: ver §§ 4 a 8. |
| Mapa y minimapa | Muros, regiones, sectores, entradas y refugios | Los muros secretos se pintan como muro y el minimapa no ve a través de ellos. Lo descubierto se añade sin saturar (§9). |

## 2. Correcciones

- **Trampas antiguas visibles desde lejos** (pedido explícito de la misión): corregido, ver §1.
- **Guardianes que eran criaturas añadidas.** La primera versión creaba 12 criaturas nuevas como guardianes: una partida de la M3 cargaba con 102 criaturas en vez de 90. Lo detectó `test-oldsave` en la regresión. Ahora se reutilizan criaturas que ya existían (§5.2).
- **Criaturas sumergidas que seguían sumergidas en seco.** Al salir del agua se borraba `ambush`, pero no `submerged`. Lo encontró la prueba nueva de `test-explore` en este cierre; corregido en `discovery._creatures`.
- **Criaturas sumergidas sin efecto visual.** La regla existía, pero nada lo mostraba. Ahora la criatura se hunde 0,55 u en el agua y sale al atacar (`render3d._sink`, solo dibujo).
- **Texto de una inscripción** que contradecía otra pista (`data/exploration.js` `LORE`): corregido.
- Errores de la parte A y antiguos: ver `docs/fase4/INFORME_M4A.md` §2 y `docs/continuidad/ESTADO_ACTUAL.md` §4.

## 3. Arquitectura (ADR-015)

| Capa | Archivo | Qué contiene |
|---|---|---|
| Datos | `src/data/exploration.js` | Única fuente de verdad: `POI_TYPES`, `RESOURCES` (19), `HAZARDS` (7), `SECRET_KINDS` (6), `BIOME_EXPLORE` (qué tiene cada bioma), `CREATURE_RULES`, `DIFF_EXPLORE` (efecto de la dificultad) y `LORE`. `validateExplore()` comprueba la coherencia con `BIOME_CATALOG`. |
| Lógica determinista | `src/exploreworld.js` (sin three.js) | En dos fases. **Antes** de la capa de biomas busca «bolsas» de pasillos sin salida (Tarjan iterativo, subárboles de hasta 24 celdas sin escotillas, entradas ni puntos de interés) y convierte su boca en un portón oculto. **Después** amuebla cada sala y reparte peligros, recursos, raros, historia y guardianes. Cada paso usa su propio flujo de azar: **misma semilla ⇒ mismo mundo** en todos los clientes. |
| Estado y reglas | `src/discovery.js` | Interacción, pistas, recogida, uso y refinado de recursos, peligros, criaturas por bioma, mapa y guardado. |
| Presentación | `src/discovery3d.js` | Piezas por bloques desde `stream3d`, con geometrías y materiales compartidos, igual que los cofres de la M3. |

**Lo que no cambia:** las dimensiones y la estructura del laberinto (las salas son pasillos que ya existían), la Región 1 (`test-sectors`, y `test-explore` lo comprueba con y sin la capa) y el azar de la M3 y la M4A. `World.noExplore = true` devuelve el mundo de la M4A.

**Añadir un bioma nuevo** solo requiere una entrada en `BIOME_CATALOG` (M4A) y otra en `BIOME_EXPLORE`. Las dos capas recorren los biomas por datos y no tienen casos especiales por nombre en el código de reparto.

## 4. Biomas y sectores

Cifras reales de la capa con la semilla de hoy (`20261209`). El número de salas cambia con la semilla: entre 12 y 17 en las semillas probadas.

| Bioma | Sectores | Secretos | Recursos (nodos) · raro | Peligros | Historia |
|---|---|---|---|---|---|
| Bosque | `s02`, `s11` | vegetación, grieta (2) | 18 · Ámbar viejo (2) | zarzas (8) | campamentos, explorador, inscripciones |
| Pantano | `s08`, `s09` | agua, vegetación (2) | 28 · Savia negra (2) | fango (6), gas (4) | exploradores, esqueletos |
| Ruinas | `s01`, `s03`, `s05`, `s10` | combinación, piedra, grieta (3–4) | 64 · Objeto histórico (4) | techo inestable (8) | altares, símbolos, inscripciones, exploradores |
| Fortaleza | `s04`, `s06`, `s07` | escombro, piedra (2) | 13 · Insignia de la guardia (3) | losas cuarteadas (9), saeteras (4) | campamentos, esqueletos, inscripciones |
| Cavernas | `s12` (subsuelo) | grieta, escombro (2) | 16 · Lumita (1) | roca mojada (4), techo inestable (2) | explorador, esqueleto, inscripción |

En total, con esta semilla: 12 salas secretas, 224 puntos de interés y 45 peligros. **Nada de la M4B en la Región 1** (lo comprueba la prueba).

## 5. Secretos, cámaras y puntos de interés

### 5.1 Salas secretas

Seis tipos. Todos funcionan de principio a fin en el juego real (`test-explore`: pista, mecanismo, se abre, se pasa y se guarda):

| Tipo | Pista en el muro | Cómo se abre |
|---|---|---|
| Vegetación | enredaderas más densas que se mueven con una corriente; susurro de hojas | apartarlas |
| Grieta | una grieta en zigzag; silbido de aire | empujar |
| Piedra | un sillar distinto | buscar y empujar el mecanismo, que está en otro sitio (el muro solo no se abre) |
| Agua | franja mojada; burbujas | tantear el muro bajo el agua |
| Escombro | cascotes que no llegan al techo y corriente de aire | apartarlos; hace falta fuerza (nivel 2 o más) |
| Combinación | un ojo tallado y una inscripción | pulsar 3 piedras con símbolo en el orden de la inscripción; un error las reinicia |

- **Sutiles, pero no imposibles.** La pista está en el propio muro, nunca en un icono flotante. Las pistas de oído suenan solo cerca (7,5 u) y espaciadas (una cada 2,6 s como mínimo).
- **El mapa no las revela.** El muro secreto se pinta como muro, el minimapa no ve la sala y el tesoro no se alcanza a través del muro (las tres cosas, comprobadas).
- **Cooperativo.** Si otro corredor abre una sala, se abre también para los demás (`remoteSecret`, mediante el portón compartido de la M3).

### 5.2 Cámaras del tesoro y alijos

- Cada sala tiene una **cámara** (cofre especial) o un **alijo**. Dan materiales, recursos, monedas y, a veces, el raro del bioma.
- **El botín es determinista** (semilla, dificultad e id): ni recargar ni descargar el sector lo cambian ni lo duplican.
- **Dificultad:** `loot` de ×1,25 en Fácil a ×0,85 en Pesadilla, y probabilidad de raro de 0,9 a 0,5. **El Sello de los Primeros** es la recompensa exclusiva de Pesadilla, y `variants.sanitizeGear` lo retira en las demás dificultades.
- **Guardianes.** En ruinas, cavernas y fortaleza, cámaras y raros tienen un guardián. **No es una criatura nueva**: una de las que ya reparte la M3 en ese sector pasa a guardar, con correa corta, y siempre quedan al menos dos patrullando. Con la semilla de hoy son 9 de las 47 criaturas de la expansión. En Fácil duermen; en Pesadilla aguantan un 50 % más.

### 5.3 Otros puntos de interés

- **Historia:** exploradores con mochila (algunos con objetos), esqueletos, campamentos destruidos, inscripciones y altares.
- **Exploración:** puertas misteriosas, entradas bloqueadas, mecanismos y símbolos.
- **Del mundo existente:** refugios, cofres y entradas de la M3.

Cada punto tiene id estable, tipo, sector, bioma, posición, estado de descubrimiento, requisitos, interacción, recompensa, estado persistente, regla de regeneración (los recursos) y nivel de peligro (el del sector).

## 6. Recursos (19)

Cada recurso tiene identidad, icono, rareza, valor, procedencia, uso actual y uso previsto en misiones futuras (`RESOURCES`).

| Bioma | Comunes | Poco comunes | Raro |
|---|---|---|---|
| Bosque | Madera, Fibras, Hierbas medicinales | Resina | Ámbar viejo |
| Pantano | Raíces de mangle, Juncos | Hongos del pantano | Savia negra |
| Ruinas | Fragmentos antiguos | Componentes de mecanismo | Objeto histórico |
| Cavernas | Piedra de cantera | Mineral de hierro, Cristal de cueva | Lumita |
| Fortaleza | Componentes metálicos | Acero reforzado | Insignia de la guardia |

**Utilidad hoy (comprobada):**
- recoger: una vez por nodo, con su pista;
- **los recursos vuelven a crecer en unos días** (los raros y el botín no: son permanentes);
- **usar** desde la mochila: hierbas y hongos curan, y resina y cristal recargan la linterna;
- **refinar**: 2 unidades → 1 material de la M3 (mineral o componentes metálicos → hierro; componentes de mecanismo → circuito);
- **vender a Brann** con el artículo nuevo «Venderle recursos del exterior».

**Preparado, sin implementar** (lo pide la misión): fabricación, mejoras, armaduras y comercio avanzado. Cada recurso dice en `future` para qué servirá (p. ej. madera → barricadas en refugios, M5).

## 7. Peligros ambientales (7)

| Peligro | Bioma | Señal | Efecto |
|---|---|---|---|
| Fango profundo | pantano | burbujas, barro más oscuro y brillante | frena ×0,55 y agota |
| Gas del pantano | pantano | neblina amarillenta y un siseo | daño lento (3 por segundo) y menos visibilidad |
| Zarzas | bosque | matorral de espinas con bayas rojas | frenan ×0,7 y hieren al moverse dentro |
| Techo inestable | ruinas, cavernas | grietas en lo alto y polvo que cae | golpe de piedras 1,3 s después del aviso |
| Losas cuarteadas | fortaleza | baldosas un poco hundidas con grietas finas | golpe y aturdimiento, **solo si se corre** encima; luego quedan aprendidas |
| Roca mojada | cavernas | roca brillante de humedad | resbala al correr |
| Saeteras | fortaleza | agujeros finos en el muro y una losa más clara | dardo 0,45 s después de pisar la losa |

- **Aviso proporcionado.** El tiempo de aviso cambia con la dificultad (`warn` ×1,5 en Fácil y ×0,75 en Pesadilla).
- **Muertes justas.** En Fácil y Normal **un peligro nunca remata**. En Difícil y Pesadilla no mata de un golpe a quien tenga más del 40 % de la vida (comprobado: con 45 % sobrevive, con 10 % no).
- **Trampas que se integran.** Las losas son casi invisibles hasta que se aprenden. Las trampas antiguas de la M3 se funden con el suelo de lejos (§1).

## 8. Criaturas por bioma

Se reutilizan las criaturas existentes; no hay especies nuevas.

| Bioma | Regla (`CREATURE_RULES`) | Comprobado |
|---|---|---|
| Bosque | Los acechadores **emboscan**: quietos entre la maleza hasta que te acercas (9 u; ×1,3 de noche) | ✅ |
| Pantano | Comunes y acechadores **sumergidos** en el agua: se ven hundidos y salen al atacar | ✅ |
| Ruinas, cavernas | **Guardianes** de cámaras y raros | ✅ |
| Fortaleza | Guardianes y **correa corta** (22 u): defienden, no persiguen | Regla aplicada en el código, sin prueba propia |
| Todos | **Actividad de día y de noche** (`dayNight.creatures` de la M4A): cambia el radio al que despiertan (bosque: ×0,8 de día y ×1,15 de noche) | ✅ |

No se satura: **el número de criaturas es el mismo que en la M4A** (47 en la expansión con la semilla de hoy; `test-oldsave` lo comprueba). Solo cambia el comportamiento de las que ya reparte la M3.

## 9. Mapa y descubrimiento

- Los puntos que se ven (historia, cámaras ya abiertas, recursos) se registran al tenerlos en línea de vista a menos de `SEE_R`.
- **Los secretos solo aparecen en el mapa cuando se han abierto.** El mapa no revela salas ni tesoros.
- Se dibujan con marcas pequeñas por tipo, sin etiquetas, para no saturar el mapa (`discovery.drawMap`, llamado desde `minimap.js`).
- Las regiones, los sectores explorados, las entradas y los refugios siguen como en la M3.
- **Mapa táctil:** el estado (`found`, `done`) está separado del dibujo, para que la mejora futura del mapa táctil solo tenga que leerlo.

## 10. Persistencia y protección contra exploits

- **Dónde se guarda.** El estado vive dentro del de la expansión, en `wx.state.ex`: `found`, `done`, `taken`, `sym`, `haz` y `hint`. Viaja en la misma ranura individual y **nunca toca los datos del cooperativo**.
- **Partidas antiguas.** Cargan con un estado vacío y validado (`applyState`). Si el jugador estaba dentro de una sala que ahora existe, esa sala se abre sola.
- **Qué es permanente y qué no.** Permanentes: secretos abiertos, cámaras saqueadas, mecanismos, símbolos y trampas aprendidas. Regenerables: los nodos de recurso, que vuelven a crecer en unos días.
- **Sin duplicados.** El botín es determinista y se marca al tomarlo. Descargar y recargar el sector no lo repone, y saquear dos veces no da nada (comprobado).
- **Pesadilla.** Las reglas de muerte y progresión no cambian. La M4B no añade ninguna vía para recuperar un personaje muerto.

Comprobado en el juego real con la misma ruta que «Continuar» (guardar → cargar): los secretos abiertos siguen abiertos, los cerrados siguen cerrados y los recursos tomados siguen tomados.

## 11. Audio y cambios visuales

- **Audio.** Las pistas de oído de los secretos (silbido de la grieta, burbujas, hojas y corriente) se generan con el sintetizador que ya tenía el juego, sin archivos nuevos. Suenan solo cerca y espaciadas: en 20 s de juego junto a un secreto sonaron 6 veces, y la prueba falla si pasan de 9.
- **Visual.** Todo con geometría y materiales propios (`discovery3d.js`):
  - enredaderas, grietas en zigzag, sillares, franjas mojadas y ojos tallados en los muros;
  - cofres especiales, campamentos con lona, esqueletos y restos (`buildRemains`), altares, inscripciones y piedras de símbolo;
  - peligros con su señal (charcos de fango, neblina de gas, zarzas, polvo que cae, losas, brillo húmedo y saeteras).
- **Color.** Los colores se oscurecieron ×0,3 en espacio lineal para que no se vean lavados con el tono ACES del juego.

Capturas en §13.

## 12. Licencias y recursos externos

**No se incorporó ningún recurso externo ni dependencia nueva.** Todo es geometría, materiales y sonido sintetizado propios, y reutiliza lo que ya está en `docs/LICENCIAS.md`. Presupuesto: 0 €.

Pendiente heredado (P-M4-6): `models/nature.glb`, `nat_bark` y `nat_leaves` siguen sin autor ni licencia documentados. Está preguntado al propietario.

## 13. Pruebas

### 13.1 `tools/test-explore.mjs` (nueva): 45/45

**Parte en Node:**
- misma semilla ⇒ misma capa de exploración (5 semillas);
- en cada semilla hay secretos en los 5 biomas, raros y peligros;
- la Región 1 es idéntica con y sin la capa.

**En el juego real (Chrome):**
- **Salas secretas:**
  - salas en los 5 biomas, con los 6 tipos de secreto;
  - nada en la Región 1, ningún punto encima de otro y nada dentro de un muro;
  - empiezan ocultas e infranqueables; el mapa no las revela y el minimapa no ve a través;
  - cada tipo: pista, mecanismo, se abre, se pasa y queda guardado.
- **Tesoro:** da recompensas, no se saquea dos veces y el botín es determinista.
- **Recursos:**
  - se recogen una vez y vuelven a crecer;
  - se pueden usar (curar), refinar y vender a Brann.
- **Peligros:**
  - frenan;
  - la trampa no remata en Normal y queda aprendida;
  - la regla del 40 % en Pesadilla se cumple;
  - el gas se ve.
- **Criaturas:**
  - los guardianes duermen en Fácil y están despiertos en Difícil;
  - emboscada en el bosque, sumergidas en el pantano (y no en seco);
  - actividad distinta de día y de noche.
- **Audio:** las pistas de oído suenan espaciadas.
- **Mapa y guardado:**
  - el mapa se dibuja;
  - el estado viaja en la partida guardada;
  - guardar → cargar lo conserva todo.
- **Errores:** no hay errores de JavaScript.

### 13.2 Capturas (`tools/shots-explore.mjs`, juego real, primera persona)

32 capturas en `docs/fase4/m4b/`. Una selección:

| | | |
|---|---|---|
| ![](m4b/secreto_grieta.png) grieta | ![](m4b/secreto_vegetacion.png) vegetación | ![](m4b/secreto_combinacion.png) combinación |
| ![](m4b/camara.png) cámara | ![](m4b/explorer.png) explorador | ![](m4b/camp.png) campamento |
| ![](m4b/peligro_fango.png) fango | ![](m4b/peligro_gas.png) gas | ![](m4b/peligro_derrumbe.png) techo inestable |
| ![](m4b/raro_bosque.png) ámbar (bosque) | ![](m4b/raro_cavernas.png) lumita (cavernas) | ![](m4b/recurso_pantano.png) recurso del pantano |

Con el perfil «bajo» fijo (`PROFILE=bajo OUT=docs/fase4/m4b/bajo`), para comprobar la nitidez: 6 capturas en `docs/fase4/m4b/bajo/`.

| | | |
|---|---|---|
| ![](m4b/bajo/secreto_vegetacion.png) vegetación | ![](m4b/bajo/camara.png) cámara | ![](m4b/bajo/peligro_gas.png) gas |
| ![](m4b/bajo/recurso_bosque.png) recurso del bosque | ![](m4b/bajo/raro_cavernas.png) lumita | ![](m4b/bajo/peligro_saeteras.png) saeteras |

### 13.3 Regresión completa

Ejecutada en este entorno el 9 de diciembre de 2026. Todo son **pruebas automáticas** (Node, o Chrome con SwiftShader); `test-coop` usa además dos y tres clientes reales contra Supabase. Nada se ha probado en un móvil físico.

**Primera pasada completa** (CONTINUIDAD §7, más `test-biomes` y `test-explore`):

| Prueba | Resultado | Prueba | Resultado |
|---|---|---|---|
| `test-world` | ✅ | `test-occlusion` | ✅ |
| `test-sectors` (Región 1 idéntica) | ✅ | `test-stream` | ❌ → ✅ (ver abajo) |
| `test-nav` | ✅ | `test-expansion` | ✅ |
| `test-slots` | ✅ | `test-devtools` | ✅ |
| `test-explore` | ✅ | `test-xnav` | ✅ |
| `test-biomes` | ✅ 120/120 | `test-loco` | ✅ 49/49 |
| `test-coop-slots` | ✅ 7/7 | `test-perf` | ✅ 9/9 |
| `test-difficulty` | ✅ 56/56 | `test-ai` | ✅ 28/28 |
| `test-runs-server` | ✅ 16/16 | `test-cine` | ✅ |
| `test-gameplay` | ❌ 63/64 → ✅ 64/64 | `test-escape` | ✅ 18/18 |
| `test-mobile` | ✅ 12/12 | `test-expedition` | ✅ 17/17 |
| `test-m42-ui` | ✅ | `test-v19` | ✅ 26/26 |
| `test-audio` | ✅ 18/18 | `test-oldsave` contra `2920694` (E2) | ✅ |
| `test-bowpad` | ✅ 7/7 | `test-oldsave` contra `a1e56f0` (M3) | ❌ → ✅ (ver abajo) |
| | | `test-coop` | ❌ 24/25 → ✅ 25/25 |

**Lo que falló y cómo se resolvió:**
- **`test-oldsave` contra la M3: un fallo real de la M4B.** Los guardianes eran 12 criaturas **añadidas**, y una partida de la M3 cargaba con 102 criaturas en vez de 90. Ahora los guardianes son criaturas que ya existían (§5.2). Repetida: ✅ («criaturas intactas: 90, 47 de la expansión»).
- **`test-stream`: no era una fuga.** Marcaba 3 geometrías «sin liberar» (cono, anillo y nube de polvo). Son las geometrías compartidas de la exploración, que se crean una sola vez a propósito, igual que las primitivas de la M3; la prueba solo excluía estas últimas. Ahora excluye también las de la exploración. Repetida: ✅, con 0 sin liberar.
- **`test-gameplay` («renderiza sin congelarse»):** 4,8 fps frente a un umbral de 5, mientras se ejecutaba a la vez otra prueba con Chrome. Repetida sin nada más en marcha: 5,5 fps, 64/64.
- **`test-coop` (24/25), un caso distinto en cada pasada.** «El invitado recoge un objeto» en la primera y «si el anfitrión se va, el invitado se pausa» en la segunda. Las dos comprobaciones esperaban un tiempo fijo de reloj (2,5 s y 6 s) con tres clientes en SwiftShader a 1–3 fps. Ahora esperan a que ocurra, con un tope (la condición que se comprueba es la misma). Repetida dos veces: 25/25.

**Después de los arreglos** se repitieron las pruebas que tocan: `test-sectors`, `test-explore` (45/45), `test-oldsave` contra las dos versiones, `test-stream`, `test-xnav`, `test-expansion`, `test-gameplay` (64/64) y `test-coop` (25/25 dos veces), todas en verde.


**Pasada final** (sobre el código de cierre, con la fusión de piezas y los guardianes reutilizados): 29 ejecuciones (27 pruebas, `test-oldsave` contra dos versiones). 26 en verde a la primera, entre ellas `test-sectors`, `test-explore` 45/45, `test-biomes` 120/120, `test-oldsave` contra M3 y E2, `test-stream`, `test-loco` 49/49, `test-perf` 9/9, `test-expedition` 17/17 y `test-coop` 25/25. Tres fallos con una causa común:
- **La M4B alarga la generación del mundo.** Para colocar cada punto se pregunta a la capa de biomas si el sitio está libre, y eso construye al empezar los accesorios de unos 320 de sus 920 bloques (antes se construían durante el juego, al acercarse). Medido en Chrome: de 150–207 ms a 400–480 ms. El inicio de partida completo (del botón a jugar) queda dentro del ruido: 3,1–3,8 s en la M4A y 3,2–4,0 s en la M4B, con los mismos fps al empezar. Se recortó un 12 % de esos bloques sin cambiar el mundo (comprobado con la huella de 12 semillas).
- **`test-m42-ui`** miraba el estado 600 ms después de pulsar «Empezar» y la partida aún se estaba generando. Ahora espera a que empiece, con tope. Repetida: 37/37.
- **`test-audio`** («la música de combate se mantiene y luego se calma»): la retención de 6 s se cuenta desde que empezó la música de combate, y bajo carga se consumía entre un paso y otro de la prueba. Ahora la prueba cuenta desde que termina la caza. Repetida: 18/18.
- **`test-gameplay`** («renderiza sin congelarse», umbral 5 fps): 4,0 fps. Repetida: 64/64 con 5,1 fps. La medida oscila entre 5 y 10 fps de una ejecución a otra en las dos versiones (M4A: 5,8 y 10,3; M4B: 9,5 y 9,0), así que no es una regresión.

## 14. Rendimiento y memoria

Medido igual que en la parte A (`tools/bench-scenes.mjs`, Chrome con SwiftShader, **render por CPU sin GPU**, `NOADAPT=1`). Compara la M4B con el cierre de la M4A en las mismas escenas. Sirve para comparar versiones, no para predecir los fps de un teléfono. Entre pasadas, las medidas oscilan alrededor de ±1 fps.

| Escena | Medio M4A | Medio M4B | Bajo M4A | Bajo M4B |
|---|---|---|---|---|
| campamento | 4 fps · 132 764 tri · 355 llam. | 3,9 fps · 132 764 tri · 355 llam. | 7,8 fps · 132 726 tri · 351 llam. | 8,1 fps · 132 726 tri · 351 llam. |
| pasillo día | 5,3 fps · 104 591 tri · 290 llam. | 5,6 fps · 104 591 tri · 290 llam. | 11,9 fps · 78 095 tri · 282 llam. | 11,3 fps · 78 095 tri · 282 llam. |
| pasillo noche | 4,9 fps · 100 769 tri · 164 llam. | 5,4 fps · 100 769 tri · 164 llam. | 12,7 fps · 63 353 tri · 128 llam. | 11,5 fps · 63 353 tri · 128 llam. |
| túneles | 6,8 fps · 26 223 tri · 43 llam. | 7,8 fps · 26 223 tri · 43 llam. | 18,1 fps · 26 223 tri · 43 llam. | 17,5 fps · 26 223 tri · 43 llam. |
| ruinas día | 4,7 fps · 94 350 tri · 161 llam. | 4,8 fps · 104 374 tri · 178 llam. | 11,8 fps · 59 438 tri · 125 llam. | 10,1 fps · 67 480 tri · 142 llam. |
| ruinas noche | 5,7 fps · 87 485 tri · 98 llam. | 4,4 fps · 79 381 tri · 88 llam. | 13,1 fps · 54 516 tri · 73 llam. | 13,4 fps · 54 636 tri · 75 llam. |
| bosque día | 3,7 fps · 147 719 tri · 186 llam. | 3,6 fps · 155 193 tri · 213 llam. | 9,2 fps · 105 136 tri · 164 llam. | 7,9 fps · 107 612 tri · 180 llam. |
| bosque noche | 3,7 fps · 163 863 tri · 218 llam. | 3,7 fps · 172 457 tri · 246 llam. | 8 fps · 111 240 tri · 176 llam. | 7,9 fps · 113 716 tri · 192 llam. |
| pantano día | 4,7 fps · 122 503 tri · 112 llam. | 4,1 fps · 133 849 tri · 136 llam. | 10,6 fps · 94 478 tri · 104 llam. | 10,7 fps · 98 726 tri · 116 llam. |
| fortaleza día | 5,9 fps · 54 335 tri · 107 llam. | 5,3 fps · 63 147 tri · 139 llam. | 13,7 fps · 36 037 tri · 89 llam. | 12,6 fps · 45 339 tri · 120 llam. |
| cavernas | 6,5 fps · 41 317 tri · 70 llam. | 6,5 fps · 39 525 tri · 71 llam. | 15,9 fps · 38 037 tri · 62 llam. | 14 fps · 38 213 tri · 67 llam. |

**Lectura:**
- **Región 1** (campamento, pasillo y túneles): mismos triángulos y llamadas que la M4A, porque la M4B no pone nada allí. Las diferencias de fps son ruido de la medida.
- **Ruinas Exteriores:** según lo que haya a la vista, entre −9 % y +26 % de triángulos y entre −10 y +32 llamadas por escena. En «bajo», los fps quedan hasta 1,9 por debajo (cavernas 15,9 → 14; ruinas de día 11,8 → 10,1; bosque de día 9,2 → 7,9). El pantano y las ruinas de noche quedan igual. En «medio», la diferencia más grande es en las ruinas de noche (5,7 → 4,4).
- **Optimización hecha en el cierre.** La primera medida de la M4B daba, en «bajo», 231 llamadas en el bosque y 143 en la fortaleza (frente a 164 y 89 en la M4A): cada pieza era un conjunto de mallas sueltas (una zarza, por ejemplo, eran 32). Con `discovery3d.mergeStatic`, lo estático de cada pieza queda en una malla por material, y lo que se anima (tapas, losas, mochilas) se fusiona por dentro. Resultado: bosque 231 → 180 y fortaleza 143 → 120. La imagen no cambia (comparada captura a captura).
- **Carga:** unos 10 s hasta el menú, como antes. **Memoria JS:** el máximo por escena queda en 171–175 MB, frente a 163–177 MB en la M4A.

**Memoria y carga dinámica:**
- las piezas de la M4B se construyen por bloques desde `stream3d`, igual que los cofres de la M3, y se liberan con su bloque;
- `test-stream`: de las más de 1 800 geometrías creadas al recorrer los 12 sectores, ninguna queda sin liberar ni en uso;
- `test-perf`: no crecen ni las geometrías ni la memoria entre partidas;
- nada de la exploración está activo fuera de los bloques cargados; las criaturas siguen el despertar por sectores de la M3.

**Sin medir en un móvil físico.**

## 15. Pruebas integrales de la Misión 4 (§14 de la misión)

«Automática» quiere decir Node o Chrome con SwiftShader en este entorno. **Nada se ha comprobado en un móvil físico.**

| # | Prueba | Estado | Cómo se comprobó |
|---|---|---|---|
| 1 | Funcionamiento de las misiones anteriores | ✅ | Regresión completa (§13.3), con la Región 1 idéntica (`test-sectors`) y las partidas de M3 y E2 cargando (`test-oldsave`). |
| 2 | Existencia real de los cinco biomas | ✅ | `test-biomes` (120/120): se entra en cada bioma, de día y de noche. |
| 3 | Diferenciación visual | ✅ | Material, vestido y partículas propios por bioma (`test-biomes`); capturas de `INFORME_M4A` §3 y de §13.2. |
| 4 | Transiciones ambientales | ✅ | `test-biomes`: niebla y audio mezclados en el borde entre ruinas y fortaleza. |
| 5 | Audio propio | ✅ | `test-biomes` (camas y sonidos por bioma) y `test-audio` (18/18). |
| 6 | Mejora del sonido diurno | ✅ | Entre 5 y 9 dB menos de día según el bioma, medido sobre los archivos reales (`INFORME_M4A` §1.3). Es una medida, no una escucha en un teléfono. |
| 7 | Secretos funcionales | ✅ | `test-explore`: los 6 tipos, cada uno con pista, mecanismo, apertura, paso y guardado, en el juego real. |
| 8 | Cámaras del tesoro | ✅ | `test-explore`: dan recompensa, no se saquean dos veces y el botín es determinista; no se alcanzan a través del muro. |
| 9 | Recolección de recursos | ✅ | `test-explore`: se recoge una vez, con pista, y vuelve a crecer. Recursos y raros en los 5 biomas. |
| 10 | Integración con inventario | ✅ | `test-explore`: los recursos van a `p.mats` (la mochila de siempre); usar (cura), refinar (mineral → hierro) y vender a Brann. |
| 11 | Descubrimientos en el mapa | ✅ | `test-explore`: el mapa se dibuja, pinta los muros secretos como muro y el minimapa no ve las salas. |
| 12 | Persistencia | ✅ | `test-explore`: guardar → cargar conserva secretos abiertos y cerrados y recursos tomados. `test-oldsave` contra M3 y E2. |
| 13 | Protección contra duplicación | ✅ | `test-explore`: el tesoro no se saquea dos veces, el recurso no se recoge dos veces y el botín no cambia al recargar (determinista). |
| 14 | Colisiones | ✅ | `test-explore`: nada dentro de un muro, los secretos cerrados son infranqueables y, abiertos, se pasan. `test-biomes`: los obstáculos no aíslan celdas. `test-gameplay`, `test-loco`. |
| 15 | Peligros ambientales | ✅ | `test-explore`: frenan, la trampa no remata en Normal y queda aprendida, la regla del 40 % en Pesadilla y el gas se ve. |
| 16 | Ciclo de día y noche | ✅ | `test-biomes` (luz, niebla, partículas y audio por franja) y `test-explore` (actividad de criaturas distinta de día y de noche). |
| 17 | Cuatro dificultades | ✅ | `test-biomes` (biomas activos en las 4), `test-difficulty` (56/56) y `test-explore` (guardianes según dificultad, regla de Pesadilla, botín por dificultad). |
| 18 | Ausencia de acumulación de sonidos | ✅ | `test-explore`: las pistas de oído suenan espaciadas (6 en 20 s). `test-audio`: límites de voces. |
| 19 | Control de memoria | ✅ | `test-perf` (no crecen geometrías ni memoria entre partidas) y `test-stream` (0 geometrías sin liberar). Memoria JS máxima por escena: 171–175 MB (M4A: 163–177 MB). |
| 20 | Nitidez en calidad gráfica baja | ✅ | 6 capturas con el perfil «bajo» fijo y sin adaptación automática (`docs/fase4/m4b/bajo/`: secreto, cámara, recurso, raro, gas y saeteras). Se distinguen todas las piezas y el texto del HUD; «bajo» no baja la resolución por debajo de la nativa (tope de densidad 1,5). La vegetación tiene menos detalle de textura. Revisado en las capturas, no en un teléfono. |
| 21 | Rendimiento | ✅ con coste medido | Bench M4A/M4B (§14): la Región 1 queda igual; en las Ruinas Exteriores, hasta −1,9 fps en «bajo» con SwiftShader, después de fusionar las piezas. Generar el mundo tarda 250–300 ms más en Chrome; el inicio de partida completo queda dentro del ruido (3,2–4,0 s frente a 3,1–3,8 s). Sin medir en un móvil físico. |
| 22 | Capacidad de añadir nuevos biomas | ✅ | Por diseño, comprobado en el código: un bioma nuevo es una entrada en `BIOME_CATALOG` y otra en `BIOME_EXPLORE`; `validateBiomes` y `validateExplore` comprueban su coherencia. No hay una prueba que añada un bioma de verdad. |

## 16. Limitaciones conocidas

- **Sin móvil físico.** Nada de esto se ha probado en un teléfono real.
- **Salas con forma de pasillo.** Las salas secretas tienen la forma de los pasillos sin salida que ya había: no son habitaciones cuadradas. Fue la condición para no cambiar las dimensiones del laberinto.
- **Número de secretos variable.** Depende de la semilla (entre 12 y 17 en las semillas probadas).
- **Sin especies nuevas.** Guardianes, emboscadores y sumergidas son criaturas de la M3 con reglas nuevas. Las especies, animaciones y jefes nuevos quedan para más adelante, como pide la misión.
- **Fortaleza.** La correa corta de los defensores está aplicada en el código, pero no tiene prueba propia.
- **Trampas antiguas.** El fundido de lejos se ve en el juego, pero no tiene prueba automática específica.
- **Inicio de partida.** Generar el mundo tarda 250–300 ms más en Chrome que en la M4A, porque se construyen al empezar los accesorios de bioma de unos 300 bloques (antes, al jugar). El inicio completo queda dentro del ruido de la medida, pero en un teléfono lento se notará más. Si hiciera falta, la fase 2 de la capa podría consultar solo los obstáculos sin construir los accesorios.
- **Encuadre de una captura.** En la captura `simbolo.png`, un pilar tapa media imagen.
- **Recursos.** Hoy se usan, se refinan y se venden. La fabricación y las mejoras son de misiones futuras (cada recurso lo indica en `future`).
- **Pendientes del propietario:** P-03, P-M4-5 y P-M4-6 (`ESTADO_ACTUAL` §4).

## 17. Decisiones técnicas

- **ADR-015.** Salas talladas en bolsas de pasillos existentes, portón oculto reutilizando el motor de la M3 y estado dentro de la expansión.
  - Alternativas descartadas: ampliar el mapa (cambia sus dimensiones) y tallar en los muros (no había sitio).
- **Dos fases** alrededor de la capa de biomas: la vegetación no invade las salas y la M4A no cambia.
- **Azar por flujos propios** (`m4b:secret:…`): misma semilla ⇒ mismo mundo, también en el cooperativo.
- **Pistas en el mundo, no en la interfaz:** el texto de interacción solo aparece cuando ya estás delante.

## 18. Preparación de la siguiente fase (Misión 5: supervivencia, refugios, descanso y equilibrio táctico)

- **Recursos con usos previstos para la M5:** madera y fibras para barricadas y reparaciones en refugios; hierbas y hongos para consumibles; ámbar y lumita como combustible y luz.
- **Refugios.** Ya están en el mapa y en la persistencia de la M3. La M5 puede colgar de ellos el descanso y la fabricación básica.
- **Guardianes y cámaras.** Algunas cámaras están preparadas para futuros guardianes y jefes (`CREATURE_RULES`, `guardVault`).
- **Ganchos narrativos (no prometidos):** `docs/fase4/NARRATIVA_M4B.md`, «Ganchos para misiones futuras».
