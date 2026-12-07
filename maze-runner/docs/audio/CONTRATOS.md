# Contratos audio ↔ jugabilidad (Misión 1 → Misiones 2 y 3)

El juego y el sonido se hablan por **dos vías** y sólo por ellas. Así la
Misión 2 (IA, combate, movimiento) puede rehacer sistemas sin romper el
audio, y la Misión 3 (director de experiencia) puede escuchar lo mismo.

1. **`game.events`** (`src/events.js`, `GameplayEventBus`): bus síncrono.
   `on(tipo, fn) → anular`, `off`, `emit(tipo, datos)`, comodín `'*'`, y
   `log` (array opcional para pruebas). Los sistemas de juego **emiten**; los
   de presentación **escuchan**. **Nadie escucha para cambiar reglas.**
2. **`game.audio.*`** (`src/audio.js`, fachada `Sfx`): llamadas directas que
   ya existían (`swing()`, `hit()`, `door()`, `creature(g, ev)`…). Se
   mantienen con la misma firma; si faltan muestras suenan los sonidos
   procedurales de antes.

## Eventos emitidos hoy (verificados en `tools/test-audio.mjs`)

| Evento | Datos | Quién lo emite | Quién lo usa |
|---|---|---|---|
| `game.start` | `{seed}` | game.js al empezar partida | (M3: director) |
| `game.end` | `{win}` | game.js (estado `win`/`dead`) | música |
| `player.step` | `{surface, gait 0/1/2, x, y}` | audio.js en cada contacto del pie (fase `gaitPhi` de player.js × `CONTACTS` de gait.js) | (M2: rastro sonoro / percepción) |
| `player.gait` | `{from, to}` (−1 quieto, 0 andar, 1 trotar, 2 correr) | audio.js | (M2/M3) |
| `player.jump` / `player.land` | `{h}` | `audio.jump()/land(h)` | — |
| `player.hurt` | `{}` | `audio.hurt()` | música (combate) |
| `player.dodge` / `player.heal` / `player.pickup` / `player.equip {kind}` | | fachada | — |
| `player.defeat` | `{}` | `audio.lose()` | — |
| `player.return` | `{}` | audio.js al volver al Área desde el laberinto de día | música (`return`) |
| `combat.swing` | `{weapon, heavy}` | `audio.swing()` | (M2: ruido para la percepción) |
| `combat.hit` | `{heavy, x, y}` | `audio.hit(heavy, x, y)` desde combat.js | música (combate) |
| `combat.block` / `combat.kill` | `{}` | `audio.clank()` / `audio.gdie()` | — |
| `bow.draw` / `bow.release {draw}` | | fachada | — |
| `arrow.impact` | `{surface: wood/stone/flesh, x, y}` | `audio.thunk(x, y, surf)` / `arrowFlesh(x, y)` | (M2: ruido que investiga la IA) |
| `creature.state` | `{g, from, to}` (0 PATROL, 1 CHASE, 2 SEARCH, `'dead'`) | audio/creatures.js al observar la IA | (M3) |
| `creature.vocal` | `{x, y, floor, ev, sp}` | audio/creatures.js en cada voz | indicadores visuales (`soundcues.js`) |
| `creature.attack` | `{g, kind, phase: windup/strike/spit}` | `audio.creature()` (llamado por entities.js) | (M2/M3) |
| `world.doors` | `{closing}` | `audio.door()` | indicadores visuales |
| `world.reshuffle` / `world.quake` / `world.thunder` | | fachada | indicadores visuales (trueno) |
| `world.weather` | `{rain}` (objetivo 0..1) | game.js al empezar/terminar la lluvia | — |
| `world.discovery` | `{id}` | progress.js `discover()` | música (golpe + estado `discovery` 25 s) |
| `time.dusk` / `time.night` / `time.dawn` | `{day}` | game.js `updateCycle` | música (golpe de noche) |
| `zone.enter` | `{zone: glade/maze/tunnel/safe, region, biome}` | audio/ambience.js | — |
| `amb.spot` | `{id, zone}` | audio/ambience.js (sonido puntual de ambiente) | — |
| `music.state` | `{state}` | audio.js al pedir otro estado | pruebas, (M3) |

Reservados (sin emisor todavía): `ui.open`, `ui.close`, `ui.click`.

## Lo que el audio LEE del juego (no lo escribe nunca)

- `game.state` (`menu`, `cinematic`, `play`, `paused`, `win`, `dead`).
- `game.player`: `x, y, floor, dir, moving, running, sprinting, crouch,
  ambling, stamina, exhausted, health, maxHealth, weapon, gaitPhi`.
- `game.grievers[]`: `x, y, floor, state, active, dormant, dead, hp,
  variant, atk {kind, phase}, fleeT, lightFlee, jumpH`.
- `game.world`: `regionAt, biomeAt, typeAt, hasLineOfSight` (oclusión),
  `doors`.
- `game.isNight, dayFactor, warnStage, rain, camp.fire, camp.vendors,
  renderer.herd.animals, explore.beetles`.

**Contrato para la Misión 2:** si se renombra o se cambia el significado de
alguno de estos campos, hay que adaptar `src/audio.js`, `src/audio/*.js` y
volver a pasar `node tools/test-audio.mjs`. Si la IA nueva tiene más estados
(investigación, alerta, retirada…), basta con emitir `creature.state` con el
nombre nuevo y añadir su voz en `CreatureAudio.update` (hoy: alerta y rugido
al pasar a caza, gruñido al buscar, sonido de reposo al volver a patrulla,
herida, retirada y muerte).

**Contrato de la zancada:** `player.gaitPhi` (0..1) es la fase lógica del
paso. La anima `actor3d.js` (el esqueleto sigue esa fase: sin patinar) y la
oye `audio.js` (`CONTACTS = [0.05, 0.55]`, medido con los huesos del pie).
Si la Misión 2 cambia el control del personaje, debe seguir avanzando
`gaitPhi` con la distancia recorrida / `strideAt(v, crouch)`.

**Contrato para la Misión 3 (director de experiencia):** la música ya elige
su estado sola (`Sfx._music`) a partir de lo que pasa. Un director puede
sustituir esa elección llamando `game.audio.music.request(estado)` cada
fotograma (estados en `catalog.MUSIC`), `music.sting(nombre)` y
`audio.e.duckMusic(cantidad, segundos)`. El peligro 0..1 que alimenta las
capas verticales se pasa en `music.update(dt, {danger})`.
