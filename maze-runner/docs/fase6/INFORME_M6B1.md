# Informe de la Misión 6B, parte 1 (escuadras, interfaz, criaturas y contenido)

Rama: `claude/funny-edison-k3a4i4`. Se publicó en dos entregas, en el orden que pidió el propietario.

**Cómo se ha verificado:**
- pruebas automáticas en Node;
- navegador sin interfaz (Chrome con SwiftShader);
- de dos a cuatro clientes independientes en el cooperativo.

**Nada se ha probado en un móvil físico.**

## Publicación 1: compañeros, mapa, cámara y controles

Commit `5e04a14`, despliegue `dpl_7PDgv1qZ4fD8ZnhwLmwFtkpWLtrA`, sw `f6m6b1`. El APK se generó bien (run 48644946322).

- **Escuadras en la partida normal:**
  - plantel, equipos, órdenes, autonomía y simulación por distancia;
  - informes, mapa y guardado propio.
  - `test-crew` 23/23 y `test-squad` 26/26.
- **Mapa a pantalla completa:**
  - herramientas para ajustar, ver regiones y ver escuadras;
  - gestos aislados del juego.
- **Controles táctiles:**
  - iconos SVG, tres filas, menú «más» y botones según el contexto;
  - arco con tensado bloqueado;
  - sensibilidades en el editor.
  - `test-controls6b` 17/17, `test-bowpad` 7/7 y `test-m42-ui` 37/37.

Auditoría inicial: `docs/fase6/AUDITORIA_M6B1.md`.

## Publicación 2: criaturas y contenido (bloque III, §17–32)

Commit `414fde1`, despliegue `dpl_3Dg22o7XRW28wGRj4i6beNNYnkDL` (READY), sw `f6m6b2` (comprobado en producción). El APK se generó bien (run 48662608360).

El detalle y las cifras por semilla están en `docs/fase6/AUDITORIA_CONTENIDO_M6B1.md`.

| Pedido | Hecho |
|---|---|
| **Auditoría del contenido** | `AUDITORIA_CONTENIDO_M6B1.md`: estado previo y estado nuevo. |
| **15–25 especies distintas, siluetas propias, por bioma** | **20**: 15 nuevas con esqueleto procedural propio (7 planos) y las 5 de antes. Cada bioma tiene de 6 a 7 especies propias, y aparecen las 15 en cada semilla probada. |
| **Encuentros naturales** | Hay 7 tipos: manada, guarida, pasto, carroña, cofre vigilado, emboscada y durmiente. Salen de 66 a 74 por semilla. |
| **Densidad** | De 3 a 6 encuentros por sector según peligro y tamaño. Hay de 5 a 18 criaturas de especie por sector, y como mucho 16 plazas activas a la vez. |
| **Manadas** | Tienen jefe (el de más vida, y otro si cae), alarma común, rodeo en puestos distintos, retirada al perder a la mitad y reagrupamiento a los 30 s. |
| **10 comportamientos** | Errante, territorial, depredador, presa, carroñero, guardián, emboscador, cazador en manada, nocturno y solitario. Se prueban uno a uno en `test-species`. |
| **Día y noche: conducta, no solo cifras** | Las 15 especies cambian de actividad, comportamiento, ocultación o ataque. Ejemplos: el lobo descansa / caza; el centinela es estatua / camina; el caimán toma el sol / acecha sumergido; el reptador está enterrado / caza; el bejín está cerrado / se abre y brilla. |
| **Guaridas con señales de peligro** | Hay de 10 a 14 por semilla. Antes de entrar se ven la mancha, los huesos, el cráneo, los arañazos hacia la boca, una pieza propia de cada tipo y un cráneo en una estaca en las de depredador. Para registrar una, no puede haber cerca un dueño despierto. |
| **Callejones con contenido** | Antes, el 25–30 %. Ahora, el **83–89 %**, con alijos, guaridas y durmientes. |
| **Botín por especie, región, nivel y dificultad** | Cada especie tiene sus materiales (cuero, aguijón, hierro, circuito), comida, medicinas y chatarra. El equipo sale de la fuente `beast`, con un nivel que depende del peligro y del nivel del jugador. La dificultad entra en `lootRoll`, `coinGain` y `rollLoot`. |
| **Equipo básico en los primeros ocho sectores** | Tope «raro» y peso `0,35^i`. En 300 tiradas: 221 comunes, 67 poco comunes, 12 raras y ninguna superior. |
| **Calidad visual** | Banco `tools/bestiario.html` (poses: andar, dormir, comer, aviso, ataque, piedra; también de noche). Capturas dentro del juego con `tools/shots-fauna.mjs`. |
| **Población eficiente** | La capa de población tarda de 12 a 75 ms al crear el mundo. El tick de fauna dura 0,1 ms. Las geometrías se comparten y se funden por articulación. Las guaridas se construyen a menos de 70 u y se liberan a más de 95 u. |
| **Métricas** | `fauna.report()`: activas y dormidas, por actividad, encuentros vistos de día y de noche, manadas, muertes por especie y tiempo por tick. Además, bestiario en la partida. |

### Errores encontrados y corregidos en esta entrega (también los antiguos)

1. **El cooperativo no arrancaba.** Con 221 criaturas, el estado inicial pasaba del tope de 6000 bytes por mensaje y se descartaba en silencio; el invitado se quedaba en la sala de espera.
   - Ahora el estado inicial va troceado (mensajes `wi`) y el invitado lo guarda hasta tener el mundo listo.
   - El mundo ya no reenvía las criaturas dormidas ni las aparcadas, y se trocea en grupos de 60.
   - `test-coop` comprueba ahora que no se descarta ningún mensaje.
2. **Cinemática del menú (fallo antiguo e intermitente, 1 de cada ~24 rodajes).** Con algunos ángulos aleatorios, la cámara rozaba chozas, el Acantilado o el parkour, porque la validación solo miraba la rejilla. Ahora también mide la distancia a las mallas de colisión.
3. **Tope de criaturas activas.** Una criatura dormida o de piedra se activaba con media plaza y al despertar ocupaba una entera, con lo que se pasaba del tope. Ahora se aparcan las más lejanas que no cazan.
4. **Especies:**
   - la estatua no despertaba al golpearla;
   - el territorial volvía a perseguirte fuera de su territorio;
   - el bejín y el reptador solo cambiaban cifras entre el día y la noche;
   - murciélago y reptador faltaban en algunas semillas;
   - varias animaciones tenían el signo invertido;
   - guardia y escarabajo se veían negros.

### Compatibilidad

- **Región 1:** idéntica en 8 semillas (`test-sectors`). Ninguna especie aparece en los sectores 0–8. La población usa su propio azar y es la última capa del mundo.
- **Partidas guardadas** (`test-oldsave` contra E2 `2920694`, M3 `a1e56f0` y M4 `95cfc79`):
  - cargan bien;
  - las 87 criaturas de antes conservan sus índices;
  - las especies se añaden al final;
  - los campos nuevos (`lairs`, `stash`, `enc`, `best`) son opcionales.
- **Cooperativo:**
  - los ataques nuevos van al final de `ATK_KINDS`;
  - la postura viaja en bits que antes no se usaban;
  - las 3 ranuras individuales siguen intactas (`test-coop-slots` 7/7 y `test-coop`).

## Verificación final (después de todos los arreglos)

| Prueba | Resultado |
|---|---|
| `test-species` (nueva) | 41/41 |
| `test-coop` | 26/26, 0 mensajes descartados, 221 criaturas |
| `test-oldsave` E2 · M3 · M4 | OK · OK · OK |
| `test-sectors`, `test-world`, `test-nav`, `test-xnav` | OK (`test-xnav` adaptada: patrulla y caza con las criaturas que cazan; tope ponderado de 16) |
| `test-biomes` | Todo correcto. La prueba de fugas descuenta la caché permanente de plantillas de especie (`beastCache()`). |
| `test-cine` | 5 de 5 ejecuciones (30 rodajes) |
| `test-expansion`, `test-ai`, `test-perf`, `test-stream`, `test-occlusion` | OK |
| `test-camara` | TODO CORRECTO en la regresión |
| Resto de la regresión (37 pruebas) | En verde |
| `test-singlefile` | OK (32,9 MB, 129 módulos, 217 criaturas en partida, 0 errores) |

### Lo que no se ha podido comprobar

- Rendimiento en un móvil real. En SwiftShader, el fotograma más lento de un ciclo completo fue de 32 ms, lo que no es representativo.
- Partidas largas reales con personas: solo hay simulación automática.

## Siguiente

**La parte 2:** botín avanzado, equipamiento, primer gran guardián, fabricación, herrería y preparación del online. Está guardada en `docs/continuidad/misiones/M06_B2_botin_equipamiento_guardianes.md`.
