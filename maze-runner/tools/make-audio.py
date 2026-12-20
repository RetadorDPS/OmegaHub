"""Maze Runner — banco de sonido (Misión 1): genera audio/sfx, audio/amb y
audio/music a partir de los originales CC0 seleccionados.

    python3 -I maze-runner/tools/make-audio.py [carpeta-raw] [carpeta-musica]

- carpeta-raw: archivos originales tal cual (ver assets-originales/audio/
  ORIGEN.tsv: id → repositorio espejo → ruta → página de OpenGameArt/Kenney).
- Todo se procesa con ffmpeg: recorte por regiones no silenciosas, capas,
  cambio de tono (varispeed o rubberband), ecualización, distorsión, eco,
  bucles sin corte (fundido cruzado + relleno) y normalización por categoría.
- Salida: MP3 mono 44.1 kHz (efectos y ambientes, compatibles con iOS y
  Android WebView) y MP3 estéreo para la música (se reproduce en streaming).

Nada de esto copia criaturas de películas o juegos: cada voz se monta con
capas de grabaciones genéricas (gruñidos, insectos, mecánica, respiraciones)
transformadas aquí.
"""
import json
import os
import subprocess
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ORIG = os.path.join(ROOT, '..', 'assets-originales', 'terceros', 'audio-cc0')
RAW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ORIG, 'sfx')
MUS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ORIG, 'musica')
OUT = os.environ.get('AUDIO_OUT') or os.path.join(ROOT, 'audio')
USED = set()
CUR = set()          # originales usados desde la última escritura (registro de licencias)
SOURCES = {}         # archivo publicado → originales de los que sale
SR = 44100
LOOP_PAD = 0.12      # relleno a cada lado de los bucles (ver audio/engine.js)

_cache = {}


def src_path(name):
    for e in ('.ogg', '.wav', '.mp3', '.flac'):
        p = os.path.join(RAW, name + e)
        if os.path.exists(p):
            USED.add(name + e)
            return p
    raise FileNotFoundError(name)


def load(name, filt=''):
    """Decodifica a float32 mono 44.1 kHz, aplicando un filtro ffmpeg opcional."""
    key = (name, filt)
    CUR.add(name)
    if key in _cache:
        return _cache[key]
    af = 'aformat=channel_layouts=mono,aresample=%d' % SR
    if filt:
        af += ',' + filt + ',aresample=%d' % SR
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src_path(name), '-af', af, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy()
    _cache[key] = a
    return a


def regions(name, thr_db=-40, min_sil=0.12, min_len=0.08):
    """Regiones con sonido (para fuentes que traen varias tomas en un archivo)."""
    a = load(name)
    win = int(SR * 0.01)
    n = len(a) // win
    if n == 0:
        return [(0, len(a))]
    rms = np.sqrt((a[:n * win].reshape(n, win) ** 2).mean(1) + 1e-12)
    on = 20 * np.log10(rms) > thr_db
    out, i = [], 0
    gap = int(min_sil * 100)
    while i < n:
        if on[i]:
            j = i
            last = i
            while j < n and (on[j] or j - last <= gap):
                if on[j]:
                    last = j
                j += 1
            if (last - i + 1) / 100 >= min_len:
                out.append((max(0, (i - 2) * win), min(len(a), (last + 4) * win)))
            i = j
        else:
            i += 1
    return out or [(0, len(a))]


def seg(name, k, filt=''):
    r = regions(name)
    s, e = r[k % len(r)]
    return load(name, filt)[s:e] if not filt else _slice_filtered(name, s, e, filt)


def _slice_filtered(name, s, e, filt):
    # el filtro puede cambiar la duración (varispeed): se recorta antes
    a = load(name)[s:e]
    return ffx(a, filt)


def ffx(a, filt):
    """Aplica una cadena de filtros ffmpeg a un array."""
    if not filt:
        return a
    p = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-af', filt + ',aresample=%d' % SR, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                       input=a.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).copy()


def vs(st):
    """Varispeed: cambia tono y duración a la vez (voz más grande/pequeña)."""
    f = 2 ** (st / 12)
    return 'asetrate=%d,aresample=%d' % (int(SR * f), SR)


def rb(st):
    """Cambio de tono sin cambiar la duración."""
    return 'rubberband=pitch=%.4f' % (2 ** (st / 12))


def clip(a, start=0.0, dur=None):
    s = int(start * SR)
    e = len(a) if dur is None else min(len(a), s + int(dur * SR))
    return a[s:e]


def mix(*layers):
    """layers: (array, gain_db, delay_s)"""
    n = max(int(d * SR) + len(x) for x, g, d in layers)
    out = np.zeros(n, np.float32)
    for x, g, d in layers:
        o = int(d * SR)
        out[o:o + len(x)] += x * (10 ** (g / 20))
    return out


def fade(a, fi=0.004, fo=0.03):
    a = a.copy()
    ni, no = min(len(a), int(fi * SR)), min(len(a), int(fo * SR))
    if ni:
        a[:ni] *= np.linspace(0, 1, ni)
    if no:
        a[-no:] *= np.linspace(1, 0, no)
    return a


def trim(a, thr_db=-50):
    m = np.abs(a)
    thr = 10 ** (thr_db / 20) * max(1e-9, m.max())
    idx = np.where(m > thr)[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(0.003 * SR)): idx[-1] + int(0.02 * SR)]


def norm(a, peak_db=-1.0, rms_db=None):
    a = a - a.mean()
    if rms_db is not None:
        r = np.sqrt((a ** 2).mean() + 1e-12)
        a = a * (10 ** (rms_db / 20) / r)
    p = np.abs(a).max() + 1e-9
    lim = 10 ** (peak_db / 20)
    if p > lim or rms_db is None:
        a = a * (lim / p)
    return a.astype(np.float32)


def make_loop(a, xf=1.0):
    """Bucle sin corte: el final se funde con el principio y se añade relleno
    a ambos lados, para que el motor recorte [PAD, dur-PAD] aunque el
    decodificador MP3 no elimine el retardo del codificador."""
    n = int(xf * SR)
    n = min(n, len(a) // 3)
    body = a[n:].copy()
    t = np.linspace(0, 1, n)
    body[-n:] = body[-n:] * np.cos(t * np.pi / 2) + a[:n] * np.sin(t * np.pi / 2)
    p = int(LOOP_PAD * SR)
    return np.concatenate([body[-p:], body, body[:p]]).astype(np.float32)


MANIFEST = {}


def write(cat, name, a, loop=False, br='64k', meta=None, stereo_src=None):
    d = os.path.join(OUT, cat)
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, name + '.mp3')
    if stereo_src is None:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-c:a', 'libmp3lame', '-b:a', br, '-ar', str(SR), path], input=a.astype(np.float32).tobytes(), check=True)
        dur = len(a) / SR
    else:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                        '-c:a', 'libmp3lame', '-b:a', br, '-ar', str(SR), path], input=stereo_src.astype(np.float32).tobytes(), check=True)
        dur = len(stereo_src) / 2 / SR
    MANIFEST[cat + '/' + name] = dict(dur=round(dur, 3), loop=loop, bytes=os.path.getsize(path), **(meta or {}))
    # si se reutiliza una mezcla ya cargada, hereda los originales de la anterior
    SOURCES[cat + '/' + name] = sorted(CUR) if CUR else SOURCES.get('_last', [])
    SOURCES['_last'] = SOURCES[cat + '/' + name]
    CUR.clear()
    return path


def sfx(name, a, peak=-1.0, rms=None, fi=0.004, fo=0.04, t=True, br='64k'):
    if t:
        a = trim(a)
    write('sfx', name, norm(fade(a, fi, fo), peak, rms), br=br)


def amb(name, a, peak=-3.0, rms=-24.0, xf=1.0, br='64k'):
    write('amb', name, norm(make_loop(a, xf), peak, rms), loop=True, br=br, meta=dict(pad=LOOP_PAD))


# ---------------------------------------------------------------- jugador
def player():
    # pisadas por superficie (varias tomas, mismo nivel)
    st = [f'foot_stone_{i}' for i in range(2, 7)] + [f'foot_concrete_{i}' for i in range(1, 5)]
    for i, s in enumerate(st):
        sfx(f'step_stone_{i + 1}', load(s, 'highpass=f=70'), rms=-20)
    for i in range(1, 7):
        sfx(f'step_dirt_{i}', load(f'foot_dirt_{i}', 'highpass=f=60,lowpass=f=9000'), rms=-21)
    gr = [f'foot_grass_{i}' for i in range(1, 6)] + ['foot_leaves_1', 'foot_leaves_2']
    for i, s in enumerate(gr):
        sfx(f'step_grass_{i + 1}', clip(load(s, 'highpass=f=90'), 0, 0.45), rms=-22)
    for i in range(1, 5):
        sfx(f'step_wood_{i}', load(f'foot_wood_{i}'), rms=-20)
        sfx(f'step_metal_{i}', load(f'foot_metal_{i}', 'highpass=f=120'), rms=-21)
    # grava: tomas sueltas de la grabación de grava + nieve crujiente
    k = 1
    for r in range(len(regions('foot_gravel_src'))):
        sfx(f'step_gravel_{k}', seg('foot_gravel_src', r), rms=-21); k += 1
    for i in range(1, 5):
        sfx(f'step_gravel_{k}', load(f'foot_snow_{i}', 'lowpass=f=7000,' + rb(-2)), rms=-22); k += 1
    # agua: chapoteo corto sobre una pisada de tierra
    for i in range(1, 5):
        w = clip(load(f'water_splash_{i}', 'highpass=f=150'), 0, 0.42)
        sfx(f'step_water_{i}', mix((w, -2, 0), (load(f'foot_dirt_{i}'), -8, 0)), rms=-20)
    # ropa y equipo al moverse
    for i in range(1, 5):
        sfx(f'cloth_{i}', load(f'cloth_{i}'), rms=-24)
    sfx('cloth_5', load('cloth_heavy'), rms=-24)
    sfx('gear_1', load('belt_1'), rms=-24)
    sfx('gear_2', load('belt_2'), rms=-24)
    sfx('gear_3', load('chainmail_1'), rms=-25)
    # salto y caída
    for i in range(1, 3):
        sfx(f'jump_{i}', mix((load(f'jumpgrunt_{i}', 'highpass=f=120'), -6, 0), (load(f'cloth_{i}'), -4, 0.0)), rms=-20)
    for i in range(1, 4):
        sfx(f'land_{i}', mix((load(f'jump_{i}'), 0, 0), (load(f'foot_dirt_{i}', vs(-3)), -6, 0)), rms=-18)
    sfx('land_heavy', mix((load('land_1'), 0, 0), (load('soft_heavy_1', vs(-2)), -2, 0), (load('cloth_heavy'), -8, 0.02)), rms=-17)
    # respiración (cansancio): bucle y tomas sueltas
    b = load('breath_tired', 'highpass=f=100,lowpass=f=9000')
    write('sfx', 'breath_tired_loop', norm(make_loop(b, 0.3), -3, -24), loop=True, meta=dict(pad=LOOP_PAD))
    for i, r in enumerate([0, 2, 4]):
        sfx(f'breath_{i + 1}', seg('breath_tired', r, 'highpass=f=100'), rms=-26)
    # daño, esfuerzo, derrota
    for i in range(1, 5):
        sfx(f'hurt_{i}', load(f'pain_{i}', 'highpass=f=90'), rms=-18)
    dg = regions('death_grunts_src')
    longs = sorted(range(len(dg)), key=lambda k: -(dg[k][1] - dg[k][0]))
    sfx('defeat_1', seg('death_grunts_src', longs[0]), rms=-19, fo=0.3)
    sfx('defeat_2', seg('death_grunts_src', longs[1]), rms=-19, fo=0.3)
    shorts = sorted(range(len(dg)), key=lambda k: (dg[k][1] - dg[k][0]))
    for i in range(3):
        sfx(f'effort_{i + 1}', seg('death_grunts_src', shorts[i + 2], 'highpass=f=100'), rms=-22)
    for i, r in enumerate([0, 1, 4]):
        sfx(f'grunt_{i + 1}', seg('grunts_src', r, 'highpass=f=100'), rms=-22)
    # esquiva: aire + ropa
    wh = load('whoosh_src', 'highpass=f=200')
    for i, (s, st_) in enumerate([(0.0, 2), (0.6, 0), (1.3, -2)]):
        w = fade(clip(wh, s, 0.45), 0.02, 0.15)
        sfx(f'dodge_{i + 1}', mix((ffx(w, rb(st_)), 0, 0), (load(f'cloth_{i + 1}'), -6, 0.02)), rms=-21)
    # recoger, equipar, interactuar, recuperación
    sfx('pickup_1', load('leather_1'), rms=-22)
    sfx('pickup_2', load('leather_2'), rms=-22)
    sfx('pickup_3', load('leather_drop'), rms=-22)
    sfx('coins_1', load('coins_1'), rms=-22)
    sfx('coins_2', load('coins_2'), rms=-22)
    for i in range(1, 4):
        sfx(f'equip_{i}', load(f'draw_knife_{i}'), rms=-21)
    sfx('equip_armor', mix((load('armor_light'), 0, 0), (load('chainmail_1'), -4, 0.05)), rms=-21)
    sfx('unsheathe_1', load('unsheathe_1'), rms=-21)
    sfx('unsheathe_2', load('unsheathe_2'), rms=-21)
    sfx('interact_1', load('metal_click'), rms=-22)
    sfx('interact_2', load('metal_latch'), rms=-22)
    sfx('interact_3', load('keys_1'), rms=-23)
    sfx('book_open', load('book_open'), rms=-23)
    sfx('book_close', load('book_close'), rms=-23)
    sfx('page_1', load('book_flip_1'), rms=-24)
    sfx('page_2', load('book_flip_2'), rms=-24)
    sfx('drink', load('bottle'), rms=-22)
    sfx('heal', mix((load('bottle'), -3, 0), (load('breath_tired', 'highpass=f=150')[:int(0.6 * SR)], -10, 0.25)), rms=-22)


# ---------------------------------------------------------------- combate
def combat():
    for i in range(1, 4):
        sfx(f'swing_{i}', load(f'swing_{i}'), rms=-19)
    for i, (s, st_) in enumerate([(0.1, -3), (0.8, -5), (1.6, -4)]):
        w = fade(clip(load('whoosh_src', 'highpass=f=120'), s, 0.4), 0.01, 0.12)
        sfx(f'swing_heavy_{i + 1}', mix((ffx(w, vs(st_)), 0, 0), (load(f'swing_{i + 1}', vs(-4)), -3, 0)), rms=-18)
    # golpes a criatura: carne + crujido + quitina
    for i in range(1, 5):
        sfx(f'hit_flesh_{i}', mix((load(f'hit_flesh_{i}'), 0, 0), (load(f'knife_slice_{(i % 2) + 1}'), -9, 0)), rms=-16)
    for i in range(1, 4):
        sfx(f'hit_heavy_{i}', mix((load(f'punch_heavy_{i}', vs(-3)), 0, 0), (load(f'stone_hit_{i}', vs(-5)), -8, 0)), rms=-15)
    sfx('hit_armor_1', mix((load('metal_heavy_1'), 0, 0), (load('hit_flesh_1', vs(-2)), -6, 0)), rms=-16)
    sfx('hit_armor_2', mix((load('plate_heavy_1'), 0, 0), (load('hit_flesh_2', vs(-2)), -6, 0)), rms=-16)
    for i in range(1, 4):
        sfx(f'clash_{i}', load(f'clash_{i}'), rms=-17)
    sfx('block_1', mix((load('block_1'), 0, 0), (load('wood_hit_1'), -6, 0)), rms=-17)
    sfx('block_2', mix((load('block_2'), 0, 0), (load('wood_hit_2'), -6, 0)), rms=-17)
    sfx('kill_crunch', mix((seg('death_grunts_src', 0, vs(-14)), -20, 0), (load('break_1', vs(-3)), -2, 0), (load('hit_flesh_3', vs(-4)), 0, 0)), rms=-16)
    # arco: tensar (crujido de madera + cuero), soltar (cuerda), vuelo, impactos
    for i in range(1, 3):
        cr = load(f'creak_{i}', rb(-3) + ',lowpass=f=6000')
        sfx(f'bow_draw_{i}', mix((cr, 0, 0), (load(f'leather_{i}'), -8, 0)), rms=-22, fo=0.1)
    bo = load('bow_release')
    for i, st_ in enumerate([0, -1.5, 1.2]):
        sfx(f'bow_release_{i + 1}', mix((ffx(bo, rb(st_)), 0, 0), (load('belt_1'), -14, 0.01)), rms=-18)
    for i in range(1, 4):
        sfx(f'arrow_fly_{i}', load(f'arrow_swish_{i}', 'highpass=f=300'), rms=-22)
    for i in range(1, 3):
        sfx(f'arrow_wood_{i}', load(f'wood_hit_{i}'), rms=-18)
    for i in range(1, 4):
        sfx(f'arrow_stone_{i}', mix((load(f'stone_hit_{i}', 'highpass=f=400'), 0, 0), (load('metal_light_1', vs(4)), -10, 0)), rms=-19)
    sfx('arrow_flesh_1', mix((load('knife_slice_1', vs(-2)), 0, 0), (load('hit_flesh_4'), -4, 0)), rms=-17)
    sfx('arrow_flesh_2', mix((load('knife_slice_2', vs(-2)), 0, 0), (load('hit_flesh_3'), -4, 0)), rms=-17)
    sfx('arrow_whistle', ffx(load('arrow_swish_2'), rb(12) + ',highpass=f=1500,aecho=0.6:0.4:40:0.3'), rms=-22)
    sfx('arrow_snap', mix((load('wood_hit_2', vs(5)), 0, 0), (load('break_1', vs(6)), -6, 0)), rms=-19)
    # granada de luz / bengala
    sfx('flare_ignite', mix((load('fire_loop')[:int(1.2 * SR)], 0, 0), (load('metal_click'), -4, 0)), rms=-20, fo=0.4)


# ---------------------------------------------------------------- criaturas
SPECIES = {}


def creature(sp, ev, a, rms=-17, **k):
    SPECIES.setdefault(sp, {}).setdefault(ev, 0)
    SPECIES[sp][ev] += 1
    sfx(f'cr_{sp}_{ev}_{SPECIES[sp][ev]}', a, rms=rms, **k)


def creatures():
    # COMÚN: babosa biomecánica. Gruñido grave + chasquidos metálicos de sus
    # patas + raspado. Firma: siempre un traqueteo mecánico bajo la voz.
    for i, m in enumerate(['mon_1', 'mon_3', 'mon_5']):
        creature('comun', 'growl', mix((load(m, vs(-4) + ',lowpass=f=4000'), 0, 0), (load('mech_rattle', vs(-2)), -9, 0.05)))
    for i, m in enumerate(['cr_breath', 'cr_snore']):
        creature('comun', 'idle', mix((load(m, vs(-6) + ',lowpass=f=2500'), 0, 0), (load('mech_squeak', vs(-3)), -14, 0.2)), rms=-22)
    for i in range(1, 4):
        creature('comun', 'step', mix((load('mech_clunk_%d' % (1 + i % 2), vs(-4)), 0, 0), (load(f'stone_hit_{i}', vs(-8) + ',lowpass=f=1800'), -4, 0)), rms=-20)
    creature('comun', 'alert', mix((load('mon_7', vs(-2)), 0, 0), (load('mech_1', vs(-2)), -8, 0)))
    creature('comun', 'alert', mix((load('mon_9', vs(-3)), 0, 0), (load('mech_2'), -8, 0)))
    creature('comun', 'roar', mix((load('cr_roar_2', vs(-5)), 0, 0), (clip(load('deep_roar'), 0.2, 1.6), -5, 0), (load('mech_rattle', vs(-3)), -8, 0.1)), fo=0.4)
    creature('comun', 'attack', mix((seg('snarl_atk', 2, vs(-2)), 0, 0), (load('metal_spring', vs(-3)), -6, 0)))
    creature('comun', 'attack', mix((seg('snarl_atk', 4, vs(-3)), 0, 0), (load('mech_clank'), -6, 0)))
    creature('comun', 'hurt', mix((load('cr_hurt_1', vs(-6)), 0, 0), (load('metal_light_1', vs(-4)), -8, 0)))
    creature('comun', 'hurt', mix((load('cr_hurt_2', vs(-6)), 0, 0), (load('metal_heavy_2', vs(-6)), -8, 0)))
    creature('comun', 'death', mix((load('cr_scream_1', vs(-9)), 0, 0), (ffx(load('mech_1'), vs(-7)), -4, 0.3), (clip(load('deep_roar'), 4.0, 2.0), -8, 0.2)), fo=0.8)
    creature('comun', 'retreat', ffx(load('cr_mon_2'), vs(-3) + ',lowpass=f=3000'), rms=-20)
    creature('comun', 'chase', ffx(load('mech_rattle'), vs(-1) + ',aecho=0.7:0.5:60:0.3'), rms=-20)
    creature('comun', 'windup', mix((load('cr_grunt_1', vs(-5)), 0, 0), (load('mech_squeak'), -6, 0.1)), rms=-19)

    # ACECHADOR: pequeño y rápido. Chasquidos de insecto, siseo agudo y
    # chirrido; casi nunca ruge.
    for m in ['insect_1', 'insect_2', 'insect_3']:
        creature('acechador', 'idle', ffx(load(m), vs(-3) + ',highpass=f=400'), rms=-23)
    for m in ['cr_bug_1', 'cr_bug_3']:
        creature('acechador', 'step', ffx(load(m), vs(2) + ',highpass=f=800'), rms=-25)
    for r in [1, 3, 5]:
        creature('acechador', 'growl', mix((seg('vicious', r, 'highpass=f=300'), 0, 0), (load('cr_bug_2', vs(-2)), -6, 0)), rms=-19)
    creature('acechador', 'alert', ffx(seg('evil_screech', 1), vs(3) + ',highpass=f=500'), rms=-19)
    creature('acechador', 'roar', ffx(seg('evil_screech', 2), vs(1)), rms=-18)
    for r in [7, 9]:
        creature('acechador', 'attack', mix((seg('vicious', r), 0, 0), (load('cr_bug_4', vs(-1)), -6, 0)))
    creature('acechador', 'hurt', ffx(load('cr_hurt_3'), vs(4)), rms=-18)
    creature('acechador', 'hurt', ffx(load('cr_weird_2'), vs(3)), rms=-18)
    creature('acechador', 'death', mix((ffx(load('cr_scream_2'), vs(2)), 0, 0), (load('insect_1', vs(-6)), -6, 0.4)), fo=0.5)
    creature('acechador', 'retreat', ffx(load('cr_weird_3'), vs(2)), rms=-20)
    creature('acechador', 'chase', ffx(load('insect_2'), vs(-5) + ',aecho=0.6:0.5:35:0.4'), rms=-22)
    creature('acechador', 'windup', ffx(load('cr_bug_4'), vs(-3)), rms=-20)

    # BRUTO: enorme. Voz muy grave y distorsionada, pisadas sordas que se
    # notan de lejos.
    for r in [0, 2, 4]:
        creature('bruto', 'growl', mix((seg('troll_roars', r, vs(-5) + ',lowpass=f=2500'), 0, 0), (load('bear_%d' % (1 + r % 2), vs(-6)), -5, 0)), rms=-16)
    for r in [1, 3]:
        creature('bruto', 'idle', ffx(seg('troll_idle', r), vs(-6) + ',lowpass=f=2000'), rms=-21)
    for i in range(1, 3):
        creature('bruto', 'step', mix((load(f'soft_heavy_{i}', vs(-8)), 0, 0), (load(f'stone_hit_{i}', vs(-10) + ',lowpass=f=900'), -2, 0)), rms=-16)
    creature('bruto', 'alert', ffx(load('bear_2'), vs(-5) + ',acrusher=bits=10:mix=0.25'), rms=-16)
    creature('bruto', 'roar', mix((ffx(load('deep_roar'), vs(-3) + ',acrusher=bits=9:mix=0.2'), 0, 0), (seg('troll_roars', 5, vs(-6)), -4, 0)), rms=-15, fo=0.8)
    creature('bruto', 'attack', mix((seg('troll_roars', 1, vs(-4)), 0, 0), (load('punch_heavy_1', vs(-6)), -4, 0.15)))
    creature('bruto', 'attack', mix((ffx(load('cr_troll_2'), vs(-6)), 0, 0), (load('soft_heavy_2', vs(-8)), -2, 0.2)))
    creature('bruto', 'slam', mix((load('soft_heavy_1', vs(-10)), 0, 0), (load('stone_hit_3', vs(-10)), 0, 0), (load('cave_in', 'lowpass=f=800')[:int(1.2 * SR)], -6, 0.02)), rms=-14, fo=0.5)
    creature('bruto', 'hurt', ffx(load('cr_troll_1'), vs(-6)), rms=-16)
    creature('bruto', 'hurt', ffx(load('cr_troll_3'), vs(-6)), rms=-16)
    creature('bruto', 'death', mix((ffx(load('troll_roars'), vs(-7))[int(8.6 * SR / 0.67):], 0, 0), (load('soft_heavy_1', vs(-12)), -2, 1.0)), rms=-16, fo=0.8)
    creature('bruto', 'retreat', ffx(load('bear_1'), vs(-3) + ',lowpass=f=1500'), rms=-19)
    creature('bruto', 'chase', ffx(seg('troll_idle', 5), vs(-7)), rms=-19)
    creature('bruto', 'windup', ffx(load('cr_grunt_3'), vs(-7)), rms=-17)

    # ESCUPIDOR: gárgaras y burbujeo; carga el ácido haciendo gárgaras.
    for m in ['cr_burble_1', 'cr_burble_2']:
        creature('escupidor', 'idle', ffx(load(m), vs(-3)), rms=-21)
    for m in ['slime_1', 'slime_2']:
        creature('escupidor', 'step', ffx(load(m), vs(-4) + ',lowpass=f=3000'), rms=-22)
    for m in ['cr_mon_1', 'cr_mon_4']:
        creature('escupidor', 'growl', mix((ffx(load(m), vs(-3)), 0, 0), (load('cr_burble_1', vs(-5)), -5, 0)), rms=-18)
    creature('escupidor', 'alert', mix((ffx(load('cr_weird_1'), vs(-3)), 0, 0), (load('slime_1'), -6, 0)), rms=-18)
    creature('escupidor', 'roar', mix((ffx(load('cr_roar_3'), vs(-4)), 0, 0), (load('cr_burble_2', vs(-3)), -2, 0.1)), rms=-17)
    creature('escupidor', 'windup', mix((ffx(load('cr_burble_2'), vs(-2)), 0, 0), (ffx(load('cr_spit_3'), vs(-4)), -4, 0.3)), rms=-18)
    for i in range(1, 3):
        creature('escupidor', 'spit', mix((ffx(load(f'cr_spit_{i}'), vs(-3)), 0, 0), (load(f'slime_{i}'), -4, 0.05)), rms=-17)
    creature('escupidor', 'attack', ffx(load('cr_mon_6'), vs(-3)), rms=-17)
    creature('escupidor', 'hurt', ffx(load('cr_hurt_2'), vs(-2) + ',aecho=0.5:0.4:20:0.3'), rms=-17)
    creature('escupidor', 'hurt', ffx(load('cr_hurt_3'), vs(-3)), rms=-17)
    creature('escupidor', 'death', mix((ffx(load('cr_scream_2'), vs(-6)), 0, 0), (load('cr_burble_1', vs(-7)), -2, 0.4)), fo=0.6)
    creature('escupidor', 'retreat', ffx(load('cr_burble_2'), vs(-1)), rms=-20)
    creature('escupidor', 'chase', ffx(load('cr_burble_1'), vs(-1)), rms=-21)
    creature('escupidor', 'splat', mix((load('slime_2'), 0, 0), (load('water_splash_3'), -6, 0)), rms=-18)

    # PÁLIDO: casi humano. Respira, olfatea, gime; chilla cuando le da la luz.
    hb = load('horror_breath', 'highpass=f=120')
    for i, s in enumerate([0.0, 2.2]):
        creature('palido', 'breath', ffx(clip(hb, s, 2.4), vs(-2)), rms=-24, fo=0.4)
    creature('palido', 'idle', ffx(load('ghost_moan_5'), vs(-4) + ',lowpass=f=3000'), rms=-22)
    creature('palido', 'idle', ffx(clip(load('ghost_moan_1'), 0, 2.2), vs(-5) + ',lowpass=f=3000'), rms=-22, fo=0.5)
    for i in range(1, 3):
        creature('palido', 'step', ffx(load(f'foot_dirt_{i + 2}'), vs(-5) + ',lowpass=f=2500'), rms=-25)
    creature('palido', 'alert', mix((ffx(load('cr_nose'), vs(-4)), 0, 0), (ffx(load('cr_nose'), vs(-3)), -2, 0.35)), rms=-19)
    creature('palido', 'growl', ffx(seg('snarl_1', 3), vs(-1) + ',highpass=f=200'), rms=-19)
    creature('palido', 'growl', ffx(seg('snarl_1', 6), vs(-2) + ',highpass=f=200'), rms=-19)
    creature('palido', 'roar', mix((ffx(load('cr_scream_1'), rb(-3)), 0, 0), (ffx(seg('evil_screech', 3), vs(-3)), -4, 0)), rms=-16)
    creature('palido', 'roar', mix((ffx(load('cr_scream_2'), rb(-4)), 0, 0), (ffx(clip(load('ghost_moan_3'), 0, 1.5), vs(-2)), -6, 0)), rms=-16)
    creature('palido', 'recoil', mix((ffx(seg('evil_screech', 4), vs(2)), 0, 0), (ffx(load('cr_scream_1'), vs(3)), -3, 0)), rms=-15)
    creature('palido', 'attack', ffx(seg('snarl_atk', 6), rb(-2)), rms=-17)
    creature('palido', 'attack', ffx(seg('snarl_atk', 8), rb(-2)), rms=-17)
    creature('palido', 'hurt', ffx(load('cr_hurt_1'), vs(-1)), rms=-17)
    creature('palido', 'hurt', ffx(load('pain_3'), vs(-5)), rms=-17)
    creature('palido', 'death', mix((ffx(clip(load('ghost_moan_3'), 0, 3.0), vs(-3)), 0, 0), (ffx(seg('death_grunts_src', 4), vs(-6)), -4, 0)), fo=1.0)
    creature('palido', 'retreat', ffx(load('cr_weird_1'), vs(-5)), rms=-19)
    creature('palido', 'chase', ffx(clip(hb, 4.0, 1.8), vs(1)), rms=-21)
    creature('palido', 'windup', ffx(load('cr_grunt_2'), vs(-2)), rms=-19)

    # ESCARABAJOS del laberinto y ganado del Área
    for m in ['cr_bug_1', 'cr_bug_2', 'cr_bug_3']:
        creature('escarabajo', 'idle', ffx(load(m), vs(-1)), rms=-24)
    creature('escarabajo', 'death', ffx(load('cr_bug_4'), vs(-5)), rms=-21)
    creature('escarabajo', 'hurt', mix((load('break_1', vs(6)), 0, 0), (load('cr_bug_2'), -6, 0)), rms=-20)
    cm = load('camel')
    creature('vaca', 'idle', ffx(cm, vs(-4) + ',lowpass=f=1800'), rms=-22, fo=0.4)
    creature('vaca', 'idle', ffx(cm, vs(-6) + ',lowpass=f=1500'), rms=-22, fo=0.4)


# ---------------------------------------------------------------- mundo
def world():
    # bucles de ambiente
    amb('wind_maze', clip(load('wind_amb_src', 'lowpass=f=5000'), 20, 40), rms=-26, xf=3)
    amb('wind_gusts', clip(load('wind_whoosh_loop'), 0, 6), rms=-27, xf=1)
    amb('drips_cave', clip(load('drips_src'), 40, 30), rms=-30, xf=2)
    amb('dungeon_drone', clip(load('dungeon_amb_src', 'highpass=f=40'), 0, 45), rms=-28, xf=3)
    amb('birds_day', clip(load('birds_morning_src'), 0, 40), rms=-28, xf=3)
    amb('crickets', load('crickets_loop'), rms=-29, xf=1.5)
    amb('fire_camp', clip(load('fireplace_src'), 0, 25), rms=-24, xf=2)
    amb('rain', load('rain_loop'), rms=-24, xf=2)
    amb('water_flow', load('water_loop'), rms=-27, xf=1)
    amb('rumble_far', clip(load('rumble_src', 'lowpass=f=600'), 1, 16), rms=-30, xf=3)
    amb('beast_far', ffx(clip(load('bg_moan'), 0, 40), 'lowpass=f=1200,aecho=0.8:0.6:180|360:0.4|0.25'), rms=-33, xf=3)
    amb('heart_slow', load('heartbeat_slow'), rms=-22, xf=0.05)
    amb('heart_fast', load('heartbeat_fast'), rms=-21, xf=0.05)
    # sucesos del mundo (con eco de corredor ya incorporado cuando procede)
    th = load('rain_thunder_src')
    # truenos: los tramos más fuertes de la grabación de lluvia con truenos
    win = int(0.5 * SR)
    env = np.array([np.abs(th[i:i + win]).mean() for i in range(0, len(th) - win, win)])
    peaks = np.argsort(-env)
    used = []
    for p in peaks:
        if all(abs(p - u) > 12 for u in used):
            used.append(p)
        if len(used) == 3:
            break
    for i, p in enumerate(sorted(used)):
        s = max(0, p * win - int(1.0 * SR))
        sfx(f'thunder_{i + 1}', th[s:s + int(6 * SR)], rms=-18, fo=1.5, t=False)
    sfx('quake', clip(load('quake_src'), 0, 5), rms=-17, fo=1.0)
    sfx('cave_in', load('cave_in'), rms=-17, fo=0.8)
    sfx('stone_door', mix((ffx(load('stone_door'), vs(-6)), 0, 0), (clip(load('rumble_src'), 2, 3), -6, 0)), rms=-16, fo=1.0)
    sfx('wall_grind', mix((ffx(load('scrape_2'), vs(-10) + ',lowpass=f=1500'), 0, 0), (clip(load('rumble_src', 'lowpass=f=400'), 4, 3.5), -2, 0), (load('stone_move', vs(-6)), -4, 0.2)), rms=-17, fo=1.0)
    sfx('wall_boom', mix((load('soft_heavy_1', vs(-14)), 0, 0), (load('stone_hit_1', vs(-12)), -2, 0), (clip(load('cave_in'), 0.3, 2.5), -6, 0.05)), rms=-15, fo=1.0)
    sfx('chains', load('winch_src'), rms=-20, fo=0.4)
    sfx('mechanism_1', mix((load('mech_1'), 0, 0), (load('mech_clank', vs(-3)), -3, 0.2)), rms=-19)
    sfx('mechanism_2', mix((load('mech_2', vs(-2)), 0, 0), (load('metal_slam', vs(-4)), -4, 0.15)), rms=-19)
    sfx('iron_door', load('iron_door'), rms=-18)
    sfx('door_open', load('door_open_1'), rms=-20)
    sfx('door_close', load('door_close_1'), rms=-20)
    sfx('lock', load('lock_open'), rms=-21)
    sfx('stones_fall_1', load('fall_1', vs(-3)), rms=-21)
    sfx('stones_fall_2', load('fall_2', vs(-5)), rms=-21)
    sfx('tree_creak', clip(load('tree_creak'), 0, 3.5), rms=-24, fo=0.5)
    sfx('vine_rustle', mix((load('foot_leaves_1', vs(-2)), 0, 0), (load('foot_leaves_2', vs(-3)), -2, 0.2)), rms=-24)
    for i in range(1, 5):
        sfx(f'bird_{i}', load(f'bird_{i}', 'highpass=f=500'), rms=-26)
    sfx('bird_night', load('bird_night', 'highpass=f=300'), rms=-27)
    sfx('crow', load('crow_1'), rms=-25)
    sfx('frog', load('frog'), rms=-26)
    for i in range(1, 4):
        sfx(f'insect_{i}', load(f'insect_{i}', 'highpass=f=600'), rms=-28)
    sfx('drip_1', ffx(seg('drips_src', 3), 'highpass=f=300,aecho=0.7:0.6:90|170:0.35|0.2'), rms=-26)
    sfx('drip_2', ffx(seg('drips_src', 9), 'highpass=f=300,aecho=0.7:0.6:110|210:0.35|0.2'), rms=-26)
    sfx('distant_growl_1', ffx(clip(load('bg_growl'), 0, 4.5), 'lowpass=f=900,aecho=0.8:0.7:250|500:0.45|0.3'), rms=-24, fo=1.5)
    sfx('distant_growl_2', ffx(clip(load('bg_growl'), 7, 4.5), 'lowpass=f=900,aecho=0.8:0.7:300|620:0.45|0.3'), rms=-24, fo=1.5)
    sfx('distant_unknown', ffx(clip(load('ghost_moan_3'), 0.5, 4), vs(-9) + ',lowpass=f=700,aecho=0.8:0.7:320|700:0.5|0.3'), rms=-25, fo=1.5)
    sfx('distant_metal', ffx(load('metal_pot_1'), vs(-8) + ',lowpass=f=1500,aecho=0.8:0.7:260|540:0.5|0.3'), rms=-25, fo=1.0)
    # campamento: herramientas y actividad
    sfx('anvil', clip(load('anvil'), 0, 2.0), rms=-22, fo=0.5)
    sfx('smith_hammer', load('smith_hammer'), rms=-22)
    sfx('woodcut', load('woodcut'), rms=-22)
    sfx('hammer_1', load('hammer_1'), rms=-23)
    sfx('hammer_2', load('hammer_2'), rms=-23)
    sfx('chop', load('chop'), rms=-22)
    sfx('pot', load('metal_pot_1'), rms=-24, fo=0.3)


# ---------------------------------------------------------------- interfaz
def ui():
    sfx('ui_click', load('metal_click', 'highpass=f=800'), rms=-24)
    sfx('ui_open', load('book_open'), rms=-23)
    sfx('ui_close', load('book_close'), rms=-23)
    sfx('ui_page', load('book_flip_2'), rms=-24)
    sfx('ui_coin', load('coins_2'), rms=-22)
    sfx('ui_buy', mix((load('coins_1'), 0, 0), (load('leather_drop'), -6, 0.1)), rms=-22)
    sfx('ui_equip', load('belt_2'), rms=-22)
    sfx('ui_chalk', mix((load('scrape_1', 'highpass=f=1500'), 0, 0),), rms=-26)


# ---------------------------------------------------------------- música
MUSIC = {
    # estado: (archivo, recorte inicio, fin o None, ganancia relativa dB)
    'menu': ('menu_eerie.mp3', 0, None, 0),
    'camp': ('camp_guitar.mp3', 0, None, 1),
    'explore_day': ('explore_day.ogg', 0, None, -1),
    'explore_myst': ('explore_myst.ogg', 0, None, -3),
    'tension': ('tension.ogg', 0, None, -1),
    'night': ('night.ogg', 0, None, 0),
    'tunnels': ('tunnels.ogg', 0, None, -2),
    'chase': ('chase_run.ogg', 0, None, -1),
    'combat': ('combat_heavy.mp3', 0, None, -2),
    'sting_victory': ('sting_victory.ogg', 0, None, 0),
    'sting_defeat': ('sting_defeat.ogg', 0, None, 4),
    'sting_discovery': ('sting_piano.mp3', 0, 9, -1),
    'sting_danger': ('sting_abyss.ogg', 0, None, -2),
    'sting_night': ('sting_dark.mp3', 0, 12, 3),
}


def music():
    d = os.path.join(OUT, 'music')
    os.makedirs(d, exist_ok=True)
    for k, (f, s, e, g) in MUSIC.items():
        src = os.path.join(MUS, f)
        sting = k.startswith('sting')
        af = ['loudnorm=I=%d:TP=-1.5:LRA=11' % ((-17 if sting else -19) + g)]
        if e:
            af.insert(0, 'atrim=%g:%g,afade=t=out:st=%g:d=2' % (s, e, e - 2))
        path = os.path.join(d, k + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-af', ','.join(af) + ',aresample=44100',
                        '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k' if sting else '80k', '-ar', '44100', path], check=True)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)
        MANIFEST['music/' + k] = dict(dur=round(dur, 3), loop=not sting, bytes=os.path.getsize(path), src=f)
        SOURCES['music/' + k] = ['musica/' + f]


# ---------------------------------------------------------------- EXP-01B · el Verdugo
def verdugo():
    """El Verdugo arrastra una espada gigante por la piedra: se oye antes de
    verlo. Raspado metálico grave (dos raspados bajados de tono), un anillo
    de metal muy filtrado por encima y grava debajo; y el golpe al alzarla y
    al dejarla caer."""
    for i, (a, b, st) in enumerate([('scrape_2', 'scrape_1', -5), ('scrape_1', 'scrape_2', -7), ('scrape_2', 'scrape_2', -9)]):
        base = ffx(load(a), vs(st) + ',highpass=f=120,lowpass=f=3800')
        under = ffx(load(b), vs(st - 4) + ',lowpass=f=900')
        ring = ffx(load('metal_light_1'), vs(-3) + ',highpass=f=1800')
        grit = ffx(load('foot_gravel_src'), 'highpass=f=300,lowpass=f=5000')
        sfx(f'sword_drag_{i + 1}', clip(mix((base, 0, 0), (under, -6, 0.05), (ring, -18, 0.3 + 0.2 * i), (clip(grit, 0.5 * i, 2.4), -16, 0)), 0, 2.6), rms=-19, fo=0.5)
    sfx('sword_lift', mix((ffx(load('metal_heavy_1'), vs(-5)), 0, 0), (ffx(load('scrape_1'), vs(-3) + ',highpass=f=400'), -8, 0)), rms=-18, fo=0.3)
    sfx('sword_slam', mix((ffx(load('metal_slam'), vs(-6)), 0, 0), (load('stones_fall_src', 'lowpass=f=1400') if os.path.exists(os.path.join(RAW, 'stones_fall_src.ogg')) else ffx(load('metal_heavy_2'), vs(-12) + ',lowpass=f=600'), -4, 0.04)), rms=-15, fo=0.6)


if __name__ == '__main__':
    only = os.environ.get('ONLY')
    for fn in (player, combat, creatures, world, ui, music, verdugo):
        if not only or fn.__name__ in only.split(','):
            print('·', fn.__name__, flush=True)
            fn()
    mp = os.path.join(OUT, 'manifest.json')
    old = json.load(open(mp)) if only and os.path.exists(mp) else {}
    old.update(MANIFEST)
    json.dump(dict(sorted(old.items())), open(mp, 'w'), indent=0, ensure_ascii=False)
    tot = sum(v['bytes'] for v in old.values())
    print('OK', len(old), 'archivos', round(tot / 1e6, 2), 'MB')
    if os.environ.get('AUDIO_SOURCES'):
        # v20: archivo publicado → originales (lo usa tools/build-licenses.mjs)
        json.dump(dict(sorted((k, v) for k, v in SOURCES.items() if k != '_last')), open(os.environ['AUDIO_SOURCES'], 'w'), indent=1, ensure_ascii=False)
    if os.environ.get('AUDIO_USED'):
        open(os.environ['AUDIO_USED'], 'w').write('\n'.join(sorted(USED)) + '\n')
