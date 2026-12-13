import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = 'docs/codex/arte-05/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const tab = await browser.newPage({ viewport: { width: 1366, height: 850 }, serviceWorkers: 'block' });
  const errors = [];
  tab.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await tab.route(/googleapis|gstatic|supabase/, (r) => r.abort());
  await tab.goto('http://127.0.0.1:8010/index.html?diagnostico05=1');
  await tab.waitForFunction(() => window.__maze?.diagnostico05, null, { timeout: 90000 });
  const proof = await tab.evaluate(async () => {
    const g = __maze.game,
      r = g.renderer;
    await g.startRun({
      name: 'Prueba',
      seedMode: 'manual',
      seed: 4242,
      quality: 1,
      sound: false,
      difficulty: 'normal',
      cls: 'guerrero',
    });
    g.skipIntro(true);
    g.pause();
    const p = g.player,
      w = g.world,
      i = await import('./src/inventory.js');
    const render = r.render.bind(r);
    r.render = () => {};
    window.draw05 = () => {
      r._dt = 0.035;
      render(g);
    };
    const enemies = g.grievers.filter((x) => x.spec === 'arana' && x.floor === 0);
    const e = (window.enemy05 =
      enemies.find((x) => ![1, 2, 3, 4, 5].some((d) => w.circleBlocked(0, x.x, x.y + d, 0.34))) || enemies[0]);
    if (!e) throw Error('Falta población de araña');
    for (const id of ['espada_bronce', 'escudo_tablas'])
      i.equipNew(g, i.makeInstance(p, id, { rar: 'comun', from: 'vitrina' }));
    const original = [e.x, e.y];
    if (w.circleBlocked(0, e.x, e.y + 1.25, 0.36)) {
      e.x = 207;
      e.y = 105;
    }
    Object.assign(p, {
      x: e.x,
      y: e.y + 1.25,
      weapon: 'machete',
      dir: -Math.PI / 2,
      body: -Math.PI / 2,
      pitch: 0,
    });
    Object.assign(e, { dormant: false, parked: false, state: 1, fx: 0, fy: 1, sleeping: false });
    g.isNight = false;
    g.cycleT = 250;
    draw05();
    return {
      original,
      actual: [e.x, e.y],
      seed: w.seed,
      blade: p.bladeId,
      shield: p.shieldId,
      cid: e.cid,
      hp: e.hp,
      spiders: enemies.length,
    };
  });
  console.log(proof);
  await tab.waitForFunction(() => __maze.game.renderer.charGroup?.userData.actor, null, { timeout: 200000 });
  const capture = async (name) => {
    const [data, stats] = await tab.evaluate(() => {
      draw05();
      const r = __maze.game.renderer;
      return [r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1], r.frameInfo];
    });
    proof[name] = stats;
    fs.writeFileSync(out + name + '.jpg', Buffer.from(data, 'base64'));
  };
  await tab.evaluate(() => {
    draw05();
    draw05();
  });
  await capture('encuentro');
  proof.damage = await tab.evaluate(() => {
    const g = __maze.game;
    g.combat.startMove(0);
    for (let i = 0; i < 40 && g.player.atk && enemy05.hp === enemy05.maxHp; i++) {
      g.combat.stepMove(0.016);
    }
    return [enemy05.hp, g.player.atk?.t, !!g.renderer.gModels.get(enemy05)?.root.visible];
  });
  console.log(proof.damage);
  await capture('combate');
  proof.log = await tab.evaluate(() => {
    const g = __maze.game,
      w = g.world,
      p = g.player;
    for (const f of w.pk.feats) {
      if (f.style !== 'log' || f.f !== 0) continue;
      const x = (f.x0 + f.x1) * 0.5,
        y = f.y1 + 0.7;
      if (f.x1 - f.x0 < f.y1 - f.y0 || w.circleBlocked(0, x, y, 0.32) || w.circleBlocked(0, x, y + 2, 0.32))
        continue;
      const a = w.pk.probe(0, x, y, 0, -1, 0, (x, y) => !w.circleBlocked(0, x, y, 0.23));
      if (!a) continue;
      Object.assign(p, { x, y, atk: null, pitch: 0 });
      draw05();
      draw05();
      return { x, y, id: f.id, h: f.h, action: a.act };
    }
  });
  console.log(proof.log);
  if (proof.log) await capture('tronco');
  await tab.waitForFunction(() => __maze.game.renderer.vendorModels.get('mara').g.userData.face05, null, {
    timeout: 45000,
  });
  proof.armor = await tab.evaluate(async () => {
    const g = __maze.game,
      p = g.player,
      r = g.renderer,
      i = await import('./src/inventory.js');
    for (const id of ['casco_brann', 'alpha', 'guantes_brann', 'pantalon_brann', 'botas_brann'])
      i.equipNew(g, i.makeInstance(p, id, { rar: 'comun', from: 'vitrina' }));
    draw05();
    const base = (window.gameplayCamera = r._updateCamera.bind(r));
    r._updateCamera = (game) => {
      base(game);
      r.camera.position.set(p.x + 0.65, 1.52, p.y - 1.42);
      r.camera.lookAt(p.x, 1.32, p.y);
      r.camera.fov = 39;
      r.camera.updateProjectionMatrix();
      r.charGroup.visible = true;
    };
    return p.armor;
  });
  await capture('brann');
  await tab.evaluate(() => {
    __maze.game.renderer._updateCamera = window.gameplayCamera;
  });
  await capture('brann-dorso');
  proof.mara = await tab.evaluate(() => {
    const g = __maze.game,
      r = g.renderer,
      v = g.camp.vendor('mara');
    Object.assign(g.player, { x: v.x + 3, y: v.y + 3 });
    draw05();
    const m = r.vendorModels.get('mara').g;
    const base = r._updateCamera.bind(r);
    r._updateCamera = (game) => {
      base(game);
      const u = m.userData.head;
      u.updateWorldMatrix(true, true);
      const T = r.camera.position.constructor;
      const pt = u.localToWorld(new T(0, 0.085, 0)),
        at = u.localToWorld(new T(0.29, 0.133, 1.08));
      r.camera.position.copy(at);
      r.camera.lookAt(pt);
      r.camera.fov = 35;
      r.camera.updateProjectionMatrix();
      m.visible = true;
    };
    return [v.x, v.y, !!m.userData.face05];
  });
  await capture('doctora');
  proof.resources = await tab.evaluate(
    () => performance.getEntriesByType('resource').filter((r) => /\/art0[45]\//.test(r.name)).length,
  );
  fs.writeFileSync(out + 'partida.json', JSON.stringify({ ...proof, errors }, null, 2));
  assert.deepEqual(errors, []);
  assert.ok(proof.damage[0] < proof.hp && proof.damage[2]);
  assert.ok(proof.log);
  assert.equal(proof.resources, 0);
  assert.ok(proof.mara[2], 'La doctora conserva el rostro antiguo');
  assert.deepEqual(proof.actual, proof.original);
  assert.equal(proof.armor.head, 'casco_brann');
  assert.equal(proof.armor.torso, 'alpha');
} finally {
  await browser.close();
}
