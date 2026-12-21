# M14 · Gran actualización de jugabilidad — registro de la misión

Encargo literal: `docs/continuidad/misiones/M14_gran_actualizacion_jugabilidad.md` (recibido el 21-dic-2026).
Producción autorizada directamente (§1). Antes de publicar: regresión, `sw.js` con versión nueva, partidas protegidas (`test-oldsave`) y versión anterior recuperable.

Las pruebas de este documento se han hecho con **Chrome sin pantalla y SwiftShader** (render por software). **Nada se ha probado aún en un móvil físico.**

## Fases (§25)

| Fase | Contenido | Estado |
|---|---|---|
| M14.1 | Integración, auditoría, protagonistas obsoletos (§8) y primer piso (§2) | hecha (sw `f7c8-m14-1`) |
| M14.2 | Locomoción, escaleras, saltos y escalada (§3–§5) | en curso: escaleras hechas |
| M14.3 | Cámara y sus ajustes (§6) | pendiente |
| M14.4 | Agarres de arcos, lanzas, espadas, hachas, escudos y bastones (§9–§11) | pendiente |
| M14.5 | Sujeciones corporales y armaduras modulares (§12, §13) | pendiente |
| M14.6 | Criaturas Tripo en partida y el Verdugo (§7, §14, §15) | pendiente |
| M14.7 | Combate (§16) | pendiente |
| M14.8 | Efectos visuales y sonoros (§17) | pendiente |
| M14.9 | Botín (§18) | pendiente |
| M14.10 | Inventario 3D y presentación de hallazgos (§19, §20) | pendiente |
| M14.11 | Controles táctiles y supervivencia (§21, §22) | pendiente |
| M14.12 | Optimización, pruebas visuales y entrega (§23, §24, §26) | pendiente |

## M14.1 · protagonistas obsoletos y Piso 1

**§8 · protagonistas obsoletos.** El explorador procedimental (el muñeco de antes de Mateo e Iria) ya no se elige ni se ve:
- `src/tripo01.js`: `IDENTIDADES` sólo tiene a Mateo e Iria. Una partida o ensayo con `explorador` guardado pasa a Mateo. `quien()` siempre devuelve un cuerpo.
- Carga **ligera primero** (`Mateo-m`/`Iria-m`, luego la buena). Si la buena no llega se queda la ligera. Sólo si fallan las dos aparece el explorador, como último recurso.
- Mientras el cuerpo no está, el actor se oculta en lugar de enseñar el explorador. Cuando llega aparece con un fundido de 350 ms.
- `src/game.js startRun`: si el protagonista no está listo, fundido a negro con «Preparando a Mateo…» hasta que llega (como mucho 9 s). La carga se adelanta desde el menú (`precargarTripo` en `main.js`/`ui.js`).
- `tools/test-m14-protagonista.mjs`: carga lenta (actores 3 s, Iria 6 s), partida antigua sin `personaje`, Mateo de alta calidad caído (404) y ensayo con `explorador` guardado. Se muestrea cada 100 ms qué cuerpo se ve: **0 fotogramas** con el explorador o el muñeco procedimental fuera de la intro.

**§2 · todo lo construido es el Piso 1.** `src/data/floors.js`: Piso 1 «El Laberinto» = superficie (R1–R3) + subsuelo (R4, Bosque Hundido, primera zona). Los futuros pisos pasan a ser 2–5. El mapa dice «superficie / subsuelo» (`mapview.js`, `diag.js`). La generación no cambia: `test-hundido` comprueba «partidas intactas».

**Regresión de M14.1** (26 pruebas sobre la instantánea; resumen en el commit):
- en verde: m14-protagonista, sectors (Región 1 idéntica), vertical, parkour, mobile, combate, slots, species, dev, title-after-run, m12-movil, mapa-pisos, verdugo, r3, refugios, vestido, explore, hollows, expansion, ecoprep, acustica, stream-gate, hundido y oldsave (partida de producción `c29ee80` cargada en M14.1: mundo, posición, piezas, objetos y criaturas intactos);
- criaturas (39/40) y camara (salto) fallaron una vez con la máquina cargada y pasaron al repetirlas (40/40, «vuelve a 0,005 m»);
- **biomes falla igual en producción** (`c29ee80`): «otra vuelta por los 5 biomas sin fugas de geometría» (+31 geometrías netas en producción, +16 aquí). Fallo antiguo: queda apuntado para arreglarlo en M14.12;
- camwall completo pasa de 30 min con los 19 sectores; con `--quick` (61 guiones): **TODO EN VERDE**.

## M14.2 · escaleras (§4)

Ver el apartado «Escaleras» de este documento cuando se cierre la fase.
