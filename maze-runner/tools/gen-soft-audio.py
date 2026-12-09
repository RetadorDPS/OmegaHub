#!/usr/bin/env python3
"""EXTRA — Audio original generado por código (sin muestras de terceros).

Genera, de forma determinista (semilla fija), con numpy + ffmpeg:
  · audio/music/area_ambient.mp3  pieza ambiental del Área (bucle sin corte)
  · audio/sfx/pickup_soft_{1,2,3}.mp3, resource_soft_{1,2}.mp3,
    coin_soft_{1,2}.mp3, reward_soft_{1,2}.mp3, levelup_soft.mp3
  · audio/music/sting_discovery_soft.mp3  (descubrimiento, breve)
y actualiza audio/manifest.json.

Música: re dórico, cuatro acordes de 12 s (Rem9, Sib maj7, Fa maj9, Do add9)
en tres vueltas con voces distintas; colchón aditivo (parciales suaves,
ataques y caídas lentas), bordón grave, campanas pentatónicas dispersas,
aire filtrado y reverberación por convolución CIRCULAR, de modo que el
final enlaza con el principio sin costura.
Uso: python3 tools/gen-soft-audio.py
"""
import json, os, subprocess, tempfile
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, 'audio')
rng = np.random.default_rng(20261209)


def hz(n):  # nota MIDI → Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def env_adsr(n, a, r, sustain=1.0):
    t = np.arange(n) / SR
    e = np.ones(n) * sustain
    ka = t < a
    e[ka] = (np.sin(0.5 * np.pi * t[ka] / a) ** 2) * sustain
    kr = t > (n / SR - r)
    e[kr] *= np.cos(0.5 * np.pi * (t[kr] - (n / SR - r)) / r) ** 2
    return e


def place(buf, sig, start, wrap=True):
    """Suma sig en buf desde start (muestras); con wrap, lo que sobra da la vuelta."""
    n = len(buf)
    s = start % n if wrap else start
    end = s + len(sig)
    if end <= n:
        buf[s:end] += sig
    elif wrap:
        k = n - s
        buf[s:] += sig[:k]
        rest = sig[k:]
        while len(rest):
            m = min(len(rest), n)
            buf[:m] += rest[:m]
            rest = rest[m:]
    else:
        buf[s:] += sig[:n - s]


def fft_filter(x, lo=None, hi=None, slope=1.0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if hi:
        g *= 1 / (1 + (f / hi) ** (2 * slope))
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** (2 * slope))
    return np.fft.irfft(X * g, len(x))


def reverb_circular(x, seconds=3.6, damp=4200, seed=1):
    """Convolución circular (longitud = la del bucle) con una cola sintética."""
    n = len(x)
    r = np.random.default_rng(seed)
    m = int(seconds * SR)
    t = np.arange(m) / SR
    ir = r.standard_normal(m) * np.exp(-t * 6.9 / seconds)
    ir = fft_filter(ir, lo=120, hi=damp)
    ir[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    h = np.zeros(n)
    h[:m] = ir
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), n)


def pad_note(freq, dur, a=3.0, r=4.5, bright=0.35, detune=0.0035):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in (-detune, 0.0, detune):
        f = freq * (1 + d)
        ph = rng.uniform(0, 2 * np.pi)
        for k, amp in ((1, 1.0), (2, bright * 0.5), (3, bright * 0.22), (4, bright * 0.08)):
            vib = 1 + 0.0012 * np.sin(2 * np.pi * (0.13 + 0.02 * k) * t + ph)
            out += amp * np.sin(2 * np.pi * f * k * t * vib + ph * k)
    # respiración lenta del colchón
    out *= 0.82 + 0.18 * np.sin(2 * np.pi * 0.07 * t + rng.uniform(0, 6.28))
    return out * env_adsr(n, a, r) / 3


def bell(freq, dur=3.2, amp=1.0, partials=((1, 1.0, 1.0), (2.756, 0.32, 1.7), (5.404, 0.12, 2.6), (8.933, 0.04, 3.4))):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, a, dk in partials:
        out += a * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t * dk * 1.6)
    att = min(n, int(0.004 * SR))
    out[:att] *= np.linspace(0, 1, att)
    return out * amp


def to_mp3(stereo, path, kbps=96):
    stereo = np.clip(stereo, -1, 1)
    pcm = (stereo * 32767).astype('<i2')
    with tempfile.NamedTemporaryFile(suffix='.raw', delete=False) as f:
        f.write(pcm.tobytes())
        raw = f.name
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', raw,
                    '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path], check=True)
    os.unlink(raw)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                               capture_output=True, text=True).stdout)
    return dur


def normalize(st, rms_db=-21.0, peak=0.89):
    rms = np.sqrt(np.mean(st ** 2)) + 1e-9
    st = st * (10 ** (rms_db / 20) / rms)
    pk = np.max(np.abs(st))
    if pk > peak:  # limitador suave
        st = np.tanh(st / peak * 1.1) * peak / np.tanh(1.1)
    return st


# ----------------------------------------------------------------- música
def area_music():
    CH = 12.0                       # s por acorde
    chords = [                      # voces (MIDI) por vuelta: re dórico
        [[50, 57, 60, 64, 65], [50, 57, 62, 65, 69], [50, 53, 60, 64, 69]],   # Rem9
        [[46, 53, 57, 62, 64], [46, 50, 57, 62, 65], [46, 53, 58, 62, 69]],   # Sib maj7(9)
        [[41, 53, 57, 60, 67], [41, 52, 57, 60, 64], [41, 55, 57, 64, 67]],   # Fa maj9
        [[48, 55, 62, 64, 67], [48, 52, 55, 62, 67], [48, 55, 60, 64, 74]],   # Do add9
    ]
    loops = 3
    L = int(CH * 4 * loops * SR)    # 144 s
    left, right = np.zeros(L), np.zeros(L)
    # colchón: cada acorde se solapa 4 s con el siguiente
    for v in range(loops):
        for c, ch in enumerate(chords):
            start = int(((v * 4 + c) * CH - 2.0) * SR)
            for i, nt in enumerate(ch[v]):
                sig = pad_note(hz(nt), CH + 4.5, a=3.2, r=4.8, bright=0.24 if nt < 55 else 0.55)
                g = 0.11 if nt < 50 else 0.15 if nt < 60 else 0.19
                pan = 0.5 + 0.32 * np.sin(i * 1.7 + v)
                place(left, sig * g * np.sqrt(1 - pan), start)
                place(right, sig * g * np.sqrt(pan), start)
    # bordón grave (re) que respira
    t = np.arange(L) / SR
    drone = (np.sin(2 * np.pi * hz(38) * t) + 0.3 * np.sin(2 * np.pi * hz(50) * t)) * (0.55 + 0.45 * np.sin(2 * np.pi * t / (L / SR) * 3 - 1.2) ** 2)
    left += drone * 0.04
    right += drone * 0.04
    # campanas: pentatónica de re menor, dispersas y suaves
    penta = [62, 65, 67, 69, 72, 74, 77, 79, 81]
    tt = 3.0
    while tt < L / SR:
        nt = penta[rng.integers(len(penta))]
        sig = bell(hz(nt), 3.6, amp=0.09 * rng.uniform(0.6, 1.0))
        pan = rng.uniform(0.15, 0.85)
        s = int(tt * SR)
        place(left, sig * np.sqrt(1 - pan), s)
        place(right, sig * np.sqrt(pan), s)
        if rng.random() < 0.35:     # eco de una quinta
            sig2 = bell(hz(nt + 7 if nt + 7 <= 84 else nt - 5), 3.0, amp=0.05)
            place(left, sig2 * np.sqrt(pan), s + int(0.42 * SR))
            place(right, sig2 * np.sqrt(1 - pan), s + int(0.42 * SR))
        tt += rng.uniform(2.6, 6.5)
    # aire: ruido filtrado con olas lentas
    air = fft_filter(rng.standard_normal(L), lo=250, hi=2400)
    air /= np.max(np.abs(air)) + 1e-9
    wave = 0.4 + 0.6 * np.sin(2 * np.pi * t / 16.0) ** 2
    left += air * wave * 0.018
    right += np.roll(air, SR // 3) * wave * 0.018
    # reverberación (circular: el bucle no tiene costura)
    wetL = reverb_circular(left, 4.2, 3600, seed=3)
    wetR = reverb_circular(right, 4.2, 3600, seed=4)
    st = np.stack([left * 0.62 + wetL * 0.75, right * 0.62 + wetR * 0.75], axis=1)
    st = fft_filter(st[:, 0], hi=9000)[:, None] * [1, 0] + fft_filter(st[:, 1], hi=9000)[:, None] * [0, 1]
    st = normalize(st, -21.5)
    return st


# ----------------------------------------------------------------- efectos
def stereo(x, pan=0.5):
    return np.stack([x * np.sqrt(1 - pan), x * np.sqrt(pan)], axis=1)


def tail(x, sec=0.6, wet=0.22, seed=7):
    """Cola corta de sala (lineal, no circular)."""
    m = int(sec * SR)
    r = np.random.default_rng(seed)
    t = np.arange(m) / SR
    ir = r.standard_normal(m) * np.exp(-t * 6.9 / sec)
    ir = fft_filter(ir, lo=200, hi=5000)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    n = len(x) + m
    y = np.fft.irfft(np.fft.rfft(np.pad(x, (0, m)), n * 1) * np.fft.rfft(np.pad(ir, (0, n - m))), n)
    out = np.pad(x, (0, m)) + y * wet
    fade = int(0.05 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def sfx_pickup(semi=0):
    n = int(0.16 * SR); t = np.arange(n) / SR
    f = hz(79 + semi)
    tone = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 32)
    click = fft_filter(rng.standard_normal(n), lo=800, hi=3500) * np.exp(-t * 160) * 0.18
    x = (tone * 0.5 + click)
    x[:40] *= np.linspace(0, 1, 40)
    return tail(x, 0.35, 0.18)


def sfx_resource(semi=0):
    n = int(0.25 * SR); t = np.arange(n) / SR
    f = hz(60 + semi)
    knock = (np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + 0.45 * np.sin(2 * np.pi * f * 2.31 * t) * np.exp(-t * 40))
    thud = fft_filter(rng.standard_normal(n), lo=150, hi=1200) * np.exp(-t * 70) * 0.25
    x = knock * 0.55 + thud
    x[:30] *= np.linspace(0, 1, 30)
    return tail(x, 0.3, 0.15)


def sfx_coin(semi=0):
    x = bell(hz(91 + semi), 0.45, 0.4, ((1, 1.0, 9), (1.505, 0.5, 11), (2.42, 0.25, 14)))
    return tail(x, 0.4, 0.2)


def sfx_reward(var=0):
    notes = [(81, 0.0), (88, 0.085)] if var == 0 else [(76, 0.0), (83, 0.085)]
    n = int(0.75 * SR)
    x = np.zeros(n)
    for nt, d in notes:
        b = bell(hz(nt), 0.7, 0.4, ((1, 1.0, 3.2), (3.0, 0.18, 5.0), (4.07, 0.06, 7.0)))
        s = int(d * SR)
        x[s:s + len(b)] += b[:n - s]
    return tail(x, 0.7, 0.25)


def sfx_levelup():
    n = int(1.5 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for i, nt in enumerate((69, 73, 76, 81)):
        b = bell(hz(nt), 1.4, 0.32, ((1, 1.0, 1.6), (2.0, 0.22, 2.4), (3.0, 0.08, 3.4)))
        s = int(i * 0.07 * SR)
        x[s:s + len(b)] += b[:n - s]
    pad = sum(np.sin(2 * np.pi * hz(nt) * t) for nt in (57, 64, 69)) / 3
    x += pad * env_adsr(n, 0.35, 1.0) * 0.14
    return tail(x, 1.0, 0.3)


def sting_discovery():
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    pad = sum(pad_note(hz(nt), 2.6, a=0.6, r=1.6, bright=0.25) for nt in (50, 57, 64)) * 0.5
    x = pad.copy()
    for nt, d in ((77, 0.25), (81, 0.55), (84, 0.9)):
        b = bell(hz(nt), 1.6, 0.16)
        s = int(d * SR)
        x[s:s + len(b)] += b[:n - s]
    return tail(x, 1.4, 0.35)


def main():
    man_p = os.path.join(AUD, 'manifest.json')
    man = json.load(open(man_p))
    made = {}
    print('· música del Área…', flush=True)
    st = area_music()
    p = os.path.join(AUD, 'music', 'area_ambient.mp3')
    made['music/area_ambient'] = dict(dur=round(to_mp3(st, p, 96), 3), loop=True, bytes=os.path.getsize(p), src='generado: tools/gen-soft-audio.py')
    sfx = {
        'pickup_soft_1': stereo(sfx_pickup(0), 0.5), 'pickup_soft_2': stereo(sfx_pickup(2), 0.46), 'pickup_soft_3': stereo(sfx_pickup(-2), 0.54),
        'resource_soft_1': stereo(sfx_resource(0)), 'resource_soft_2': stereo(sfx_resource(3)),
        'coin_soft_1': stereo(sfx_coin(0)), 'coin_soft_2': stereo(sfx_coin(2)),
        'reward_soft_1': stereo(sfx_reward(0)), 'reward_soft_2': stereo(sfx_reward(1)),
        'levelup_soft': stereo(sfx_levelup()),
    }
    for k, x in sfx.items():
        x = x * (0.35 / (np.max(np.abs(x)) + 1e-9))   # pico −9 dBFS: discretos
        p = os.path.join(AUD, 'sfx', k + '.mp3')
        made['sfx/' + k] = dict(dur=round(to_mp3(x, p, 64), 3), loop=False, bytes=os.path.getsize(p), src='generado: tools/gen-soft-audio.py')
    x = stereo(sting_discovery()); x = x * (0.32 / (np.max(np.abs(x)) + 1e-9))
    p = os.path.join(AUD, 'music', 'sting_discovery_soft.mp3')
    made['music/sting_discovery_soft'] = dict(dur=round(to_mp3(x, p, 80), 3), loop=False, bytes=os.path.getsize(p), src='generado: tools/gen-soft-audio.py')
    man.update(made)
    json.dump(dict(sorted(man.items())), open(man_p, 'w'), indent=0, ensure_ascii=False)
    for k, v in made.items():
        print(f'  {k}: {v["dur"]} s, {v["bytes"] // 1024} KB')


if __name__ == '__main__':
    main()
