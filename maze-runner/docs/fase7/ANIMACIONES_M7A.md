# Misión 7A: animaciones gratuitas y licencias (punto 18 del encargo)

Fecha: 12-12-2026. Presupuesto: 0 €. Motor: three.js r169 (glTF y `AnimationMixer`).

## 1. Lo que ya usa el juego

| Recurso | Autor | Licencia | Qué aporta |
|---|---|---|---|
| `models/anims.glb` | Quaternius, *Universal Animation Library* 1 y 2 (versión gratuita «Standard») | **CC0 1.0** (ver `docs/LICENCIAS.md`) | 41 clips en un solo esqueleto: andar, trotar, correr, agacharse, voltereta (`Roll`), golpes recibidos (`Hit_Chest`, `Hit_Head`, `Hit_Knockback`), espada (`Sword_Idle`, `Sword_Attack`, `Sword_Regular_A/B/C` con sus recuperaciones, `Sword_Block`, `Sword_Dash_RM`), puños, saltos y parkour. |
| `models/actor_m.glb`, `actor_f.glb` | Quaternius, *Universal Base Characters* | **CC0 1.0** | El mismo esqueleto que la librería de animaciones (no hace falta reajustar). |

CC0 permite usar, modificar y distribuir dentro del juego sin pedir permiso ni pagar. La atribución no es obligatoria, pero se da igualmente en `docs/LICENCIAS.md`.

## 2. Cómo se combinan en la 7A

- **Piernas, cadera y torso** salen de los clips de Quaternius: pasos, transferencia de peso, giro del tronco, voltereta y golpe recibido.
- **Brazos y arma** salen de una capa de IK procedimental:
  - `src/strikes.js` define cada golpe como un arco del arma (carga → puntos → final);
  - `src/grips.js` mueve los brazos con IK de dos huesos;
  - ese mismo arco es el que golpea (`combat.sweep`).
  
  Así la animación y el impacto no se separan nunca: la criatura solo recibe daño si el arma, tal como se ve, la cruza. Con un clip cerrado eso no se puede garantizar, porque el clip no sabe qué longitud tiene el arma ni dónde está el muro.
- **Recuperación** después del golpe: el arco vuelve a la guardia de la familia (`rec`), y la ventana de combo se abre en la recuperación.
- **Pies en el suelo:** al andar y correr los clips ya apoyan bien. La 7A no añade IK de pies. Se deja como mejora posible: IK de tobillo sobre el suelo y los escalones, porque en desniveles el pie todavía puede flotar unos centímetros.

## 3. Alternativas investigadas

| Fuente | Licencia comprobada | Conclusión |
|---|---|---|
| Quaternius UAL 2 completa (versión «Source», 14,99 $) | CC0, pero de pago | **Descartada:** presupuesto 0 €. La versión gratuita ya está integrada. |
| Mixamo (Adobe) | Uso gratuito dentro de un juego. **No** se permite redistribuir los archivos de animación sueltos. | **Descartada.** En un juego web, el `.glb` se descarga tal cual y se puede extraer sin esfuerzo, así que es una zona gris frente a la prohibición de redistribuir los archivos. Además exige cuenta de Adobe y los términos pueden cambiar. No compensa el riesgo. |
| CMU Graphics Lab Motion Capture Database | El texto propio de CMU habla de uso libre en investigación. Fuentes de terceros dicen que el uso comercial está permitido, pero no se encontró el texto oficial completo. Algunas conversiones a FBX llevan una licencia más estricta (CC BY-NC 4.0). | **No incorporada.** Sin la licencia oficial verificada no se usa. Además son capturas en bruto (BVH): habría que reajustarlas a nuestro esqueleto y limpiarlas, y no tiene golpes de arma pensados para juego. |
| OpenGameArt (paquetes CC0 sueltos) | Varía por paquete | Sin un paquete de combate con el mismo esqueleto que sea mejor que el de Quaternius. Mezclar esqueletos empeoraría el resultado. |

**Decisión:** no se incorpora ninguna animación nueva de terceros en la 7A. La calidad del combate viene de la capa de IK propia y de los clips CC0 que ya tenía el juego. Esto cumple «No incorpores animaciones incompatibles que empeoren la experiencia».

## 4. Fuentes consultadas

- Quaternius, Universal Animation Library 2: https://quaternius.com/packs/universalanimationlibrary2.html · https://opengameart.org/content/universal-animation-library-2 · https://quaternius.itch.io/universal-animation-library-2
- Mixamo, preguntas frecuentes sobre la licencia (foros de Adobe): https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
- CMU Motion Capture Database: https://mocap.cs.cmu.edu/resources.php · conversión FBX con CC BY-NC: https://data.4tu.nl/datasets/0448aab2-3332-449f-a8e2-d208cb58c7df
