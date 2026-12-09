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

### 13.3 Regresión completa

[REGR]

## 14. Rendimiento y memoria

[BENCH]

## 15. Pruebas integrales de la Misión 4 (§14 de la misión)

[CRITERIOS]

## 16. Limitaciones conocidas

- **Sin móvil físico.** Nada de esto se ha probado en un teléfono real.
- **Salas con forma de pasillo.** Las salas secretas tienen la forma de los pasillos sin salida que ya había: no son habitaciones cuadradas. Fue la condición para no cambiar las dimensiones del laberinto.
- **Número de secretos variable.** Depende de la semilla (entre 12 y 17 en las semillas probadas).
- **Sin especies nuevas.** Guardianes, emboscadores y sumergidas son criaturas de la M3 con reglas nuevas. Las especies, animaciones y jefes nuevos quedan para más adelante, como pide la misión.
- **Fortaleza.** La correa corta de los defensores está aplicada en el código, pero no tiene prueba propia.
- **Trampas antiguas.** El fundido de lejos se ve en el juego, pero no tiene prueba automática específica.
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
