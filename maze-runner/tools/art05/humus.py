"""Baldosa periódica de suelo forestal. Altura, oclusión local y pigmento."""

import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

rng = np.random.default_rng(116)
N = 768
uv = np.indices((N, N)) / N


def field(n):
    return map_coordinates(rng.normal(size=(n, n)), uv * n, mode="grid-wrap", order=3)


def blend(a, b, t):
    v = np.clip(t, 0, 1)[..., None]
    return a * (1 - v) + v * b


h = field(8) * 3 + field(19) * 2 + field(38) + field(100) * 0.53 + field(217) * 0.43 + field(480) * 0.35
grain = rng.normal(size=h.shape)
moss = field(7) * 0.4 + field(36) * 0.21 + field(124) * 0.18 + h * 0.054 + grain * 0.1
albedo = blend(np.array([74, 58, 43]), np.array([93, 102, 53]), moss + 0.67)
h += 0.28 * grain
# Gravas con perfil convexo, fragmentos de hojas, acículas en estratos.
for i in range(4900):
    x, y = rng.integers(0, N, size=2)
    a = rng.random() * np.pi
    w, l, k = (
        (rng.uniform(1, 6), rng.uniform(1, 7), 0)
        if i < 1550
        else (rng.uniform(0.52, 1.9), rng.uniform(3, 14), 1)
    )
    r = int(max(w, l)) + 1
    v, u = np.mgrid[-r : r + 1, -r : r + 1]
    d = (u * np.cos(a) + v * np.sin(a)) / w
    t = (-u * np.sin(a) + v * np.cos(a)) / l
    b = np.clip(1 - d * d - t * t, 0, 1) ** 0.54
    coord = ((v + y) % N, (u + x) % N)
    p = rng.choice(
        [[97, 91, 79], [64, 61, 55], [117, 107, 81]]
        if not k
        else [[125, 83, 39], [102, 103, 50], [146, 113, 61], [62, 56, 35]]
    )
    albedo[coord] = blend(albedo[coord], np.array(p), b)
    h[coord] += b * (1.9 if not k else 0.54)
ao = np.clip(0.98 + 0.068 * (h - gaussian_filter(h, 3, mode="wrap")) + 0.022 * h, 0.52, 1.26)
albedo = albedo * ao[..., None] + grain[..., None] * 8
dy, dx = [np.roll(h, 1, i) - np.roll(h, -1, i) for i in [0, 1]]
normal = np.stack([dx, -dy, np.ones(h.shape) * 2.65], axis=-1)
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
for label, array in [("humus", albedo), ("humus_nor", 127.5 * (1 + normal))]:
    Image.fromarray(np.uint8(np.clip(array, 0, 255))).save("textures/" + label + ".webp", quality=90)
