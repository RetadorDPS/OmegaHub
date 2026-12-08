# Fase 2 · Entrega 2: dificultad, muerte, progresión y recompensas

Rama `claude/funny-edison-k3a4i4`. Trabajo sobre el juego existente: no hay versión paralela ni demostración aparte.

## 1. Qué se ha implementado

### 1.1 Una tabla central de dificultad

Todo sale de **`src/data/difficulty.js`**. Es la única fuente de verdad, y el único consumidor de jugabilidad es `src/rules.js`. Cada dificultad tiene **multiplicadores independientes**; ninguno es general.

| | Fácil | Normal | Difícil | Pesadilla |
|---|---|---|---|---|
| **Jugador**: vida máxima | ×1,1 | ×1 | ×1 | ×1 |
| Daño, aguante máximo | ×1 | ×1 | ×1 | ×1 |
| Defensa (armadura) | ×1 | ×1 | ×0,9 | ×0,85 |
| Recuperación de aguante | ×1,25 | ×1 | ×0,9 | ×0,8 |
| Regeneración de vida | ×1,3 | ×1 | ×0,8 | ×0,6 |
| **Grievers**: vida | ×0,75 | ×1 | ×1,2 | ×1,4 |
| Daño | ×0,6 | ×1 | ×1,3 | ×1,6 |
| Defensa (reduce tu daño) | ×1 | ×1 | ×1,1 | ×1,2 |
| Velocidad | ×0,92 | ×1 | ×1,04 | ×1,08 |
| Sentidos (te oyen y ven) | ×0,85 | ×1 | ×1,15 | ×1,3 |
| Agresividad (ritmo de ataque) | ×0,85 | ×1 | ×1,15 | ×1,3 |
| Resistencia (aturdimiento, huida) | ×0,9 | ×1 | ×1,15 | ×1,3 |
| Máximo atacándote a la vez | 2 | 3 | 3 | 4 |
| XP que valen | ×1 | ×1 | ×1,1 | ×1,2 |
| **Progresión**: XP ganada | ×0,85 | ×1 | ×1,3 | ×1,6 |
| XP necesaria por nivel | ×1 | ×1 | ×1,1 | ×1,15 |
| Piezas ⚙ | ×1 | ×1 | ×1,15 | ×1,3 |
| Frecuencia de botín | ×1 | ×1 | ×1,15 | ×1,3 |
| Botín de élite y jefe | ×1 | ×1 | ×1,5 | ×2 |
| Esquirlas en cajas de CRUEL | 0 % | 25 % | 60 % | 100 % |

Notas sobre los valores:

- **Normal reproduce el juego anterior.** Solo cambian dos cosas:
  - el límite de 3 Grievers atacando a la vez;
  - la corrección de un error: antes la experiencia se multiplicaba dos veces por la dificultad. En Normal el multiplicador es 1, así que no se nota.
- **Pesadilla no infla al jugador.** Su vida y daño son los de Normal. Su ventaja llega solo por equipo raro y difícil de conseguir.
- **Difícil y Pesadilla bajan un poco la vida y el daño base** de los Grievers respecto al juego anterior: Pesadilla pasa de vida ×1,6 a ×1,4 y de daño ×1,8 a ×1,6. La razón es que ahora la dificultad se reparte en más ejes (defensa, agresividad, resistencia, presión por zona, menos regeneración). Sumar todo sin compensar habría hecho imposibles algunos combates.

### 1.2 Identidad de cada dificultad

**Fácil:**
- al morir despiertas en la fogata con el 75 % de la vida;
- pierdes el 10 % de las piezas, de los consumibles y de la munición;
- no pierdes materiales, nivel ni estadísticas;
- como mucho te atacan 2 Grievers a la vez;
- no hay reliquias.

**Normal:**
- despiertas con el 55 % de la vida;
- pierdes el 50 % de las piezas, el 35 % de los consumibles y de la munición y el 25 % de los materiales;
- conservas nivel y equipo puesto.

**Difícil:**
- despiertas con el 40 % de la vida;
- pierdes el 75 % de las piezas;
- tu **mochila entera** (objetos, materiales, flechas, bengalas y la pieza de armadura más débil) **se queda donde caíste**:
  - sale en el mapa como ▣ rojo;
  - si vuelves a morir antes de recogerla, se pierde para siempre;
- pierdes el 60 % de la experiencia del nivel actual, y **como mucho bajas 1 nivel**;
- quedas «🩼 Convaleciente» hasta el amanecer: −20 % de vida máxima, −20 % de recuperación de aguante y −10 % de daño;
- **zonas con nivel recomendado**:
  - sectores 2 y 6: nivel 3;
  - sectores 4 y 8: nivel 5;
  - subsuelo: nivel 4;
  - si entras por debajo, aviso, y los Grievers de esa zona suben 2 niveles;
- las **cajas de CRUEL exigen nivel 6** para forzarlas.

**Pesadilla:**
- **una sola vida**;
- requisitos de zona más altos:
  - sectores 1, 3, 5 y 7: nivel 2;
  - sectores 2 y 6: nivel 4;
  - sectores 4 y 8: nivel 7;
  - subsuelo: nivel 6;
  - presión de +3 niveles por debajo del requisito;
- cajas de CRUEL a nivel 8;
- «🩸 **Último aliento**»: una vez por día de juego, el golpe que te mataría te deja con 1 de vida y 1,2 s de invulnerabilidad. Es una oportunidad de huir, no un seguro;
- **recompensas exclusivas**:
  - «corazones de Acorazado» de las élites y del asedio;
  - forja «de Pesadilla» en Brann: +35 % de daño o +30 % de protección;
  - el doble de botín de élite.

### 1.3 Muerte transaccional (`src/death.js`)

Antes las pérdidas se aplicaban al pulsar «Revivir». Quien cerraba el juego en la pantalla de muerte no perdía nada: era una **muerte parcial**.

Ahora, en el instante de morir y en este orden:

1. se aplican **todas** las penalizaciones;
2. se reaparece en el Área;
3. se escribe la partida **una sola vez** (`commitDeath`).

«Volver al Área» solo reanuda la partida.

Las penalizaciones son un **registro de penalizadores** (`registerPenalty(id, fn, orden)`):
- piezas;
- consumibles;
- materiales;
- munición;
- armadura;
- experiencia;
- herida.

Un sistema nuevo (clases, habilidades, compañeros) se conecta añadiendo su penalizador, sin tocar `game.die()`.

### 1.4 Variantes de armas y armaduras (`src/variants.js`)

Una variante es una **capa** sobre la pieza que llevas: `player.gearVar[hueco] = { v, base, origin, day }`. No crea objetos nuevos. Hay dos:

| Variante | Rareza | Efecto | Coste en Brann | Dónde |
|---|---|---|---|---|
| ◆ Templado | raro (azul) | +12 % daño o protección | 15 ⚙ + 1 esquirla | Normal, Difícil, Pesadilla |
| 🩸 de Pesadilla | legendario (rojo) | +35 % daño, +30 % protección | 40 ⚙ + 1 corazón | **solo Pesadilla** |

- Se aplican a la hoja, al arco o al peto (huecos `blade`, `bow`, `torso`). El sistema admite ya los 8 huecos.
- La mochila muestra la **rareza, el color y la procedencia** («forjada en Pesadilla»).
- **Origen atado a la dificultad.** Una variante solo funciona en la dificultad en que se forjó. Al cargar, `sanitizeGear` retira:
  - variantes de otra dificultad;
  - corazones fuera de Pesadilla;
  - datos imposibles.

  Una variante va unida a esa pieza concreta: si cambias de arma, deja de actuar.
- Los números son configurables en la tabla `VARIANTS`. No son definitivos.

### 1.5 Integridad (`src/integrity.js` + Supabase)

Cada corredor tiene:
- un **`runId`** (uuid);
- su fecha de creación;
- un **número de guardado** (`saveSeq`), que sube en cada escritura;
- una **huella** que ata el `runId` a la dificultad.

Protecciones:

| Exploit | Protección |
|---|---|
| Cambiar la dificultad en el guardado | La huella no cuadra y no se carga. El servidor guarda la dificultad y un disparador impide cambiarla. |
| Cerrar en la pantalla de muerte | Muerte transaccional (1.3). |
| Recargar al corredor de Pesadilla muerto | Lápida en la ranura **y** en su copia `.prev`, cementerio local y registro en el servidor (irreversible por disparador). |
| Copiar el guardado antes de morir y restaurarlo | El cementerio local lo rechaza. Si además se borra el cementerio, el servidor lo rechaza y se vuelve a enterrar en local. |
| Restaurar un estado antiguo de Pesadilla | El servidor guarda el último punto de control y rechaza copias con un número de guardado menor. |
| Dos ranuras con el mismo corredor | Solo vale la de número de guardado más alto. |
| Llevar un corredor de Pesadilla a otro dispositivo | El servidor lo rechaza (otro propietario). |
| Duplicar la mochila perdida guardando y cargando | La mochila es un único objeto del mundo y se guarda en la misma escritura que las pérdidas. |
| Trasladar objetos exclusivos entre modos | Origen en la variante más `sanitizeGear` al cargar. |

### 1.6 Interfaz

- **Nueva partida:** ficha de la dificultad elegida, con:
  - nombre y color;
  - riesgo ●●○○;
  - insignia «UNA SOLA VIDA»;
  - lema;
  - amenaza (⚔);
  - qué cuesta morir (☠);
  - recompensas (★).

  Tiene altura máxima y desplazamiento propio, para no cargar la pantalla.
- **Pesadilla:** aviso obligatorio antes de crear el corredor. Cancelar no crea nada.
- **Pantalla de muerte:**
  - qué perdiste, dónde está la mochila, la herida y qué conservas;
  - en Pesadilla, «HAS CAÍDO PARA SIEMPRE», sin botón de revivir.
- **Ranuras:** «· 1 vida» en las partidas de Pesadilla, y lápida «☠ caído en Pesadilla» en la ranura, que queda libre.
- **Mochila:** reliquias (◆ esquirla, 🩸 corazón) y etiquetas de variante.
- **Mapa:** la mochila perdida aparece como ▣ rojo.

## 2. Archivos

**Nuevos:**
- `src/data/difficulty.js`: tabla, variantes y frases de interfaz;
- `src/rules.js`: reglas de juego por dificultad;
- `src/death.js`: muerte transaccional y penalizadores;
- `src/variants.js`: variantes, origen y saneado;
- `src/integrity.js`: identidad, cementerio y servidor;
- `Backend/Supabase/runs_e2.sql` y `runs_e2_rollback.sql`;
- `tools/test-difficulty.mjs`;
- `tools/test-runs-server.mjs`;
- este informe.

**Modificados:**

| Archivo | Cambio |
|---|---|
| `src/game.js` | `die()` y `revive()` nuevos, identidad del corredor, último aliento, avisos de zona, recompensas, mochila perdida, cajas con nivel |
| `src/rpg.js` | `DIFFICULTY` derivado de la tabla (mismos campos antiguos), curva de XP, modificadores del jugador, defensa, agresividad y resistencia de los Grievers |
| `src/entities.js` | Defensa, resistencia, agresividad y turno de ataque en `Griever`; objeto `lostpack` |
| `src/save.js` | Lápidas, `commitDeath`, `runId`, `saveSeq` y huella |
| `src/camp.js` | Armadura con variantes y defensa por dificultad; forja de variantes en Brann |
| `src/combat.js` | Daño con variantes; invulnerable durante el último aliento |
| `src/explore.js` | Reliquias; piezas por dificultad |
| `src/ui.js`, `styles.css` | Interfaz (1.6) |
| `src/coop.js` | `saveLocal(force)` y `dropLocal()` |
| `src/player.js` | Recuperación de aguante con la herida |
| `src/siege.js` | Corazón de Pesadilla al sobrevivir al asedio |
| `src/minimap.js`, `src/render3d.js` | Mochila perdida en el mapa y en 3D (reutiliza el dibujo de la mochila) |
| `tools/test-coop-slots.mjs`, `tools/test-gameplay.mjs`, `tools/test-m42-ui.mjs` | Adaptadas a las reglas nuevas (ver 5) |
| `sw.js` | Versión |

## 3. Sistemas existentes reutilizados

- **`DIFFICULTY` de `rpg.js`:** se deriva de la tabla y conserva los campos antiguos (`hp`, `dmg`, `speed`, `sense`, `xp`, `stamRegen`, `revives`, `desc`).
- **Guardado de 3 ranuras:** copia `.prev`, suma `checksum`, migración y reintento con memoria llena. No hay segundo sistema de persistencia: las lápidas viven en la misma clave de la ranura.
- **`applyLevel`, `xpForLevel`, `levelFromXp`, `scaleGriever` y `grieverLevel`:** el escalado por profundidad sigue, y la dificultad entra por ahí.
- **Tienda y forja de Brann:** las variantes son artículos más del catálogo (`shopList`, `_blocked`, `buy`).
- **Materiales `MATS`:** las reliquias son dos materiales más, marcados con `relic: true`.
- **Supabase del cooperativo:**
  - la misma llave por dispositivo (`coopKey`);
  - el mismo `coop.check_key`, con su límite de ritmo;
  - el mismo patrón de funciones `SECURITY DEFINER` con tablas sin acceso directo.
- **Bus de eventos:** `player.lastbreath` y `game.end`.
- **Diario de progreso:** apuntes de muerte y de forja.

## 4. Base de datos (Supabase, proyecto `lrgggrcxviseapzxydha`)

Migración `runs_e2`. Es **aditiva**: no toca tablas existentes. Rollback en `runs_e2_rollback.sql`.

- Esquema **`mr`** (no expuesto por la API REST). Tabla `mr.runs`:
  - `run_id`, `key_hash` (SHA-256 de la llave), `difficulty`, `seed`;
  - `status` (`alive` o `dead`), `seq`;
  - fechas e informe de muerte (≤ 1000 bytes);
  - RLS activado y sin políticas: nadie la lee ni la escribe directamente.
- **Disparador `runs_guard`:** propietario y dificultad inmutables, `dead` nunca vuelve a `alive`, y `seq` nunca baja.
- **Funciones públicas:**
  - `mr_run_register`: registra o consulta; si el corredor existe, no cambia la dificultad;
  - `mr_run_checkpoint`;
  - `mr_run_death`: solo marca muertos los corredores de Pesadilla; es idempotente; registra también los corredores jugados sin red.
- **Límites:** 60 corredores nuevos por llave y día, más el límite de 40 llamadas por minuto del cooperativo.
- **Avisos del asesor de seguridad:** las tres funciones aparecen como «`SECURITY DEFINER` ejecutable por `anon`». Es intencionado y es el mismo caso que las funciones `coop_*`: son la única puerta, y validan la llave y la propiedad. `mr.runs` aparece como «RLS sin políticas», también intencionado.
- **Datos de prueba:** las filas creadas por las pruebas contra el servidor se borraron. Las que crean `test-difficulty.mjs` y `test-runs-server.mjs` en cada ejecución quedan con llaves aleatorias; borrarlas no afecta a nadie.

## 5. Pruebas ejecutadas y resultados

Clasificación de cada prueba:
- **automática:** Chrome sin cabeza con GL por software sobre el juego real; no es un móvil;
- **cliente independiente:** Node llamando a Supabase real;
- **dispositivo físico:** ninguna en esta entrega.

| Prueba | Tipo | Resultado |
|---|---|---|
| `tools/test-difficulty.mjs` (las 10 obligatorias) | automática + servidor real | **56/56** |
| `tools/test-runs-server.mjs` | cliente independiente, Supabase real | **16/16** |
| `tools/test-slots.mjs` | Node | **22/22** |
| `tools/test-coop-slots.mjs` | automática | **7/7** |
| `tools/test-gameplay.mjs` | automática | **64/64** |
| `tools/test-m42-ui.mjs` | automática | **37/37** |
| `tools/test-coop.mjs` (4 navegadores, Supabase real) | automática | **25/25** |
| `tools/test-escape.mjs`, `tools/test-v19.mjs` | automática | sin errores |
| `tools/test-expedition.mjs` (expedición completa) | automática | sin fallos |
| `node --check` de todos los módulos | — | sin errores |

**Las 10 pruebas obligatorias** (`test-difficulty.mjs`):

1. **Selección:** los 4 chips con ficha y riesgo; aviso de Pesadilla; cancelar no crea partida y aceptar sí.
2. **Estadísticas:**
   - vida, regeneración, aguante y armadura del jugador por dificultad;
   - defensa, agresividad, resistencia, velocidad y máximo de atacantes de los Grievers;
   - curva de XP;
   - vida de los Grievers creciente con la misma semilla (257 < 342 < 416 < 606);
   - Pesadilla no infla al jugador.
3. **Penalizaciones:**
   - Fácil 100 → 90 piezas; Normal → 50; Difícil → 25, con la mochila en el lugar de la muerte;
   - Difícil baja 1 nivel como máximo y queda convaleciente;
   - vida al reaparecer: 94 > 67 > 39;
   - la muerte queda guardada al instante.
4. **Guardados:** cada dificultad se guarda y se carga con su identidad; editar la dificultad impide cargar; una partida anterior a esta entrega se carga y recibe identidad.
5. **Pesadilla:** último aliento; lápida y cementerio; «HAS CAÍDO PARA SIEMPRE» sin revivir; **el servidor real dice `dead`** y no lo deshace.
6. **Sin recuperación:**
   - «Revivir» y «Continuar» no lo ofrecen;
   - una copia anterior a la muerte se rechaza;
   - con el cementerio local borrado, rechaza el servidor.
7. **Sin mezcla:** el equipo y los corredores de Pesadilla trasplantados a Normal se retiran; no se venden ni se consiguen fuera de Pesadilla; Fácil no da reliquias.
8. **Inventario:**
   - lo que llevas = lo que te queda + la mochila;
   - guardar y cargar no la duplica;
   - recogerla devuelve exactamente lo perdido, una vez;
   - nunca hay dos mochilas.
9. **Guardado:** guardar y continuar restaura la partida; el número de guardado sube; las 3 ranuras son independientes.
10. **Mecánicas existentes:** daño, botiquín y mundo funcionan, sin errores de JavaScript. Además, el resto de pruebas de la tabla.

**Pruebas antiguas adaptadas.** Las reglas cambiaron a propósito. No se han rebajado las pruebas para que pasen:

- **`test-coop-slots`:** «morir sin resurrecciones cierra la ranura» pasa a ser:
  - en Normal, la ranura sigue con las pérdidas ya escritas;
  - en Pesadilla, lápida y sin revivir.
- **`test-gameplay`:** «el daño letal termina la partida» comprueba `state === 'dead'` y la muerte registrada. La vida ya no es 0 porque reapareces detrás de la pantalla de muerte.
- **`test-m42-ui`:** «Continuar» espera a que la partida arranque, porque ahora consulta antes el servidor (4 s como máximo).

## 6. Problemas pendientes

- **Equilibrio en mano real.** Los valores están pensados y probados en automático, pero no jugados en un móvil. Hay que revisar especialmente:
  - Difícil y Pesadilla de noche;
  - el límite de atacantes;
  - el último aliento.
- **Pesadilla en cooperativo.** La dificultad de la sala es la del anfitrión. Al morir en una sala de Pesadilla se borra el guardado local de esa sala en ese dispositivo, pero el servidor no registra muertes cooperativas. Cómo se cruzan perfil individual y cooperativo sigue pendiente para la E3 (ADR-008).
- **Variantes en 5 huecos más.** El sistema admite los 8 huecos, pero la tienda solo ofrece hoja, arco y peto. Añadir más es solo datos.
- **Reliquias escasas en Normal.** Solo las dan las cajas de CRUEL (25 %) y las élites. Puede hacer falta otra fuente cuando haya más contenido (E3+).
- **`test-singlefile` / `MazeRunner.html`:** siguen rotos desde antes (P-16 de la E1). No se han tocado.

## 7. Limitaciones de seguridad

**La muerte permanente NO es invulnerable a la manipulación.** El juego se simula en el dispositivo del jugador y funciona sin conexión.

- Lo que **sí** queda cerrado es el **flujo normal**:
  - recargar;
  - continuar;
  - copias de ranura;
  - restaurar copias anteriores;
  - cerrar en la pantalla de muerte;
  - cambiar la dificultad en el guardado;
  - mover corredores de Pesadilla a otro dispositivo.
- Lo que **no** se puede garantizar:
  - **Sin red, el servidor no decide.** La comprobación del servidor es de mejor esfuerzo: si no responde en 4 s, se carga igual para no bloquear a quien juega sin conexión. La muerte se queda pendiente y se envía al volver la red.
  - **Quien edita el almacenamiento y el código** puede:
    - inventarse un `runId`, que el servidor no conocerá;
    - recalcular la huella, porque la fórmula está en el cliente;
    - bloquear la red para siempre.
  - **Puntos de control cada 60 s de juego.** Entre uno y otro, una copia ligeramente anterior todavía puede cargarse. Al salir al menú se fuerza un punto de control.
  - **La copia `.prev` de Pesadilla:** si la principal se corrompe y la `.prev` es anterior al último punto de control, el servidor la rechaza. Es el precio de impedir retrocesos.
  - **La llave del dispositivo** vive en `localStorage`. Si se borra, el dispositivo pierde la propiedad de sus corredores en el servidor. En Fácil, Normal y Difícil se crea una identidad nueva. En Pesadilla no se puede cargar.

Una garantía real exigiría simular la partida en un servidor (autoridad del servidor), lo cual queda fuera del presupuesto y de la arquitectura actual.

## 8. Decisiones que hay que conservar en la siguiente fase

1. **Toda la dificultad sale de `src/data/difficulty.js` y se consume en `src/rules.js`.** Nada de `if (difficulty === …)` repartidos por el código: las excepciones son datos.
2. **La muerte es una transacción.** Se aplica y se guarda en `die()`. Un sistema nuevo añade su penalizador con `registerPenalty`.
3. **Las variantes son capas con origen** (`gearVar`). No son objetos nuevos. Cualquier objeto exclusivo nuevo debe llevar `origin` y pasar por `sanitizeGear`.
4. **Identidad del corredor:** `runId`, `runCreated`, `saveSeq` y huella. Hay que conservar estos campos en el formato de guardado (también en IndexedDB, según ADR-006).
5. **El servidor es la autoridad de lo irreversible** (muerte de Pesadilla, dificultad). Hay que reutilizar `mr.runs` y su disparador; no crear otro registro.
6. **Normal es la referencia.** Sus valores son 1, y cualquier ajuste de equilibrio se hace en las otras columnas.
7. **El RNG del mundo no se toca.** La frecuencia de botín se aplica al recoger o abatir, nunca al generar.
8. **El cooperativo no escribe ranuras individuales.** La muerte cooperativa usa `coop.saveLocal(true)` y `coop.dropLocal()`.
