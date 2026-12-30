/* G2 · S03 · resumen de un perfil de CPU (.cpuprofile de rendimiento.mjs con PROF=ruta): tiempo propio por función
   y por archivo, para decidir qué recortar primero. Uso: node tools/g2-s03/perfil-cpu.mjs fichero.cpuprofile [N=25] */
import { readFileSync } from 'node:fs';
const [, , file, nTop = 25] = process.argv;
const P = JSON.parse(readFileSync(file, 'utf8'));
const byId = new Map(P.nodes.map((n) => [n.id, n]));
const self = new Map();
const dts = P.timeDeltas; let total = 0;
for (let i = 0; i < P.samples.length; i++) { const id = P.samples[i], dt = dts[i] || 0; self.set(id, (self.get(id) || 0) + dt); total += dt; }
const porFn = new Map(), porArchivo = new Map();
for (const [id, t] of self) {
  const n = byId.get(id), cf = n.callFrame, url = (cf.url || '').replace(/^.*?\/(src|vendor)\//, '$1/') || '(' + (cf.functionName || 'nativo') + ')';
  const k = `${cf.functionName || '(anónima)'} · ${url}:${cf.lineNumber + 1}`;
  porFn.set(k, (porFn.get(k) || 0) + t); porArchivo.set(url, (porArchivo.get(url) || 0) + t);
}
const pr = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => `${(t / 1000).toFixed(0).padStart(7)} ms ${(100 * t / total).toFixed(1).padStart(5)} %  ${k}`).join('\n');
console.log(`total ${(total / 1000).toFixed(0)} ms\n\npor archivo:\n${pr(porArchivo, 20)}\n\npor función:\n${pr(porFn, +nTop)}`);
