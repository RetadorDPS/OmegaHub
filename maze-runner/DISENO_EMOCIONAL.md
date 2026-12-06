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

## 10. Siguientes pasos

1. **Corredores compañeros** en el Área (puestos fijos, frases que cambian con tus logros).
2. **Muros que cambian de noche**: un sector se reordena y Teo lo anuncia por la mañana (rumor que cambia el mapa).
3. **Diario ilustrado**: cada recuerdo de Teo con una viñeta.
4. **Clima**: lluvia que borra el rastro y apaga la linterna, y niebla en los sectores lejanos.
5. **Final narrativo**: lo que hay al otro lado de la salida, contado con los recuerdos recogidos.
