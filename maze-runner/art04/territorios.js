import { sectorByN } from '../src/sectors.js';
import { zones, camps, halls, champions, bosses, fauna, treasures } from './registro.js';
export const steps = ['cerrada', 'pendiente', 'preparada', 'abierta', 'derrotado', 'desbloqueado'];
export const habitats = [
  // piedra, estrato, plantas, niebla, densidad, luz de acento, altura
  [0x887e61, 0x645738, 0x67913b, 0x9eb7a2, 0.048, 0x9be889, 5],
  [0xb69f7c, 0x71664a, 0x598336, 0xb6c9bf, 0.038, 0xffaf54, 7],
  [0x6a7260, 0x51483a, 0x9c9b57, 0x749e98, 0.063, 0x7affea, 4],
  [0x46445d, 0x473d4f, 0x638bdd, 0x535377, 0.064, 0x52ccee, 9],
  [0x706963, 0x847367, 0x7b773c, 0x9e9fa8, 0.042, 0xff6035, 10],
  [0xda9862, 0xcb9964, 0xa29954, 0xffd5a5, 0.044, 0x35ebe2, 6],
  [0x8ba9c0, 0xdedff2, 0x638690, 0xc0dce8, 0.056, 0x6cddff, 8],
  [0x3e3134, 0x433833, 0xbd5032, 0x8f4b39, 0.059, 0xff521a, 9],
];
export function territory(id, rest, biomes, hall, numbers = []) {
  return {
    id,
    rest: camps[rest].id,
    hall: halls[hall].id,
    guardian: bosses[hall].id,
    states: steps,
    sectors: biomes.map((b, i) => ({
      base: numbers[i] ? sectorByN(numbers[i]).id : null,
      biome: zones[b].id,
      landmark: zones[b].name,
      alpha: champions[(i + hall * 3) % 12].id,
      den: fauna[18 + ((b + i) % 12)].id,
      discovery: treasures[(i + hall * 2) % 11].id,
    })),
  };
}
// Propuestas de arte. Sólo el primer nivel tiene correspondencias con el mapa actual.
export const territories = [
  territory('I', 0, [0, 4, 0, 1, 2, 4, 0, 1], 0, [1, 2, 3, 4, 5, 6, 7, 8]),
  territory('II', 2, [1, 2, 3], 1),
  territory('III', 4, [5, 4, 6, 3], 2),
  territory('IV', 3, [6, 7], 3),
];
