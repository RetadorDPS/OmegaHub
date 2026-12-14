// Cargas sobre las fábricas existentes. No excava ni altera el espacio de salto.
// Coordenadas locales (m), centro de recinto y plantas en recintos.js.
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const plomo = 0x433d39,
  sal = 0xb9a68c,
  escoria = 0x50342b,
  oro = 0xb27b39,
  brea = 0x342c28;
export function* crowns07(k, s) {
  const { body, detail, light, near, block, ribbon, torus, shadow } = k;
  const both = [-1, 1];
  switch (s) {
    case 1: {
      // Girola partida, un tramo a cielo abierto. Las hojas de la bóveda se apoyan en los arcos.
      for (const a of both) {
        const x = a * 2.7;
        for (let j = 0; j < 2; j++) {
          if (j === 1 && a === 1) continue;
          body.cloth(
            (u, v) => [
              x * (1 - u),
              5.87 + 2.94 * sin((PI * u) / 2) + 0.32 * sin(v * PI),
              j ? -1.18 + 4.18 * v : -4.82 + 3.64 * v,
            ],
            9,
            4,
            0x80624b,
          );
          shadow(x * 0.54, -2.86 + 3.91 * j, 3, 3.8);
        }
        for (const z of [-4.82, -1.18, 3]) {
          ribbon(
            body,
            [
              [x, 5.74, z],
              [x * 0.86, 7.23, z],
              [x * 0.46, 8.52, z],
              [0, 8.86, z],
            ],
            0.2,
            0.12,
            plomo,
            9,
          );
        }
        yield;
      }
      // El cierre de la bóveda sur cae sobre el arco frontal, no sobre el paso.
      break;
    }
    case 2: {
      // Rastra levantada. Frente dentado en la luz entre los dos torreones.
      for (const x of [3.1, 8.7]) {
        for (let j = -4; j <= 4; j++) {
          const z = j * 0.423;
          block(body, x, 5.95, z, 0.142, 3.72, 0.133, brea);
          body.beam([x, 4.14, z], [x, 3.63, z], 0.154, plomo, 0.013, 4);
        }
        for (const y of [4.71, 5.68, 6.65]) block(body, x - 0.11, y, 0, 0.146, 0.114, 4.3, 0x88603e);
        for (const a of both) {
          block(body, x, 6.26, a * 1.89, 0.5, 4.04, 0.28, plomo);
          if (near)
            for (let j = 0; j < 6; j++) {
              const t = (PI * j) / 3;
              block(detail, x + 1.24 * sin(t), 6.12, 3.1 * a + 1.24 * cos(t), 0.27, 2, 0.26, 0x1e2224, -t);
            }
        }
        shadow(x, 0, 2.4, 4.21);
        yield;
      }
      break;
    }
    case 3: {
      // Dos árboles soldados sobre el vado. Injertos de madera vieja entre los dos fustes.
      for (let j = 0; j < 5; j++) {
        const y = 4.83 + 0.41 * j,
          z = 0.75 * sin(5 * j);
        ribbon(
          k.bark,
          [
            [-3.45, y + 0.42, 2.64],
            [-2.25, y + 0.85, 1.49 + z],
            [0.47, y - 0.24, z],
            [1.74, y + 0.26, -2.17],
            [3.21, y + 1.6, -3.15],
          ],
          0.45 - j * 0.04,
          0.29,
          0x896947,
          near ? 11 : 7,
        );
        if (j === 0)
          for (let i = 0; i < 5; i++) {
            const x = 0.47 + i * 0.12;
            ribbon(
              k.bark,
              [
                [x, 4.64, -i * 0.17],
                [x - 0.4, 4.08, -i * 0.16],
                [x - 0.58, 3.22 + 0.35 * sin(i), -0.11 * i],
              ],
              0.046,
              0.003,
              0x61583c,
              4,
            );
          }
      }
      shadow(0, 0, 4.6, 4);
      break;
    }
    case 4: {
      // Abanicos de piedra y bandas de sal entre los arcos de la nave.
      for (const z of [-7.55, -2.61, 2.61, 7.55]) {
        for (const a of both) {
          const x = 3.13 * a;
          body.cloth(
            (u, v) => [
              x + a * v * 5.17,
              5.7 + 1.87 * sin(v * PI) - 1.12 * v,
              z + (u - 0.5) * (0.5 + v * 1.2),
            ],
            1,
            8,
            plomo,
          );
          for (const b of both)
            ribbon(
              body,
              [
                [x, 5.53, z],
                [x * 0.81, 6.87, z + b * 0.46],
                [x * 0.38, 7.44, Math.max(-8.15, Math.min(8.15, z + b * 1.75))],
                [0, 7.63, Math.max(-8.29, Math.min(8.29, z + b * 2.52))],
              ],
              0.16,
              0.093,
              sal,
              7,
            );
        }
        shadow(0, z, 6.5, 3.54);
        yield;
      }
      break;
    }
    case 5: {
      // Una red de pesca tendida entre los dos embarcaderos. La relinga cuelga de los postes.
      const net = (u, v) => [
        (u - 0.5) * 2.89,
        4.17 - 0.25 * sin(u * PI) - v * (0.53 + 0.52 * sin(PI * u)),
        -1.41 + 0.34 * sin(PI * u) * v,
      ];
      for (const v of [0, 0.5, 1])
        ribbon(
          detail,
          [0, 0.25, 0.5, 0.75, 1].map((u) => net(u, v)),
          0.031,
          0.033,
          0xaa8750,
          8,
        );
      for (let j = 0; j <= 12; j++) {
        const u = j / 12;
        detail.beam(net(u, 0), net(u, 1), 0.012, 0x93724c, 0.012, 3);
        if (j < 12 && near) detail.beam(net(u, 0), net(u + 1 / 12, 1), 0.01, 0xd3a86b, 0.01, 3);
      }
      for (const a of both) {
        // Costillas del refugio y paños de vela parcheada abiertos hacia el agua.
        const x = 3 * a;
        for (const b of both)
          body.cloth(
            (u, v) => [x + (u - 0.5) * 4.45, 4.98 - 0.87 * v + 0.14 * sin(PI * u), -3 + 2.37 * b * v],
            6,
            2,
            b > 0 ? 0x53392a : 0x694730,
          );
        detail.cloth(
          (u, v) => [
            x + a * (1.55 - 0.69 * v) + 0.19 * sin(u * 8 + v),
            4.13 - v * (0.67 + sin(u * 3.1) * 0.44),
            -1.42 - 3.15 * u,
          ],
          10,
          5,
          a > 0 ? 0x973e2c : 0x456358,
        );
      }
      break;
    }
    case 6: {
      // Cremalleras y tambores de cadena de los hornos, sobre los apoyos del elevador.
      for (const a of both) {
        const x = 3.2 * a;
        body.beam([x, 5.15, -3.45], [x, 5.15, -1.36], 0.37, plomo, 0.54, 8);
        torus(body, x, 5.15, -1.56, 1.28, 0.19, escoria, 0, 0, 20);
        const n = near ? 16 : 8;
        for (let i = 0; i < n; i++) {
          const u = (tau * i) / n;
          body.beam(
            [x + 0.31 * cos(u), 5.15 + 0.31 * sin(u), -1.56],
            [x + 1.68 * cos(u), 5.15 + 1.68 * sin(u), -1.56],
            0.13,
            i % 2 ? plomo : oro,
            0.104,
            4,
          );
        }
        torus(light, x, 5.15, -1.24, 0.354, 0.029, 0xff932d, 0, 0, 12);
        yield;
      }
      break;
    }
    case 7: {
      // Drapeados calcáreos. Dos labios que convergen sobre la grieta de la bóveda.
      for (const a of both)
        body.cloth(
          (u, v) => {
            const x = u * 15 - 7.5,
              h = 3.25 + 7.19 * Math.sqrt(1 - (x / 9.4) ** 2);
            return [
              x,
              h + 1.68 - v * (3.46 + 0.47 * sin(11 * u) + 0.86 * cos(67 * u) + 0.27 * sin(192 * u)),
              a * (0.73 + 0.37 * sin(88 * u + 0.36 * v) + 0.5 * v),
            ];
          },
          near ? 58 : 25,
          3,
          0x7d817c,
        );
      shadow(0, 0, 7, 5);
      break;
    }
    case 8: {
      // Cúpula calada con óculo de bronce, cosida a las nervaduras diagonales.
      for (let j = 0; j < 8; j++) {
        body.cloth(
          (u, v) => {
            const t = ((j + u * 0.93) * PI) / 4,
              R = 2 + v * 9.34;
            return [R * cos(t), 14.36 - 3.42 * v * v, R * sin(t)];
          },
          5,
          6,
          j % 2 ? 0x244643 : 0x33474a,
        );
      }
      k.ring(body, 0, 14.33, 0, 2, 0.2, oro);
      shadow(0, 0, 7.5, 7.5);
      break;
    }
  }
}

// Sombreado de encuentro en el lote ya consolidado. No se evalúa en el bucle de dibujo.
export function patina07(g, s) {
  const { color: c, normal: n, position: p, uv } = g.attributes;
  const wet = s === 1 || s === 3 || s === 5;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      ny = n.getY(i);
    // En intradós y dinteles la proyección vertical antigua colapsaba en una línea.
    if (Math.abs(ny) > 0.86) uv.setXY(i, 0.83 * x, 0.89 * z);
    const damp = Math.max(0, 1 - y * 0.49) * (0.42 + 0.21 * sin(x * 3 + z) + 0.14 * sin(z * 7 + x * 5));
    const k = (0.9 + 0.1 * ny) * (1 - 0.54 * damp);
    c.setXYZ(
      i,
      c.getX(i) * k * (1 - (wet ? 0.49 : 0.08) * damp),
      c.getY(i) * k * (1 + (wet ? 0.19 : 0) * damp),
      c.getZ(i) * k * (1 - 0.35 * damp),
    );
  }
}
