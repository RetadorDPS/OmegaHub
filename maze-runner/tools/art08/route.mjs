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
    const { g, load, p, equipClass } = lab;
    const { input, step, action, enemies } = g;
    await Promise.all(enemies.map(load));
    const verify = (ok, s) => {
      if (!ok) throw Error(s + ' @' + [p.x, p.z, p.y] + ' ' + g.context());
    };
    const run = (t, x = 0, z = 0) => {
      Object.assign(input, { x, z });
      for (let i = 0; i < Math.round(60 * t); i++) step(1 / 60);
    };
    function go(x, z) {
      for (let j = 0; j < 620; j++) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < 0.09) return;
        run(1 / 60, (x - p.x) / d, (z - p.z) / d);
      }
      verify(false, 'bloqueado hacia ' + [x, z]);
    }
    const use = action.bind(null, 'use');
    const beat = (id) => {
      const e = enemies.find((q) => q.type === id);
      input.attack = true;
      action('skill');
      for (let j = 0; j < 170; j++) {
        run(0.1);
        if (p.health < 60) action('drink');
        if (!e.hp) break;
      }
      verify(!e.hp, 'sigue vivo ' + id);
      input.attack = false;
      run(1);
      console.log(id, p.health, p.potions);
    };
    go(1.95, 7);
    verify(g.context() === 'Armería', 'refugio');
    equipClass(p, 'Arquero');
    go(0, 6);
    go(0, -11);
    beat('lobo');
    go(0, -21.6);
    run(0.7, 0, -1);
    verify(p.z > -22.85 && !p.gate, 'sello');
    go(0, -15.58);
    go(-6.9, -15.58);
    run(0.5, -1);
    verify(p.x > -8, 'columna');
    use();
    run(0.62, -1);
    go(-10, -15.5);
    beat('forajido');
    go(-19.75, -17);
    use();
    verify(p.crouch, 'agachado');
    go(-22.8, -17);
    use();
    verify(p.secret, 'paso secreto');
    run(1);
    use();
    go(-26, -17);
    use();
    verify(p.bonus === 10, 'resina');
    go(-22.5, -17);
    use();
    go(-19.55, -17);
    use();
    go(-15, -19.6);
    use();
    run(0.82);
    verify(p.y > 1.3, 'muro');
    go(-15, -23);
    beat('viuda');
    go(-15.7, -31);
    use();
    verify(p.key, 'llave');
    const n = p.opened.size;
    use();
    verify(n === p.opened.size, 'doble botín');
    run(1);
    go(-15, -22.4);
    use();
    run(0.8);
    go(-15, -15.5);
    go(-9.17, -15.5);
    use();
    run(0.61, 1);
    go(0, -15.5);
    go(10.43, -16);
    beat('jabali');
    go(15, -16);
    go(15.4, -24);
    beat('nhal');
    go(15, -16);
    go(0, -16);
    go(0, -21.5);
    use();
    run(1);
    verify(p.gate, 'puerta');
    go(0, -36);
    beat('urd');
    verify(p.won && p.id === 'aguja_alba', 'recompensa');
    go(0, 7);
    verify(p.done, 'regreso');
    console.log('Victoria', g.t, 'segundos');
    go(9.56, 7);
    go(9.56, 6.2);
    equipClass(p, 'Mago');
    beat('alacrán');
  });
} finally {
  await b.close();
}
