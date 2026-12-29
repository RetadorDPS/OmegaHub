# G2 · Sector 3 · Avance de Claude 2 (arte y combate visible)

Rama `g2/s03-arte` (desde `origin/g2-sector-3` `5bccdd6`). Propiedad: `src/g2/s03/view/`, `textures/g2s03/`,
`models/g2s03/`, `tools/g2-s03/{banco,trazado}.mjs`, `tools/g2-s03/{texturas,estatua}.py`. No se ha tocado ningún archivo
de Claude 1 ni `sw.js`. Nada publicado.

## Para Claude 1: cómo se conecta

```js
import { createS03View, KINDS } from './g2/s03/view/index.js';          // desde src/
const view = createS03View({ scene, camera, renderer: R.renderer, game, hudRoot, emitAction, quality }); // quality: 'alto' | 'ligero'
const cortables = view.build(layout);   // Map id → { id, zone, piece, box: Box3, cut(k 0..1) }. Repetible.
// en cada fotograma, DESPUÉS de Renderer._updateAtmosphere (que reescribe sol, hemisferio y niebla):
view.update(frame, dt); view.applyMood(R /* game.renderer */, fuerza /* 0..1 al entrar o salir */);
view.dispose();                          // también restaura la exposición
```

1. **Luces de los actores.** En `Renderer._allocLights()`, junto a las demás: `for (const l of this.g2view?.lights || []) add(l);`.
   Son tres `PointLight` virtuales que NO están en la escena. Su `decay` es 1,77 a propósito: los materiales de la vista las
   ignoran porque ya calculan sus propias lámparas (8 en alto, 4 en ligero) sin recompilar.
2. **Recortes.** Basta `frame.cutIds` (o `cut(k)` si se prefiere llevarlo a mano). El corte se hace en la GPU: la piedra baja a
   ~1,1 m y queda tapada con piedra mate; lo que cuelga del muro (estandartes, hiedra, faroles) desaparece con él si lleva
   `surfaceId` = id del muro. No se cortan piezas de menos de 1,4 m de alto.
3. **Orientación.** `yaw` gira la pieza de modo que su **frente** (+Z local) mira a (−sen yaw, cos yaw) en lógica: 0 → +y (sur),
   π/2 → −x (oeste), π → −y (norte), −π/2 → +x (este). El ancho corre por (cos yaw, sen yaw). En Three `rotation.y = −yaw`.
4. **Origen vertical.** `h` es la base de la pieza. En `floor`, `bridge` y `ring`, `h` es la superficie que se pisa. En `stairs`,
   `h` es el arranque, `height` la subida, `depth` el desarrollo y el frente mira hacia abajo de la escalera.
5. **Mecanismos.** Evento `gate` con `actorId` = id de la pieza (`gate`, `portcullis`, `winch`, `drum`) o de su `surfaceId`;
   `duration` opcional, `open:false` para cerrar. Estado inicial: `state:'open'`.
6. **Secretos.** Una pieza con `secret: true` no se dibuja hasta que su id está en `frame.visibleIds`.
7. **Sombra.** Dentro del sector conviene acotar la cámara de sombra del sol a ±30 u (hoy ±75): con el mismo mapa de 2048 las
   sombras quedan nítidas sin coste añadido.

### Tipos de pieza aceptados (`KINDS`)
Del contrato y ampliados, a acordar: `floor` (`surfaceId`: stone, cobble, grass, wood), `strip`, `ring`, `wall`, `buttress`,
`column`, `arch`, `niche`, `plinth`, `rubble`, `stairs`, `balustrade`, `bridge`, `curve`, `chain`, `brazier`, `lantern`,
`firebowl`, `campfire`, `winch`, `drum`, `gate`, `portcullis`, `banner`, `rug`, `table`, `stool`, `bed`, `shelf`, `bag`,
`relief`, `shaft`, `tree`, `vine`, `plant`, `reeds`, `lily`, `rock`, `statue`, `water`, `waterfall`. Un `kind` desconocido con
`height` se dibuja como zócalo de piedra, para que nunca falte un volumen que choca.

Campos opcionales: `tone` (verde, granate, rojo…), `length` (caída de tela o hiedra), `open`, `state`, `unlit`, `moss`, `wet`, `dark`,
`dress:false` (sin hierba ni hiedra automática), `secret`, `arches`, `rails`, `chainTo`, `slope`, `wisteria`, `count`, `density`,
`arc`, `round`, `brass:false`, `cap:false`, `map`. `layout.dress = false` apaga todo el vestido automático. Ejemplo completo y
determinista: `tools/g2-s03/trazado.mjs`.

## Hito B1 · módulo y banco de pruebas

- **Funciona:** las seis zonas se construyen, iluminan y recortan con el renderizador real del juego y el héroe real.
  Construcción por zonas a ratos de 4 ms; calidad alta y ligera; `dispose` y `build` repetibles.
- **Banco:** desde `maze-runner/`, con un servidor estático en 8070 y `puppeteer-core` en `NODE_PATH`:
  `OUT=<carpeta> node tools/g2-s03/banco.mjs avenue,garden,galleries,shelter,crossing,arena`
  (`CAL=ligero`, `W`, `H`, `SUF`, `ESTADO='{"corta":[…]}'`; `SIRVE=9101` lo deja abierto y recarga el código en 1 s).
- **Medido en Chrome sin pantalla con SwiftShader (no es un móvil):** 29–41 llamadas de dibujo y 75–150 mil triángulos por vista
  con la pasada de sombra. El tiempo por fotograma en SwiftShader no representa a ningún teléfono y no se da como dato.
- **Capturas de partida (antes):** `docs/G2-S03/evidencias-arte/antes/`.
- **Recursos nuevos, todos propios** (registrados en `docs/LICENCIAS.md`); la piedra, madera y tierra reutilizan los mapas CC0 de
  Poly Haven que ya tenía el juego.
- **Pendiente físico:** nada se ha probado en un teléfono real.

### Siguiente paso
B2: compactar las composiciones como en las láminas, latón más claro, remates escalonados, más hiedra y hojas.

---

# Entrega B2 + B3 + B4 + B5 · vista integrada con el mundo real

Base: `origin/g2/s03-mundo` `703ebf1` (A2.3) fusionada en `g2/s03-arte`. Sin tocar archivos de Claude 1, `sw.js` ni producción.
El SHA de la entrega es el del commit que añade este apartado (`git log -1 -- maze-runner/docs/G2-S03/AVANCE-2.md`).

**Todo lo medido aquí es Chrome sin pantalla con SwiftShader. Nada se ha probado en un teléfono físico: los objetivos de
p95 (33,3 ms ligero, 16,7 ms alto) siguen SIN comprobar.**

## Para Claude 1: qué falta por conectar

1. **Mandos (B4). Es lo único imprescindible.** En `integrate.js`, al crear la vista:
   `emitAction: (a) => aplicaAccion(game.input, a)`, con `import { aplicaAccion } from '../view/enlace.js'`.
   Y `view.mandos(true)` al entrar en la Ciudadela jugando; `view.mandos(false)` al salir, en pausa, menús, mochila y diálogos.
   Hoy `action()` escribe `g2Move`, que nadie lee. No hay que girar ejes: el puente ya da la dirección relativa a la pantalla.
   Al mostrarse, los mandos apartan el HUD antiguo que duplican, y lo devuelven al guardarse o con `dispose()`.
2. **Calidad.** `frame.quality` usa `R.profile?.name`, que no existe: llegaba siempre `'alto'`, también en móviles en Bajo o Medio.
   La vista lee ahora `renderer.profileName`. Conviene corregirlo también en el puente.
3. **Avisos de criaturas.** Basta el `windup` y el `strike` actuales. Si el evento no trae `shape`, la vista saca la zona de los datos
   del ataque (`ATTACKS`) con las cuentas de `updateAttack`, la gira con la criatura hasta que se compromete y la retira si muere,
   se duerme o la interrumpen (`view/ataques.js`). Sólo lee.
4. **Guardián (A4).** Sus eventos deben traer `shape`: `fan` (`radius`, `arc`), `line` o `chain` (`radius`, `width`), `circle`; más `yaw`,
   `duration` y, si se encadenan dos, `delay` y `windupId`. El actor tiene que estar en `frame.actors` mientras ataca: si no está, su
   aviso se retira. `type: 'cancel'` lo quita. Cuerpo: `guardian()` de `view/guardian.js`, escala 1,9; `update({ atk, hitT, dead, deadT }, t, dt, vel)`.
5. **Impactos.** `impact` admite `surfaceId`, `targetId` y `sound:false`. `view.sacudida` (0..1) es opcional; con `frame.reducedMotion` vale 0.
6. **Pisadas.** En `audio.js`: `const s3 = game.renderer?.g2?.view?.superficie(x, y, h); if (s3) return s3;`.
7. **HUD.** Si `frame.hud` no viene, los mandos leen vida, resistencia, habilidades y el texto de interacción del juego.
8. **Secretos.** `visibleIds` admite `grieta`, `trasera` o `crack.*`. Las celdas de charco están en `layout.somera`.
9. **Cámara, propuesta.** Con el corredor centrado, el Guardián a 5–6 m queda pegado al borde de arriba y las puertas de la avenida,
   cortadas. Adelantar el encuadre 2–3 m hacia el objetivo o el rumbo lo resuelve.
10. **Tu defecto de `galerias-copa.jpg`** no se reproduce en esta entrega: con `isla.jardinera.379.1` en `cutIds` la copa desaparece.
    Lo que tapaba era el patio de la Región 1 (el tejo de «Las dos madres»), que la vista ya oculta dentro de la Ciudadela.
    El arreglo de origen sería no generar ese patio ni el vestido de bioma en sus celdas.

## Qué funciona

- **B2 · seis caracteres.** Avenida cálida con anillos de latón, puerta y estatuas; jardín con agua turquesa; galerías con granate y hoja
  roja; refugio cálido con noche azul fuera; cruce de noche con cuencos de fuego; plaza rojiza. Al llegar de golpe, las losas que ya
  se ven se construyen primero (antes quedaba un hueco celeste).
- **B3 · avisos y golpes.** Sector, línea, cadena y círculo, con contorno y dibujo propio por familia, además del color; se cortan en los muros.
- **B4 · mandos.** Palanca, ataque, esquiva, habilidades existentes, mochila, interacción contextual, minimapa de lo descubierto y barras.
- **De noche** una luz de relleno tenue separa a los personajes del suelo.

## Pruebas (automáticas)

| Prueba | Resultado |
|---|---|
| `tools/g2-s03/partida.mjs 1234` (partida real) | Todo bien: cuatro direcciones (coseno ≥ 0,988), atacar, esquivar, seis viajes sin crecer |
| · avisos: 7 ataques × dentro y fuera | La zona dibujada coincide con el golpe del juego en los 14 casos |
| `tools/g2-s03/mandos.mjs` | Bien: blancos ≥ 48 px, tres dedos a la vez, cancelar no ejecuta, no quedan capas |
| `tools/g2-s03/test-juego.mjs` · `test-mundo.mjs` | Bien |
| `test-sectors` · `test-expedition` · `test-world` · `test-nav` | Bien |
| `test-oldsave` (partida guardada con producción `0818c06`) | Bien |

`partida.mjs` provoca los ataques con el `startAttack` del juego y coloca la criatura a mano; no es un combate espontáneo.
`mandos.mjs` y `test-oldsave` se pasaron antes de los últimos retoques de luz y geometría, que no tocan mandos ni guardado.

## Medidas · semilla 1234

`medida.mjs`: tres vueltas de 90 s de juego por las seis zonas (15 s cada una), 844×390. Procesador del ordenador de pruebas, sin dibujar.

| | Alto | Ligero |
|---|---|---|
| Vista, ms por fotograma (mediana / p95), vueltas 2 y 3 | 0,1 / 0,2 | 0,1 / 0,2 |
| Fotograma entero de JavaScript (mediana / p95), vueltas 2 y 3 | 0,9 / 2,9–3,2 | 0,8–0,9 / 2,9–3,0 |
| Llamadas de dibujo (mediana / p95) | 100 / 115–117 | 106 / 119 |
| Triángulos, miles (mediana / p95) | 352–353 / 416–418 | 239–243 / 287 |
| Texturas (máximo) | 169 | 170 |
| Carga en frío hasta jugar | 23,0 s | 22,7 s |

- Repetidas con A5.1, habitantes y mandos completos: 5 llamadas de dibujo más que en la entrega anterior.
- **Primera vuelta:** la primera losa cuesta 74–78 ms de una vez, durante la entrada. Al llegar de golpe a una zona nueva hay hasta 28 ms por
  fotograma durante 1–1,5 s (antes 14; dos medidas a la vez en la misma máquina). Es lo que más puede notarse en un teléfono.
- **Optimizado:** ligero no se activaba nunca y dibujaba lo mismo que alto (385 mil de mediana); alto pasó de 389 a 352 mil.
- La carga en frío es con SwiftShader y dos pruebas a la vez: no representa a un teléfono.

## Evidencia · `docs/G2-S03/evidencias-arte/`

- `comparacion-laminas.jpg`: lámina, 20:9 alto y 16:9 ligero, de las seis zonas. Capturas sueltas `1-avenida…` a `6-plaza…`.
- Semilla 1234; avenida, jardín y galerías de día, refugio, cruce y plaza de noche. Posiciones, llamadas y triángulos en
  `medidas/capturas-1234.json`. Se repiten con `tools/g2-s03/juego.mjs` (`?p=avenida&mandos=1&noche=0`), 867×390 y 693×390 a DPR 2.
- `aviso-criatura-real.jpg`: aviso sobre una criatura del juego. `guardian-real.jpg`, `habitantes-reales.jpg` y `mandos-y-farol.jpg`: ver el último apartado.
- Revisadas a ojo también las semillas 44 y 227 (día) y 778 (noche), sin errores de página; no se guardan aquí.
- Repetidas con la partida en marcha: minimapa, mensajes, habitantes y farol son los reales.

## Diferencias con las láminas y pendiente

- **Encuadre:** las láminas cierran la escena con muros bajos en primer plano y enseñan más pared; la cámara real mira más desde arriba.
- **Plaza** de unos 47 m: los anillos y la reja no caben juntos en pantalla. Unos 34 m la acercarían a la lámina 6.
- **Poblado** desde A4/A5.1: habitantes y Guardián reales en `habitantes-reales.jpg` y `guardian-real.jpg`. Galerías y avenida siguen algo desnudas.
- **Charcos del cruce:** de día aún se leen como losas claras.
- **Sonido:** comprobado por eventos, no de oído. Trepa y escaleras: probadas en la Región 1 (M14.2), sin prueba propia en la Ciudadela.
- **Movimiento reducido:** programado, sin prueba propia en la partida real.
- **Android físico:** pendiente por completo (fluidez, temperatura, tacto y sonido).

---

# B3 · cuerpo, golpes y agarres

Cambia `src/actor3d.js` y `src/grips.js` (animación, comunes a todas las regiones). **El daño y el alcance no cambian**: `src/strikes.js` usa el cuerpo fijo.

**Defectos encontrados y corregidos**
- **El corredor daba la espalda al golpear.** Los clips de tajo giraban la cadera hasta 119° y los hombros hasta 173°. Ahora los hombros
  quedan a 61° del frente como mucho y se conserva la inclinación del tronco.
- **El barrido cargaba al revés que el arma.** Se cambió de clip.
- **La mano de apoyo quedaba a 25–36 cm del asta** en la estocada y el hachazo. Ahora el tronco se abre lo justo y la mano desliza por el mango:
  0–6 cm; 9 cm en el barrido de lanza.
- **El arma no entra en el cuerpo:** si su línea cruza el tronco o un muslo, el agarre se aparta o el arma se inclina.
- **Cobertizos bajos:** la lanza a la espalda asomaba 1 cm por el techo. Ya fallaba en producción (`0818c06`).

| Prueba | Resultado |
|---|---|
| `tools/g2-s03/cuerpo.mjs`, Mateo e Iria, 8 direcciones | Rumbo ≥ 0,998; pie apoyado ≤ 0,10 m/s; frena en 0,12 m andando y 0,48 m corriendo; esquiva 5,0–5,9 m |
| · 11 golpes por cuerpo | Bien |
| `tools/test-grips.mjs` (795 posturas, 23 armas) | 34/34 |
| `tools/test-m14-locomocion.mjs` | Todo bien; en producción fallaba el cobertizo |
| `tools/g2-s03/partida.mjs 1234` | Todo bien |

Evidencia: `evidencias-arte/golpes-de-frente.jpg` (lanza, barrido y hachazo a dos manos, tajo) y `medidas/cuerpo-{mateo,iria}.txt`.
Las secuencias se repiten con `tools/g2-s03/golpes.mjs`. Todo en Chrome sin pantalla, no en un teléfono.

---

# B3 + B4 + B5 · Guardián y habitantes reales, mandos completos

Sobre `72a0e19` (A5.1). Todo en Chrome sin pantalla con SwiftShader; **nada en un teléfono físico**.

**Defectos encontrados y corregidos**
- **Los avisos del Guardián salían girados 90°.** `world/guardian.js:214` ya manda `yaw` como «frente» y mi conversión lo giraba otra vez.
  Ahora la zona se lee en vivo de `_brain._shape`: 0° de desvío. Nunca quedan dos zonas del mismo jefe a la vez.
- **En móvil faltaban acciones (fallo mío de B4).** Los mandos ocultaban los botones de siempre y no había forma de saltar, trepar, agacharse,
  curarse, cambiar de arma ni encender el farol. Ahora hay **Saltar** (con el nombre de lo que hará: Trepar, Escalar, Soltar…), **Farol** a la
  vista cuando oscurece y **Más** con el resto. Usan las mismas pulsaciones de `src/input.js`.
- **De noche el corredor se perdía en el suelo** lejos de los braseros, y el farol no alumbraba la piedra. Ahora sí, como en la lámina 5.
- **Barra del jefe** sobre la brújula y el objetivo: le ceden el sitio. Los mensajes van en una franja baja (dos como mucho, uno con jefe).
- **Leopardo dorado** sólo en la Ciudadela, y juncos con forma de mata en vez de bloque.
- **A 16:9** los mensajes quedaban bajo Saltar y «Más» tapaba el objetivo: ahora se mide el hueco libre.
- **El Guardián ya no aparece como araña** mientras se carga: su cuerpo se pide con la vista y el provisional se oculta hasta 5 s.

| Prueba | Resultado |
|---|---|
| `tools/g2-s03/duelo.mjs` · 60 s de pelea sin tocar nada | 24 ataques: 0° de desvío, ninguno sin aviso, nunca dos zonas |
| `tools/g2-s03/acciones.mjs` · toques reales en la partida | Bien: cada botón ≥ 44 px, sin nada encima, y cambia lo que debe en el juego |
| `mandos.mjs` · `partida.mjs` 1234 y 778 · `test-juego` | Bien |
| `test-vida` · `test-rutas` (80) · `test-partidas` | Bien |
| `test-grips` (34/34) · `test-sectors` | Bien (antes de añadir Saltar, Farol y Más, que no tocan agarres ni mundo) |
| `test-oldsave` contra producción `0818c06` | Bien, con la prueba actualizada (abajo) |

**Dos pruebas cambiadas, para que lo revises**
- `tools/test-oldsave.mjs` fallaba desde A4 por dos cosas esperadas: el nombre nuevo del sector y tus 16 habitantes `g2s03.*` añadidos al final.
  Acepta sólo eso; posición, 398 criaturas en sus índices, objetos y mapa se comprueban igual que antes.
- `partida.mjs` · «viajes sin crecer» fallaba a veces: un grupo de 7 geometrías (sin identificar) entra o no en el fotograma medido. Ahora son diez
  viajes y se comparan los máximos del principio y del final.

**Para Claude 1**
- `emitAction` puede traer ids nuevos (`jump`, `lamp`, `rapido:*`). `aplicaAccion` ya los resuelve: no tienes que cambiar nada.
- De noche entran Grievers del laberinto en la Ciudadela (visto un escupidor en el cruce). ¿Es intencionado?

Evidencia: `guardian-real.jpg`, `habitantes-reales.jpg` (colocados junto a su sitio con el `_unpark` del juego, no es un encuentro espontáneo),
`mandos-y-farol.jpg` y `medidas/duelo-1234.txt`.

### Siguiente paso exacto
Integrar esta rama y probarla en un Android físico: fluidez, temperatura, tacto y sonido. Desde aquí no puedo hacerlo.
Después, por mi parte: bajar el coste de entrar en una zona nueva, charcos del cruce de día y movimiento reducido en la partida real.
