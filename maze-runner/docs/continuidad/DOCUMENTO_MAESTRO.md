# Documento maestro del proyecto: Maze Runner

> **Visión y decisiones de producto.** Distingue entre:
> - **[APROBADO]**: lo pidió o aceptó el propietario y está en vigor;
> - **[PROPUESTO]**: idea técnica o de diseño de un agente, todavía sin aprobar;
> - **[FUTURO]**: anunciado por el propietario para una misión que aún no se ha recibido.
>
> El texto original de cada encargo está en `misiones/`. Ante una duda, **ese texto manda**.
>
> Para el detalle técnico, ver `docs/CONTINUIDAD.md`; para las decisiones técnicas, `docs/fase1/DECISIONES.md`.

## 1. Objetivo general [APROBADO]

Un juego de **supervivencia, exploración y RPG** en un **laberinto monumental**.

- **Inspiración:** la película *El corredor del laberinto*. La identidad es **original y propia**: no se copian nombres, personajes ni escenas protegidas.
- **Plataforma:** móvil primero, en horizontal y con controles táctiles. Se publica como web/PWA y como APK.
- **Evolución (Fase 1, M01):** pasar a un RPG de supervivencia con exploración, mazmorras, fabricación, equipamiento, clases, criaturas y jefes, en un mundo que crece hacia **unos 100 sectores conectados**.
- **Cada sector puede tener:** bioma, geometría, vegetación, iluminación, sonido, criaturas, recursos, objetos, trampas, secretos, dificultad, recompensas, conexiones y jefes.
- **Motivación del jugador:** debe tener motivos constantes para explorar, descubrir, mejorar y volver.
- **Método:** evolución progresiva del juego real. **Nunca una reconstrucción ni una demo aparte.**

## 2. Experiencia deseada [APROBADO]

El diseño emocional está en `DISENO_EMOCIONAL.md`, en la raíz de `maze-runner/`.

- **Escala monumental.** Muros colosales cubiertos de hiedra y el miedo a la noche, cuando las puertas se cierran.
- **Ciclo del día como curva de emoción:**
  - mañana: exploración;
  - tarde: urgencia;
  - noche: terror y supervivencia.
- **Nunca perdido.** Siempre hay un objetivo visible; descubrir tiene que sentirse bien.
- **Perder sin frustración.** Esto vale salvo en Pesadilla, que es muerte permanente.
- **El combate:** el miedo se convierte en dominio.
- **Narrativa.** «Los Primeros» y Teo el Guardián son personajes y una historia originales.
  - La M4 pide narrativa ambiental, con misterios que **no se revelan todavía**.

## 3. Tecnología y arquitectura [APROBADO: ADR-001]

- **Motor y lenguaje:**
  - three.js r169 vendorizado en `vendor/` (WebGL 2);
  - JavaScript con módulos ES nativos;
  - **sin** bundler, framework ni TypeScript.
- **Física:** propia, sobre la rejilla.
- **Animación:** esqueleto Quaternius más animaciones UAL, con IK procedural.
- **IA:** percepción (vista, oído y memoria), A* con presupuesto y campo de flujo.
- **Audio:** Web Audio propio, con todos los sonidos CC0.
- **Datos y servicios:**
  - `localStorage`: 3 ranuras individuales, ajustes y cooperativo;
  - Supabase: cooperativo privado y registro de corredores;
  - Vercel: web estática;
  - GitHub Actions: APK con Capacitor.
- **Mundo:**
  - la **Región 1** (el laberinto original, 3×3 bloques, 8 sectores más El Área, 2 pisos) **no se modifica**;
  - la expansión es una **rejilla continua** que se dibuja **por bloques de 48 u** cerca de la cámara (ADR-013);
  - el contenido se declara en datos (`src/data/`) con ids estables (ADR-003).

## 4. Sistemas existentes (comprobados en el código)

| Sistema | Estado | Dónde |
|---|---|---|
| Laberinto Región 1 (superficie y subsuelo, puertas que se cierran de noche, El Área) | Implementado | `src/world.js` |
| Expansión «Las Ruinas Exteriores» (`r02`, 12 sectores, 20 enlaces de 9 tipos) | Implementada (M3) | `src/worldx.js`, `src/data/regions.js`, `src/expansion.js` |
| Carga dinámica por bloques | Implementada (M3) | `src/stream3d.js` |
| 4 dificultades (Fácil, Normal, Difícil, Pesadilla con muerte permanente) | Implementadas (M2) | `src/data/difficulty.js`, `src/rules.js`, `src/death.js`, `src/integrity.js` |
| Jugador: 3 velocidades, resistencia, XP y nivel (hasta 30), 1.ª y 3.ª persona | Implementado | `src/player.js`, `src/locomotion.js`, `src/rpg.js` |
| Combate: combos por arma, esquiva, arco con tensión y flechas especiales | Implementado | `src/combat.js` |
| Equipamiento visible (armas, cascos, petos…) y variantes de rareza y origen | Implementado | `src/gear3d.js`, `src/designs/`, `src/variants.js` |
| Campamento, tienda, forja de Brann, materiales y moneda ⚙ | Implementado (básico) | `src/camp.js`, `src/gearstats.js` |
| Criaturas: Griever con 5 variantes (común, acechador, bruto, escupidor, Pálido) y animales | Implementado | `src/entities.js`, `src/griever3d.js`, `src/palido3d.js`, `src/animals3d.js` |
| Exploración: restos, trampas, escarabajos, tiza, notas | Implementado (R1) | `src/explore.js`, `src/explore3d.js` |
| Mapa (pergamino de Teo) y minimapa | Implementado | `src/minimap.js` |
| Compañero Ilan, asedio, final, el Acantilado, La Huida | Implementado | `src/companion.js`, `src/siege.js`, `src/escape.js`… |
| Cooperativo privado de hasta 3 jugadores (anfitrión con autoridad) | Implementado | `src/coop*.js` |
| Audio: música adaptativa, ambientes, criaturas, oclusión | Implementado | `src/audio/` |
| Perfiles gráficos Bajo, Medio, Alto, Ultra y Automático; oclusión por bloques | Implementado | `src/profiles.js`, `src/visibility.js` |
| Biomas | **Hecho (M4A).** Cinco biomas jugables en las Ruinas Exteriores (bosque, pantano, ruinas, fortaleza, cavernas), con material, vestido, partículas, luz, niebla y audio propios, de día y de noche. | `src/data/biomes.js`, `src/biomeworld.js`, `src/biome3d.js`; `docs/fase4/INFORME_M4A.md` |
| Exploración de las Ruinas Exteriores: salas secretas, cámaras del tesoro, recursos, peligros ambientales y criaturas por bioma | **Hecho (M4B).** Seis mecanismos de secreto con pista, 19 recursos en el inventario de siempre (recoger, usar, refinar, vender), 7 peligros por bioma, guardianes, emboscadas y criaturas sumergidas; determinista por semilla y guardado por id estable. | `src/data/exploration.js`, `src/exploreworld.js`, `src/discovery.js`, `src/discovery3d.js`; `docs/fase4/INFORME_M4B.md` |
| Agarre de armas y animaciones del personaje con esqueleto | **Hecho (M5A).** Agarre por familias con datos (8 familias), IK de dos huesos y una capa del tren superior. Dos manos, golpes propios de lanza, tensado y suelta del arco, y armas guardadas visibles. Banco interno de calibración. | `src/data/grips.js`, `src/grips.js`, `src/actor3d.js`; `docs/fase5/INFORME_M5A.md` |

## 5. Sistemas futuros [FUTURO: anunciados en la hoja de ruta, sin instrucciones detalladas]

- **Supervivencia, refugios y descanso (M5).**
- **Armas, armaduras y fabricación (M6).** Hoy hay forja básica e inventario. El agarre ya admite armas nuevas con una línea de datos (ADR-016).
- **Clases y habilidades (M7).** Hoy no hay clases: solo existe el gancho `player.stamMods`.
- **Criaturas, enemigos y jefes (M8).** Hay guardianes preparados en los datos de los sectores.
- **Interacciones, mapa y experiencia (M9).** Incluye el mapa táctil.
- **Optimización y pruebas finales (M10).**
- **Multijugador futuro.** El diseño debe evitar duplicar eventos (por ejemplo, de sonido) y seguir la ADR-008.

## 6. Mundo, sectores y biomas

- **Sectores [APROBADO].**
  - Ids estables `rNN.sNN`; los enlaces tienen ids como `r01-r02.brecha`.
  - Se **añaden** entradas; nunca se reordenan ni se reutilizan ids.
- **Regiones:**
  - `r01`: el laberinto original;
  - `r02`: Las Ruinas Exteriores;
  - `r03` y `r04`: reservadas tras puertas selladas (`r02-r03.hierro`, `r02-r04.bajada`).
- **Biomas M4 [APROBADO: M04_A]:**
  - los cinco principales: **Bosque del laberinto, Pantano, Ruinas antiguas, Cavernas y Fortaleza**;
  - una arquitectura que permita añadir más biomas sin rehacer los sistemas;
  - transiciones naturales entre ellos;
  - audio por bioma;
  - diferencias reales entre el día y la noche.
- **Biomas futuros [FUTURO]:** helado, bosque muerto, volcánico, ciudad abandonada, templo subterráneo, jardín olvidado y región contaminada.

## 7. Dificultad y muerte [APROBADO: M02]

- Hay 4 dificultades. Son la **única fuente de verdad** en `src/data/difficulty.js`.
- **Pesadilla:**
  - la muerte es permanente, con lápida en la ranura;
  - lleva un cementerio local y un registro en el servidor;
  - **ningún cambio** (de región, de recarga de sectores…) puede permitir recuperar a un personaje muerto.
- La dificultad queda **bloqueada en cada partida**.

## 8. Inventario, equipamiento y fabricación

- **Existe:**
  - mochila;
  - armas: espada, hacha, martillo, daga, lanza, arco…;
  - escudos y armaduras visibles;
  - materiales (`hierro`, `cuero`, `circuito`, `aguijon`…);
  - forja.
- **[APROBADO, M04_B]:**
  - los recursos nuevos usan el **inventario existente**; nada de un inventario paralelo;
  - se prepara la fabricación, pero no se implementa entera hasta la M6.

## 9. Rendimiento móvil [APROBADO: ADR-010]

- **Dispositivos de referencia del propietario:** Poco F7 Pro y Redmi Note 11 Pro.
- Hay un presupuesto por perfil: llamadas de dibujo, triángulos y memoria.
- La calidad Baja debe ser **nítida**; no se usa el desenfoque como solución.
- Nunca se cargan a la vez todos los recursos de todos los biomas.

## 10. Restricciones y preferencias del propietario [APROBADO]

- **Dinero:**
  - 0 € de presupuesto adicional;
  - nada de servicios ni APIs de pago;
  - solo recursos gratuitos con la licencia verificada.
- **Qué se conserva:**
  - no reconstruir, y conservar el motor, las dimensiones, la estructura, los personajes, las clases, las criaturas, los sonidos y las funciones;
  - proteger las partidas;
  - separar los datos del cooperativo de las 3 ranuras.
- **Fuera de alcance:** chat, voz, PvP, rankings, clanes y emparejamiento público.
- **Seguridad:** nunca exponer `service_role` ni credenciales.
- **Honestidad:** no inventar resultados y distinguir prueba automática, clientes independientes y dispositivo físico.
- **Forma de trabajo:**
  - las misiones van una a una y **la siguiente no empieza sola**;
  - se trabaja con autonomía y solo se consulta ante bloqueos importantes;
  - si hay que consultar a ChatGPT, se le escribe un mensaje independiente.
- **Comunicación:**
  - en español;
  - informes técnicos en el repositorio;
  - al propietario, un resumen breve.

## 11. Decisiones de producto pendientes del propietario

- **P-16, `MazeRunner.html`.** Arreglado (relevo 2 de la M4): el empaquetador nuevo mete los módulos ES (importmap a URLs blob) y todos los recursos; arranca con `file://`.
- **Próximas regiones.** Hay dos caminos:
  - usar el hueco libre al sureste de la rejilla;
  - paginar la rejilla, necesario a partir de unas 4 regiones.

  Ver `docs/fase3/INFORME_M3.md`.
- **Ranking antiguo (P-03).** El proyecto `ccapdpiqawpnqlyumgqh` es inaccesible.
