# Auditoría M6A: equipamiento, armas, armaduras y botín

Fecha: 2026-12-10. La rama es `claude/funny-edison-k3a4i4` y la base es `9b90424`, con la M5B cerrada y publicada.
Esta auditoría responde al §2 del encargo (`docs/continuidad/misiones/M06_A_arsenal_armaduras.md`). Todo lo que sigue se comprobó leyendo el código.

## 1. Lo que ya existe y se reutiliza

| Sistema | Dónde | Estado | Qué se hace en la M6A |
|---|---|---|---|
| Datos de armas, arcos, flechas y armaduras (5 niveles) | `src/gearstats.js`, generados de `src/designs/*.js` | Funciona. Cada objeto trae `id`, nombre, nivel, descripción, historia, estadísticas y receta | **Se conservan los ids** (partidas guardadas). El catálogo central los envuelve, sin duplicarlos |
| Modelos 3D propios (código procedural) | `src/designs/*.js`: espadas, arcos, flechas, cascos, petos, guantes, pantalones y botas | Funcionan y son código del proyecto, sin licencias de terceros | Se reutilizan. Las familias nuevas siguen el mismo formato (`build(THREE)`) |
| Tipos de arma de mano | `src/entities.js` `WEAPONS`: puños, machete, lanza y arco | Funcionan | Se mantienen como «tipo de hueco». La familia la da el objeto equipado |
| Hoja equipada | `p.bladeId` y `combat.bladeStats()`: daño, velocidad y alcance relativos al Machete del Área | Funciona, pero **todas las hojas usan los mismos 3 golpes** (`MOVES.machete`). Una daga, un hacha y un martillo solo se distinguen por multiplicadores | Se crean **juegos de golpes por familia** (§5) |
| Combos de 3 fases (preparación, golpe, recuperación) | `src/combat.js` `MOVES` | Funcionan, con animación por nombre (`slashR`, `rise`, `chop`, `thrust`, `sweep`, `jab`, `cross`, `hook`) en `actor3d.js` (clips) y `viewmodel.js` (brazos en 1.ª persona) | Las familias nuevas **reutilizan esos nombres** con otros tiempos, alcances y arcos. No hacen falta clips nuevos |
| Agarres por familia (M5A) | `src/data/grips.js` y `src/grips.js`: `blade1h`, `heavy1h`, `heavy2h`, `polearm`, `bow`, `dagger`, `shield` y `staff` | Funcionan. Ya hay encaje para escudo en el antebrazo (`kind:'shield'`), aunque **ningún escudo se empuña todavía** | Se añaden las entradas de cada arma nueva. El escudo se monta en la mano izquierda |
| 6 huecos de armadura visibles | `p.armor {head, torso, arms, hands, legs, feet}`, `camp.ARMOR` y `gear3d.attachArmor/syncArmor` | Funcionan. Las piezas se ven en el personaje y en 1.ª persona (`fpArmorParts`) | Se añade la **clase de peso** (ligera, media o pesada) con sus ventajas e inconvenientes |
| Protección | `camp.armorReduction(p)`: suma de reducciones × variante + remaches, con un tope de 0,7 | Funciona | El cálculo pasa a `src/gearcalc.js`. Con rareza común y durabilidad completa el resultado es **idéntico** |
| Variantes por dificultad (E2) | `src/variants.js`: `p.gearVar[slot]`, `templado` y `pesadilla` (exclusiva) con `sanitizeGear` al cargar | Funcionan | Se conservan. La variante **viaja con el ejemplar** cuando se cambia de pieza |
| Guardado | `save.js` serializa `player` entero (salvo `PLAYER_SKIP`) con `applyPlain` | Funciona. Un campo nuevo del jugador se guarda solo, y una partida antigua carga sin él | `p.gear` (ejemplares) es opcional. Al cargar una partida antigua, las piezas equipadas **se convierten en ejemplares comunes** |
| Muerte | `death.js`: la pieza de menos protección cae en la mochila (Difícil) y se recupera | Funciona | El ejemplar cae y vuelve con la mochila: conserva rareza, durabilidad y afijos |
| Tiendas | `camp.js` `SHOPS` y `buy()`: arcos, hojas y armaduras por nivel; Brann forja variantes | Funcionan | Se añaden las familias nuevas y una **reparación básica** provisional. La reparación completa llega en la 6B |
| Fuentes de botín | Cámaras y alijos (`discovery.js`, que solo dan ropa de nivel), restos de exploradores (`explore.js`), alijos de parkour (`pkgame.js`), caja de CRUEL (`game.openCruelCrate`), regalos de los Primeros y la mochila perdida | Funcionan, pero **no hay rarezas** y el equipo encontrado **sustituye** al que llevas o se pierde | Las tablas de botín pasan a `src/loot.js`: rareza según la fuente y la dificultad, y armas únicas con su lugar |
| Inventario | `ui.js` `openBag`: armas que llevas, ranuras de consumibles, materiales y armadura (solo lectura) | Funciona, pero **no hay reserva de equipo** ni comparación | Panel «Equipo» compacto: lo puesto, la reserva, la comparación y equipar o desechar |
| Escuadra de la expedición | `squad.js`: cada miembro con su tipo de arma y su armadura fija | Funciona y está aislada de las partidas | La dotación sale del catálogo y su daño de la misma calculadora. Hay un «arsenal de prueba» solo en la expedición |
| Cooperativo | `coop.js` | Su estado nunca toca las ranuras individuales | El ejemplar va dentro del estado de la partida, así que la separación se mantiene sola |

## 2. Lo que falta (alcance de la M6A)

1. **Catálogo central** con definición separada del ejemplar: identificador, rareza, durabilidad, afijos, variante y modo de origen.
2. **Rarezas** (común, poco común, rara, épica, legendaria y mítica) con efecto real: estadísticas, número de afijos, durabilidad, disponibilidad y presentación.
3. **Durabilidad** con desgaste visual ligero: material oscurecido por tramos y compartido, sin texturas por ejemplar.
4. **Familias de armas con identidad propia.** Hoy solo hay 3 juegos de golpes: puños, machete y lanza.
5. **Escudos**: hay modelos y encaje, pero no hay bloqueo.
6. **Peso de armadura** con consecuencias: hoy pesar más no cuesta nada.
7. **Reserva de equipo y comparación** en el inventario.
8. **Armas únicas** ligadas a lugares, criaturas y secretos.
9. **Calculadora central de estadísticas.** Hoy el cálculo está repartido entre `combat.js`, `camp.js` y `variants.js`.

## 3. Licencias de los modelos (§18)

- **`models/weapons.glb` y `assets-originales/modelos-armas/`: licencia DESCONOCIDA.**
  - Los .obj dicen «Blender v2.79» y los nombres coinciden con un paquete de armas low-poly que los buscadores atribuyen a Quaternius con licencia CC0 (2018).
  - Desde el entorno de los agentes no se pudo abrir la ficha (opengameart.org e itch.io no se resuelven), así que **no está verificado**.
  - El encargo prohíbe usar recursos sin licencia conocida. **Decisión: la M6A deja de depender de `weapons.glb`.**
    - Las 4 armas que lo usaban (daga, hacha corta, martillo de forja y hacha doble), los escudos y la decoración del armero de Brann y del puesto de Silas pasan a modelos **procedurales propios** (`src/designs/arsenal.js`).
    - El archivo se queda en el repositorio sin usarse, por si el propietario confirma la licencia.
- Los diseños de `src/designs/` son código del proyecto, sin recursos externos.
- Los personajes y las animaciones son de Quaternius con licencia CC0 verificada (ver `docs/LICENCIAS.md`).
- **Conclusión: no se añade ningún recurso externo.** Todo el arsenal nuevo es geometría generada por código: 0 €, sin licencias y casi sin peso de descarga.

## 4. Nombres de inspiración cinematográfica

El contenido actual usa nombres de la película: CRUEL, Griever, Clareros, Brann, «Hoja Ariadna»…

- Renombrar el contenido existente es **una decisión de producto** que no está tomada.
- Los ids no cambian en ningún caso, por las partidas guardadas.
- **La M6A no renombra nada.** Todo el contenido nuevo (familias, armas únicas, afijos y tablas) usa **nombres originales**.
- Queda anotado como pregunta abierta para el propietario.

## 5. Riesgos y cómo se controlan

| Riesgo | Control |
|---|---|
| Romper el equilibrio y las pruebas de combate actuales | La rareza común y la durabilidad completa dan multiplicador 1. La familia «machete» conserva exactamente `MOVES.machete`. Se repite la regresión completa |
| Romper partidas guardadas | `p.gear` es opcional. Una conciliación crea ejemplares a partir de `bladeId`, `bowId`, `armor` y `shieldId`, y nunca borra campos antiguos. Lo comprueba `test-oldsave` con 3 versiones anteriores |
| Duplicar objetos | Cada ejemplar tiene un `uid` único por partida. Las armas únicas se registran en `progress.flags` y no vuelven a caer. Al cambiar de pieza, el ejemplar se mueve, no se copia |
| Exclusivas de Pesadilla en otro modo | El ejemplar guarda `mode`. Al cargar en otra dificultad, `sanitize` retira la exclusiva, igual que `variants.sanitizeGear` |
| Rendimiento | Geometría compartida por diseño (caché por id), materiales compartidos por tramo de desgaste y nada de texturas nuevas. Lo vigila `test-perf` |
| Apilar multiplicadores sin límite | La calculadora tiene topes: daño ≤ ×2 sobre la base, crítico ≤ 35 %, penetración ≤ 60 % y protección ≤ 70 % (el tope de siempre) |
