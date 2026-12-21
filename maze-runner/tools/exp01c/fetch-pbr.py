"""EXP-01C §4/§7 · Biblioteca de materiales PBR (Poly Haven, CC0).

Descarga de Poly Haven (https://polyhaven.com, licencia CC0: dominio público, sin
atribución obligatoria) los mapas difuso, normal (OpenGL) y ARM (oclusión, rugosidad,
metal) en 2K y los convierte a WebP en tres tamaños:
    textures/pbr/2k/<nombre>_{d,n,arm}.webp   (sólo los materiales con "2k": True; perfil Ultra)
    textures/pbr/1k/<nombre>_{d,n,arm}.webp   (Alto)
    textures/pbr/512/<nombre>_{d,n,arm}.webp  (Rendimiento / Equilibrado y el archivo único)
y escribe docs/exp01c/recursos-pbr.json con el origen, autores, licencia y la medida
real de cada textura (metros que cubre una repetición), que el motor usa para la escala.

Uso (sin dependencias nuevas: Python 3 + Pillow, que ya usa tools/make-textures.py):
    python3 tools/exp01c/fetch-pbr.py            # descarga lo que falte
    python3 tools/exp01c/fetch-pbr.py --force    # rehace los WebP
La caché de descargas queda en ~/.cache/maze-pbr (fuera del repositorio).
"""
import json, os, sys, urllib.request
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'textures', 'pbr')
CACHE = os.path.expanduser('~/.cache/maze-pbr')
FORCE = '--force' in sys.argv

# nombre en el juego -> (id de Poly Haven, uso, ¿2K?)
LIB = {
    'caliza':        ('castle_wall_slates',    'piedra clara apilada: muros de las Galerías y ruinas', True),
    'sillar':        ('medieval_blocks_03',    'sillares tallados: muros monumentales (Colosos)', True),
    'arenisca':      ('sandstone_blocks_05',   'bloques de arenisca clara: Galerías, Distrito', True),
    'piedra_oscura': ('rock_wall_08',          'piedra oscura apilada: fortaleza (Verdugo, Murallas)', True),
    'basalto':       ('rock_wall_13',          'piedra volcánica oscura con mortero: zonas profundas', False),
    'musgo_muro':    ('rough_block_wall',      'mampostería verdosa con musgo: muros del Laberinto (R1)', True),
    'mamposteria':   ('stone_wall',            'mampostería irregular clara: casas del Distrito, refugios', False),
    'roca':          ('rock_face_03',          'roca fracturada natural: acantilados, raíces, cuevas', True),
    'roca_musgo':    ('rock_wall_02',          'roca natural con musgo: Bosque Hundido, Umbral', True),
    'losas':         ('monastery_stone_floor', 'losas irregulares: suelos de piedra', True),
    'adoquin':       ('cobblestone_floor_04',  'adoquín con hierba entre juntas: calles del Distrito', False),
    'tierra':        ('brown_mud_dry',         'tierra compactada seca: corredores de tierra', True),
    'barro':         ('brown_mud_02',          'tierra húmeda y barro: pantano, charcos, zonas bajas', False),
    'pedregoso':     ('brown_mud_rocks_01',    'tierra con piedras: suelo pedregoso', True),
    'grava':         ('rocky_trail',           'grava y sendero pisado', False),
    'hojarasca':     ('forest_ground_04',      'suelo de bosque con hojarasca', True),
    'hierba_suelo':  ('forrest_ground_01',     'prado ralo: el Área y claros', True),
    'brotes':        ('brown_mud_leaves_01',   'tierra con brotes verdes: transición hierba-tierra', False),
    'madera_vieja':  ('weathered_planks',      'tablones envejecidos: plantas altas, refugios, vigas', False),
    'madera_gris':   ('old_planks_02',         'tablones grises: barandillas, cajas, puertas', False),
    'hierro':        ('rust_coarse_01',        'hierro oxidado: rejas, herrajes, Puerta de Hierro', False),
    'corteza':       ('bark_willow',           'corteza: raíces gigantes y troncos', False),
}
MAPS = {'d': 'Diffuse', 'n': 'nor_gl', 'arm': 'arm'}
Q = {'d': 82, 'n': 88, 'arm': 80}


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    print('  ↓', url.rsplit('/', 1)[-1])
    req = urllib.request.Request(url, headers={'User-Agent': 'maze-runner-asset-fetch/1.0'})
    with urllib.request.urlopen(req, timeout=120) as r, open(path + '.part', 'wb') as f:
        f.write(r.read())
    os.replace(path + '.part', path)
    return path


def api(path):
    req = urllib.request.Request('https://api.polyhaven.com/' + path, headers={'User-Agent': 'maze-runner-asset-fetch/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def main():
    meta = {}
    for name, (pid, use, big) in LIB.items():
        print(name, '←', pid)
        info, files = api('info/' + pid), api('files/' + pid)
        rec = {'id': pid, 'uso': use, 'url': f'https://polyhaven.com/a/{pid}', 'licencia': 'CC0 1.0 (Poly Haven)',
               'autores': list((info.get('authors') or {}).keys()), 'medida_m': None, 'tamanos': ['512', '1k'] + (['2k'] if big else [])}
        dims = info.get('dimensions')  # milímetros que cubre la textura
        if dims:
            rec['medida_m'] = [round(dims[0] / 1000, 2), round(dims[1] / 1000, 2)]
        for key, field in MAPS.items():
            url = files[field]['2k']['jpg']['url']
            src = get(url, os.path.join(CACHE, pid, os.path.basename(url)))
            im = None
            for size, tag in ((2048, '2k'), (1024, '1k'), (512, '512')):
                if tag == '2k' and not big:
                    continue
                dst = os.path.join(OUT, tag, f'{name}_{key}.webp')
                if os.path.exists(dst) and not FORCE:
                    continue
                if im is None:
                    im = Image.open(src).convert('RGB')
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                (im if im.size[0] == size else im.resize((size, size), Image.LANCZOS)).save(dst, 'WEBP', quality=Q[key], method=6)
        meta[name] = rec
    os.makedirs(os.path.join(ROOT, 'docs', 'exp01c'), exist_ok=True)
    with open(os.path.join(ROOT, 'docs', 'exp01c', 'recursos-pbr.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    tot = {}
    for tag in ('512', '1k', '2k'):
        d = os.path.join(OUT, tag)
        tot[tag] = sum(os.path.getsize(os.path.join(d, x)) for x in os.listdir(d)) if os.path.isdir(d) else 0
    print('tamaño:', {k: f'{v / 1048576:.1f} MB' for k, v in tot.items()})


if __name__ == '__main__':
    main()
