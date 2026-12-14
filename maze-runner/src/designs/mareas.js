// Incrustaciones de la civilización de las dos mareas. Mallas locales del diseñador original.
export function tides(T, group, id) {
  const pos = [],
    colors = [];
  function face(path, z, color, reverse = false) {
    const v = path.map(([x, y]) => new T.Vector2(x, y));
    for (const tri of T.ShapeUtils.triangulateShape(v, [])) {
      for (const i of tri) {
        pos.push(...(reverse ? [z, v[i].y, -v[i].x] : [v[i].x, v[i].y, z]));
        colors.push(...new T.Color(color).toArray());
      }
    }
  }
  const pale = 0xffdb8b,
    sea = 0x205651;
  if (id === 'espada_bronce') {
    const flare = new T.Shape();
    flare.moveTo(0, 0.134);
    for (const [x, y] of [
      [0.031, 0.109],
      [0.062, 0.116],
      [0.088, 0.151],
      [0.086, 0.108],
      [0.046, 0.082],
      [0, 0.077],
      [-0.046, 0.082],
      [-0.086, 0.108],
      [-0.088, 0.151],
      [-0.062, 0.116],
      [-0.031, 0.109],
    ])
      flare.lineTo(x, y);
    const geo = new T.ExtrudeGeometry(flare, {
      depth: 0.021,
      bevelSegments: 2,
      bevelSize: 0.002,
      bevelThickness: 0.002,
    })
      .translate(0, 0, -0.0105)
      .rotateY(Math.PI / 2);
    group.children[1].geometry = geo;
    for (const s of [-1, 1]) {
      const inlay = (pts, h, c) =>
        face(
          pts.map(([x, y]) => [x * s, y]),
          h * s,
          c,
          true,
        );
      inlay(
        [
          [0, 0.55],
          [0.006, 0.271],
          [0.004, 0.215],
          [0.014, 0.18],
          [0, 0.126],
          [-0.014, 0.18],
          [-0.004, 0.215],
          [-0.006, 0.271],
        ],
        0.0072,
        sea,
      );
      inlay(
        [
          [0, 0.216],
          [0.009, 0.181],
          [0, 0.145],
          [-0.009, 0.181],
        ],
        0.0076,
        pale,
      );
      inlay(
        [
          [0, 0.197],
          [0.004, 0.181],
          [0, 0.163],
          [-0.004, 0.181],
        ],
        0.008,
        sea,
      );
      inlay(
        [
          [0, 0.129],
          [0.022, 0.104],
          [0, 0.081],
          [-0.022, 0.104],
        ],
        0.013,
        sea,
      );
      inlay(
        [
          [0, 0.121],
          [0.011, 0.104],
          [0, 0.092],
          [-0.011, 0.104],
        ],
        0.0136,
        pale,
      );
    }
  } else if (id === 'escudo_cometa' || id==='egida_custodio') {
    // Cometa de dos colas o garras del Custodio.
    const wing=id==='escudo_cometa';
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const d=.041*j;
        const line=wing ? [[.017,-.068-d],[.083,-.033-d],[.172-d*.52,.112-d],[.072,-.009-d],[.025,-.017-d]] :
          [[.023+d,.135],[.041+d,.193],[.059+d,.057],[.068+d,.129],[.045+d,.216]];
        face(line.map(([x,y])=>[x*s,y]),.023,wing?pale:0xcc8637)
      }
    }
    face([[0,-.331],[.042,-.168],[0,-.072],[-.042,-.168]],.029,pale)
    face([[0,-.294],[.022,-.171],[0,-.127],[-.022,-.171]],.03,sea)
  } else if (id === 'escudo_tablas') {
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        point = (r, t) => [r * Math.sin(a + t), r * Math.cos(a + t)];
      face(
        [point(0.068, 0), point(0.154, -0.195), point(j % 3 ? 0.196 : 0.246, 0), point(0.154, 0.195)],
        0.021,
        sea,
      );
      face(
        [point(0.088, 0), point(0.147, -0.103), point(j % 3 ? 0.181 : 0.221, 0), point(0.147, 0.103)],
        0.022,
        pale,
      );
      face([point(0.218, 0.24), point(0.238, 0.196), point(0.25, 0.24), point(0.236, 0.286)], 0.022, pale);
    }
  } else return;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.48, roughness: 0.43, side: T.DoubleSide }),
  );
  mesh.name = 'mareas-' + id;
  group.add(mesh);
}
