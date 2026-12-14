import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const old = process.argv.includes('--antes');
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--disable-gpu'],
});
try {
  const page = await b.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (/error|diseño/i.test(m.text())) errors.push(m.text());
  });
  await page.goto('http://127.0.0.1:' + (old ? 8706 : 8010) + '/styles.css');
  const data = await page.evaluate(async (old) => {
    const T = await import('./vendor/three.module.js');
    const { BOWS, SWORD_MODELS } = await import('./src/designs.js');
    const { makeWeapon, bowDraw } = await import('./src/weaponmodels.js');
    const { SHIELD_IDS } = await import('./src/designs/arsenal.js');
    const { armorShowcase } = await import('./src/gear3d.js');
    const result = {};
    const check = (id, g) => {
      let t = 0,
        c = 0,
        bytes = 0;
      const materials = new Set();
      g.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry;
        for (const a of [...Object.values(geo.attributes), ...(geo.morphAttributes.position || [])]) {
          if (!a.array.every(Number.isFinite)) throw Error(id + ' atributo no finito');
          bytes += a.array.byteLength;
        }
        if (geo.index) {
          if (geo.index.array.some((j) => j >= geo.attributes.position.count)) throw Error(id + ' índice');
          bytes += geo.index.array.byteLength;
        }
        t += (geo.index?.count || geo.attributes.position.count) / 3;
        c++;
        materials.add(o.material);
      });
      if (!t) throw Error('vacío ' + id);
      result[id] = { t, c, bytes, m: materials.size };
    };
    for (const id in BOWS) {
      const g = makeWeapon('bow', { bowId: id });
      const bow = g.userData.bowGroup.userData.bow,
        rest = bow.top.clone();
      for (let i = 0; i <= 20; i++) {
        const f = i / 20;
        const n = bowDraw(g, f);
        for (const [j, end] of [bow.top, bow.bot].entries()) {
          const line = bow.strings[j];
          line.updateMatrix();
          for (const [dir, pt] of [
            [-0.5, end],
            [0.5, n],
          ])
            if (new T.Vector3(0, dir, 0).applyMatrix4(line.matrix).distanceTo(pt) > 1e-5)
              throw Error('desconexión ' + id);
        }
      }
      if (!old && bow.top.distanceTo(rest) < 0.03) throw Error('rigidez ' + id);
      bowDraw(g, 0);
      if (bow.top.distanceTo(rest) > 1e-5) throw Error('retorno ' + id);
      check(id, g);
    }
    for (const id in SWORD_MODELS) {
      const g = makeWeapon('machete', { bladeId: id });
      if (g.userData.bladeId !== id) throw Error('reserva ' + id);
      check(id, g);
    }
    for (const id of SHIELD_IDS) check(id, makeWeapon('shield', { shieldId: id }));
    for (const id of [
      'casco_brann',
      'alpha',
      'peto_cruel',
      'casco_cruel',
      'guantes_brann',
      'botas_brann',
      'pantalon_brann',
    ])
      check(id, armorShowcase(id));
    return result;
  }, old);
  assert.deepEqual(errors, []);
  if (!old) for (const [id, v] of Object.entries(data)) {
    const armor = /^(casco_|alpha|peto_|guantes_|botas_|pantalon_)/.test(id);
    assert.ok(v.t <= (armor ? 6000 : 4000) && v.m <= (armor ? 2 : 3), id);
  }
  fs.writeFileSync(
    (process.env.OUT07 || '/tmp/n07/') + (old ? 'antes-' : '') + 'inventario.json',
    JSON.stringify(data, null, 2),
  );
  console.log(Object.keys(data).length, data.alpha, data.casco_brann, data.escudo_cometa);
} finally {
  await b.close();
}
