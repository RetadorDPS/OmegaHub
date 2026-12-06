/* =============================================================
   Maze Runner Mobile — Diseños externos (opcional)

   Aquí se pueden "enchufar" diseños hechos aparte (por otra persona o
   por otro Claude, ver ENCARGO_DISENOS.md) sin tocar el resto del juego.
   Cada entrada sustituye al diseño por defecto de gear3d.js.

   Formato:
     export const DESIGNS = {
       armor: {
         helmet:  (THREE, kit) => THREE.Group,   // se cuelga de la cabeza
         vest:    (THREE, kit) => THREE.Group,   // se cuelga del torso
         plate:   (THREE, kit) => THREE.Group,   // torso (las hombreras van aparte)
         bracers: (THREE, kit, side) => THREE.Group, // antebrazo (side = +1 izquierdo, -1 derecho)
       },
       weapons: { machete: …, spear: …, bow: … },   // reservado: aún no se conecta
       outfits: { silas: (THREE, kit) => THREE.Group, … },  // piezas extra de cada vendedor
     };
   kit = { canvasTex, M } (ayudas para texturas pintadas y materiales base).
   Si una entrada falta o falla, se usa el diseño por defecto.
   ============================================================= */

export const DESIGNS = { armor: {}, weapons: {}, outfits: {} };
