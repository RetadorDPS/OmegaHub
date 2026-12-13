# M7C: hoja comparativa ANTES/DESPUÉS con el mismo encuadre (capturas de _tmp/7c/antes y _tmp/7c/despues).
# Uso (desde maze-runner/): python3 tools/compara-capturas.py salida.jpg 1400 nombre1 nombre2 …
import sys
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
# uso: pair.py salida.jpg ancho nombre1 [nombre2 ...]  (busca en _tmp/7c/antes y _tmp/7c/despues)
out, W, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
rows = []
for n in names:
    a = Image.open(f'_tmp/7c/antes/{n}.png').convert('RGB'); b = Image.open(f'_tmp/7c/despues/{n}.png').convert('RGB')
    h = round(a.height * (W / 2) / a.width)
    a = a.resize((W // 2, h), Image.LANCZOS); b = b.resize((W // 2, h), Image.LANCZOS)
    r = Image.new('RGB', (W, h + 22), (24, 24, 22)); r.paste(a, (0, 22)); r.paste(b, (W // 2, 22))
    d = ImageDraw.Draw(r); d.text((8, 5), f'ANTES (f7b2) · {n}', fill=(230, 220, 200), font=F); d.text((W // 2 + 8, 5), 'DESPUÉS (f7c1)', fill=(230, 220, 200), font=F)
    rows.append(r)
H = sum(r.height for r in rows); S = Image.new('RGB', (W, H)); y = 0
for r in rows: S.paste(r, (0, y)); y += r.height
S.save(out, quality=82, optimize=True, progressive=True)
