# Misión 11 · Lote C — Armadura del Lobo Áureo

**Estado (16-dic-2026):** conjunto completo de cinco piezas, **modelado a mano en Blender** a partir del diseño del propietario. Se viste en el juego original con el mismo sistema que el Estuario de Codex.

**En producción:** `40c1c2c` · `dpl_2ML714WTcdLXuCNoRCeuHUVg9dbK` · sw `f7c6-m11-4` (verificado por etag: `sw.js`, `elite/equipo.js`, `elite/lobo.glb`). **Vuelta atrás:** `dpl_8vkiHh3HrdtErCxkXmmiLWeMiWgW` (B.1).

![Comparación con la referencia](lobo_comparacion.jpg)

## 1. Origen del diseño y derechos

- **El diseño es del propietario.** Lo generó él mismo en Tripo Studio a partir de una imagen suya: un caballero de acero oscuro y oro, con cuernos, hombreras de lobo y capa azul.
- **Tripo exige suscripción para exportar ese modelo.** Antes de reconstruirlo se comprobaron las vías gratuitas y autorizadas (detalle en el §5). **No se ha extraído nada del visor web ni de los servidores de Tripo:** hacerlo eludiría su restricción de exportación.
- **Única entrada:** el vídeo giratorio que el propietario descargó de Tripo. Se extrajeron 16 fotogramas (4 por segundo) como **referencia visual**, igual que se trabajaría con un dibujo de concepto.
- **La geometría y el color son de cero:** cada pieza la construye `tools/elite/lobo.py` con las primitivas de `art.py` y `forja.py`. No hay texturas de Tripo; el color va en los vértices y los acabados son los de la forja (`elite/equipo.js`, `FORJA`).
- **La marca de agua y el código QR de Tripo** sólo aparecen en los fotogramas de referencia. No se suben al repositorio.

## 2. Piezas

Nivel 5, sin venta, botín de zonas profundas como el resto del equipo élite. Las cinco suman lo mismo que el Estuario (reducción 0,83): mejor acabado, no más ventaja.

| Pieza | Ranura | Reducción | kg | Qué lleva |
|---|---|---|---|---|
| Yelmo del Lobo Áureo | cabeza | 0,16 | 1,8 | Yelmo cerrado con rendija; cresta de oro de la barbilla a la nuca; cheurón con zafiro en la frente; carrilleras; cuernos de media luna. |
| Coraza del Lobo Áureo | torso | 0,36 | 4,0 | Peto con quilla, filigrana de enredadera y cheurón de oro. Espaldar con espina dorada. Cuatro lamas de vientre en cheurón. Gorjal y cuello alzado. Cinturón de cuero con tachones y hebilla en rombo con zafiro. Tabardo azul con tridente de oro. Hombreras de tres capas con filo dorado, púas curvas y una cabeza de lobo en relieve. |
| Guanteletes del Lobo Áureo | manos | 0,08 | 0,9 | Codal con púa; avambrazo acampanado con zafiro; dorso de placas; nudillos de oro; dedos articulados y en punta. |
| Quijotes del Lobo Áureo | piernas | 0,15 | 2,4 | Escarcelas dentadas, quijotes en cuatro lamas, rodilleras en rombo con ala y grebas con quilla de oro. Faldón largo de paño azul, del costado a la espalda, con llamas y rombos de oro en el bajo. |
| Escarpes del Lobo Áureo | pies | 0,08 | 1,2 | Cuatro láminas puntiagudas con filo de oro sobre suela de cuero. |

**Materiales de forja:** `f_steel` (acero bruñido cálido), `f_gold`, `f_cloth` (paño pizarra lavanda), `f_leather` y **`f_zafiro`** (nuevo: gema azul con un leve brillo propio, `FORJA.zafiro`).

## 3. Cómo entra en el juego

- `elite/equipo.js` ya no está atado a un único arnés:
  - **`CONJUNTOS`** describe cada conjunto: archivo GLB, yelmo aparte opcional y piezas.
  - El campo `elite` de cada pieza de `ARMOR` dice **qué archivo la viste**: `'harness'`, `'helm'` o `'lobo'`.
  - Cada personaje tiene **un esqueleto por archivo**, y cada ranura muestra sólo las mallas del conjunto que lleva puesto. Se pueden **mezclar piezas**, por ejemplo la coraza del Lobo con los quijotes del Estuario.
- **El yelmo del Lobo va atado al hueso `Head`** dentro del mismo `lobo.glb`; `slotOf` lleva `Head` a la ranura de cabeza. El Yelmo de Pleamar sigue cargándose aparte (`helm.glb`).
- **Arreglo:** el manto del viajero (`models/viajero07.glb`, `Manto`) asomaba por encima de cualquier coraza élite. Este fallo también afectaba al Estuario. Ahora se oculta con la coraza puesta, en `vestidor().tapar`.
- **Armería de pruebas:** nuevo botón «⚜ Lobo Áureo» (`CONJUNTOS_PRUEBA` en `src/arsenal11.js`). Las cinco piezas están en la mochila de la partida de ensayo (`grantFullArmory`).
- **Partidas guardadas:** el conjunto sólo añade definiciones. Ninguna partida existente cambia (`test-oldsave`).

## 4. Mediciones

| Archivo | Tamaño | Triángulos | Mallas |
|---|---|---|---|
| `elite/lobo.glb` (alto) | 1,48 MB | 59.188 (yelmo incluido) | 91 |
| `elite/lobo-m.glb` (bajo y figurantes) | 0,64 MB | 23.298 | 91 |
| Estuario + Pleamar (alto), como comparación | 2,47 + 0,34 MB | 68.090 + 12.712 | 89 + 1 |
| Estuario + Pleamar (bajo), como comparación | 0,47 + 0,13 MB | 16.296 + 4.384 | 89 + 1 |

- **Al personaje:** el conjunto completo añade 18 mallas con piel (una por ranura y material), igual que el Estuario.
- **Llamadas de dibujo:** 165 en la escena de prueba de noche, dentro del juego.
- **Medido con SwiftShader**, que es render por software. Estas cifras son geometría, no rendimiento: **no se ha probado en un móvil físico.**

## 5. Vías estudiadas para obtener el modelo de Tripo

**Ninguna se ha usado. No se ha contratado nada.**

| Vía | Estado | Por qué no |
|---|---|---|
| Exportar desde Tripo Studio | Exige suscripción para los modelos de las versiones actuales. | Coste. |
| Plan gratuito de Studio | Según las fuentes consultadas, unas 15 exportaciones al mes, sólo de modelos generados con la versión anterior (H2.5). | Habría que **regenerar** el modelo en Studio con H2.5 desde la misma imagen, y saldría distinto. Lo haría el propietario con su cuenta. Las fuentes no coinciden en la licencia del plan gratuito: unas dicen CC BY 4.0 con atribución, otras sólo uso no comercial. Hay que leerla en la página de precios antes de usarlo. |
| API de Tripo | Hubo créditos de prueba al crear la clave. Su estado actual no se ha verificado: desde aquí no se llega a los dominios de Tripo. | Las tareas de la API son independientes de los modelos de Studio: también obligaría a regenerar el modelo. |
| Sacar el GLB del visor web | — | **Eludiría la restricción de exportación. No se hace.** |
| IA libre de imagen a 3D (TripoSR, TRELLIS, Hunyuan3D-2, Stable Fast 3D/SPAR3D, Pixal3D) | Hay modelos con licencias abiertas. Alguna licencia excluye la UE, como la comunitaria de Hunyuan3D: hay que comprobarlo. | Necesitan GPU NVIDIA o un Space de Hugging Face, y este entorno no tiene ni lo uno ni lo otro (Hugging Face está bloqueado). Además dan **una estatua de una pieza**: para vestir al personaje habría que cortarla por huesos y rehacer la topología. Por eso se reconstruyó a mano, ya repartida por huesos. |

## 6. Diferencias con la referencia

- **Relieve:** la referencia tiene un relieve esculpido que aquí no hay, porque las texturas y mapas de relieve de Tripo no se usan. El acero es liso, con veteado en los vértices.
- **Hombreras:** más sencillas, con tres capas lisas y tres púas. En la referencia son placas recortadas con más púas.
- **Faldón:** va partido en dos paños, uno por muslo, para que el personaje pueda andar sin que lo atraviese. En la referencia es una sola pieza.
- **Postura:** la del juego, con el arma y el escudo del Estuario en la mano.
- **Escala de detalle:** pensada para el teléfono. 59k triángulos en alto y 23k en bajo, frente a un modelo de Tripo de centenares de miles.

## 7. Reproducir

```bash
# modelo (desde scratchpad/blout; el script se ejecuta dos veces: alto y -m)
../bl/bin/python ../blrun/run.py <maze-runner>/tools/elite/art.py lobo
cp elite/lobo*.glb <maze-runner>/elite/

# capturas en el juego (servir maze-runner/ en :8010)
node tools/m11/juego.mjs <carpeta> guion.js
```

Guion de ejemplo:
```js
for (const id of ['yelmo_lobo', 'coraza_lobo', 'guanteletes_lobo', 'quijotes_lobo', 'escarpes_lobo']) equip(id);
await wait(3000);
await shot('lobo');
```

![Vistas en el juego](lobo_vistas.jpg)
![Día, golpe, andar y noche](lobo_juego.jpg)
