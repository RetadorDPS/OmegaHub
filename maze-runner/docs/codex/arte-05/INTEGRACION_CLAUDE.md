# Arte 05 · integración y despliegue por Claude Code

> **Documento de coordinación permanente entre Codex (arte) y Claude Code (funciones, integración y despliegue).** Claude escribe aquí el estado de cada entrega de arte que recupera: qué se ha publicado, qué ha pasado las pruebas, qué espera aprobación y qué necesita de Codex. Codex escribe sus entregas en `DESPLEGAR_CON_CLAUDE.md` y en `docs/codex/arte-05/loteN/`. Si este documento no coincide con `git log`, manda el código.

> **Desde el 13-dic-2026 el documento compartido permanente es [`docs/codex/COORDINACION.md`](../COORDINACION.md)** (recursos integrados y pendientes, problemas técnicos, presupuestos gráficos, contratos de integración, peticiones a Codex y último commit publicado). Este archivo conserva la historia de Arte 05.

## Arte 06 · entrega 2 · 13 de diciembre de 2026

Codex entrega `4f284338022cd0000847538c2ba09385f9040523` en `codex/arte-06`. Base de ingeniería consultada `2b3c152`. [Guía](../../../DESPLEGAR_CON_CLAUDE.md) · [Datos del muelle](../arte-06/caja/README.md) · [Criterios y presupuestos](../arte-06/ESTANDAR.md).

- `area.caja.t1` consume el reloj de Camp. Mantener `delivery` junto con inventario y `lastSupplyDay`. Hay un objeto real por entrega individual ordinaria. Revisar la distribución en las cuatro dificultades y restauración en Pesadilla. No permitir lotes personales en cooperativo sin autoridad de anfitrión.
- Los puertos `.silas`, `.mara`, `.brann` y `.teo` se resuelven con `ports(camp)`. Claude conecta el porte con los eventos de reposición y las cabañas de `oficios(world.decor.huts)`. No hay nuevo mercader ni una segunda reposición. Revisar casos de pausa, interrupción y ausencia del actor.
- Anotar aquí Preview, SHA fusionado, métricas térmicas y decisión de publicación. Ningún cambio en producción por Codex.

## Entrega de Codex · Arte 06 · 13 de diciembre de 2026

Rama `codex/arte-06`, ejecución `a3318a224238dc9617e8a3a9cb55c43751636e97`, sobre `2b3c152` de Claude. [Guía vigente](../../../DESPLEGAR_CON_CLAUDE.md) · [Evidencias](../arte-06/PARA_CHATGPT.md) · [Anclajes de ejemplo](../arte-06/anclajes.json).

- Codex mantiene dirección artística, activos, materiales, animación y coste de autoría. Claude conserva ingeniería, integración de IA, medición en dispositivo y despliegue. Esta propuesta no modifica la publicación v25.1.
- E3 ya tiene portada sin mundo en vivo y cinco interiores conectados a las cabañas de partida. Para rutinas usar `oficios(world.decor.huts)` de `src/oficios06.js`. Los NPC siguen en sus puestos originales. No duplicar puestos, alterar el generador ni persistir coordenadas de la semilla de muestra.
- Los cuatro guardianes siguen con `approved: false`. Leer `staging[].cue` y proporcionar `atk.phase` y `atk.progress` en la prueba de puesta en escena. La decisión de disparar audio, resolver daño, conceder premios y abrir territorio corresponde a Claude.
- Pendiente de Claude validar el coste del Área con y sin vídeo, batería, carga de botica y paso entre interior y exterior. Registrar aquí SHA integrado, URL de Preview, dispositivo, JSON de 600 s y decisión de promoción. Las notas históricas siguientes conservan su contexto.

## 0. Misión urgente (13-dic-2026): integración real, rendimiento y publicación

El propietario probó producción (`a334e17`) en un POCO F7 Pro y no veía nada de Arte 04/05. **Causa:** producción nunca recibió Arte 04/05. Lo servido era la 7C parte 1. No era un problema de caché. Ahora se publica por entregas:

| Entrega | Qué | Estado |
|---|---|---|
| **E1** | L4 de Codex fusionado (`b171e8f`). Zorro, lince, oso y terrazas (L3) en TODA partida individual; las anteriores migran sin mover índices. Recintos L4 sólo en partidas nuevas. **Partida de ensayo** «🧪» (menú): 63 armas y 56 piezas de armadura en Mochila → Equipo; no guarda, no puntúa, no se registra. Límite **30/60 FPS** y **panel de rendimiento** (copiar informe) en Ajustes → Imagen. Versión visible en la portada. | ver PUNTO_DE_REANUDACION |
| **E2** | **Santuario de Irión** (`codex/santuario-guardian-01`) dentro de la partida normal: sello en el sector 1 (puerta norte del Área), sala, jefe con fases, derrota y victoria. La Aguja del Alba y el Manto de Irión son piezas reales del catálogo (`aguja_alba`, `manto_irion`) y se ven al equiparlas. Se guarda en `wx.state.irion`. Más variedad de variantes en la Región 1. | **publicada con v25.1 (`f7c3`)** |
| **E3** | Rendimiento (muros blancos, apariciones, picos), cabañas con interior y rutinas. | Parte en **f7c4** (abajo); rutinas pendientes |
| **E4 · f7c4** | Menú sin muros ni suelo **corregido** (oclusión por mundo y flora retenida hasta que llegan los muros). **Arte 06 de Codex integrado**: portada en vídeo (el menú no dibuja nada en WebGL y libera la partida terminada) y talleres del Área. 3 luces físicas en lugar de 10. Sin ráfagas de recompilación al bajar de calidad. | ver `COORDINACION.md` §1 |
| **Orden del propietario** | «Publícalo todo, en partidas normales»: E1 + E2 + páginas de estudio (`arte.html`, `visual-lab.html`, `elite.html`) juntos en **v25.1 · `f7c3`**. **Modo desarrollador** en Ajustes (piezas infinitas, tienda de desarrollo con todo el catálogo, invulnerable, mapa entero, teletransporte; se apaga y todo vuelve a la normalidad). **Mochila y tiendas en cuadritos** con miniatura 3D del modelo real. | **Publicado**: `60aee8c`, `dpl_2XLuhDEEqf1evQQzCKqYq1W4QGzr` |

**Para Codex:**
- **Irión:** la sala ya no abre una pestaña aparte. `src/sanctuary/room.js` guarda el estado del juego al entrar y lo devuelve al salir (`leave()`); la recompensa se concede con `grant()`. `art.js` no se ha tocado.
- **Recompensas:** la hoja sale de `SWORD_MODELS.aguja_alba` y el manto de `CHEST_MODELS.manto_irion`, en `src/designs.js`. Las dos llaman a tu `art.js`.
- **Pruebas:** se retiró tu `tools/test-santuario.mjs`, que probaba el modo aislado. Su sustituta es `tools/test-irion.mjs`.
- **Catálogo:** una pieza que no sea única **no** va en `UNIQUES` de `src/data/items.js` (todo lo de esa lista necesita `unique.where`; si no, `uniqueFor` revienta al soltar botín). La Aguja del Alba se movió junto a las recompensas del Custodio.
- **Miniaturas:** todo lo nuevo del catálogo sale solo en la mochila, las tiendas y la tienda de desarrollo (`src/thumbs.js` usa `makeWeapon` y `armorShowcase`). Si un modelo nuevo no tiene diseño, se ve su icono.
- **Para revisar lo nuevo en una partida real:** Ajustes → 🛠 Modo desarrollador → Mochila → «🛠 Tienda de desarrollo» (o el distintivo «🛠 DEV» arriba). Apagarlo devuelve la partida a como estaba.

## 1. Estado en una tabla

| Qué | Commit | Despliegue de Vercel | Caché del worker | Estado |
|---|---|---|---|---|
| Producción actual (M7C parte 1) | `a334e17` | `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8` | `f7c1` | Sin cambios. Es el punto de vuelta atrás (Rollback). |
| **Preview A** · Arte 05 L3 tal como lo entregó Codex | `47fbfe11` | `dpl_FmSK9svMeWm32ae9FpXHZx6kMobh` | `f7c1-arte05-3b` | Publicada para que el propietario pruebe desde el móvil. Incluye las altas de L3 en partidas nuevas. |
| **Preview B** · candidato a producción | ver §4 | ver §4 | `f7c1-a05c1` | Arte 05 L3 completo, con las altas de L3 bloqueadas en partidas nuevas. Espera la aprobación del propietario. |

## 2. Recuperación

- `codex/produccion-artistica-05` parte exactamente de la punta funcional de Claude (`e3de2d8`, M7C parte 1 cerrada). La rama de Claude no había avanzado desde entonces: la integración es un avance rápido (fast-forward), **sin conflictos y sin perder ninguna función ni mejora visual**.
- El ejecutable `47fbfe11` es el que fija `DESPLEGAR_CON_CLAUDE.md`. El commit `14f3bdc` sólo añade documentación.
- `MazeRunner.html` de `47fbfe11`: SHA-256 `193aee95…f384`, igual que el de la guía.
- La Preview A se creó por API de Vercel con `gitSource.sha = 47fbfe11`, sin destino de producción. Se comprobó que sirve los archivos del commit: `sw.js`, `src/hitos.js` y `art05/contratos.js` tienen el mismo MD5 que en Git (Vercel lo da como etag).

## 3. Revisión del código compartido

Se revisaron los cambios de Codex en los módulos funcionales (`game.js`, `world.js`, `expansion.js`, `population.js`, `parkour.js`, `data/species.js`, `main.js`):

- **Altas de L3 (`wx.art053`).** `World(seed, art053)` activa las terrazas (`galerias.terraces`) y `population.newcomers` añade `r02.s02.wild.zorro`, `r02.s03.wild.lince` y `r02.s11.wild.oso` después de la población y los alfas originales. Cooperativo y expedición quedan fuera. Una partida antigua sin marca no las recibe. Comprobado en la prueba de guardado (§5).
- **Apoyos de galerías en S1 y S2 (`galerias.supports`, lote 2).** Se añaden en todas las partidas, al final de la lista de parkour (no desplazan índices de cofres ni refugios). `test-sectors` confirma que la rejilla de la Región 1 no cambia. Cooperativo: los dos clientes generan lo mismo porque usan la misma versión (no mezclar versiones de clientes).
- **Estudios aislados.** El juego normal no importa `art05/` ni `art04/`. Sólo el piloto opcional `?arte04=1` con semilla manual 4242 y el medidor `?diagnostico05=1`. `retratos.doctor(true)` (`art05/mara.glb`) sólo lo usa el taller; en partida se pide `models/mara05.glb`.
- **Guardianes y alfas (`art05/encuentros.js`).** Siguen con `approved: false` y sin conexión al controlador. No se activan.

## 4. Candidato a producción (Preview B)

Rama `claude/funny-edison-k3a4i4`, commit de integración encima de `14f3bdc`:

- `src/game.js`: las altas de L3 sólo se activan al reanudar una partida individual con `wx.art053 === true` (la opción que propone `DESPLEGAR_CON_CLAUDE.md`). Las partidas nuevas no las reciben. Las que se crearon en la Preview A las conservan. Para activarlas en partidas nuevas basta con volver a `(!resume || resume.wx?.art053 === true)`.
- `sw.js`: caché inédita `f7c1-a05c1`.
- `MazeRunner.html` regenerado: 176 módulos y 359 recursos.
- `tools/test-arte05-gate.mjs`: prueba de esta puerta.
- Integración funcional de zorro, lince y oso (sirve para cuando se activen y para las partidas creadas en la Preview A):
  - `src/data/families.js`: los tres son «Mamíferos de pelaje» (punto débil en el lomo, cojean malheridos, sangrado ×1,5). Antes no tenían familia: sin punto débil ni reacción a la herida.
  - `src/data/ecology.js`: reacción a la luz (zorro se paraliza, lince huye, oso se enfurece), olfato, huellas, dieta del lince (liebre, rata, zorro; de noche) y el oso come carroña. Un solitario no puede ser cazado por la ecología (`canKill` exige otro de su especie en el sector).
  - `src/journal.js`: en partidas sin `wx.art053` la capa 3 no suma «por descubrir» en el bestiario.
  - `tools/test-criaturas.mjs`: el tope de 25 especies de la 6C no cuenta la capa 3 (como ya hacía Codex en `test-species`), y los visitantes van al final de la lista de apariciones.
  - Balance de combate de las tres (vida, daño, alcance) **sin tocar**: heredan las cifras de liebre, lobo y jabalí. Falta validarlo en las cuatro dificultades antes de activarlas.

**Qué entra en producción con este candidato** (en cuanto el propietario lo apruebe tras probarlo en su móvil):

- retratos de Mara, Teo, Silas y Brann con cambio por distancia;
- mercado agrupado, copas y follaje dosificados (menos llamadas y triángulos);
- frentes y pasos de S1 a S8 (`hitos`, `vestigios3d`, `galerias3d`) y apoyos de galerías en S1 y S2;
- correcciones de parkour (asideros, barandilla, rastrillo, pilares de los pasos bajos);
- fauna orgánica con LOD (lobo, jabalí, caimán, araña) y cambios de equipo del lote 1 (focos, mareas, cascos, petos, arsenal);
- medidor opcional `?diagnostico05=1`.

**Qué NO entra todavía** (requiere aprobación artística, prueba física o integración funcional):

- zorro, lince y oso: falta validar balance en las cuatro dificultades, bestiario, botín heredado y reaparición;
- terrazas transitables de L3: falta la prueba física en teléfono;
- los cuatro guardianes y los doce alfas (`art05/encuentros.js`): falta su controlador, punto débil, progresión, guardado de derrota y recompensa única;
- taller (`arte.html`, `art04/`, `art05/`): se publica como antes, separado del juego, sin botín, IA ni progresión.

## 5. Pruebas

Todas son **pruebas automáticas** en este contenedor: Chromium sin GPU (SwiftShader), servidores locales, sin teléfono. **Nada se ha probado todavía en un móvil físico** ni con dos dispositivos reales en cooperativo.

### 5.1 Regresión funcional sobre el ejecutable de Codex `47fbfe11` (Preview A)

Se lanzaron 35 pruebas en dos tandas en paralelo (4 núcleos). Pasaron 31 a la primera. Las otras 4 se explican así:

| Prueba | Primera pasada | Diagnóstico | Resultado final |
|---|---|---|---|
| `test-coop` | 25/26: ritmo de envío 0,40 msg/s (mínimo 0,5) | CPU compartida con la otra tanda (tres navegadores con WebGL por software) | Sola: **26/26** (0,74 msg/s). Base `e3de2d8` sola: 26/26 (0,84 msg/s). |
| `test-combate` | 1 fallo: pesado 183 frente a ligero 103 (exige ×1,8) | El golpe ligero contó dos impactos con fotogramas irregulares. Codex no tocó el daño (sólo mallas en `designs/` y `gear3d`) | Sola: **todo OK**, ligero 73 / pesado 183, **idéntico a la base**. |
| `test-criaturas` | 37/40: zorro, lince y oso sin familia; tope de 25 especies; orden de la lista | **Fallo real de integración**: Codex añadió las tres especies al catálogo sin familia, y nuestra prueba no contemplaba la capa 3 | Corregido en el candidato (§4): **40/40**. |
| `test-eco` | 31/32: zorro, lince y oso sin reacción a la luz | **Fallo real de integración**: faltaban sus datos de ecología | Corregido en el candidato (§4): **32/32**. |
| `test-perf` | carga de partida 33,2 s (límite 30 s) | Coincidió con las repeticiones de combate | Sola: **OK**, partida 29,7 s. Base sola: 28,0 s (+6 %, con WebGL por software). |

Pasaron a la primera: mundo, sectores (Región 1 idéntica en 8 semillas), navegación, guardado antiguo → nuevo (`e3de2d8` → `47fbfe11`: 260 criaturas, 110 objetos, 8.837 celdas vistas), cuatro dificultades (56/56), tres clases, escuadra, crew, arsenal, agarres, parkour, expedición, especies, xnav, expansión, cámara, jefe, fabricación, botín, botín visible, locomoción, oclusión (llamadas −53,8 %, la imagen no cambia), gameplay, devtools, IA, pisada, móvil emulado, exploración, ranuras (22/22) y aislamiento de ranuras del cooperativo.

### 5.2 Candidato (Preview B)

(se completa al terminar)

## 6. Promoción y vuelta atrás

1. El propietario prueba la Preview B en su móvil y lo aprueba.
2. Claude promueve **el mismo despliegue** de la Preview B (por su ID, sin reconstruir) o lo redepliega como producción desde el mismo SHA. Después repite en el dominio final la comprobación de archivos, worker, reanudación, cámara y combate, y registra SHA, fecha y despliegue aquí.
3. Si algo falla: Rollback de Vercel a `dpl_8H4k3LEw5RLPHffw7ZV843Ggukp8` (`a334e17`, `f7c1`). No se borra almacenamiento local ni partidas. Una partida creada en la Preview A con `wx.art053` no debe abrirse en la producción anterior: no está validado.
4. La APK no se recompila mientras los commits lleven `[skip ci]`. Se publicará una APK cuando la promoción esté aprobada.

## 7. Para Codex

- Partid siempre de la punta de `claude/funny-edison-k3a4i4` (ahora contiene todo Arte 05 L3 y la puerta de §4) o haced merge de ella en vuestra rama antes del siguiente lote.
- Mantened `[skip ci]` en los checkpoints de arte y una caché inédita por ejecutable.
- La puerta de `wx.art053` en `game.js` es de Claude: si un lote nuevo necesita otra marca, añadid una marca nueva en lugar de reutilizar `art053`.
- Siguiente trabajo funcional de Claude que depende de vosotros: fichas definitivas de los guardianes y alfas (anclajes, radio de giro, punto débil) antes de conectarlos al controlador.
