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
    const T = await import('./vendor/three.module.js');
    const { stepVertical, canStand } = await import('./src/moveset.js');
    const { World } = await import('./src/world.js');
    const { Courts054 } = await import('./src/obra3d.js');
    const w = new World(4242, true, 1);
    const items = [];
    for (const a of w.courts) {
      if (a.sid <= 2) {
        for (const z of [0, 3.24]) {
          const actor = {
            floor: 0,
            x: a.x - (a.sid === 2 ? 3 : 0),
            y: a.z - (a.sid === 1 ? 3 : 0),
            z: z + 0.92,
            vz: 6,
            radius: 0.3,
            mv: { st: 'air', peak: z + 0.92, t: 0 },
          };
          const game = { world: w };
          if (!canStand(actor, game)) throw Error('No se puede levantar');
          stepVertical(actor, 1 / 30, game);
          if (z === 0 ? actor.vz !== 0 || Math.abs(actor.z - 1.02) > 0.0001 : actor.vz <= 0)
            throw Error('Doble nivel ' + z);
        }
      }
      const root = new T.Group(),
        sentinel = {},
        cam = [sentinel];
      const c = new Courts054({ courts: [a] }, root, cam, []);
      const visits = [];
      for (let cycle = 0; cycle < 2; cycle++) {
        let made = 0,
          freed = 0;
        for (const d of [52, 22, 32, 41, 75]) {
          let worstStep = 0;
          if (cycle && (d === 52 || d === 22)) {
            for (let j = 0; j < 110; j++) {
              const t = performance.now();
              c.update({ x: a.x + (d === 52 ? 62 : 37), y: a.z, floor: 0 }, null);
              worstStep = Math.max(worstStep, performance.now() - t);
            }
            if (!c.rooms[0].job?.ready) throw Error('Preparación incompleta ' + a.id);
          }
          const t = performance.now();
          c.update({ x: a.x + d, y: a.z, floor: 0 }, null);
          const ms = performance.now() - t;
          let bytes = 0;
          for (const m of root.children) {
            for (const att of [...Object.values(m.geometry.attributes), m.geometry.index])
              bytes += att?.array.byteLength || 0;
            for (const o of [m.geometry, m.material, m.userData.ownMap && m.material.map].filter(Boolean)) {
              if (o.userData.watched) continue;
              o.userData.watched = true;
              made++;
              o.addEventListener('dispose', () => freed++);
            }
          }
          if (cam[0] !== sentinel || cam.slice(1).some((m) => m.parent !== root)) throw Error('colisión huérfana');
          visits.push({ cycle, d, ms, worstStep, bytes, colliders: cam.length - 1, ...c.stats });
        }
        if (root.children.length || cam.length !== 1 || made !== freed) throw Error('descarga ' + a.id);
      }
      items.push({ room: a.id, visits });
    }
    return items;
  });
  for (const { room, visits: v } of list) {
    assert.ok(v[1].triangles > v[0].triangles, room);
    assert.equal(v[1].bytes, v[2].bytes);
    assert.equal(v[1].bytes, v[6].bytes);
    console.log(room, v[0].triangles, v[1].triangles, v[1].bytes, v[1].ms.toFixed(1), v[6].ms.toFixed(1));
  }
  fs.writeFileSync(process.env.RESIDENCIA07 || 'docs/codex/arte-05/lote4/residencia.json', JSON.stringify(list, null, 2));
} finally {
  await b.close();
}
