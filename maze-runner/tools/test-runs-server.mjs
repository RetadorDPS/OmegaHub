// E2 · Prueba REAL contra Supabase (cliente independiente, Node + fetch):
// registro de corredores, dificultad inmutable, muerte irreversible,
// seq que sólo sube y propiedad por llave. Usa la clave publicable.
// Uso: node tools/test-runs-server.mjs
import { webcrypto as crypto } from 'node:crypto';
import { COOP_BACKEND as B } from '../src/config.js';

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function rpc(fn, args) {
  const r = await fetch(`${B.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: B.key, Authorization: `Bearer ${B.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  if (!r.ok) throw new Error(d?.message || `http_${r.status}`);
  return d;
}
const err = async (p) => { try { await p; return null; } catch (e) { return e.message; } };
let ok = 0, fail = 0;
const t = (name, cond, extra = '') => { if (cond) { ok++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name, extra); } };

const KA = hex(32), KB = hex(32);
const runP = crypto.randomUUID(), runN = crypto.randomUUID();

let r = await rpc('mr_run_register', { p_key: KA, p_run: runP, p_diff: 'pesadilla', p_seed: '123', p_seq: 0 });
t('registra un corredor de Pesadilla', r.status === 'alive' && r.difficulty === 'pesadilla' && r.seq === 0);
r = await rpc('mr_run_register', { p_key: KA, p_run: runP, p_diff: 'facil', p_seed: '123', p_seq: 0 });
t('re-registrar con otra dificultad NO la cambia (devuelve la original)', r.difficulty === 'pesadilla');
r = await rpc('mr_run_checkpoint', { p_key: KA, p_run: runP, p_seq: 7 });
t('punto de control sube seq', r.seq === 7);
r = await rpc('mr_run_checkpoint', { p_key: KA, p_run: runP, p_seq: 3 });
t('seq nunca baja (copia antigua no retrocede el servidor)', r.seq === 7);
t('otra llave no puede tocar el corredor', (await err(rpc('mr_run_checkpoint', { p_key: KB, p_run: runP, p_seq: 99 }))) === 'not_owner');
t('otra llave no puede registrarlo como suyo', (await err(rpc('mr_run_register', { p_key: KB, p_run: runP, p_diff: 'pesadilla', p_seed: '1', p_seq: 0 }))) === 'not_owner');
t('otra llave no puede matarlo', (await err(rpc('mr_run_death', { p_key: KB, p_run: runP, p_seq: 8, p_report: {} }))) === 'not_owner');
r = await rpc('mr_run_death', { p_key: KA, p_run: runP, p_seq: 8, p_report: { day: 3, level: 5, name: 'Prueba' } });
t('muerte permanente registrada', r.status === 'dead' && r.died_at);
r = await rpc('mr_run_register', { p_key: KA, p_run: runP, p_diff: 'pesadilla', p_seed: '123', p_seq: 50 });
t('tras morir, registrar de nuevo sigue diciendo dead (sin resurrección)', r.status === 'dead' && r.seq === 8);
r = await rpc('mr_run_death', { p_key: KA, p_run: runP, p_seq: 9, p_report: {} });
t('muerte repetida es idempotente', r.status === 'dead');

r = await rpc('mr_run_register', { p_key: KA, p_run: runN, p_diff: 'normal', p_seed: '9', p_seq: 2 });
t('registra un corredor Normal', r.status === 'alive' && r.difficulty === 'normal');
r = await rpc('mr_run_death', { p_key: KA, p_run: runN, p_seq: 3, p_report: {} });
t('en Normal la «muerte» no se marca permanente', r.status === 'alive');

const lost = crypto.randomUUID();
r = await rpc('mr_run_death', { p_key: KA, p_run: lost, p_seq: 4, p_report: { day: 1 } });
t('muerte de un corredor jugado sin red se registra ya muerto', r.status === 'dead' && r.difficulty === 'pesadilla');
t('dificultad inválida rechazada', (await err(rpc('mr_run_register', { p_key: KA, p_run: crypto.randomUUID(), p_diff: 'dios', p_seed: '1', p_seq: 0 }))) === 'bad_difficulty');
t('llave mal formada rechazada', (await err(rpc('mr_run_register', { p_key: 'x', p_run: crypto.randomUUID(), p_diff: 'normal', p_seed: '1', p_seq: 0 }))) === 'bad_key');
// la tabla no se puede leer ni escribir directamente desde la API
const direct = await fetch(`${B.url}/rest/v1/runs?select=*`, { headers: { apikey: B.key, 'Accept-Profile': 'mr' } });
t('la tabla mr.runs no está expuesta por REST', !direct.ok, `http ${direct.status}`);

console.log(`\n${ok} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
