# Narrativa ambiental de la Misión 4B

Fuente de verdad de los textos: `src/data/exploration.js` (`LORE`). Este documento explica qué cuentan y por qué, para que las misiones siguientes no se contradigan.

## Principios

- **Se cuenta con objetos, no con cinemáticas.** Restos, notas, campamentos, inscripciones y altares en el lugar donde pasó algo.
- **Las pistas son útiles.** Casi todas las notas avisan de un peligro cercano. Al leerlas, el peligro queda marcado en el mapa (`about`).
- **Nada revela qué es el Laberinto.** Se insinúa que los muros son anteriores a CRUEL. No se explica quién los levantó ni para qué.
- **Coherencia.** Los cuatro nombres de la Expedición y el Ojo Abierto aparecen siempre igual en todos los biomas.

## Los tres hilos

### 1. Los Primeros
Construyeron los muros mucho antes de que llegara CRUEL («CRUEL no los levantó, los encontró»). Su símbolo es el **Ojo Abierto**: aparece tallado en puertas, cofres de cámara, altares, inscripciones y en el colgante de un esqueleto muy antiguo. Sus inscripciones hablan de «lo que gira», de «el que espera» y del «agua que recuerda». Son frases sueltas y sin traducción completa, que quedan abiertas para M8 y M9.

### 2. La Expedición de Ivo
Cuatro corredores de una tanda anterior cruzaron la Brecha: **Ivo** (el que escribe), **Nerea** (sabe de plantas), **Tomás** (el que empuja las piedras) y **Lía**. Sus restos siguen el viaje bioma a bioma:

| Bioma | Qué cuentan |
|---|---|
| Bosque | Los primeros días. Los árboles crecen entre muros más viejos que los del Área. Las hojas cortan las fiebres (las hierbas curan). |
| Pantano | El barro brillante se traga las piernas (fango). Nerea se adelanta a buscar hongos y no vuelve (gas). |
| Ruinas | Las piedras con símbolos se leen en orden (puzle de combinación). Las escaleras son para pies humanos. |
| Cavernas | Los cristales dan luz (recargan la linterna). Tomás se queda atrás. Ivo sigue hacia el agua y encuentra una construcción enterrada con el Ojo. |
| Fortaleza | Las losas claras disparan y las agrietadas se hunden (saeteras y losas). Hay armas por todas partes y ningún cuerpo. |

En un campamento hay un poste con cuatro marcas, **I · N · T · L**, y una está tachada. **El destino de Lía queda abierto** a propósito.

### 3. La guardia de la fortaleza
Alguien defendió estos muros contra algo que venía de abajo. Lo cuentan las barricadas caídas hacia dentro, las armas sin dueño y las marcas de garras.

## Dónde aparece cada cosa

- **Restos de explorador** (`explorer`): junto a un peligro o al recurso raro. Al registrarlos dan algo de botín y una nota.
- **Esqueletos** (`skeleton`): junto a un peligro. Dan poca experiencia y avisan del peligro.
- **Campamentos** (`camp`): en callejones o salas. Botín de nivel 2.
- **Inscripciones** (`inscription`): generales, o asociadas a una puerta de tres símbolos, en cuyo caso dicen el orden con palabras («primero el sol, después lo que mira…»).
- **Altar** (`altar`): por una ofrenda de 10 ⚙ señala en el mapa una sala secreta cercana que aún no has encontrado.

## Ganchos para misiones futuras (no prometidos)

- M5: Brann y el comercio de recursos; los antídotos de la savia negra.
- M6: armas y amuletos con lumita, ámbar y acero; el «Sello de los Primeros» de Pesadilla.
- M8 y M9: los Primeros, la construcción enterrada del cauce y el destino de Lía.
