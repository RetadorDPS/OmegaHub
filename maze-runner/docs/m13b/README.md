# Misión M13-B · Actualización visual, equipamiento, animaciones, criaturas e inventario 3D

Rama `ccr-7cc92560-h40v46` (propia de esta sesión, independiente de la del otro desarrollador). **Sólo Preview.
Producción sigue en `40c1c2c` hasta que el propietario lo autorice.** Presupuesto 0 €: ningún crédito de Tripo,
ningún servicio de pago. Todas las pruebas de este documento son automáticas en Chrome sin pantalla con
SwiftShader (GPU por software) salvo que se diga otra cosa: **nada se ha medido en un móvil físico**.

Entregas: B.1 personajes y arquitectura · B.2 armas · B.3 armaduras · B.4 inventario 3D y miniaturas ·
B.5 comparación, prueba e inspección · B.6 criaturas y animaciones · B.7 efectos y eventos sonoros ·
B.8 lesiones y supervivencia · B.9 optimización, pruebas y revisión.

## B.1 · Personajes y arquitectura de equipamiento

### Qué había (auditoría)
- Capa de vida de los humanos (`src/actorlife.js`, intervención C0): respiración según el esfuerzo y mirada de
  cuello y cabeza hacia la amenaza, la cámara o quien habla.
- Cuello y cabeza de Mateo, Iria y Marea a plomo con el pecho (M13, `src/tripo01.js` `cuelloAPlomo`).
- Encajes de las manos medidos con los huesos (`src/grips.js`), vainas y espalda por familia
  (`src/data/grips.js` `stow`), salida por fuera de la mochila (M13), farol de cintura (`src/designs/lantern.js`).

### Qué cambia
| Problema | Causa medida | Arreglo |
|---|---|---|
| Mirada baja o «triste» en partida | La mirada del protagonista seguía el cabeceo de la cámara: al inclinarla hacia abajo, la cabeza bajaba hasta −0,55 rad (31°). | En calma la mirada no baja de −0,16 rad aunque la cámara mire al suelo. Medido: con la cámara a −0,6 rad, la cabeza se queda en −0,067 (mínimo). |
| Personaje quieto como un maniquí | Sin nada que mirar, la cabeza no se movía. | Microgestos (dos senos lentos desfasados, ±2°) y vistazos al entorno cada 4–9 s cuando no hay amenaza (parado o andando). Barbilla +2,3° en calma: porte seguro. |
| Cansancio sin postura | La fatiga sólo aceleraba la respiración. | Agotado: la cabeza baja hasta 0,2 rad y los hombros se vencen hacia delante (medido: −0,14 con la resistencia a 0). |
| Golpe sin reacción de la cabeza | El golpe ponía el clip de impacto, pero la mirada seguía igual. | La cabeza se aparta del lado del impacto (`p.hitDir`, `p.hitT`): con un golpe por la derecha, −0,09 rad y vuelta suave. |

**Parpadeo y ojos: no viable con estas mallas.** Los cuerpos de Tripo traen los ojos y los párpados pintados en
la textura, sin geometría de párpado ni globo ocular: un parpadeo exigiría esculpir párpados nuevos y pintarlos.
No se ha fingido con sombras ni con distancia de cámara. La dirección de la mirada se consigue con cuello y cabeza.

### Puntos de sujeción (`src/anclajes.js`)
Registro único por nombre de los anclajes que ya existen. No crea anclajes nuevos.
`puntosDeSujecion(grupo)`, `posicionDe(grupo, nombre)` y `resumenSujeciones(grupo)`.

| Nombre | Dónde | Lo monta |
|---|---|---|
| `mano_der`, `mano_izq` | encajes de la mano (palma medida) | `src/grips.js` buildSocket |
| `arma_machete`, `arma_spear`, `arma_bow` | vaina o espalda de cada tipo, fuera de la mochila si se lleva | `src/grips.js` buildStow, `src/actor3d.js` |
| `escudo_brazo`, `escudo_espalda` | antebrazo izquierdo / espalda | `src/actor3d.js` |
| `mochila` | `spine_01` (procedural o Tripo 02) | `src/actor3d.js`, `src/tripo02props.js` |
| `carcaj` | cadera | `src/actor3d.js` |
| `farol` | cinturón (Mateo/Iria) o cadera (explorador) | `src/designs/lantern.js`, `src/tripo01.js` |
| `cabeza`, `cadera`, `pecho` | huesos de referencia | esqueleto del actor |

Prueba (partida de ensayo, Mateo): todos los puntos salen con su hueso. La hoja está en la vaina (`pelvis`), el
escudo en el brazo y el farol en la cadera.

## B.2 · Las 14 armas y escudos de Tripo 02 en el juego

Todas parten de copias derivadas: `tools/m13b/armas.mjs` lee `models/tripo02/<archivo>.glb` (no lo modifica) y
escribe `models/tripo02/juego/<archivo>.glb` (~3 600 triángulos, mapas de 512 px) y `<archivo>-m.glb` (~2 000,
256 px, perfil gráfico bajo). Mide cada pieza con un perfil de 48 franjas a lo largo del eje largo (guarda,
empuñadura, cabeza, puntas de la cuerda, cara del escudo). Guarda las medidas en `tools/m13b/datos/armas.json`.

| Arma | id | Familia | Largo | Hueco | Medido |
|---|---|---|---|---|---|
| espada-acero | `espada_acero` | espada larga | 1,05 m | hoja | guarda 0,69 · puño a 0,83 de alto |
| espada-clara | `espada_clara` | espada larga | 1,10 m | hoja | guarda 0,67 |
| espada-marfil | `espada_marfil` | espada pesada (2 manos) | 1,30 m | hoja | guarda 0,76 |
| hacha-doble | `hacha_gemela` | hacha de guerra | 1,12 m | hoja | puño al 16 % desde abajo |
| hacha-lava | `hacha_lava` | hacha de guerra | 1,05 m | hoja | idem |
| hacha-ornada | `hacha_ornada` | hacha de guerra | 1,15 m | hoja | idem |
| baston | `baston_vigia` | bastón | 1,75 m | hoja | puño al 42 % |
| lanza-hueso / ornada / roja | `lanza_*` | lanza | 2,35 m | lanza | punta −1,75 · regatón +0,60 |
| arco-de-marfil | `arco_marfil` | arco | 1,45 m | arco | cuerda en reposo a 0,32 m del puño |
| arco-oscuro | `arco_oscuro` | arco pesado | 1,45 m | arco | cuerda a 0,34 m |
| escudo-facetado | `escudo_facetado` | escudo | 0,78 m | escudo | cara en XY, frente +Z |
| escudo-punta | `escudo_punta` | escudo | 0,95 m | escudo | idem |

**Cómo entran.** En `src/arsenal11.js`, `ARMAS_TRIPO02` define cada una: ficha del catálogo con las
estadísticas en la escala de su familia y nivel, agarre por arma (`WEAPON_GRIPS`: largo, equilibrio, segunda
mano; el mandoble usa las posturas de los mandobles) y modelo (`registrarArma`). Llevan `reward: 'tripo'`: no
salen en el botín al azar ni en las tiendas normales hasta que el propietario decida dónde aparecen. Se pueden
probar en la partida de ensayo (armería de pruebas, una a una) y en la tienda de desarrollo.

**Enganches nuevos.**
- `EXTERNOS.spear` y `EXTERNOS.bow` (`src/externos.js`), que rellena `elite/equipo.js`.
- En `makeWeapon` (`src/weaponmodels.js`), la lanza GLB sustituye a la procedural mientras exista. El arco GLB
  lleva cuerda y flexión: `flexGLB` dobla las palas con un morph calculado una vez por geometría (el GLB va
  cuantizado: el desplazamiento se pasa del espacio del arco al de cada malla). La cuerda sale de las puntas
  medidas y va a la mano que tensa.
- Cuando termina de cargar un modelo, el renderizador vuelve a montar también el arco y la lanza, no sólo la
  hoja y el escudo.

**Error antiguo arreglado.** `bowStats` (`src/combat.js`) sólo conocía los arcos de `BOWS` y los que
llevan `bowBase`. Cualquier otro arco del catálogo disparaba con las estadísticas por defecto. Ahora usa su
ficha. Medido: Arco de Marfil, tensado de 0,8 s; Arco Oscuro, 1,0 s.

**Comprobado (partida de ensayo, Chrome sin GPU, SwiftShader).** No se ha probado en un móvil físico.
- Las 14 en la mano de Mateo, en reposo y en guardia (`cap/b2-reposo.jpg`, `cap/b2-guardia.jpg`): hojas y
  hachas en la mano derecha con la cabeza hacia delante; bastón y lanzas con la punta arriba; escudos en el
  antebrazo con la cara hacia fuera.
- Arcos: tensado hasta 1,0. Las palas se doblan (la punta de arriba pasa de 0,714 / 0,322 a 0,681 / 0,399).
  Cada uno disparó su flecha: 30 → 29 → 28 (`cap/b2-arco-tensado.jpg`).
- Golpes reales con pulsación de ATACAR: espada → `slashR`; hacha, bastón y mandoble → `sweep`; lanza →
  `thrust`.
- Regresión: `test-sectors` (8 semillas, Región 1 idéntica), `test-mobile` (0 errores JS) y `test-combate`
  correctos.

**Pendiente de B.2.**
- Revisar a 360° la cara del escudo facetado en el laboratorio de modelos (B.L). En guardia se ve la cara
  que el perfil marcó como frente, pero la pieza es casi simétrica.
- Revisar la convivencia de arco y lanza a la espalda con la mochila de Tripo (B.4/B.9).
