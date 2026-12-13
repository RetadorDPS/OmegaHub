// Ensayo de reanudación y de la acción nativa de parkour. Sólo en ventana desechable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
export async function crosses(tab, out) {
  const results = await tab.evaluate(() => {
    const g = __maze.game,
      p = g.player,
      L = g.world.pk,
      r = g.renderer,
      input = g.input;
    const shots = {},
      rows = [];
    for (const s of L.sites.filter((x) => ['dovela_caida', 'tuberia_rota'].includes(x.kind))) {
      const f = L.feats.find((x) => x.site === s.id),
        x = (f.x0 + f.x1) * 0.5,
        y = (f.y0 + f.y1) * 0.5;
      const dx = f.x1 - f.x0 < 1 ? 1 : 0,
        dy = 1 - dx,
        dir = Math.atan2(dy, dx);
      Object.assign(p, {
        floor: 0,
        x,
        y,
        z: 0,
        vz: 0,
        crouch: false,
        dir,
        body: dir,
        pitch: 0.16,
        stamina: p.maxStamina,
      });
      g._pkSettle(true);
      if (L.solidAt(0, p.x, p.y, p.radius)) throw Error('reanudación bloqueada ' + s.id);
      Object.assign(p, { x: x - dx * 1.17, y: y - dy * 1.17 });
      Object.assign(p.mv, { st: 'ground', act: null, t: 0, landT: 0, buf: 0, cd: 0 });
      const capture = !shots[s.kind];
      if (capture) {
        draw05();
        for (let i = 0; i < 5; i++) r.pk3d.update(g, 1, r.camera);
        if (!r.pk3d.built.has(s.id)) throw Error('malla ausente');
        draw05();
      }
      let top = 0,
        stages = new Set();
      for (let j = 0; j < 32; j++) {
        input.keys.clear();
        input.moveX = 0;
        input.moveY = j < 11 ? -1 : 0;
        input.press.jump = j === 0;
        p.update(1 / 30, input, g);
        g.time += 1 / 30;
        top = Math.max(top, p.z);
        stages.add(p.mv.st);
        if (capture && [2, 5, 8].includes(j)) {
          draw05();
          if (j === 8) shots[s.kind] = r.renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
        }
      }
      rows.push({
        id: s.id,
        kind: s.kind,
        x,
        y,
        top,
        end: p.z,
        states: [...stages],
        crossed: (p.x - x) * dx + (p.y - y) * dy,
      });
    }
    return { shots, rows };
  });
  fs.writeFileSync(out + 'saltos.json', JSON.stringify(results.rows, null, 2));
  for (const [k, v] of Object.entries(results.shots)) fs.writeFileSync(out + k + '.jpg', Buffer.from(v, 'base64'));
  for (const x of results.rows)
    assert.ok(x.states.includes('vault') && x.top > 0.81 && x.crossed > 0.41 && x.end < 0.1, JSON.stringify(x));
  assert.equal(results.rows.length, 12);
  console.log('Reanudación y paso en las doce posiciones', results.rows.length);
}
