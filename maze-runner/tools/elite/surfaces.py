"""Horneado de alturas procedurales, rugosidad, oclusión de surcos y normales tangentes."""

import numpy as np
from scipy.ndimage import gaussian_filter as blur
from PIL import Image, ImageDraw

n = 512
rng = np.random.default_rng(907)
y, x = np.indices((n, n))


def noise(k):
    a = blur(rng.normal(size=(n, n)), k, mode="wrap")
    return a / a.std()


def save(name, h, rough, strength):
    # Abanicos de nácar, en filas alternas, en el canal azul libre de la aleación.
    inlay = np.zeros_like(h)
    if name == "alloy":
        for row in range(-1, 10):
            u = ((x / 128 + 0.5 * (row % 2) + 0.5) % 1 - 0.5) * 2
            v = (y - row * 64) / 64
            r = np.hypot(u, v)
            inside = (r < 1) & (v >= 0)
            fan = (np.cos(20 * np.arctan2(v, u)) > 0.74) & (r > 0.29) & (r < 0.79)
            inlay = np.where(
                inside, fan * 0.54 + ((r < 0.97) & (r > 0.90)) * 0.81 + (r < 0.146) * 0.96, inlay
            )
        h = h - inlay * 0.59
        rough = rough + inlay * 0.32
    a, b = np.gradient(blur(h, 0.68, mode="wrap"))
    d = np.stack([-b * strength, a * strength, np.ones_like(a)], -1)
    d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    Image.fromarray((127.5 + d * 127).astype(np.uint8)).save(
        "elite/" + name + "-n.jpg", quality=92, subsampling=0
    )
    raw = np.stack([1 - np.clip((blur(h, 4) - h) * 0.139, 0, 0.53), np.clip(rough, 0.16, 0.98), inlay], -1)
    Image.fromarray(np.uint8(raw * 255)).save("elite/" + name + "-r.jpg", quality=93, subsampling=0)


im = Image.new("L", (n, n))
g = ImageDraw.Draw(im)
for _ in range(430):
    a, b = rng.uniform(0, n, 2)
    l = rng.exponential(15)
    g.line((a, b, a + l, b + rng.normal() * l * 0.35), int(rng.uniform(32, 255)), 1)
scratch = np.asarray(im) / 255
h = noise(1) * 0.059 + noise(5) * 0.11 + noise(19) * 0.14 - scratch
save("alloy", h, 0.38 + 0.065 * noise(17) + 0.05 * noise(1) + scratch * 0.38, 1.18)
save("leather", noise(0.86) * 0.22 + noise(4) * 0.23, 0.7 + 0.1 * noise(7), 0.8)
save("skin", noise(0.55) * 0.17 + noise(3) * 0.07, 0.62 + noise(9) * 0.055, 0.3)
save(
    "weave",
    np.sin(x * np.pi / 2) * np.cos(y * np.pi / 2) * 0.24 + noise(3) * 0.14,
    0.86 + noise(2) * 0.08,
    0.87,
)
h = np.sin(y * np.pi / 16 + 0.86 * np.cos(x * np.pi / 16)) + 0.48 * np.cos(x * np.pi / 8)
save("scales", np.tanh(h * 2.7) + noise(1) * 0.083, 0.51 + noise(4) * 0.074, 0.96)
