"""EXP-01C §19 · Comparaciones antes/después: cada escena de docs/exp01c/antes y
docs/exp01c/despues apilada (antes arriba, después abajo), con su rótulo y las medidas
de cada versión. Uso: python3 tools/exp01c/comparar.py  →  docs/exp01c/comparacion/<escena>.jpg"""
import json, os
from PIL import Image, ImageDraw, ImageFont
R = os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'exp01c')
A, D, O = (os.path.join(R, d) for d in ('antes', 'despues', 'comparacion'))
os.makedirs(O, exist_ok=True)
med = lambda d: {r['name']: r for r in json.load(open(os.path.join(d, 'medidas.json')))['rows'] if 'err' not in r}
ma, md = med(A), med(D)
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
font = ImageFont.truetype(F, 22) if os.path.exists(F) else ImageFont.load_default()
small = ImageFont.truetype(F.replace('-Bold', ''), 16) if os.path.exists(F) else font
n = 0
for name in sorted(md):
    fa, fd = os.path.join(A, name + '.jpg'), os.path.join(D, name + '.jpg')
    if not (os.path.exists(fa) and os.path.exists(fd)):
        continue
    ia, id_ = Image.open(fa).convert('RGB'), Image.open(fd).convert('RGB')
    w, h = ia.size
    out = Image.new('RGB', (w, h * 2 + 4), (20, 20, 20))
    out.paste(ia, (0, 0)); out.paste(id_.resize((w, h)), (0, h + 4))
    g = ImageDraw.Draw(out)
    for y, tag, m in ((0, 'ANTES', ma.get(name)), (h + 4, 'DESPUÉS · EXP-01C', md.get(name))):
        txt = f"{tag} · {name}"
        info = f"{m['calls']} llamadas · {round(m['tris'] / 1000)}k triángulos" if m else ''
        g.rectangle((0, y, 12 + max(g.textlength(txt, font=font), g.textlength(info, font=small)) + 12, y + 58), fill=(0, 0, 0))
        g.text((12, y + 6), txt, font=font, fill=(255, 230, 170))
        g.text((12, y + 34), info, font=small, fill=(220, 220, 220))
    out.save(os.path.join(O, name + '.jpg'), quality=82)
    n += 1
print(f'{n} comparaciones en docs/exp01c/comparacion/')
