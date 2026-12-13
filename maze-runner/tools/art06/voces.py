"""Cuatro llamadas de aviso originales. No se usa ninguna muestra externa."""

from math import sin, exp, tau
import random, subprocess, array
from pathlib import Path

src = Path("art05/sonidos")
src.mkdir(parents=True, exist_ok=True)
sr = 24000
rng = random.Random(384)


def ping(t, f, decay):
    return 0 if t < 0 else sin(tau * t * f) * exp(-t * decay) * min(1, t * 280)


for name in ["nhal", "ossia", "urd", "veyra"]:
    out = []
    low = mid = phase = 0
    for n in range(int(sr * 2.7)):
        t = n / sr
        hiss = rng.uniform(-1, 1)
        low += 0.032 * (hiss - low)
        mid += 0.18 * (hiss - mid)
        if name == "nhal":
            # Contrabajo de madera, aire entre las raíces y dos roturas secas.
            phase += tau * (48 + 61 * exp(-2 * t) + 4 * sin(t * 21) + 1.4 * mid) / sr
            v = (
                (sin(phase) + 0.61 * sin(phase * 2.011) + 0.38 * sin(phase * 4.02) + 2.4 * low)
                * exp(-t * 1.78)
                * min(1, 8 * t)
            )
            for a in [0.19, 0.33, 0.79]:
                v += ping(t - a, 161, 13) + mid * ping(t - a, 364, 27)
        elif name == "ossia":
            # Bolsa de aire que se vacía bajo el agua.
            phase += tau * (177 + 55 * sin(6 * t) + 14 * sin(23 * t)) / sr
            v = (
                (sin(phase + 0.54 * sin(phase * 0.483)) + 0.47 * sin(phase * 2.07) + 2 * low)
                * (0.49 + 0.28 * sin(23 * t) + 0.21 * sin(53 * t))
                * exp(-1.3 * t)
            )
            for a in [0.06, 0.43, 0.72, 1.3]:
                v += ping(t - a, 350 - 95 * a, 9)
        elif name == "urd":
            # Dos golpes de metal. Parciales inarmónicos de una gran campana fisurada.
            v = sum(
                k * ping(t - a, f, d)
                for f, d, k in [
                    (62, 1.4, 0.85),
                    (147, 1.8, 0.45),
                    (248, 2.4, 0.41),
                    (398, 2.7, 0.32),
                    (722, 3.8, 0.34),
                    (1213, 5, 0.25),
                ]
                for a in (0.06, 0.64)
            )
            v += mid * sum(ping(t - a, 80, 11) for a in (0.06, 0.64))
        else:
            # Dos corrientes de aire afinadas a una quinta, descenso y aspiración final.
            phase += tau * (540 - 287 * t / 2.7 + 74 * sin(4 * t) + 11 * sin(t * 38)) / sr
            v = (sin(phase) + 0.45 * sin(phase * 1.502) + mid * 1.6) * sin(t * 3.1) ** 2 * exp(-t * 1.18)
        out.append(v * min(1, t * 75, (2.7 - t) * 3))
    for delay, gain in ((0.109, 0.29), (0.216, 0.16)):
        d = int(sr * delay)
        for n in range(d, len(out)):
            out[n] += gain * out[n - d]
    peak = max(map(abs, out))
    data = array.array(
        "h", (round(23100 * x / peak * min(1, (len(out) - i) / 1600)) for i, x in enumerate(out))
    )
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(sr),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "libvorbis",
            "-q:a",
            "4",
            str(src / (name + ".ogg")),
        ],
        input=data.tobytes(),
        check=True,
    )
