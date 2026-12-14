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
    const { game } = await import('./umbria/game.js');
    const { floor, ground, line } = await import('./umbria/plan.js');
    const { equipClass } = await import('./umbria/actors.js');
    const check = (v, m) => {
      if (!v) throw Error(m);
    };
    for (const cls of ['Guerrero', 'Arquero', 'Mago']) {
      const g = game(
        () => {},
        () => {},
      );
      const { p, step, input } = g;
      equipClass(p, cls);
      const boss = g.enemies.find((e) => e.type === 'urd');
      boss.v = true;
      p.z = -40.86;
      p.y = ground(0, p.z);
      p.key = p.gate = true;
      p.unlock = -1;
      for (let i = 0; i < 980 && !p.won; i++) {
        input.attack = true;
        if (p.health < 60) g.action('drink');
        if (!p.skill) g.action('skill');
        step(1 / 60);
      }
      check(p.won && p.id === 'aguja_alba', cls);
      console.log(cls, 'contra Urd', g.t, 's');
    }
    const g = game(
        () => {},
        () => {},
      ),
      { p, step } = g;
    const e = g.enemies[0];
    e.v = true;
    Object.assign(p, { z: -15, health: 1 });
    for (let i = 0; i < 160; i++) step(1 / 60);
    check(p.z === 6 && p.health === 100, 'retorno por muerte');
    check(!line(0, -21, 0, -29, false, false), 'reja');
    check(!line(-22, -17, -26, -17, false, false), 'tapiz');
    Object.assign(p, { x: -15, z: -32 });
    g.action('use');
    const potions = p.potions;
    g.action('use');
    check(p.opened.size === 1 && p.potions === potions && p.key, 'cofre');
    check(!line(-15, -19, -15, -24, true, true, true), 'el muro bloquea el combate');
    check(floor(0, 0) && !floor(3, 0), 'galería');
  });
} finally {
  await b.close();
}
