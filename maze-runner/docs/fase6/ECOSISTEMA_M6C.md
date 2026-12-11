# El ecosistema vivo (Misión 6C)

Este documento es la fuente de verdad del ecosistema: qué hace cada pieza, dónde está y cómo se prueba.

## Entrega 1 (E1): ecología

### Módulos

| Archivo | Qué hace |
|---|---|
| `src/data/ecology.js` | Datos del ecosistema:<br>- dieta: 13 parejas depredador-presa que comparten bioma;<br>- carroñeros y rivales de territorio;<br>- reacción a la luz de las 15 especies;<br>- olfato y tipo de huella;<br>- límite de presas por sector y día. |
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
