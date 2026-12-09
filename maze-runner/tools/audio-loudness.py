"""M4A: sonoridad de las camas de ambiente por bioma (antes/después).

Mide el RMS (dBFS) de cada cama de audio/amb/*.mp3 con ffmpeg y calcula la
sonoridad de cada mezcla como suma de potencias (camas no correladas):
  L = 10·log10( Σ (g_k · rms_k)² )
Uso: python3 tools/audio-loudness.py  (imprime una tabla y guarda
_tmp/m4/audio_loudness.json). Sin dependencias: ffmpeg + numpy.
"""
import json, subprocess, sys, math, os
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BEDS = {'wind': 'wind_maze', 'gusts': 'wind_gusts', 'drips': 'drips_cave', 'drone': 'dungeon_drone', 'birds': 'birds_day',
        'crickets': 'crickets', 'rain': 'rain', 'water': 'water_flow', 'rumble': 'rumble_far', 'beasts': 'beast_far'}
def rms(name):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f'{ROOT}/audio/amb/{name}.mp3', '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, stdin=subprocess.DEVNULL).stdout
    a = np.frombuffer(raw, dtype=np.float32)
    # RMS de ventanas de 400 ms (percentil 90: lo que se oye en los picos)
    w = 8820; n = len(a) // w
    r = np.sqrt((a[:n * w].reshape(n, w) ** 2).mean(axis=1))
    return float(np.sqrt((a ** 2).mean())), float(np.percentile(r, 90)), float(np.abs(a).max())
R = {k: rms(v) for k, v in BEDS.items()}
def loud(mix, i=0):
    p = sum((g * R[k][i]) ** 2 for k, g in mix.items() if g)
    return 10 * math.log10(p) if p > 0 else -120
# mezclas: antes (src/audio/ambience.js de a1e56f0) y después (catálogo de biomas)
sys.path.insert(0, ROOT)
MIX = json.loads(sys.stdin.read()) if not sys.stdin.isatty() else {}
out = {'beds_dbfs': {k: round(20 * math.log10(v[0]), 1) for k, v in R.items()}, 'mixes': {}}
for name, m in MIX.items():
    out['mixes'][name] = {'rms_db': round(loud(m, 0), 1), 'p90_db': round(loud(m, 1), 1), 'mix': m}
print(json.dumps(out, indent=1, ensure_ascii=False))
os.makedirs(f'{ROOT}/_tmp/m4', exist_ok=True)
json.dump(out, open(f'{ROOT}/_tmp/m4/audio_loudness.json', 'w'), indent=1, ensure_ascii=False)
