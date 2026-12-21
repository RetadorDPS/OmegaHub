# EXP-01B §11 · Preparación del sistema acústico

Para la EXP-03 (localizar criaturas por el oído). Código: la segunda mitad de `src/acoustics.js`, que amplía lo de la EXP-01 §7 (`wallInfo`, `pathBetween`). Prueba: `node tools/test-acustica.mjs` (sólo Node, semilla 42).

**No cambia el audio que suena hoy.** Nada del juego llama todavía a estas funciones. Son puras: no guardan nada y no cambian el mundo.

## Qué distingue

| Lo que pide el §11 | Dónde |
|---|---|
| Piedra, metal, madera, tierra, agua, vegetación, hielo | `MATERIALS`: absorción, pérdida al atravesarlo (dB/u), cuánto suenan los pasos encima y cuánto se come los agudos. El hielo queda preparado para el piso 4, que todavía es sólo arquitectura. |
| Cavernas | `MATERIALS.roca` y el espacio `caverna` (cavernas de la R2 y Bosque Hundido). |
| Habitaciones cerradas, pasillos largos, grandes espacios abiertos | `SPACES` y `spaceAt()`, más `corredor` para el laberinto normal. |
| Muros y suelos del juego | `WALL_CLASS`: los 11 materiales de muro (`WALL_MAT`). `SURFACE_CLASS` y `floorMaterial()`: los suelos de los pasos (`src/audio.js`). |

## Qué calcula

| Propiedad | Cómo |
|---|---|
| **Distancia acústica** | `soundRoute()`: el camino más corto del sonido por la rejilla fina, rodeando muros (8 vecinos, ventana de ±96 u) y tensado en tramos rectos visibles. Es la longitud real que recorre el sonido, no la línea recta. |
| **Grosor de paredes** | `pathBetween()` (EXP-01): u de muro atravesadas, superficies y material. `wallInfo()`: el grosor local de un muro. |
| **Apertura de puertas** | Puertas y portones con su apertura de 0 a 1. Un portón enrasado cerrado suena como el muro que aparenta, y en el rodeo una puerta cerrada «cuesta» 40 u. |
| **Propagación por corredores** | En línea de vista dentro de un pasillo, el sonido va guiado: pasados 8 u cae con 15·log d en vez de 20·log d. |
| **Atenuación** | Distancia; muro (dB/u de su material + pérdida por cara); puertas; 4 dB por esquina (difracción); follaje (0,12 dB/u en bosque, pantano y Bosque Hundido); obstáculos pequeños en la línea (0,8 dB cada uno, hasta 6). |
| **Reverberación** | `spaceAt()` mide el espacio con 16 rayos (ancho, largo, alto, cerramiento y cielo). Su `rt60` es la del tipo de espacio escalada por el volumen medido y por la absorción de sus materiales. También da `wet` (proporción de cola) y la distancia crítica. La fórmula de Sabine se probó y se descartó: con cielo abierto daba colas largas a los patios y cortas a los pasillos, al revés de lo que se oye. |
| **Obstáculos** | Los obstáculos de la colisión real (`isBlocked`) que cruza la línea directa. |
| **Conexiones entre habitaciones** | `roomGraph(w, sector)`: las zonas de la red del §10 (plazas, salas, cruces, callejones, entradas) con su espacio y su reverberación, y los tramos que las unen, con su largo y si hay puerta. |

## `hear(w, oyente, fuente)`

Devuelve lo que oye un oyente de un evento de `SOUND_EVENTS`: pasos ligeros, normales y pesados, arma arrastrándose, respiración, jadeo, enfrentamiento y rugido.

Suma la energía de **dos caminos**:
- el directo, a través de lo que haya en medio;
- el rodeo por los corredores.

Resultado:
- `levelDb` y `audible`: se oye si supera el fondo del bioma en 3 dB;
- `via`: directo, pared, corredor o puerta;
- **`dir`, la dirección desde la que llega**: si domina el rodeo, la del primer tramo visible (la abertura por la que entra), no la línea recta;
- `lowpassHz`: cuánto se apagan los agudos;
- el espacio del oyente y el de la fuente, con su reverberación;
- el suelo de los pasos;
- el nivel de cada camino.

## Medido en el mundo real (semilla 42)

- **Pared contra corredor:** desde el mismo oyente y a 16 u, la criatura tras una pared suena más baja en 48 de 48 casos (mediana 9,2 dB) y más apagada en 48 de 48.
- **Dirección:** al rodear, el sonido llega por la abertura en 45 de 45 casos; en 34 de ellos, con más de 15° de diferencia respecto a la línea recta.
- **Portones:** una respiración tras un portón abierto suena unos 42 dB más que con el portón cerrado (20 de 20).
- **Grosor del muro:** tras un muro grueso (más de 5 u) el camino directo pierde unos 35 dB más que tras uno delgado (menos de 2,5 u).
- **Pasillos:** a 24 u, un arma arrastrándose por un pasillo largo llega más fuerte que en un espacio abierto (40,8 dB contra 38,4 dB).
- **Reverberación** (mediana): caverna 2,3 s, pasillos 1,0 s, sala 0,6 s y abierto 0,2 s.
- **Habitaciones cerradas:** se reconocen en las 26 salas de los espacios interiores.
- **Tiempo en Node:** `spaceAt` 0,04 ms y `hear` 1,7 ms. Para la EXP-03 conviene calcular `hear` por criatura cada pocos fotogramas, no en todos.

## Límites (honestos)

- Entre pisos no se calcula: `via: 'otro_piso'`. Las trampillas quedan anotadas en la red del §10 para hacerlo en la EXP-03.
- Los niveles en dB son de diseño, no medidos con un micrófono. Sirven para comparar y ordenar sonidos, no como valores físicos exactos.
- No se ha escuchado nada en un móvil: esto es la estructura de datos, no el sonido final.
