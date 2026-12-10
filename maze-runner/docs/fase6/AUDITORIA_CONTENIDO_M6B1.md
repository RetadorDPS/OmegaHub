# Auditoría de contenido y criaturas: Misión 6B, parte 1 (bloque III, §17–32)

Fecha: 2026-12-10.

Fuentes:
- código del repositorio en la rama `claude/funny-edison-k3a4i4`;
- cifras medidas con `World` en Node (semillas 12345, 777, 2024 y 261210);
- comprobaciones de `tools/test-species.mjs` (navegador sin interfaz con SwiftShader).

Nada de esto se ha probado en un móvil físico.

## 1. Qué había antes del bloque III

| Tema | Estado previo | Problema |
|---|---|---|
| **Tipos de criatura** | Cinco variantes: Griever común, acechador, bruto, escupidor y pálido. A ellas se sumaban el Acorazado (élite) y el guardián de la plaza. | En las Ruinas Exteriores, las 49 criaturas de cada semilla eran esas mismas variantes con más o menos vida. |
| **Siluetas** | Un solo modelo (`griever3d.js`) con cambios de proporción por variante. | Desde lejos todo parece lo mismo. |
| **Conducta** | Patrulla → alerta → persecución → búsqueda → vuelta. Todas igual. | No había presas, territorios, carroñeros, emboscadas ni criaturas dormidas. |
| **Grupos** | Cada criatura iba por libre; algunas parejas M4 compartían ataque. | No había manadas con jefe, rodeo ni retirada. |
| **Día y noche** | Multiplicadores de sentidos (`SENSE.day/night`) y nocturnas que se aparcaban de día. | Solo cambiaban las cifras, no la conducta. |
| **Guaridas** | No existían. | No había señales de peligro antes de entrar en una zona. |
| **Callejones sin salida** | Con contenido solo los que coincidían con cofres, restos, peligros o escondites de parkour: **19–27 de 76–94 (≈ 25–30 %)**. | Tres de cada cuatro estaban vacíos. |
| **Botín de criaturas** | El mismo para todas: chatarra, a veces comida, y la tabla `remains` de `loot.js`. | No dependía de la especie, la región ni el nivel. Una pieza rara podía salir en el sector 1. |
| **Bestiario** | No existía. | — |

## 2. Qué se ha hecho

### 2.1 Catálogo (`src/data/species.js`)

Son **20 especies funcionalmente distintas**: las 15 nuevas y las 5 anteriores, que conservan su silueta y su IA. Cada especie nueva tiene:
- su propio esqueleto procedural (`src/beast3d.js`): cuadrúpedo, reptil, insecto, bípedo, segmentado, murciélago u hongo;
- su perfil de día y su perfil de noche;
- sus ataques, su botín y una pista para el jugador.

`validateSpecies()` comprueba que los ataques y las variantes base existan, que los comportamientos sean los 10 previstos y que no se repita ningún plano de silueta.

| Especie | Plano (base) | Biomas | Peligro | Grupo | De día | De noche | Botín propio |
|---|---|---|---|---|---|---|---|
| Lobo de corteza | lobo (acechador) | bosque, ruinas | 1–4 | 3–5 | territorial + manada / descansa / mordisco · salto | depredador + manada / caza / mordisco · salto | cuero · equipo ×0,6 |
| Jabalí musgoso | jabalí (común) | bosque, pantano | 1–3 | 1–3 | territorial / pasta / zarpazo · embestida | territorial + solitario / duerme | cuero · ×0,4 |
| Liebre de ceniza | liebre (común) | bosque, ruinas, pantano | 1–4 | 2–4 | presa / pasta | presa + nocturno / duerme | cuero |
| Caimán de lodo | caimán (bruto) | pantano | 2–4 | 1–2 | territorial / toma el sol | emboscador / sumergido | cuero · ×0,8 |
| Sapo ácido | sapo (escupidor) | pantano, cavernas | 1–4 | 1–3 | solitario / duerme | territorial + nocturno / ronda con sacos brillantes | cuero, aguijón · ×0,3 |
| Zancudo gigante | zancudo (acechador) | pantano, bosque | 2–4 | 2–4 | nocturno / no sale | depredador + manada / enjambre | aguijón |
| Centinela de piedra | centinela (bruto) | ruinas, fortaleza | 2–4 | 1 | guardián / **estatua de piedra** (×0,22 de daño) | guardián + errante / camina con runas encendidas | hierro, circuito · ×1,6 |
| Carroñero de huesos | carroñero (común) | ruinas, fortaleza, bosque | 1–4 | 2–3 | carroñero / come restos, acecha al herido | carroñero + depredador / caza | cuero · ×0,6 |
| Ciempiés de muro | ciempiés (acechador) | ruinas, cavernas, fortaleza | 1–4 | 1–2 | emboscador / pegado al muro | errante + depredador / recorre pasillos | aguijón, cuero · ×0,35 |
| Reptador ciego | reptador (común) | cavernas | 2–4 | 1 | emboscador / enterrado, sale si lo pisas | depredador + solitario / caza por el oído | cuero, circuito · ×0,5 |
| Escarabajo acorazado | escarabajo (bruto) | cavernas, fortaleza, ruinas | 2–4 | 1 | guardián / junto a un cofre | errante / se alimenta | hierro, circuito · ×1 |
| Ariete de los Contrafuertes | ariete (bruto) | bosque, fortaleza, ruinas | 2–4 | 1–2 | territorial / pasta | solitario / duerme | cuero · ×0,6 |
| Guardia de hierro | guardia (bruto) | fortaleza | 3–4 | 1 | guardián / vigila | guardián + errante / ronda | hierro, circuito · ×2,4 |
| Murciélago de cripta | murciélago (acechador) | cavernas | 1–4 | 3–6 | nocturno + manada / duerme colgado | manada + depredador / enjambre | cuero |
| Bejín de esporas | hongo (escupidor) | pantano, cavernas, bosque | 1–4 | 1–3 | guardián / **cerrado y dormido** | guardián / abierto, brilla, esporas a 4,4 u | comida, medicinas |

Están en uso los **10 comportamientos** pedidos: errante, territorial, depredador, presa, carroñero, guardián, emboscador, cazador en manada, nocturno y solitario.

**Día y noche cambian la conducta en las 15 especies**: actividad, comportamientos, ocultación o ataque a distancia, no solo las cifras. `test-species` lo exige para todas.

Por bioma hay de 6 a 7 especies propias.

### 2.2 Comportamientos (`src/behaviors.js`) y manadas (`src/fauna.js`)

- **Presa:** huye de 3 a 5 s; solo muerde si la acorralan.
- **Territorial:** avisa con la postura y un gruñido durante 1,9 s y después ataca. No te persigue más allá de 2,3 veces su radio, y fuera de su territorio no le interesas.
- **Dormida:**
  - la despierta el ruido: correr 13 u, trotar 8, andar 3,6 y agachado 1,4, multiplicado por su oído;
  - también la despiertan la linterna (si la especie reacciona a la luz), un golpe o la alarma de su manada;
  - un golpe por sorpresa hace ×2, y comiendo o descansando ×1,5.
- **Estatua:** de día recibe ×0,22 del daño. Despierta si tocas lo que guarda o si la golpeas, y entonces sigue despierta 45 s.
- **Emboscador:**
  - en el muro: el ciempiés;
  - sumergido: el caimán;
  - enterrado: el reptador.
  - Salta cuando pasas dentro de su radio.
- **Carroñero:** acecha a unos 9 u cuando tienes menos del 45 % de vida (60 % de noche). Ataca por debajo del 28 %, sin aguante, o si te acercas a menos de 3,2 u. Si estás sano y te acercas, se aparta.
- **Manada:**
  - jefe: el de más vida; si cae, otro toma el mando;
  - la alarma llega a todos;
  - los que no son el jefe te rodean en puestos distintos a 3,6 u;
  - se retiran al perder a la mitad (o al jefe herido) y se reagrupan a los 30 s.
- **Solitario:** se aparta de otras criaturas.
- **Guardián:** no se aleja de lo que guarda.
- **Embestida:** contra un muro queda aturdido 1,4 s.

### 2.3 Población (`src/population.js`)

- Va en la **última capa** del mundo y tiene **azar propio** (`m6b:pop:<sector>`). No mueve nada de lo anterior.
- La Región 1 no cambia: `test-sectors` y ninguna especie en los sectores 0–8.
- Hay de 3 a 6 encuentros por sector según el peligro y el tamaño. Cada sector elige primero las especies menos usadas en él y después las menos usadas en el mundo. Así aparecen las 15 especies en cada semilla.
- Tipos de encuentro:
  - **manada**;
  - **guarida**: en un callejón, con la boca orientada al pasillo;
  - **pasto**;
  - **carroña**: junto a restos que ya existían;
  - **cofre vigilado**: junto a un cofre de la M3;
  - **emboscada**;
  - **durmiente**.
- Los callejones que quedan se llenan así: el 62 % con un alijo (hatillo, caja o saco) y el 18 % con un solitario dormido.

| Semilla | Criaturas de especie | Encuentros | Guaridas | Alijos | Callejones con contenido (antes → ahora) | Tiempo de la capa |
|---|---|---|---|---|---|---|
| 12345 | 135 | 70 | 14 | 30 | 27 → **78 / 88 (89 %)** | 75 ms (primera, sin JIT caliente) |
| 777 | 126 | 66 | 11 | 24 | 21 → **63 / 76 (83 %)** | 19 ms |
| 2024 | 141 | 74 | 10 | 37 | 24 → **83 / 94 (88 %)** | 46 ms |
| 261210 | 127 | 68 | 10 | 38 | 19 → **72 / 84 (86 %)** | 12 ms |

### 2.4 Guaridas, alijos y señales de peligro (`src/fauna.js`, `src/fauna3d.js`)

Una guarida se ve antes de entrar:
- mancha en el suelo, huesos, cráneo y arañazos hacia la boca;
- una pieza central propia de cada tipo: madriguera, hozadero, charca, santuario con runas, osario, grieta, nido, armería o guano;
- un cráneo en una estaca en las de los depredadores.

Para registrar una guarida no puede haber cerca (a menos de 9 u) un dueño despierto. Una guarida da materiales, botiquín, monedas y un 55 % de equipo de cofre. Un alijo da comida, flechas, materiales, una bengala o monedas, y restos.

El estado queda en la partida (`wx.state.lairs` y `wx.state.stash`); los campos son opcionales. En el mapa, la guarida es ☗ y el alijo ◈.

### 2.5 Botín (`src/loot.js`, `Fauna.onKill`)

- Hay materiales por especie: cuero, aguijón, hierro y circuito, con probabilidad y cantidad. También comida, medicinas y chatarra.
- La dificultad entra en todo el botín: `lootRoll` (probabilidad de `progression.lootChance`), `coinGain` (monedas) y `rollLoot` (reglas de `DIFF_RULES`).
- El equipo sale con la fuente nueva `beast` (5 % base, multiplicado por `gear` de la especie). Su nivel sale del peligro del sector y del nivel del jugador.
- **En los ocho primeros sectores sale equipo básico**: el tope es «raro», con peso `0,35^i` por rareza y sin míticos. Se aplica también a los Grievers de la Región 1 que no son élite.
  - En 300 tiradas forzadas: 221 comunes, 67 poco comunes, 12 raras y ninguna superior.

### 2.6 Bestiario, métricas y cooperativo

- **Bestiario:** cada especie se descubre la primera vez que la ves a menos de 18 u con línea de visión (`wx.state.best`), con su descripción y su pista.
- **Métricas** (`fauna.report()`):
  - especies activas y dormidas;
  - por actividad;
  - encuentros vistos de día y de noche;
  - manadas;
  - muertes por especie;
  - tiempo por tick.
- **Cooperativo:**
  - los ataques nuevos (`bite`, `charge`, `spore`) se añaden al final de `ATK_KINDS`;
  - la postura viaja en los bits 7–10 y las marcas de sumergido y en el muro en 2048 y 4096;
  - el anfitrión decide; el invitado no hace ticks de fauna.

### 2.7 Rendimiento

- **Tope de criaturas activas a la vez: 16.** Las pequeñas, las dormidas y las de piedra cuentan media plaza.
  - Corregido durante la verificación: con 15,5 plazas ocupadas se activaba una criatura entera y el recuento llegaba a 16,5. Ahora no se activa si se pasa del tope.
- **Ciclo completo de día y noche con la IA real:** máximo 15–16 activas. Tick de fauna de 0,1 ms; fotograma más lento de 32 ms en SwiftShader, que no es representativo de un móvil.
- **Geometría:** compartida, con las piezas fundidas por articulación y material (`bake`). Cada ejemplar solo clona la piel para el destello del golpe.
- **Guaridas:** se construyen a menos de 70 u y se liberan a más de 95 u.

## 3. Errores encontrados y corregidos durante la verificación

1. **La estatua no despertaba al golpearla:** el golpe aturde 0,3 s, pero la marca de golpe (`hitT`) dura 0,25 s. Ahora se recuerda con `stoneHit`.
2. **El territorial volvía a perseguirte** nada más rendirse, porque seguía viéndote fuera de su territorio. Ahora, fuera de 1,4 veces su radio, no le interesas (salvo los depredadores).
3. **El tope ponderado se pasaba en media plaza** (16,5).
4. **El bejín y el reptador solo cambiaban cifras entre el día y la noche.** Ahora el bejín está cerrado y dormido de día, y el reptador enterrado al acecho.
5. **Murciélago y reptador faltaban en algunas semillas.** Ahora la elección tiene en cuenta el uso en todo el mundo.
6. **Animaciones con el signo invertido:** la mandíbula, la cabeza al comer, las rodillas, y los brazos y el torso del bípedo.
7. **Guardia y escarabajo se veían negros:** tenían demasiado metal sin mapa de entorno.

## 4. Lo que queda para la parte 2

- Botín avanzado y equipamiento por especie.
- Primer gran guardián.
- Fabricación y herrería: los materiales de las especies (cuero, aguijón, hierro, circuito) ya se recogen.
- Validación de recompensas en el servidor para el online.
