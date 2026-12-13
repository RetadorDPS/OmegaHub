import assert from 'node:assert/strict';
import { equipment, enemyVisual, dropVisual, pieces, classPreview } from '../../art04/adaptar.js';
import { registry, arsenal, fauna } from '../../art04/registro.js';
import { ARMOR_SETS } from '../../src/data/armorsets.js';
import { territories } from '../../art04/territorios.js';
import fs from 'node:fs';
const ids = new Set();
for (const s of ARMOR_SETS) {
  const on = Object.fromEntries(Object.entries(s.pieces).map(([k, def]) => [k, Object.freeze({ def })]));
  const result = equipment({ gear: { on: Object.freeze(on) } });
  for (let slot of Object.keys(on)) {
    assert.ok(pieces.has(result[slot]) || registry.has(result[slot]), s.id + slot);
    ids.add(on[slot].def);
  }
}
for (const a of arsenal) {
  if (a.base) assert.ok(equipment({ gear: { on: { [a.slot]: { def: a.base } } } })[a.slot]);
  else assert.equal(a.category, 'ballesta');
}
for (let f of fauna) assert.equal(enemyVisual({ spec: f.base }, f.base ? null : f.id), f);
for (let c of ['guerrero', 'arquero', 'mago']) assert.ok(registry.has(classPreview(c).item));
assert.equal(dropVisual({ type: 'coins', rar: 'mitico' }).rarity, 2);
assert.equal(dropVisual({ type: 'nada' }), null);
assert.equal(territories[0].sectors.length, 8);
console.log(
  registry.size,
  'fichas',
  pieces.size,
  'componentes',
  ids.size,
  'piezas heredadas',
  new Set(arsenal.map((a) => a.base).filter(Boolean)).size,
  'referencias de mano',
);
fs.writeFileSync(
  'docs/codex/arte-04/registro.json',
  JSON.stringify(
    {
      territories,
      items: [...registry.values()],
      components: [...pieces.values()].map(({ id, slot, parent }) => ({ id, slot, parent })),
    },
    null,
    1,
  ),
);
