# Informe de la Misión 6B, parte 2 (botín, equipamiento, guardianes, fabricación)

Rama: `claude/funny-edison-k3a4i4`. Se publica en dos entregas: la 1 cubre los bloques I–III y la 2 los bloques IV–VII.

**Cómo se ha verificado:**
- pruebas automáticas en Node;
- navegador sin interfaz (Chrome con SwiftShader);
- clientes independientes para el cooperativo.

**Nada se ha probado en un móvil físico.**

Auditoría inicial: `docs/fase6/AUDITORIA_M6B2.md`.

## Entrega 1: botín, equipamiento, el primer guardián, diario y escuadras (bloques I–III, §2–23)

Publicación: commit `5c672ac`, despliegue `dpl_CYzeqJKyrjixvSeBtAwngmKBvaC5 (READY, sw f6m6b3 comprobado en producción)`, sw `f6m6b3`. APK: `run 48730685988, correcta`.

### Inventario real de contenido

Lo cuenta el propio juego con `node tools/catalog.mjs` (o el botón «Catálogo de contenido» de `?dev=1`):

| Contenido | Antes de la parte 2 | Ahora |
|---|---|---|
| Armas con modelo 3D propio | 42 en 16 familias | **60** en 16 familias (7 únicas, 2 solo del guardián) |
| Conjuntos de armadura visibles | 5 | **11** |
| Criaturas | 21 (6 tipos de Griever y 15 especies) | 21, sin cambios en esta entrega |
| Guardianes (jefes reales) | 0 | **1**: el Custodio de la Cámara |
| Etapas territoriales de botín | — | 5: temprana, subsuelo, media, avanzada y profunda |
| Fuentes de botín · rarezas · afijos | 8 · 6 · 15 | 8 · 6 · 15 |
| Regiones jugables | 2 (más 2 preparadas) | 2 (más 2 preparadas), con 21 sectores |

### Lo hecho

| Pedido | Hecho | Prueba |
|---|---|---|
| **§2 Botín avanzado** | Tabla de etapas territoriales (`src/data/territory.js`): nivel, techo de rareza y botín «básico» según el sitio. `rollLootAt` la aplica a todas las fuentes. | `test-loot`: simulación de miles de tiradas por etapa, dificultad y fuente |
| **§3 Botín visible** | Lo que sueltan las criaturas cae al suelo en una bolsa junto al cuerpo. Lo valioso lleva una columna de luz. Las bolsas cercanas se juntan y hay un tope de bolsas: lo común caduca, lo raro nunca. Se guardan con la partida. | `test-lootdrop` y `test-loot` |
| **§4 Primeros ocho sectores** | Etapa temprana: piezas de nivel 1–2 y nada por encima de raro. Los Griever normales de la Región 1 ya pueden soltar equipo básico (≈10 %), y la primera pieza de la partida llega como mucho a la 4.ª ocasión. | `test-walk6b2` (recorrido real) |
| **§5–6 Territorios superiores y equilibrio** | Las etapas media, avanzada y profunda suben el nivel y la rareza. Normal: legendarias raras (< 12 % incluso en la etapa profunda), sin míticos. Pesadilla: el mítico existe y es rarísimo. | `test-loot` y `test-walk6b2` |
| **§7 Armas** | 18 armas nuevas, cada una con modelo y agarre propios: hueso, lucero del alba, hacha de verdugo, montante, estilete, daga ritual, alfanje, espada dentada, espada bastarda, martillo de guerra, pata de cabra, bastón herrado, lanza de cazador, escudos de hueso y de ruinas, y las del Custodio (filo y égida). | `test-arsenal` y `test-grips` 34/34 |
| **§8 Armaduras** | 6 conjuntos nuevos: Explorador, Cazador, Hueso, Guerrero de acero, Antiguo y Custodio. Cada uno se distingue a simple vista. | `shots-armaduras` y la foto `docs/fase6/m6b2_conjuntos.png` |
| **§9–11 Identidad, distribución y descubrimientos** | Cada familia tiene su estilo de combate (M6A). Las únicas siguen ligadas a una hazaña (por ejemplo, el Quiebramuros: abatir 3 Brutos). Las piezas de guardián solo salen del Custodio. | `test-loot` |
| **§12–13 La Huida transformada** | La Huida ya no acaba la partida. Los códigos de CRUEL y la secuencia abren el Agujero; la Huida por los túneles lleva a la **sala antigua de los exploradores**. | `test-escape`, `test-gameplay` y `test-boss` |
| **§14 Cámara del guardián** | Una sala circular monumental tallada en roca maciza del subsuelo, fuera de la Región 1: 8 columnas, antesala, sello, reja, braseros y un mural. El techo alto está pensado para no estorbar a la cámara en 3.ª persona. | `test-boss` |
| **§15 Primer jefe real** | **El Custodio de la Cámara**. Cuatro ataques que se anuncian en el suelo antes de golpear: mazazo, barrido, embestida y onda. Tiene aperturas: la maza clavada tras el mazazo, o el aturdimiento si su embestida acaba contra una columna. Le duele mucho más por la espalda o mientras está expuesto que de frente. Por debajo de la mitad pasa a la fase 2 (ruge y añade la onda; saltando la evitas). Con compañeros tiene más vida (+45 % por cada uno). La muerte sigue las reglas de la dificultad. | `test-boss`: todo correcto |
| **§16 Recompensa** | Garantizada y una sola vez: el Arcón del Custodio, con 5 piezas de su conjunto y su arma (respetando el techo de la dificultad), más vestigios de los exploradores, materiales y monedas. | `test-boss` (sin duplicados al guardar y cargar) |
| **§17 Progresión futura** | Tras la victoria, el montacargas sube al Área y empieza la etapa 1: la zona temprana pasa a dar hasta épico. La cámara es una estructura reutilizable (`carveGuardianChamber`). | `test-boss` |
| **§18 Partidas antiguas** | Una partida sin legado carga en la etapa 0 con la reja cerrada. Las partidas de las versiones anteriores siguen cargando. | `test-boss` y `test-oldsave` |
| **§19 El legado de los exploradores** | Mural, restos de un explorador, sello y textos del legado. | `test-boss` y `test-journal` |
| **§20 Diario del explorador** | Bitácora › Exploración: regiones y sectores visitados, criaturas, reliquias, guardianes y legado. Lo desconocido no se nombra. | `test-journal` |
| **§21 Catálogo de diagnóstico** | `?dev=1` › «Catálogo de contenido» y `node tools/catalog.mjs`. Solo lee: el guardado queda idéntico. | `test-journal` |
| **§22 Escuadras y botín** | Ver el equipo y la bolsa de cada compañero; darle una pieza («Guardar en su bolsa») y coger una pieza suelta («Coger»), sin duplicados. La experiencia del Custodio se reparte con los compañeros presentes. | `test-journal`, `test-crew` y `test-squad` |

### Errores corregidos (algunos venían de antes)

- **Las bajas no contaban con un golpe mortal contra armadura** (caparazón del Bruto o el Custodio de frente). El golpe volvía antes de contar la baja: no había ni botín ni recuento. Venía de la M6A (`combat.js`).
- **El arma única Quiebramuros podía salir legendaria en los ocho primeros sectores**, saltándose el techo de la etapa temprana. Ahora una única espera a un sitio cuya etapa admita su rareza. Lo descubrió el recorrido real.
- **Dos materiales compartían la clave `fragmento`**: los fragmentos antiguos (recurso común de las ruinas) y la reliquia nueva de esta entrega. La reliquia pasa a llamarse **vestigio de los exploradores**. No había llegado a producción, así que no necesita migración. De paso, los avisos de botín vuelven a mostrar el icono de los recursos del exterior.
- **En la etapa temprana casi no salía equipo de las criaturas**: los Griever normales no soltaban nada. Corregido (§4).

### Limitaciones conocidas

- Hay **un** guardián. La estructura sirve para más, pero los de las regiones 3 y 4 son de misiones futuras.
- Las regiones «Más allá de la Puerta de Hierro» y «Las Profundidades» siguen preparadas en el catálogo, sin generar.
- 5 de los 13 tipos de punto de interés siguen sin implementar: tesoro, puerta de guardián, mecanismo, refugio oculto y recurso raro. La cámara del Custodio es una estructura única, no un punto de interés repetible.
- La fabricación avanzada, la herrería y las mejoras son la entrega 2.
- Nada probado en un móvil físico.

## Entrega 2: fabricación, herrería, dificultades, online, rendimiento y cierre (bloques IV–VII, §24–45)

Publicación: commit `020aaf4`, despliegue `dpl_HvbgXMBpXtM5US8zERddGuaxwUVs (READY; en producción sirve sw `f6m6b4` y `src/craftui.js`)`, sw `f6m6b4`. APK: `GitHub Actions run 48758273733 cancelada por el push siguiente (`cancel-in-progress`); APK correcta en la run 48758528905 (commit aa3ac68, mismo código del juego más documentación)`.

Auditoría de la entrega: `docs/fase6/AUDITORIA_M6B2_E2.md`.

### Lo hecho

| Pedido | Hecho | Prueba |
|---|---|---|
| **§24–25 Fabricación y estaciones** | **44 recetas** (`src/data/recipes.js`): munición 9, consumibles 5, luces 3, herramientas 4, componentes 5, armas 8, armadura 10. Panel «⚒ Fabricar» (menú «más» y mochila) con cuatro pestañas: fabricar, reparar, mejorar y fundir. Cada receta dice qué falta. Tres estaciones: **sobre la marcha**; **banco**, junto a una hoguera o en una forja; y **forja**, la de Brann en el Área o un **yunque del Laberinto** (antesala de la Cámara y campamentos de las Ruinas, visibles en 3D y siempre en suelo libre). | `test-craft` 1–4 y 12 |
| **§26 Materiales** | Los de siempre más los de las especies (cuero, aguijón, hierro, circuito) y **huesos** de las bestias y sus guaridas. Las recetas piden poco de lo común: la fabricación acompaña a la aventura, no la sustituye. | `test-craft`, `test-species` |
| **§27 Reparación** | Por pieza en la forja (monedas y materiales según la rareza) y de campo con **piedra de afilar** (arma) o **remiendos** (armadura). | `test-craft` 5 y 10 |
| **§28 Mejoras +N** | +1 a +5 según la rareza (común +1 … legendaria +5). Cada nivel suma +6 % de daño o de protección **dentro de los topes** de siempre (`gearcalc.js`). Se ven en el nombre («+3»), se guardan con la pieza y una operación repetida no cobra dos veces. | `test-craft` 8 |
| **§29–30 Fusión y combinaciones** | Dos piezas iguales de la misma rareza dan una de la rareza siguiente (como mucho épica, y nunca por encima del techo de la dificultad). Pide confirmación, crea la nueva antes de gastar las dos y no duplica. Las únicas no se funden. Combinaciones: por ejemplo, flecha luminosa = flechas comunes + cristal. | `test-craft` 9 |
| **§31 Flechas especiales** | **Reforzada**: empuja y casi no se rompe. **Luminosa**: deja 45 s de luz verdosa que asusta un poco. Entran en el ciclo del arco. | `test-craft` 6 |
| **§32–33 Herramientas e iluminación** | **Cepo**: se arma en el suelo, atrapa, hiere y frena; hasta 3. **Antorcha**: se clava, da 4 min de luz del mundo y asusta; hasta 3. **Farol reforzado** (más alcance) seleccionable en la mochila. **Lente** (más alcance) y **celda** (−20 % de gasto por nivel) para la linterna y el farol. | `test-craft` 5–7 |
| **§34 Persistencia** | Munición, mejoras, luces, cepos, antorchas y +N se guardan. Las partidas anteriores cargan igual. | `test-craft` 11, `test-oldsave` (tres versiones) |
| **§35 Cuatro dificultades** | Fácil, Normal, Difícil y Pesadilla, con sus reglas de siempre. Lo fabricado, mejorado o fundido respeta el techo de rareza de la dificultad. Las escuadras funcionan en todas. Las ventajas de diagnóstico solo con `?dev=1`. | `test-difficulty` 56/56, `test-craft` 10, `test-devtools` |
| **§36 Cooperativo** | Auditado (estado real, sin adornos) en `AUDITORIA_M6B2_E2.md` §3: cooperativo privado de 2–3 jugadores, real, con anfitrión de confianza y sin migración de anfitrión. La fabricación en el cooperativo es local, como el resto del inventario, y nunca toca las ranuras individuales. | `test-coop`, `test-coop-slots` |
| **§37 Arquitectura para 4 jugadores y NPC** | Propuesta técnica en `ONLINE_PROPUESTA_M6B2.md`: datos locales, compartidos y autoritativos; ids estables; operaciones idempotentes; costes reales del plan gratuito. La migración del cupo de 4 está **preparada y no aplicada** (`Backend/Supabase/coop_m6b2_cupo4*.sql`): cambia el servidor de producción y antes hay que adaptar el cliente y `test-coop` al 4.º jugador. | — |
| **§38 Recursos gratuitos** | Investigados con su licencia en `RECURSOS_GRATUITOS_M6B2.md`. **No se incorpora ninguno**: la red del entorno no deja descargarlos para comprobar el peso y la calidad. Todo lo nuevo es código propio procedural. | — |
| **§39 Rendimiento** | Las luces dinámicas usan un grupo fijo y se reparten por cercanía. Los yunques solo se dibujan a menos de 45 m. Cepos, antorchas y yunques comparten geometrías y materiales. Medidas abajo. | `test-perf`, `bench-fps` |
| **§40 Diagnóstico** | Panel ampliado: compañeros (contigo, en el Área, caídos), luces dinámicas encendidas por tipo, cepos, eventos recientes del juego y **«Marcar»** para comparar antes y después en el informe copiable. | `test-craft` 12 |
| **§41–42 Pruebas y experiencia completa** | Expediciones de 40 min en solitario y de 25 con escuadra sobre el juego real (`tools/test-experiencia.mjs`). Resultados y conclusiones en `docs/fase6/EXPERIENCIA_M6B2.md`. | `test-experiencia` |

### Errores corregidos (algunos venían de antes)

- **La bengala de un alijo iba a la mochila como un objeto inservible** («?»). Ahora suma al contador de bengalas (máximo 8). Las partidas con ese objeto lo convierten al cargar.
- **El yunque de la antesala de la Cámara estaba en NaN**: la antesala es un rectángulo y se leía como un punto. Además, un yunque de campamento caía dentro de un muro: ahora se busca el primer hueco libre.
- **El audio se rompía con una posición no finita** (`setListener`). Ahora la ignora en lugar de lanzar un error en el bucle.
- El panel de fabricación no se abría (faltaba en la lista de paneles), y la descripción de la antorcha y la de la flecha reforzada no coincidían con lo que hacían.

### Rendimiento medido

Medido con Chrome sin GPU (SwiftShader) en el entorno de los agentes. **No es un móvil.** Sirve para comparar versiones, no para saber los FPS reales en un teléfono.

- **`tools/bench-fps.mjs`**, misma escena y 6 muestras de 1,5 s, contra la entrega 1 (commit 5c672ac, servida aparte):
  | | FPS estables | Llamadas de dibujo | Triángulos | Geometrías | Texturas |
  |---|---|---|---|---|---|
  | Entrega 1 | ~16–18,5 | 150 | 42 701 | 783–889 | 116–126 |
  | Entrega 2 | ~14–17 | 150 | 42 701 | 791–885 | 125–130 |
  
  Las llamadas de dibujo y los triángulos son idénticos. La diferencia de FPS (~1) está dentro del ruido entre ejecuciones: la misma versión dio 15,1–16,9 en una tanda y 14–16,5 en otra. Las texturas suben en 4–9 por los yunques y los iconos nuevos.
- **`tools/test-perf.mjs`**: carga 6,0 s, título 8,2 s, partida 18,2 s. Geometrías (595) y texturas (114) estables tras varios reinicios de partida. Memoria (heap) 145 → 144 MB, sin fuga. 0 errores de JavaScript.
- **Prueba de experiencia** (`tools/test-experiencia.mjs`): 40 min en solitario y 25 min en escuadra, sin errores.

### Regresión final

`_tmp/final.sh` ejecuta **todas** las pruebas `tools/test-*.mjs`, más `test-oldsave` contra los servidores de las versiones de la M3 y la M4. Además se pasó `test-singlefile` aparte. Resultado: **todas en verde.**

- Región 1 intacta (`test-sectors`), mundo, navegación y partidas antiguas (`test-oldsave`, contra 3 versiones anteriores).
- Cooperativo 26/26 y ranuras del cooperativo 7/7: la fabricación en cooperativo no toca las ranuras individuales.
- Además: `test-craft` (12 bloques), `test-experiencia` (solitario y escuadra), `test-journal` (repetida después del cambio del catálogo), controles 17/17, ranuras 22/22, especies 41/41, parkour 46/46, exploración 45/45, dificultad 56/56 y todas las demás.
- `test-singlefile`: `MazeRunner.html` funciona desde `file://` con los 348 recursos incrustados, sin archivos externos y sin errores.
- **Dos fallos intermitentes de `test-expedition`.** Venían del propio arnés, no del juego:
  - un punto de ruta caía dentro de la hoguera sólida del Área, y la colisión empujaba al jugador;
  - una criatura huía con 1 de vida y el arnés no la seguía.
  
  Corregidos (commit 505710f). La prueba pasó después 3 de 3 veces.

### Limitaciones conocidas

- Sigue habiendo **un** guardián, y las regiones 3 y 4 siguen sin generar.
- El online sigue siendo el cooperativo privado de 2–3 jugadores. El cupo de 4 está preparado y no aplicado. No hay migración de anfitrión ni inventario autoritativo.
- La subida de nivel es rápida al matar criaturas de etapas altas (ver `EXPERIENCIA_M6B2.md`). Queda como decisión de equilibrio.
- **Nada probado en un móvil físico.** Las medidas de rendimiento son de Chrome sin GPU (SwiftShader).
