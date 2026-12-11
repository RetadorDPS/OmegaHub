# Auditoría de la Misión 6C: criaturas y ecosistema (U1)

Fecha: 11-12-2026. Rama `claude/funny-edison-k3a4i4`. Base de partida: `abe2815` (C0 publicada, sw `f6c0`).

Origen de los datos:
- lectura del código (`src/data/species.js`, `src/behaviors.js`, `src/fauna.js`, `src/population.js`, `src/expansion.js`, `src/entities.js`, `src/ai/perception.js`, `src/combat.js`, `src/beast3d.js`);
- cifras medidas en la 6B1 (`docs/fase6/INFORME_M6B1.md`), que no han cambiado desde entonces.

Nada se ha medido en un móvil físico.

## 1. Especies realmente jugables

Son **20**: las 5 variantes del Griever de siempre (común, acechador, bruto, escupidor y pálido) y **15 especies** de la 6B1. Las 15 especies aparecen en la Región 2 (sectores 9+). La Región 1 no tiene especies.

| Especie | Base | Biomas | Peligro | Grupo | Guarida | Día (conducta/actividad) | Noche | Ataque cerca/lejos | Ocultación | Materiales |
|---|---|---|---|---|---|---|---|---|---|---|
| Lobo | acechador | bosque, ruinas | 1–4 | 3–5 | madriguera | territorial, manada / descansa | depredador, manada / ronda | mordisco / salto | | cuero, hueso |
| Jabalí | común | bosque, pantano | 1–3 | 1–3 | hozadero | territorial / come | territorial, solitario / duerme | zarpazo / carga | | cuero, hueso |
| Liebre (bicho) | común | bosque, ruinas, pantano | 1–4 | 2–4 | | presa / come | presa, nocturno / duerme | mordisco | | cuero, hueso |
| Caimán | bruto | pantano | 2–4 | 1–2 | charca | territorial / descansa | emboscador / escondido | mordisco / embestida | sumergido | cuero, hueso |
| Sapo | escupidor | pantano, cavernas | 1–4 | 1–3 | charca | solitario / duerme | territorial, nocturno / ronda | zarpazo / escupitajo | | cuero, aguijón |
| Zancudo (bicho) | acechador | pantano, bosque | 2–4 | 2–4 | | nocturno / escondido | nocturno, depredador, manada / ronda | — | aparcado | aguijón |
| Centinela | bruto | ruinas, fortaleza | 2–4 | 1 | santuario | guardián / vigila | guardián, errante / ronda | golpe en tierra | estatua | hierro, circuito |
| Carroñero | común | ruinas, fortaleza, bosque | 1–4 | 2–3 | osario | carroñero / come | carroñero, depredador / ronda | mordisco / embestida | | cuero, hueso |
| Ciempiés | acechador | ruinas, cavernas, fortaleza | 1–4 | 1–2 | grieta | emboscador / escondido | errante, depredador / ronda | mordisco / salto | en el muro | aguijón, cuero |
| Reptador | común | cavernas | 2–4 | 1 | nido | solitario, emboscador / escondido | solitario, depredador / ronda | mordisco | enterrado | cuero, circuito, hueso |
| Escarabajo | bruto | cavernas, fortaleza, ruinas | 2–4 | 1 | | guardián / vigila | errante / come | zarpazo / carga | | hierro, circuito |
| Ariete | bruto | bosque, fortaleza, ruinas | 2–4 | 1–2 | hozadero | territorial / come | solitario / duerme | zarpazo / carga | | cuero, hueso |
| Guardia | bruto | fortaleza | 3–4 | 1 | armería | guardián / vigila | guardián, errante / ronda | golpe / carga | | hierro, circuito |
| Murciélago (bicho) | acechador | cavernas | 1–4 | 3–6 | guano | nocturno, manada / duerme | manada, depredador / ronda | mordisco / salto | | cuero, hueso |
| Bejín (hongo) | escupidor | pantano, cavernas, bosque | 1–4 | 1–3 | | guardián / duerme (cerrado) | guardián / vigila (abierto, brilla) | esporas | fijo | — |

Modelos y animaciones:
- `src/beast3d.js` (774 líneas) construye esqueletos procedurales en 7 planos: cuadrúpedo, reptil, insecto, bípedo, segmentado, murciélago y hongo.
- Poses: andar, correr, dormir, descansar, comer, aviso, ataque por fases (preparación, golpe, recuperación), piedra y muerte.
- Las geometrías se comparten y se funden por articulación. Hay un banco visual en `tools/bestiario.html`.

## 2. Distribución, estadísticas y botín

- `src/population.js` (POP_VERSION 1) usa su propio azar (`m6b:pop:<sector>`) y es la última capa del mundo.
  - Tipos de encuentro: manada, guarida, pasto, carroña, cofre, emboscada y durmiente.
  - Salen de 3 a 6 encuentros por sector y de 5 a 18 criaturas de especie por sector; en total, unas 130 especies y 221 criaturas con los Grievers.
  - Se crea en 12–75 ms al generar el mundo.
- `src/expansion.js` controla qué criaturas están activas:
  - radio de actividad de 60 u y aparcado a más de 140 u;
  - correa de 36 u fuera del sector;
  - **tope de 16 plazas activas ponderadas** (un bicho, una dormida o una de piedra cuentan media plaza).
- Estadísticas: cada especie multiplica la variante base (vida, daño, velocidad y sentidos) y añade XP, escala y radio. El nivel territorial (`src/data/territory.js`) sube nivel y botín por etapas.
- Botín (`fauna.onKill`): materiales por especie con probabilidad, comida, medicinas, chatarra y, rara vez, equipo de la fuente `beast` en bolsa física. En los ocho primeros sectores, solo básico.
- Regeneración: una criatura abatida vuelve **a los 2 días** cuando su sector se reactiva. El guardián no vuelve nunca.

## 3. Comportamiento actual (6B1/6B2)

Ganchos de `src/behaviors.js` llamados desde `Griever._update`:
- **Antes de la percepción** (`speciesPre`):
  - retirada de manada y estatua de piedra;
  - sueño, con despertar por ruido, luz o golpe;
  - presa que huye **solo del jugador**;
  - romper la emboscada;
  - territorio: primero avisa y luego ataca;
  - correa del guardián;
  - carroñero que acecha al jugador herido.
- **Sentidos según la actividad** (`speciesPerc`).
- **Rutina sin estímulos** (`speciesWander`): dormir, descansar o esconderse en casa, comer en su pasto, ronda del guardián, la manada sigue al jefe y el solitario evita a otros.
- **Persecución de manada** (`speciesChase`): rodea al jugador en un radio de 3,6.
- **Golpes**: sorpresa ×1,5 / ×2; contra la piedra, ×0,22.

En `src/fauna.js`:
- manadas: elección de jefe, retirada con la mitad de bajas o con el jefe por debajo del 30 % de vida, y reagrupamiento a los 30 s;
- alarma de manada;
- perfil de día y de noche;
- bestiario (`st.best`) y registro de encuentros vistos de día y de noche.

En `src/ai/perception.js`:
- personalidad por variante base;
- conciencia gradual, campo de visión y muros;
- ruido con eventos (pasos, golpes, piedras lanzadas);
- estados PATRULLA, CAZA, BUSCAR, ALERTA, INVESTIGAR y VOLVER, con última posición conocida.

En el jugador:
- agacharse y caminar despacio bajan el ruido;
- la lluvia tapa los pasos;
- la armadura pesada suma ruido (`gearMods.noise`);
- con la luz encendida a oscuras te ven desde más lejos;
- los escondites de parkour (`pk.hideAt`) ocultan.

Luz: solo el **Pálido** huye del haz de la linterna. Las bengalas y la flecha de luz asustan a los Grievers de forma genérica, y algunos perfiles se despiertan con la luz (`lightWake`). El código lo dice: «la reacción propia de cada criatura a la luz llega en la 6C».

Combate contra la escuadra (M6B-1): una criatura puede tener un `foe` (un compañero `Member`) y pelear con él (`_fightFoe`). Ese mecanismo sirve de base para la caza entre especies.

## 4. Rendimiento medido (SwiftShader, no representativo de un móvil)

- Tick de fauna: unos 0,1 ms cada 0,25 s.
- Tope de 16 activas ponderadas.
- Fotograma más lento en un ciclo completo: 32 ms.
- `test-perf`: carga en 7,2 s, título a los 10,8 s, partida a los 23,4 s.
- Las guaridas 3D se construyen a menos de 70 u y se liberan a más de 95 u.

## 5. Limitaciones encontradas (lo que la 6C tiene que cubrir)

| # | Limitación | Punto del encargo |
|---|---|---|
| L1 | **La IA depende del jugador.** `_update` sale si la criatura no está en el piso del jugador o a más de 140 u. Fuera de eso, nada ocurre: ni se mueve, ni caza, ni come. | §1, §26 |
| L2 | **No hay depredación entre especies.** Las criaturas solo pelean con el jugador o con la escuadra. No hay cadáveres, ni carroña real, ni presas que huyan de un depredador. | §7 |
| L3 | **No hay necesidades.** Comer o descansar es un horario de día o de noche, sin hambre, cansancio ni miedo acumulado. | §5, §6 |
| L4 | **No hay conflictos entre especies.** El territorio solo se defiende del jugador. | §9 |
| L5 | **La luz casi no importa.** Solo reacciona el Pálido, más un susto genérico por bengala y `lightWake`. No hay miedo, atracción, curiosidad ni indiferencia por especie, ni reacción al cambio brusco. | §12 |
| L6 | **No hay olfato.** No te huelen herido, ni con carne, ni el rastro reciente. La vegetación no oculta (solo los escondites de parkour). | §10, §11 |
| L7 | **No hay huellas ni rastros**, salvo los carteles de guarida. | §14 |
| L8 | **No hay encuentros dinámicos**: todo está colocado al crear el mundo. | §16 |
| L9 | **No hay criaturas excepcionales** (alfa o raras) fuera del guardián y del Custodio. | §17 |
| L10 | **Familias sin función propia.** El campo `base` solo hereda cifras. Faltan arañas, serpientes, enjambres, aves y excavadores. | §4, §18 |
| L11 | **No hay puntos débiles ni reacción a las heridas** por especie. Solo la coraza del Bruto y la huida al 30 %. | §20, §21 |
| L12 | **La regeneración ocurre en casa aunque mires.** `_unpark` puede reactivarla a la vista; no hay población regional ni límite contra la caza masiva. | §25 |
| L13 | **El bestiario no gradúa el conocimiento**: hay una ficha, pero no niveles de conocimiento. | §23 |
| L14 | **La escuadra no reacciona al ecosistema**: no evita una manada dormida ni avisa de huellas. | §24 |
| L15 | **El sonido de las criaturas** no tiene límite de voces propio por especie, ni ambiente nocturno de fauna. | §27 |
| L16 | **No hay documento de sincronización** del ecosistema para el online: IDs estables sí (`cid`), autoridad no definida. | §28 |
| L17 | **Pendiente P-C0-1**: en `test-experiencia`, el modo solo tiene huecos de más de 150 s sin encuentros en El Foso Seco y La Gran Plaza. | §31 |

## 6. Plan de la 6C (entregas progresivas)

- **E1, ecología** (publicación 1):
  - módulo `src/ecology.js`, con necesidades de hambre, cansancio y miedo, y utilidad;
  - caza entre especies sobre el sistema `foe` generalizado; presas que huyen del depredador;
  - cadáveres que comen los carroñeros y que el jugador puede despiezar, sin XP;
  - límite de muertes por sector y día;
  - conflictos de territorio;
  - luz por especie;
  - olfato y vegetación;
  - huellas y rastros legibles.
- **E2** (publicación 2):
  - familias con función propia y especies nuevas con planos nuevos;
  - criaturas excepcionales;
  - encuentros dinámicos con entidades reales;
  - guaridas vivas;
  - puntos débiles y reacción a las heridas.
- **E3** (cierre):
  - enciclopedia progresiva;
  - escuadra y ecosistema;
  - población regional y regeneración fuera de la vista;
  - simulación lejana por niveles;
  - sonido;
  - documento online;
  - pruebas largas de día y de noche (incluido P-C0-1);
  - regresión completa, publicación e informe.
