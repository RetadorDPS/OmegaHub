# El ecosistema vivo (Misión 6C)

Este documento es la fuente de verdad del ecosistema: qué hace cada pieza, dónde está y cómo se prueba.

## Entrega 1 (E1): ecología

### Módulos

| Archivo | Qué hace |
|---|---|
| `src/data/ecology.js` | Datos del ecosistema:<br>- dieta: parejas depredador-presa que comparten bioma (22 tras la E2);<br>- carroñeros y rivales de territorio;<br>- reacción a la luz de las 15 especies;<br>- olfato y tipo de huella;<br>- límite de presas por sector y día. |
| `src/ecology.js` | El ecosistema mientras se juega: necesidades, caza, cadáveres, carroña, territorio, luz, olfato, vegetación, rastros y conocimiento. Lo lleva `Fauna` cada 0,25 s, **solo en el anfitrión**. |
| `src/signs3d.js` | Dibuja los rastros en el suelo: calcos instanciados con texturas de canvas propias (sin archivos ni licencias). |
| `src/entities.js` | `_fightFoe` acepta un rival `EcoFoe`, que es otra criatura. Así se reutiliza la pelea contra la escuadra.<br>- Contra otra criatura, el mordisco se prepara más rápido.<br>- El arranque de la caza es más rápido.<br>- No pone a la criatura «en caza» contra el jugador.<br>- Agachado entre matas, helechos o juncos, la criatura te ve peor. |
| `src/behaviors.js` | Ganchos `eco.pre`: huir, quedarse helada o plantarse ante un rival.<br>Gancho `eco.wander`: ir a comer al cadáver o esperar turno. |
| `src/beast3d.js` | El cadáver de una caza queda tendido hasta que se lo comen. Postura «cazando» (agazapada). |
| `src/coop.js` | Posturas nuevas (`freeze`, `hunt`) y bit de cadáver en la instantánea de criaturas. |
| `src/expansion.js` | Carga `wx.state.eco` y `wx.state.know` (opcionales). Una criatura que vuelve llega sin el estado ecológico de antes. |

### Cómo funciona

**Necesidades (§5, §6):**
- **Hambre:** sube con el tiempo, a un ritmo propio de cada depredador y más rápido de noche si es nocturno.
- **Cansancio:** sube al cazar, huir o perseguir, y baja al descansar. Agotada, la criatura deja de perseguir antes y se va a descansar.
- **Miedo:** sube con la luz y con las muertes de su especie cerca, y se va pasando con el tiempo.

**Depredador y presa (§7):**
- Un depredador hambriento busca una presa de su dieta que tenga a la vista, a 26 u como mucho. En una manada decide el jefe y le siguen todos.
- Se acerca agazapado, así que la presa lo nota más tarde de lo que te notaría a ti. Luego arranca.
- La presa huye **del depredador**, no del jugador. Huir cansa, y la presa flojea a los pocos segundos.
- Las criaturas que no son presas se defienden si son fuertes, o huyen si no lo son.
- El jabalí solo es presa de una manada de 3 lobos o más.

**Cadáveres:**
- La presa abatida queda en el suelo. El cazador y su manada comen con la cabeza gacha: te prestan poca atención y el golpe por sorpresa hace ×1,5.
- Los carroñeros acuden al olor. Si come uno más fuerte, el carroñero espera a 7 u.
- Puedes despiezar el cadáver con ⚡ **una sola vez**: algo de material de la especie y quizá carne. No da experiencia ni equipo y no cuenta como baja tuya.
- Con el cazador comiendo al lado, no se puede despiezar.
- Cuando se acaba la carne, o pasados 8 minutos, quedan los huesos (un rastro).

**Límites, para no vaciar una zona:**
- **2 presas por sector y día**, guardadas en `wx.state.eco`.
- Nunca muere la última de su especie en el sector.
- Nunca mueren guardianes, élites ni jefes.
- Si no puede morir, la presa escapa malherida y deja rastro de sangre.
- La presa abatida vuelve como cualquier criatura (regeneración de 2 días).

**Territorio (§9):**
- Rivales (jabalí/ariete, ariete/escarabajo, lobo/carroñero, guardia/carroñero…): el dueño del territorio se planta y gruñe.
- Si el intruso es mucho más débil, se va. Si no, pelean.
- **No es a muerte:** al 35 % de vida, el que pierde huye.
- No pasa siempre (aproximadamente la mitad de las veces) y espera 2 minutos entre disputas.

**Luz (§12), por especie:**
- **Miedo** (lobo, carroñero, ciempiés, murciélago): se aparta.
  - El farol no frena una caza; hace falta el foco en la cara.
  - La manada grande se envalentona.
  - Se acostumbra: tras 3 sustos en un minuto, una luz que no cambia deja de asustarla durante 60 s. El encendido brusco sí la asusta.
- **Atrae** (sapo, zancudo): va a mirar.
- **Curiosa** (escarabajo, guardia): se para a mirar.
- **Furia** (jabalí, ariete): el foco de golpe, o de cerca, la hace cargar.
- **Paraliza** (liebre): se queda helada un instante y luego huye.
- **Nada** (caimán, centinela, reptador, bejín).
- Un foco encendido de golpe y de cerca despierta a las que duermen.
- Fuentes: linterna (cono), farol (radio), bengala y flecha de luz.

**Olfato (§10):**
- Lobo, carroñero, reptador, jabalí… te huelen desde una distancia propia de cada especie.
  - ×1,6 si estás herido, por debajo de la mitad de la vida;
  - ×1,2 si llevas carne;
  - la mitad con lluvia.
- Solo los depredadores, los carroñeros y los hambrientos van a buscarte. Respetan el tope de cazadores.

**Vegetación (§11):**
- Agachado y sin luz entre matas, helechos o juncos, el radio de vista de la criatura baja hasta un 45 %.
- No hace invisible: a 2 m te ven igual, y con la luz encendida no cuenta.

**Rastros (§14):**
- Huellas según la especie: pata, huellita, pezuña, garra, surco o pisada de piedra.
- Sangre de los heridos, huesos de las presas, y arañazos y excrementos junto a las guaridas.
- Al pasar cerca (mejor agachado) se leen: especie, antigüedad (frescas, de hace unos minutos, viejas) y dirección. Ejemplo: «🐾 Rastro: huellas de pata de lobo de corteza, frescas; van al sureste».
- Duran 15 minutos y caben 200, más las fijas de las guaridas.

**Conocimiento:**
- `wx.state.know[especie][clave] = día` guarda lo que has visto hacer a cada especie: caza, presa, carroña, territorio, luz, olfato, rastro y despiece.
- Lo usará la enciclopedia progresiva (E3).

### Lo que no cambia

- La Región 1: allí no hay especies.
- El azar del mundo.
- Las partidas viejas: los campos nuevos son opcionales.
- La IA de los Grievers de siempre, salvo la vegetación, que favorece al jugador agachado.

### Cooperativo y online

- El ecosistema corre solo en el anfitrión. El invitado recibe posiciones, posturas, muertes y el bit de cadáver.
- Los rastros y el despiece son locales del anfitrión: el invitado no ve los calcos ni despieza.
- Esto se documentará en la preparación online (E3, §28).

### Pruebas

`node tools/test-eco.mjs` (servidor en :8010) hace 32 comprobaciones con criaturas reales:
- caza lobo→liebre: la liebre huye del lobo, muere, deja cadáver y no da experiencia;
- el cazador come;
- despiece único;
- límite diario;
- carroñero;
- disputa de territorio sin muertes;
- 5 reacciones a la luz;
- olfato, vegetación, lectura de rastros y señales de guarida;
- guardado y partidas viejas;
- rendimiento del tick (≈ 0,2 ms con 11 criaturas en SwiftShader) y render de los calcos.

## Entrega 2 (E2): criaturas que se pelean distinto, especies nuevas, alfas y encuentros

### Módulos

| Archivo | Qué hace |
|---|---|
| `src/data/families.js` | 7 familias (pelaje, ungulado, reptil, blando, artrópodo, volador, constructo). Cada una define:<br>- el daño por tipo de golpe (corte, contundente, perforación, fuego, sangrado);<br>- su punto débil: dónde, cuánto y cuándo;<br>- su reacción a la herida. |
| `src/creatures.js` | Calcula el golpe:<br>- tipo según el arma (hojas y hachas cortan; mazas, martillos, bastones y puños son contundentes; lanza y flechas perforan);<br>- punto débil por zona (espalda, flanco, vientre o saco) y por momento (siempre, al atacar, aturdida);<br>- heridas por debajo del 50 %;<br>- enroscarse y reventar;<br>- alfas: `applyAlpha` y `alphaTitle`. |
| `src/encounters.js` | El **director de encuentros**. Tras un rato sin nada cerca (70 s, ×1,4 en fácil y ×0,8 de noche), en la expansión y fuera de los refugios, mueve **una criatura real** que está a 25–90 m y fuera de tu vista hacia un punto a unos 14 m de ti.<br>Elige entre cuatro tipos de encuentro:<br>- una caza que pasa;<br>- una manada de paso;<br>- un depredador que te huele y te acecha;<br>- una disputa.<br>Nunca crea criaturas. Con algo cerca no actúa. Espera 60–90 s entre eventos. |
| `src/encyclopedia.js` | La entrada de cada especie en el diario, por facetas: dieta, quién la caza, luz, olfato, rastro, guarida, día y noche, golpes de su familia, punto débil, herida y alfa.<br>Lo que no has visto aparece como «???». |
| `src/data/species.js` | Tres especies nuevas de capa 2: **araña** (telar, hilo a distancia), **serpiente** (mordisco venenoso) y **rata** (en grupo, cuenta media plaza). En total hay 23 especies, por debajo del tope de 25. |
| `src/population.js` | Población de la capa 2, determinista con la semilla, con ids `${sector}.e…`.<br>- Va al final de la lista, así que las criaturas de antes y sus índices de guardado no cambian.<br>- 31 criaturas: 19 ratas, 7 arañas y 5 serpientes.<br>- 8 guaridas y 15 encuentros.<br>`_alphas()` reparte un alfa por bioma, de especies distintas. |
| `src/expansion.js` | Aplica el alfa al crear la criatura. Además:<br>- un alfa abatido no vuelve;<br>- una criatura que se regenera no reaparece si su casa está a menos de 50 m y a la vista;<br>- al volver, limpia las heridas. |
| `src/ecology.js` | - Simulación lejana: en cada cambio de día, cazas resueltas en sectores a más de 120 m, como máximo 6 al día, que dejan huesos.<br>- Diferencias por bioma (`BIOME_ECO`).<br>- Las huellas del alfa son más grandes y lo delatan. |
| `src/fauna.js` | - Guaridas vivas: se leen al acercarte (abandonada, dormidos, ocupada o vacía).<br>- Botín propio por tipo de guarida (el telar da seda).<br>- Saquear una guarida con dueños los atrae.<br>- Aviso al ver un alfa; un alfa abatido da trofeo. |
| `src/entities.js`, `src/game.js`, `src/player.js` | - Hilo de araña: frena unos 3 s y su tela en el suelo pega.<br>- Veneno: 2,2 de vida por segundo, reducido por la armadura; el botiquín lo cura. |
| `src/squad.js` | La escuadra comenta el ecosistema: el alfa, una caza, un cadáver, huellas frescas o sangre. |
| `src/audio/engine.js` | Tope de voces de criatura: 6 en móvil y 12 en escritorio. |
| `src/beast3d.js`, `src/render3d.js`, `src/fauna3d.js` | Modelos procedurales (araña de 8 patas, serpiente segmentada, rata), telas en el suelo y bolas de hilo, guaridas «telar» y «basurero». Avisos visuales de cada ataque: la araña se alza, la serpiente levanta la cabeza y el escarabajo se enrosca. |
| `src/data/recipes.js` | Usos del botín nuevo:<br>- seda: vendas y remiendos;<br>- veneno: flechas de aguijón. |

### Reglas de diseño

- **Sin granjeo:**
  - la caza entre criaturas y la simulación lejana respetan el límite por sector y día y nunca matan a la última de su especie en el sector;
  - los alfas no los mata el ecosistema y no vuelven;
  - nada reaparece a la vista.
- **Las regiones conservan su carácter:**
  - en el pantano el olfato llega a ×0,7;
  - en las cavernas la luz se ve desde más lejos (×1,35);
  - en las ruinas hay más carroñeros;
  - en el bosque se huele mejor;
  - en la fortaleza hay menos disputas.
- **Los 8 primeros sectores siguen siendo básicos:**
  - la capa 2 y los alfas solo aparecen en la expansión;
  - la Región 1 no cambia (`test-sectors`);
  - el hash de la población de capa 1 es idéntico al de la E1.

### Errores encontrados y arreglados en la E2

- El director no arrancaba si el reloj de la partida iba por debajo de 200 s: un valor negativo se tomaba como «sin dato».
- Los proyectiles (el hilo nuevo y el ácido del escupidor, desde la M5B) se paraban contra cajas y losas bajas de parkour aunque volaran por encima. Ahora solo los para un obstáculo más alto que el proyectil.
- La serpiente cazaba ratas sin compartir bioma con ellas: retirada de su dieta.

### Pruebas

`node tools/test-criaturas.mjs` (servidor en :8010; `NODE_ONLY=1` para la parte sin navegador) hace 40 comprobaciones:
- **Familias y puntos débiles:** contundente frente a corte; la panza del artrópodo aturdido; la espalda del lobo, con aviso y diario; los constructos no sangran.
- **Heridas:** el jabalí se enfurece; el escarabajo se enrosca.
- **Especies nuevas:** las tres están en la partida; hilo y tela de la araña; veneno y cura de la serpiente; ratas en grupo.
- **Alfas:** vida, aviso, trofeo y que no vuelven.
- **Director:** mueve una criatura real y no actúa con algo cerca.
- **Guaridas:** lectura y seda.
- **Render:** las tres especies y las telas.
- **Enciclopedia:** facetas y «???».
- **Simulación lejana:** cazas resueltas con huesos.
- **Regeneración:** no reaparece a la vista.
- **Diferencias regionales.**
- **Escuadra:** comentarios del ecosistema.
- **Tope de voces.**
- **Consola:** sin errores.
