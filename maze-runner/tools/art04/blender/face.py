female = kind == "dama"
# Coordenadas de MakeHuman en decímetros. Se exportan sólo cabeza y cuello.
src = Path(os.environ.get("MH_DIR", "/tmp/m3"))
verts = []
polys = []
for l in open(src / "base.obj"):
    p = l.split()
    if not p:
        continue
    if p[0] == "v":
        verts.append(V(tuple(map(float, p[1:4]))))
    if p[0] == "g":
        body = p[1] == "body"
    if p[0] == "f" and body:
        polys.append([int(a.split("/")[0]) - 1 for a in p[1:]])
for l in open(src / ("caucasian-female-young.target" if female else "caucasian-male-young.target")):
    if not l.strip() or l.startswith("#"):
        continue
    a = l.split()
    verts[int(a[0])] += V(tuple(map(float, a[1:])))


# Registrar la línea ocular y la profundidad de las órbitas antes de recortar el cuello.
if female:
    for v in verts:
        v.y = 8.22 + (v.y - 6.81) * 1.075
        v.z += 0.187
        v.x *= 1.045


def place(q):
    x, y, z = q
    return (x * 0.108, (y - 7.83) * 0.106, (z - 0.47) * 0.105 - 0.008)


polys = [p for p in polys if min(verts[j].y for j in p) > 6.76]
keep = sorted(set(sum(polys, [])))
idx = {v: i for i, v in enumerate(keep)}


def pigment(q):
    x, y, z = q
    a = abs(x)

    def spot(X, Y, W, H):
        return exp(-(((a - X) / W) ** 2) - ((y - Y) / H) ** 2) * clamp((z - 0.64) * 2)

    c = mix(
        color("ba7855"),
        color("bf6046"),
        spot(0.47, 8, 0.29, 0.19) * 0.73 + spot(0.045, 7.8, 0.19, 0.16) * 0.44,
    )
    c = mix(c, color("893c35"), spot(0.09, 7.51, 0.22, 0.077))
    c = mix(
        c, color("512c28"), spot(0.32, 8.225, 0.25, 0.115) * 0.81 + spot(0.05, 7.731, 0.134, 0.042) * 0.53
    )
    if not female:
        c = mix(c, color("3d302a"), clamp((7.62 - y) * 3 + a * 1.6 - 0.42) * 0.74)
    if not female and (
        (
            z > 0.46
            and (
                y < 7.36 + 0.93 * a
                and (y < 7.39 or a > 0.285)
                or (7.57 < y < 7.68 - 0.24 * a and a < 0.29)
                or a > 0.60
                and z < 1.10
            )
        )
        and 7.01 < y < 8.36
        and z < 1.675
    ):
        c = mix(c, color("37231a"), 0.88)
    if y > max(7.5, 8.16 + 0.665 * (z - 0.52)) and (z < 0.72 or y > 8.38):
        c = color("2f211e")
    return shade(c, R(0.88, 1.09) * (0.61 + 0.39 * clamp((y - 7.02) * 1.95)))


emit(
    "skin",
    [place(verts[i]) for i in keep],
    [[idx[i] for i in p] for p in polys],
    [pigment(verts[i]) for i in keep],
    [(verts[i].x * 0.5 + 0.5, verts[i].y * 0.5) for i in keep],
)


# Mechones curvados de anchura decreciente. Cada fibra se ancla en la superficie.
def fiber(path, w, c, n=4):
    spine(
        "locks",
        [place(q) for q in path],
        [w * 0.105 * (0.045 if i == len(path) - 1 else 1 - 0.64 * i / len(path)) for i in range(len(path))],
        c,
        n,
        flat=0.52,
        caps=False,
    )


umber = color("321e19")
for s in [-1, 1]:
    for j in range(34 if low else 70):
        f = rng()
        x = 0.113 + 0.405 * f
        y = 8.34 + 0.084 * sin(f * 2.85) - 0.025 * f + R(-0.024, 0.019)
        z = 1.579 - 0.38 * x * x - 0.65 * x**4
        fiber(
            [
                (x * s, y, z - 0.063),
                (x * s, y, z + 0.004),
                ((x + 0.05) * s, y + 0.024, z - 0.012),
                ((x + 0.105) * s, y + 0.017 - f * 0.044, z - 0.041),
            ],
            R(0.006, 0.018),
            shade(umber, R(0.23, 0.89)),
            3,
        )
for p in ([] if female else polys):
    q = sum((verts[i] for i in p), V()) / 4
    x, y, z = q
    a = abs(x)
    if z < 0.55 or y > 8.34 or y < 6.99:
        continue
    beard = (
        y < 7.31 + 0.93 * a
        and (y < 7.38 or a > 0.285)
        or (7.57 < y < 7.68 - 0.24 * a and a < 0.29)
        or a > 0.60
        and z < 1.10
    )
    if not beard or z > 1.675:
        continue
    nor = (verts[p[1]] - verts[p[0]]).cross(verts[p[2]] - verts[p[0]]).normalized()
    if nor.z < -0.16:
        continue
    for j in range(1 if low else 4):
        v = q.lerp(verts[random.choice(p)], rng())
        l = R(0.067, 0.162) if y < 7.39 else R(0.037, 0.078)
        vec = V((x * 0.4 if y > 7.5 else -x * 0.4, -1, -0.16))
        fiber(
            [
                v - nor * 0.022,
                v + nor * 0.025 + vec * 0.017,
                v + nor * 0.043 + vec * l * 0.54,
                v + nor * 0.04 + vec * l,
            ],
            R(0.008, 0.022),
            shade(umber, R(0.27, 1.14) if rng() < 0.96 else 3.9),
            3,
        )
