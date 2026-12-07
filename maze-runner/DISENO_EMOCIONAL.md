# Maze Runner — Diseño emocional

> Qué tiene que sentir el jugador en cada minuto, y qué sistema del juego lo provoca.
> Documento vivo: cada cambio de jugabilidad debe poder señalar qué emoción sirve.

## 1. La promesa

**"Despiertas sin recuerdos en un lugar que alguien diseñó para que no salgas. Cada día llegas un poco más lejos."**

El jugador vuelve por tres motivos, en este orden:

1. **Curiosidad**: qué hay detrás del siguiente muro, quién construyó esto, qué es CRUEL.
2. **Dominio**: hoy he corrido más lejos, he esquivado a tiempo, he leído al Griever.
3. **Pertenencia**: el Área es mi casa, Teo me espera, mi mapa es mío.

El miedo no es el objetivo. Es el **precio** que hace valiosas las tres cosas anteriores.

## 2. El ciclo del día: la curva de emoción

Un día dura unos 13 minutos (10 de luz y 3 de noche). No hay reloj: **el cielo es el reloj**.
Así el jugador mira al mundo y no a un número.

| Momento | Emoción buscada | Qué la provoca |
|---|---|---|
| Amanecer | Alivio, recompensa | Banner "DÍA N SUPERADO" con lo logrado; las puertas se abren; suben XP y rango |
| Mañana | Esperanza, curiosidad | Teo sube en la Caja con un **rumor** (círculo dorado en el mapa) y un **encargo** |
| Mediodía | Flujo, exploración | Sectores nuevos (aviso "NUEVO SECTOR", 1/8 … 8/8), hitos de mapa, objetos |
| Tarde | Tensión creciente | "El sol empieza a bajar…", sombras largas y luz dorada, retumbar lejano |
| Atardecer | Urgencia | "Las sombras se alargan, vuelve", crujido de piedra; Teo se despide y baja en la Caja |
| Cierre | Clímax | Puertas lentas (~6 s): se puede cruzar en el último segundo |
| Noche | Miedo controlado | Fuera: SOBREVIVE (Grievers que cazan, latido, sangre en pantalla). Dentro: refugio |

Regla: **nunca dos picos de tensión sin un valle entre medias**. Tras la noche siempre llega el amanecer con recompensa.

## 3. Nunca perdido: el objetivo siempre visible

Debajo de la brújula siempre hay **una frase** con lo siguiente que importa. Se elige por prioridad:

`SOBREVIVE` (de noche fuera) › `VUELVE` (atardecer fuera) › `ESCAPA` (3 códigos) › `EQUÍPATE` › `TEO` (te espera) › `ENCARGO` › `RUMOR` › `EXPLORA`.

El jugador puede ignorarla, pero nunca se pregunta "¿y ahora qué hago?". La confusión mata la curiosidad.

## 4. Descubrir tiene que sentirse bien

Cada primera vez es un **momento**: sonido propio, mensaje, entrada en el diario (📖) y experiencia.

- Primer paso en cada sector (y los 8).
- Primer Griever abatido, y cinco.
- Primera noche superada.
- Bajar a los túneles CRUEL.
- 10/25/50/75 % del laberinto cartografiado.
- Cada código y cada página del diario.

El **rastro** (línea discontinua en el mapa grande) hace visible lo recorrido: el mapa es un diario de la partida.

## 5. Teo, el Guardián: el ancla emocional

El Laberinto es hostil. Teo es lo único **amable** y **constante**:

- **Llega cada mañana** en la Caja, la misma que te trajo a ti. Es la promesa de que habrá mañana.
- **Rumor**: una zona aproximada, no un punto exacto. Te manda a buscar, no te lleva de la mano.
- **Encargo**: explorar, cazar, cartografiar o traer suministros. La recompensa material (flechas, el arco viejo, botiquines) importa menos que el **recuerdo** que te cuenta al cumplirlo. Son fragmentos de la historia de CRUEL que se guardan en el diario.
- **Se va al atardecer** y avisa en voz alta. Su marcha es el reloj emocional: si Teo se va, tú también deberías volver.

## 6. Combate: el miedo se convierte en dominio

El Griever **tiene que dar miedo y tiene que ser legible**:

- **Aviso**: antes de embestir se alza, tiembla y sus luces parpadean muy rápido. Antes del zarpazo levanta una garra.
- **Ventana de respuesta**: esquivar (💨) da un instante de invulnerabilidad. Si esquivas a tiempo, cámara lenta breve y "¡ESQUIVADO!": te sientes un corredor.
- **Castigo**: tras embestir se queda expuesto y recibe +35 % de daño. El tercer golpe del combo lo derriba.
- **Peso**: micro-pausa al impactar (hitstop), retroceso de cámara, sangre en el Griever, cámara lenta al abatirlo.
- **Daño recibido**: salpicaduras de sangre por el lado del golpe, empujón, latido y borde rojo con poca vida.

Cada encuentro debe dejar la sensación de "podía haberlo hecho mejor", nunca la de "el juego me ha hecho trampa".

## 7. Perder sin frustración

La pantalla final no castiga: **siembra el siguiente intento**.

- "Te faltaban 2 códigos. Ahora conoces el camino."
- Estadísticas de lo conseguido: días sobrevividos, rango, mapa, Grievers.
- "Repetir semilla" permite volver al mismo Laberinto con lo aprendido.

## 8. Progresión: el rango del corredor

La experiencia sube por **hacer**, no por esperar: descubrir, cumplir encargos, abatir, cartografiar, sobrevivir a la noche.

`Novato → Corredor → Corredor veterano → Guardián del mapa → Leyenda del Laberinto`

Cada subida tiene su momento (sonido de victoria y mensaje). El rango aparece en el resumen de cada amanecer y en la pantalla final.

## 9. Métricas para validar el diseño

| Pregunta | Métrica |
|---|---|
| ¿Se pierden? | Tiempo sin moverse más de 20 s fuera del Área |
| ¿Explorar engancha? | Sectores visitados en el primer día (objetivo: 2 o más) |
| ¿Teo funciona? | Porcentaje de jugadores que hablan con él el primer día (objetivo: más del 80 %) |
| ¿El combate es justo? | Proporción de esquivas acertadas frente a golpes recibidos al subir de rango |
| ¿Vuelven? | Partidas por sesión y uso de "Repetir semilla" |

## 10. V13 — Los Primeros: una historia junto al fuego

Teo ya no está solo. Junto a la fogata viven **Los Primeros**: el primer grupo
que subió en la Caja, hace muchos inviernos. Llegaron a la salida con los tres
códigos… y no se abrió para ellos. Cada uno lleva tatuado en el cuello
«SUJETO A-1 · DESCARTADO». Se quedaron para ayudar a los que vienen detrás, y
se nota: tu marca es la única que no está tachada.

| Personaje | Rol | Aspecto y carácter | Vende |
|---|---|---|---|
| **Silas · El Viejo** | Armero | Pistolero del Oeste, sombrero, guardapolvo, barba blanca. Seco, de pocas palabras, talla flechas. | Arco, flechas, bengalas, afilado del machete, punta de aguijón, puntas de hueso |
| **Mara · La Doctora** | Médica | Gafas redondas, moño, bata de lona. Práctica y tierna a la vez. Guarda una lista de 14 nombres. | Puntos, botiquín, comida, suero (½ daño ×3), tónico (+20 vida máx.) |
| **Brann · El Yunque** | Herrero | Enorme, calvo, delantal quemado. Ríe fuerte; graba en su yunque la marca de cada corredor. | Brazales, casco, chaleco, peto de caparazón (si has abatido un Griever) |
| **Teo · El Cartógrafo** | Encargos | Pañuelo, chaleco de bolsillos, tubo de mapas. El ancla de siempre. | Pilas, carta de un sector, rumores, el mapa de la salida (con 1 código) |

**Cómo se cuenta la historia**
- Cada día que hablas con uno, te cuenta **un capítulo más** (5 por personaje).
  Al tercero descubres su verdad (lo que pasó en la salida).
- **Por el día** trabajan en sus puestos (Brann martillea, Mara muele en el
  mortero, Teo estudia mapas, Silas talla). **Al atardecer** se sientan en los
  troncos a beber y conversan entre ellos: si te acercas, los oyes hablar de ti
  y de lo que has hecho ese día.
- Cada mañana suena la alarma y la Caja sube con provisiones: reponen los puestos.
- Moneda: **piezas ⚙** que arrancas a los Grievers abatidos o encuentras
  tiradas por el Laberinto. Da sentido a luchar y a explorar.

**Armadura que se ve**: casco, chaleco, peto con hombreras y brazales aparecen
en tu personaje (tercera persona) y en tus brazos (vista de brazos). Protegen
hasta un 55 %.

**El Laberinto se mueve**: cada noche un sector lejano se reordena con un
estruendo. Por la mañana Teo lo anuncia y tu mapa de esa zona se borra.

**Lluvia**: algunos días llueve. La lluvia oscurece el cielo, trae truenos,
tapa tus pasos (los Grievers te oyen menos) y borra tu rastro.

**Final narrativo**: al escapar, o al caer, un epílogo cuenta qué pasa con Los
Primeros según los capítulos que descubriste.

**Portada**: horizontal y de cine. Barras negras, tipografía serif dorada y un
rodaje en vivo del Área (la fogata con Los Primeros sentados, una grúa hacia
la puerta y un travelling por los pasillos).

## 11. V14 — Lo que los Primeros perdieron

**Misiones personales.** Cuando uno de los Primeros te ha contado dos capítulos,
te confía algo que perdió en el Laberinto:

| Quién | Misión | Recompensa |
|---|---|---|
| Silas | **La brújula de Kell**, caída en un sector lejano (círculo dorado en el mapa) | La brújula del HUD marca siempre el Área (🔥) |
| Mara | **La flor de luna**, que crece en las grietas de un sector lejano | Te curas solo el doble de rápido + 2 botiquines |
| Brann | **La placa del Acorazado**: de noche sale un Griever enorme (calavera roja en el mapa, más vida y más daño). Mátalo y arráncale una placa | Peto del Acorazado (−40 % de daño) con el nombre de su hermano, EDDA |

**Diario ilustrado.** La bitácora tiene una pestaña «Los Primeros»: retrato en
sepia de cada uno, los capítulos que te han contado y el estado de su misión.

**Al otro lado.** Al cruzar la salida con los tres códigos, el corredor camina
hacia una luz que lo ciega mientras aparecen unas líneas; al final, una voz:
«Sujeto A-2. Fascinante. Que pase el siguiente». Después, el epílogo recuerda
las misiones cumplidas.

## 12. V15 — El cuerpo del corredor y el equipo

**Moverse como alguien que tiene miedo.** Trote por defecto, carrera con su botón
y paso lento al empujar poco el joystick; agacharse con la luz apagada te esconde
de un Griever que no te persigue. La linterna va en el pecho.

**El arco como herramienta de nervio.** Tensar es un joystick: el pulgar apunta
fino, la trayectoria se dibuja y una ✕ permite arrepentirse sin gastar flecha.
Las flechas se ven, se clavan, se rompen y se recogen gastadas; las especiales
(hueso, aguijón, fuego, silbato) cambian la táctica: el silbato *atrae*.

**Equipo con historia.** Los 40 diseños del encargo (arcos, flechas, hojas,
cascos, petos, guantes, pantalones y botas) están en el juego con su nivel:
Mara cose lo de cuero y saco, Brann forja caparazón y acero cuando has abatido
Grievers, Silas vende arcos y flechas. El nivel 5 no se compra: son cajas
selladas de CRUEL en el subsuelo con la etiqueta «Variable A-7» — el equipo
mejor viene de quien te encerró, y eso incomoda.

**La interfaz deja ver el Laberinto.** Barras finas de hierro con muescas y
rastro de daño, brújula translúcida que se funde con el cielo, y cuatro accesos
rápidos que el jugador elige (botiquín, batería…) para no abrir la mochila en
plena huida.

**Underground.** Lámparas rojas, salas seguras con luz verde donde nada entra y
el cuerpo se cura despacio: un respiro que se gana.

## 13. Siguientes pasos

1. **Forja de Brann con materiales** (las recetas de los diseños) y restos de corredores caídos.
2. **Corredores compañeros** que salen contigo al Laberinto y pueden caer.
3. **Segunda parte tras la salida**: el complejo de CRUEL, como continuación jugable.
4. **Teo con misión personal**: el mapa del primer día, el que dibujó cuando eran cuarenta.
