import { chromium } from 'playwright-core';
import fs from 'node:fs';
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 420, height: 720 }, hasTouch: true });
  p.on('pageerror', console.error);
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 320));
  });
  await p.addInitScript(() => (window.freeze04 = true));
  await p.goto('http://127.0.0.1:8010/arte.html?q=0');
  await p.waitForFunction(() => window.art04?.ready, null, { timeout: 60000 });
  let result = await p.evaluate(async () => {
    const { fauna, champions, bosses, treasures, arsenal, suits, helms, people } = await import(
      './art04/registro.js'
    );
    const { actor, outfit, normalize, compatible } = await import('./art04/vestir.js');
    const { dispose, V } = await import('./art04/taller.js');
    const { creature } = await import('./art04/fauna.js');
    const { loot } = await import('./art04/botin.js');
    const T = await import('./vendor/three.module.js');
    const rows = {},
      matrix = {};
    for (let h of helms)
      matrix[h.id] = suits.filter((s) => compatible({ ...outfit(s.i), head: h.i })).map((s) => s.id);
    for (let d of [...fauna, ...champions, ...bosses, ...treasures, ...suits, ...helms, ...people, ...arsenal]) {
      const a = outfit(d.category === 'traje' ? d.i : 16);
      if (d.category === 'casco') a.head = d.i;
      if (d.category === 'persona') a.head = 30;
      normalize(a, 'head');
      const m =
        d.section === 'Botín'
          ? { obj: loot(d.i, 0) }
          : d.anchor === 'suelo'
            ? creature(d, 0)
            : await actor(0, a, d.category === 'persona' ? d : people[0], arsenal.includes(d) ? d : arsenal[0]);
      let tri = 0,
        calls = 0;
      for (let j = 0; j < 7; j++) {
        m.tick?.(0.27 + j * 0.173, d.anchor === 'suelo' ? j % 4 : j);
        m.obj.updateMatrixWorld(true);
        m.obj.traverseVisible((o) => {
          if (!o.matrixWorld.elements.every(Number.isFinite)) throw Error(d.id + ' / ' + o.name);
          if (!j && o.isMesh) {
            tri += (o.geometry.index || o.geometry.attributes.position).count / 3;
            calls++;
            if (!o.geometry.attributes.position.array.every(Number.isFinite)) throw Error(d.id);
          }
        });
      }
      let size = new T.Box3().setFromObject(m.obj, true).getSize(new V()).toArray();
      if (!size.every((n) => n > 0)) throw Error(d.id + ' / ' + size);
      rows[d.id] = { tri, calls, size, ...m.obj.userData.profile };
      m.dispose?.();
      dispose(m.obj);
    }
    return { matrix, rows };
  });
  console.log(Object.keys(result.rows).length);
  fs.writeFileSync('docs/codex/arte-04/control.json', JSON.stringify(result, null, 1));
} finally {
  await b.close();
}
