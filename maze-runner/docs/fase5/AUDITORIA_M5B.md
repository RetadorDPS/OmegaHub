# Auditoría previa · M5B (supervivencia, persecuciones, Bruto, refugios, hogueras, etiquetas y mapa)

> La M5B pide «audita el equilibrio actual antes de modificar valores» (§15).
> Todo lo de aquí sale **del código** (fórmulas y tablas): `src/rpg.js`, `src/entities.js`, `src/locomotion.js`, `src/data/difficulty.js`, `src/expansion.js`, `src/render3d.js`, `src/minimap.js` y `src/ui.js`.
> Son **[cálculos]**, no partidas jugadas. Lo que cambie la M5B se mide después con pruebas automáticas (§7).

## 1. Aguante (resistencia)

| Concepto | Valor |
|---|---|
| Máximo | 100 (N1) → 129 (N10) → 143 (N20) |
| Gasto | correr 7,8/s, trotar 2,34/s |
| Recuperación | quieto 20/s, caminando 12/s |
| Correr hasta agotarse | ~12,8 s a N1; ~16,5 s a N10 |
| Al agotarse | se baja a **caminar (2,0 u/s)** hasta recuperar el 25 % (aflojando el dedo) o el 40 % (sin soltarlo). Caminando, eso son unos 2,1 s o 3,3 s |
| Saltos, escalada, agarres | no existían |

**Diagnóstico.** El castigo del agotamiento es fuerte pero corto (2–3 s). El problema real está en el **día y la noche** (§2): andar a 2 u/s con un Griever de noche a 7,3 u/s detrás es una muerte casi segura.

## 2. Persecuciones (por qué el día 3 se hace imposible)

| Factor | Día | Noche |
|---|---|---|
| Velocidad de persecución del Griever común | 5,0 u/s | **7,3 u/s** (×1,0–1,16 según el nivel) |
| Vista | 26 u | **58 u** |
| Oído (corriendo) | 24 u | **60 u** |
| Memoria de la persecución (`alert`) | 7 s | **18 s** |

Contra eso, el jugador trota a 5,8 u/s y corre a 8,1 u/s.

Lo que acumula criaturas:
1. **Caza nocturna** (`entities.js`, «de noche cazan»): cada Griever de superficie a menos de 90 u, en patrulla o volviendo, recalcula cada 7–14 s dónde estás. El error es de min(14, d·0,18) u. **No hay tope de cazadores.**
2. **Chillido de caza:** el primero que te ve de noche manda a buscarte a todos los que estén a menos de 34 u.
3. **Ningún tope de perseguidores simultáneos.** Solo hay tope de **atacantes** a la vez: `maxAttackers` 2/3/3/4 según la dificultad.
4. **Nivel por días:** +0,6 niveles por día (máx. +8) y +1 de noche. El día 3 de noche, a media distancia, un Griever es N7 (372 de vida en Normal).
5. **Población:** fija (90 criaturas con la semilla de las pruebas) y **no crece**; lo que crece es su nivel y la caza nocturna.

**Diagnóstico.** No reaparecen criaturas injustamente alrededor del jugador. Lo que pasa es que de noche **todas las cercanas convergen a la vez** y nada limita cuántas te persiguen. Si además te quedas sin aguante, caminas a 2 u/s. Y no había ninguna escapatoria física: ni obstáculos que ellos no puedan pasar, ni alturas, ni escondites accesibles; las paredes no se escalan.

## 3. El Bruto

| Estadística | Valor | Comparación |
|---|---|---|
| Vida | ×1,9 | respecto al Griever común |
| Daño | ×1,3 | |
| Velocidad | ×0,8 | |
| Sentidos | ×0,85 | |
| Coraza frontal | **×0,35** del daño de frente | salvo en la recuperación de su ataque |

Golpes para tumbar un **Bruto N7** (707 de vida, Normal; día 3 de noche):

| Corredor | Arma | De frente | Por detrás |
|---|---|---|---|
| N5 | Machete | **51** | 18 |
| N5 | Lanza | 36 | 13 |
| N10 | Machete | 43 | 15 |

Para comparar, un Griever común N7 se tumba con unos 10 golpes de machete.

**Diagnóstico.** La dificultad del Bruto viene sobre todo de **valores desproporcionados** (coraza de -65 % × vida ×1,9), no de un desafío legible. Ya tenía buenas bases: pisotón telegrafiado (0,95 s de preparación), recuperación larga (0,95 s) y lentitud. Faltaban debilidades claras, ventanas de castigo que compensen y limitaciones de movilidad que el jugador pueda aprovechar.

**Plan (M5B):**
- vida ×1,9 → **×1,55**;
- coraza de frente ×0,35 → **×0,55**, y **se agrieta** tras 4 golpes bloqueados: 3,5 s de daño completo, con aviso visual y sonoro;
- recuperación del pisotón ×1,6;
- espalda ×1,25 (punto débil);
- **no salta obstáculos bajos ni se agacha** (rutas de escape);
- recompensa de experiencia sin cambios (×1,9).

## 4. Refugios

| Tipo | Cuántos | Efecto |
|---|---|---|
| Base principal (el Área, con la fogata) | 1 | |
| Refugios de corredores (`expansion.refugeAt`) | **2 en todo el mundo** (La Brecha y Los Cuarteles Hundidos) | las criaturas no entran en 5 u; se recupera vida a 1,6/s |
| Salas seguras (`inSafeRoom`) | | dejan de perseguirte |

**Diagnóstico.** Son demasiado pocos para un mundo de 21 sectores, y no hay tipos intermedios.

**Plan:**
- refugios seguros con fogata en más sectores;
- refugios **temporales** en alto (las criaturas cuerpo a cuerpo no llegan y acaban yéndose; el Escupidor sí te alcanza);
- **escondites** parciales tras un paso bajo (el Bruto y el Escupidor no entran; los demás te pierden antes).

Todo en la capa de parkour, con azar propio: las partidas guardadas y la Región 1 no cambian.

## 5. Hogueras y descanso

- La fogata del Área es decorativa. Los vendedores se sientan (`pose: 'sit'`), pero el jugador no puede sentarse ni descansar.
- La Expedición asistida tiene «Descansar» (×5 al ciclo y curación), pero solo en su modo.

**Plan:** sentarse junto a una fogata (la del Área o la de cualquier refugio):
- recupera aguante ×4 y vida;
- el tiempo pasa más deprisa;
- nunca con una amenaza cerca: no deja empezar, y si aparece una, el jugador se levanta.

## 6. Etiquetas sobre los personajes

| Elemento | Altura del bocadillo |
|---|---|
| Vendedores y compañero, hablando | **0,62 + 0,5·(d/24)**: hasta 1,12 u a 24 u. Es enorme comparado con el personaje |
| Solo el nombre (de cerca) | 0,24 u |
| Equipo de la expedición | ya reducido en la EXTRA (0,17–0,33) |

**Plan:** al hablar, 0,36 + 0,26·(d/24) (máx. 0,62); nombre, 0,2.

## 7. Mapa

- El mapa grande (`panelMap`, `Minimap.draw({ full: true })`) encuadra automáticamente todo lo cartografiado.
- No tiene zoom, desplazamiento, centrado ni marcadores.

**Plan:** una vista encima del mismo dibujo (`src/mapview.js`):
- zoom con dos dedos y con la rueda, alrededor del gesto;
- arrastre con el dedo o el ratón;
- ⌖ para centrar y ▣ para verlo todo;
- marcadores personales (6 tipos, máximo 40, solo sobre lo ya visto) guardados en la partida y visibles en el minimapa.

Sin secretos: el dibujo sigue ocultando lo no visto y los pasajes secretos sin descubrir.

## 8. Lo que NO se toca

- Las 4 dificultades conservan sus diferencias. Los cambios del Bruto y los topes de persecución se aplican en todas, y los topes escalan con la dificultad.
- La Región 1 (`test-sectors`).
- Las partidas guardadas: los campos nuevos son opcionales (`markers`, `pkTaken`).
- La economía.
- No hay barras de hambre ni sed (§23): la preparación se apoya en lo que ya existe, que es la comida (aguante al máximo), los botiquines, las bengalas, la noche y la distancia a los refugios.
