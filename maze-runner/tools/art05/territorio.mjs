import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const out = process.env.OUT053 || 'docs/codex/arte-05/lote3/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 720 }, serviceWorkers: 'block' });
  const errors = [];
  tab.setDefaultTimeout(420000);
  tab.setDefaultNavigationTimeout(420000);
  tab.on('console', (m) => {
    if (/reserva|THREE|Error/.test(m.text())) console.log(m.text().slice(0, 200));
  });
  tab.on('response', (r) => {
    if (/05.glb/.test(r.url())) console.log(r.url(), r.status());
  });
  tab.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await tab.route(/googleapis|gstatic|supabase/, (r) => r.abort());
  const old = process.argv.includes('--antes');
  await tab.goto(
    'http://127.0.0.1:' +
      (old ? 8053 : 8010) +
      (process.argv.includes('--archivo') ? '/MazeRunner.html' : '/index.html') +
      '?diagnostico05=1',
  );
  await tab.waitForFunction(() => window.__maze?.diagnostico05, null, { timeout: 420000 });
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
      i = await import(window.__mrSingleFile ? 'mr:src/inventory.js' : './src/inventory.js');
    const render = r.render.bind(r);
    r.render = () => {};
    window.draw05 = () => {
      r._dt = 0.035;
      render(g);
    };
    p.flashOn = false;
    g.isNight = false;
    g.cycleT = 250;
    const base = r._updateCamera.bind(r);
    window.restoreCamera05 = () => {
      r._updateCamera = base;
    };
    const gl = r.renderer,
      orig = gl.renderBufferDirect.bind(gl);
    window.groups = {};
    gl.renderBufferDirect = (camera, scene, geometry, mat, obj, group) => {
      let k = obj;
      const tags = new Map([
        [r.props?.root, 'Acampada'],
        [r.charGroup, 'Jugador'],
        [r.floorGroups?.[0], 'Muros'],
        ...[...r.vendorModels].map(([id, m]) => [m.g, id]),
      ]);
      while (k.parent && k.parent !== r.scene && !tags.has(k)) k = k.parent;
      const label = tags.get(k) || k.name || k.type;
      const key = label + ' / ' + (obj.name || mat.name || geometry.type);
      const prev = gl.info.render.triangles;
      orig(camera, scene, geometry, mat, obj, group);
      const e = (groups[key] ??= { calls: 0, tri: 0 });
      e.calls++;
      e.tri += gl.info.render.triangles - prev;
    };
    window.point = (name, a) => {
      r._updateCamera = base;
      const { x, y } = w.decor.campfire;
      let [u, v, d, h] = a;
      window.visitor = null;
      if (name.startsWith('peto_')) {
        const inst = i.makeInstance(p, name, { rar: 'comun', aff: [] });
        if (!inst || !i.equipNew(g, inst) || p.gear.on.torso.def !== name) throw Error('Peto sin equipar ' + name);
        u = 187;
        v = 199;
        d = 0.35;
        h = 0;
        r._updateCamera = (game) => {
          base(game);
          r.charGroup.visible = true;
          r.camera.position.set(u + 2.15, 1.48, v - 0.51);
          r.camera.lookAt(u, 1.19, v);
          r.camera.fov = 36;
          r.camera.updateProjectionMatrix();
        };
      }
      if (name.startsWith('fauna-') || name.startsWith('detalle-')) {
        const id = name.split('-')[1],
          e = g.grievers.find((x) => x.spec === id && x.floor === 0);
        if (!e || !g.wx._unpark(e)) throw Error('Sin aparición ' + id);
        window.visitor = e;
        const angle =
          Array.from({ length: 24 }, (_, j) => (j * Math.PI) / 12).find((t) =>
            Array.from({ length: 17 }, (_, j) => 0.5 + j * 0.5).every(
              (n) => !w.circleBlocked(0, e.x + n * Math.cos(t), e.y + n * Math.sin(t), 0.34),
            ),
          ) ?? 0;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        d = angle + Math.PI - 0.18;
        u = e.x + 4 * dx;
        v = e.y + 4 * dz;
        h = -0.23;
        Object.assign(e, { fx: Math.cos(angle + 1.12), fy: Math.sin(angle + 1.12), posture: 'warn' });
        if (name.startsWith('detalle-')) {
          const k = { oso: 1.55, lince: 0.86, zorro: 0.79, caiman: 1.46, lobo: 1.14 }[id] || 1;
          r._updateCamera = (game) => {
            base(game);
            r.camera.position.set(e.x + 3.46 * k * dx, (id === 'caiman' ? 1.43 : 0.99) * k, e.y + 3.46 * k * dz);
            r.camera.lookAt(e.x, k * (id === 'caiman' ? 0.22 : 0.562), e.y);
            r.camera.fov = 32;
            r.camera.updateProjectionMatrix();
            r.charGroup.visible = false;
          };
        }
      }
      const id = name;
      if (['silas', 'brann', 'teo', 'mara'].includes(id)) {
        const merchant = g.camp.vendor(id);
        u = merchant.x + 2;
        d = Math.PI;
        v = merchant.y;
        h = 0;
        const m = r.vendorModels.get(id).g;
        r._updateCamera = (game) => {
          base(game);
          const u = m.userData.head;
          u.updateWorldMatrix(true, true);
          const T = r.camera.position.constructor;
          r.camera.position.copy(
            u.localToWorld(new T(id === 'brann' ? 0.08 : 0.141, 0.072, id === 'brann' ? 0.54 : 0.728)),
          );
          r.camera.lookAt(u.localToWorld(new T(0, 0.04, 0)));
          r.camera.fov = 36;
          r.camera.updateProjectionMatrix();
          m.visible = true;
          for (const npc of r.vendorModels.values()) npc.bubble.visible = false;
          r.charGroup.visible = false;
        };
      }
      if (name === 'fogata') {
        r._updateCamera = (game) => {
          base(game);
          r.camera.position.set(x - 6, 3.8, y - 6);
          r.camera.lookAt(x + 2, 1.25, y + 0.8);
          r.camera.fov = 56;
          r.camera.updateProjectionMatrix();
          r.charGroup.visible = false;
        };
      }
      Object.assign(p, { x: u, y: v, body: d, dir: d, pitch: h, floor: 0 });
      draw05();
      for (let i = 0; i < 5; i++) r.pk3d?.update(g, 1, r.camera);
      draw05();
      return { x: u, y: v, dir: d, cid: visitor?.cid, region: w.regionAt(0, u, v) };
    };
    draw05();
    return { seed: w.seed, rows: {} };
  });
  await tab.waitForFunction(
    () =>
      ['brann', 'silas', 'teo', 'mara'].every((id) => __maze.game.renderer.vendorModels.get(id).g.userData.face05),
    null,
    { timeout: 210000 },
  );
  const file = out + (old ? 'antes' : 'ahora') + '.json';
  const route = JSON.parse(fs.readFileSync(out + 'ruta.json'));
  if (!old)
    for (const id of ['zorro', 'lince', 'oso']) {
      route['fauna-' + id] = [];
      route['detalle-' + id] = [];
    }
  if (!old) for (const id of ['mara', 'teo', 'brann', 'silas']) route[id] = [];
  if (process.argv.includes('--detalle054')) {
    for (const id of [
      'peto_explorador',
      'peto_hueso',
      'peto_guerrero',
      'detalle-caiman',
      'detalle-lobo',
      'detalle-jabali',
    ])
      route[id] = [];
  }
  const filter = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (filter.length && fs.existsSync(file)) proof.rows = JSON.parse(fs.readFileSync(file)).rows;
  for (const [name, a] of Object.entries(route)) {
    if (filter.length && !filter.includes(name)) continue;
    const point = await tab.evaluate(([id, pos]) => window.point(id, pos), [name, a]);
    if (name === 's1' && process.env.SONDA) {
      console.log(
        await tab.evaluate(async () => {
          const T = await import(window.__mrSingleFile ? 'mr:vendor/three.module.js' : './vendor/three.module.js'),
            r = __maze.game.renderer,
            c = new T.Raycaster(),
            list = [];
          r.scene.traverseVisible((o) => {
            if (o.isMesh && !o.isSkinnedMesh) list.push(o);
          });
          c.setFromCamera(new T.Vector2(-0.04, -0.11), r.camera);
          c.far = 5;
          return [
            r.camera.position.toArray(),
            ...c
              .intersectObjects(list, false)
              .slice(0, 5)
              .map(({ object: o, distance }) => [
                o.name,
                o.parent.name,
                o.parent.parent?.name,
                o.geometry.type,
                distance,
                o.material?.map?.image?.src?.slice(-36),
              ]),
          ];
        }),
      );
    }
    if (point.cid) {
      await tab.waitForFunction(() => !!__maze.game.renderer.gModels.get(visitor)?.wild, null, {
        timeout: 145000,
      });
      await tab.evaluate(() => {
        __maze.game.renderer.gModels.get(visitor).heading = Math.atan2(visitor.fy, visitor.fx);
        draw05();
      });
    }
    await tab.waitForTimeout(380);
    const [image, stat] = await tab.evaluate(() => {
      const r = __maze.game.renderer;
      window.groups = {};
      draw05();
      return [r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1], { ...r.frameInfo, groups }];
    });
    proof.rows[name] = { ...point, ...stat };
    fs.writeFileSync(out + (old ? 'antes-' : '') + name + '.jpg', Buffer.from(image, 'base64'));
    fs.writeFileSync(file, JSON.stringify({ ...proof, errors }, null, 2));
    console.log(name, stat.calls, stat.tris);
  }
  if (!old) {
    const save = await tab.evaluate(async () => {
      const g = __maze.game,
        { snapshot, restoreRun } = await import(window.__mrSingleFile ? 'mr:src/save.js' : './src/save.js');
      const list = () => g.grievers.filter((e) => e.cid?.includes('.wild.')).map((e) => [e.cid, e.spec, e.hp]);
      const before = list(),
        data = JSON.parse(JSON.stringify(snapshot(g, 'lote3')));
      restoreRun(g, data);
      g.wx.spawnCreatures();
      return { flag: data.wx.art053, before, after: list() };
    });
    assert.equal(save.flag, true);
    assert.equal(save.before.length, 3);
    assert.deepEqual(save.before, save.after);
    fs.writeFileSync(out + 'guardado.json', JSON.stringify(save, null, 2));
  }
  if (process.argv.includes('--juego') && !old) {
    const ascents = await tab.evaluate(() => {
      window.restoreCamera05();
      const g = __maze.game,
        p = g.player,
        L = g.world.pk,
        input = g.input;
      const rows = [],
        shots = {};
      for (const site of L.sites.filter((s) =>
        ['estacion', 'campanario', 'meridiana', 'tribuna', 'arrecife'].includes(s.kind),
      )) {
        const f = L.feats.find((o) => o.site === site.id && o.climb);
        let landed = false;
        for (const [dx, dy] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ]) {
          const x = (f.x0 + f.x1) * 0.5 - dx * ((f.x1 - f.x0) * 0.5 + 0.62),
            y = (f.y0 + f.y1) * 0.5 - dy * ((f.y1 - f.y0) * 0.5 + 0.62);
          if (g.world.circleBlocked(0, x, y, 0.3) || L.blocked(0, x, y, 0.3, { who: 'player', z: 0 })) continue;
          const dir = Math.atan2(dy, dx);
          Object.assign(p, {
            x,
            y,
            dir,
            body: dir,
            pitch: 0.13,
            z: 0,
            floor: 0,
            vz: 0,
            crouch: false,
            stamina: p.maxStamina,
            moving: false,
            moveAng: null,
          });
          Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
          const states = new Set();
          for (let j = 0; j < 125; j++) {
            input.keys.clear();
            input.moveX = 0;
            input.moveY = -1;
            input.press.jump = j === 0;
            input.press.crouch = false;
            p.update(1 / 30, input, g);
            g.time += 1 / 30;
            states.add(p.mv.st);
            if (j === 21 && !shots[site.kind] && ['estacion', 'meridiana'].includes(site.kind)) {
              draw05();
              for (let i = 0; i < 5; i++) g.renderer.pk3d.update(g, 1, g.renderer.camera);
              draw05();
              shots[site.kind] = g.renderer.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
            }
            if (
              p.mv.st === 'ground' &&
              Math.abs(p.z - f.h) < 0.015 &&
              p.x >= f.x0 &&
              p.x <= f.x1 &&
              p.y >= f.y0 &&
              p.y <= f.y1
            ) {
              landed = true;
              rows.push({ id: site.id, kind: site.kind, states: [...states], x, y, dir, height: p.z, landed });
              break;
            }
          }
          input.moveY = 0;
          if (landed) break;
        }
        if (!landed) rows.push({ id: site.id, kind: site.kind, landed });
      }
      return { rows, shots };
    });
    fs.writeFileSync(out + 'ascensos.json', JSON.stringify(ascents.rows, null, 2));
    for (const [k, v] of Object.entries(ascents.shots))
      fs.writeFileSync(out + k + '.jpg', Buffer.from(v, 'base64'));
    console.log('Ascensos', ascents.rows.filter((r) => r.landed).length, ascents.rows.length);
    const steps = await tab.evaluate(async () => {
      const { MOVE } = await import(window.__mrSingleFile ? 'mr:src/parkour.js' : './src/parkour.js');
      const g = __maze.game,
        p = g.player,
        L = g.world.pk,
        input = g.input;
      const results = [];
      for (const site of L.sites.filter((s) => ['atrio', 'raiz', 'rastrillo'].includes(s.kind))) {
        const f = L.feats.find((o) => o.site === site.id),
          x = (f.x0 + f.x1) * 0.5,
          y = (f.y0 + f.y1) * 0.5;
        const dx = +(f.x1 - f.x0 < f.y1 - f.y0),
          dy = 1 - dx,
          dir = Math.atan2(dy, dx);
        Object.assign(p, {
          x: x - 1.82 * dx,
          y: y - 1.82 * dy,
          z: 0,
          floor: 0,
          dir,
          body: dir,
          pitch: 0,
          crouch: false,
          vz: 0,
          stamina: p.maxStamina,
        });
        Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
        let low = false;
        for (let j = 0; j < 90; j++) {
          input.moveX = 0;
          input.moveY = -1;
          input.keys.clear();
          input.press.crouch = j === 0;
          p.update(1 / 30, input, g);
          g.time += 1 / 30;
          const d = (p.x - x) * dx + (p.y - y) * dy;
          if (Math.abs(d) < 0.15 && p.crouch) low = true;
          if (d > 1.41) break;
        }
        input.moveY = 0;
        const distance = (p.x - x) * dx + (p.y - y) * dy;
        // Desde debajo del dintel, empujar hacia los dos pies. El punto
        // anterior también está bajo el techo y no debe anular el choque.
        const lateral = [];
        for (const sign of [-1, 1]) {
          const heading = Math.atan2(sign * dx, sign * dy);
          Object.assign(p, {
            x,
            y,
            z: 0,
            vz: 0,
            dir: heading,
            body: heading,
            crouch: true,
            moving: false,
            moveAng: null,
          });
          Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
          input.press.crouch = false;
          input.moveY = -1;
          const limit = Math.max(f.x1 - f.x0, f.y1 - f.y0) / 2 - 0.35;
          let travel = 0;
          for (let j = 0; j < 45; j++) {
            p.update(1 / 30, input, g);
            g.time += 1 / 30;
            travel = Math.max(travel, sign * ((p.x - x) * dy + (p.y - y) * dx));
          }
          input.moveY = 0;
          const clearance = limit - travel;
          lateral.push({
            sign,
            travel,
            clearance,
            ok: travel > 0.5 && clearance >= MOVE.bodyR - 0.001 && clearance < MOVE.bodyR + 0.13,
          });
        }
        results.push({ id: site.id, kind: site.kind, low, distance, lateral });
      }
      return results;
    });
    fs.writeFileSync(out + 'pasos-bajos.json', JSON.stringify(steps, null, 2));
    console.log('Pasos bajos', steps.filter((r) => r.low && r.distance > 1.36).length, steps.length);
    const target = await tab.evaluate(async () => {
      const g = __maze.game,
        p = g.player,
        inv = await import(window.__mrSingleFile ? 'mr:src/inventory.js' : './src/inventory.js');
      const e = g.grievers.find((x) => x.spec === 'oso');
      Object.assign(p, {
        crouch: false,
        atk: null,
        health: p.maxHealth,
        stamina: p.maxStamina,
        graceT: 0,
        dodge: null,
        guard: null,
      });
      if (!p.weapons.includes('machete')) p.weapons.push('machete');
      inv.equipNew(g, inv.makeInstance(p, 'espada_peregrino', { rar: 'comun', aff: [] }));
      p.weapon = 'machete';
      g.syncGear(true);
      point('fauna-oso', []);
      return e.cid;
    });
    await tab.waitForFunction(() => !!__maze.game.renderer.gModels.get(visitor)?.wild, null, { timeout: 65000 });
    const [frame, result] = await tab.evaluate(() => {
      const g = __maze.game,
        r = g.renderer,
        p = g.player,
        e = visitor;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      Object.assign(p, {
        x: e.x - 1.55 * Math.cos(a),
        y: e.y - 1.55 * Math.sin(a),
        dir: a,
        body: a,
        moving: false,
        moveAng: null,
        pitch: -0.07,
      });
      g.state = 'play';
      g.combat.startMove(0);
      const heading = p.atkDir - a;
      const hp = e.hp;
      let n = 0;
      draw05();
      for (; n < 40 && e.hp >= hp; n++) g.update(0.02);
      draw05();
      const frame = r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
      const health = p.health;
      const phases = new Set();
      for (let j = 0; j < 240; j++) {
        g.update(0.02);
        if (e.atk) phases.add(e.atk.phase);
      }
      g.state = 'paused';
      return [
        frame,
        { heading, hp, hpFinal: e.hp, player: health, playerFinal: p.health, at: n * 0.02, phases: [...phases] },
      ];
    });
    console.log('Combate', target, result);
    fs.writeFileSync(out + 'duelo.jpg', Buffer.from(frame, 'base64'));
    fs.writeFileSync(out + 'duelo.json', JSON.stringify({ target, ...result }, null, 2));
    assert.ok(result.hpFinal < result.hp && result.playerFinal < result.player);
    assert.deepEqual(result.phases, ['wind', 'strike', 'recover']);
    assert.ok(ascents.rows.length === 30 && ascents.rows.every((r) => r.landed));
    assert.equal(steps.length, 18);
    assert.ok(
      steps.every((r) => r.lateral.every((a) => a.ok)),
      'Apoyos laterales',
    );
    assert.ok(steps.every((r) => r.low && r.distance > 1.36));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
