# Misión 6C: el ecosistema en el cooperativo y la preparación online

> Fuente de verdad sobre **quién decide qué** en el ecosistema cuando hay más de un jugador. No es un MMO: el cooperativo privado de 2–3 jugadores se queda como está (`src/coop.js`, sala privada, el anfitrión manda). Aquí se documenta cómo encaja la 6C en ese modelo y qué falta para un servidor autoritativo en el futuro. Sin servicios de pago.

## 1. Autoridad (hoy)

| Sistema | Quién lo calcula | Qué recibe el invitado |
|---|---|---|
| IA de criaturas, necesidades, caza entre especies, cadáveres, luz, olfato (`src/ecology.js`) | **Anfitrión** (`Fauna.update` no corre en el invitado) | Posición, postura y banderas de cada criatura (`coop.js _packG`) |
| Familias, heridas y puntos débiles (`src/creatures.js`) | **Anfitrión** (en `takeHit`/`damageGriever`) | El resultado: vida, postura `curl`, muerte |
| Especies nuevas y capa 2 de población (`src/population.js _layer2`) | Las dos partes construyen el mismo mundo con la misma semilla; las criaturas las mueve el anfitrión | Igual que el resto (índice de criatura) |
| Alfas (`population._alphas`) | Deterministas con la semilla: los dos los conocen por id | Bandera `16384` (alfa) en el paquete; el nombre sale de `world.pop.alphas` |
| Director de encuentros (`src/encounters.js`) | **Anfitrión**: sólo mira al anfitrión | Las criaturas que se mueven |
| Simulación lejana (`ecology._offscreen`) | **Anfitrión**, una vez por día | Nada: las presas cazadas siguen aparcadas |
| Rastros y señales (`ecology.signs`) | **Anfitrión** | *Pendiente:* el invitado no ve las huellas (se dibujan con el estado del anfitrión) |
| Despiece de cadáveres y botín de criaturas | **Anfitrión** | El invitado no puede despiezar (lo hace el anfitrión) |
| Hilos de araña y veneno al jugador | Cada cliente para su propio jugador (como el ácido) | — |

Reglas que se mantienen:
- **No se confía en el cliente** para recompensas, daño, fabricación ni inventarios competitivos: el golpe del invitado llega al anfitrión (`guestHit`), que lo valida y aplica; el invitado no aplica familias ni puntos débiles por su cuenta.
- Los datos del cooperativo **nunca tocan las 3 ranuras individuales**.
- La caza entre especies no da experiencia ni botín a nadie; el despiece es una vez por cadáver (`looted`).

## 2. Identificadores estables

- Criaturas de la capa 1: `${sector}.p${k}` (sin cambios desde la 6B).
- Criaturas de la capa 2 (araña, serpiente, rata): `${sector}.e${k}`, flujo de azar `m6c:pop`. Van **al final** de la lista de criaturas: los índices de las de antes no cambian (las partidas guardadas y el paquete del cooperativo usan índices).
- Guaridas de la capa 2: `${sector}.lair${k}` dentro de la numeración de la capa 2, con `layer: 2`.
- Alfas: por id de criatura (`world.pop.alphas[cid]`), flujo `m6c:alpha`. No se guarda nada nuevo: una partida vieja también tiene sus alfas.
- Cadáveres: `eco.carcasses[].id` (local del anfitrión; no se sincroniza).

## 3. Qué falta para un servidor autoritativo (futuro, no en esta misión)

1. Mover `Fauna.update` (ecología, director, simulación lejana) a un proceso que no sea un jugador. Es JavaScript sin DOM ni three.js (`ecology.js`, `encounters.js`, `population.js`, `creatures.js`), así que corre en Node tal cual.
2. Enviar las señales visibles (huellas frescas cerca de cada jugador) en un canal de baja frecuencia.
3. Despiece y botín de criaturas pedidos al servidor (`coop_loot`), igual que la fabricación pendiente (`coop_craft`, ver `ONLINE_PROPUESTA_M6B2.md`).
4. El director de encuentros tendría que mirar a **todos** los jugadores (hoy, sólo al anfitrión).

Nada de esto necesita servicios de pago: el canal actual (Supabase Realtime, plan gratuito) basta para 2–3 jugadores.
