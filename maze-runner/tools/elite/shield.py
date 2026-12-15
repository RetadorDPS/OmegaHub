# Égida de Pleamar (Arte 10, Claude sobre el método de Codex). Escudo de heráldica angulosa a juego
# con el Yelmo de Pleamar y Velaria: canto de latón, campo de acero pavonado con olas grabadas,
# umbo diamantado con gema de marea y una cresta central que lo recorre de punta a punta.
# Espacio del GLB: cara en XY, frente hacia +Z, centro en el origen (el mismo de buildShield).
steel = color("c7d7df")
blue = color("304253")
brass = color("dfa65b")
dark = color("442520")
tide = color("319e9a")
k = 0.5 if low else 1

# Contorno (mitad derecha, de la cresta superior a la punta): picos en las esquinas, flanco recto
# y una punta larga; nada de óvalos.
half = [(0, 0.355), (0.06, 0.338), (0.13, 0.33), (0.205, 0.345), (0.262, 0.372), (0.252, 0.3), (0.246, 0.2),
        (0.238, 0.08), (0.22, -0.04), (0.185, -0.15), (0.135, -0.245), (0.075, -0.318), (0, -0.375)]
ring = half + [(-x, y) for x, y in reversed(half[1:-1])]


def outline(u):
    # posición a lo largo del contorno cerrado, por longitud de arco
    ring2 = ring + [ring[0]]
    seg = [((ring2[i][0] - ring2[i - 1][0]) ** 2 + (ring2[i][1] - ring2[i - 1][1]) ** 2) ** 0.5 for i in range(1, len(ring2))]
    total = sum(seg)
    d = (u % 1) * total
    for i, s in enumerate(seg):
        if d <= s or i == len(seg) - 1:
            f = d / s if s else 0
            a, b = ring2[i], ring2[i + 1]
            return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        d -= s


def bulge(x, y):
    # campo abombado y con arista central: la luz parte el escudo en dos planos
    return 0.042 - 0.32 * x * x - 0.12 * (y - 0.02) ** 2 - 0.05 * abs(x)


cx, cy = 0, 0.02


def field(a, t, j, back=False):
    x, y = outline(a / tau)
    x, y = cx + (x - cx) * t, cy + (y - cy) * t
    z = bulge(x, y)
    return (x, y, z - 0.03 if back else z)


def paint(u, t, j):
    x, y = outline(u)
    x, y = cx + (x - cx) * t, cy + (y - cy) * t
    # olas grabadas en tres bandas descendentes; banda pavonada bajo el canto
    wave = sin(x * 38 + 3.2 * sin(y * 14)) * 0.5 + 0.5
    band = abs(((y + 0.6 * abs(x)) * 9.5) % 1 - 0.5)
    if t > 0.9:
        return shade(blue, 0.8)
    if 0.7 < t < 0.76:
        return blue
    if band < 0.06 and t < 0.68:
        return shade(steel, 1.05 + 0.1 * wave)
    # campo pavonado: acero azulado oscuro, más claro hacia el centro (desgaste de los golpes)
    return mix(steel, blue, 0.62 + 0.2 * t - 0.12 * wave)


rows, cols = round(22 * k) + 2, round(96 * k)
grid("shield__steel", rows, cols, lambda a, t, j: field(a, max(0.0001, t), j), paint)
# reverso: cuero oscuro tensado, con el contorno algo retraído para que no asome por el canto
grid("shield__leather", max(4, rows // 2), cols, lambda a, t, j: field(-a, max(0.0001, t) * 0.985, j, True), shade(dark, 1.1))


def contour(s, dz=0.0, n=None):
    n = n or round(64 * k)
    pts = []
    for i in range(n + 1):
        x, y = outline(i / n)
        x, y = cx + (x - cx) * s, cy + (y - cy) * s
        pts.append((x, y, bulge(x, y) + dz))
    return pts


# canto de latón, plano y ancho, cerrado sobre sí mismo
rim = contour(1.0, -0.013)
spine("shield__gold", rim, [(0.019, 0.012)] * len(rim), brass, round(8 * k) + 2, (0, 0, 1))
# marco interior en relieve: un filete de acero oscuro y otro de latón más fino
inner = contour(0.8, 0.004)
spine("shield__steel", inner, [(0.007, 0.004)] * len(inner), blue, 5, (0, 0, 1))
inner2 = contour(0.73, 0.004)
spine("shield__gold", inner2, [(0.0035, 0.0025)] * len(inner2), brass, 5, (0, 0, 1))

# cresta central: arista de acero de punta a punta, con latón en el lomo
ridge = [(0, y, bulge(0, y) + 0.004) for y in [0.335, 0.25, 0.15, 0.09, -0.05, -0.18, -0.29, -0.355]]
widths = [0.004, 0.013, 0.017, 0.02, 0.02, 0.016, 0.01, 0.002]
spine("shield__steel", ridge, [(w, w * 0.55) for w in widths], shade(steel, 1.12), 4, (0, 0, 1))

# cheurón en relieve bajo el umbo: dos placas de acero claro con filo de latón
for s in [-1, 1]:
    chev = []
    for i in range(7):
        f = i / 6
        x, y = s * (0.012 + f * 0.205), -0.135 + f * 0.13
        chev.append((x, y, bulge(x, y) + 0.004))
    spine("shield__steel", chev, [(0.026, 0.005)] * len(chev), shade(steel, 1.08), 4, (0, 0, 1))
    for d in [-1, 1]:
        spine("shield__gold", [(x, y + d * 0.027, z + 0.004) for x, y, z in chev], [0.0026] * len(chev), brass, 5)

# umbo diamantado: pirámide de cuatro caras, latón con filo de acero y la gema de marea,
# sobre una estrella de ocho rayos de acero
bz = bulge(0, 0.04)
for i in range(8):
    a = i * tau / 8
    L = 0.14 if i % 2 == 0 else 0.095
    ray = [(sin(a) * r, 0.04 + cos(a) * r, bulge(sin(a) * r, 0.04 + cos(a) * r) + 0.003) for r in (0.05, 0.05 + L * 0.5, 0.05 + L)]
    spine("shield__steel", ray, [(0.014, 0.004), (0.009, 0.003), (0.0008, 0.001)], shade(steel, 1.15), 4, (0, 0, 1))
spine("shield__gold", [(0, 0.04, bz - 0.004), (0, 0.04, bz + 0.026), (0, 0.04, bz + 0.05)],
      [(0.078, 0.104), (0.056, 0.075), (0.012, 0.016)], brass, 4, (0, 1, 0))
spine("shield__steel", [(0, 0.04, bz + 0.012), (0, 0.04, bz + 0.034)],
      [(0.06, 0.08), (0.03, 0.04)], shade(steel, 1.1), 4, (0, 1, 0))
oval("shield__light", (0, 0.04, bz + 0.04), (0.017, 0.026, 0.011), tide)

# filigrana de marea: tres crestas de ola en latón que bajan desde el umbo hacia los flancos
for s in [-1, 1]:
    for j, (y0, amp) in enumerate([(0.2, 0.03), (0.105, 0.035), (-0.2, 0.03)]):
        path = []
        for i in range(9):
            f = i / 8
            x = s * (0.035 + f * (0.17 - j * 0.03))
            y = y0 - f * 0.05 + amp * sin(f * pi * 1.6)
            path.append((x, y, bulge(x, y) + 0.0035))
        spine("shield__gold", path, [0.0012, 0.0036, 0.0048, 0.005, 0.0046, 0.004, 0.0034, 0.0026, 0.0006], brass, 6)
        # rizo al final de cada ola
        x, y, z = path[-1]
        curl = [(x + s * 0.014 * cos(a), y + 0.014 * sin(a) + 0.007, z) for a in [i * 0.9 for i in range(7)]]
        spine("shield__gold", curl, [0.0034, 0.003, 0.0026, 0.0021, 0.0016, 0.0011, 0.0004], brass, 5)
    # púa de latón en cada esquina alta
    x, y = half[4]
    spine("shield__gold", [(s * (x - 0.03), y - 0.035, bulge(x, y) - 0.005), (s * (x + 0.008), y + 0.022, bulge(x, y) - 0.012)],
          [0.011, 0.0005], brass, 4)
    # remaches de acero sobre el marco
    for i in range(6):
        u = 0.03 + i * 0.075
        x, y = outline(u if s > 0 else 1 - u)
        x, y = cx + (x - cx) * 0.875, cy + (y - cy) * 0.875
        oval("shield__steel", (x, y, bulge(x, y) + 0.002), (0.007, 0.007, 0.005), shade(steel, 1.15), 8, 5)

# reverso: correas y asa
for y in [0.1, -0.07]:
    strap = [(x, y, bulge(x, y) - 0.036) for x in [-0.16, -0.05, 0.05, 0.16]]
    spine("shield__leather", strap, [(0.003, 0.014)] * 4, dark, 6, (0, 0, 1))
spine("shield__leather", [(-0.06, 0.01, -0.03), (0, 0.01, -0.06), (0.06, 0.01, -0.03)], [0.012, 0.013, 0.012], shade(dark, 0.8), 8)
