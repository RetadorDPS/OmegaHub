"""Cabezas individuales con órbitas registradas. Ver source.py de Arte 04."""

import os, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from escultura import *

src = Path(os.environ.get("MH_DIR", "/tmp/m3"))
base = []
polys = []
body = False
for row in open(src / "base.obj"):
    a = row.split()
    if not a:
        continue
    if a[0] == "v":
        base.append(Vector(tuple(map(float, a[1:4]))))
    if a[0] == "g":
        body = a[1] == "body"
    if a[0] == "f" and body:
        polys.append([int(q.split("/")[0]) - 1 for q in a[1:]])


def load(name, dy=0, dz=0):
    p = [v.copy() for v in base]
    f = src / (name + ".target")
    assert "CC0" in f.read_text()[:512]
    for row in open(f):
        if not row.strip() or row.startswith("#"):
            continue
        i, *delta = row.split()
        p[int(i)] += Vector(tuple(map(float, delta)))
    for v in p:
        v.y += dy
        v.z += dz
    return p


ref = load("caucasian-male-young")
for role, target, skin, hair in [
    ("silas", load("caucasian-male-old", 0.376, 0.084), (0.485, 0.209, 0.118), (0.315, 0.285, 0.252)),
    ("brann", load("african-male-young", -0.641), (0.289, 0.126, 0.069), (0.039, 0.022, 0.016)),
    ("teo", load("asian-male-young", 1.186, 0.113), (0.416, 0.188, 0.095), (0.055, 0.027, 0.014)),
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng.seed(541)
    silas = role == "silas"
    brann = role == "brann"
    old = 1 if silas else 0.28 if brann else 0.07

    def mask(x, y, a, b, w, h):
        return exp(-(((x - a) / w) ** 2 + ((y - b) / h) ** 2))

    def reshape(j):
        a, b = ref[j], target[j]
        x, y, z = a
        u = abs(x)
        keep = max(mask(u, y, 0.3, 8.214, 0.274, 0.158), mask(u, y, 0.38, 8.21, 0.218, 0.14))
        blend = min(1, max(0, (y - 6.75) * 4)) * max(0, min(1, (9.39 - y) * 1.48))
        v = a.lerp(b, blend * (1 - min(1, keep * 1.72)))
        v.x *= 1 + (0.168 if brann else -0.048 if silas else -0.092) * mask(u, y, 0.48, 7.44, 0.38, 0.29)
        if z > 1:
            v.z += (0.126 if silas else 0.015 if brann else -0.055) * mask(u, y, 0, 7.93, 0.11, 0.21)
            v.z -= 0.026 * old * mask(u, y, 0.36, 8.07, 0.26, 0.034)
            v.z -= 0.034 * old * mask(u, y, 0.252 - (y - 7.5) * 0.24, 7.64, 0.05, 0.22)
            v.y -= 0.036 * old * mask(u, y, 0.17, 7.53, 0.1, 0.07)
            if silas:
                v.z -= 0.023 * mask(x, y, 0.154, 8.046, 0.031, 0.22)
        return (0.108 * v.x, 0.106 * (v.y - 7.83), 0.105 * (v.z - 0.47) - 0.008)

    polys2 = [p for p in polys if min(ref[j].y for j in p) > 6.76]
    keep = sorted(set(sum(polys2, [])))
    idx = {v: i for i, v in enumerate(keep)}
    points.extend((x, -z, y) for x, y, z in map(reshape, keep))
    faces.extend(tuple(idx[i] for i in p) for p in polys2)
    o = build("skin")

    def pigment(i, x, y, z):
        a = abs(x)
        c = Vector(skin)
        if z > 0.038:
            c = c.lerp(Vector((0.366, 0.089, 0.057)), 0.64 * mask(a, y, 0.043, 0.012, 0.026, 0.014))
            c = c.lerp(Vector((0.242, 0.055, 0.038)), mask(a, y, 0.01, -0.032, 0.024, 0.009))
            c *= (
                1 - 0.66 * mask(a, y, 0.032, 0.042, 0.022, 0.012) - 0.42 * mask(a, y, 0, -0.013, 0.019, 0.006)
            )
            c *= 1 - old * 0.23 * mask(a, y, 0.034, 0.027, 0.022, 0.005)
            if y < -0.028 and (a > 0.027 or y < -0.045):
                c = c.lerp(Vector(hair), 0.83 if role != "teo" else 0.23)
        return c * (0.938 + rng.random() * 0.097) * min(1, max(0.48, (y + 0.123) * 13))

    paint(o, pigment)
    pig.clear()

    def tuft(x, y, z, dx, dy, dz, w, c):
        loft(
            [
                (x, y, z - 0.002, w, 0.002),
                (x + dx * 0.5, y + dy * 0.49, z + 0.002, w * 0.94, 0.002),
                (x + dx, y + dy, z + dz, 0.00008, 0.00008),
            ],
            c,
            n=3,
        )

    for s in [-1, 1]:
        for j in range(84):
            t = rng.random()
            x = (0.012 + 0.041 * t) * s
            y = 0.056 + 0.007 * sin(pi * t) - 0.003 * t + rng.uniform(-0.002, 0.002)
            ok, p, _, _ = o.ray_cast((x, -0.3, y), (0, 1, 0))
            if ok:
                tuft(
                    x,
                    y,
                    -p.y,
                    0.005 * s,
                    0.003 - 0.006 * t,
                    0.002,
                    0.001,
                    Vector(hair) * rng.uniform(0.26, 0.87),
                )
    if role != "teo":
        for j in range(1180 if silas else 820):
            x = rng.uniform(-0.065, 0.065)
            y = rng.uniform(-0.078, 0.017)
            a = abs(x)
            mustache = 0.019 < y + 0.044 < 0.03 and a < 0.024
            if not mustache and y > -0.047 + max(0, a - 0.024) * 1.38:
                continue
            ok, p, _, _ = o.ray_cast((x, -0.3, y), (0, 1, 0))
            if not ok or -p.y < 0.017:
                continue
            dx = 0.01 * (1 if x > 0 else -1) if mustache else -x * 0.18
            l = rng.uniform(0.008, 0.016) if mustache else rng.uniform(0.033, 0.065) * (1 if silas else 0.52)
            tuft(
                x,
                y,
                -p.y,
                dx,
                -l,
                0.006 if mustache else rng.uniform(-0.013, 0.007),
                rng.uniform(0.001, 0.003),
                Vector(hair) * rng.uniform(0.34, 1.28),
            )
    locks = build("locks")
    paint(locks, lambda i, *_: pig[i])
    bpy.ops.export_scene.gltf(
        filepath=str(Path("models", role + "05.glb").resolve()),
        export_materials="NONE",
        export_vertex_color="ACTIVE",
    )
