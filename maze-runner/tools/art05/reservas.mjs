import { staging, rehearse } from '../../art05/encuentros.js';
import { registry } from '../../art04/registro.js';
import { World } from '../../src/world.js';
import { SECTORS } from '../../src/data/regions.js';
import { ATTACKS } from '../../src/entities.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const w = new World(4242);
assert.equal(registry.size, 271);
assert.equal(new Set(staging.map((s) => s.id)).size, 16);
for (const entry of staging) {
  const { id, sector, attack, approved, chamber, radius, height } = entry;
  assert.ok(registry.has(id) && ATTACKS[attack] && !approved);
  if (sector)
    assert.ok(
      SECTORS[sector] &&
        (sector.startsWith('r01.')
          ? w.blocks.some((b) => b.sector === SECTORS[sector].n)
          : w.sectorById.has(sector)),
      sector,
    );
  if (chamber) {
    assert.ok(registry.has(chamber));
    await assert.rejects(rehearse(id, { chamber, radius, height }), /insuficiente/);
  }
}
fs.writeFileSync('docs/codex/arte-05/lote4/reservas.json', JSON.stringify(staging, null, 2));
