"""Atlas PBR 4x4. Rojo oclusión, verde rugosidad, azul metalicidad. UV con margen de 4 px."""

import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw

r = np.random.default_rng(411)
n = 256
y, x = np.indices((n, n))


def noise(s):
    a = gaussian_filter(r.normal(size=x.shape), s, mode="wrap")
    return a / a.std()


fine, grain, cloud, earth = noise(0.65), noise(2), noise(7), noise(18)
wear = np.maximum(0, cloud - 0.71) * np.abs(grain)
slope = np.sin(0.14 * x + 0.65 * cloud + 1.6 * earth)
wave = np.sin(0.75 * y + 0.94 * cloud + np.floor(x / 16) * np.pi) + np.cos(x * np.pi / 8)
weave = np.sin(x * np.pi / 2) * np.cos(y * np.pi / 2)
rim = np.abs(np.cos(x * np.pi / 16) * np.cos(y * np.pi / 16)) ** 7
fur = np.sin(x * 1.14 + 0.59 * cloud + earth) + 0.3 * fine
rows = [
    (0.13 * grain + 0.05 * fine - wear, 0.34, 0.88),
    (rim + 0.04 * grain - 0.48 * wear, 0.38, 0.84),
    (0.28 * fine + 0.17 * grain, 0.7, 0.01),
    (0.32 * weave + 0.17 * fine, 0.88, 0),
    (0.49 * slope + 0.13 * fine, 0.74, 0),
    (0.09 * slope + 0.2 * grain, 0.59, 0.02),
    (0.98 * cloud + 0.22 * fine + 0.5 * grain, 0.92, 0),
    (0.06 * cloud, 0.21, 0.23),
    (0.51 * wave + 0.06 * fine, 0.54, 0.07),
    (0.09 * fine, 0.73, 0),
    (0.44 * fur, 0.91, 0),
    (wear + 0.21 * grain, 0.79, 0.38),
    (0.4 * cloud + 0.35 * grain + 0.26 * fine, 0.92, 0),
    (0.75 * earth + 0.41 * grain + 0.3 * fine, 0.58, 0),
    (0.62 * slope + 0.23 * cloud, 0.84, 0.03),
    (0.13 * grain + 0.15 * fine, 0.65, 0.1),
]
normal = np.zeros((4 * n, 4 * n, 3))
orm = normal.copy()
for i, (h, rough, metal) in enumerate(rows):
    a, b = np.gradient(h)
    v = np.stack([-b, -a, np.ones_like(h)], -1)
    cut = np.s_[i // 4 * n : (i // 4 + 1) * n, i % 4 * n : (i % 4 + 1) * n]
    normal[cut] = 0.5 + 0.5 * v / np.linalg.norm(v, axis=-1, keepdims=True)
    orm[cut] = np.stack(
        [
            1 - 0.33 * np.maximum(0, gaussian_filter(h, 3) - h) - 0.05 * np.abs(earth),
            rough + 0.047 * cloud + 0.08 * wear,
            metal * np.ones_like(h),
        ],
        -1,
    )
for name, a in [("relieve", normal), ("orm", orm)]:
    Image.fromarray(np.uint8(255 * np.clip(a, 0, 1))).save("art04/" + name + ".webp", quality=93)
im = Image.new("L", (128, 256))
d = ImageDraw.Draw(im)
for _ in range(160):
    x = r.normal(64, 23)
    t = r.uniform(0.62, 1)
    d.line(
        [(x * (1 - i * 0.065) + 4.2 * i + 6 * np.sin(i * 0.35 + x * 0.06), i * 25 * t) for i in range(11)],
        int(r.integers(93, 255)),
        int(r.integers(1, 4)),
    )
im.save("art04/fibras.png")
