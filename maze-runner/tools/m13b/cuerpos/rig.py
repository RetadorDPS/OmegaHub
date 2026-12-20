"""M13-B.6 · Proceso completo de un cuerpo de Tripo 02 sobre el esqueleto del protagonista (como Mateo, Iria y
Marea en tools/tripo01), sin conexión a Tripo ni créditos. Desde maze-runner/:
   python3 tools/m13b/cuerpos/rig.py [modelo,modelo…]      (sin lista: todos los de cuerpos.json)
Necesita: node con @gltf-transform, meshoptimizer y sharp (NODE_PATH), y BPY=<python con el módulo bpy>.
Carpeta de trabajo: CUERPOS_TRABAJO (por defecto $TMPDIR/cuerpos). Salida: models/tripo02/juego/cuerpos/<modelo>(-m).glb
Pasos: prep.mjs (orientación, peana) → adivinar.py (alturas) → medir.py (articulaciones) → tripo01/py/skel.py (pose A
en los marcos del actor) → tripo01/py/weights.py (pesos por calor, Blender) → tripo01/build.mjs (montaje, dos calidades)."""
import sys, os, json, subprocess
AQUI = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(AQUI, 'cuerpos.json')))
W = os.environ.get('CUERPOS_TRABAJO', os.path.join(os.environ.get('TMPDIR', '/tmp'), 'cuerpos'))
os.makedirs(W, exist_ok=True)
BPY = os.environ.get('BPY', 'python3')
env = {**os.environ, 'TRIPO01_MODELOS': W, 'TRIPO01_TRABAJO': W}
T01 = os.path.join(AQUI, '..', '..', 'tripo01')
def run(*a, **k):
    r = subprocess.run(list(a), env={**env, **k.get('extra', {})}, capture_output=True, text=True)
    if r.returncode: raise RuntimeError(' '.join(a[:3]) + '\n' + (r.stdout + r.stderr)[-1500:])
    return r.stdout
nombres = sys.argv[1].split(',') if len(sys.argv) > 1 else [k for k in CFG if not k.startswith('_')]
hechos = []
for n in nombres:
    c = CFG[n]
    try:
        run('node', os.path.join(AQUI, 'prep.mjs'), f'models/tripo02/{n}.glb', f'{W}/{n}.glb', str(c.get('giro', 1)), str(c.get('corte', 0)), str(c.get('objetivo', 0)))
        aj = f'{W}/{n}.ajustes.json'; json.dump(c.get('ajustes', {}), open(aj, 'w'))
        run('python3', os.path.join(AQUI, 'adivinar.py'), f'{W}/{n}.glb', f'{W}/{n}.guess.json', aj)
        G = json.load(open(f'{W}/{n}.guess.json'))
        run('python3', os.path.join(AQUI, 'medir.py'), n, f'{W}/{n}.guess.json', f'{W}/{n}.fit.json')
        K = c['altura'] / G['_medido']['H']
        o = run('python3', os.path.join(T01, 'py', 'skel.py'), n, f'{K:.4f}').strip()
        tw = json.load(open(f'{W}/{n}.skel.json'))['info']
        if c.get('sin_giro') or any(abs(v) > 100 for v in tw.values()):
            # giro de palma > 100°: la normal de la mano salió mal medida (garras, guanteletes, armas): sin giro
            o = run('python3', os.path.join(T01, 'py', 'skel.py'), n, f'{K:.4f}', 'notwist').strip() + '  (sin giro de mano)'
        print(o[:170])
        out = run(BPY, os.path.join(T01, 'py', 'weights.py'), n)
        print('  ', [l for l in out.splitlines() if 'sin peso' in l])
        hechos.append(n)
    except Exception as e:
        print('FALLA', n, e)
if hechos:
    os.makedirs('models/tripo02/juego/cuerpos', exist_ok=True)
    print(run('node', os.path.join(T01, 'build.mjs'), W, 'models/tripo02/juego/cuerpos', W, extra={'TRIPO01_CUERPOS': ','.join(hechos)}))
