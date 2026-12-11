# Propuesta técnica: online para hasta 4 jugadores reales y compañeros NPC (M6B-2 §37)

Estado de partida: `docs/fase6/AUDITORIA_M6B2_E2.md` §3. Hoy hay un cooperativo privado real de 2 o 3 jugadores: Supabase Realtime y funciones SQL, con el anfitrión como autoridad del mundo.

**Esto es una propuesta.** No es un MMO ni hay que construirlo entero ahora. La entrega 2 deja preparado el código nuevo (fabricación, botín y escuadras) para que encaje en ella.

## 1. Objetivo

- **Grupos privados de 1 a 4 jugadores reales**, por invitación con código y secreto (como hoy). Sin emparejamiento público, chat, voz, PvP, rankings ni clanes.
- **Expediciones mixtas.** Cada jugador puede llevar sus compañeros NPC, con un tope de 4 NPC en el mundo por expedición, repartidos entre los jugadores.
- **Exploración independiente y reagrupación.** Cada jugador puede ir por su lado en el mismo mundo. El mapa muestra a todos, y hay una orden de «reagruparse en…».
- **Guardianes cooperativos.** La vida del Custodio ya escala con el grupo (`BOSS.squadHp`). En el online contaría jugadores más NPC.
- **Botín individual y compartido.**
  - Bolsa de botín individual: cada jugador ve y recoge la suya, como en otros cooperativos de supervivencia. Así nadie se queda sin nada y nadie roba.
  - Las recompensas de guardián son por jugador, y cada una se entrega una sola vez.

## 2. Tres tipos de datos

| Tipo | Ejemplos | Quién manda | Dónde vive |
|---|---|---|---|
| **Local** | Cámara, controles, ajustes gráficos, interfaz, sonido | Cada aparato | `localStorage` |
| **Compartido (efímero)** | Posiciones, animaciones, golpes en curso, Grievers vistos, luces | El dueño de cada entidad (jugador o anfitrión) | Broadcast de Realtime |
| **Autoritativo (persistente)** | Inventario, monedas, materiales, XP, botín recibido, fabricación, recompensas de guardián, descubrimientos, progreso de la expedición | **El servidor** | Tablas `coop.*` mediante funciones `coop_*` (SECURITY DEFINER) |

**Regla de oro (§37):**
- El cliente **propone**; el servidor **valida y aplica**.
- No se confía en el cliente para las recompensas, el daño contra jefes, la fabricación ni los inventarios que se comparten o intercambian.

## 3. Cómo se aplica a los sistemas actuales

| Sistema | Ya preparado | Paso online |
|---|---|---|
| **Fabricación, reparación, mejoras y fusión** (`src/crafting.js`) | Funciones puras sobre el estado del jugador; cada petición lleva un `op` único y se ignora si se repite. Se comprueba todo, luego se descuenta y luego se entrega. | Ejecutar **el mismo código** en una función del servidor con el inventario autoritativo. El cliente envía `{op, receta}` y recibe el inventario resultante. |
| **Botín** (`src/loot.js`, `src/lootdrop.js`) | Tirada centralizada con etapa territorial y techo por dificultad; las bolsas guardan su contenido. | El servidor tira el botín de cada muerte o cofre con la semilla de la sala y un contador. Cada jugador recibe su bolsa con un id estable `sala:entidad:jugador`. |
| **XP e intercambios** | `coop_award_xp` y `coop_trade` ya usan id de operación. | Igual. Añadir `coop_craft`, `coop_take_bag` y `coop_reward`. |
| **Guardián** (`src/boss.js`, `src/legacy.js`) | Una sola baja; recompensa una vez por id; vida escalada por el grupo. | El anfitrión simula el jefe. El servidor registra «Custodio vencido» y entrega la recompensa una vez **por jugador** (`coop_reward(op = sala:custodio:jugador)`). |
| **Compañeros NPC** (`src/crew.js`, `src/squad.js`) | Plantel con ids estables, guardado propio, IA local y simulación lejana. | Cada NPC tiene un **dueño** (el jugador que lo trajo) y lo simula su aparato. Los demás reciben su estado como el de un jugador. Si el dueño se va, el NPC vuelve con él. |
| **Combate** | Un solo sistema de combate (`src/combat.js`). | Sin duplicarlo: los golpes contra criaturas se envían al anfitrión, como hoy. Contra el jefe, el anfitrión valida la distancia y el ritmo de golpes. |
| **Navegación e IA** | Un solo navegador y una sola IA. | Sin cambios: la IA corre en el anfitrión y persigue al jugador o NPC más cercano. |

## 4. Identificadores estables y operaciones idempotentes

- **Jugador:** el SHA-256 de la llave del aparato (como hoy).
- **Expedición:** sala más semilla.
- **Entidad:** `sala:tipo:índice-de-generación`. Los Grievers y los cofres salen de la semilla, así que el índice es el mismo en todos los aparatos.
- **Operación:** `op` aleatorio de 128 bits generado al pulsar (`crafting.newOp`). La tabla `coop.ops(op primary key)` impide aplicarla dos veces.
- **Ejemplar de equipo:** `uid` por jugador. En el online sería `jugador:uid`.

## 5. Infraestructura y costes reales

- **Supabase, plan gratuito:**
  - 2 millones de mensajes Realtime al mes y 200 conexiones simultáneas;
  - 500 MB de base de datos.
- **Medido en la M4.3:** unos 14 000 mensajes por hora de partida entre dos jugadores. Con 4 jugadores, la estimación es de unos 35 000 por hora: unas 57 horas de juego al mes dentro del plan gratuito.
- **Sin servidores propios ni de pago.** La autoridad del servidor son funciones SQL (PL/pgSQL) dentro de Supabase.
- **Si un día no basta:**
  - bajar la frecuencia de envío (el reparto de Hz ya se adapta);
  - o pasar a un proyecto propio, también gratuito.
- **No se introduce ningún servicio de pago.**

## 6. Lo que se hace en esta entrega y lo que queda

**Hecho en la entrega 2:**
- operaciones de fabricación idempotentes y separadas del DOM y de la red;
- recompensas del guardián una sola vez;
- la escuadra NPC no entra en el cooperativo, para no mezclar estados sin autoridad;
- en el cooperativo, fabricar, reparar, mejorar y fundir son **locales**, como el resto del inventario: se gastan tus materiales, el resultado vive solo en la partida cooperativa (nunca en las 3 ranuras individuales, `test-coop-slots`) y no hay intercambio ni competición. Así no se abre ningún exploit de transferencia. Cuando haya servidor autoritativo, `coop_craft` recibirá la misma operación con su id (`crafting.js` ya las numera y no repite una operación hecha);
- esta propuesta;
- la migración del cupo de 4 jugadores (`Backend/Supabase/coop_m6b2_cupo4.sql`) y su vuelta atrás, **preparadas y sin aplicar**: se aplican cuando el cliente y `test-coop` se adapten al 4.º jugador.

**Pendiente, en una misión de online:**
- las funciones `coop_craft`, `coop_take_bag` y `coop_reward`;
- el inventario autoritativo en el servidor;
- NPC con dueño en la sala;
- migración de anfitrión;
- pruebas con 4 clientes y, sobre todo, **en teléfonos reales**.
