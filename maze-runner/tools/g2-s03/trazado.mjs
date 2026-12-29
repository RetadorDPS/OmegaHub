/* G2 · S03 · Trazado de prueba DETERMINISTA (interfaz v1 de CONTRATO.md) mientras llega el mundo de Claude 1.
   Sólo para tools/: no se importa en el juego. Cada zona se compone para la cámara diagonal (azimut 45°, mirando a −x −y),
   con el héroe en `foco`. Sirve también de muestra de qué piezas acepta la vista y cómo se orientan. */
const O = { avenue: [0, 0], garden: [90, 0], galleries: [180, 0], shelter: [0, 90], crossing: [90, 90], arena: [190, 100] };
export const ZONAS = Object.keys(O);
export function trazado(seed = 1234) {
  const pieces = [], anchors = []; let z, ox, oy, n = 0;
  const A = (kind, x, y, q = {}) => { const p = { id: q.id || `${z}-${kind}-${n++}`, zone: z, kind, x: ox + x, y: oy + y, h: 0, yaw: 0, ...q }; pieces.push(p); return p.id; };
  const zona = (k) => { z = k; [ox, oy] = O[k]; n = 0; }; const foco = (x, y, extra = {}) => anchors.push({ id: z + '-foco', zone: z, kind: 'focus', x: ox + x, y: oy + y, h: 0, yaw: Math.PI * .15, ...extra });
  const W = Math.PI / 2, N = 0, S = Math.PI, OE = -W, E = W; void S; void E;   // yaw: el frente mira a (−sen, cos): 0 → +y (sur), π/2 → −x (oeste), −π/2 → +x (este), π → −y (norte)

  zona('avenue'); foco(0, 0);
  A('floor', -4, 1, { width: 38, depth: 32 }); A('ring', 0, 0, { id: 'av-anillo', width: 13.6 });
  A('floor', 2, -21, { width: 9, depth: 14 }); A('strip', -1.6, -20, { width: 13, depth: .42, yaw: W }); A('strip', 4.6, -20, { width: 13, depth: .42, yaw: W }); A('strip', -2.2, 11.5, { width: 10, depth: .55, yaw: W }); A('strip', 2.4, 11.5, { width: 10, depth: .55, yaw: W }); A('strip', -14, -3.3, { width: 14, depth: .36 }); A('strip', -14, 1.7, { width: 14, depth: .36 });
  A('gate', 1.5, -10, { id: 'av-porton', width: 7, depth: 1.8, height: 7.6, open: .92 });
  A('wall', -7.6, -10, { id: 'av-n', width: 11.2, depth: 1.3, height: 5.2 }); A('buttress', -4.9, -9.2, { width: 1.5, depth: 1.5, height: 6.4 }); A('wall', 8.4, -10, { id: 'av-ne', width: 6.8, depth: 1.3, height: 5.2 });
  A('statue', -3.0, -8.2, { width: 2.7, depth: 2.7, height: 6.9 }); A('statue', 6.2, -8.0, { width: 2.7, depth: 2.7, height: 6.9 });
  A('winch', -7.6, -6.9, { id: 'av-torno', width: 3.5, height: 2.1, yaw: -.10 }); A('rubble', -10.2, -7.2, { width: 2, depth: 1.6 }); A('rubble', -5.2, -7.0, { width: 1.0, depth: .8 });
  A('buttress', -11.2, -4.4, { width: 1.9, depth: 1.9, height: 6 }); A('wall', -12.4, -7.4, { id: 'av-o', width: 5, depth: 1.3, height: 5.2, yaw: OE }); A('wall', -17, -4.6, { id: 'av-callen', width: 10.4, depth: 1.2, height: 5.2 }); A('niche', -15.2, -3.95, { width: 2.0, depth: .5, height: 3.3, surfaceId: 'av-callen' }); A('niche', -18.6, -3.95, { width: 2.0, depth: .5, height: 3.3, surfaceId: 'av-callen' });
  A('banner', -11.2, -3.32, { width: 1.15, height: 4.7, length: 3.3 });
  A('wall', -10.6, 6.6, { id: 'av-so', width: 9.2, depth: 1.4, height: 4.8, yaw: OE }); A('buttress', -10.4, 2.6, { width: 1.9, depth: 1.9, height: 5.4 }); A('banner', -9.8, 5.8, { width: 1.3, height: 4.0, length: 3.1, yaw: OE, surfaceId: 'av-so' }); A('wall', -16, 2.6, { id: 'av-calles', width: 9.4, depth: 1.2, height: 4.6 });
  for (const [x, y] of [[-9.4, -2.2], [-8.2, 3.2], [4.0, -7.4], [7.6, -4.9], [3.6, 7.2]]) A('brazier', x, y, { width: .72, height: 1.35 });
  A('wall', 9.4, -2.2, { id: 'av-e1', width: 12.8, depth: 1.3, height: 4.4, yaw: W }); A('buttress', 9.2, 4.6, { width: 1.8, depth: 1.8, height: 5 }); A('wall', 6.9, 7.6, { id: 'av-se', width: 5.4, depth: 1.3, height: 4.2 }); A('wall', 4.6, 10.8, { id: 'av-s', width: 6.6, depth: 1.3, height: 4.2, yaw: W });
  A('tree', -14.6, 6.4, { width: 6, height: 8.4 }); A('tree', -20.6, -7.6, { width: 6, height: 9 }); A('plant', -6.8, -8.4, { width: 2, depth: 1 }); A('plant', -9, 8, { width: 1.6 }); A('plant', 7.6, 5.8, { width: 1.8 });

  zona('garden'); foco(0, 0);
  A('water', 0, -1, { id: 'ja-agua', width: 25, depth: 23, height: .75, h: -.22 }); A('ring', 0, 0, { id: 'ja-anillo', width: 9.4 });
  A('floor', 0, 9.2, { width: 3.6, depth: 10 }); A('floor', 9.2, 0, { width: 10, depth: 3.2 }); A('strip', -1.4, 9.2, { width: 9.4, depth: .3, yaw: W }); A('strip', 1.4, 9.2, { width: 9.4, depth: .3, yaw: W });
  A('wall', -6.6, -12, { id: 'ja-n1', width: 11, depth: 1.6, height: 5.6 }); A('arch', .9, -12, { width: 4, depth: 1.6, height: 6 }); A('wall', .9, -13.4, { width: 4, depth: 1, height: 5.4, dark: true, dress: false }); A('wall', -13.4, -1.6, { width: 4, depth: 1, height: 5, yaw: OE, dark: true, dress: false }); A('waterfall', .9, -11.3, { width: 2.3, height: 4.3, depth: 1.0, h: -.22 }); A('wall', 7, -12, { id: 'ja-n2', width: 8.2, depth: 1.6, height: 5.6 });
  A('wall', -12, -7.4, { id: 'ja-o1', width: 7.6, depth: 1.6, height: 5.2, yaw: OE }); A('arch', -12, -1.6, { width: 4, depth: 1.6, height: 5.6, yaw: OE }); A('waterfall', -11.3, -1.6, { width: 2.3, height: 4.0, depth: 1.0, h: -.22, yaw: OE }); A('wall', -12, 5.4, { id: 'ja-o2', width: 10, depth: 1.6, height: 5.2, yaw: OE });
  A('tree', -10, -10, { width: 7.5, height: 9.5, wisteria: true, h: 0 }); A('tree', 9.6, -9.4, { width: 6.5, height: 8.5 }); A('tree', -9.6, 9.4, { width: 6.5, height: 8 }); A('floor', -9.4, -9.4, { width: 4.4, depth: 4.4, surfaceId: 'grass' }); A('floor', 9.2, -9, { width: 5, depth: 5, surfaceId: 'grass' }); A('floor', -9, 9.2, { width: 5, depth: 5, surfaceId: 'grass' });
  for (const [x, y, w, c] of [[-7.6, -4.6, 1.8, 3], [-4.2, -8.4, 1.5, 3], [5.0, -8.2, 1.7, 4], [7.4, -4.6, 1.2, 3], [-8, 4.6, 1.6, 3], [-4.6, 7.6, 1.3, 4], [6.6, 4.4, 1.2, 3]]) A('rock', x, y, { width: w, height: w * .75, count: c, h: -.3 });
  for (const [x, y, w] of [[-5.6, -5.4, 3], [4.4, -5.8, 2.6], [-6.8, 1.6, 2.6], [5.8, 5.0, 2.8], [-3.6, 5.8, 2.4]]) A('lily', x, y, { width: w, h: -.21 }); for (const [x, y] of [[-8.6, -2.8], [3.4, -9.4], [-9.4, 6.8], [9, -5.6], [-6.4, 7.4], [8.2, 3.2]]) A('reeds', x, y, { width: 1.4, height: 1.3, h: -.15 });
  for (const [x, y, w] of [[-8.6, -8, 2.6], [8, -7.6, 2.6], [-7.6, 8.4, 2.6], [10.6, 2.6, 2], [2.8, 9, 1.4], [-2.8, 11, 1.6]]) A('plant', x, y, { width: w, height: .8 });
  A('shaft', -5, -7, { height: 8.5, yaw: .8 }); A('shaft', 2, -5, { height: 8, yaw: .8 }); A('wall', 12.6, 7, { id: 'ja-e', width: 9, depth: 1.4, height: 4.4, yaw: W }); A('wall', 7.6, 12.2, { id: 'ja-s', width: 9, depth: 1.4, height: 4.2 }); A('brazier', 2.6, 6.2, { width: .6, height: 1.2 }); A('brazier', 6.4, -2.4, { width: .6, height: 1.2 });

  zona('galleries'); foco(2.6, 4.6);
  A('floor', 0, 0, { width: 32, depth: 30 }); A('bridge', -2, -6.6, { id: 'ga-puente', width: 21, depth: 3.6, h: 3.4, height: .6, arches: 3, rails: false });
  A('balustrade', -8.9, -4.95, { width: 7.2, h: 3.4 }); A('balustrade', 4.9, -4.95, { width: 7.2, h: 3.4 }); A('balustrade', -2, -8.25, { width: 21, h: 3.4 });
  A('stairs', -2, -1.5, { id: 'ga-escalera', width: 6, depth: 6.6, height: 3.4 }); for (const s of [-1, 1]) A('balustrade', -2 + s * 3.2, -1.5, { width: 6.6, yaw: OE, slope: 3.4, h: 1.7, height: 1, id: 'ga-pas' + s });
  A('wall', -9.5, -12, { id: 'ga-n', width: 14, depth: 1.5, height: 6.6 }); A('arch', -.2, -12, { width: 4.6, depth: 1.6, height: 6.8 }); A('wall', 7.4, -12, { id: 'ga-n2', width: 10.6, depth: 1.5, height: 6.6 }); A('wall', -14, -2, { id: 'ga-o', width: 20, depth: 1.5, height: 6.2, yaw: OE });
  for (const y of [-2.6, 1.4, 5.4]) { A('column', -10.4, y, { width: 1.0, height: 4.4 }); A('niche', -13.15, y + 2, { width: 2.4, depth: .5, height: 3.8, yaw: OE, surfaceId: 'ga-o' }); }
  for (const x of [-9.6, 6]) A('banner', x, -4.72, { width: 1.25, h: 0, height: 3.2, length: 2.7, tone: 'granate' }); A('banner', -13.2, -4.8, { width: 1.4, height: 5.4, length: 3.8, yaw: OE, tone: 'granate', surfaceId: 'ga-o' }); A('banner', 4.6, -11.2, { width: 1.4, height: 5.8, length: 3.6, tone: 'granate', surfaceId: 'ga-n2' });
  A('vine', 8.6, -4.72, { width: 2.8, height: 3.5, length: 2.8, tone: 'rojo' }); A('vine', -13.2, 6.2, { width: 3.6, height: 6.2, length: 5, yaw: OE, tone: 'rojo', surfaceId: 'ga-o' }); A('vine', -6.6, -11.2, { width: 3.4, height: 6.6, length: 4.6, tone: 'rojo', surfaceId: 'ga-n' });
  for (const [x, y] of [[-7.0, -4.75], [3.0, -4.75]]) A('lantern', x, y, { height: 2.5, depth: .6 }); A('lantern', -3.0, -11.1, { height: 3, depth: .6 }); A('lantern', 2.6, -11.1, { height: 3, depth: .6 });
  A('column', 7.4, 3.4, { width: 1.1, height: 4.6 }); A('column', 3.0, 8.6, { width: 1.1, height: 4.6 }); A('rubble', 6.4, -2.2, { width: 2.4 }); A('rubble', -7, 4, { width: 1.6 }); A('strip', 0, 5.4, { width: 22, depth: .42 }); A('wall', 11.4, -3, { id: 'ga-e', width: 12, depth: 1.4, height: 4.8, yaw: W }); A('wall', 7.4, 10.4, { id: 'ga-s', width: 9, depth: 1.4, height: 4.6 }); A('brazier', 2.6, 1.0, { id: 'ga-b', width: .7, height: 1.3 }); A('brazier', -6.6, 1.6, { width: .7, height: 1.3 });
  A('winch', 8.0, -9.6, { width: 3, height: 1.9 });

  zona('shelter'); foco(.6, .6);
  A('floor', 0, 0, { width: 26, depth: 26, surfaceId: 'stone' }); const m = { depth: 1.5, height: 3.4, moss: .85 };
  A('wall', -1, -5.4, { id: 're-n', width: 13, ...m, dress: false }); A('wall', -6.4, 0, { id: 're-o', width: 9.6, ...m, yaw: OE, dress: false }); A('wall', -2.4, 5.4, { id: 're-s', width: 7, ...m, dress: false }); A('wall', 5.8, -2.6, { id: 're-e', width: 5.4, ...m, yaw: W, dress: false }); A('wall', 5.0, 5.4, { id: 're-s2', width: 3.0, ...m, dress: false }); A('wall', 5.8, 3.8, { id: 're-e2', width: 2.2, ...m, yaw: W, dress: false });
  A('rock', 1.6, 5.6, { width: 1.3, height: 2.6 }); A('rock', 3.5, 5.4, { width: 1.2, height: 2.3 }); A('rubble', 2.6, 6.6, { width: 1.6 });
  A('wall', -12, -4, { id: 're-x1', width: 14, ...m, yaw: W }); A('wall', -4, -11, { id: 're-x2', width: 14, ...m }); A('wall', 11, -2, { id: 're-x3', width: 12, ...m, yaw: W }); A('wall', 8, 10.6, { id: 're-x4', width: 9, ...m }); A('wall', -8, 10.4, { id: 're-x5', width: 9, ...m }); A('tree', -9, 7.4, { width: 5, height: 6.5, tone: 'noche' }); A('tree', 8.6, -8.6, { width: 6, height: 7, tone: 'noche' });
  A('campfire', .8, -1.0, { width: 1.5 }); A('rug', -2.2, 1.6, { width: 3.4, depth: 2.5, moss: 0 }); A('table', -3.4, -3.6, { width: 2.3, depth: 1.15, height: .82 }); A('stool', -2.3, -2.3, {}); A('bed', -4.9, 1.4, { width: 1.15, depth: 2.3 }); A('shelf', 2.6, -4.45, { width: 2.2, height: 2.0, depth: .42 }); A('bag', 3.6, 2.4, { width: .62, yaw: .5 }); A('banner', -.6, -4.6, { width: 1.1, height: 2.9, length: 2.2, tone: 'verde', surfaceId: 're-n' }); A('lantern', -5.6, -1.6, { height: 2.4, yaw: OE, depth: .5 }); A('lantern', 4.6, -4.3, { height: 2.4, depth: .5 }); A('lantern', -4.4, 3.6, { standing: true, height: 0 }); for (const [x, y] of [[8, 6.8], [-9, -8], [9, 1], [7, 8.4]]) A('plant', x, y, { width: 2, height: .7, tone: 'noche' });

  zona('crossing'); foco(0, .8);
  A('floor', 0, 0, { width: 34, depth: 34, surfaceId: 'cobble' }); A('ring', 0, 0, { width: 6, brass: false }); for (const [a, b, id] of [[-1, -1, 'no'], [1, -1, 'ne'], [-1, 1, 'so'], [1, 1, 'se']]) { const c = a > 0 && b > 0 ? 4.0 : 5.6; A('wall', a * 9.6, b * 4.4, { id: 'cr-h' + id, width: 11, depth: 1.5, height: c }); A('wall', a * 4.4, b * 9.6, { id: 'cr-v' + id, width: 11, depth: 1.5, height: c, yaw: a < 0 ? OE : W }); A('buttress', a * 4.5, b * 4.5, { id: 'cr-b' + id, width: 2, depth: 2, height: c + .9 }); }
  A('relief', -4.5, -3.42, { width: 1.9, height: 3.4 }); A('firebowl', -7.6, -3.65, { width: .8, height: 3.0, depth: .8, surfaceId: 'cr-hno' }); A('firebowl', -3.65, -8, { width: .8, height: 3.0, depth: .8, yaw: OE, surfaceId: 'cr-vno' }); A('firebowl', 7.6, -3.65, { width: .8, height: 3.0, depth: .8, surfaceId: 'cr-hne' }); A('firebowl', -3.65, 8, { width: .8, height: 3.0, depth: .8, yaw: OE, surfaceId: 'cr-vso' });
  A('arch', 0, -10.6, { width: 7.2, depth: 1.5, height: 6.6 }); A('rubble', 3.4, -6.4, { width: 1.6 }); A('rubble', -6, 3.2, { width: 1.4 }); A('banner', 4.5, -3.42, { width: 1.1, height: 4.6, length: 3, tone: 'granate' });

  zona('arena'); foco(3.4, 3.4);
  A('floor', 0, 0, { width: 58, depth: 58 }); A('ring', 0, 0, { id: 'pl-anillo', width: 27 }); A('portcullis', -2, -17.4, { id: 'pl-rastrillo', width: 9, depth: 2, height: 9.4 }); A('wall', -13.4, -17.4, { id: 'pl-n1', width: 14, depth: 1.8, height: 6.8 }); A('wall', 9.6, -17.4, { id: 'pl-n2', width: 14.6, depth: 1.8, height: 6.8 }); A('wall', -17.4, -4, { id: 'pl-o', width: 26, depth: 1.8, height: 6.4, yaw: OE }); A('wall', 17.4, -4, { id: 'pl-e', width: 26, depth: 1.8, height: 4.8, yaw: W }); A('wall', 0, 17.4, { id: 'pl-s', width: 30, depth: 1.8, height: 4.6 });
  A('drum', -9.6, -13.6, { width: 3, height: 3.4, surfaceId: 'pl-rastrillo', chainTo: [4.6, 6.4, -3.2] }); A('drum', 5.8, -13.6, { width: 3, height: 3.4, surfaceId: 'pl-rastrillo', chainTo: [-4.8, 6.4, -3.2] });
  for (const [x, y] of [[-9.8, -9.8], [8.6, -9.8], [-9.8, 8.6], [10.6, 7.6], [-13.8, -1], [0, -13.6]]) A('brazier', x, y, { width: 1.7, height: 1.6 }); for (const [x, y, w] of [[-13.6, -16.4, N], [-7.4, -16.4, N], [4.4, -16.4, N], [9.6, -16.4, N]]) A('banner', x, y, { width: 1.6, height: 6, length: 4.4, yaw: w, tone: 'granate' }); for (const y of [-11, -5, 5]) A('banner', -16.4, y, { width: 1.6, height: 5.6, length: 4, yaw: OE, tone: 'granate', surfaceId: 'pl-o' });
  A('tree', -14.6, -14.4, { width: 7, height: 9, tone: 'rojo' }); A('tree', 14.4, -14, { width: 6.5, height: 8.4, tone: 'rojo' }); for (const [x, y] of [[-15.8, -8], [-15.8, 2], [13.4, -15.8]]) A('column', x, y, { width: 1.3, height: 7 }); A('rubble', 13, -6, { width: 2.4 }); A('rubble', -14, 7, { width: 2 });
  return { seed, version: 'prueba-1', dist: { arena: 26, crossing: 19 }, zones: ZONAS.map((id) => ({ id, x: O[id][0], y: O[id][1] })), pieces, anchors };
}
/** criaturas reales del juego para la escala y la lectura de cada escena: [cargador, id, x, y, rumbo, escala] relativos a la zona */
export const ACTORES = {
  avenue: [['fauna', 'lobo', -12.6, -1.6, 0.35, 1], ['fauna', 'lobo', -14.8, -.2, .1, 1]],
  garden: [['fauna', 'ciervo', -8.6, 7.2, -.7, 1], ['fauna', 'ciguena', 5.2, -4.2, 2.4, 1], ['fauna', 'leopardo', 10.6, -1.2, 2.9, 1]],
  galleries: [['bipedo', 'esqueleto-asta', -7.4, -6.4, 1.2, 1.05, 3.4], ['bipedo', 'esqueleto-asta', 3.4, -6.4, 1.5, 1.05, 3.4]],
  shelter: [], crossing: [['bipedo', 'licantropo', -9.4, -1.2, .1, 1.35], ['bipedo', 'minotauro', 1.4, -7.6, 1.6, 1.35]], arena: [['bipedo', 'esqueleto-pesado', -1.2, -2.6, .85, 2.1]],
};
export const HORA = { avenue: ['dia', .30], garden: ['dia', .30], galleries: ['dia', .70], shelter: ['noche', 0], crossing: ['noche', 0], arena: ['dia', .86] };
export const origen = (z) => O[z];
