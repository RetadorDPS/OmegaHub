# Coste observado en los mismos umbrales

Semilla 4242, calidad 1 con adaptación automática y cámara en tercera persona. Los seis pares emplean la misma posición y orientación del jugador. La cámara automática de Silas se desplazó 15 cm. Las otras cinco coinciden con un margen de 1 cm. Medidas puntuales del contador del juego en Chromium con SwiftShader. El orden de calentamiento de la escena, los objetos visibles y el momento de llegada de cada modelo influyen en las cifras. No interpretar las diferencias como una ganancia o pérdida estable de FPS.

| Par | Llamadas v25.1 → Arte 06 | Triángulos v25.1 → Arte 06 | Interior Arte 06, llamadas y triángulos |
|---|---:|---:|---:|
| Area · [antes](antes-area.jpg) / [después](area.jpg) | 262 → 263 | 149731 → 95898 | — |
| Lonja · [antes](antes-lonja.jpg) / [después](lonja.jpg) | 182 → 189 | 98231 → 109349 | [212 · 152959](lonja-interior.jpg) |
| Brann · [antes](antes-brann.jpg) / [después](brann.jpg) | 157 → 172 | 61985 → 87720 | [144 · 56809](brann-interior.jpg) |
| Mara · [antes](antes-mara.jpg) / [después](mara.jpg) | 166 → 169 | 89495 → 101961 | [159 · 81503](mara-interior.jpg) |
| Teo · [antes](antes-teo.jpg) / [después](teo.jpg) | 189 → 200 | 89011 → 127238 | [206 · 92747](teo-interior.jpg) |
| Silas · [antes](antes-silas.jpg) / [después](silas.jpg) | 141 → 154 | 60943 → 75023 | [147 · 56465](silas-interior.jpg) |

El terreno, los personajes y los objetos cuentan en el total. La intervención incrementa el trabajo gráfico de las entradas. El mayor coste puntual del interior corresponde a la Hacienda. En Teo el incremento en la puerta supera el coste del mobiliario por sí solo. La caída de triángulos de la fogata varía entre arranques y no se atribuye al mobiliario. El ahorro comprobado en el menú procede de detener su mundo WebGL.

[Datos anteriores](antes-vistas.json) · [Datos de esta entrega](vistas.json) · [Reproducción](../../../tools/art06/partida.mjs) · [Mediciones y límites](INFORME.md)
