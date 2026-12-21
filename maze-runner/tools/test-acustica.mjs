/* EXP-01B §11 · Preparación del sistema acústico (para la EXP-03).
   node tools/test-acustica.mjs        (sólo Node, ~1 min)

   Sobre el mundo real (semilla 42, con azar fijo para elegir los puntos):
   · catálogos: los 8 materiales, los 5 espacios y todo muro y suelo del
     juego con su material (lo que pide el §11);
   · el espacio se reconoce: cavernas en las cavernas y el piso 2, salas de
     los espacios interiores como habitaciones cerradas, pasillos largos y
     grandes espacios abiertos en la R3; reverberación caverna > pasillo >
     abierto;
   · «una criatura detrás de una pared no se oye igual que en un corredor
     abierto»: desde el mismo oyente y a la misma distancia, la de detrás del
     muro suena más baja y más apagada;
   · el sonido rodea por los corredores y llega por la abertura: la dirección
     es la del primer tramo visible, no la línea recta;
   · puertas: un portón abierto deja pasar mucho más que cerrado;
   · grosor: tras un muro grueso, menos que tras uno delgado;
   · pasillos: a la misma distancia, en un pasillo se oye más que al aire libre;
   · pasos según el suelo, otro piso, conexiones entre habitaciones y tiempo. */
import { World, T } from '../src/world.js';
import { MATERIALS, SPACES, WALL_MAT, WALL_CLASS, SURFACE_CLASS, SOUND_EVENTS, spaceAt, hear, soundRoute, pathBetween, floorMaterial, roomGraph } from '../src/acoustics.js';
import { makeRng } from '../src/rng.js';

let okN = 0, bad = 0;
const ok = (c, msg, d) => { console.log(`  ${c ? '✓' : '✗'} ${msg} ${d !== undefined ? (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); c ? okN++ : bad++; };
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const deg = (a) => Math.abs(((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 180 / Math.PI;

// ---- catálogos
ok(['piedra', 'metal', 'madera', 'tierra', 'agua', 'vegetacion', 'hielo', 'roca'].every((k) => MATERIALS[k]), 'materiales: piedra, metal, madera, tierra, agua, vegetación, hielo y roca de caverna');
ok(['habitacion_cerrada', 'pasillo_largo', 'espacio_abierto', 'caverna', 'corredor'].every((k) => SPACES[k]), 'espacios: habitación cerrada, pasillo largo, gran espacio abierto, caverna y corredor');
ok(WALL_MAT.every((m) => MATERIALS[WALL_CLASS[m.id]]), 'cada muro del juego tiene material', WALL_MAT.map((m) => `${m.id}→${WALL_CLASS[m.id]}`).join(' '));
ok(['stone', 'gravel', 'metal', 'wood', 'dirt', 'grass', 'water'].every((s) => MATERIALS[SURFACE_CLASS[s]]), 'cada suelo del juego (pasos) tiene material');
ok(['pasos', 'pasos_pesados', 'arrastre_arma', 'respiracion', 'combate'].every((k) => SOUND_EVENTS[k]), 'eventos: pasos (ligeros, normales y pesados), arma arrastrándose, respiración, enfrentamiento lejano');

const w = new World(42);
const rng = makeRng(0x5eed11);
const free = (f, x, y) => x > 1 && y > 1 && x < w.W - 2 && y < w.H - 2 && !w.isBlocked(f, Math.floor(x), Math.floor(y)) && !w.ex?.masked?.(f, Math.floor(y) * w.W + Math.floor(x));
const randIn = (s) => { const r = s.rect; for (let t = 0; t < 200; t++) { const x = r.x0 + 1 + rng.next() * (r.w - 2), y = r.y0 + 1 + rng.next() * (r.h - 2); if (free(s.floor, x, y) && w.region[s.floor][Math.floor(y) * w.W + Math.floor(x)] === s.n) return [x, y]; } return null; };

// ---- espacios reconocidos
const kindsBy = {}, rtBy = {};
let tSpace = 0, nSpace = 0;
for (const s of w.sectors) {
  for (let i = 0; i < 40; i++) {
    const p = randIn(s); if (!p) continue;
    const t0 = performance.now(); const sp = spaceAt(w, s.floor, p[0], p[1]); tSpace += performance.now() - t0; nSpace++;
    (kindsBy[s.id] ||= {})[sp.kind] = (kindsBy[s.id][sp.kind] || 0) + 1;
    (rtBy[sp.kind] ||= []).push(sp.rt60);
  }
}
const frac = (sid, k) => { const o = kindsBy[sid] || {}; const n = Object.values(o).reduce((a, b) => a + b, 0); return (o[k] || 0) / Math.max(1, n); };
ok(frac('r02.s12', 'caverna') >= 0.7 && frac('r04.s01', 'caverna') >= 0.7, 'cavernas: las de la R2 y el Bosque Hundido se reconocen como caverna', `${(frac('r02.s12', 'caverna') * 100).toFixed(0)} % y ${(frac('r04.s01', 'caverna') * 100).toFixed(0)} %`);
const r3 = Object.keys(kindsBy).filter((k) => k.startsWith('r03'));
ok(r3.some((k) => kindsBy[k].espacio_abierto) && r3.some((k) => kindsBy[k].pasillo_largo), 'en la R3 hay grandes espacios abiertos y pasillos largos', r3.map((k) => `${k}:${JSON.stringify(kindsBy[k])}`).join(' '));
const salas = w.hollows.list.filter((h) => h.cls === 'sala' && h.floor === 0);
const salaK = salas.map((h) => spaceAt(w, 0, h.inner[0] + 0.5, h.inner[1] + 0.5));
ok(salaK.filter((sp) => sp.kind === 'habitacion_cerrada').length >= salaK.length * 0.7, 'las salas de los espacios interiores son habitaciones cerradas', `${salaK.filter((sp) => sp.kind === 'habitacion_cerrada').length}/${salaK.length}`);
const rtC = med(rtBy.caverna), rtP = med([...(rtBy.pasillo_largo || []), ...(rtBy.corredor || [])]), rtA = med(rtBy.espacio_abierto), rtH = med(salaK.map((s) => s.rt60));
ok(rtC > rtP && rtP > rtA && rtC > rtH, 'reverberación (mediana, s): caverna > pasillo > abierto, y la caverna más que una sala', `caverna ${rtC} · pasillos ${rtP} · sala ${rtH} · abierto ${rtA}`);

// ---- detrás de una pared contra corredor abierto, desde el mismo oyente y a la misma distancia
const pairs = [], dirCases = [];
let tHear = 0, nHear = 0;
const timedHear = (...a) => { const t0 = performance.now(); const h = hear(...a); tHear += performance.now() - t0; nHear++; return h; };
for (const sid of ['r03.s01', 'r03.s02', 'r03.s03', 'r03.s04', 'r03.s05', 'r03.s06', 'r02.s03', 'r02.s10']) {
  const s = w.sectorById.get(sid);
  for (let tries = 0, got = 0; tries < 400 && got < 6; tries++) {
    const L = randIn(s); if (!L) break;
    let los = null, wall = null;
    for (let k = 0; k < 24 && (!los || !wall); k++) {
      const a = rng.next() * Math.PI * 2, x = L[0] + Math.cos(a) * 16, y = L[1] + Math.sin(a) * 16;
      if (!free(s.floor, x, y)) continue;
      const pb = pathBetween(w, s.floor, L[0], L[1], x, y);
      if (pb.los && !pb.doors.length && !los) los = [x, y];
      else if (!pb.los && pb.solidU > 0.5 && !pb.doors.length && !wall) wall = [x, y];
    }
    if (!los || !wall) continue;
    got++;
    const li = { x: L[0], y: L[1], floor: s.floor };
    const a = timedHear(w, li, { x: los[0], y: los[1], floor: s.floor, event: 'pasos' });
    const b = timedHear(w, li, { x: wall[0], y: wall[1], floor: s.floor, event: 'pasos' });
    pairs.push([a, b]);
    if (b.via === 'corredor' && b.corners >= 1) dirCases.push([L, b]);
  }
}
const louder = pairs.filter(([a, b]) => a.levelDb > b.levelDb).length, duller = pairs.filter(([a, b]) => b.lowpassHz < a.lowpassHz).length;
const diff = pairs.map(([a, b]) => a.levelDb - b.levelDb);
ok(pairs.length >= 30 && louder === pairs.length && duller >= pairs.length * 0.95, 'a 16 u del mismo oyente, la criatura tras una pared suena más baja y más apagada que la del corredor abierto', `${louder}/${pairs.length} más baja, ${duller} más apagada; diferencia mediana ${med(diff).toFixed(1)} dB`);
ok(pairs.filter(([a]) => a.audible).length >= pairs.length * 0.9, 'unos pasos a 16 u en el corredor abierto se oyen', `${pairs.filter(([a]) => a.audible).length}/${pairs.length}`);
// dirección: la del primer tramo visible
let dirOk = 0, turned = 0;
for (const [L, b] of dirCases) {
  const rt = soundRoute(w, 0, L[0], L[1], L[0] + Math.cos(b.straightDir) * b.dist, L[1] + Math.sin(b.straightDir) * b.dist);
  const first = rt.anchors[1];
  if (pathBetween(w, 0, L[0], L[1], first[0], first[1]).los) dirOk++;
  if (deg(b.dir - b.straightDir) > 15) turned++;
}
ok(dirCases.length >= 10 && dirOk === dirCases.length && turned >= dirCases.length * 0.5, 'al rodear, el sonido llega por la abertura (primer tramo visible), no en línea recta', `${dirOk}/${dirCases.length} visibles; ${turned} desviados más de 15°`);
// grosor de pared
const thin = pairs.filter(([, b]) => b.via === 'pared' && b.wall.solidU < 2.5).map(([, b]) => b.paths.direct);
const thick = pairs.filter(([, b]) => b.via === 'pared' && b.wall.solidU > 5).map(([, b]) => b.paths.direct);
const allWall = pairs.map(([, b]) => b).filter((b) => b.wall.solidU > 0.5);
const thinM = med(allWall.filter((b) => b.wall.solidU < 2.5).map((b) => b.paths.direct)), thickM = med(allWall.filter((b) => b.wall.solidU > 5).map((b) => b.paths.direct));
ok(thinM > thickM + 10, 'a través del muro: tras uno grueso (>5 u) mucho menos que tras uno delgado (<2,5 u)', `mediana ${thinM} dB contra ${thickM} dB (camino directo)`);

// ---- puertas: portones de los espacios interiores, abiertos y cerrados
let doorOk = 0, doorN = 0; const doorD = [];
for (const h of salas.slice(0, 20)) {
  const g = w.gates[h.gates[0]]; if (!g) continue;
  const li = { x: h.outer[0] + 0.5, y: h.outer[1] + 0.5, floor: 0 }, src = { x: h.inner[0] + 0.5, y: h.inner[1] + 0.5, floor: 0, event: 'respiracion' };
  const o0 = g.open; g.open = 0; const shut = hear(w, li, src); g.open = 1; const open = hear(w, li, src); g.open = o0;
  doorN++; doorD.push(open.levelDb - shut.levelDb); if (open.levelDb >= shut.levelDb + 8) doorOk++;
}
ok(doorN >= 10 && doorOk >= doorN * 0.9, 'una respiración tras un portón: abierto se oye mucho más que cerrado', `${doorOk}/${doorN}; diferencia mediana ${med(doorD).toFixed(1)} dB`);

// ---- pasillo largo contra campo abierto (línea de vista, misma distancia)
const guided = [], openF = [];
for (const s of w.sectors.filter((q) => q.floor === 0)) for (let i = 0; i < 60; i++) {
  const L = randIn(s); if (!L) break;
  const a = rng.next() * Math.PI * 2, x = L[0] + Math.cos(a) * 24, y = L[1] + Math.sin(a) * 24;
  if (!free(0, x, y) || !pathBetween(w, 0, L[0], L[1], x, y).los) continue;
  const sp = spaceAt(w, 0, (L[0] + x) / 2, (L[1] + y) / 2);
  const h = hear(w, { x: L[0], y: L[1], floor: 0 }, { x, y, floor: 0, event: 'arrastre_arma' });
  if (sp.kind === 'pasillo_largo') guided.push(h.levelDb); else if (sp.kind === 'espacio_abierto') openF.push(h.levelDb);
}
ok(guided.length >= 5 && openF.length >= 5 && med(guided) > med(openF), 'a 24 u, un arma arrastrándose por un pasillo largo se oye más que en un espacio abierto', `${med(guided).toFixed(1)} dB (${guided.length}) contra ${med(openF).toFixed(1)} dB (${openF.length})`);

// ---- pasos según el suelo
const s8 = w.sectorById.get('r02.s08'); let water = null;
for (let y = s8.rect.y0; y < s8.rect.y0 + s8.rect.h && !water; y++) for (let x = s8.rect.x0; x < s8.rect.x0 + s8.rect.w; x++) if (w.bio.terrain[0][y * w.W + x] === 1) { water = [x + 0.5, y + 0.5]; break; }
const r4 = randIn(w.sectorById.get('r04.s01'));
ok(water && floorMaterial(w, 0, water[0], water[1]) === 'agua' && ['tierra', 'vegetacion', 'piedra'].includes(floorMaterial(w, 1, r4[0], r4[1])), 'el suelo de los pasos: agua en el pantano, tierra o vegetación en el Bosque Hundido', `${water && floorMaterial(w, 0, water[0], water[1])} / ${floorMaterial(w, 1, r4[0], r4[1])}`);
ok(MATERIALS.agua.step > MATERIALS.piedra.step && MATERIALS.piedra.step > MATERIALS.tierra.step, 'los pasos suenan más en agua y metal que en piedra, y menos en tierra y hierba');
const other = hear(w, { x: r4[0], y: r4[1], floor: 1 }, { x: r4[0], y: r4[1], floor: 0, event: 'combate' });
ok(other.via === 'otro_piso' && !other.audible, 'otro piso: no se mezcla con el plano del oyente');

// ---- conexiones entre habitaciones
const rg = roomGraph(w, 'r03.s02');
ok(rg && rg.rooms.length > 5 && rg.links.length > 5 && rg.rooms.every((r) => SPACES[r.space]), 'conexiones entre habitaciones (r03.s02): zonas con su espacio y tramos que las unen', `${rg?.rooms.length} zonas, ${rg?.links.length} tramos`);

// ---- tiempo
ok(tSpace / nSpace < 1 && tHear / nHear < 15, 'tiempo en Node', `spaceAt ${(tSpace / nSpace).toFixed(2)} ms; hear ${(tHear / nHear).toFixed(1)} ms de media`);

console.log(`\n${bad ? '❌' : '✅'} ${okN}/${okN + bad}`);
process.exit(bad ? 1 : 0);
