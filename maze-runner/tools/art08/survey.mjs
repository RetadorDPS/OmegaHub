import { chromium } from 'playwright-core';
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 853 } });
  p.on('pageerror', (e) => console.log(e.stack?.slice(0, 600)));
  p.on('console', (m) => {
    if (!['warning', 'debug'].includes(m.type())) console.log(m.text().slice(-1100));
  });
  p.on('response', (r) => {
    if (r.status() > 399) console.log(r.status(), r.url());
  });
  await p.goto('http://127.0.0.1:8108/umbria.html?qa08=1');
  await p.waitForFunction(() => window.lab, null, { timeout: 16000 });
  await p.waitForTimeout(500);
  await p.evaluate(async () => {
    const { p, draw, g, load } = lab;
    await Promise.all(g.enemies.map(load));
    const { stock, sets, suit, weapon, equipClass } = await import('./umbria/actors.js');
    const { Box3 } = await import('./vendor/three.module.js');
    console.log(
      g.enemies
        .map((e) => {
          e.v.obj.updateMatrixWorld();
          return e.name + ':' + new Box3().setFromObject(e.v.obj).max.y;
        })
        .join(' '),
    );
    for (const gear of Object.values(sets)) {
      p.armor = suit(gear);
      lab.v.pose(p, 1, lab.c);
      if (Object.values(p.armor).some((id) => !lab.v.obj.userData.armor.built[id]?.length)) throw Error(gear);
      console.log(
        gear +
          ' ' +
          Object.values(p.armor)
            .map((id) => id + '=' + lab.v.obj.userData.armor.built[id]?.length)
            .join(' '),
      );
    }
    for (const [cat, items] of Object.entries(stock))
      for (const id of items) {
        if (cat === 'Tocados') p.armor.head = id;
        else if (cat === 'Escudos') p.shieldId = id;
        else weapon(p, id);
        lab.v.pose(p, 1, lab.c);
        if (!Number.isFinite(p.damage)) throw Error(id);
        const u = lab.v.obj.userData;
        const obj =
          cat === 'Tocados' ? u.armor.built[id]?.[0] : cat === 'Escudos' ? u.shield : u.weapons[p.weapon];
        if (!obj || new Box3().setFromObject(obj).isEmpty()) throw Error('modelo ' + id);
      }
    p.armor = {};
    p.shieldId = null;
    weapon(p, 'daga_hueso');
  });
  console.log('Catálogo comprobado');
} finally {
  await b.close();
}
