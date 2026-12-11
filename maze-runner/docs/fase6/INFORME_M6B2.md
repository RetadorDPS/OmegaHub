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
