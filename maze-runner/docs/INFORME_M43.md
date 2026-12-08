# Informe M4.3: cooperativo privado (2–3 jugadores) y rendimiento móvil

## 1. Cómo jugar con tu hermano

1. Abre el juego (web o APK) y pulsa **Multijugador cooperativo** en el menú.
2. Escribe tu nombre, elige personaje y pulsa **Crear sala**.
3. Pulsa **Copiar enlace** (o **Compartir**) y envíaselo por WhatsApp.
4. Tu hermano abre el enlace. El panel de la sala se abre solo: elige nombre y personaje y entra.
5. Los dos aparecéis en la lista (punto verde = conectado). El anfitrión pulsa **Empezar**.
6. Si alguien se corta, **Volver a la sala** le reconecta. Un tercero puede entrar a mitad de partida con el mismo enlace.

La sala admite 3 jugadores como máximo; un 4.º recibe «sala llena».

## 2. Qué hace el cooperativo

| Área | Funcionamiento |
|---|---|
| Sala | Código de 6 letras + secreto de 128 bits en el enlace. El secreto se borra de la barra de direcciones al entrar. |
| Mundo | Misma semilla en todos los aparatos. El **anfitrión** manda: Grievers y su IA, puertas, objetos, día/noche y reorganización de sectores. |
| Sincronía | Tu estado se envía a 10 Hz en movimiento rápido o combate, 6 Hz andando y 1,5 Hz quieto. El mundo va a 8 Hz con Grievers cerca y 2 Hz si no. En pantalla se ve interpolado (120 ms) con extrapolación corta. |
| IA | Cada Griever persigue al corredor más cercano, sea quien sea. |
| Golpes | El invitado golpea y el anfitrión aplica el daño; lo ven todos. |
| XP | El que remata recibe la XP completa y los demás la mitad. Cada muerte se registra una sola vez en el servidor (id de operación único) y también en el aparato, así que no se duplica aunque se reenvíe. |
| Objetos | Quien llega primero se lo lleva. Desaparece para todos. |
| Intercambio | Dar un objeto a un compañero es una operación atómica registrada una vez. Si falla, el objeto vuelve a tu mochila. |
| Sonido | Los sonidos del mundo no se duplican. En la sala hay una casilla para silenciar a los compañeros. |
| Anfitrión ausente | Si el anfitrión se va o pausa, la partida de los invitados se congela con un aviso y sigue cuando vuelve. No hay migración de anfitrión. |
| Guardado | El cooperativo se guarda en `mazerunner.coop.save.<sala>`, aparte de las 3 ranuras individuales, que **no se tocan**. |
| Personajes | Rastreador, Corredora, Vigía y Forjador. Cada uno con su color en el mapa y una etiqueta con nombre y vida. |

Queda fuera, como se pidió: chat, voz, PvP, rankings, clanes y emparejamiento público.

## 3. Backend (Supabase, plan gratuito)

- **Proyecto:** de momento RETADOR-STAGING (`lrgggrcxviseapzxydha`). Más adelante pasará a un proyecto propio, que necesita una organización con plan Free libre.
- **Migraciones** (en `Backend/Supabase/`):
  - `coop_m43.sql`: esquema `coop` no expuesto por REST, con las funciones `coop_*` (SECURITY DEFINER) como única entrada. Incluye RLS en `realtime.messages` para los canales privados.
  - `coop_m43b_characters.sql`: los personajes del juego.
- **Rollback:** `coop_m43_rollback.sql` borra funciones, políticas y el esquema `coop`. No toca nada más.
- **Identidad sin cuentas:** cada aparato genera una llave aleatoria de 256 bits y el servidor solo guarda su SHA-256.
- **Clave en la app:** solo la clave publicable/anon, que es pública por diseño. **No** hay `service_role` ni secretos en el cliente.
- **Uso medido** en la prueba con 3 navegadores (unos 70 s):

  | | Envíos | Datos enviados |
  |---|---|---|
  | Anfitrión | 2,5 mensajes/s | ~76 KB |
  | Invitado | 1,4 mensajes/s | ~33 KB |
  | Tercero | 0,8 mensajes/s | |

  Una hora de partida entre dos son unos 14 000 mensajes. El plan gratuito incluye 2 millones de mensajes al mes y 200 conexiones simultáneas.
- **Licencias:** sin dependencias nuevas. El cliente Realtime está escrito a mano sobre WebSocket (`src/coopnet.js`).

## 4. Pruebas: qué se ha probado y cómo

| Tipo | Resultado |
|---|---|
| **Automática con clientes independientes** (`tools/test-coop.mjs`): 4 navegadores Chrome separados contra Supabase real | **25/25**: crear sala, unirse por enlace, misma semilla, verse, posición ≤0,5 m, ritmo, golpes, Griever sincronizado, IA, XP repartida y sin duplicados (local y servidor), recoger, intercambio, 3.º a mitad de partida, 4.º rechazado, código falso rechazado, ranuras intactas, guardado aparte, anfitrión ausente, vuelta y sin errores JS. |
| Regresión | `test-slots` 22/22 · `test-m42-ui` 37/37 · `test-mobile` ✅ · `test-audio` ✅ · `test-gameplay` ✅ · `test-bowpad` 7/7 (nuevo) |
| `test-occlusion` | La diferencia que aparece en un caso de noche (0,4 % de píxeles sueltos) es ruido del renderizador de software. La visibilidad nueva solo enseña **más**, nunca menos. |
| **Dispositivos físicos reales** | **No probados por mí**: no tengo acceso a teléfonos. La primera prueba real será la tuya con tu hermano. |

Capturas en `docs/m43/`: sala del anfitrión, sala con dos jugadores, enlace del invitado, partida vista por cada uno, tercer jugador y anfitrión desconectado.

## 5. Mejoras de esta tanda

- **Arco:** al llevar el joystick de apuntar al tope, la cámara sigue girando y acelera un poco (vuelta de 360° en ~1 s con el dedo quieto). El centro del joystick sigue al dedo, así que basta volver un poco para frenar o invertir el giro.
- **Avisos:** se ponen en cola (hasta 3 visibles a la vez). El tiempo en pantalla depende de lo largo que sea el texto, hasta 8 s, y un aviso repetido alarga el suyo en lugar de duplicarse.
- **Minimapa:** flecha discreta para Ilan (verde oliva, o roja si cae) y para cada compañero del cooperativo, con su color. Fuera del mapa, la flecha queda en el borde señalando hacia ellos.
- **Pantallazo al doblar esquinas:** la visibilidad ahora se calcula también desde 4 puntos a 3 m de la cámara y desde donde estará en 0,45 s, así que el muro ya está dibujado antes de doblar.
- **60 FPS:**
  - En pantallas de 90/120/144 Hz (el Poco F7 Pro) el juego se limita a ~60 fps: la mitad de trabajo, menos calor y menos tirones.
  - La resolución dinámica baja en cuanto cae de 50 fps y solo sube tras dos tandas holgadas seguidas, sin vaivén.
  - El perfil automático se elige por la GPU real, porque en Android la memoria y los núcleos no distinguen un gama media de un gama alta:
    - Redmi Note 11 Pro (Mali-G57 / Adreno 619) → **Bajo**
    - Poco F7 Pro (Adreno 750) → **Alto**
- **Audio en el móvil:**
  - búfer `balanced` en lugar de mínimo;
  - 16 voces simultáneas en lugar de 24;
  - reverberación mono y más corta (unas 4 veces menos cálculo);
  - el convolver inactivo deja de calcularse tras el fundido entre zonas.

## 6. Limitaciones conocidas

- El escupitajo del Escupidor solo daña al anfitrión.
- Ilan es local de cada aparato; no se comparte.
- La chatarra que sueltan los Grievers es local.
- Sin migración de anfitrión: si el anfitrión cierra, los demás esperan.
- Si el anfitrión **muere**, el mundo de los invitados se queda quieto sin el aviso de «anfitrión ausente».
