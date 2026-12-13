import * as T from '../vendor/three.module.js';
import { PK } from '../src/parkour.js';
import { animateActor } from '../src/actor3d.js';
import { Kit, random, dispose, gold, oak, gem } from './taller.js';
import { actor, outfit } from './vestir.js';
import { arch, planting, stump } from './paisaje.js';
import { find, fromInventory, arsenal } from './registro.js';
import { creature } from './fauna.js';

// El portal septentrional de la Región 1 tiene una luz de seis unidades.
// Si la geometría cambia, se descarta la muestra en lugar de modificar la rejilla.
export function locate(w) {
  const north = w.doors.find((d) => d.glade && d.axis === 'v' && d.y < w.spawn.y);
  if (!north || !w.pk) return null;
  const x = north.x + 3,
    y = north.y - 3;
  for (let j = -1; j <= 1; j++)
    for (let i = -2; i <= 2; i++) {
      const u = x + i,
        v = y + j;
      if (w.region[0][v * w.W + u] !== 1 || w.circleBlocked(0, u + 0.5, v + 0.5, 0.25)) return null;
    }
  return { x, y };
}
export function attach(game) {
  const w = game.world,
    site = locate(w);
  if (!site) return null;
  const { x, y } = site,
    root = new T.Group(),
    k = new Kit(0),
    rand = random(w.seed),
    plants = [];
  root.name = 'Umbral del vado';
  root.position.set(x, 0, y);
  arch(k, 0, 3.8, 0, 2.52, 0.62, [6, 0x948361], gold);
  for (const s of [-1, 1]) {
    const u = s * 2.71;
    k.flow(
      [
        [u, 0, 0, 0.32],
        [u, 0.39, 0, 0.33],
        [u, 0.54, 0, 0.251],
        [u, 3.49, 0, 0.219],
        [u, 3.56, 0, 0.31],
        [u, 3.81, 0, 0.35],
      ],
      [6, 0x817664],
      9,
      true,
    );
    for (let h of [0.46, 3.53, 3.77]) k.ring([u, h, 0], 0.304, 0.03, gold, 'y');
    k.clasp(u, 2.45, 0.25, 0.164, gem);
    for (let j = 0; j < 20; j++) plants.push([u - s * rand() * 0.63, 0, rand() * 3 - 1.6]);
    for (let j = 0; j < 7; j++) {
      const v = u + rand() * 0.69 - 0.33;
      k.cord(
        [
          [v, 3.88, 0.17],
          [v + 0.053, 3.52, 0.47],
          [v - 0.11, 3.06, 0.53],
          [v, 1.97 + rand(), 0.35],
        ],
        0.028,
        oak,
      );
    }
  }
  stump(k, -0.76, 0, 3.41, 0.84, 0.83);
  k.plate(
    [
      [2.48, 3.54],
      [2.98, 3.54],
      [3.1, 3.74],
      [2.36, 3.74],
    ],
    0.44,
    0.85,
    [6, 0x948361],
    0.014,
  );
  planting(root, 0, 0, plants, [], w.seed);
  root.add(k.mesh());
  const bird = creature(find('salvaje', 2), 0);
  bird.obj.position.set(2.71, 3.754, 0.64);
  bird.obj.rotation.y = 0.48;
  root.add(bird.obj);
  // Los índices son locales a la capa de esta partida. No se registra ningún premio ni sitio persistente.
  for (let s of [-1, 1])
    w.pk._add({
      f: 0,
      k: PK.PLAT,
      x0: x + s * 2.71 - 0.28,
      x1: x + s * 2.71 + 0.28,
      y0: y - 0.28,
      y1: y + 0.28,
      h: 3.8,
      style: 'arte04',
    });
  w.pk._add({ f: 0, k: PK.LOW, x0: x - 2.46, x1: x + 0.94, y0: y - 0.42, y1: y + 0.42, h: 0.83, style: 'arte04' });
  let hero,
    loading = false,
    gone = false,
    base;
  function clear() {
    if (hero) {
      dispose(hero.obj);
      hero = null;
    }
  }
  return {
    site,
    root,
    get ready() {
      return !!hero;
    },
    dispose() {
      gone = true;
      clear();
      dispose(root);
    },
    render(r, draw) {
      const p = game.player,
        t = performance.now() * 0.001,
        dist = Math.hypot(p.x - x, p.y - y);
      if (gone || w !== game.world || p.floor !== 0 || dist > 27 || game._coopRun || game._expRun) {
        root.visible = false;
        if (hero) hero.obj.visible = false;
        return draw();
      }
      if (root.parent !== r.scene) r.scene.add(root);
      root.visible = true;
      bird.tick(t);
      const item = fromInventory({ def: p.bladeId }) || arsenal[0];
      if (!loading && (!hero || base !== item.base)) {
        loading = true;
        clear();
        base = item.base;
        actor(0, outfit(16), undefined, item)
          .then((a) => {
            if (gone) return dispose(a.obj);
            hero = a;
            hero.obj.visible = false;
            r.scene.add(hero.obj);
          })
          .catch((e) => console.warn('Traje del vado', e))
          .finally(() => (loading = false));
      }
      const player = r.charGroup;
      if (
        !hero ||
        !player?.visible ||
        p.shieldId ||
        !['machete', 'fists'].includes(p.weapon) ||
        (p.weapon === 'machete' && item.base !== p.bladeId)
      )
        return draw();
      const g = hero.obj;
      g.position.copy(player.position);
      g.quaternion.copy(player.quaternion);
      animateActor(g, { ...p, weapons: p.weapons.filter((z) => z === 'machete' && p.bladeId === item.base) }, t);
      player.visible = false;
      g.visible = true;
      try {
        return draw();
      } finally {
        player.visible = true;
        g.visible = false;
      }
    },
  };
}
