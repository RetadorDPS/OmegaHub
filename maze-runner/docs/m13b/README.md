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
