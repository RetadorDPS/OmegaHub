# Encargo de diseños 3D — Maze Runner: El Laberinto

> Copia todo este documento y pégaselo a otro Claude. Contiene lo necesario
> para que haga los diseños sin ver el resto del juego.

---

## Qué te pido

Necesito **piezas 3D hechas con código** para un juego de navegador en three.js
(r169). El juego se inspira en la película *Maze Runner* (2014): chavales
encerrados en un claro rodeado por un laberinto de muros de piedra cubiertos de
hiedra. Todo lo que tienen está **hecho a mano con lo que sube en la Caja**:
cuero, lona, cuerda, madera, chatarra y trozos de caparazón arrancados a los
Grievers (monstruos biomecánicos).

Estilo: **low-poly cuidado**, de materiales mates y gastados, con texturas
pintadas en canvas (sin imágenes externas). Nada de fantasía brillante ni de
ciencia ficción limpia: costuras, remaches, correas, cuero rozado, metal
abollado y oxidado.

Entrega: **un único archivo `designs.js`** con este formato exacto:

```js
export const DESIGNS = {
  armor: {
    helmet:  (THREE, kit) => grupo,          // se cuelga del hueso de la cabeza
    vest:    (THREE, kit) => grupo,          // se cuelga del torso (spine)
    plate:   (THREE, kit) => grupo,          // torso, peto (las hombreras van aparte)
    bracers: (THREE, kit, side) => grupo,    // antebrazo; side = +1 izquierdo, -1 derecho
  },
  outfits: {
    silas: (THREE, kit) => grupo,   // piezas extra (se cuelgan del torso del personaje)
    mara:  (THREE, kit) => grupo,
    brann: (THREE, kit) => grupo,
    teo:   (THREE, kit) => grupo,
  },
  weapons: {},   // reservado (ver más abajo)
};
```

Cada función recibe `THREE` (no lo importes tú) y `kit`:

- `kit.canvasTex(w, h, (ctx, w, h) => { … }, [rx, ry])` → `CanvasTexture`
  repetible y en sRGB. Pinta con la API 2D de canvas.
- `kit.M` → materiales ya hechos que puedes reutilizar: `leather`,
  `leatherDark`, `strap`, `buckle`, `metal`, `rivet`, `chitin`, `spike`,
  `felt`, `hatband`, `duster`, `labcoat`, `apron`, `vestCloth`, `glass`,
  `frame`, `tin`, `wood`, `woodDark`, `paper`, `iron`.

Debe devolver un `THREE.Group`. Si falla o falta una entrada, el juego usa su
diseño por defecto: puedes entregar solo algunas piezas.

## Medidas y ejes (muy importante)

- Unidades ≈ **metros**. El personaje mide ~1,75 m.
- **+Y arriba, +Z hacia delante** (hacia donde mira el personaje), +X a su
  izquierda.
- Usa `MeshStandardMaterial` (roughness alta, metalness baja salvo metal).
  Nada de luces, sombras ni post-proceso dentro de tus piezas.
- Presupuesto: **≤ 1 500 triángulos por pieza** (el juego corre en móviles).
  Segmentos bajos (8–24) en cilindros y esferas.

Dónde se cuelga cada pieza (origen del grupo = origen del hueso):

| Pieza | Hueso | Referencia de tamaño |
|---|---|---|
| `helmet` | cabeza | el cráneo es una esfera de radio ~0,12 centrada en y≈0,12; la cara mira a +Z |
| `vest` | torso | el torso va de y=0 (cintura) a y≈0,5 (hombros); radio ~0,15 en la cintura, ~0,19 en el pecho; hombros en x=±0,22, y=0,44 |
| `plate` | torso | igual que el chaleco, pero más rígido: placas de caparazón sobre cuero |
| `bracers` | codo | el antebrazo cuelga hacia **−Y** desde el codo (0 → −0,27, la muñeca); radio ~0,05 |
| `outfits.*` | torso | igual que el chaleco: y=0 cintura, y≈0,5 hombros (la cadera queda ~0,02 por debajo) |

## Lo que tiene que existir

### Armaduras (las compra el jugador a Brann, el herrero)
1. **Brazales de cuero**: cuero doble con 2–3 correas y hebillas.
2. **Casco de chatarra**: chapa remachada a mano con restos de la Caja,
   con un aro de remaches, protector nasal y barboquejo de cuero.
3. **Chaleco de cuero**: curtido, con cordones al frente, un bolsillo y
   costuras visibles.
4. **Peto de caparazón**: placas negras y brillantes de Griever atadas
   con correas sobre cuero; alguna púa limada.

### Ropa de Los Primeros (los vendedores)
Son el primer grupo que llegó al Laberinto, hace muchos inviernos. Llegaron a
la salida con los tres códigos y no se abrió para ellos. Tienen tatuado en el
cuello «SUJETO A-1 · DESCARTADO». Ahora venden lo que pueden al recién llegado.

- **Silas · El Viejo, armero.** Pistolero envejecido del Oeste: sombrero de ala
  ancha deformado, guardapolvo largo, pañuelo al cuello, barba blanca larga,
  encorvado. Talla flechas sentado.
- **Mara · La Doctora.** Gafas redondas, moño, bata hecha con lona de los sacos
  de la Caja, bandolera con frascos.
- **Brann · El Yunque, herrero.** Corpulento y calvo, barba negra, delantal de
  cuero quemado, brazos desnudos con vendas.
- **Teo · El Cartógrafo.** Pañuelo en la cabeza, barba de pocos días,
  chaleco con muchos bolsillos y un tubo de mapas a la espalda.

Las piezas de `outfits` son **extras** que se suman a lo que ya llevan
(por ejemplo un cinturón con herramientas, cantimploras, cuerdas, un amuleto,
parches, bolsas). No sustituyen al cuerpo.

### Armas (reservado)
`weapons.machete`, `weapons.spear`, `weapons.bow` aún no se conectan al juego:
si te sobra tiempo, diséñalas con el mango en el origen y la hoja hacia +Y,
y las conectaré después.

## Cómo probarlo tú mismo

Monta una página con three.js r169, crea un cilindro de radio 0,05 como
antebrazo o una esfera de radio 0,12 como cabeza, cuelga tu grupo y gira la
cámara alrededor. Comprueba que nada atraviesa el cuerpo y que se lee bien a
2–3 m de distancia (así se ve en el juego en tercera persona).

## Entrega
Devuelve **solo** el archivo `designs.js` completo, sin dependencias, sin
`import`, en un bloque de código.
