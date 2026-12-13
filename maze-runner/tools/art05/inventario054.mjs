// Costes de malla y poses de referencia. El dictamen artístico sigue requiriendo inspección individual.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--disable-gpu'],
});
try {
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8010/styles.css');
  const list = await p.evaluate(async () => {
    const { arsenal, suits, helms } = await import('./art04/registro.js');
    const { actor, outfit } = await import('./art04/vestir.js');
    const { forge, stretch } = await import('./art04/forja.js');
    const rows = [];
    for (const d of [...arsenal, ...suits, ...helms]) {
      const row = { id: d.id, name: d.name, anchor: d.anchor, base: d.base };
      for (const q of [0, 2]) {
        const suit = d.category === 'traje',
          helm = d.category === 'casco';
        const v = suit || helm ? await actor(q, suit ? outfit(d.i) : { ...outfit(3), head: d.i }) : null;
        const obj = v ? v.obj : forge(d, q);
        for (const pose of [0, 1, 2, 3, 4, 6]) {
          if (v) v.tick(0.107 + 0.31 * pose, pose);
          else if (d.category === 'arco') stretch(obj, pose === 3 ? 0.87 : 0);
          obj.updateMatrixWorld(true);
          let calls = 0,
            tris = 0;
          obj.traverseVisible((m) => {
            if (!m.matrixWorld.elements.every(Number.isFinite)) throw Error(d.id + ' matriz ' + m.name);
            if (!m.geometry) return;
            const g = m.geometry;
            if (!pose && !g.attributes.position.array.every(Number.isFinite)) throw Error(d.id + ' vértices');
            tris += (g.index?.count || g.attributes.position.count) / 3;
            calls++;
          });
          if (!pose) row[q ? 'alta' : 'movil'] = { meshes: calls, tris };
        }
      }
      rows.push(row);
    }
    return rows;
  });
  assert.equal(list.length, 190);
  const history = fs.readFileSync('docs/codex/arte-05/AUDITORIA.md', 'utf8').split('\n');
  for (const d of list) {
    const row = history.find((s) => s.startsWith(d.id + ' | '));
    assert.ok(row, d.id);
    const [, name, prior, note] = row.split(' | ');
    assert.equal(name, d.name);
    Object.assign(d, {
      prior,
      note,
      approved: false,
      revision: ['a04.baston.01', 'a04.baston.06', 'a04.baston.13', 'a04.arco.06'].includes(d.id)
        ? 'Estudio L4'
        : 'Control técnico L4',
    });
  }
  fs.writeFileSync('docs/codex/arte-05/lote4/inventario.json', JSON.stringify(list, null, 2));
  console.log(list.length, 'fichas con dos perfiles y seis estados');
} finally {
  await b.close();
}
