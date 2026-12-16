# Armadura del Lobo Áureo · conjunto completo y vestible (Misión 11, Claude).
#
# Reconstrucción a mano, en Blender, del diseño del propietario (imagen generada por él y su modelo de
# Tripo Studio, visto en un vídeo giratorio). No se ha extraído geometría ni textura de Tripo: cada pieza
# se modela aquí con las primitivas de art.py / forja.py, mirando los fotogramas del vídeo.
#
# Convención de los arneses de Codex (harness.py): coordenadas del esqueleto UE/Quaternius en reposo
# (T: brazos a lo largo de X, palmas abajo), +Z delante, +X la izquierda del personaje. Cada malla se
# llama «hueso__material» y se ata rígida a ese hueso. Materiales «f_…» = acabados de forja
# (elite/equipo.js, FORJA). El yelmo va en el mismo archivo, atado al hueso «Head».
exec((root / "forja.py").read_text(), globals())
bones = json.loads((root / "bind.json").read_text())

N = 14 if low else 30  # lados de los anillos
NT = 5 if low else 8  # lados de los tubos finos
Q = 0.5 if low else 1.0

iron_lo, iron, iron_hi = color("2e2620"), color("4b4037"), color("85735f")
gold_lo, gold_c, gold_hi = color("8b5a1e"), color("c9923a"), color("f0c873")
navy_lo, navy, navy_hi = color("1f1f36"), color("34345a"), color("51517c")
hide, hide_lo = color("6a4327"), color("3d2615")
sapphire = color("3f74e8")

# Colores que dependen de la posición (desgaste y vetas), aplicados al emitir.
STEEL, GOLD, NAVY = (-1.0, 0.0, 0.0), (-2.0, 0.0, 0.0), (-3.0, 0.0, 0.0)


def steel_paint(x, y, z):
    k = noise3(x, y, z, 0.9)
    return mix(iron_lo, iron_hi, 0.22 + 0.5 * k)


def gold_paint(x, y, z):
    k = noise3(x, y, z, 1.7)
    return mix(gold_lo, gold_hi, 0.3 + 0.62 * k)


def navy_paint(x, y, z):
    k = 0.5 + 0.5 * sin(x * 41 + z * 37 + sin(y * 23) * 2)
    return mix(navy_lo, navy_hi, 0.25 + 0.5 * k)


PAINT = {STEEL: steel_paint, GOLD: gold_paint, NAVY: navy_paint}

# emit con transformación opcional (piezas modeladas en local: cabeza de lobo, gemas) y pintura por posición
if "_emit_base" not in globals():
    _emit_base = emit
XF = [None]


def emit(name, p, f, col, uv=None):
    if XF[0] is not None:
        p = [tuple(XF[0] @ V(q)) for q in p]
    if not isinstance(col[0], (list, tuple)):
        col = [col] * len(p)
    col = [PAINT[c](*q) if isinstance(c, tuple) and c in PAINT else c for c, q in zip(col, p)]
    _emit_base(name, p, f, col, uv)


def frame(pos, fwd, up=(0, 1, 0), s=1.0):
    f = V(fwd).normalized()
    r = V(up).cross(f)
    if r.length < 1e-6:
        r = V((1, 0, 0))
    r.normalize()
    u = f.cross(r)
    return Matrix(
        (
            (r.x * s, u.x * s, f.x * s, pos[0]),
            (r.y * s, u.y * s, f.y * s, pos[1]),
            (r.z * s, u.z * s, f.z * s, pos[2]),
            (0, 0, 0, 1),
        )
    )


def tube(name, pts, r, c, n=None, axis=(0, 1, 0), flat=1):
    spine(name, [tuple(q) for q in pts], r, c, n or NT, axis, flat)


def sheet(name, fn, rows, cols, th, col, rims=(), rim_r=0.0055, rim=None):
    """Placa con grosor sobre una superficie paramétrica fn(u, v) → punto; rims: bordes dorados
    ('v0', 'v1', 'u0', 'u1'). Devuelve (puntos, normales) de la cara exterior."""
    rows = max(3, int(rows))
    cols = max(3, int(cols))
    P = [[V(fn(i / (cols - 1), j / (rows - 1))) for i in range(cols)] for j in range(rows)]
    Nn = []
    for j in range(rows):
        row = []
        for i in range(cols):
            du = P[j][min(i + 1, cols - 1)] - P[j][max(i - 1, 0)]
            dv = P[min(j + 1, rows - 1)][i] - P[max(j - 1, 0)][i]
            n = du.cross(dv)
            row.append(n.normalized() if n.length > 1e-12 else V((0, 0, 1)))
        Nn.append(row)
    pts, faces = [], []
    for s in (0.0, -th):
        for j in range(rows):
            for i in range(cols):
                pts.append(tuple(P[j][i] + Nn[j][i] * s))
    ix = lambda L, j, i: L * rows * cols + j * cols + i
    for j in range(rows - 1):
        for i in range(cols - 1):
            faces.append((ix(0, j, i), ix(0, j, i + 1), ix(0, j + 1, i + 1), ix(0, j + 1, i)))
            faces.append((ix(1, j, i), ix(1, j + 1, i), ix(1, j + 1, i + 1), ix(1, j, i + 1)))
    border = (
        [(0, i) for i in range(cols)]
        + [(j, cols - 1) for j in range(1, rows)]
        + [(rows - 1, i) for i in range(cols - 2, -1, -1)]
        + [(j, 0) for j in range(rows - 2, 0, -1)]
    )
    for k in range(len(border)):
        a, b = border[k], border[(k + 1) % len(border)]
        faces.append((ix(0, *a), ix(1, *a), ix(1, *b), ix(0, *b)))
    emit(name, pts, faces, col)
    edges = {
        "v0": [(0, i) for i in range(cols)],
        "v1": [(rows - 1, i) for i in range(cols)],
        "u0": [(j, 0) for j in range(rows)],
        "u1": [(j, cols - 1) for j in range(rows)],
    }
    for e in rims:
        line = [P[j][i] - Nn[j][i] * (th * 0.5) for j, i in edges[e]]
        mid = Nn[edges[e][len(edges[e]) // 2][0]][edges[e][len(edges[e]) // 2][1]]
        tube(rim or name.split("__")[0] + "__f_gold", line, max(rim_r, th * 0.78), GOLD, NT, tuple(mid))
    return P, Nn


def gem(bone, pos, fwd, w, h, d):
    """Gema facetada (rombo) con engaste dorado, mirando hacia fwd."""
    XF[0] = frame(pos, fwd)
    oval(bone + "__f_zafiro", (0, 0, 0), (w, h, d), sapphire, 4, 5)
    tube(bone + "__f_gold", [(0, h * 1.25, -d * 0.3), (w * 1.25, 0, -d * 0.3), (0, -h * 1.25, -d * 0.3),
                             (-w * 1.25, 0, -d * 0.3), (0, h * 1.25, -d * 0.3)], max(w, h) * 0.2, GOLD, NT, (0, 0, 1))
    XF[0] = None


def wolf(bone, pos, fwd, up, s):
    """Cabeza de lobo dorada en relieve (mirando hacia fwd)."""
    XF[0] = frame(pos, fwd, up, s)
    g = bone + "__f_gold"
    n = 6 if low else 10
    oval(g, (0, 0.004, 0), (0.023, 0.02, 0.015), GOLD, n, 6)
    tube(g, [(0, -0.002, 0.008), (0, -0.007, 0.028), (0, -0.011, 0.045)], [(0.013, 0.011), (0.009, 0.007), (0.005, 0.004)], GOLD, n, (0, 1, 0))
    tube(g, [(0, -0.016, 0.004), (0, -0.02, 0.024), (0, -0.018, 0.036)], [0.008, 0.006, 0.002], GOLD, n, (0, 1, 0))
    tube(g, [(-0.017, 0.011, 0.012), (0, 0.006, 0.021), (0.017, 0.011, 0.012)], 0.0042, GOLD, NT, (0, 0, 1))
    for sx in (-1, 1):
        tube(g, [(sx * 0.012, 0.014, 0.0), (sx * 0.018, 0.031, -0.004), (sx * 0.021, 0.047, -0.011)], [0.009, 0.006, 0.0012], GOLD, NT, (0, 0, 1), 0.45)
        tube(g, [(sx * 0.004, -0.014, 0.03), (sx * 0.004, -0.022, 0.031)], [0.0025, 0.0006], GOLD, 4)
        oval(bone + "__f_zafiro", (sx * 0.009, 0.006, 0.017), (0.0035, 0.0025, 0.002), sapphire, 4, 4)
    for k in range(4 if low else 7):
        a = 1.9 + 2.5 * k / (3 if low else 6)
        d = V((cos(a), sin(a), -0.35)).normalized()
        b = V((0, 0.004, -0.004)) + d * 0.016
        tube(g, [b, b + d * 0.022, b + d * 0.038], [0.008, 0.005, 0.0008], GOLD, NT, (0, 0, 1), 0.4)
    oval(bone + "__f_steel", (0, -0.009, 0.047), (0.005, 0.004, 0.004), iron_lo, 4, 4)
    XF[0] = None


def spike(bone, base, path_dirs, r0, c=STEEL, edge=True):
    """Púa curva aplastada: base y desplazamientos sucesivos."""
    pts = [V(base)]
    for d in path_dirs:
        pts.append(pts[-1] + V(d))
    n = len(pts)
    radii = [r0 * (1 - k / (n - 1)) ** 1.1 + 0.0008 for k in range(n)]
    tube(bone + ("__f_steel" if c == STEEL else "__f_gold"), pts, radii, c, NT, (1, 0, 0), 0.42)
    if edge:
        tube(bone + "__f_gold", [p + V((0, 0.003, 0)) for p in pts], [r * 0.25 + 0.001 for r in radii], GOLD, 4, (1, 0, 0))


# ─────────────────────────────────────────── CORAZA (torso)
CH = [  # y, z, semiancho, semifondo
    (1.165, -0.02, 0.170, 0.150),
    (1.22, -0.018, 0.190, 0.163),
    (1.30, -0.014, 0.216, 0.175),
    (1.37, -0.014, 0.226, 0.173),
    (1.43, -0.026, 0.220, 0.157),
    (1.48, -0.034, 0.176, 0.128),
    (1.515, -0.036, 0.118, 0.098),
]


def chest(a, t, lift=0.0):
    f = t * (len(CH) - 1)
    k = min(int(f), len(CH) - 2)
    u = f - k
    y, z, w, d = [CH[k][m] * (1 - u) + CH[k + 1][m] * u for m in range(4)]
    ca, sa = cos(a), sin(a)
    front = max(0.0, ca)
    y -= 0.055 * (1 - t) ** 2 * front ** 6  # borde inferior en pico
    keel = 0.022 * front ** 14 * sin(pi * min(1.0, t * 1.12))
    pec = 0.013 * exp(-(((abs(sa) - 0.58) / 0.26) ** 2)) * sin(pi * t) * (1 if ca > 0 else 0)
    back = 0.01 * max(0.0, -ca) ** 2 * sin(pi * t)
    return (sa * (w + lift), y, z + ca * (d + lift + back) + keel + pec)


grid("spine_03__f_steel", 9 if low else 18, N * 2, lambda a, t, j: chest(a, t), STEEL, True)
# filo inferior dorado y cheurón del pecho
tube("spine_03__f_gold", [chest(tau * i / (N * 2), 0.0, 0.003) for i in range(N * 2 + 1)], 0.0055, GOLD, NT, (0, 1, 0))
tube("spine_03__f_gold", [chest(a, t, 0.006) for a, t in [(-1.15, 0.93), (-0.62, 0.86), (-0.22, 0.72), (0, 0.64), (0.22, 0.72), (0.62, 0.86), (1.15, 0.93)]],
     [0.004, 0.008, 0.01, 0.012, 0.01, 0.008, 0.004], GOLD, NT, (0, 0, 1), 0.45)
for s in (-1, 1):
    # filigrana de enredadera sobre los pectorales y el vientre
    for path, r in (
        ([(0.03, 0.6), (0.22, 0.56), (0.42, 0.62), (0.6, 0.73), (0.72, 0.69), (0.68, 0.62)], 0.0034),
        ([(0.03, 0.33), (0.25, 0.27), (0.5, 0.34), (0.74, 0.47), (0.86, 0.43), (0.83, 0.37)], 0.0034),
        ([(0.2, 0.56), (0.28, 0.45), (0.4, 0.42), (0.46, 0.47)], 0.0026),
        ([(0.5, 0.34), (0.58, 0.22), (0.7, 0.2)], 0.0026),
    ):
        if low and r < 0.003:
            continue
        tube("spine_03__f_gold", [chest(s * a, t, 0.004) for a, t in path], r, GOLD, NT, (0, 0, 1))
    # espalda: espina y ramas
    for path in ([(pi - 0.04, 0.15), (pi - 0.35, 0.35), (pi - 0.7, 0.5), (pi - 0.85, 0.66)], [(pi - 0.02, 0.62), (pi - 0.4, 0.75), (pi - 0.62, 0.88)]):
        tube("spine_03__f_gold", [chest(s * a, t, 0.004) for a, t in path], 0.0034, GOLD, NT, (0, 0, -1))
tube("spine_03__f_gold", [chest(pi, t, 0.004) for t in (0.08, 0.3, 0.55, 0.8, 0.95)], 0.006, GOLD, NT, (1, 0, 0), 0.5)

# Lamas del vientre en cheurón (spine_02 y spine_01)
for i in range(4):
    y = 1.0 + 0.04 * i
    w, d = 0.172 + 0.006 * i, 0.146 + 0.006 * i
    b = "spine_01" if i < 2 else "spine_02"
    dip = lambda a, t, j, p: (p[0], p[1] - 0.04 * max(0.0, cos(a)) ** 4, p[2])
    loft(b + "__f_steel", [(0, y, -0.02, w, d), (0, y + 0.012, -0.02, w + 0.004, d + 0.004), (0, y + 0.058, -0.02, w + 0.002, d + 0.002)], STEEL, N * 2, dip)
    tube(b + "__f_gold", [(sin(a) * (w + 0.006), y + 0.004 - 0.04 * max(0.0, cos(a)) ** 4, -0.02 + cos(a) * (d + 0.006)) for a in [tau * k / (N * 2) for k in range(N * 2 + 1)]], 0.0034, GOLD, NT, (0, 1, 0))

# Gorjal
for k, (y0, w, d) in enumerate([(1.47, 0.098, 0.09), (1.505, 0.088, 0.082)]):
    loft("neck_01__f_steel", [(0, y0, -0.03, w, d), (0, y0 + 0.045, -0.03, w - 0.008, d - 0.006)], STEEL, N)
    tube("neck_01__f_gold", [(sin(a) * (w + 0.003), y0 + 0.003, -0.03 + cos(a) * (d + 0.003)) for a in [tau * i / N for i in range(N + 1)]], 0.0035, GOLD, NT, (0, 1, 0))
# cuello alzado por detrás
sheet("neck_01__f_steel", lambda u, v: (0.11 * sin((u - 0.5) * 2.6), 1.50 + v * 0.07, -0.03 - 0.1 * cos((u - 0.5) * 2.6) - 0.025 * v), 3, 8 if low else 14, 0.006, STEEL, ("v1",))

# Cinturón con hebilla de gema
loft("pelvis__f_leather", [(0, 0.95, -0.028, 0.198, 0.16), (0, 1.005, -0.028, 0.2, 0.162)], hide, N * 2)
for y in (0.952, 1.003):
    tube("pelvis__f_gold", [(sin(a) * 0.203, y, -0.028 + cos(a) * 0.165) for a in [tau * i / (N * 2) for i in range(N * 2 + 1)]], 0.0025, hide_lo, NT, (0, 1, 0))
for i in range(14):
    a = i * tau / 14 + 0.22
    oval("pelvis__f_gold", (0.204 * sin(a), 0.978, -0.028 + 0.166 * cos(a)), (0.006, 0.006, 0.004), GOLD, 5, 4)
oval("pelvis__f_gold", (0, 0.977, 0.168), (0.044, 0.052, 0.008), GOLD, 4, 5)
gem("pelvis", (0, 0.977, 0.176), (0, 0, 1), 0.016, 0.026, 0.007)

# Tabardo frontal (pelvis) con tridente dorado
def tabard(u, v):
    s = 2 * u - 1
    hw = 0.078 - 0.012 * v
    yb = 0.5 - 0.06 * (1 - abs(s))  # punta en V
    y = 0.95 + v * (yb - 0.95)
    return (s * hw, y, 0.148 - 0.022 * v - 0.028 * s * s + 0.012 * sin(pi * v))


sheet("pelvis__f_cloth", tabard, 7 if low else 16, 5 if low else 9, 0.006, NAVY, ("u0", "u1", "v1"), 0.0045)
tz = lambda y: tabard(0.5, (0.95 - y) / 0.45)[2] + 0.005
tube("pelvis__f_gold", [(0, 0.86, tz(0.86)), (0, 0.6, tz(0.6))], 0.0055, GOLD, NT, (0, 0, 1), 0.6)
for sx in (-1, 1):
    tube("pelvis__f_gold", [(0, 0.69, tz(0.69)), (sx * 0.03, 0.70, tz(0.7)), (sx * 0.042, 0.75, tz(0.75)), (sx * 0.036, 0.8, tz(0.8))], [0.004, 0.0045, 0.0035, 0.001], GOLD, NT, (0, 0, 1), 0.6)
    tube("pelvis__f_gold", [(sx * 0.008, 0.6, tz(0.6)), (sx * 0.026, 0.575, tz(0.575)), (sx * 0.02, 0.55, tz(0.55))], [0.003, 0.0035, 0.001], GOLD, NT, (0, 0, 1), 0.6)
tube("pelvis__f_gold", [(0, 0.86, tz(0.86)), (0, 0.905, tz(0.905))], [0.006, 0.0008], GOLD, NT, (0, 0, 1), 0.6)
oval("pelvis__f_gold", (0, 0.705, tz(0.705)), (0.01, 0.01, 0.004), GOLD, 6, 4)

# ─────────────────────────────────────────── HOMBRERAS, BRAZOS (torso: upperarm)
for sign, sd in [(1, "l"), (-1, "r")]:
    ua = "upperarm_" + sd
    la = "lowerarm_" + sd
    hand = "hand_" + sd
    ax = lambda x, r: (sign * x, 1.456, -0.066)

    def armtube(b, m, rows, c, n=None):
        tube(b + "__" + m, [(sign * x, 1.456, -0.066) for x, r in rows], [r for x, r in rows], c, n or (10 if low else 16), (0, 1, 0))

    # perpunte bajo las placas (tapa huecos entre peto y brazo)
    armtube(ua, "f_cloth", [(0.12, 0.074), (0.22, 0.088), (0.33, 0.076), (0.45, 0.056)], navy_lo)
    # brazal superior en lamas
    for j in range(3):
        x = 0.27 + j * 0.055
        r = 0.083 - j * 0.006
        armtube(ua, "f_steel", [(x, r * 0.9), (x + 0.012, r), (x + 0.05, r - 0.004), (x + 0.062, r * 0.92)], STEEL)
        armtube(ua, "f_gold", [(x + 0.002, r + 0.002), (x + 0.008, r + 0.002)], GOLD, 10 if low else 14)

    # hombrera: tres capas superpuestas sobre un elipsoide alrededor del hombro
    SH = 1.3  # escala de las hombreras (en la referencia son enormes)

    def shell(cx, rx, ry, rz, p0, p1, t0, t1):
        C = V((sign * (0.2 + (cx - 0.2) * SH), 1.468, -0.05))
        rx, ry, rz = rx * SH, ry * SH, rz * SH

        def fn(u, v):
            psi = p0 + (p1 - p0) * v
            th = t0 + (t1 - t0) * u
            # borde exterior en sierra suave (lamas recortadas)
            return tuple(C + V((sign * rx * cos(psi), ry * sin(psi) * cos(th), -rz * sin(psi) * sin(th))))

        return fn

    layers = [
        (0.30, 0.07, 0.112, 0.13, 0.35, 1.05, -1.5, 1.6),
        (0.255, 0.085, 0.128, 0.145, 0.42, 1.28, -1.55, 1.65),
        (0.2, 0.11, 0.146, 0.162, 0.5, 1.75, -1.6, 1.7),
    ]
    for k, L in enumerate(layers):
        P, Nn = sheet(ua + "__f_steel", shell(*L), 5 if low else 9, 10 if low else 20, 0.008, STEEL, ("v0", "v1", "u0", "u1"), 0.0085 if k == 2 else 0.0075)
    # púas que barren hacia fuera y atrás sobre la capa mayor
    top = shell(*layers[2])
    for th, ln in ((-0.55, 0.9), (0.15, 1.15), (0.85, 1.0)) if not low else ((0.15, 1.1), (0.85, 0.9)):
        b = V(top((th + 1.6) / 3.3, 0.32))
        ln *= 1.25
        spike(ua, b, [(sign * 0.035 * ln, 0.03 * ln, -0.012 * ln), (sign * 0.045 * ln, 0.022 * ln, -0.03 * ln), (sign * 0.04 * ln, 0.005 * ln, -0.04 * ln)], 0.024)
    # púa frontal baja y trasera
    spike(ua, top(0.05, 0.25), [(sign * 0.03, -0.01, 0.03), (sign * 0.04, -0.02, 0.02)], 0.014)
    spike(ua, top(0.97, 0.25), [(sign * 0.03, 0.0, -0.035), (sign * 0.04, -0.012, -0.035)], 0.014)
    # cabeza de lobo en la cara delantera exterior
    pos = V(top(0.27, 0.45))
    nrm = (pos - V((sign * 0.2, 1.468, -0.05))).normalized()
    wolf(ua, pos + nrm * 0.006, nrm, (0, 1, 0), 1.45)

    # codal con púa hacia atrás (lowerarm: sigue al antebrazo)
    oval(la + "__f_steel", (sign * 0.447, 1.458, -0.09), (0.05, 0.06, 0.058), STEEL, 10 if low else 16, 7)
    tube(la + "__f_gold", [(sign * (0.447 + 0.05 * cos(a)), 1.458 + 0.06 * sin(a), -0.096) for a in [tau * i / 16 for i in range(17)]], 0.004, GOLD, NT, (0, 0, 1))
    spike(la, (sign * 0.447, 1.46, -0.14), [(sign * 0.008, 0.004, -0.03), (sign * 0.012, 0.0, -0.03)], 0.016)
    # avambrazo acampanado con gema
    armtube(la, "f_cloth", [(0.44, 0.056), (0.55, 0.06), (0.67, 0.045)], navy_lo)
    armtube(la, "f_steel", [(0.475, 0.062), (0.5, 0.066), (0.6, 0.072), (0.648, 0.082), (0.664, 0.084)], STEEL)
    for x, r in ((0.477, 0.064), (0.656, 0.085)):
        armtube(la, "f_gold", [(x, r + 0.003), (x + 0.008, r + 0.003)], GOLD, 10 if low else 16)
    tube(la + "__f_gold", [(sign * 0.49, 1.456 + 0.066, -0.066), (sign * 0.65, 1.456 + 0.084, -0.066)], 0.004, GOLD, NT, (0, 0, 1), 0.6)
    gem(la, (sign * 0.565, 1.456 + 0.077, -0.066), (0, 1, 0), 0.013, 0.018, 0.006)

    # guantelete: dorso de placas, nudillos dorados y dedos en punta
    tube(hand + "__f_steel", [(sign * x, 1.452, -0.065) for x in (0.66, 0.7, 0.75, 0.795)], [(0.042, 0.046), (0.038, 0.05), (0.033, 0.057), (0.02, 0.053)], STEEL, 10 if low else 14, (0, 1, 0))
    for j, x in enumerate((0.705, 0.74, 0.77)):
        tube(hand + "__f_steel", [(sign * x, 1.49 - 0.002 * j, -0.11), (sign * x, 1.494 - 0.002 * j, -0.065), (sign * x, 1.49 - 0.002 * j, -0.02)], 0.009, STEEL, 6, (1, 0, 0))
    tube(hand + "__f_gold", [(sign * 0.792, 1.474, -0.115), (sign * 0.796, 1.478, -0.065), (sign * 0.792, 1.474, -0.025)], 0.006, GOLD, NT, (1, 0, 0))
    for digit in ["thumb", "index", "middle", "ring", "pinky"]:
        chain = [digit + "_0" + k + "_" + sd for k in ["1", "2", "3", "4_leaf"]]
        for j, bn in enumerate(chain[:-1]):
            a, b = V(bones[bn]), V(bones[chain[j + 1]])
            dl = (b - a).normalized()
            r = (0.0175 if digit == "thumb" else 0.0142) - 0.0016 * j
            last = j == 2
            tube(bn + "__f_steel", [a - dl * 0.008, a, b, b + dl * (0.012 if last else 0.006)], [r * 0.7, r, r * 0.92, r * (0.12 if last else 0.4)], STEEL, 6, (0, 1, 0))
            if j == 0:
                oval(bn + "__f_gold", a + V((0, 0.012, 0)), (0.012, 0.005, 0.011), GOLD, 6, 4)

# ─────────────────────────────────────────── PIERNAS (legs: thigh/calf · feet: foot)
for sign, sd in [(1, "l"), (-1, "r")]:
    th = "thigh_" + sd
    cf = "calf_" + sd
    ft = "foot_" + sd
    x = sign * 0.092
    # quijote en lamas
    loft(th + "__f_cloth", [(x, 0.47, -0.038, 0.072, 0.072), (x, 0.62, -0.036, 0.082, 0.097), (x, 0.84, -0.034, 0.098, 0.118), (x, 1.0, -0.032, 0.1, 0.128)], navy_lo, N)
    for j in range(4):
        y = 0.62 + j * 0.075
        w, d = 0.098 + j * 0.004, 0.122 + j * 0.006
        ridge = lambda a, t, k, p: (p[0], p[1] - 0.04 * max(0.0, cos(a)) ** 6, p[2] + 0.012 * max(0.0, cos(a)) ** 12)
        loft(th + "__f_steel", [(x, y, -0.03, w, d), (x, y + 0.09, -0.03, w - 0.006, d - 0.004)], STEEL, N, ridge)
        tube(th + "__f_gold", [(x + (w + 0.003) * sin(a), y - 0.04 * max(0.0, cos(a)) ** 6, -0.03 + (d + 0.003) * cos(a) + 0.012 * max(0.0, cos(a)) ** 12) for a in [tau * i / N for i in range(N + 1)]], 0.0034, GOLD, NT, (0, 1, 0))

    # escarcela lateral (dos lamas con filo dentado) colgando del cinturón sobre el muslo
    for k in range(2):
        def tasset(u, v, k=k):
            a = 0.2 + 1.25 * u
            R = 0.15 + 0.014 * k + 0.035 * v
            y = 0.95 - 0.06 * k - v * 0.17 - 0.018 * (1 if (int(u * 4.999) % 2) else 0) * v ** 6
            return (x + sign * R * sin(a), y, -0.035 + R * cos(a))

        sheet(th + "__f_steel", tasset, 4 if low else 7, 8 if low else 14, 0.007, STEEL, ("v1", "u0", "u1"))
    # faldón largo (abrigo) partido: del costado a la espalda, con llamas doradas en el bajo
    def coat(u, v):
        a = 1.05 + (pi - 1.05) * u
        R = 0.172 + 0.12 * v ** 1.3
        drop = 0.6 + 0.07 * u
        y = 0.955 - v * drop
        return (x + sign * R * sin(a) - sign * 0.09 * u * u * (1 - 0.3 * v), y, -0.035 + R * cos(a) * (1 + 0.1 * u))

    P, Nn = sheet(th + "__f_cloth", coat, 8 if low else 18, 8 if low else 16, 0.006, NAVY, ("v1", "u0"), 0.005)
    rows = len(P)
    cols = len(P[0])
    step = 1
    for i in range(1, cols - 1, step):
        b = P[rows - 1][i] + Nn[rows - 1][i] * 0.003 + V((0, 0.006, 0))
        up = (P[rows - 3][i] - P[rows - 1][i]).normalized()
        n = Nn[rows - 1][i]
        if i % 3 == 1:  # llama dorada cada tres columnas, como en la referencia
            h = 0.075
            tube(th + "__f_gold", [b, b + up * h * 0.35 + n * 0.001, b + up * h], [(0.0028, 0.019), (0.0028, 0.012), (0.0008, 0.0008)], GOLD, 4, tuple(n), 1)
        elif not low:  # rombo pequeño
            c0 = b + up * 0.05
            tube(th + "__f_gold", [c0, c0 + up * 0.012, c0 + up * 0.024], [(0.0022, 0.0006), (0.0022, 0.0065), (0.0022, 0.0006)], GOLD, 4, tuple(n), 1)

    # rodillera en rombo (sigue a la espinilla)
    K = V((x, 0.548, 0.062))

    def knee(u, v):
        px, py = (u - v) * 0.072, (u + v - 1) * 0.088
        bul = 0.028 * max(0.0, 1 - (px / 0.072) ** 2 - (py / 0.088) ** 2)
        return tuple(K + V((px, py, bul)))

    sheet(cf + "__f_steel", knee, 7 if low else 11, 7 if low else 11, 0.008, STEEL, ("u0", "u1", "v0", "v1"), 0.0048)
    tube(cf + "__f_gold", [K + V((0, -0.07, 0.008)), K + V((0, 0, 0.03)), K + V((0, 0.07, 0.008))], 0.004, GOLD, NT, (1, 0, 0))
    oval(cf + "__f_steel", (x, 0.548, 0.0), (0.09, 0.1, 0.075), STEEL, 10 if low else 16, 7)
    # ala lateral de la rodillera
    sheet(cf + "__f_steel", lambda u, v: (x + sign * (0.07 + 0.04 * u), 0.59 - 0.09 * v - 0.02 * u, 0.03 - 0.05 * u + 0.01 * sin(pi * v)), 3, 5, 0.006, STEEL, ("u1",))
    # greba
    keelg = lambda a, t, j, p: (p[0], p[1], p[2] + 0.016 * max(0.0, cos(a)) ** 10)
    loft(cf + "__f_steel", [(x, 0.115, -0.07, 0.062, 0.076), (x, 0.25, -0.058, 0.064, 0.084), (x, 0.4, -0.054, 0.086, 0.104), (x, 0.47, -0.046, 0.086, 0.1)], STEEL, N, keelg)
    tube(cf + "__f_gold", [(x, 0.13, -0.07 + 0.078 + 0.016), (x, 0.26, -0.058 + 0.086 + 0.016), (x, 0.4, -0.054 + 0.106 + 0.016)], 0.0042, GOLD, NT, (1, 0, 0))
    tube(cf + "__f_gold", [(x + 0.089 * sin(a), 0.465, -0.046 + 0.103 * cos(a) + 0.016 * max(0.0, cos(a)) ** 10) for a in [tau * i / N for i in range(N + 1)]], 0.004, GOLD, NT, (0, 1, 0))

    # escarpe puntiagudo en lamas
    def sab(u, v, y0=0.0):
        s = 2 * u - 1
        hw = 0.06 * (1 - v ** 3 * 0.85)
        z = -0.06 + v * 0.27
        ytop = 0.14 - v * 0.11 - 0.01 * v ** 4
        return (x + s * hw, ytop - 0.03 * s * s * (1 - v * 0.6) + y0, z)

    for k in range(4):
        v0, v1 = k * 0.25, min(1.0, k * 0.25 + 0.3)
        sheet(ft + "__f_steel", lambda u, v, v0=v0, v1=v1: sab(u, v0 + (v1 - v0) * v, 0.004 * (3 - k)), 3, 7 if low else 11, 0.007, STEEL, ("v0",), 0.0035)
    tube(ft + "__f_gold", [V(sab(0.5, t)) + V((0, 0.008, 0)) for t in (0.3, 0.65, 0.97)], [0.0045, 0.004, 0.0015], GOLD, NT, (1, 0, 0))
    sheet(ft + "__f_leather", lambda u, v: (x + (2 * u - 1) * 0.062 * (1 - v ** 3 * 0.85), 0.012, -0.11 + v * 0.32), 3, 7, 0.016, hide_lo)
    loft(ft + "__f_steel", [(x, 0.1, -0.075, 0.068, 0.082), (x, 0.17, -0.072, 0.07, 0.083)], STEEL, N)
    tube(ft + "__f_gold", [(x + 0.072 * sin(a), 0.168, -0.072 + 0.086 * cos(a)) for a in [tau * i / N for i in range(N + 1)]], 0.0038, GOLD, NT, (0, 1, 0))
    # tacón
    loft(ft + "__f_leather", [(x, 0.0, -0.075, 0.05, 0.045), (x, 0.06, -0.075, 0.055, 0.05)], hide_lo, 10)

# ─────────────────────────────────────────── YELMO (Head)
HL = [  # y, z, semiancho, semifondo
    (1.522, -0.016, 0.118, 0.132),
    (1.56, -0.012, 0.112, 0.126),
    (1.62, -0.01, 0.112, 0.128),
    (1.685, -0.012, 0.114, 0.131),
    (1.735, -0.016, 0.106, 0.122),
    (1.775, -0.02, 0.085, 0.099),
    (1.803, -0.022, 0.052, 0.062),
    (1.817, -0.022, 0.012, 0.014),
]


def helm(a, t, lift=0.0):
    f = t * (len(HL) - 1)
    k = min(int(f), len(HL) - 2)
    u = f - k
    y, z, w, d = [HL[k][m] * (1 - u) + HL[k + 1][m] * u for m in range(4)]
    ca, sa = cos(a), sin(a)
    front = max(0.0, ca)
    return (sa * (w + lift), y, z + ca * (d + lift) + 0.02 * front ** 14 * min(1.0, t * 2.5))


grid("Head__f_steel", 8 if low else 16, N * 2, lambda a, t, j: helm(a, t), STEEL, True)
# visera: rendija de los ojos (casi negra) y respiraderos
tube("Head__f_steel", [helm(a, 0.5, 0.001) for a in [-1.0 + 2.0 * i / 14 for i in range(15)]], (0.01, 0.006), color("040405"), NT, (0, 1, 0))
for s in (-1, 1):
    for k in range(3):
        oval("Head__f_steel", helm(s * (0.42 + 0.1 * k), 0.24, 0.001), (0.006, 0.0035, 0.003), color("070709"), 4, 4)
# cresta dorada (de la barbilla a la nuca) y cheurón de la frente con gema
tube("Head__f_gold", [helm(0, t, 0.004) for t in (0.12, 0.3, 0.5, 0.7, 0.86, 0.98)] + [helm(pi, t, 0.004) for t in (0.86, 0.6, 0.35)], 0.007, GOLD, NT, (1, 0, 0), 0.45)
tube("Head__f_gold", [helm(a, t, 0.005) for a, t in [(-1.05, 0.62), (-0.55, 0.6), (0, 0.5), (0.55, 0.6), (1.05, 0.62)]], [0.004, 0.0075, 0.01, 0.0075, 0.004], GOLD, NT, (0, 0, 1), 0.45)
gem("Head", V(helm(0, 0.6, 0.012)), (0, 0.15, 1), 0.012, 0.02, 0.007)
# aro de la corona y filo inferior
tube("Head__f_gold", [helm(tau * i / (N * 2), 0.67, 0.003) for i in range(N * 2 + 1)], 0.0042, GOLD, NT, (0, 1, 0))
tube("Head__f_gold", [helm(tau * i / (N * 2), 0.0, 0.003) for i in range(N * 2 + 1)], 0.0048, GOLD, NT, (0, 1, 0))
# carrilleras doradas
for s in (-1, 1):
    tube("Head__f_gold", [helm(s * a, t, 0.004) for a, t in [(0.62, 0.02), (0.7, 0.2), (0.78, 0.4), (0.95, 0.47), (1.25, 0.45)]], 0.0038, GOLD, NT, (0, 0, 1))
    # cuernos en media luna
    tube("Head__f_gold", [(s * 0.08, 1.75, -0.012), (s * 0.118, 1.8, -0.004), (s * 0.13, 1.86, 0.014), (s * 0.118, 1.915, 0.036), (s * 0.088, 1.952, 0.052), (s * 0.06, 1.968, 0.058)],
         [0.027, 0.022, 0.016, 0.011, 0.006, 0.0012], GOLD, 7 if low else 10, (0, 0, 1), 0.6)
    oval("Head__f_gold", (s * 0.082, 1.75, -0.012), (0.026, 0.022, 0.028), GOLD, 6 if low else 10, 5)
