# Misión 2 · Jugabilidad e IA (v19.1)

Ver también: [AUDITORIA.md](AUDITORIA.md) (qué se encontró y qué cambió) y
[CONTRATOS.md](CONTRATOS.md) (interfaces para la Misión 3).

## Arquitectura

Los sistemas que pedía la misión, y dónde viven (se han reutilizado los
módulos existentes en vez de duplicarlos):

| Sistema | Implementación |
|---|---|
| GameplayEventBus | `src/events.js` (`game.events`), creado en la Misión 1 |
| CharacterController | `src/player.js` — `Player.update` (intención → velocidad con aceleración → `moveWithAssist` → velocidad real) |
| AnimationController | `src/actor3d.js` (mezclador por capas; usa la velocidad REAL y `gaitPhi`) y `src/griever3d.js` |
| CombatSystem | `src/combat.js` (+ ataques de criatura en `Griever.startAttack/updateAttack`) |
| PerceptionSystem | **`src/ai/perception.js`** — `perceive()`, `PERSONA`, `NoiseField` |
| NavigationSystem | **`src/ai/nav.js`** — `Navigation` (A* sobre la rejilla lógica, presupuesto por fotograma, puertas) y `PathFollower` |
| CreatureBehaviorSystem | `src/entities.js` — `Griever.update` (máquina de estados) + LOD en `game.js` |
| InteractionSystem | `game.interact()` + `camp.nearest()` + `explore.interact()` |
| NPC del campamento | `src/camp.js` — `Camp._routine` (FSM) y `_route` (BFS) |
| Vibración | **`src/haptics.js`** |

```
 entrada ─► Player.update ─► posición, vx/vy, speedNow, gaitPhi ─► actor3d / audio (pisadas)
                                    │
 game.events ◄── combate, flechas, saltos, puertas … ──► NoiseField ─┐   Haptics
                                                                     ▼
 Navigation.frame() ─► Griever.update: perceive() → conciencia → estado → destino
                                       │                                 │
                                       └─ con contacto: campo de flujo   └─ sin contacto: A* (PathFollower)
```

### Estados de las criaturas

| Valor | Estado | Qué hace | Aviso al jugador |
|---|---|---|---|
| 0 | PATROL (patrulla) | Ruta A* a puntos de 10-40 u de su zona. El Pálido, de día, agazapado en su escondite. | — |
| 3 | ALERT (alerta) | Se para y mira al estímulo (vistazo o ruido). Si la conciencia llega a 1 → persecución; si no, a los 0,5 + 0,6/curiosidad s → investiga. | Cabeza quieta, luces más rápidas, gruñido bajo |
| 4 | INVESTIGATE (investigación) | Va por ruta A* al punto (con error) del ruido/vistazo; al llegar mira alrededor 1,2-3 s; búsqueda corta. | Olfateo, cabeza que barre |
| 1 | CHASE (persecución) | Con contacto: campo de flujo hacia ti y ataques. Sin contacto: a la última posición + 1,2 s de tu huida; al agotar `alertTimer` → búsqueda. | Rugido, música de persecución |
| 2 | SEARCH (búsqueda) | Va a la última pista y barre 5-14 u alrededor 10 s × paciencia (×1,4 de noche). | Gruñido, música de tensión |
| 5 | RETURN (regreso) | Vuelve a su zona (o el Pálido a su escondite) → patrulla. | — |
| — | Huida herida / miedo a la luz / derrota | Sin cambios (v15.2 / v19). | — |

Los valores 0-2 no cambian: `griever3d.js`, `explore.js`, `combat.js`,
`audio.js` y las partidas guardadas los siguen leyendo igual.

### Personalidad por especie (`PERSONA`)

| Especie | Visión | Periferia | Oído | Curiosidad | Paciencia | Reacción |
|---|---|---|---|---|---|---|
| Griever común | 150° | 30 % | ×1 | 0,85 | ×1 | ×1 |
| Acechador | 120° | 25 % | ×1,15 | 0,95 | ×1,3 | ×1,3 |
| Bruto | 110° | 32 % | ×0,85 | 0,55 | ×0,7 | ×0,8 |
| Escupidor | 170° | 30 % | ×1 | 0,75 | ×1 | ×1,1 |
| Pálido (ciego, oído fino) | 230° | 45 % | ×1,25 | 1 | ×1,4 | ×1,2 |

Las distancias base de vista y oído siguen siendo las de `SENSE`/`PAL_SENSE`
(sin cambios).

## Pruebas

```bash
python3 -m http.server 8010 --bind 127.0.0.1   # en otra terminal
```
```bash
node tools/test-ai.mjs        # Misión 2: 28 comprobaciones
```
```bash
node tools/test-gameplay.mjs  # juego completo (63)
```
```bash
node tools/test-mobile.mjs    # táctil
```

`test-ai.mjs` pausa el bucle del juego y avanza la IA con pasos fijos de
1/30 s, así que es reproducible. Comprueba: rutas A* (200 al azar, 0,11 ms
de media), presupuesto por fotograma, puertas que cortan el paso; campo de
visión, periferia, muros; detección gradual; oído tras un muro (investiga,
no persigue) y rodeo por el laberinto; señuelo con una flecha; memoria
(va a la última posición, no a la real; busca y regresa); patrulla sin
atascos; aceleración, frenada y pies que no patinan; cámara (distancia
ajustable, muro detrás); rutinas del campamento; vibración; rendimiento
(36 criaturas: 0,14 ms/fotograma); guardado y reinicio.

**Resultados verificados** (CPU del contenedor, Chrome sin GPU): todas las
pruebas pasan; IA nocturna completa 0,14 ms por fotograma. **No medido**:
FPS en móviles reales (no hay dispositivos en este entorno); la IA es una
fracción mínima del fotograma, pero el FPS real depende del render.

## Limitaciones conocidas

- La navegación A* trabaja en celdas lógicas (6 u): dentro de una celda la
  criatura avanza en línea recta hasta el centro de la siguiente. Para
  esquinas y salas grandes basta; no hay suavizado tipo «string pulling».
- El oído no calcula la propagación real del sonido por los pasillos:
  aproxima «hay muro en medio» con la línea de visión (alcance ×0,6).
- La vibración depende de `navigator.vibrate`: funciona en Android (Chrome
  y la APK, que ahora declara el permiso VIBRATE); iOS/Safari no la ofrece.
- Los vendedores no se esquivan entre ellos de forma explícita (se apartan
  con el rodeo local si chocan).

## Volver atrás (rollback)

- Todo está en el commit de v19.1; v19.0 es el commit anterior (`933a302`).
  `git revert <commit v19.1>` devuelve el comportamiento anterior.
- Sin revertir: para recuperar la IA omnisciente basta con que `perceive()`
  devuelva siempre `see` cuando hay línea de visión (el resto de estados
  siguen funcionando); para quitar la aceleración, `ACCEL_RATE`/`DECEL_RATE`
  muy altos (p. ej. 1000).
- Las partidas guardadas de v19.0 se cargan en v19.1 y viceversa (los
  estados 3-5 se guardan como números; v19.0 los trataría como patrulla).
