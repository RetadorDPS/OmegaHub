# Prueba de experiencia completa (M6B, parte 2, §42)

Prueba: `node tools/test-experiencia.mjs [solo|escuadra|ambas]` (servidor en :8010). Resultado completo, con rastro y línea de tiempo, en `_tmp/experiencia_<modo>.json`.

## Qué es y qué no es

- **Es el juego completo.** Mismo mundo (semilla de una partida nueva), mismas criaturas, botín, etapas territoriales, ciclo de día y noche y compañeros. La prueba lo avanza con `game.update(1/20)` en bucle y **sin dibujar**: 40 minutos de juego tardan unos 100 segundos.
- **Juega un explorador automático, no una persona:**
  - registra las chozas del Área (como pide el primer objetivo) y después va al sitio con contenido más cercano por la navegación del juego;
  - se desvía a por las bolsas y objetos que ve a menos de 12 m;
  - abre cofres, restos, alijos, guaridas, vetas y puntos de interés con la acción normal de cada sistema;
  - pelea de cara con lo que se le echa encima, y deja en paz las estatuas y las presas;
  - se cura con lo que lleva y se pone la pieza de más valor de cada ranura.
- **Ayudas del arnés, todas contadas en el informe:**
  - no salta el parkour (atraviesa esa capa, como el arnés de `test-expedition`);
  - si una puerta cerrada le corta la ruta, deja ese destino;
  - no esquiva ni bloquea, así que por debajo del 30 % de vida el arnés se la repone («rescate»);
  - una muerte se evita y se cuenta, para que la medida no se rompa con la vuelta al Área.
- **No mide el combate de una persona.** El bot pelea peor que alguien que esquiva: recibe muchas más heridas. Lo que sí mide bien es la densidad y la variedad de lo que hay en el camino.

## Resultados (pasada final, misma semilla)

| | Solo (40 min) | Con escuadra de 3 (25 min) |
|---|---|---|
| Huecos sin contenido | mediana 9 s · p90 35 s · **máx. 133 s** · 3 de más de un minuto | mediana 10 s · p90 28 s · **máx. 61 s** · 1 de más de un minuto |
| Encuentros | 38 (0,95/min) | 28 (1,12/min) |
| Especies o tipos distintos | 11 (lobo, carroñero, bruto, liebre, ariete, Griever común, acechador, ciempiés, centinela, caimán, escarabajo) | 10 |
| Bajas | 22 (por el explorador) | 5 por el explorador, **13 por los compañeros** |
| Heridas recibidas | 95 (19 rescates, 6 muertes evitadas) | **13** (0 rescates, 1 muerte evitada) |
| Contenedores y puntos abiertos | 81 (36 vetas, 10 alijos, 6 símbolos, 5 restos, 3 cofres, una guarida…) | 61 |
| Equipo conseguido | 11 piezas (6 comunes, 2 poco comunes, 1 rara, 2 épicas) | 8 piezas (4 comunes, 2 poco comunes, 2 raras) |
| Recursos | +151 materiales · +343 monedas | +96 materiales · +239 monedas |
| Nivel final | 23 | 12 |
| Día / noche | día: 29 encuentros y 37 heridas en 31 min · **noche: 9 encuentros, 15 bajas y 58 heridas en 9 min** | día: 24 encuentros y 9 heridas en 20 min · noche: 4 encuentros y 4 heridas en 5 min |

Por región (solo): El Foso Seco, El Osario y El Acueducto rondan 1–2 encuentros por minuto, con 6–8 tipos de criatura. La Brecha llega a casi 3 por minuto. Los sectores originales de la Región 1 (Sector 3, 4 y 5) bajan a 0–0,4 de día.

## Qué dice de la experiencia

- **¿Mundo enorme y vacío? No, fuera de la Región 1 de día.** La mitad de los tramos entre «algo que pasa» duran menos de 10 s y nueve de cada diez menos de 35 s. El tramo más largo (133 s) fue en La Gran Plaza, de camino entre dos zonas ya vaciadas. Con escuadra ningún tramo pasó de un minuto.
- **La Región 1 de día está tranquila a propósito:** los Griever salen de noche. Además, la norma de la misión prohíbe cambiarla (`test-sectors` exige la Región 1 idéntica). Los primeros 5 minutos fuera del Área no tienen encuentros. Es el respiro inicial, pero también lo más vacío de toda la expedición.
- **Callejones:** en este mundo, 66 de los 83 callejones tienen algo. Los 10 alijos abiertos dieron 7 cosas (equipo, materiales o bengalas). La guarida dio una pieza en el suelo, en una bolsa.
- **Regiones:** cada región cambia lo que te encuentras. Lobos y carroñeros abundan en el Foso Seco y el Osario; caimanes y escarabajos, en el agua y las ruinas; Brutos y arietes, en las etapas media y avanzada. La etapa territorial sube al alejarse (temprana → media → avanzada) y con ella la rareza: las épicas aparecieron en la etapa avanzada.
- **La noche cambia el juego:** en solitario se recibe en 9 minutos de noche más daño que en 31 de día.
- **Equipo:** del puño al machete del Área en el primer minuto, y después piezas mejores por etapas. Ojo: la armadura se desgasta. El bot no repara, y su protección baja con el tiempo. Una persona usaría la forja o los remiendos (`test-craft`).
- **Compañeros:** pelean de verdad (13 de las 18 bajas de la expedición con escuadra), suben del nivel 1 al 7–11 en 25 minutos, cargan botín en su bolsa y reducen las heridas del jugador de 95 a 13. Siguiendo al jugador no abren cofres: eso lo hacen con la orden de explorar (`test-squad`).
- **Motivos para seguir:** cada pocos segundos hay algo que recoger, una veta o un alijo. Las piezas mejores aparecen al pasar a etapas superiores, y quedan más de 200 sitios sin visitar tras 40 minutos.

## Observaciones para el propietario (no se han cambiado)

- **La subida de nivel es rápida cuando se matan criaturas de etapas altas.** En la pasada final, el explorador llegó al nivel 23 de 30 en 40 minutos. La mayor parte vino de bajas de Brutos y lobos de nivel alto (976 y 624 de experiencia) y de los descubrimientos únicos (835). Es el diseño de recuperación existente (matar algo de más nivel paga más), y el bot juega sin pausas ni vueltas al Área. Aun así, a ese ritmo el tope llegaría en una o dos horas. Es una decisión de equilibrio: queda anotada, sin tocar.
- **Las cifras cambian algo entre pasadas.** Hay azar del juego en el combate y en los avisos. En las pasadas medidas salieron 0,8–1,4 encuentros por minuto y huecos máximos de 59–133 s. La prueba exige al menos 0,75 encuentros por minuto, ningún tramo de más de 150 s, variedad de 6 tipos o más, recompensas y que los compañeros actúen.

## Errores de la propia prueba que se corrigieron por el camino

Se dejan escritos para que nadie confunda un fallo del arnés con uno del juego:

- el bot se quedaba atascado contra una puerta cerrada que la ruta forzada atravesaba (24 minutos «vacíos» que no lo eran);
- volvía una y otra vez a un objeto que no le cabía en los bolsillos;
- las muertes reales devolvían al Área y falseaban los huecos.

En el juego, la medida no encontró errores: 0 errores de JavaScript en las dos expediciones.
