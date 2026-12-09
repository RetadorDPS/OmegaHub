/* Auditoría espacial del mundo (Node, sin navegador). Mide, para varias
   semillas, lo que el protocolo pide antes y después de cada misión:
   dimensiones, superficie transitable por piso (Región 1 / expansión),
   sectores, alturas de muro, puertas, escotillas, tiempo de generación y
   memoria de la rejilla. Además comprueba los bordes:
   · el borde exterior de la rejilla no tiene suelo (nada se sale del mundo);
   · el abismo del Acantilado (T.VOID) puede seguir fuera de la Región 1
     (M3: «el Acantilado continúa»), pero ninguna celda transitable de la
     expansión lo toca: siempre hay un muro entre el suelo y el vacío (y
     además world.isBlocked trata el vacío como bloqueado);
   · en el borde de la rejilla solo puede haber puertas selladas (hacia
     regiones futuras), nunca suelo;
   · todo muro que toca suelo de la expansión tiene altura (> 0): sin muros
     invisibles ni huecos.
   Uso: node tools/audit-world.mjs [ruta/a/world.js] [--json] */
const arg = process.argv.slice(2).find((a) => a.endsWith('.js'));
const JSON_OUT = process.argv.includes('--json');
const mod = await import(arg ? (arg.startsWith('/') ? arg : new URL('../' + arg, import.meta.url).href) : '../src/world.js');
const { World, T } = mod;
const SEEDS = [1, 7, 42, 1234, 99991, 12648430, 2026, 31337];
new World(5); // calentar el JIT
const rows = [];
let fail = 0;
for (const seed of SEEDS) {
  const t0 = performance.now(); const w = new World(seed); const ms = performance.now() - t0;
  const R = w.r1 || { x0: 0, y0: 0, x1: w.W, y1: w.H };
  const inR1 = (x, y) => x >= R.x0 && x < R.x1 && y >= R.y0 && y < R.y1;
  const surf = [[0, 0], [0, 0]];   // [piso][r1, nuevo]
  const hs = new Map();
  let borderFloor = 0, voidOut = 0, voidAdj = 0, ghostWall = 0;
  const sealedCell = new Set();
  for (const gt of w.gates || []) if (gt.kind === 'sealed') for (let yy = gt.y; yy < gt.y + 6; yy++) for (let xx = gt.x; xx < gt.x + 6; xx++) sealedCell.add(yy * w.W + xx);
  for (let f = 0; f < 2; f++) {
    const g = w.grid[f];
    for (let y = 0; y < w.H; y++) for (let x = 0; x < w.W; x++) {
      const i = y * w.W + x, t = g[i];
      const walk = t === T.FLOOR || t === T.DOOR || t === T.HATCH_DOWN || t === T.HATCH_UP || t === T.EXIT;
      const r1 = inR1(x, y);
      if (walk) {
        surf[f][r1 ? 0 : 1]++;
        if ((x === 0 || y === 0 || x === w.W - 1 || y === w.H - 1) && !(t === T.DOOR && sealedCell.has(i))) borderFloor++;
        if (!r1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H) continue;
          const j = yy * w.W + xx;
          if (g[j] === T.VOID) voidAdj++;
          if (f === 0 && g[j] === T.WALL && !(w.wallH[f][j] > 0)) ghostWall++;
        }
      }
      if (t === T.VOID && !r1) voidOut++;
      if (t === T.WALL && f === 0) { const h = w.wallH[f][i]; if (h) hs.set(h, (hs.get(h) || 0) + 1); }
    }
  }
  let bytes = 0;
  for (const k of Object.keys(w)) { const v = w[k]; for (const a of (Array.isArray(v) ? v : [v])) if (ArrayBuffer.isView(a)) bytes += a.byteLength; }
  const hv = [...hs.keys()].sort((a, b) => a - b);
  const row = {
    seed, W: w.W, H: w.H, r1: `${R.x1 - R.x0}×${R.y1 - R.y0}`, genMs: +ms.toFixed(1),
    surfR1: surf[0][0], surfNew: surf[0][1], underR1: surf[1][0], underNew: surf[1][1],
    xSurf: +((surf[0][0] + surf[0][1]) / surf[0][0]).toFixed(2),
    xTotal: +((surf[0][0] + surf[0][1] + surf[1][0] + surf[1][1]) / (surf[0][0] + surf[1][0])).toFixed(2),
    sectors: 8 + (w.sectors?.length || 0), doors: w.doors.length, gates: w.gates?.length || 0, hatches: w.hatches.length,
    wallH: hv.length ? `${(hv[0] / 16).toFixed(1)}–${(hv[hv.length - 1] / 16).toFixed(1)} u` : '-',
    gridMB: +(bytes / 1048576).toFixed(2),
    borderFloor, voidOut, voidAdj, ghostWall,
  };
  if (borderFloor || voidAdj || ghostWall) { fail++; console.log(`FALLA semilla ${seed}: suelo en el borde ${borderFloor}, suelo nuevo junto al vacío ${voidAdj}, muros sin altura junto a suelo nuevo ${ghostWall}`); }
  rows.push(row);
}
if (JSON_OUT) console.log(JSON.stringify(rows));
else console.table(rows);
const med = (k) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
console.log(`mediana: generación ${med('genMs')} ms · rejilla ${med('gridMB')} MB · superficie ×${med('xSurf')} · total ×${med('xTotal')}`);
console.log(fail ? `${fail} semillas con fallos de borde` : 'OK — bordes cerrados (solo puertas selladas), ningún suelo nuevo junto al vacío, sin muros invisibles');
process.exit(fail ? 1 : 0);
