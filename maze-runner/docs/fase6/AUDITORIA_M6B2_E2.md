# Auditoría · Misión 6B, parte 2, entrega 2 (fabricación, dificultades, online, rendimiento)

Fecha: 2026-12-11. Base: la entrega 1 cerrada en la rama `claude/funny-edison-k3a4i4`.

Todo se ha comprobado leyendo el código. Donde dice «medido», hay una prueba o un script detrás.

## 1. Fabricación y herrería (antes de la entrega 2)

| Pieza | Estado real | Dónde |
|---|---|---|
| Recetas | **No hay un catálogo central.** La forja de Brann es una lista de tienda (`camp.js` SHOPS.brann) con 25 entradas fijas, entre ellas 3 armas forjadas, temple, remaches, suelas, receptor y variantes de esquirla o corazón. Cada entrada se resuelve con su propio `case` en `camp._buy`. | `src/camp.js` |
| Flechas | 5 tipos en `gearstats.ARROW_DATA`: común, hueso (perfora), aguijón (veneno), incendiaria (fuego) y silbadora (ruido). Cada ficha trae un campo `recipe` que **nadie usa**, y nombra materiales que no existen (`tela`, `aceite`). Faltan la **reforzada** y la **luminosa**. | `src/gearstats.js` y `src/combat.js` (`arrowEffect`) |
| Materiales | 4 de CRUEL (hierro, cuero, aguijón, circuito), 4 reliquias y 19 recursos del exterior por bioma (madera, fibra, resina, piedra, mineral, cristal, lumita, chatarra, acero…). Casi todos los recursos solo sirven para **vender** (`now: ['sell']`), y sus fichas apuntan a la «M6» como uso futuro. **No hay huesos.** | `src/explore.js` y `data/exploration.js` |
| Reparación | Solo «reparar todo» en Brann, por monedas (`inventory.repairAll`). No hay reparación de campo, ni por pieza, ni con materiales. | `src/inventory.js` |
| Mejoras | Mejoras fijas de Brann (`p.upgrades.*`) y variantes por esquirla (+12 %). El ejemplar no tiene campo de nivel de mejora. | `camp.js` y `variants.js` |
| Fusión y combinación | No existen. | — |
| Estaciones | Solo Brann, en el Área. Las hogueras (`pk.fireNear`) sirven para descansar. | `src/pkgame.js` |
| Luces | Catálogo de luces listo (`data/lights.js`): linterna y farol disponibles. Farol reforzado, antorcha, cristal, bengala y flecha luminosa están **definidos pero no se pueden conseguir**. Las luces dinámicas son un grupo fijo: un hueco para el jugador, uno para el mundo y el grupo de bengalas. | `src/data/lights.js` y `render3d.js` |

**Errores encontrados al auditar**
- Las bengalas no van en la mochila: tienen su propio contador, `p.flares` (tope 8).
- El material nuevo de la entrega 1, `fragmento`, compartía clave con el recurso común de las ruinas. **Corregido: ahora se llama `vestigio`.**

## 2. Dificultades (§35)

- Fácil, Normal, Difícil y Pesadilla están en `data/difficulty.js`, con muerte, pérdida de mochila, progresión, recompensas y reliquias propias de cada una. Comprobado por `test-difficulty`: 56/56.
- **Techo de rareza:** Fácil épico, Normal y Difícil legendario, Pesadilla mítico (`loot.DIFF_RULES`). Las únicas y la recompensa del Custodio lo respetan.
- **Transferencias:** las piezas de Pesadilla llevan `only: 'pesadilla'` y `variants.sanitizeGear` las limpia al cargarlas en otra dificultad. Lo fabricado también tiene que respetar el techo; la entrega 2 lo aplica.
- Las escuadras ya funcionan en todas las dificultades (M6B‑1, `test-crew`).
- Las ventajas de diagnóstico (`?dev=1`, arsenal de pruebas) solo existen con la bandera de desarrollador y nunca entran en una partida normal (`test-devtools`).

## 3. Cooperativo existente (§36)

| Aspecto | Estado real | Prueba |
|---|---|---|
| Servicios | Supabase, plan gratuito, proyecto `lrgggrcxviseapzxydha`: Realtime (canal privado por sala, Broadcast y Presence) y funciones SQL `coop_*` (`Backend/Supabase/coop_m43.sql`). Cliente escrito a mano sobre WebSocket, sin dependencias. | `test-coop` contra el servidor real |
| Cupo | **3 jugadores**: el servidor rechaza al 4.º (`n >= 3` en `coop_join_room`). | `test-coop` |
| Posiciones | De 1,5 a 10 Hz según la actividad, interpoladas a 120 ms. | `test-coop`: ≤ 0,5 m |
| Combate y enemigos | El **anfitrión** es la autoridad del mundo: IA, Grievers, puertas y objetos. Los invitados proponen golpes y el anfitrión aplica el daño. | `test-coop` |
| Inventarios | Cada jugador tiene el suyo, en su aparato. Los intercambios y la XP se registran **una sola vez** en el servidor (id de operación). El resto del inventario es local y nadie lo valida. | `test-coop` |
| Persistencia | `mazerunner.coop.save.<sala>`, aparte de las 3 ranuras individuales. | `test-coop-slots` 7/7 |
| Desconexiones y reconexiones | Presence detecta las salidas. Si el anfitrión se va o pausa, los invitados se congelan con un aviso. **No hay migración de anfitrión.** | `test-coop`: «anfitrión ausente» y «vuelta» |
| Compañeros NPC | En el cooperativo **no hay compañeros NPC**: la escuadra de la partida normal no viaja al cooperativo (`crew.available()` lo excluye). | `test-crew` |
| Lo que es simulación | Las pruebas lanzan de 2 a 4 navegadores en la misma máquina contra el servidor real. Son clientes independientes, pero **no** móviles reales ni redes reales. Nunca se ha jugado en dos teléfonos desde el entorno de los agentes. | — |

**Conclusión:** el cooperativo privado de 2 o 3 jugadores es **real**: red real, servidor real, operaciones idempotentes. Pero:
- el anfitrión es una autoridad de confianza (un cliente);
- los inventarios no se validan en el servidor;
- no hay migración de anfitrión;
- la escuadra NPC no entra.

No está terminado como «online».

## 4. Rendimiento y diagnóstico (§39–40)

El panel de diagnóstico (`src/diag.js`, `?diag=1`) ya registra y permite **copiar** en un informe:
- FPS y tiempo por fotograma (medio y peor), región, sector y coordenadas;
- criaturas (vivas, activas y cercanas), objetos, escuadra cooperativa y bloques cargados;
- draw calls, triángulos, geometrías y texturas;
- memoria JS (donde se puede medir), calidad y caídas de rendimiento con su contexto.

**Faltan:**
- los compañeros NPC de la escuadra normal (solo cuenta la cooperativa);
- las luces dinámicas activas;
- los eventos recientes;
- la comparación antes/después (una medida guardada frente a la actual).

La entrega 2 los añade.

Las pruebas de rendimiento sin GPU (SwiftShader) **no** sustituyen a un móvil: se medirán y se dirá así.

## 5. Plan de la entrega 2

1. **Fabricación (§24–34).**
   - Recetas centralizadas (`data/recipes.js`), núcleo idempotente (`crafting.js`) y panel (`craftui.js`).
   - Tres estaciones: portátil, banco junto a la hoguera y forja (Brann o yunques del Laberinto).
   - Reparación por pieza y de campo (kits); mejoras +1…+5 por rareza; fusión con confirmación.
   - Flechas reforzadas y luminosas, y combinaciones; antorcha, cepo y luces fabricables con sus mejoras.
   - Huesos de las bestias.
2. **Dificultades y online (§35–37).**
   - Lo fabricado respeta el techo de la dificultad.
   - Propuesta técnica para hasta 4 jugadores más NPC, con servidor autoritativo e identificadores estables.
   - Revisar el cupo de 4 en el servidor.
3. **Recursos y rendimiento (§38–40).**
   - Investigación de recursos gratuitos con su licencia: no se incorpora ninguno sin verificarla.
   - Diagnóstico ampliado con informe copiable y comparación.
4. **Cierre (§41–45).**
   - Prueba de experiencia completa, solo y con escuadra.
   - Regresión integral, publicación e informe final.
