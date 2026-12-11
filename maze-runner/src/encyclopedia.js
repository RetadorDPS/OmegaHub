/* =============================================================
   Misión 6C (§22) — Enciclopedia progresiva de las criaturas.

   El diario (src/journal.js) sólo cuenta lo que TÚ has aprendido de cada
   especie: lo apunta el ecosistema (src/ecology.js know(spec, clave)) cuando
   lo ves o lo vives —una caza, su reacción a la linterna, su rastro, su
   guarida, su punto débil, cómo reacciona herida, un alfa—. Lo que no has
   visto queda como «???». Sólo lee el estado; no guarda nada propio.
   ============================================================= */
import { SPECIES, profileOf } from './data/species.js';
import { DIET, LIGHT, SMELL } from './data/ecology.js';
import { FAMILIES, FAMILY_OF, WOUNDS } from './data/families.js';
import { HIT_TYPES, TYPE_NAME } from './creatures.js';

const LIGHT_TXT = {
  miedo: 'La luz la espanta (pero se acostumbra si abusas, y en manada se atreve).',
  atrae: 'La luz la atrae: viene a mirar.',
  curiosa: 'La luz la pone en guardia: se para a mirar.',
  furia: 'La luz la enfurece: carga contra ella.',
  paraliza: 'Con la luz encima se queda helada un momento.',
  nada: 'La luz le da igual.',
};
const LAIR_TXT = {
  madriguera: 'madriguera de tierra', hozadero: 'hozadero de tierra levantada', charca: 'charca', santuario: 'santuario de piedra',
  osario: 'osario de huesos', grieta: 'grieta en el muro', nido: 'nido de huevos', armeria: 'armería abandonada', guano: 'techo con guano',
  telar: 'telar de seda', basurero: 'basurero',
};
const ACT_TXT = { roam: 'anda de un lado a otro', rest: 'descansa', feed: 'come', sleep: 'duerme', guard: 'vigila', hide: 'se esconde' };

/** Facetas (en orden) y si las conoces. Devuelve { lines, known, total }. */
export function speciesEntry(spec, know = {}, opts = {}) {
  const S = SPECIES[spec]; if (!S) return { lines: [], known: 0, total: 0 };
  const k = know || {}, lines = [];
  let known = 0, total = 0;
  const add = (have, txt) => { total++; if (have) { known++; lines.push(txt); } else lines.push('???'); };
  // dieta: qué caza y quién la caza
  const D = DIET[spec], eats = D?.prey?.map((x) => SPECIES[x]?.name.toLowerCase()).filter(Boolean) || [];
  const eatenBy = Object.entries(DIET).filter(([, d]) => d.prey.includes(spec)).map(([x]) => SPECIES[x]?.name.toLowerCase()).filter(Boolean);
  if (eats.length) add(k.caza, `Caza: ${eats.join(', ')}${D.night ? ' (sobre todo de noche)' : ''}.`);
  if (eatenBy.length) add(k.presa || k.caza, `La cazan: ${eatenBy.join(', ')}.`);
  add(k.luz, LIGHT_TXT[LIGHT[spec]] || LIGHT_TXT.nada);
  if (SMELL[spec]) add(k.olfato, `Olfato fino: te encuentra si vas herido o llevas carne (unos ${SMELL[spec]} m).`);
  add(k.rastro, `Rastro: ${S.tell}`);
  if (S.lair) add(k.guarida, `Vive en un ${LAIR_TXT[S.lair] || 'cubil'}.`);
  const day = profileOf(spec, false), night = profileOf(spec, true);
  add(k.territorio || (opts.kills || 0) >= 1 || k.rastro, `De día ${ACT_TXT[day.act] || day.act}; de noche ${ACT_TXT[night.act] || night.act}.`);
  // cómo pelear con ella
  const F = FAMILIES[FAMILY_OF[spec]];
  if (F) {
    const best = HIT_TYPES.filter((t) => (F.dmg[t] ?? 1) >= 1.25).map((t) => TYPE_NAME[t]);
    const worst = HIT_TYPES.filter((t) => (F.dmg[t] ?? 1) <= 0.8).map((t) => TYPE_NAME[t]);
    add((opts.kills || 0) >= 2, `${F.name}: ${best.length ? `le hacen más ${best.join(' y ')}` : 'ningún golpe destaca'}${worst.length ? `; aguanta ${worst.join(' y ')}` : ''}.`);
    add(k.weak, `Punto débil: ${F.weak.text}.`);
    add(k.wound, `Malherida ${WOUNDS[F.wound]?.text || ''}.`);
  }
  if (opts.alpha) add(k.alfa, `Hay un alfa: «${opts.alpha}».`);
  return { lines, known, total };
}
