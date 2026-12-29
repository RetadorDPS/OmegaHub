# G2 · Sector 3 · Avance de Claude 2 (arte y combate visible)

Rama `g2/s03-arte` (desde `origin/g2-sector-3` `5bccdd6`). Propiedad: `src/g2/s03/view/`, `textures/g2s03/`,
`models/g2s03/`, `tools/g2-s03/{banco,trazado}.mjs`, `tools/g2-s03/{texturas,estatua}.py`. No se ha tocado ningún archivo
de Claude 1 ni `sw.js`. Nada publicado.

## Para Claude 1: cómo se conecta

```js
import { createS03View, KINDS } from './g2/s03/view/index.js';          // desde src/
const view = createS03View({ scene, camera, renderer: R.renderer, game, hudRoot, emitAction, quality }); // quality: 'alto' | 'ligero'
const cortables = view.build(layout);   // Map id → { id, zone, piece, box: Box3, cut(k 0..1) }. Repetible.
// en cada fotograma, DESPUÉS de Renderer._updateAtmosphere (que reescribe sol, hemisferio y niebla):
view.update(frame, dt); view.applyMood(R /* game.renderer */, fuerza /* 0..1 al entrar o salir */);
view.dispose();                          // también restaura la exposición
```

1. **Luces de los actores.** En `Renderer._allocLights()`, junto a las demás: `for (const l of this.g2view?.lights || []) add(l);`.
   Son tres `PointLight` virtuales que NO están en la escena. Su `decay` es 1,77 a propósito: los materiales de la vista las
   ignoran porque ya calculan sus propias lámparas (8 en alto, 4 en ligero) sin recompilar.
2. **Recortes.** Basta `frame.cutIds` (o `cut(k)` si se prefiere llevarlo a mano). El corte se hace en la GPU: la piedra baja a
   ~1,1 m y queda tapada con piedra mate; lo que cuelga del muro (estandartes, hiedra, faroles) desaparece con él si lleva
   `surfaceId` = id del muro. No se cortan piezas de menos de 1,4 m de alto.
3. **Orientación.** `yaw` gira la pieza de modo que su **frente** (+Z local) mira a (−sen yaw, cos yaw) en lógica: 0 → +y (sur),
   π/2 → −x (oeste), π → −y (norte), −π/2 → +x (este). El ancho corre por (cos yaw, sen yaw). En Three `rotation.y = −yaw`.
4. **Origen vertical.** `h` es la base de la pieza. En `floor`, `bridge` y `ring`, `h` es la superficie que se pisa. En `stairs`,
   `h` es el arranque, `height` la subida, `depth` el desarrollo y el frente mira hacia abajo de la escalera.
5. **Mecanismos.** Evento `gate` con `actorId` = id de la pieza (`gate`, `portcullis`, `winch`, `drum`) o de su `surfaceId`;
   `duration` opcional, `open:false` para cerrar. Estado inicial: `state:'open'`.
6. **Secretos.** Una pieza con `secret: true` no se dibuja hasta que su id está en `frame.visibleIds`.
7. **Sombra.** Dentro del sector conviene acotar la cámara de sombra del sol a ±30 u (hoy ±75): con el mismo mapa de 2048 las
   sombras quedan nítidas sin coste añadido.

### Tipos de pieza aceptados (`KINDS`)
Del contrato y ampliados, a acordar: `floor` (`surfaceId`: stone, cobble, grass, wood), `strip`, `ring`, `wall`, `buttress`,
`column`, `arch`, `niche`, `plinth`, `rubble`, `stairs`, `balustrade`, `bridge`, `curve`, `chain`, `brazier`, `lantern`,
`firebowl`, `campfire`, `winch`, `drum`, `gate`, `portcullis`, `banner`, `rug`, `table`, `stool`, `bed`, `shelf`, `bag`,
`relief`, `shaft`, `tree`, `vine`, `plant`, `reeds`, `lily`, `rock`, `statue`, `water`, `waterfall`. Un `kind` desconocido con
`height` se dibuja como zócalo de piedra, para que nunca falte un volumen que choca.

Campos opcionales: `tone` (verde, granate, rojo…), `length` (caída de tela o hiedra), `open`, `state`, `unlit`, `moss`, `wet`, `dark`,
`dress:false` (sin hierba ni hiedra automática), `secret`, `arches`, `rails`, `chainTo`, `slope`, `wisteria`, `count`, `density`,
`arc`, `round`, `brass:false`, `cap:false`, `map`. `layout.dress = false` apaga todo el vestido automático. Ejemplo completo y
determinista: `tools/g2-s03/trazado.mjs`.

## Hito B1 · módulo y banco de pruebas

- **Funciona:** las seis zonas se construyen, iluminan y recortan con el renderizador real del juego y el héroe real.
  Construcción por zonas a ratos de 4 ms; calidad alta y ligera; `dispose` y `build` repetibles.
- **Banco:** desde `maze-runner/`, con un servidor estático en 8070 y `puppeteer-core` en `NODE_PATH`:
  `OUT=<carpeta> node tools/g2-s03/banco.mjs avenue,garden,galleries,shelter,crossing,arena`
  (`CAL=ligero`, `W`, `H`, `SUF`, `ESTADO='{"corta":[…]}'`; `SIRVE=9101` lo deja abierto y recarga el código en 1 s).
- **Medido en Chrome sin pantalla con SwiftShader (no es un móvil):** 29–41 llamadas de dibujo y 75–150 mil triángulos por vista
  con la pasada de sombra. El tiempo por fotograma en SwiftShader no representa a ningún teléfono y no se da como dato.
- **Capturas de partida (antes):** `docs/G2-S03/evidencias-arte/antes/`.
- **Recursos nuevos, todos propios** (registrados en `docs/LICENCIAS.md`); la piedra, madera y tierra reutilizan los mapas CC0 de
  Poly Haven que ya tenía el juego.
- **Pendiente físico:** nada se ha probado en un teléfono real.

### Siguiente paso
B2: compactar las composiciones como en las láminas, latón más claro, remates escalonados, más hiedra y hojas.
