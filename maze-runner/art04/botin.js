import { Kit, tau, sin, cos, oak, strap, iron, gold, bone, gem, dark } from './taller.js';
export function loot(i, q, rarity = 0) {
  const k = new Kit(q),
    metal = [iron, gold, [1, 0xffd68c]][rarity],
    jewel = [bone, gem, [7, 0xea7749]][rarity];
  const turned = (rows, m, x = 0, z = 0, n = 12) =>
    k.flow(
      rows.map(([h, r]) => [x, h, z, r]),
      m,
      n,
    );
  if (i === 0) {
    for (let a = 0; a < 8; a++) {
      let x = a * 0.088 - 0.35;
      k.plate(
        [
          [-0.21, 0],
          [0.21, 0],
          [0.21, 0.29],
          [0.16, 0.39],
          [0.08, 0.44],
          [-0.08, 0.44],
          [-0.16, 0.39],
          [-0.21, 0.29],
        ],
        x,
        0.08,
        a === 1 || a === 6 ? metal : oak,
        0.004,
      ).rotateY(1.571);
    }
    for (let h of [0.03, 0.28])
      k.cord(
        [
          [-0.35, h, 0.213],
          [0.35, h, 0.213],
        ],
        0.017,
        metal,
      );
    for (let x of [-0.22, 0.22])
      for (let y of [0.09, 0.24, 0.31]) k.stone([x, y, 0.218], [0.013, 0.013, 0.009], gold, 0);
    k.plate(
      [
        [-0.053, 0.32],
        [0.053, 0.32],
        [0.045, 0.17],
        [0, 0.14],
        [-0.045, 0.17],
      ],
      0.221,
      0.019,
      metal,
    );
    k.clasp(0, 0.239, 0.24, 0.035, jewel);
  } else if (i === 1) {
    turned(
      [
        [0, 0.001],
        [0.013, 0.126],
        [0.081, 0.157],
        [0.202, 0.113],
        [0.252, 0.051],
        [0.299, 0.093],
        [0.281, 0.051],
      ],
      strap,
    );
    k.ring([0, 0.251, 0], 0.067, 0.012, metal, 'y');
    for (let s of [-1, 1])
      k.cord(
        [
          [s * 0.04, 0.25, 0.055],
          [s * 0.07, 0.18, 0.107],
          [s * 0.046, 0.11, 0.159],
        ],
        0.006,
        bone,
      );
  } else if (i === 2) {
    for (let a = 0; a < 9; a++) {
      let x = a < 6 ? 0 : 0.1,
        z = a < 6 ? 0 : 0.064,
        y = (a % 6) * 0.013;
      turned(
        [
          [y, 0],
          [y, 0.05],
          [y + 0.011, 0.05],
          [y + 0.011, 0],
        ],
        gold,
        x,
        z,
      );
      k.ring([x, y + 0.011, z], 0.041, 0.003, metal, 'y');
      k.stone([x, y + 0.012, z], [0.021, 0.003, 0.021], metal, 0);
    }
  } else if (i === 3 || i === 5) {
    if (i === 5) k.stone([0, 0.06, 0], [0.19, 0.1, 0.152], [6, 0x4f4747]);
    for (let l = 0; l < (i === 5 ? 9 : 1); l++)
      turned(
        [
          [0, 0.001],
          [0.13, 0.061],
          [0.18, 0.05],
          [0.25, 0.001],
        ],
        i === 5 && l % 2 ? gem : [7, 0x9158ed],
        0,
        0,
        6,
      )
        .rotateZ(l ? 1.06 : 0.13)
        .rotateY(l * 2.39)
        .translate(0, i === 5 ? 0.09 : 0, 0);
  } else if (i === 4) {
    turned(
      [
        [0, 0.001],
        [0.01, 0.076],
        [0.09, 0.126],
        [0.16, 0.1],
        [0.21, 0.042],
        [0.28, 0.042],
        [0.28, 0.001],
      ],
      [7, 0x8e133b],
      0,
      0,
      18,
    );
    turned(
      [
        [0.23, 0.053],
        [0.267, 0.056],
        [0.269, 0.042],
        [0.31, 0.044],
        [0.31, 0],
      ],
      oak,
    );
    for (let y of [0.025, 0.117, 0.235])
      k.ring([0, y, 0], y > 0.2 ? 0.049 : y > 0.1 ? 0.119 : 0.093, 0.009, metal, 'y');
    k.clasp(0, 0.117, 0.122, 0.025, jewel);
  } else if (i === 6) {
    for (let l = 0; l < 3; l++) {
      const x = 0.096 * l,
        h = 0.14 + 0.052 * sin(4 * l);
      turned(
        [
          [0, 0.035],
          [h, 0.02],
        ],
        bone,
        x,
      );
      turned(
        [
          [h - 0.032, 0.02],
          [h - 0.044, 0.078],
          [h, 0.065],
          [h + 0.032, 0.031],
          [h + 0.041, 0],
        ],
        [9, 0xc45c1c],
        x,
      );
    }
  } else if (i === 7) {
    for (let l = 1; l < 4; l++) k.ring([0, 0.2, 0], l * 0.056, 0.009, metal).rotateY(0.7 * l);
    k.clasp(0, 0.2, 0, 0.048, gem);
    k.ring([0, 0.38, 0], 0.025, 0.007, gold);
  } else if (i === 8) {
    turned(
      [
        [0, 0.01],
        [0.014, 0.024],
        [0.54, 0.02],
      ],
      oak,
    );
    k.flow(
      [
        [-0.24, 0.4, 0, 0.001],
        [-0.1, 0.481, 0, 0.032],
        [0, 0.49, 0, 0.053],
        [0.18, 0.437, 0, 0.017],
        [0.23, 0.395, 0, 0.001],
      ],
      metal,
    );
  } else if (i === 9) {
    for (let l = 0; l < 25; l++)
      k.ring([0, 0, 0], 0.079, 0.012, [3, 0xa13d28])
        .rotateY(l * 2.4)
        .rotateX(l * 0.45)
        .translate(0, 0.09, 0);
  } else {
    k.stone([0, 0.089, 0], [0.184, 0.089, 0.111], [9, 0xc17b35], 3);
    for (let x of [-0.084, 0, 0.084])
      k.cord(
        [
          [x - 0.012, 0.128, 0.081],
          [x, 0.173, 0],
          [x + 0.017, 0.128, -0.081],
        ],
        0.009,
        bone,
      );
  }
  const obj = k.mesh();
  obj.geometry.computeBoundingBox();
  if (rarity) {
    const b = obj.geometry.boundingBox,
      seal = new Kit(q);
    seal.clasp((b.max.x + b.min.x) / 2, b.max.y * 0.56, b.max.z, 0.036, jewel);
    if (rarity === 2) seal.ring([0, b.max.y * 0.56, b.max.z], 0.053, 0.004, gold);
    obj.add(seal.mesh());
  }
  return obj;
}
