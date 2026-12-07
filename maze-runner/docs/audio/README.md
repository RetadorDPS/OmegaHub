# Sonido de Maze Runner (v19 · Misión 1)

## Qué hay

| Pieza | Archivo | Qué hace |
|---|---|---|
| Motor | `src/audio/engine.js` | WebAudio: buses (maestro → música / ambiente / efectos / interfaz con compresor), sonido 3D (`PannerNode`, distancia inversa, orientación del oyente = mirada del jugador), **oclusión** por muros con línea de visión (paso bajo 900 Hz; 380 Hz si está en otro piso), **reverberación** por zona (respuesta al impulso generada: abierto / pasillo / túnel / refugio, con fundido A/B) y eco corto, **límite de voces** (36 escritorio / 24 móvil, cupo por sonido, prioridad y robo de la voz menos importante, descarte por distancia/audibilidad), variación de tono y volumen sin repetir la última variante, bucles sin cortes (relleno + `loopStart/loopEnd`), **memoria** con presupuesto (90 MB / 40 MB móvil, LRU que expulsa primero ambiente/mundo), **precarga** por lotes y carga bajo demanda, decodificación a 32 kHz (el banco no tiene contenido >16 kHz), pausa, **suspensión al cambiar de pestaña** y desbloqueo tras el primer gesto (autoplay). Reserva procedural si falta una muestra. |
| Catálogo | `src/audio/catalog.js` | IDs → archivos y parámetros (categoría, volumen, variación, cupo, prioridad, distancia, enfriamiento, lote). 10 categorías: música, ambiente, jugador, criaturas, combate, NPC, arquitectura, naturaleza, interfaz, eventos. Perfiles de cada especie y camas de ambiente. |
| Música | `src/audio/music.js` | Streaming por `<audio>` (no se decodifica entera), dos platos con fundido cruzado, **14 estados** (menú, campamento, exploración de día, exploración inquietante, descubrimiento, peligro, tensión, noche, túneles, persecución, huida, combate, regreso, silencio), histéresis, silencios de descanso (20–60 s), capas verticales de tensión y pulso según el peligro, golpes musicales (victoria, derrota, descubrimiento, peligro, noche) que agachan la pista, y continuación de la pista anterior tras un susto. |
| Ambiente | `src/audio/ambience.js` | Camas por zona (Área / laberinto / túnel / refugio), hora (día, anochecer, noche), lluvia y bioma; fuego del campamento posicional; sonidos puntuales espaciados (pájaros, insectos, cuervo, rana, goteo, piedras, metal y gruñidos lejanos); actividad de los Primeros (yunque, hacha, mortero, mapas, pasos) y del ganado. |
| Criaturas | `src/audio/creatures.js` | Voz propia de cada especie (común, acechador, bruto, escupidor, pálido, escarabajo, vaca): respiración, pasos con su zancada, reposo, gruñido, alerta, rugido, persecución, preparación, ataque, golpe al suelo, escupitajo, herida, retirada, muerte. Se sincroniza observando los estados reales de la IA. |
| Fachada | `src/audio.js` | Misma API que antes (`game.audio.*`) + pisadas por superficie (piedra, hierba, tierra, madera, grava, metal, agua) en los contactos reales del pie, respiración de cansancio, latido con poca vida, ropa y equipo, elección del estado de la música. |
| Bus | `src/events.js` | Eventos de juego (ver `CONTRATOS.md`). |
| Accesibilidad | `src/soundcues.js` | «Indicadores visuales de sonidos importantes»: flechas alrededor de la mira hacia criaturas que alertan/atacan, y avisos de muros y truenos. |
| Ajustes | `index.html`, `ui.js`, `game._volumes` | Volumen general, música, efectos, ambiente e interfaz (guardados), casilla de sonido y de indicadores. |
| Banco | `audio/` (308 archivos, 13,3 MB) | `sfx/` (MP3 64 kbps mono), `amb/` (bucles), `music/` (80–96 kbps estéreo), `manifest.json`. |
| Generador | `tools/make-audio.py` | Rehace todo el banco desde `assets-originales/terceros/audio-cc0/` (≈70 s). |

Licencias y créditos: `assets-originales/terceros/CREDITOS.md` (sección
«Sonido y música») y `audio-cc0/ORIGEN.tsv` (por archivo, con SHA-256).

## Pruebas

```
python3 -m http.server 8010 &        # desde maze-runner/
node tools/test-audio.mjs            # sonido (19 comprobaciones)
node tools/test-gameplay.mjs         # juego completo (regresión)
```

`test-audio.mjs` usa el juego real en Chrome: carga del banco y memoria,
pisadas sincronizadas y por superficie, **calibración de los contactos del
pie con el esqueleto**, música de campamento en streaming, paso a combate con
una criatura en caza y vuelta a la calma con histéresis, voces de alerta y
rugido, oclusión, 200 disparos seguidos sin pasar del límite de voces,
volumen guardado, pausa, pestaña oculta, ambiente activo, indicador visual,
juegos de sonido por especie y 0 errores de JS.

## Limitaciones conocidas

- Probado en Chrome de escritorio sin GPU (software). **No se ha probado en
  un móvil físico**: los límites móviles (24 voces, 40 MB) son estimaciones
  prudentes, no medidas.
- Safari/iOS: el desbloqueo por gesto está implementado pero no verificado en
  un iPhone real.
- La oclusión es por línea de visión en la rejilla (muro sí/no), no por
  geometría ni por difracción en esquinas.
- La reverberación usa respuestas al impulso sintéticas, no grabadas.
- Las voces de las criaturas se mezclan a partir de grabaciones CC0
  genéricas; son originales del proyecto pero no tienen la calidad de un
  diseño sonoro grabado a medida.
- Los NPC no hablan (no hay voces de diálogo); su actividad sí suena.

## Volver atrás

- Todo el sistema es nuevo y aislado: `git revert` del commit de la v19.0
  devuelve el sonido procedural de la v18.1 (commit `6655ca8`).
- Sin revertir: desmarcar «Sonido» en Ajustes, o bajar cada volumen.
- Si faltan archivos del banco, `audio.js` cae automáticamente al sonido
  procedural antiguo.
