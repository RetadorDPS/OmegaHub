# Informe · Misión 6A: arsenal, armaduras, rarezas y evolución del equipamiento

> **Etiquetas de evidencia.**
> - **[auto]**: prueba automática en Chrome sin cabeza (SwiftShader, sin GPU) de este entorno, o en Node.
> - **[captura]**: imagen generada y revisada a ojo por el agente.
> - **[no probado]**: nadie lo ha comprobado todavía.
>
> **Nada de esta misión se ha probado en un móvil físico.**

- **Encargo completo:** `docs/continuidad/misiones/M06_A_arsenal_armaduras.md`.
- **Auditoría previa (§2):** `docs/fase6/AUDITORIA_M6A.md`.
- **Prueba nueva:** `tools/test-arsenal.mjs` (52 comprobaciones).
- **Capturas:** `docs/fase6/m6a_*.png`.

## 1. Qué se ha hecho, por apartados del encargo

### §3 · Catálogo central: la definición, separada del ejemplar
- **`src/data/items.js`** es la única fuente de verdad del equipamiento. Contiene:
  - las rarezas;
  - las familias de armas (con su identidad de combate);
  - los afijos;
  - las armas nuevas y las únicas;
  - los pesos de armadura y las clases de peso.

  Las hojas, arcos y armaduras de siempre conservan sus ids (por las partidas guardadas). Sus datos siguen en `gearstats.js`, y aquí solo se les asigna familia, peso y categoría.
- **`src/inventory.js`** gestiona los **ejemplares**:
  - Cada uno lleva `{uid, def, rar, dur, durMax, aff, mode, from, only?, var?}` y vive en `p.gear = {on, bag, uniq, kills}`.
  - **Los campos de siempre** (`bladeId`, `bowId`, `spearId`, `shieldId` y `armor[slot]`) **siguen mandando**. La función `reconcile()` crea o mueve el ejemplar cuando cambian, así que tiendas, forja, cooperativo y escuadra no necesitan saber nada de ejemplares.
- **`src/gearcalc.js`** es la **calculadora central**:
  - estadísticas de arma (daño, velocidad, alcance, crítico, penetración, grieta, aguante por golpe, aturdimiento, espalda, remate, pasillo estrecho, ruido);
  - modificadores del arco;
  - protección por pieza y total;
  - peso y sus consecuencias;
  - escudo;
  - filas de comparación para la interfaz.

  **Topes (CAPS):** daño extra ≤ ×2, crítico ≤ 35 %, penetración ≤ 60 %, velocidad 0,6–1,6, protección ≤ 70 % (el tope de siempre). **[auto]**
- **Atributos solo preparados** (sin efecto todavía; se anotan para la 6C): `crack` contra futuras corazas distintas del Bruto, y `stagger` de los afijos frente a criaturas con aplomo propio.

### §4 · Familias

| Familia | Armas (ids) | Golpes |
|---|---|---|
| Daga | daga_corredor, daga_hueso, ★colmillo_umbral | `daga`: 4 golpes rápidos (tajo, tajo, tajo, estocada) |
| Cuchillo | cuchillo_monte, cuchillo_curvo | `daga` |
| Machete | espada_machete_area, machete_desbroce | `machete`: **los mismos 3 golpes de siempre** |
| Espada corta | espada_chapa, espada_aguijon, espada_bronce | `espada`: tajo, tajo y estocada |
| Espada larga | espada_brann, espada_cruel, espada_peregrino, ★la_paciente | `espada` |
| Espada pesada (dos manos) | mandoble_ruinas, ✸eco_laberinto | `pesada`: barrido, tajo y hachazo |
| Hacha ligera | hacha_area, hachuela | `hacha` |
| Hacha de guerra (dos manos) | hacha_doble, hacha_barbada | `hacha_guerra`: barrido y hachazo |
| Maza | maza_clavos, maza_rebordes | `maza` |
| Martillo | martillo_forja, martillo_asedio (a dos manos), ★quiebramuros | `martillo` (el de asedio, `hacha_guerra`) |
| Bastón (dos manos) | baston_viajero | `baston`: barrido, estocada y barrido |
| Improvisada | tuberia, garrote | `machete`; se rompe pronto |
| Lanza | lanza_tosca (la de siempre), lanza_hoja, pica_ruinas, ★aguja_niebla | `spear`, la de siempre |
| Arco / arco pesado | los 5 de siempre, ★arco_vigia | tensado; el pesado tensa despacio y pega más |
| Escudo | escudo_tablas, rodela_cuero, escudo_cometa, ★muro_ultima_puerta | bloqueo frontal |

- **Antiguas y excepcionales** son **categorías** (`cat`), no familias. Hay 7 antiguas, que aparecen más en ruinas y fortalezas, y 2 excepcionales.
- **Pendiente de familia propia:** ballesta y armas arrojadizas. No hay animación ni mecánica de recarga y no se pidieron como imprescindibles; quedan anotadas.

### §5 · Identidad de combate
Cada familia tiene **ritmo, alcance, crítico, penetración, grieta (contra la guardia del Bruto), aguante por golpe, multiplicador por la espalda, ruido y penalización en pasillos estrechos** (`narrow`: las armas largas barren menos entre paredes y lo avisan). Medido en el juego real **[auto]**, con el primer golpe y arma común:

| Arma | Daño | Duración | Aguante | Golpes del combo |
|---|---|---|---|---|
| Machete del Área | 32 | 0,55 s | 7 | 3 |
| Daga de hueso | 24 | 0,35 s | menos | 4 |
| Mandoble | 66 | 0,85 s | más | 3 |
| Hacha barbada | 77 | 0,90 s | más | 2 |
| Martillo de asedio | 107 | 1,00 s | el más caro | 2 |
| Bastón | 15 | 0,55 s | menos | 3 (derriba) |

- **Contra el Bruto de frente:** la maza hace 42 y el machete 17. La penetración atraviesa su guardia y la grieta la rompe antes **[auto]**.
- **Ninguna familia es la mejor contra todo:**
  - la daga es letal por la espalda (×2,1) y silenciosa;
  - el martillo, lento y caro;
  - el arma larga, torpe en pasillos;
  - la maza, la mejor contra corazas.

### §6 · Agarre y nada flotando (sistema de la 5A)
- Agarres de las 14 armas nuevas en `src/data/grips.js`.
- **Estocada de una mano** propia (`blade1h.attack.moves.thrust`): la de la biblioteca cruzaba el pecho.
- **Hachazo a dos manos:** el arco guardado se baja y se aleja un poco de la espalda porque el brazo lo rozaba.
- **Escudo en el antebrazo:**
  - la cara mira hacia fuera; antes el encaje la ponía hacia la palma y el escudo quedaba plano como una bandeja;
  - la mano va detrás de la cara;
  - con armas de dos manos, el escudo se cuelga a la espalda.
- Mangos ajustados (hacha doble, hacha barbada, martillo de asedio y bastón) para que no rocen el muslo.
- **`tools/test-grips.mjs`: 34/34 comprobaciones, 795 posturas** (antes 9 armas y ahora 23), cuerpo de la Corredora incluido, más una comprobación nueva del escudo **[auto]**.
- **Captura de 8 familias en guardia:** `docs/fase6/m6a_familias.png` **[captura]**.
- **Primera persona:**
  - escudo en la mano izquierda (`viewmodel._syncShield`): asoma al estar quieto y sube al parar un golpe **[auto]** (`m6a_escudo_1p.png` **[captura]**);
  - posturas de estocada y barrido para las hojas.

### §7 · Armaduras modulares: ligera, media y pesada
- Cada pieza tiene peso (`armorWeight`) y clase: **ligera** por debajo de 1,6 kg, **media** hasta 3 kg y **pesada** por encima.
- Las consecuencias salen de un solo sitio (`armorMods`):

  | Concepto | Efecto |
  |---|---|
  | Margen | 7 kg sin coste |
  | Por encima de 7 kg | Velocidad −0,6 %/kg (mínimo −10 %), recuperación de aguante −1,2 %/kg, gasto +1 %/kg |
  | Esquiva | Más barata (×0,88) sin piezas pesadas y hasta 6,5 kg; más cara por encima de 10 kg |
  | Aplomo | Las piezas pesadas añaden aplomo (te empujan menos) |
  | Ruido | Pesada +6 %, ligera −2 %, y el afijo «silenciosa» −8 %. **Se aplica al oído de los Grievers** (`entities.js`) |

  El escudo también pesa.
- **[auto]:** el juego de cuero (ligero) da esquiva barata y menos ruido. El de Brann (pesado) da 70 %, aplomo 0,28, −8 % de velocidad, esquiva ×1,2 y ruido ×1,22.

### §8 · Visible en el personaje
- Las armaduras se ven como antes (`gear3d`) en 3.ª y 1.ª persona.
- Las armas, escudos y lanzas nuevos se ven en la mano y guardados (vaina, cadera o espalda).
- La escuadra lleva sus armas del catálogo.

### §9 · Rarezas con efecto real

| Rareza | Daño | Afijos | Durabilidad | Disponibilidad |
|---|---|---|---|---|
| Común | ×1 | 0 | ×1 | Todos los modos |
| Poco común | ×1,06 | 1 | ×1,1 | Todos los modos |
| Rara | ×1,12 | 1–2 | ×1,2 | Todos los modos |
| Épica | ×1,2 | 2 | ×1,35 | Todos los modos |
| Legendaria | ×1,3 | 2–3 | ×1,5 | No en Fácil |
| Mítica | ×1,4 | 3 | ×1,7 | **Solo en Pesadilla** |

- 15 afijos con efecto descrito.
- **Presentación:** color por rareza en la mochila, marca en los avisos (◇ ◆ ❖ ★ ✸) y entradas de diario para épicas y mejores.

### §10 · Armas únicas

| Arma | Dónde | Rasgo |
|---|---|---|
| **Colmillo del Umbral** (daga) | Cámara en cavernas o cripta | Golpe por la espalda +0,6; más silenciosa |
| **La Paciente** (espada larga) | Guardián de una cámara | El último golpe del combo hace +40 % |
| **Quiebramuros** (martillo) | Tras abatir 3 Brutos | Más grieta |
| **Aguja de la Niebla** (lanza) | Alijo de parkour de nivel 3 o más | No sufre en pasillos estrechos |
| **Arco del Vigía** (arco pesado) | Restos en ruinas, fortaleza o bosque | — |
| **Muro de la Última Puerta** (escudo) | Cámara en fortaleza o ruinas | Bloquear cuesta un 40 % menos |
| **Eco del Laberinto** (espada pesada, mítica) | Élite, **solo en Pesadilla** | — |

Cada única cae **una sola vez por partida** **[auto]**.

### §11 · Cálculo centralizado y compatibilidad
**Con el equipo de siempre** (común, sin afijos y sin desgaste), **los números son los de antes**:
- la hoja por defecto tiene el mismo daño, velocidad y alcance;
- todas las combinaciones de armadura probadas, con remaches o sin ellos, dan la misma protección (diferencia 0) **[auto]**.

**Cambio deliberado:** las hojas de siempre que ahora pertenecen a otra familia golpean con la lista de su familia y su velocidad se mide respecto a la de esa familia. Afecta a espadas, dagas, hachas, martillos y al hacha doble. El machete del Área, el arma por defecto, no cambia.

### §12 · Dificultades
- **Fácil:** como mucho épica.
- **Normal y Difícil:** como mucho legendaria.
- **Pesadilla:** mítica, hasta un 2,5 % en fuentes de nivel 5 (cámara, élite o caja de CRUEL).
- `progression.lootChance` de cada dificultad empuja la rareza.
- Una pieza con `only:'pesadilla'` se deshace al cargarla en otro modo, con una nota en el diario (`sanitizeInstances`).
- Todo está en `src/loot.js` (`DIFF_RULES`) **[auto]**.

### §13 · Durabilidad
- Golpear, bloquear y recibir golpes gasta el equipo.
- Por debajo del 25 %, el arma rinde ×0,9 y avisa. Rota rinde ×0,6 (la armadura rota, ×0,4), pero sigue sirviendo.
- **Desgaste visual ligero:** material oscurecido por tramos (gastada o rota), compartido y en caché, sin texturas por ejemplar.
- **Reparación básica en Brann.** El precio depende de lo gastado, del nivel y de la rareza. **La reparación completa, la fusión y la herrería son de la 6B.**

### §14 · Inventario compacto (móvil)
Mochila → **Equipo**:
- tarjetas de lo que llevas y de la reserva (12 huecos), ordenadas por rareza, con barra de durabilidad;
- al tocar una, una **comparación con ▲/▼** frente a lo puesto, sus afijos, su rasgo y el aviso «solo Pesadilla»;
- botones **Equipar**, **Desmontar** (da monedas) y **Quitar escudo**.

Con la reserva llena se desmonta automáticamente lo de menos valor **[auto]**. Captura: `m6a_panel_equipo.png` **[captura]**.

### §15 · Reparto del botín
`rollLoot(game, fuente, ctx)`:

| Fuente | Probabilidad de equipo |
|---|---|
| Alijo de cámara | 15 % |
| Cámara del tesoro | Siempre |
| Cofre de las Ruinas | 30 % |
| Restos | 22 % |
| Alijo de parkour | 32 % |
| Criatura (solo Brutos, élites y guardianes) | 30 % |
| Caja de CRUEL | 45 % |

- Las armas antiguas se inclinan hacia ruinas y fortalezas; las improvisadas, hacia los restos.
- Más nivel de fuente, mejor rareza **[auto]**.
- Tiendas: Silas vende las armas nuevas de nivel 1–2 y Brann las de nivel 3–5.

### §16 · Preparado para la 6C (tipos de criatura)
- `takeHit(…, hitOpts {pen, crack, back})` ya recibe la penetración, la grieta y el multiplicador por la espalda. Una criatura nueva solo tiene que declarar su defensa (`defMul`) o su guardia frontal.
- `countKill` lleva la cuenta por tipo de criatura (`p.gear.kills`). Las armas ligadas a criaturas (Quiebramuros) usan `unique.where.variant/minKills`.
- **Pendiente para la 6C:**
  - afijos «contra X», con el mismo formato de `AFFIXES`;
  - reacción de criaturas con aplomo propio al `stagger`;
  - resistencias por tipo de daño (corte, contundente, perforante): la familia ya distingue `pen` y `crack`.

### §17 · Expedición asistida
- **La escuadra lleva equipo del catálogo**, con modelo y golpes de su familia; el daño sigue ajustado como en el EXTRA:

  | Miembro | Equipo |
  |---|---|
  | Arden | Lanza de hoja |
  | Borak | Espada del peregrino y escudo cometa |
  | Lys | Arco de tendón |
  | Tomi | Cuchillo de monte |

  Un id desconocido se ignora **[auto]**.
- **Arsenal de prueba:** una expedición nueva llena la reserva con 19 piezas de todas las familias (reserva de 24 en la expedición). Solo vive en el guardado de la expedición: **ni las ranuras ni la clasificación cambian** **[auto]**.

### §18 · Recursos gratuitos y licencias
**No se ha añadido ningún recurso externo.**
- `models/weapons.glb` tiene **licencia desconocida**; desde aquí no se pudo verificar.
- Por eso **ya no se carga**. Las 4 armas que lo usaban, los escudos y la decoración de los puestos son ahora geometría propia (`src/designs/arsenal.js`).
- El archivo sigue en el repositorio, sin usarse, por si el propietario confirma su licencia.

### §19 · Rendimiento
- Plantillas de geometría en caché por diseño, clonadas, y materiales compartidos (también los del desgaste).
- Nada se carga hasta que se equipa: el escudo de 1.ª persona se monta solo si hay escudo.
- Cada ejemplar pesa unos cientos de bytes en el guardado.
- `test-perf` y el coste de la escuadra se miden en la regresión (sección 2).

### §20 · Partidas guardadas
- `p.gear` es opcional. Una partida antigua convierte lo que llevaba en ejemplares comunes, con la misma variante. La conversión es estable.
- Cambiar de pieza por la vía de siempre guarda la anterior en la reserva, y volver a ella recupera el mismo ejemplar **[auto]**.
- **Muerte:** la pieza que cae viaja con su ejemplar en la mochila, sin duplicarse en la reserva, y vuelve igual al recuperarla **[auto]**. Era un fallo nuevo, detectado y corregido en esta misión.
- `test-oldsave` contra 3 versiones anteriores: ver la sección 2.

## 2. Pruebas
Pruebas nuevas o ampliadas:
- **`tools/test-arsenal.mjs`**: 52/52 **[auto]**. Cubre catálogo, identidad, topes, partidas antiguas, dificultad, únicas, durabilidad, reserva, pesos, escudo, escuadra, golpes por familia, Bruto, bloqueo, desgaste en combate, muerte, panel, 1.ª persona y expedición.
- **`tools/test-grips.mjs`**: 34/34 **[auto]**.
- **`tools/test-squad.mjs`**: se fijó un fallo intermitente que ya existía. El guerrero cubre al jugador al azar (40 %) y entonces no había rescate que medir; ahora se fija el azar en esa comprobación.

La regresión completa está en `docs/continuidad/ESTADO_ACTUAL.md`, con los resultados de esta misión.

## 3. Límites y pendientes (con honestidad)
- **Nada probado en un móvil físico.** Hay que mirar en un teléfono la legibilidad del panel «Equipo» y el escudo en 1.ª persona.
- **Postura de las armas nuevas:**
  - se midió con el detector de cápsulas (sin atravesar el cuerpo y con la muñeca dentro de lo posible) y se revisó en capturas fijas;
  - **no se ha visto en movimiento en un dispositivo**;
  - los golpes reutilizan los clips de la biblioteca CC0 (`slashR`, `rise`, `chop` y `sweep`), con estocada propia: **no hay animaciones nuevas por familia**.
- **Animación de los compañeros:** el cooperativo (`coop.js`) y la escuadra usan la lista de golpes de su tipo de arma. Los compañeros del cooperativo todavía no envían su hoja ni su escudo por la red, así que se ven con el arma por defecto.
- **Reparación:** solo la básica; la completa y la fusión, en la 6B.
- **Por familia:** la ballesta y las arrojadizas no existen.
- **Nombres de inspiración cinematográfica** en el contenido antiguo: sin cambios. Es una decisión del propietario, ya anotada en la auditoría.
- **Código muerto:** `viewmodel.refreshPackModels()` ya no se llama; se deja por ahora.

## 4. Preguntas para el propietario
1. ¿Confirmas la licencia de `models/weapons.glb`, que se atribuye a un paquete CC0? Si se confirma, se puede volver a usar; si no, se puede borrar del repositorio.
2. ¿Quieres renombrar el contenido con nombres de la película (CRUEL, Griever, Brann…)? Los ids no cambiarían.
3. ¿Te parece bien que las hojas de siempre de otras familias (dagas, hachas, martillos, espadas) golpeen con la lista de su familia? Es lo que da identidad. Si prefieres conservar su ritmo antiguo, se puede volver atrás arma por arma.
