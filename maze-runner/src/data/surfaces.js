/* =============================================================
   Maze Runner — EXP-01C §7: biblioteca de superficies (datos).

   Materiales PBR de Poly Haven (CC0), en textures/pbr/{512,1k,2k}/
   <nombre>_{d,n,arm}.webp (difuso, normal OpenGL y ARM = oclusión,
   rugosidad y metal). Origen, autores y licencia de cada uno en
   docs/exp01c/recursos-pbr.json (lo genera tools/exp01c/fetch-pbr.py).

   size = metros reales que cubre una repetición de la foto (Poly Haven);
   el motor usa 1 u = 1 m, así que la piedra sale a su tamaño real
   (scale > 1 la agranda: sillares de muros monumentales).

   Sólo cambia cómo se dibuja: la rejilla, los biomas y todo lo que
   lee el juego siguen igual (la Región 1 no cambia).
   ============================================================= */

/** nombre → { size (m), nk (fuerza del relieve), rough (× rugosidad), hi (hay 2K) } */
export const PBR = {
  caliza: { size: 2.5, nk: 1.0, rough: 1.0, hi: true },
  sillar: { size: 2.0, nk: 1.0, rough: 1.0, hi: true },
  arenisca: { size: 3.0, nk: 0.9, rough: 1.0, hi: true },
  piedra_oscura: { size: 1.8, nk: 1.1, rough: 1.0, hi: true },
  basalto: { size: 2.0, nk: 1.0, rough: 0.95, hi: false },
  musgo_muro: { size: 3.0, nk: 1.0, rough: 1.0, hi: true },
  mamposteria: { size: 2.0, nk: 1.0, rough: 1.0, hi: false },
  roca: { size: 2.7, nk: 1.2, rough: 1.0, hi: true },
  roca_musgo: { size: 2.0, nk: 1.1, rough: 1.0, hi: true },
  losas: { size: 1.8, nk: 0.9, rough: 0.95, hi: true },
  adoquin: { size: 1.5, nk: 1.0, rough: 1.0, hi: false },
  tierra: { size: 1.3, nk: 0.8, rough: 1.0, hi: true },
  barro: { size: 1.3, nk: 0.7, rough: 0.85, hi: false },
  pedregoso: { size: 1.3, nk: 1.0, rough: 1.0, hi: true },
  grava: { size: 2.0, nk: 0.9, rough: 1.0, hi: false },
  hojarasca: { size: 3.15, nk: 0.9, rough: 1.0, hi: true },
  hierba_suelo: { size: 2.0, nk: 0.7, rough: 1.0, hi: true },
  brotes: { size: 1.3, nk: 0.7, rough: 1.0, hi: false },
  madera_vieja: { size: 2.0, nk: 0.8, rough: 1.0, hi: false },
  madera_gris: { size: 2.0, nk: 0.8, rough: 1.0, hi: false },
  hierro: { size: 2.2, nk: 0.9, rough: 1.0, hi: false },
  corteza: { size: 1.0, nk: 1.0, rough: 1.0, hi: false },
};

/* Superficie de cada casilla (TILES de src/data/biomes.js): muro, suelo y techo.
   m = material · tint = color multiplicador · scale = × tamaño real.
   Las casillas 2 (Industrial) y 4 (CRUEL) siguen con su aspecto propio. */
export const TILE_SURF = {
  0: { wall: { m: 'roca', tint: 0xc9cfc2, scale: 2.2 }, floor: { m: 'hierba_suelo', tint: 0xe6efd8, scale: 1.4 } },            // El Área: roca colosal
  1: { wall: { m: 'musgo_muro', tint: 0xd2d8c8, scale: 1.4 }, floor: { m: 'losas', tint: 0xb8b2a8, scale: 1.2 } },              // Clásico
  3: { wall: { m: 'caliza', tint: 0xe9e1d3, scale: 1.3 }, floor: { m: 'pedregoso', tint: 0xd7cbb8, scale: 1.2 } },              // Ruinas
  5: { wall: { m: 'caliza', tint: 0xc9d3bb, scale: 1.3 }, floor: { m: 'brotes', tint: 0xd8d8c8, scale: 1.2 } },                 // Ruinas verdes
  6: { wall: { m: 'musgo_muro', tint: 0x9aa58a, scale: 1.4 }, floor: { m: 'barro', tint: 0xb8b4a0, scale: 1.2 } },              // Pantano
  7: { wall: { m: 'roca', tint: 0x8f887c, scale: 1.6 }, floor: { m: 'grava', tint: 0x8c867c, scale: 1.0 } },                    // Caverna
  8: { wall: { m: 'piedra_oscura', tint: 0xb4b6ba, scale: 1.6 }, floor: { m: 'losas', tint: 0x9c968e, scale: 1.2 } },           // Fortaleza
  9: { wall: { m: 'roca_musgo', tint: 0xc8d2b8, scale: 1.6 }, floor: { m: 'hojarasca', tint: 0xd6d0c0, scale: 1.0 } },          // Bosque profundo
  10: { wall: { m: 'roca_musgo', tint: 0x93a286, scale: 1.6 }, floor: { m: 'hojarasca', tint: 0xa8b096, scale: 1.0 }, ceil: { m: 'roca', tint: 0x4c5048, scale: 2.0 } }, // Bosque hundido
};

/* Estilo propio de cada sector de la R3 (arquitectura distinta por sector, §6/§16).
   id = número de superficie (≥ 32, sólo lo usa el dibujo); tile = casilla de la que
   hereda el carácter del suelo (guijarros, hojarasca, humedad) y el musgo. */
export const ARCH_SURF = {
  galerias: { id: 32, tile: 3, wall: { m: 'caliza', tint: 0xeee6d8, scale: 1.25 }, floor: { m: 'pedregoso', tint: 0xddd0bc, scale: 1.2 }, moss: 0.35 },
  colosos: { id: 33, tile: 3, wall: { m: 'arenisca', tint: 0xf0e4d0, scale: 2.4 }, floor: { m: 'losas', tint: 0xc8bcac, scale: 1.6 }, moss: 0.2 },
  verdugo: { id: 34, tile: 8, wall: { m: 'piedra_oscura', tint: 0xa8a6a8, scale: 1.7 }, floor: { m: 'grava', tint: 0xa09890, scale: 1.1 }, moss: 0.06 },
  murallas: { id: 35, tile: 8, wall: { m: 'sillar', tint: 0xc4c2bc, scale: 1.8 }, floor: { m: 'losas', tint: 0xa8a29a, scale: 1.3 }, moss: 0.12 },
  distrito: { id: 36, tile: 3, wall: { m: 'mamposteria', tint: 0xe2d8c8, scale: 1.3 }, floor: { m: 'adoquin', tint: 0xc8c0b0, scale: 1.2 }, moss: 0.3 },
  raices: { id: 37, tile: 9, wall: { m: 'roca_musgo', tint: 0xc4cfb4, scale: 1.7 }, floor: { m: 'hojarasca', tint: 0xd0c8b4, scale: 1.0 }, moss: 1.4 },
  bosquehundido: { id: 38, tile: 10, wall: { m: 'roca_musgo', tint: 0x8fa082, scale: 1.7 }, floor: { m: 'hojarasca', tint: 0xa4ac92, scale: 1.0 }, ceil: { m: 'roca', tint: 0x4a4e46, scale: 2.0 }, moss: 2.0 },
};

/** Calidad de las superficies según el perfil (o el ajuste «Texturas»):
    res = tamaño de las fotos · std = material físico (rugosidad y oclusión) ·
    noTile = antirrepetición en el sombreador · budget = MB de vídeo para fotos grandes. */
export const SURF_LEVELS = {
  bajo: { res: '512', std: false, noTile: false, arm: false, budget: 64 },
  medio: { res: '1k', std: false, noTile: false, arm: false, budget: 160 },
  alto: { res: '1k', std: true, noTile: true, arm: true, budget: 240 },
  ultra: { res: '2k', std: true, noTile: true, ntGrad: true, arm: true, budget: 480 },
};
