import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';

// Cabezas de los tres focos arcanos del inventario. Coordenadas del diseñador de Maze Runner.
export function focus(T, g, id, M, crystal) {
  const pieces = new Map();
  const add = (m, geo) => {
    if (!pieces.has(m)) pieces.set(m, []);
    pieces.get(m).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const curve = (m, path, r) =>
    add(
      m,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((a) => new T.Vector3(...a))),
        path.length * 2,
        r,
        6,
        false,
      ),
    );
  const jewel = (m, x, y, z, w, h) => add(m, new T.OctahedronGeometry(1).scale(w, h, w).translate(x, y, z));
  const gold = M(T, 'gold'),
    blued = M(T, 'darkSteel'),
    ivory = M(T, 'bone'),
    bronze = M(T, 'bronze'),
    iron = M(T, 'iron'),
    silver = M(T, 'steel');
  const halo = (m, r, b, angle = 0) =>
    add(m, new T.TorusGeometry(r, b, 6, 36).rotateY(angle).translate(0, 1.263, 0));
  const lathe = (m, profile) =>
    add(
      m,
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        16,
      ),
    );
  const { cos, sin, PI } = Math;
  if (id === 'baculo_brasas') {
    // Una salamandra de bronce rodea la brasa, el hueco entre las mandíbulas deja pasar la luz.
    lathe(blued, [
      [0.018, 0.831],
      [0.026, 0.885],
      [0.024, 1.027],
      [0.045, 1.121],
      [0.051, 1.156],
      [0.027, 1.216],
    ]);
    const line = [
      [0, 1.06, 0],
      [0.039, 1.122, 0],
      [0.077, 1.17, 0],
      [0.105, 1.257, 0],
      [0.079, 1.333, 0],
      [0.01, 1.369, 0],
      [-0.064, 1.331, 0],
    ];
    curve(bronze, line, 0.023);
    curve(
      gold,
      line.map(([x, y]) => [x, y, 0.021]),
      0.0041,
    );
    for (let j = 0; j < 9; j++) {
      const a = -1.047 + 0.352 * j;
      jewel(blued, 0.123 * cos(a), 1.252 + 0.124 * sin(a), 0, 0.017, 0.031);
    }
    for (const s of [-1, 1]) {
      curve(
        gold,
        [
          [-0.033, 1.346, s * 0.019],
          [-0.078, 1.324, s * 0.021],
          [-0.093, 1.284, s * 0.01],
          [-0.062, 1.251, s * 0.006],
        ],
        0.008,
      );
      jewel(crystal, -0.066, 1.333, s * 0.025, 0.007, 0.012);
      curve(
        bronze,
        [
          [0.021, 1.087, 0],
          [-0.068, 1.158, s * 0.019],
          [-0.107, 1.193, s * 0.025],
          [-0.078, 1.218, s * 0.025],
        ],
        0.009,
      );
    }
    jewel(crystal, 0, 1.254, 0, 0.053, 0.077);
    for (let j = 0; j < 3; j++) {
      curve(
        gold,
        Array.from({ length: 26 }, (_, i) => {
          const a = i * 0.303 + j * 2.094;
          return [sin(a) * 0.026, 0.871 + i * 0.008, cos(a) * 0.026];
        }),
        0.0035,
      );
    }
  } else if (id === 'vara_cristal') {
    // Iris glaciar. Seis sépalos abiertos en dos planos abrazan el prisma central.
    lathe(silver, [
      [0.019, 0.941],
      [0.026, 0.988],
      [0.019, 1.058],
      [0.031, 1.159],
      [0.057, 1.196],
      [0.028, 1.227],
    ]);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      const flower = new T.Shape();
      flower.moveTo(0, 1.052);
      flower.bezierCurveTo(0.074, 1.17, 0.145, 1.203, 0.123, 1.341);
      flower.lineTo(0.096, 1.304);
      flower.quadraticCurveTo(0.098, 1.223, 0.01, 1.178);
      const petal = new T.ExtrudeGeometry(flower, {
        depth: 0.012,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 1,
        curveSegments: 7,
      });
      add(i % 2 ? ivory : silver, petal.translate(0, 0, -0.006).rotateY(a));
      curve(
        blued,
        [
          [0.04, 1.151],
          [0.089, 1.208],
          [0.116, 1.263],
          [0.12, 1.321],
        ].map(([r, y]) => [r * cos(a), y, -r * sin(a)]),
        0.004,
      );
    }
    jewel(crystal, 0, 1.288, 0, 0.047, 0.112);
  } else {
    // Astrolabio del aprendiz. Plomada y meridianos de latón.
    lathe(iron, [
      [0.018, 1],
      [0.028, 1.083],
      [0.028, 1.128],
      [0.041, 1.153],
      [0.018, 1.189],
    ]);
    halo(bronze, 0.109, 0.009);
    halo(gold, 0.087, 0.004, 1.02);
    halo(iron, 0.072, 0.005, -0.89);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      add(
        i % 4 ? ivory : gold,
        new T.OctahedronGeometry(1)
          .scale(0.007, i % 4 ? 0.013 : 0.028, 0.008)
          .translate(0, 0.109, 0)
          .rotateZ(a)
          .translate(0, 1.263, 0),
      );
    }
    curve(
      gold,
      [
        [0, 1.37, 0],
        [0, 1.32, 0],
        [0, 1.26, 0],
      ],
      0.004,
    );
    jewel(crystal, 0, 1.26, 0, 0.031, 0.051);
  }
  for (const [m, geos] of pieces) {
    const obj = new T.Mesh(mergeGeometries(geos), m);
    obj.name = 'foco-' + id;
    g.add(obj);
  }
}
